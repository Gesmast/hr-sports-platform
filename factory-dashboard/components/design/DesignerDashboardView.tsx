'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Factory,
  Flame,
  Layers,
  Loader2,
  LockOpen,
  MessageSquareText,
  Palette,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { formatHMS } from '@/lib/sla-engine';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface DesignerInquiryRow {
  id: string;
  reference_id?: string;
  garment_type?: string;
  quantity?: number;
  status?: string;
  assigned_designer_id?: string | null;
  assigned_at?: string | null;
  first_response_at?: string | null;
  client_approval_unlocked?: boolean;
  created_at?: string;
  user?: {
    full_name?: string | null;
    company_name?: string | null;
  };
}

interface CatalogOrderSpecRow {
  id: string;
  order_number: string;
  order_status: string;
  total_quantity: number;
  profile?: { full_name?: string | null; company_name?: string | null };
  items?: Array<{
    id: string;
    design_title: string;
    colorway_name?: string | null;
    collar_name?: string | null;
    logo_url?: string | null;
    customization_details?: Record<string, any>;
  }>;
}

interface FloorPrintJobRow {
  id: string;
  job_no?: number;
  jobNo?: number;
  party?: string;
  client?: string;
  priority?: string;
  delivery_date?: string;
  currentStage?: string;
  totalQty?: number;
  isActive?: boolean;
  items?: Array<{
    product?: string;
    qty?: number;
    fabric?: string;
    process_type?: string;
  }>;
}

