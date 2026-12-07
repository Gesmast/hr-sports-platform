'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Clock,
  ExternalLink,
  Layers,
  Loader2,
  MessageSquareText,
  PackageCheck,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { calculateInquiryTimers } from '@/lib/sla-engine';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface InquiryRow {
  id: string;
  reference_id?: string;
  garment_type?: string;
  quantity?: number;
  status?: string;
  assigned_designer_id?: string | null;
  assigned_at?: string | null;
  first_response_at?: string | null;
  created_at?: string;
  user?: {
    full_name?: string | null;
    company_name?: string | null;
    email?: string | null;
  };
}

interface PendingCatalogOrder {
  id: string;
  order_number: string;
  order_status: string;
  order_type: string;
  total_quantity: number;
  items_total: number;
  hold_note?: string | null;
  hold_expires_at?: string | null;
  created_at: string;
  shipping_address?: Record<string, string>;
  profile?: { full_name?: string | null; company_name?: string | null };
  items?: Array<{
    id: string;
    design_title: string;
    design_sku?: string | null;
    colorway_name?: string | null;
    fabric_name?: string | null;
    collar_name?: string | null;
    size_breakdown?: Record<string, number>;
    logo_url?: string | null;
  }>;
}

interface JobRow {
  job_no?: number;
  jobNo?: number;
  party: string;
  client?: string;
  delivery_date?: string;
  deliveryDate?: string;
  priority?: string;
  currentStage?: string;
  totalQty?: number;
  isActive?: boolean;
}

