'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Globe,
  Loader2,
  Receipt,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface AccountJobRow {
  id: string;
  jobNo: number;
  party: string;
  client: string;
  product: string;
  qty: number;
  priority: string;
  deliveryDate: string;
  currentStage: string;
  isActive: boolean;
  quotationNo: string;
  quotationStatus: string;
  invoiceNo: string;
  billingStatus: string;
}

export default function AccountsDashboardPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser } = useRole();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);

  const [activeTab, setActiveTab] = useState<'quotations' | 'bill_pending' | 'billed'>('quotations');
  const [jobs, setJobs] = useState<AccountJobRow[]>([]);
  const [approvedInquiries, setApprovedInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [edits, setEdits] = useState<Record<number, { quotationNo: string; quotationStatus: string; invoiceNo: string; billingStatus: string }>>({});
  const [savingJobNo, setSavingJobNo] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');

  useEffect(() => {
    const tick = () => {
      setKarachiTime(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Karachi',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }).format(new Date())
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [jobRes, inqRes] = await Promise.all([
        fetch('/api/data/jobs'),
        fetch('/api/data/inquiries'),
      ]);
      const jobJson = await jobRes.json();
      const inqJson = await inqRes.json();

      const mappedJobs: AccountJobRow[] = (jobJson.jobs || []).map((j: any) => ({
        id: j.id,
        jobNo: j.job_no ?? j.jobNo,
        party: j.party || 'Direct Client',
        client: j.client || '',
        product: j.items?.[0]?.product || 'Custom Apparel',
        qty: j.totalQty || j.items?.[0]?.qty || 0,
        priority: j.priority || 'Normal',
        deliveryDate: j.delivery_date || 'TBD',
        currentStage: j.currentStage || 'cutting',
        isActive: j.isActive ?? j.currentStage !== 'Dispatched',
        quotationNo: j.quotation_no || '',
        quotationStatus: j.quotation_status || 'Quotation Pending',
        invoiceNo: j.invoice_no || '',
        billingStatus: j.billing_status || 'Bill Pending',
      }));
      setJobs(mappedJobs);

      const readyInqs = (inqJson.inquiries || []).filter((iq: any) =>
        ['design_approved', 'pending_quotation', 'quoted'].includes(iq.status || '')
      );
      setApprovedInquiries(readyInqs);
    } catch (err) {
      console.error('Failed to load accounts data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const quotationNeededJobs = useMemo(
    () => jobs.filter((j) => j.quotationStatus !== 'Approved' && j.quotationStatus !== 'Not Required'),
    [jobs]
  );
  const quotationApprovedJobs = useMemo(
    () => jobs.filter((j) => j.quotationStatus === 'Approved'),
    [jobs]
  );
  const billPendingJobs = useMemo(
    () => jobs.filter((j) => j.billingStatus !== 'Billed'),
    [jobs]
  );
  const billedJobs = useMemo(
    () => jobs.filter((j) => j.billingStatus === 'Billed'),
    [jobs]
  );

  const visibleJobs = useMemo(() => {
    let base =
      activeTab === 'quotations'
        ? jobs
        : activeTab === 'bill_pending'
        ? billPendingJobs
        : billedJobs;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (j) =>
          String(j.jobNo).includes(q) ||
          j.party.toLowerCase().includes(q) ||
          j.quotationNo.toLowerCase().includes(q) ||
          j.invoiceNo.toLowerCase().includes(q)
      );
    }
    return base;
  }, [activeTab, jobs, billPendingJobs, billedJobs, search]);

  const getEdit = (j: AccountJobRow) => {
    return (
      edits[j.jobNo] || {
        quotationNo: j.quotationNo,
        quotationStatus: j.quotationStatus,
        invoiceNo: j.invoiceNo,
        billingStatus: j.billingStatus,
      }
    );
  };

  const setField = (j: AccountJobRow, patch: Partial<{ quotationNo: string; quotationStatus: string; invoiceNo: string; billingStatus: string }>) => {
    setEdits((prev) => ({
      ...prev,
      [j.jobNo]: { ...getEdit(j), ...patch },
    }));
  };

  const handleSaveJobCommercials = async (j: AccountJobRow) => {
    const e = getEdit(j);
    setSavingJobNo(j.jobNo);
    try {
      const res = await fetch(`/api/data/jobs/${j.jobNo}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quotation_no: e.quotationNo.trim() || null,
          quotation_status: e.quotationStatus,
          invoice_no: e.invoiceNo.trim() || null,
          billing_status: e.billingStatus,
        }),
      });
      if (res.ok) {
        setToastMsg(`Saved commercials for Job #${j.jobNo} (${e.quotationStatus} • ${e.billingStatus}).`);
        setTimeout(() => setToastMsg(null), 4000);
        await loadData();
      }
    } finally {
      setSavingJobNo(null);
    }
  };

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* Top Personalized Accounts Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-emerald-50/80 via-white to-blue-50/70 dark:from-emerald-950/20 dark:via-surface dark:to-blue-950/20 border border-emerald-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-[10px] font-bold uppercase">
              <DollarSign className="w-3 h-3" /> {tr('Accounts & Commercials', 'اکاؤنٹس اور کمرشلز', 'Accounts & Commercials')}
            </span>
            <span>{todayStr}</span>
            <span>•</span>
            <span>{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">• {tr('Factory Shift Active', 'فیکٹری شفٹ فعال', 'Factory Shift Active')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
            {isUrdu ? `السلام علیکم! ${currentUser.name}` : `Aslam-o-Alaikum! ${currentUser.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {tr(
              'Formal 24h Quotations, Commercial Invoicing & Post-Dispatch Billing Ledger',
              'کوٹیشنز، کمرشل انوائسنگ اور بلنگ کا مکمل ریکارڈ',
              '24h Quotations, Commercial Invoices aur Billing Ledger'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search Job #, Quote #, Invoice...', 'جاب، کوٹیشن یا انوائس تلاش کریں...', 'Job #, Quote #, Invoice...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-white dark:bg-slate-900 w-56 focus:outline-none"
            />
          </div>
          <QuickPingButton defaultTargetRole="owner" label={tr('Ping Owner', 'مالک کو اطلاع', 'Owner Ping')} compact={false} />
          <button
            type="button"
            onClick={loadData}
            className="px-4 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {tr('Refresh', 'ریفریش', 'Refresh')}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 4 Commercial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('quotations')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            activeTab === 'quotations'
              ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Quotation Needed', 'کوٹیشن باقی', 'Quotation Baaki')}</span>
            <FileText className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {quotationNeededJobs.length + approvedInquiries.filter((i) => i.status !== 'quoted').length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {quotationNeededJobs.length} jobs • {approvedInquiries.length} web inquiries
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('quotations')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left transition cursor-pointer hover:border-emerald-400"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Quotes Approved', 'منظور شدہ کوٹیشنز', 'Quotes Approved')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2">{quotationApprovedJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('Cleared for production', 'پروڈکشن کے لیے منظور', 'Production ke liye clear')}</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bill_pending')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            activeTab === 'bill_pending'
              ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Bill Pending', 'بل باقی', 'Bill Pending')}</span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-extrabold text-rose-600 mt-2">{billPendingJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('Awaiting commercial invoice', 'انوائس بننا باقی', 'Invoice banana baaki')}</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('billed')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            activeTab === 'billed'
              ? 'border-blue-400 bg-blue-50/70 dark:bg-blue-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Billed Ledger', 'مکمل شدہ بلز', 'Billed Ledger')}</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-blue-600 mt-2">{billedJobs.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('Invoiced & archived', 'انوائس مکمل', 'Invoices mukammal')}</div>
        </button>
      </div>

      {/* Website Design-Approved Inquiries Awaiting 24h Formal Quote */}
      {activeTab === 'quotations' && approvedInquiries.length > 0 && (
        <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600" />
              {tr('Website Inquiries Ready for 24h Formal Quotation', 'ویب سائٹ انکوائریز — 24 گھنٹے میں کوٹیشن جاری کریں', 'Website Inquiries — Quote Issue Karein')}
            </h2>
            <Link href="/inquiries" className="text-xs font-bold text-indigo-600 hover:underline">
              {tr('View All →', 'سب دیکھیں →', 'Sab Dekhein →')}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {approvedInquiries.map((iq) => (
              <div
                key={iq.id}
                className="p-4 rounded-2xl bg-white dark:bg-surface border border-indigo-200/70 dark:border-indigo-900/40 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-mono font-extrabold text-ink">
                    #{iq.reference_id || iq.id.slice(0, 8)} • {iq.user?.company_name || iq.user?.full_name || 'Customer'}
                  </div>
                  <div className="text-muted mt-0.5">
                    {iq.garment_type || 'Custom Apparel'} • {iq.quantity || 0} pcs • Status:{' '}
                    <strong className="capitalize">{(iq.status || '').replace(/_/g, ' ')}</strong>
                  </div>
                </div>
                <Link
                  href={`/inquiries/${iq.id}`}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shrink-0 inline-flex items-center gap-1"
                >
                  <span>{iq.status === 'quoted' ? tr('View Quote', 'کوٹیشن دیکھیں', 'Quote Dekhein') : tr('Issue Quote', 'کوٹیشن دیں', 'Quote Dein')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        {(
          [
            { id: 'quotations', label: `${tr('Quotations', 'کوٹیشنز', 'Quotations')} (${jobs.length})` },
            { id: 'bill_pending', label: `${tr('Bill Pending', 'بل باقی', 'Bill Pending')} (${billPendingJobs.length})` },
            { id: 'billed', label: `${tr('Billed Ledger', 'بل شدہ', 'Billed')} (${billedJobs.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Commercial Job Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface py-16 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" /> {tr('Loading commercial ledger...', 'اکاؤنٹس لیجر لوڈ ہو رہا ہے...', 'Accounts ledger load ho raha hai...')}
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface p-14 text-center text-sm text-muted">
            {tr('No jobs in this billing tab.', 'اس فہرست میں کوئی جاب نہیں۔', 'Is list mein koi job nahi.')}
          </div>
        ) : (
          visibleJobs.map((j) => {
            const e = getEdit(j);
            const isSaving = savingJobNo === j.jobNo;
            return (
              <div
                key={j.jobNo}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-4 sm:p-5 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/jobs/${j.jobNo}`}
                      className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-xs font-black hover:opacity-80"
                    >
                      #{j.jobNo}
                    </Link>
                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">{j.party}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                      {j.qty} pcs
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px]">
                      Stage: {j.currentStage}
                    </span>
                  </div>
                  <div className="text-slate-500">
                    {j.product} {j.client ? `• ${j.client}` : ''} • Delivery: {j.deliveryDate}
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-2.5 shrink-0">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                      {tr('Quotation #', 'کوٹیشن نمبر', 'Quote #')}
                    </label>
                    <input
                      value={e.quotationNo}
                      onChange={(ev) => setField(j, { quotationNo: ev.target.value })}
                      placeholder="QT-2026-..."
                      className="w-32 px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                      {tr('Quote Status', 'کوٹیشن اسٹیٹس', 'Quote Status')}
                    </label>
                    <select
                      value={e.quotationStatus}
                      onChange={(ev) => setField(j, { quotationStatus: ev.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-xs"
                    >
                      <option value="Quotation Pending">Quotation Pending</option>
                      <option value="Quoted">Quoted</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Not Required">Not Required</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                      {tr('Invoice #', 'انوائس نمبر', 'Invoice #')}
                    </label>
                    <input
                      value={e.invoiceNo}
                      onChange={(ev) => setField(j, { invoiceNo: ev.target.value })}
                      placeholder="INV-2026-..."
                      className="w-32 px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                      {tr('Billing', 'بلنگ', 'Billing')}
                    </label>
                    <select
                      value={e.billingStatus}
                      onChange={(ev) => setField(j, { billingStatus: ev.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-xs"
                    >
                      <option value="Bill Pending">Bill Pending</option>
                      <option value="Billed">Billed</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveJobCommercials(j)}
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{tr('Save', 'محفوظ', 'Save')}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
