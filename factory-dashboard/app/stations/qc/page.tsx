'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { formatHMS } from '@/lib/sla-engine';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

function getTargetDeadlineMs(targetDate?: string | null, targetTiming?: string | null): number | null {
  if (!targetDate) return null;
  const t = (targetTiming || '').toLowerCase();
  let endTime = '20:00:00';
  if (t.includes('morning')) endTime = '12:00:00';
  else if (t.includes('midday')) endTime = '16:00:00';
  else if (t.includes('afternoon')) endTime = '20:00:00';
  else if (t.includes('evening')) endTime = '23:59:59';
  const parsed = new Date(`${targetDate}T${endTime}+05:00`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

const DEFECT_CATEGORIES = [
  'Stitching Defect',
  'Print / Sublimation Issue',
  'Size / Measurement Error',
  'Color / Shade Variation',
  'Collar / Neckline Alignment',
  'Fabric Hole / Stain',
  'Heat Transfer Ghosting',
  'Logo / Crest Placement',
  'Missing Label / Size Tag',
  'Loose Thread / Finishing',
  'Other',
];

const SOURCE_DEPARTMENTS = ['Stitching', 'Cutting', 'Printing', 'Heat Transfer', 'Fabric / Store', 'Other'];

interface QcJobCard {
  jobNo: number;
  lineItemId: string;
  party: string;
  client: string;
  product: string;
  fabric: string;
  priority: string;
  deliveryDate: string;
  totalQty: number;
  stitchingStatus: string;
  qcStatus: string;
  checkedQty: number;
  passedQty: number;
  rejectedQty: number;
  reworkQty: number;
  defectCategory: string;
  sourceDepartment: string;
  remarks: string;
  responsiblePerson: string;
  targetQty: number | null;
  targetDate: string | null;
  targetTiming: string | null;
  completedAt: string | null;
  createdAt: string | null;
}

export default function QualityControlPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser, currentRole } = useRole();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);
  const canDecideReject = currentRole === 'owner' || currentRole === 'hamza';

  const [cards, setCards] = useState<QcJobCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'queue' | 'history'>('queue');
  const [filterTab, setFilterTab] = useState<'pending' | 'passed' | 'rejected' | 'rework' | 'all'>('pending');
  const [dateRange, setDateRange] = useState<'all' | 'this_month' | 'last_month' | 'this_week' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const tick = () => {
      setNowMs(Date.now());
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
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const loadQcJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data/jobs');
      if (res.ok) {
        const data = await res.json();
        const list: QcJobCard[] = [];
        (data.jobs || []).forEach((j: any) => {
          const item = j.items?.[0];
          if (!item) return;
          const stages = item.stages || {};
          const qcObj = stages.quality || stages.qc || {};
          if (qcObj.status === 'Not Required') return;
          const stitchObj = stages.stitching || {};

          list.push({
            jobNo: j.job_no ?? j.jobNo,
            lineItemId: item.id,
            party: j.party || 'Direct Client',
            client: j.client || '',
            product: item.product || 'Custom Apparel',
            fabric: item.fabric || '',
            priority: j.priority || 'Normal',
            deliveryDate: j.delivery_date || 'TBD',
            totalQty: Number(item.qty) || Number(j.totalQty) || 0,
            stitchingStatus: stitchObj.status || 'Pending',
            qcStatus: qcObj.status || 'Pending',
            checkedQty: Number(qcObj.checkedQty) || 0,
            passedQty: Number(qcObj.passedQty) || 0,
            rejectedQty: Number(qcObj.rejectedQty) || 0,
            reworkQty: Number(qcObj.reworkQty) || 0,
            defectCategory: qcObj.defectCategory || DEFECT_CATEGORIES[0],
            sourceDepartment: qcObj.sourceDepartment || SOURCE_DEPARTMENTS[0],
            remarks: qcObj.remarks || '',
            responsiblePerson: qcObj.responsiblePerson || currentUser.name,
            targetQty: qcObj.targetQty ? Number(qcObj.targetQty) : null,
            targetDate: qcObj.targetDate || null,
            targetTiming: qcObj.targetTiming || null,
            completedAt: qcObj.workCompleteAt || null,
            createdAt: j.created_at || j.order_date || null,
          });
        });
        setCards(list);
      }
    } catch (err) {
      console.error('Failed to load QC jobs:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser.name]);

  useEffect(() => {
    loadQcJobs();
  }, [loadQcJobs]);

  const isInDateRange = useCallback(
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
      if (dateRange === 'custom') {
        const fromOk = !customFrom || d >= new Date(`${customFrom}T00:00:00`);
        const toOk = !customTo || d <= new Date(`${customTo}T23:59:59`);
        return fromOk && toOk;
      }
      return true;
    },
    [dateRange, customFrom, customTo]
  );

  const qcHistoryMetrics = useMemo(() => {
    const scoped = cards.filter(
      (c) =>
        (c.qcStatus === 'Complete' || c.checkedQty > 0 || c.rejectedQty > 0 || c.reworkQty > 0) &&
        isInDateRange(c.completedAt || c.createdAt)
    );
    const totalChecked = scoped.reduce((s, c) => s + (c.checkedQty || 0), 0);
    const totalPassed = scoped.reduce((s, c) => s + (c.passedQty || 0), 0);
    const totalRejected = scoped.reduce((s, c) => s + (c.rejectedQty || 0), 0);
    const totalRework = scoped.reduce((s, c) => s + (c.reworkQty || 0), 0);
    const passRatePct = totalChecked > 0 ? Math.round((totalPassed / totalChecked) * 100) : 100;
    const rejectRatePct = totalChecked > 0 ? Math.round((totalRejected / totalChecked) * 100) : 0;

    const defectCounts: Record<string, number> = {};
    scoped.forEach((c) => {
      if ((c.rejectedQty > 0 || c.reworkQty > 0) && c.defectCategory) {
        defectCounts[c.defectCategory] = (defectCounts[c.defectCategory] || 0) + (c.rejectedQty + c.reworkQty);
      }
    });
    const topDefect = Object.entries(defectCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';

    const totalPages = Math.max(1, Math.ceil(scoped.length / 25));
    const pageRows = scoped.slice((historyPage - 1) * 25, historyPage * 25);

    return {
      scoped,
      pageRows,
      totalPages,
      totalChecked,
      totalPassed,
      totalRejected,
      totalRework,
      passRatePct,
      rejectRatePct,
      topDefect,
    };
  }, [cards, isInDateRange, historyPage]);

  const pendingCards = useMemo(() => cards.filter((c) => c.qcStatus !== 'Complete'), [cards]);
  const passedCards = useMemo(() => cards.filter((c) => c.qcStatus === 'Complete'), [cards]);
  const rejectedCards = useMemo(() => cards.filter((c) => c.rejectedQty > 0), [cards]);
  const reworkCards = useMemo(() => cards.filter((c) => c.reworkQty > 0), [cards]);

  const visibleCards = useMemo(() => {
    let base = cards;
    if (filterTab === 'pending') base = pendingCards;
    else if (filterTab === 'passed') base = passedCards;
    else if (filterTab === 'rejected') base = rejectedCards;
    else if (filterTab === 'rework') base = reworkCards;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (c) =>
          String(c.jobNo).includes(q) ||
          c.party.toLowerCase().includes(q) ||
          c.product.toLowerCase().includes(q)
      );
    }
    return base;
  }, [cards, filterTab, pendingCards, passedCards, rejectedCards, reworkCards, search]);

  const getDraft = (c: QcJobCard) => {
    if (drafts[c.lineItemId]) return drafts[c.lineItemId];
    return {
      checkedQty: c.checkedQty || c.totalQty,
      passedQty: c.passedQty || c.totalQty,
      rejectedQty: c.rejectedQty || 0,
      reworkQty: c.reworkQty || 0,
      defectCategory: c.defectCategory,
      sourceDepartment: c.sourceDepartment,
      remarks: c.remarks || '',
      responsiblePerson: c.responsiblePerson || currentUser.name,
    };
  };

  const updateDraft = (id: string, c: QcJobCard, patch: Record<string, any>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || getDraft(c)), ...patch },
    }));
  };

  const handleSaveInspection = async (c: QcJobCard) => {
    const d = getDraft(c);
    const checked = Number(d.checkedQty) || 0;
    const passed = Number(d.passedQty) || 0;
    const rejected = Number(d.rejectedQty) || 0;
    const rework = Number(d.reworkQty) || 0;

    if (passed + rejected + rework !== checked) {
      alert(
        tr(
          `Count mismatch: Passed (${passed}) + Rejected (${rejected}) + Rework (${rework}) must equal Checked (${checked}).`,
          `گنتی برابر نہیں ہے: پاس + ریجیکٹ + ری ورک کل چیک شدہ کے برابر ہونا چاہیے۔`,
          `Ginti barabar nahi: Passed + Rejected + Rework = Checked hona chahiye.`
        )
      );
      return;
    }

    if (rejected > 0 && !(d.remarks || '').trim()) {
      alert(
        tr(
          'Please specify the rejection reason / inspection notes when pieces are rejected.',
          'پیسز ریجیکٹ ہونے پر برائے کرم وجہ اور تفصیل درج کریں۔',
          'Pieces reject hone par rejection reason aur notes zaroor likhein.'
        )
      );
      return;
    }

    // Complete QC only when all pieces are checked & passed with zero open rework/rejects
    const isComplete = checked >= c.totalQty && rejected === 0 && rework === 0;
    const nextStatus = isComplete ? 'Complete' : 'In Process';

    setBusyId(c.lineItemId);
    try {
      const res = await fetch(`/api/data/jobs/${c.jobNo}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'patch_stage',
          lineItemId: c.lineItemId,
          stageKey: 'quality',
          targetStatus: nextStatus,
          completedQty: passed,
          checkedQty: checked,
          passedQty: passed,
          rejectedQty: rejected,
          reworkQty: rework,
          defectCategory: rejected > 0 || rework > 0 ? d.defectCategory : null,
          sourceDepartment: rejected > 0 || rework > 0 ? d.sourceDepartment : null,
          remarks: (d.remarks || '').trim() || null,
          responsiblePerson: d.responsiblePerson || currentUser.name,
          handoverTo: isComplete ? 'Clipping & Finishing' : undefined,
        }),
      });
      if (res.ok) {
        setToastMsg(
          rejected > 0
            ? `Job #${c.jobNo} QC saved — Owner & Coordinator alerted for ${rejected} rejected pcs.`
            : isComplete
            ? `Job #${c.jobNo} passed AQL 1.0 QC (${passed} pcs) and handed over!`
            : `Job #${c.jobNo} QC progress saved.`
        );
        setTimeout(() => setToastMsg(null), 5000);
        await loadQcJobs();
      }
    } finally {
      setBusyId(null);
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
      {/* Top Personalized QC Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-rose-50/70 via-white to-emerald-50/60 dark:from-rose-950/20 dark:via-surface dark:to-emerald-950/20 border border-rose-200/70 dark:border-slate-800 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-rose-700 dark:text-rose-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-[10px] font-bold uppercase">
              <ShieldCheck className="w-3 h-3" /> AQL 1.0 Quality Gate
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
              'Quality Control Inspection Desk • Piece Verification, Defect Logging & Rework Re-Checks',
              'کوالٹی کنٹرول معائنہ ڈیسک • پیسز کی جانچ، نقائص کا اندراج اور ری ورک چیکنگ',
              'Quality Control Desk • Piece Checking, Defect Entry aur Rework Re-check'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search Job #, Party...', 'جاب یا پارٹی تلاش کریں...', 'Job #, Party search karein...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-white dark:bg-slate-900 w-52 focus:outline-none"
            />
          </div>
          <QuickPingButton
            defaultTargetRole="owner"
            label={tr('Ping Owner / Coordinator', 'مالک / کوآرڈینیٹر کو اطلاع', 'Owner / Coordinator Ping')}
            compact={false}
          />
          <button
            type="button"
            onClick={loadQcJobs}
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

      {/* View Switcher & Date Range Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('queue')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewMode === 'queue'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tr('Inspection Queue', 'معائنہ کیو', 'Inspection Queue')} ({pendingCards.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              viewMode === 'history'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tr('QC History & My KPIs', 'کوالٹی ہسٹری اور کارکردگی', 'QC History aur KPIs')} ({qcHistoryMetrics.scoped.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as any);
              setHistoryPage(1);
            }}
            className="px-3 py-1.5 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 font-semibold text-xs"
          >
            <option value="all">{tr('All Dates', 'تمام تاریخیں', 'Tamam Dates')}</option>
            <option value="this_month">{tr('This Month', 'اس ماہ', 'Is Mahine')}</option>
            <option value="last_month">{tr('Last Month', 'پچھلا ماہ', 'Pichle Mahine')}</option>
            <option value="this_week">{tr('Last 7 Days', 'پچھلے 7 دن', 'Pichle 7 Din')}</option>
            <option value="custom">{tr('Custom Date Range', 'اپنی تاریخ منتخب کریں', 'Custom Date Range')}</option>
          </select>
          {dateRange === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setHistoryPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
              />
              <span className="text-muted">→</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setHistoryPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
              />
            </div>
          )}
        </div>
      </div>

      {viewMode === 'history' ? (
        <div className="space-y-5">
          {/* 6 QC Performance KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Batches Checked', 'چیک شدہ بیچز', 'Batches Checked')}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{qcHistoryMetrics.scoped.length}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Pieces Checked', 'چیک شدہ پیسز', 'Pieces Checked')}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{qcHistoryMetrics.totalChecked}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('AQL Pass Rate', 'پاس شرح', 'Pass Rate')}</div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">{qcHistoryMetrics.passRatePct}%</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Reject Rate', 'ریجیکٹ شرح', 'Reject Rate')}</div>
              <div className="text-2xl font-extrabold text-rose-600 mt-1">{qcHistoryMetrics.rejectRatePct}%</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Rework Pieces', 'ری ورک پیسز', 'Rework Pieces')}</div>
              <div className="text-2xl font-extrabold text-purple-600 mt-1">{qcHistoryMetrics.totalRework}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Top Defect', 'سب سے بڑا نقص', 'Top Defect')}</div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-2 truncate" title={qcHistoryMetrics.topDefect}>
                {qcHistoryMetrics.topDefect}
              </div>
            </div>
          </div>

          {/* Completed QC History List */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tr('Completed & Logged QC Inspections', 'مکمل شدہ کوالٹی معائنہ ہسٹری', 'Mukammal QC Inspection History')}
              </h2>
              <span className="text-xs font-mono text-slate-400">{qcHistoryMetrics.scoped.length} records</span>
            </div>
            {qcHistoryMetrics.pageRows.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                {tr('No QC inspection history found in this date range.', 'اس تاریخ میں کوئی کوالٹی ہسٹری نہیں ملی۔', 'Is date range mein koi QC history nahi mili.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {qcHistoryMetrics.pageRows.map((row) => (
                  <div key={row.lineItemId} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/jobs/${row.jobNo}`} className="font-mono font-extrabold text-indigo-600 hover:underline">
                          #{row.jobNo}
                        </Link>
                        <span className="font-bold text-slate-900 dark:text-white">{row.party}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                          Passed: {row.passedQty}
                        </span>
                        {row.rejectedQty > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            Rejected: {row.rejectedQty}
                          </span>
                        )}
                        {row.reworkQty > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                            Rework: {row.reworkQty}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        {row.product} • Checked: {row.checkedQty}/{row.totalQty} pcs
                        {row.rejectedQty > 0 || row.reworkQty > 0 ? ` • ${row.defectCategory} (${row.sourceDepartment})` : ''}
                      </div>
                      {row.remarks && <div className="text-[11px] text-slate-600 dark:text-slate-400">Notes: {row.remarks}</div>}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {(row.completedAt || row.createdAt || '').slice(0, 10)}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {qcHistoryMetrics.totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500">
                  Page {historyPage} / {qcHistoryMetrics.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={historyPage <= 1}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Previous', 'پچھلا', 'Pichla')}
                  </button>
                  <button
                    type="button"
                    disabled={historyPage >= qcHistoryMetrics.totalPages}
                    onClick={() => setHistoryPage((p) => Math.min(qcHistoryMetrics.totalPages, p + 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Next', 'اگلا', 'Agla')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
      <>
      {/* 4 Clickable QC KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setFilterTab('pending')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'pending'
              ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Pending Inspection', 'معائنہ باقی', 'Inspection Baaki')}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{pendingCards.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('Open batches to verify', 'جانچ کے لیے موجود بیچز', 'Checking ke liye batches')}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('passed')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'passed'
              ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Passed (Cleared)', 'پاس شدہ', 'Passed (Clear)')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2">{passedCards.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('AQL 1.0 cleared batches', 'منظور شدہ بیچز', 'Clear batches')}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('rejected')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'rejected'
              ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Rejected — Decision', 'ریجیکٹ — فیصلہ باقی', 'Rejected — Decision')}</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-extrabold text-rose-600 mt-2">{rejectedCards.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {canDecideReject
              ? tr('Owner / Coord decision needed', 'مالک / کوآرڈینیٹر فیصلہ کریں', 'Owner / Coord decision')
              : tr('Owner & Hamza notified', 'مالک اور حمزہ کو اطلاع دے دی', 'Owner aur Hamza ko alert')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('rework')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'rework'
              ? 'border-purple-400 bg-purple-50/70 dark:bg-purple-950/30 shadow-xs'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('In Rework', 'ری ورک میں', 'Rework Mein')}</span>
            <RotateCcw className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-3xl font-extrabold text-purple-600 mt-2">{reworkCards.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">{tr('Awaiting floor re-check', 'دوبارہ معائنے کا انتظار', 'Dobara check ka intezar')}</div>
        </button>
      </div>

      {/* Expandable Visual QC Inspection Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface py-16 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" /> {tr('Loading QC batches...', 'کوالٹی بیچز لوڈ ہو رہے ہیں...', 'QC batches load ho rahe hain...')}
          </div>
        ) : visibleCards.length === 0 ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface p-14 text-center text-sm text-muted">
            {tr('No batches in this quality queue.', 'اس کیو میں کوئی بیچ موجود نہیں۔', 'Is queue mein koi batch nahi.')}
          </div>
        ) : (
          visibleCards.map((c) => {
            const isOpen = expandedId === c.lineItemId;
            const d = getDraft(c);
            const sum = (Number(d.passedQty) || 0) + (Number(d.rejectedQty) || 0) + (Number(d.reworkQty) || 0);
            const diff = (Number(d.checkedQty) || 0) - sum;
            const isBusy = busyId === c.lineItemId;

            return (
              <div
                key={c.lineItemId}
                className={`rounded-2xl border bg-white dark:bg-surface overflow-hidden shadow-2xs ${
                  c.rejectedQty > 0
                    ? 'border-rose-300 dark:border-rose-800'
                    : c.reworkQty > 0
                    ? 'border-purple-300 dark:border-purple-800'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : c.lineItemId)}
                  className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-xs font-black">
                        #{c.jobNo}
                      </span>
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">{c.party}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          c.qcStatus === 'Complete'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.qcStatus}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {tr('Available to check', 'جانچ کے لیے', 'Check ke liye')}: <strong>{c.totalQty} pcs</strong>
                      </span>
                      {c.rejectedQty > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                          {c.rejectedQty} Rejected
                        </span>
                      )}
                      {c.reworkQty > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                          {c.reworkQty} Rework
                        </span>
                      )}
                      {(() => {
                        const dl = getTargetDeadlineMs(c.targetDate, c.targetTiming);
                        if (!dl || c.qcStatus === 'Complete') return null;
                        const diffMs = dl - nowMs;
                        const late = diffMs <= 0;
                        return (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                              late
                                ? 'bg-rose-100 text-rose-700 animate-pulse'
                                : diffMs <= 2 * 3600 * 1000
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {late
                              ? `${tr('Target Overdue', 'ہدف گزر گیا', 'Target Overdue')} -${formatHMS(diffMs)}`
                              : `${tr('Target', 'ہدف', 'Target')}: ${formatHMS(diffMs)} ${tr('left', 'باقی', 'baaki')}`}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.product} {c.fabric ? `• ${c.fabric}` : ''} • Stitching: {c.stitchingStatus} • Delivery: {c.deliveryDate}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{isOpen ? tr('Hide Form', 'بند کریں', 'Band Karein') : tr('Inspect Batch', 'معائنہ کریں', 'Inspect Karein')}</span>
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-4 sm:p-5 border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20 space-y-4 text-xs">
                    {c.rejectedQty > 0 && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 dark:text-rose-200 font-semibold space-y-1">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            {tr(
                              `${c.rejectedQty} pcs rejected (${c.defectCategory} • Source: ${c.sourceDepartment}) — Owner & Coordinator alerted.`,
                              `${c.rejectedQty} پیسز ریجیکٹ ہوئے (${c.defectCategory}) — مالک اور کوآرڈینیٹر کو اطلاع دے دی گئی ہے۔`,
                              `${c.rejectedQty} pcs reject (${c.defectCategory}) — Owner aur Coordinator ko alert bhej diya gaya.`
                            )}
                          </span>
                        </div>
                        {c.remarks && (
                          <div className="text-[11px] font-normal pl-6 text-rose-700 dark:text-rose-300">
                            {tr('Rejection Notes', 'ریجیکشن نوٹس', 'Rejection Notes')}: {c.remarks}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-muted mb-1">{tr('Checked Qty', 'چیک شدہ', 'Checked Qty')}</label>
                        <input
                          type="number"
                          min={0}
                          max={c.totalQty}
                          value={d.checkedQty}
                          onChange={(e) => updateDraft(c.lineItemId, c, { checkedQty: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-emerald-600 mb-1">{tr('Passed Qty', 'پاس شدہ', 'Passed Qty')}</label>
                        <input
                          type="number"
                          min={0}
                          max={c.totalQty}
                          value={d.passedQty}
                          onChange={(e) => updateDraft(c.lineItemId, c, { passedQty: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-rose-600 mb-1">{tr('Rejected Qty', 'ریجیکٹ', 'Rejected Qty')}</label>
                        <input
                          type="number"
                          min={0}
                          max={c.totalQty}
                          value={d.rejectedQty}
                          onChange={(e) => updateDraft(c.lineItemId, c, { rejectedQty: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-purple-600 mb-1">{tr('In Rework Qty', 'ری ورک', 'Rework Qty')}</label>
                        <input
                          type="number"
                          min={0}
                          max={c.totalQty}
                          value={d.reworkQty}
                          onChange={(e) => updateDraft(c.lineItemId, c, { reworkQty: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-xl border border-purple-300 bg-white dark:bg-slate-900 font-mono text-xs"
                        />
                      </div>
                    </div>

                    {/* Live Piece Accounting Check */}
                    <div
                      className={`px-3.5 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 ${
                        diff === 0
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200'
                      }`}
                    >
                      {diff === 0 ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Checked ({d.checkedQty}) = Passed ({d.passedQty}) + Rejected ({d.rejectedQty}) + Rework ({d.reworkQty})</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4" />
                          <span>{Math.abs(diff)} pcs unaccounted — counts must balance before saving.</span>
                        </>
                      )}
                    </div>

                    {(Number(d.rejectedQty) > 0 || Number(d.reworkQty) > 0) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                            {tr('Defect Category', 'نقص کی قسم', 'Defect Category')}
                          </label>
                          <select
                            value={d.defectCategory}
                            onChange={(e) => updateDraft(c.lineItemId, c, { defectCategory: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs"
                          >
                            {DEFECT_CATEGORIES.map((dc) => (
                              <option key={dc} value={dc}>{dc}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                            {tr('Source Department', 'ذمہ دار شعبہ', 'Source Department')}
                          </label>
                          <select
                            value={d.sourceDepartment}
                            onChange={(e) => updateDraft(c.lineItemId, c, { sourceDepartment: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs"
                          >
                            {SOURCE_DEPARTMENTS.map((sd) => (
                              <option key={sd} value={sd}>{sd}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Detailed Inspection / Rejection Notes */}
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-muted mb-1">
                        {Number(d.rejectedQty) > 0
                          ? tr(
                              'Specific Rejection Reason & Inspector Notes *',
                              'ریجیکشن کی تفصیلی وجہ اور انسپکٹر نوٹس *',
                              'Rejection ki Tafseeli Wajah aur Notes *'
                            )
                          : tr(
                              'Inspection Notes (Optional)',
                              'معائنہ نوٹس (اختیاری)',
                              'Inspection Notes (Optional)'
                            )}
                      </label>
                      <textarea
                        rows={2}
                        value={d.remarks}
                        onChange={(e) => updateDraft(c.lineItemId, c, { remarks: e.target.value })}
                        placeholder={tr(
                          'Describe exact defect location, seam/print issue, size affected, or corrective action needed...',
                          'نقص کی صحیح جگہ، سلائی یا پرنٹ کا مسئلہ، یا متاثرہ سائز لکھیں...',
                          'Defect ki jagah, silai/print ka masla ya affected size tafseel se likhein...'
                        )}
                        className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs resize-none focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <Link
                        href={`/jobs/${c.jobNo}`}
                        className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-1"
                      >
                        {tr('Open Full Job Card', 'مکمل جاب کارڈ کھولیں', 'Job Card Kholein')} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        disabled={isBusy || diff !== 0}
                        onClick={() => handleSaveInspection(c)}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{tr('Save QC Inspection', 'معائنہ محفوظ کریں', 'QC Inspection Save Karein')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      </>
      )}
    </motion.div>
  );
}
