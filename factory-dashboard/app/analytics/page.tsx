'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useI18n } from '@/lib/i18n/context';
import { FactoryHealthScores } from '@/components/owner/FactoryHealthScores';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Factory,
  Flame,
  Globe,
  Layers,
  Loader2,
  MessageSquareText,
  PackageCheck,
  Receipt,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';

const FLOOR_STAGES = [
  { key: 'cutting', label: 'Cutting Line', ur: 'کٹنگ لائن', ro: 'Cutting' },
  { key: 'printing', label: 'Sublimation Printing', ur: 'پرنٹنگ', ro: 'Printing' },
  { key: 'heatTransfer', label: 'Heat Transfer', ur: 'ہیٹ ٹرانسفر', ro: 'Heat Transfer' },
  { key: 'stitching', label: 'Stitching Floor', ur: 'سلائی فلور', ro: 'Stitching' },
  { key: 'quality', label: 'Quality (QC)', ur: 'کوالٹی', ro: 'QC' },
  { key: 'packing', label: 'Packing Desk', ur: 'پیکنگ', ro: 'Packing' },
  { key: 'dispatch', label: 'Dispatch Gate', ur: 'ڈسپیچ', ro: 'Dispatch' },
];

function normalizeStage(raw: string): string {
  const s = (raw || '').toLowerCase();
  if (s === 'heat_transfer' || s === 'heattransfer') return 'heatTransfer';
  if (s === 'qc' || s === 'quality') return 'quality';
  return raw || 'cutting';
}

