'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import {
  Layers,
  Search,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Truck,
  Loader2,
  RefreshCw,
  Factory,
  Calendar,
  Target,
  Flame,
  Receipt,
  Palette,
} from 'lucide-react';

const FLOOR_STAGES = [
  { key: 'printing', label: 'Printing', short: 'Print' },
  { key: 'heatTransfer', altKey: 'heat_transfer', label: 'Heat Transfer', short: 'Heat' },
  { key: 'cutting', label: 'Cutting', short: 'Cut' },
  { key: 'stitching', label: 'Stitching', short: 'Stitch' },
  { key: 'quality', altKey: 'qc', label: 'QC', short: 'QC' },
  { key: 'packing', label: 'Packing', short: 'Pack' },
  { key: 'dispatch', label: 'Dispatch', short: 'Ship' },
];

function normalizeStageKey(raw: string): string {
  const s = (raw || '').toLowerCase();
  if (s === 'heat_transfer' || s === 'heattransfer') return 'heatTransfer';
  if (s === 'qc' || s === 'quality') return 'quality';
  if (s === 'dispatched') return 'dispatch';
  return raw;
}

function getDaysUntil(dateStr: string): { label: string; tone: string } {
  if (!dateStr || dateStr === 'TBD') {
    return { label: 'TBD', tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  }
  const diffDays = Math.ceil(
    (new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) {
    return { label: `${Math.abs(diffDays)}d overdue`, tone: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
  }
  if (diffDays === 0) {
    return { label: 'Due Today', tone: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  }
  if (diffDays <= 3) {
    return { label: `${diffDays}d left`, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' };
  }
  return { label: `${diffDays}d left`, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' };
}

export default function MasterJobsPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser, currentRole } = useRole();

  const isCoordinator = currentRole === 'hamza';
  const isMubasher = currentRole === 'mubasher';
  const isDesigner = currentRole === 'usman';
  const isAccounts = currentRole === 'umair';

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'urgent'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'dispatched'>('active');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [targetFilter, setTargetFilter] = useState<'all' | 'needs_target' | 'targeted'>('all');
  const [billingFilter, setBillingFilter] = useState<'all' | 'pending' | 'billed'>('all');
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ total: 0, active: 0, dispatched: 0 });
  const [karachiTime, setKarachiTime] = useState('');

  useEffect(() => {
    setPriorityFilter('all');
    setStatusFilter('active');
    setStageFilter('all');
    setTargetFilter('all');
    setBillingFilter('all');
  }, [currentRole]);

  useEffect(() => {
    const updateTime = () => {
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
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const url = `/api/data/jobs?role=${encodeURIComponent(currentRole)}&userId=${encodeURIComponent(currentUser.id)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const list = data.jobs || [];
        setCounts({
          total: data.totalCount || data.count || list.length,
          active: data.activeCount ?? list.filter((j: any) => j.isActive).length,
          dispatched: data.dispatchedCount ?? list.filter((j: any) => !j.isActive).length,
        });

        setJobs(
          list.map((j: any) => {
            const firstItem = j.items?.[0] || {};
            const normStage = normalizeStageKey(j.currentStage || 'cutting');
            const stageObj =
              firstItem.stages?.[normStage] ||
              firstItem.stages?.[j.currentStage] ||
              firstItem.stages?.printing ||
              null;

            return {
              id: j.id,
              jobNo: j.job_no ?? j.jobNo,
              party: j.party || 'DIRECT CLIENT',
              client: j.client || 'Standard Production',
              orderDate: j.order_date || j.created_at?.slice(0, 10) || '—',
              deliveryDate: j.delivery_date || 'TBD',
              priority: j.priority || 'Normal',
              quotationStatus: j.quotation_status || 'Approved',
              billingStatus: j.billing_status || 'Bill Pending',
              product: firstItem.product || 'Garment Set',
              fabric: firstItem.fabric || '',
              qty:
                j.totalQty ||
                j.items?.reduce((acc: number, it: any) => acc + (Number(it.qty) || 0), 0) ||
                0,
              currentStage: normStage,
              rawStage: j.currentStage || 'cutting',
              targetQty: stageObj?.targetQty || null,
              targetDate: stageObj?.targetDate || null,
              targetTiming: stageObj?.targetTiming || null,
              isActive: j.isActive ?? j.currentStage !== 'Dispatched',
            };
          })
        );
      }
    } catch (err) {
      console.error('Failed to load jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [currentRole, currentUser.id]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    FLOOR_STAGES.forEach((s) => (map[s.key] = 0));
    jobs
      .filter((j) => j.isActive)
      .forEach((j) => {
        if (map[j.currentStage] !== undefined) {
          map[j.currentStage] += 1;
        }
      });
    return map;
  }, [jobs]);

  const urgentCount = useMemo(
    () => jobs.filter((j) => j.priority === 'Urgent' || j.priority === 'Emergency').length,
    [jobs]
  );
  const targetedCount = useMemo(() => jobs.filter((j) => j.isActive && j.targetQty).length, [jobs]);
  const needsTargetCount = useMemo(() => jobs.filter((j) => j.isActive && !j.targetQty).length, [jobs]);
  const billPendingCount = useMemo(
    () => jobs.filter((j) => j.billingStatus === 'Bill Pending').length,
    [jobs]
  );
  const billedCount = useMemo(() => jobs.filter((j) => j.billingStatus === 'Billed').length, [jobs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (statusFilter === 'active' && !j.isActive) return false;
      if (statusFilter === 'dispatched' && j.isActive) return false;
      if (priorityFilter === 'urgent' && j.priority !== 'Urgent' && j.priority !== 'Emergency') {
        return false;
      }
      if (stageFilter !== 'all' && j.currentStage !== stageFilter) {
        return false;
      }
      if (targetFilter === 'needs_target' && j.targetQty) return false;
      if (targetFilter === 'targeted' && !j.targetQty) return false;
      if (billingFilter === 'pending' && j.billingStatus !== 'Bill Pending') return false;
      if (billingFilter === 'billed' && j.billingStatus !== 'Billed') return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          String(j.jobNo).includes(q) ||
          j.party?.toLowerCase().includes(q) ||
          j.client?.toLowerCase().includes(q) ||
          j.product?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jobs, statusFilter, priorityFilter, stageFilter, targetFilter, billingFilter, search]);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const headerTitle = isUrdu
    ? 'پروڈکشن جابز'
    : isRoman
    ? 'Production Jobs'
    : isCoordinator
    ? 'Stage Target & Schedule Board'
    : isMubasher
    ? 'Shop Floor Execution Board'
    : isDesigner
    ? 'Pre-Print & Heat Transfer Queue'
    : isAccounts
    ? 'Billing & Dispatch Job Ledger'
    : 'Factory Production Board';

  const headerDesc = isCoordinator
    ? 'Assign daily qty targets, dates, and shift timings per floor stage & track deadlines'
    : isMubasher
    ? 'Live floor load across all 7 stations with daily stage targets & urgency flags'
    : isDesigner
    ? 'Batches queued for Sublimation Printing and Heat Transfer artwork execution'
    : isAccounts
    ? 'Quotation sign-offs, pending bills, and shipment readiness across all jobs'
    : '7-stage floor progression, daily stage targets, urgency flags, and dispatch countdowns';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* Top Role-Aware Factory Floor Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/60 dark:from-emerald-950/30 dark:via-surface dark:to-teal-950/20 border border-emerald-200/80 dark:border-emerald-900/60 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-[10px] font-bold uppercase tracking-wider">
              <Factory className="w-3 h-3" /> Factory Floor Live
            </span>
            <span>{todayStr}</span>
            <span>•</span>
            <span>{karachiTime || '...'}</span>
            <span>• {counts.active} Active Batches</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
            {headerTitle} — {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">{headerDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Job #, Party, Product..."
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-emerald-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-60 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="button"
            onClick={loadJobs}
            className="px-4 py-2 rounded-xl border border-emerald-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50/50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Role-Specific Action Cards Strip */}
      {isCoordinator && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => {
              setTargetFilter((t) => (t === 'needs_target' ? 'all' : 'needs_target'));
              setStatusFilter('active');
            }}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              targetFilter === 'needs_target'
                ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs'
                : 'border-amber-200/70 dark:border-amber-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-amber-700 dark:text-amber-300">
              <span>Needs Stage Target</span>
              <Target className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{needsTargetCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active batches without shift quota</div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetFilter((t) => (t === 'targeted' ? 'all' : 'targeted'));
              setStatusFilter('active');
            }}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              targetFilter === 'targeted'
                ? 'border-teal-400 bg-teal-50/70 dark:bg-teal-950/30 shadow-xs'
                : 'border-teal-200/70 dark:border-teal-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-teal-700 dark:text-teal-300">
              <span>Targets Scheduled</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{targetedCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Daily qty &amp; shift assigned</div>
          </button>

          <button
            type="button"
            onClick={() => setPriorityFilter((p) => (p === 'urgent' ? 'all' : 'urgent'))}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              priorityFilter === 'urgent'
                ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 shadow-xs'
                : 'border-rose-200/70 dark:border-rose-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-rose-700 dark:text-rose-300">
              <span>Urgent / Emergency</span>
              <Flame className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{urgentCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Priority escalation watch</div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetFilter('all');
              setPriorityFilter('all');
              setStageFilter('all');
              setStatusFilter('active');
            }}
            className="p-4 rounded-2xl border border-emerald-200/70 dark:border-emerald-900/40 bg-white dark:bg-surface text-left transition cursor-pointer hover:border-emerald-400"
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <span>Active Floor</span>
              <Layers className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{counts.active}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Click a station below to plan</div>
          </button>
        </div>
      )}

      {isAccounts && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setBillingFilter((b) => (b === 'pending' ? 'all' : 'pending'))}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              billingFilter === 'pending'
                ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs'
                : 'border-amber-200/70 dark:border-amber-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-amber-700 dark:text-amber-300">
              <span>Bill Pending</span>
              <Receipt className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{billPendingCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Awaiting final invoice / settlement</div>
          </button>

          <button
            type="button"
            onClick={() => setBillingFilter((b) => (b === 'billed' ? 'all' : 'billed'))}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              billingFilter === 'billed'
                ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
                : 'border-emerald-200/70 dark:border-emerald-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <span>Billed Batches</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{billedCount}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Invoices finalized</div>
          </button>

          <button
            type="button"
            onClick={() => {
              setBillingFilter('all');
              setStageFilter('dispatch');
              setStatusFilter('active');
            }}
            className="p-4 rounded-2xl border border-blue-200/70 dark:border-blue-900/40 bg-white dark:bg-surface text-left transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-blue-700 dark:text-blue-300">
              <span>At Dispatch Gate</span>
              <Truck className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
              {stageCounts.dispatch || 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Ready for payment release</div>
          </button>

          <button
            type="button"
            onClick={() => {
              setBillingFilter('all');
              setStageFilter('all');
              setStatusFilter('all');
            }}
            className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-slate-600 dark:text-slate-300">
              <span>Total Batches</span>
              <Layers className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{counts.total}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Active &amp; dispatched</div>
          </button>
        </div>
      )}

      {isDesigner && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={() => setStageFilter('printing')}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              stageFilter === 'printing'
                ? 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-xs'
                : 'border-indigo-200/70 dark:border-indigo-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-indigo-700 dark:text-indigo-300">
              <span>Sublimation Printing</span>
              <Palette className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
              {stageCounts.printing || 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Rip &amp; print artwork files</div>
          </button>

          <button
            type="button"
            onClick={() => setStageFilter('heatTransfer')}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              stageFilter === 'heatTransfer'
                ? 'border-purple-400 bg-purple-50/70 dark:bg-purple-950/30 shadow-xs'
                : 'border-purple-200/70 dark:border-purple-900/40 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-purple-700 dark:text-purple-300">
              <span>Heat Transfer Press</span>
              <Layers className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
              {stageCounts.heatTransfer || 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Calender &amp; sublimation transfer</div>
          </button>

          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              stageFilter === 'all'
                ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
                : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-mono font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <span>All Active Floor</span>
              <Factory className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">{counts.active}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Full production visibility</div>
          </button>
        </div>
      )}

      {/* Interactive 7-Stage Floor Heatmap Strip */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            <span>Floor Station Load (Click stage to filter)</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setStageFilter('all');
                setStatusFilter('active');
                setPriorityFilter('all');
                setTargetFilter('all');
                setBillingFilter('all');
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                stageFilter === 'all' && statusFilter === 'active' && priorityFilter === 'all' && targetFilter === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Active ({counts.active})
            </button>
            <button
              type="button"
              onClick={() => setPriorityFilter((p) => (p === 'urgent' ? 'all' : 'urgent'))}
              className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                priorityFilter === 'urgent'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
              }`}
            >
              <Flame className="w-3 h-3" /> Urgent ({urgentCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setStageFilter('all');
                setStatusFilter((s) => (s === 'dispatched' ? 'active' : 'dispatched'));
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer ${
                statusFilter === 'dispatched'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Truck className="w-3 h-3" /> Dispatched ({counts.dispatched})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {FLOOR_STAGES.map((st, idx) => {
            const count = stageCounts[st.key] || 0;
            const selected = stageFilter === st.key;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => {
                  setStatusFilter('active');
                  setStageFilter((prev) => (prev === st.key ? 'all' : st.key));
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  selected
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 shadow-2xs'
                    : count > 0
                    ? 'border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/20 dark:bg-emerald-950/10 hover:border-emerald-400'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>STG 0{idx + 1}</span>
                  {count > 0 && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1 truncate">
                  {st.label}
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">{count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Production Batch Cards with Role-Specific Metrics + 7-Stage Pipeline */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading factory floor batches...
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-14 text-center text-sm text-slate-500">
            No production jobs match the current filter.
          </div>
        ) : (
          filteredJobs.map((job) => {
            const activeStageIndex = Math.max(
              0,
              FLOOR_STAGES.findIndex((s) => s.key === job.currentStage)
            );
            const deliveryInfo = getDaysUntil(job.deliveryDate);
            const isUrgent = job.priority === 'Urgent' || job.priority === 'Emergency';

            return (
              <div
                key={job.jobNo}
                className={`rounded-2xl border bg-white dark:bg-surface p-4 sm:p-5 transition hover:shadow-sm space-y-4 ${
                  job.priority === 'Emergency'
                    ? 'border-rose-300 dark:border-rose-900/70'
                    : isUrgent
                    ? 'border-amber-300 dark:border-amber-900/70'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Job Identity */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-sm font-black shrink-0">
                      #{job.jobNo}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                          {job.party}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            job.priority === 'Emergency'
                              ? 'bg-rose-100 text-rose-700'
                              : job.priority === 'Urgent'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {isUrgent && <AlertCircle className="w-3 h-3" />}
                          {job.priority}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                          {job.qty} pcs
                        </span>
                        {(isAccounts || currentRole === 'owner') && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              job.billingStatus === 'Billed'
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            }`}
                          >
                            {job.billingStatus}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {job.product}
                        {job.fabric ? ` • ${job.fabric}` : ''}
                        {job.client ? ` • ${job.client}` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Role-Tailored Badges + Action */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {!isAccounts && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                          job.targetQty
                            ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Target className="w-3.5 h-3.5" />
                        {job.targetQty
                          ? `Target: ${job.targetQty} pcs${job.targetTiming ? ` • ${job.targetTiming.split(' ')[0]}` : ''}`
                          : 'Target Not Set'}
                      </span>
                    )}

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${deliveryInfo.tone}`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{job.deliveryDate}</span>
                      <span className="font-mono font-bold">({deliveryInfo.label})</span>
                    </span>

                    <Link
                      href={`/jobs/${job.jobNo}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-2xs"
                    >
                      <span>{isCoordinator ? 'Set Stage Targets' : 'Open Job Card'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Visual 7-Stage Progress Track */}
                <div className="grid grid-cols-7 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  {FLOOR_STAGES.map((st, idx) => {
                    const isDone = !job.isActive || idx < activeStageIndex;
                    const isCurrent = job.isActive && idx === activeStageIndex;
                    return (
                      <div key={st.key} className="space-y-1">
                        <div
                          className={`h-1.5 rounded-full transition-all ${
                            isDone
                              ? 'bg-emerald-500'
                              : isCurrent
                              ? 'bg-teal-500 animate-pulse'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                        <div
                          className={`text-[10px] font-mono truncate flex items-center gap-1 ${
                            isCurrent
                              ? 'text-teal-700 dark:text-teal-300 font-extrabold'
                              : isDone
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {isDone && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                          <span className="hidden sm:inline">{st.label}</span>
                          <span className="sm:hidden">{st.short}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