export function CoordinatorDashboardView() {
  const { currentUser, staffList } = useRole();
  const [activeTab, setActiveTab] = useState<'triage' | 'catalog' | 'schedule'>('triage');
  const [searchQuery, setSearchQuery] = useState('');
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingCatalogOrder[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [expandedJobNo, setExpandedJobNo] = useState<number | null>(null);
  const [targetStageKey, setTargetStageKey] = useState<string>('cutting');
  const [targetQtyInput, setTargetQtyInput] = useState<string>('');
  const [targetDateInput, setTargetDateInput] = useState<string>(new Date().toISOString().slice(0, 10));
  const [targetTimingInput, setTargetTimingInput] = useState<string>('Morning');
  const [savingJobNo, setSavingJobNo] = useState<number | null>(null);
  const [jobToast, setJobToast] = useState<string | null>(null);

  // Live Karachi Clock matching Owner Dashboard
  const [karachiTime, setKarachiTime] = useState('');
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

  const designers = useMemo(() => staffList.filter((s) => s.role === 'usman'), [staffList]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inqRes, ordRes, jobRes] = await Promise.all([
        fetch('/api/data/inquiries'),
        fetch('/api/admin/orders/pending'),
        fetch('/api/data/jobs'),
      ]);
      const inqJson = await inqRes.json();
      const ordJson = await ordRes.json();
      const jobJson = await jobRes.json();

      setInquiries(inqJson.inquiries || []);
      setPendingOrders(ordJson.orders || []);
      setJobs(jobJson.jobs || []);
      fetch('/api/admin/sla-check', { method: 'POST' }).catch(() => {});
    } catch (err) {
      console.error('Failed to load coordinator data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssignDesigner = async (inquiryId: string, designerId: string) => {
    if (!designerId) return;
    setAssigningId(inquiryId);
    try {
      const res = await fetch(`/api/data/inquiries/${inquiryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignedDesignerId: designerId,
          status: 'in_design',
        }),
      });
      if (res.ok) await loadAll();
    } finally {
      setAssigningId(null);
    }
  };

  const handleOrderDecision = async (orderId: string, body: Record<string, unknown>) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || 'Action failed');
        return;
      }
      await loadAll();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleJobPatch = async (jobNumber: number, payload: Record<string, unknown>, successText: string) => {
    setSavingJobNo(jobNumber);
    try {
      const res = await fetch(`/api/data/jobs/${jobNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setJobToast(successText);
        setTimeout(() => setJobToast(null), 3000);
        await loadAll();
      }
    } finally {
      setSavingJobNo(null);
    }
  };

  const unassignedInquiries = useMemo(
    () =>
      inquiries.filter(
        (i) => !i.assigned_designer_id && i.status !== 'cancelled' && i.status !== 'completed'
      ),
    [inquiries]
  );

  const slaOverdueCount = useMemo(
    () =>
      inquiries.filter((i) => {
        if (i.first_response_at || ['completed', 'cancelled', 'quoted'].includes(i.status || '')) {
          return false;
        }
        const t = calculateInquiryTimers({
          createdAt: i.created_at,
          assignedAt: i.assigned_at,
          firstResponseAt: i.first_response_at,
          isAssigned: Boolean(i.assigned_designer_id),
        });
        return t.coordinator16h.isOverdue || t.master24h.isOverdue || Boolean(t.designer8h?.isOverdue);
      }).length,
    [inquiries]
  );

  const pendingMaterialCount = useMemo(
    () => pendingOrders.filter((o) => o.order_status === 'pending_approval').length,
    [pendingOrders]
  );

  const designerWorkload = useMemo(
    () =>
      designers.map((d) => ({
        ...d,
        activeCount: inquiries.filter(
          (i) =>
            i.assigned_designer_id === d.id &&
            !['completed', 'cancelled', 'quoted'].includes(i.status || '')
        ).length,
      })),
    [designers, inquiries]
  );

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (i) =>
        i.reference_id?.toLowerCase().includes(q) ||
        i.garment_type?.toLowerCase().includes(q) ||
        i.user?.company_name?.toLowerCase().includes(q) ||
        i.user?.full_name?.toLowerCase().includes(q)
    );
  }, [inquiries, searchQuery]);

  const formatAge = (iso?: string) => {
    if (!iso) return '—';
    const diffMins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (diffMins < 60) return `${diffMins}m ago`;
    const hrs = Math.floor(diffMins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const tabs = [
    { id: 'triage' as const, label: 'Inquiry Triage & Designers', icon: Users, count: inquiries.length },
    { id: 'catalog' as const, label: 'Pending Material Approvals', icon: PackageCheck, count: pendingOrders.length },
    { id: 'schedule' as const, label: 'Production Jobs', icon: Layers, count: jobs.length },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* 1. Top Greeting & Action Bar (Matching Owner Dashboard) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{todayStr}</span>
            <span>•</span>
            <span className="text-slate-700 dark:text-slate-300">{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">• Factory Shift Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            Aslam-o-Alaikum! {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Operations Coordination Desk • 16h assign window • 24h response clock • Material approvals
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
          <QuickPingButton defaultTargetRole="owner" label="Ping Owner" compact={false} />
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

      {/* 2. KPI Tiles (Matching Owner Tile Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('triage')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Unassigned Inquiries</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {unassignedInquiries.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">16h assignment target</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('triage')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue Alerts</span>
            <AlertTriangle className={`w-4 h-4 ${slaOverdueCount > 0 ? 'text-red-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {slaOverdueCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">16h assign / 8h reply / 24h max</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Material Check</span>
            <PackageCheck className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {pendingMaterialCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Catalog orders awaiting verify</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Production Jobs</span>
            <Layers className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {jobs.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Live on factory floor</div>
        </button>
      </div>

      {/* 3. Segmented Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                  isActive ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 4. Tab Body */}
      {loading ? (
        <div className="py-16 flex items-center justify-center text-sm text-slate-500 gap-2 bg-white dark:bg-surface rounded-3xl border border-slate-200/80 dark:border-slate-800">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading coordinator workspace...
        </div>
      ) : activeTab === 'triage' ? (
        <div className="space-y-5">
          {/* Designer Workload Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {designerWorkload.map((d) => (
              <div
                key={d.id}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface flex items-center justify-between shadow-2xs"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{d.name}</div>
                  <div className="text-xs text-slate-500">{d.email}</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {d.activeCount}
                  </div>
                  <div className="text-[11px] text-slate-500">Active inquiries</div>
                </div>
              </div>
            ))}
          </div>

          {/* Inquiries Triage Table */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Inbound Custom Inquiries (24h Customer Clock)
              </h2>
              <Link href="/inquiries" className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
                All Inquiries <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {filteredInquiries.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No matching inquiries found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Reference</th>
                      <th className="px-5 py-3 font-semibold">Customer &amp; Garment</th>
                      <th className="px-5 py-3 font-semibold">Response Timers</th>
                      <th className="px-5 py-3 font-semibold">Assign Designer</th>
                      <th className="px-5 py-3 font-semibold text-right">Thread</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {filteredInquiries.slice(0, 30).map((inq) => {
                      const assigned = designers.find((d) => d.id === inq.assigned_designer_id);
                      const timers = calculateInquiryTimers({
                        createdAt: inq.created_at,
                        assignedAt: inq.assigned_at,
                        firstResponseAt: inq.first_response_at,
                        isAssigned: Boolean(inq.assigned_designer_id),
                      });
                      return (
                        <tr key={inq.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 dark:text-white">
                            <div>#{inq.reference_id || inq.id.slice(0, 8)}</div>
                            <div className="text-[11px] font-normal text-slate-500">{formatAge(inq.created_at)}</div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {inq.user?.company_name || inq.user?.full_name || 'Client'}
                            </div>
                            <div className="text-slate-500">
                              {inq.garment_type || 'Custom Apparel'} • {inq.quantity || 0} pcs
                            </div>
                          </td>
                          <td className="px-5 py-3.5 space-y-1">
                            <span className="inline-block px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium">
                              {(inq.status || 'pending').replace(/_/g, ' ')}
                            </span>
                            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                              <span
                                className={
                                  timers.master24h.isOverdue
                                    ? 'text-red-600 font-semibold'
                                    : timers.master24h.status === 'MET'
                                    ? 'text-emerald-600'
                                    : 'text-slate-500'
                                }
                              >
                                24h: {timers.master24h.isOverdue ? `-${timers.master24h.formattedOverdue}` : timers.master24h.formattedRemaining}
                              </span>
                              {!inq.assigned_designer_id ? (
                                <span
                                  className={
                                    timers.coordinator16h.isOverdue ? 'text-red-600 font-semibold' : 'text-amber-600'
                                  }
                                >
                                  • 16h Assign: {timers.coordinator16h.isOverdue ? `-${timers.coordinator16h.formattedOverdue}` : timers.coordinator16h.formattedRemaining}
                                </span>
                              ) : timers.designer8h ? (
                                <span
                                  className={
                                    timers.designer8h.isOverdue
                                      ? 'text-red-600 font-semibold'
                                      : timers.designer8h.status === 'MET'
                                      ? 'text-emerald-600'
                                      : 'text-slate-500'
                                  }
                                >
                                  • 8h Reply: {timers.designer8h.isOverdue ? `-${timers.designer8h.formattedOverdue}` : timers.designer8h.formattedRemaining}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <select
                              disabled={assigningId === inq.id}
                              value={inq.assigned_designer_id || ''}
                              onChange={(e) => handleAssignDesigner(inq.id, e.target.value)}
                              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium"
                            >
                              <option value="">
                                {assigned ? assigned.name : 'Assign designer...'}
                              </option>
                              {designers.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name} ({d.email.split('@')[0]})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              href={`/inquiries/${inq.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-900 text-slate-700 dark:text-slate-200 font-medium"
                            >
                              <MessageSquareText className="w-3.5 h-3.5" /> View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'catalog' ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pre-Made Catalog Orders — Material Check Queue
            </h2>
            <Link href="/orders/pending" className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
              Full Approvals Page <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          {pendingOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No catalog orders pending material verification.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {pendingOrders.map((ord) => {
                const isBusy = busyOrderId === ord.id;
                const item = ord.items?.[0];
                return (
                  <div key={ord.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            #{ord.order_number}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                            {ord.order_status.replace(/_/g, ' ')}
                          </span>
                          <span className="text-xs text-slate-500 uppercase">
                            {ord.order_type} • {ord.total_quantity} pcs
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {ord.profile?.company_name || ord.profile?.full_name || ord.shipping_address?.fullName || 'Customer'}{' '}
                          • {item?.design_title || 'Catalog Design'} ({item?.fabric_name || 'Standard'} /{' '}
                          {item?.colorway_name || 'Standard'}
                          {item?.collar_name ? ` / ${item.collar_name}` : ''})
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          ${Number(ord.items_total || 0).toFixed(2)} USD
                        </div>
                        <div className="text-[11px] text-slate-500">{formatAge(ord.created_at)}</div>
                      </div>
                    </div>

                    {ord.order_status === 'confirmed' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleOrderDecision(ord.id, { action: 'record_payment_and_start', amount: 0 })
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <PackageCheck className="w-3.5 h-3.5" /> Start Production &amp; Create Job
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOrderDecision(ord.id, { action: 'approve', shippingTotal: 0 })}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve &amp; Confirm
                        </button>
                        <input
                          value={noteInputs[ord.id] ?? ''}
                          onChange={(e) =>
                            setNoteInputs((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Alternative / decline note..."
                          className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 min-w-[200px]"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleOrderDecision(ord.id, { action: 'hold', holdNote: noteInputs[ord.id] || '' })
                          }
                          className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-slate-50"
                        >
                          <Clock className="w-3.5 h-3.5" /> Suggest Alternative
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleOrderDecision(ord.id, { action: 'decline', reason: noteInputs[ord.id] || '' })
                          }
                          className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-red-50"
                        >
                          <X className="w-3.5 h-3.5" /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Daily Stage Target Planning, Priority &amp; Floor Escalation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Assign stage targets &amp; shift timings, flag urgent deliveries, or escalate bottlenecks to Mubasher (Production In-Charge).
              </p>
            </div>
            <div className="flex items-center gap-3">
              {jobToast && (
                <span className="text-xs font-medium text-emerald-600">{jobToast}</span>
              )}
              <Link href="/jobs" className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
                All Jobs <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
          {jobs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No active jobs on the floor.</div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {jobs.slice(0, 30).map((j) => {
                const jobNum = j.job_no ?? j.jobNo ?? 0;
                const delivDate = j.delivery_date ?? j.deliveryDate ?? '';
                const isExpanded = expandedJobNo === jobNum;
                const isSaving = savingJobNo === jobNum;
                const isUrgent = j.priority === 'Urgent' || j.priority === 'Emergency';
                const isOverdue = delivDate ? new Date(delivDate).getTime() < Date.now() : false;

                return (
                  <div key={jobNum} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                            #{jobNum}
                          </span>
                          <span className="font-semibold text-sm text-slate-900 dark:text-white">
                            {j.party}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Stage: {j.currentStage || 'Scheduled'}
                          </span>
                          {j.totalQty ? (
                            <span className="text-xs text-slate-500">{j.totalQty} pcs</span>
                          ) : null}
                          {isUrgent && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                              {j.priority}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-red-50 text-red-600 border border-red-200">
                              Delivery Overdue
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {j.client ? `${j.client} • ` : ''}
                          Delivery: {delivDate || 'Not set'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          disabled={isSaving}
                          value={j.priority || 'Normal'}
                          onChange={(e) =>
                            handleJobPatch(
                              jobNum,
                              { priority: e.target.value },
                              `Job #${jobNum} priority set to ${e.target.value}`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                        >
                          <option value="Normal">Normal Priority</option>
                          <option value="Urgent">Urgent Priority</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            if (isExpanded) {
                              setExpandedJobNo(null);
                            } else {
                              setExpandedJobNo(jobNum);
                              setTargetQtyInput(String(j.totalQty || 50));
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer hover:bg-black"
                        >
                          {isExpanded ? 'Close Planner' : 'Plan Stage Targets'}
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleJobPatch(
                              jobNum,
                              {
                                action: 'escalate_to_production',
                                reason: `Coordinator (${currentUser.name}) escalated Job #${jobNum} (Stage: ${j.currentStage || 'Floor'}) to Mubasher for line rebalancing.`,
                              },
                              `Escalated Job #${jobNum} to Mubasher`
                            )
                          }
                          className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-medium cursor-pointer hover:bg-amber-100"
                        >
                          Escalate to Mubasher
                        </button>

                        <Link
                          href={`/jobs/${jobNum}`}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium"
                        >
                          Open
                        </Link>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Floor Stage
                          </label>
                          <select
                            value={targetStageKey}
                            onChange={(e) => setTargetStageKey(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white dark:bg-slate-900"
                          >
                            <option value="cutting">Cutting</option>
                            <option value="printing">Printing</option>
                            <option value="heatTransfer">Heat Transfer</option>
                            <option value="stitching">Stitching</option>
                            <option value="quality">QC</option>
                            <option value="packing">Packing</option>
                            <option value="dispatch">Dispatch</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Target Qty (pcs)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={targetQtyInput}
                            onChange={(e) => setTargetQtyInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white dark:bg-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Target Date
                          </label>
                          <input
                            type="date"
                            value={targetDateInput}
                            onChange={(e) => setTargetDateInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white dark:bg-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Shift Timing
                          </label>
                          <select
                            value={targetTimingInput}
                            onChange={(e) => setTargetTimingInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white dark:bg-slate-900"
                          >
                            <option value="Morning">Morning</option>
                            <option value="Midday">Midday</option>
                            <option value="Afternoon">Afternoon</option>
                            <option value="Evening">Evening</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleJobPatch(
                              jobNum,
                              {
                                action: 'set_stage_target',
                                stageKey: targetStageKey,
                                targetQty: Number(targetQtyInput || 0),
                                targetDate: targetDateInput,
                                targetTiming: targetTimingInput,
                                updatedBy: currentUser.name,
                              },
                              `Saved ${targetStageKey} target for Job #${jobNum}`
                            )
                          }
                          className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isSaving ? 'Saving...' : 'Save Target'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