export default function AnalyticsDashboardPage() {
  const { isUrdu, isRoman } = useI18n();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);

  const [dateRange, setDateRange] = useState<'all' | 'this_month' | 'last_month' | 'this_week'>('all');
  const [jobs, setJobs] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [designRequests, setDesignRequests] = useState<any[]>([]);
  const [catalogOrders, setCatalogOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [jobRes, inqRes, drRes, ordRes] = await Promise.all([
        fetch('/api/data/jobs'),
        fetch('/api/data/inquiries'),
        fetch('/api/data/design-requests?role=owner&pageSize=100'),
        fetch('/api/admin/orders/pending'),
      ]);
      const [jobJson, inqJson, drJson, ordJson] = await Promise.all([
        jobRes.json(),
        inqRes.json(),
        drRes.json(),
        ordRes.json(),
      ]);
      setJobs(jobJson.jobs || []);
      setInquiries(inqJson.inquiries || []);
      setDesignRequests(drJson.requests || []);
      setCatalogOrders(ordJson.orders || []);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const inRange = useCallback(
    (iso?: string | null) => {
      if (dateRange === 'all' || !iso) return true;
      const d = new Date(iso);
      const now = new Date();
      if (dateRange === 'this_week') return now.getTime() - d.getTime() <= 7 * 86400 * 1000;
      if (dateRange === 'this_month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      if (dateRange === 'last_month') {
        const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.getFullYear() === last.getFullYear() && d.getMonth() === last.getMonth();
      }
      return true;
    },
    [dateRange]
  );

  const metrics = useMemo(() => {
    const rJobs = jobs.filter((j) => inRange(j.created_at || j.order_date));
    const rInqs = inquiries.filter((i) => inRange(i.created_at));
    const rDrs = designRequests.filter((r) => inRange(r.created_at));
    const rOrds = catalogOrders.filter((o) => inRange(o.created_at));

    const activeJobs = rJobs.filter((j) => j.isActive);
    const dispatchedJobs = rJobs.filter((j) => !j.isActive);
    const activePieces = activeJobs.reduce((s, j) => s + (Number(j.totalQty) || 0), 0);
    const dispatchedPieces = dispatchedJobs.reduce((s, j) => s + (Number(j.totalQty) || 0), 0);
    const urgentJobs = activeJobs.filter((j) => j.priority === 'Urgent' || j.priority === 'Emergency');
    const overdueJobs = activeJobs.filter(
      (j) => j.delivery_date && new Date(j.delivery_date).getTime() < Date.now()
    );

    const totalLeads = rInqs.length + rDrs.length;
    const convertedLeads =
      rInqs.filter((i) => ['converted', 'completed'].includes(i.status || '')).length +
      rDrs.filter((r) => r.design_status === 'Converted').length;
    const conversionPct = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    // 8h Designer First-Reply compliance across website inquiries
    const repliedInqs = rInqs.filter((i) => Boolean(i.first_response_at));
    const onTime8h = repliedInqs.filter((i) => {
      const start = i.assigned_at ? new Date(i.assigned_at).getTime() : new Date(i.created_at || 0).getTime();
      return new Date(i.first_response_at).getTime() - start <= 8 * 3600 * 1000;
    }).length;
    const onTimeReplyPct = repliedInqs.length > 0 ? Math.round((onTime8h / repliedInqs.length) * 100) : 100;

    // 7-Stage Floor Load
    const stageLoad = FLOOR_STAGES.map((st) => {
      const matching = activeJobs.filter((j) => normalizeStage(j.currentStage) === st.key);
      return {
        ...st,
        jobCount: matching.length,
        pieces: matching.reduce((s, j) => s + (Number(j.totalQty) || 0), 0),
      };
    });
    const maxStagePieces = Math.max(1, ...stageLoad.map((s) => s.pieces));

    // Top Active Clients by Volume
    const clientMap: Record<string, { party: string; jobs: number; pieces: number }> = {};
    rJobs.forEach((j) => {
      const key = j.party || 'Direct Client';
      if (!clientMap[key]) clientMap[key] = { party: key, jobs: 0, pieces: 0 };
      clientMap[key].jobs += 1;
      clientMap[key].pieces += Number(j.totalQty) || 0;
    });
    const topClients = Object.values(clientMap)
      .sort((a, b) => b.pieces - a.pieces)
      .slice(0, 6);

    // Commercial & Billing breakdown
    const billPending = rJobs.filter((j) => j.billing_status === 'Bill Pending').length;
    const billed = rJobs.filter((j) => j.billing_status === 'Billed').length;
    const quoteApproved = rJobs.filter((j) => j.quotation_status === 'Approved').length;
    const quotePending = rJobs.filter((j) => j.quotation_status === 'Quotation Pending' || j.quotation_status === 'Quoted').length;

    return {
      rJobs,
      rInqs,
      rDrs,
      rOrds,
      activeJobs,
      dispatchedJobs,
      activePieces,
      dispatchedPieces,
      urgentJobs,
      overdueJobs,
      totalLeads,
      convertedLeads,
      conversionPct,
      onTimeReplyPct,
      stageLoad,
      maxStagePieces,
      topClients,
      billPending,
      billed,
      quoteApproved,
      quotePending,
    };
  }, [jobs, inquiries, designRequests, catalogOrders, inRange]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* Top Executive Analytics Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{tr('Owner Executive Intelligence', 'مالک کی تجزیاتی رپورٹ', 'Owner Executive Analytics')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            {tr(
              'Factory Production, Revenue & Staff Analytics',
              'فیکٹری پروڈکشن، آرڈرز اور اسٹاف اینالیٹکس',
              'Factory Production, Orders aur Staff Analytics'
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {tr(
              'Live shop-floor bottlenecks, website vs. offline conversion funnels, billing health, and individual staff audit reports',
              'لائیو فلور رکاوٹیں، انکوائری کنورژن، بلنگ کی صورتحال، اور اسٹاف کی مکمل کارکردگی رپورٹس',
              'Live floor bottlenecks, inquiry conversion, billing health aur staff performance reports'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as any)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <option value="all">{tr('All Time', 'تمام وقت', 'All Time')}</option>
            <option value="this_month">{tr('This Month', 'اس ماہ', 'Is Mahine')}</option>
            <option value="last_month">{tr('Last Month', 'پچھلا ماہ', 'Pichle Mahine')}</option>
            <option value="this_week">{tr('Last 7 Days', 'پچھلے 7 دن', 'Pichle 7 Din')}</option>
          </select>

          <button
            type="button"
            onClick={loadAnalytics}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {tr('Refresh', 'ریفریش', 'Refresh')}
          </button>
        </div>
      </div>

      {/* 1. Six Live Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('Active Floor', 'جاری جابز', 'Active Floor')}</span>
            <Factory className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{metrics.activeJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{metrics.activePieces} pcs in progress</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('Dispatched', 'روانہ شدہ', 'Dispatched')}</span>
            <Truck className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{metrics.dispatchedJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{metrics.dispatchedPieces} pcs shipped</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('Lead Conversion', 'کنورژن ریٹ', 'Conversion')}</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 mt-2">{metrics.conversionPct}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {metrics.convertedLeads} / {metrics.totalLeads} leads
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('8h Reply Rate', '8 گھنٹے جواب', '8h On-Time')}</span>
            <Clock className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-extrabold text-teal-600 mt-2">{metrics.onTimeReplyPct}%</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{metrics.rInqs.length} web inquiries</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('Urgent / Late', 'فوری / تاخیر', 'Urgent / Late')}</span>
            <Flame className={`w-4 h-4 ${metrics.urgentJobs.length > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-2">{metrics.urgentJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{metrics.overdueJobs.length} past delivery</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase text-slate-500">
            <span>{tr('Catalog Orders', 'کیٹلاگ آرڈرز', 'Catalog Orders')}</span>
            <ShoppingBag className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{metrics.rOrds.length}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">2D storefront queue</div>
        </div>
      </div>

      {/* 2. Shop Floor Stage Bottleneck Chart + Website vs Offline Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 7-Stage Floor Load Chart (7 cols) */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" />
                {tr('Shop Floor Workload by Stage', 'ہر مرحلے پر پروڈکشن کا بوجھ', 'Stage-Wise Floor Workload')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {tr('Pieces and active batches currently queued at each factory station', 'ہر اسٹیشن پر موجودہ پیسز اور بیچز', 'Har station par active pieces aur batches')}
              </p>
            </div>
            <Link href="/jobs" className="text-xs font-bold text-emerald-600 hover:underline">
              {tr('Open Floor Board →', 'فلور بورڈ کھولیں →', 'Floor Board →')}
            </Link>
          </div>

          <div className="space-y-3">
            {metrics.stageLoad.map((st) => {
              const widthPct = st.pieces > 0 ? Math.max(6, Math.round((st.pieces / metrics.maxStagePieces) * 100)) : 0;
              return (
                <div key={st.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {tr(st.label, st.ur, st.ro)}
                    </span>
                    <span className="font-mono text-slate-500">
                      <strong className="text-slate-900 dark:text-white">{st.pieces} pcs</strong> • {st.jobCount}{' '}
                      {st.jobCount === 1 ? 'job' : 'jobs'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        st.pieces > 0 ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-transparent'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Website vs Offline Funnel + Commercial Health (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600" />
              {tr('Website vs. Offline Pipeline', 'ویب سائٹ بمقابلہ آف لائن آرڈرز', 'Website vs Offline Pipeline')}
            </h2>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/50 space-y-1">
                <div className="font-mono text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                  {tr('Website Inquiries', 'ویب سائٹ انکوائریز', 'Website Inquiries')}
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white">{metrics.rInqs.length}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {metrics.rInqs.filter((i) => !i.assigned_designer_id).length} unassigned •{' '}
                  {metrics.rInqs.filter((i) => ['design_approved', 'quoted', 'converted'].includes(i.status || '')).length}{' '}
                  approved
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 space-y-1">
                <div className="font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  {tr('Offline / WhatsApp', 'آف لائن / واٹس ایپ', 'Offline / WhatsApp')}
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white">{metrics.rDrs.length}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {metrics.rDrs.filter((r) => r.design_status === 'Approved').length} approved •{' '}
                  {metrics.rDrs.filter((r) => r.design_status === 'Converted').length} converted
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-600" />
              {tr('Quotations & Billing Snapshot', 'کوٹیشن اور بلنگ کی صورتحال', 'Quotation aur Billing Summary')}
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border">
                <div className="text-[10px] font-mono uppercase text-muted">{tr('Quotes Approved', 'منظور کوٹیشن', 'Quotes Approved')}</div>
                <div className="text-lg font-extrabold text-emerald-600 mt-0.5">{metrics.quoteApproved}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border">
                <div className="text-[10px] font-mono uppercase text-muted">{tr('Quotes Pending', 'زیر التواء کوٹیشن', 'Quotes Pending')}</div>
                <div className="text-lg font-extrabold text-amber-600 mt-0.5">{metrics.quotePending}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border">
                <div className="text-[10px] font-mono uppercase text-muted">{tr('Billed Jobs', 'بل مکمل', 'Billed Jobs')}</div>
                <div className="text-lg font-extrabold text-blue-600 mt-0.5">{metrics.billed}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-border">
                <div className="text-[10px] font-mono uppercase text-muted">{tr('Bill Pending', 'بل باقی', 'Bill Pending')}</div>
                <div className="text-lg font-extrabold text-rose-600 mt-0.5">{metrics.billPending}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Top Clients by Order Volume */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-5 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600" />
          {tr('Top Active Clients & Clubs by Volume', 'زیادہ آرڈرز والے کلائنٹس اور کلبز', 'Top Clients aur Clubs (By Pieces)')}
        </h2>
        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading client volume...
          </div>
        ) : metrics.topClients.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            {tr('No jobs recorded in this date range yet.', 'اس تاریخ میں کوئی جاب موجود نہیں۔', 'Is date range mein koi job nahi.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {metrics.topClients.map((c, idx) => (
              <div
                key={c.party}
                className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase text-slate-400">#{idx + 1} Client</div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{c.party}</div>
                  <div className="text-xs text-slate-500">
                    {c.jobs} {c.jobs === 1 ? 'job' : 'jobs'}
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-mono text-xs font-extrabold shrink-0">
                  {c.pieces} pcs
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Moved from Owner Main Dashboard: Full Staff Performance Ledger & Audit Dossiers */}
      <FactoryHealthScores />
    </motion.div>
  );
}