export function DesignerDashboardView() {
  const { currentUser, currentRole } = useRole();
  const isOwner = currentRole === 'owner';

  const [activeTab, setActiveTab] = useState<'queue' | 'print_floor' | 'orders'>('queue');
  const [showAllTeam, setShowAllTeam] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [inquiries, setInquiries] = useState<DesignerInquiryRow[]>([]);
  const [floorJobs, setFloorJobs] = useState<FloorPrintJobRow[]>([]);
  const [catalogOrders, setCatalogOrders] = useState<CatalogOrderSpecRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const updateClock = () => {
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
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inqRes, jobRes, ordRes] = await Promise.all([
        fetch('/api/data/inquiries'),
        fetch('/api/data/jobs'),
        fetch('/api/admin/orders/pending'),
      ]);
      const inqJson = await inqRes.json();
      const jobJson = await jobRes.json();
      const ordJson = await ordRes.json();

      setInquiries(inqJson.inquiries || []);
      setFloorJobs(jobJson.jobs || []);
      setCatalogOrders(ordJson.orders || []);
    } catch (err) {
      console.error('Failed to load designer desk:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Strict per-designer isolation: Usman, Shahzaib, and Faizan ONLY see their own assigned inquiries
  const myInquiries = useMemo(
    () => inquiries.filter((i) => i.assigned_designer_id === currentUser.id),
    [inquiries, currentUser.id]
  );

  const visibleInquiries = useMemo(() => {
    const base = isOwner && showAllTeam ? inquiries : myInquiries;
    return base.filter((i) => {
      if (i.status === 'cancelled') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const ref = (i.reference_id || i.id).toLowerCase();
        const party = (i.user?.company_name || i.user?.full_name || '').toLowerCase();
        const garment = (i.garment_type || '').toLowerCase();
        return ref.includes(q) || party.includes(q) || garment.includes(q);
      }
      return true;
    });
  }, [isOwner, showAllTeam, inquiries, myInquiries, searchQuery]);

  // Jobs waiting at Sublimation Printing or Heat Transfer Press
  const printAndTransferJobs = useMemo(() => {
    return floorJobs.filter((j) => {
      if (j.isActive === false) return false;
      const st = (j.currentStage || '').toLowerCase();
      return st === 'printing' || st === 'heattransfer' || st === 'heat_transfer';
    });
  }, [floorJobs]);

  const awaitingReplyCount = useMemo(
    () =>
      myInquiries.filter(
        (i) => !i.first_response_at && !['design_approved', 'quoted', 'completed', 'cancelled'].includes(i.status || '')
      ).length,
    [myInquiries]
  );

  const activeDesignCount = useMemo(
    () =>
      myInquiries.filter((i) => ['pending_designer', 'in_design'].includes(i.status || '')).length,
    [myInquiries]
  );

  const awaitingApprovalCount = useMemo(
    () =>
      myInquiries.filter((i) => i.client_approval_unlocked && i.status === 'in_design').length,
    [myInquiries]
  );

  const approvedCount = useMemo(
    () =>
      myInquiries.filter((i) =>
        ['design_approved', 'pending_quotation', 'quoted', 'completed'].includes(i.status || '')
      ).length,
    [myInquiries]
  );

  const handleUnlockApproval = async (inquiryId: string) => {
    setUnlockingId(inquiryId);
    try {
      const res = await fetch(`/api/data/inquiries/${inquiryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientApprovalUnlocked: true }),
      });
      if (res.ok) await loadAll();
    } finally {
      setUnlockingId(null);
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
      {/* Top Personalized Designer Header (Matches Owner & Coordinator Design) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <Palette className="w-3.5 h-3.5 text-indigo-600" />
            <span>{todayStr}</span>
            <span>•</span>
            <span className="text-slate-700 dark:text-slate-300">{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">• Personal Design Desk ({currentUser.email})</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            Aslam-o-Alaikum! {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Private Design Workspace • Only inquiries assigned to {currentUser.name} • 8h first-reply countdown &amp; pre-print floor artwork
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ref, client, garment..."
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white w-56 focus:outline-none focus:border-slate-400"
            />
          </div>
          <QuickPingButton defaultTargetRole="hamza" label="Ping Coordinator / Owner" compact={false} />
          <button
            type="button"
            onClick={loadAll}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 4 KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Needs 1st Reply (8h)</span>
            <Clock className={`w-4 h-4 ${awaitingReplyCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {awaitingReplyCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Assigned to {currentUser.name}</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Mockups &amp; Proofs</span>
            <LockOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {activeDesignCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{awaitingApprovalCount} unlocked for approval</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('print_floor')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Printing &amp; Transfer Jobs</span>
            <Printer className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {printAndTransferJobs.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Active floor batches</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Design Approved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {approvedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Completed &amp; handed off</div>
        </button>
      </div>

      {/* Tab Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'queue', label: `My Assigned Inquiries (${visibleInquiries.length})` },
              { id: 'print_floor', label: `Print & Heat Transfer Queue (${printAndTransferJobs.length})` },
              { id: 'orders', label: `Catalog Order Artwork (${catalogOrders.length})` },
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

        {activeTab === 'queue' && isOwner && (
          <label className="flex items-center gap-1.5 text-xs text-muted px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showAllTeam}
              onChange={(e) => setShowAllTeam(e.target.checked)}
            />
            Owner View: Show all designers
          </label>
        )}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface py-16 flex items-center justify-center text-sm text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading {currentUser.name}&apos;s design workspace...
        </div>
      ) : activeTab === 'queue' ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          {visibleInquiries.length === 0 ? (
            <div className="p-14 text-center text-sm text-slate-500">
              No customer inquiries are currently assigned to {currentUser.name}.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {visibleInquiries.map((inq) => {
                const createdMs = inq.created_at ? new Date(inq.created_at).getTime() : nowMs;
                const assignedMs = inq.assigned_at ? new Date(inq.assigned_at).getTime() : createdMs;
                const masterDiffMs = createdMs + 24 * 3600 * 1000 - nowMs;
                const desDiffMs = assignedMs + 8 * 3600 * 1000 - nowMs;
                const hasReplied = Boolean(inq.first_response_at);
                const isDone =
                  hasReplied ||
                  ['design_approved', 'pending_quotation', 'quoted', 'completed'].includes(inq.status || '');

                return (
                  <div
                    key={inq.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                          #{inq.reference_id || inq.id.slice(0, 8)}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                          {(inq.status || 'pending').replace(/_/g, ' ')}
                        </span>
                        {inq.client_approval_unlocked && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold">
                            Approval Unlocked
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                        {inq.user?.company_name || inq.user?.full_name || 'Customer'} •{' '}
                        {inq.garment_type || 'Custom Apparel'} •{' '}
                        <strong className="text-slate-900 dark:text-white">{inq.quantity || 0} pcs</strong>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono pt-1">
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isDone
                              ? 'text-emerald-600'
                              : desDiffMs <= 0
                              ? 'text-rose-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {isDone ? (
                            '8h Reply Completed'
                          ) : desDiffMs > 0 ? (
                            <>
                              <Clock className="w-3 h-3" /> 8h Reply: {formatHMS(desDiffMs)} left
                            </>
                          ) : (
                            <>
                              <Flame className="w-3 h-3" /> 8h Overdue: {formatHMS(desDiffMs)}
                            </>
                          )}
                        </span>

                        {!isDone && (
                          <span className="text-slate-400">
                            • 24h Total: {masterDiffMs > 0 ? `${formatHMS(masterDiffMs)} left` : `Overdue ${formatHMS(masterDiffMs)}`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!inq.client_approval_unlocked &&
                        ['pending_designer', 'in_design'].includes(inq.status || '') && (
                          <button
                            type="button"
                            disabled={unlockingId === inq.id}
                            onClick={() => handleUnlockApproval(inq.id)}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <LockOpen className="w-3.5 h-3.5" />
                            Unlock Client Approval
                          </button>
                        )}
                      <Link
                        href={`/inquiries/${inq.id}`}
                        className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 transition"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        Open Chat &amp; Mockups
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'print_floor' ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Factory className="w-4 h-4 text-purple-600" />
              Active Sublimation Printing &amp; Heat Transfer Batches
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <Link
                href="/stations/printing"
                className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold hover:underline"
              >
                Printing Station →
              </Link>
              <Link
                href="/stations/heat-transfer"
                className="px-3 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-semibold hover:underline"
              >
                Heat Transfer →
              </Link>
            </div>
          </div>
          {printAndTransferJobs.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No active batches currently sitting at Printing or Heat Transfer.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {printAndTransferJobs.map((job) => {
                const jNo = job.job_no ?? job.jobNo;
                const first = job.items?.[0];
                return (
                  <div key={jNo} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                          #{jNo}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-semibold capitalize">
                          {job.currentStage}
                        </span>
                        {(job.priority === 'Urgent' || job.priority === 'Emergency') && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">
                            {job.priority}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {job.party} • {first?.product || 'Garment Set'} ({job.totalQty || first?.qty || 0} pcs) • Delivery:{' '}
                        {job.delivery_date || 'TBD'}
                      </div>
                    </div>
                    <Link
                      href={`/jobs/${jNo}`}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                    >
                      Open Job Card →
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          {catalogOrders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No pending catalog orders with artwork.</div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {catalogOrders.map((ord) => (
                <div key={ord.id} className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      #{ord.order_number} ({ord.total_quantity} pcs)
                    </span>
                    <span className="text-xs text-slate-500">
                      {ord.profile?.company_name || ord.profile?.full_name || 'Customer'}
                    </span>
                  </div>
                  {(ord.items || []).map((item) => (
                    <div key={item.id} className="text-xs text-slate-500 flex flex-wrap gap-4">
                      <span className="text-slate-900 dark:text-white font-medium">{item.design_title}</span>
                      {item.colorway_name && <span>Colorway: {item.colorway_name}</span>}
                      {item.collar_name && <span>Collar: {item.collar_name}</span>}
                      {item.logo_url && (
                        <a
                          href={item.logo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          Artwork <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
