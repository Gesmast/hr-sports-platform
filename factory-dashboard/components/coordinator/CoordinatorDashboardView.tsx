'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Layers,
  Loader2,
  MessageSquareText,
  PackageCheck,
  RefreshCw,
  Users,
} from 'lucide-react';
import { PRESET_STAFF } from '@/lib/auth/role-context';
import { calculateInquiryTimers } from '@/lib/sla-engine';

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
  }>;
}

interface JobRow {
  jobNo: number;
  party: string;
  client?: string;
  deliveryDate?: string;
  priority?: string;
  currentStage?: string;
  totalQty?: number;
}

export function CoordinatorDashboardView() {
  const [activeTab, setActiveTab] = useState<'triage' | 'catalog' | 'schedule'>('triage');
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingCatalogOrder[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const designers = useMemo(
    () => PRESET_STAFF.filter((s) => s.role === 'usman'),
    []
  );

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
      if (res.ok) {
        await loadAll();
      }
    } finally {
      setAssigningId(null);
    }
  };

  const unassignedInquiries = useMemo(
    () =>
      inquiries.filter(
        (i) => !i.assigned_designer_id && i.status !== 'cancelled' && i.status !== 'completed'
      ),
    [inquiries]
  );

  const inDesignInquiries = useMemo(
    () =>
      inquiries.filter(
        (i) => i.assigned_designer_id && ['pending_designer', 'in_design'].includes(i.status || '')
      ),
    [inquiries]
  );

  const pendingMaterialCount = useMemo(
    () => pendingOrders.filter((o) => o.order_status === 'pending_approval').length,
    [pendingOrders]
  );

  const designerWorkload = useMemo(() => {
    return designers.map((d) => ({
      ...d,
      activeCount: inquiries.filter(
        (i) =>
          i.assigned_designer_id === d.id &&
          !['completed', 'cancelled', 'quoted'].includes(i.status || '')
      ).length,
    }));
  }, [designers, inquiries]);

  const formatAge = (iso?: string) => {
    if (!iso) return '—';
    const diffMins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (diffMins < 60) return `${diffMins}m ago`;
    const hrs = Math.floor(diffMins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-muted mb-1">
            <Compass className="w-3.5 h-3.5" />
            <span>Operations Coordinator Workspace</span>
          </div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">
            Triage, Material Approvals &amp; Job Schedule
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Assign incoming custom inquiries to designers, review catalog material checks, and monitor active factory jobs.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 w-fit cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('triage')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Unassigned Inquiries</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{unassignedInquiries.length}</div>
          <div className="text-[11px] text-muted mt-1">Need designer triage</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Pending Material Check</span>
            <PackageCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{pendingMaterialCount}</div>
          <div className="text-[11px] text-muted mt-1">Catalog orders awaiting review</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('triage')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>In Design Desk</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{inDesignInquiries.length}</div>
          <div className="text-[11px] text-muted mt-1">Active across 3 designers</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Active Production Jobs</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{jobs.length}</div>
          <div className="text-[11px] text-muted mt-1">Currently on factory floor</div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('triage')}
          className={`px-4 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeTab === 'triage'
              ? 'bg-ink text-white border-ink dark:bg-white dark:text-slate-900'
              : 'bg-surface text-ink border-border hover:border-ink'
          }`}
        >
          Inquiry Triage &amp; Designers ({inquiries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={`px-4 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeTab === 'catalog'
              ? 'bg-ink text-white border-ink dark:bg-white dark:text-slate-900'
              : 'bg-surface text-ink border-border hover:border-ink'
          }`}
        >
          Pending Material Approvals ({pendingOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('schedule')}
          className={`px-4 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
            activeTab === 'schedule'
              ? 'bg-ink text-white border-ink dark:bg-white dark:text-slate-900'
              : 'bg-surface text-ink border-border hover:border-ink'
          }`}
        >
          Production Jobs ({jobs.length})
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center text-sm text-muted gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading coordinator workspace...
        </div>
      ) : activeTab === 'triage' ? (
        <div className="space-y-6">
          {/* Designer Workload Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {designerWorkload.map((d) => (
              <div
                key={d.id}
                className="p-4 rounded-xl border border-border bg-surface flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold text-ink">{d.name}</div>
                  <div className="text-xs text-muted">{d.email}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-ink">{d.activeCount}</div>
                  <div className="text-[11px] text-muted">Active inquiries</div>
                </div>
              </div>
            ))}
          </div>

          {/* Inquiries Table */}
          <div className="rounded-xl border border-border bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Inbound Custom Inquiries</h2>
              <Link href="/inquiries" className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">
                All Inquiries <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            {inquiries.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted">No custom inquiries found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-muted uppercase border-b border-border">
                    <tr>
                      <th className="px-4 py-3 font-medium">Reference</th>
                      <th className="px-4 py-3 font-medium">Customer / Garment</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Assign Designer</th>
                      <th className="px-4 py-3 font-medium text-right">Thread</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {inquiries.slice(0, 25).map((inq) => {
                      const assigned = designers.find((d) => d.id === inq.assigned_designer_id);
                      const timers = calculateInquiryTimers({
                        createdAt: inq.created_at,
                        assignedAt: inq.assigned_at,
                        firstResponseAt: inq.first_response_at,
                        isAssigned: Boolean(inq.assigned_designer_id),
                      });
                      return (
                        <tr key={inq.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-3 font-mono font-medium text-ink">
                            <div>#{inq.reference_id || inq.id.slice(0, 8)}</div>
                            <div className="text-[11px] text-muted">{formatAge(inq.created_at)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-ink">
                              {inq.user?.company_name || inq.user?.full_name || 'Client'}
                            </div>
                            <div className="text-muted">
                              {inq.garment_type || 'Custom Apparel'} • {inq.quantity || 0} pcs
                            </div>
                          </td>
                          <td className="px-4 py-3 space-y-1">
                            <span className="inline-block px-2 py-0.5 rounded border border-border bg-white dark:bg-slate-900 text-ink">
                              {(inq.status || 'pending').replace(/_/g, ' ')}
                            </span>
                            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                              <span
                                className={
                                  timers.master24h.isOverdue
                                    ? 'text-red-600 font-semibold'
                                    : timers.master24h.status === 'MET'
                                    ? 'text-emerald-600'
                                    : 'text-muted'
                                }
                              >
                                24h: {timers.master24h.isOverdue ? `-${timers.master24h.formattedOverdue}` : timers.master24h.formattedRemaining}
                              </span>
                              {!inq.assigned_designer_id ? (
                                <span
                                  className={
                                    timers.coordinator2h.isOverdue ? 'text-red-600 font-semibold' : 'text-amber-600'
                                  }
                                >
                                  • 2h Assign: {timers.coordinator2h.isOverdue ? `-${timers.coordinator2h.formattedOverdue}` : timers.coordinator2h.formattedRemaining}
                                </span>
                              ) : timers.designer8h ? (
                                <span
                                  className={
                                    timers.designer8h.isOverdue
                                      ? 'text-red-600 font-semibold'
                                      : timers.designer8h.status === 'MET'
                                      ? 'text-emerald-600'
                                      : 'text-muted'
                                  }
                                >
                                  • 8h Reply: {timers.designer8h.isOverdue ? `-${timers.designer8h.formattedOverdue}` : timers.designer8h.formattedRemaining}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={assigningId === inq.id}
                              value={inq.assigned_designer_id || ''}
                              onChange={(e) => handleAssignDesigner(inq.id, e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg border border-border bg-white dark:bg-slate-900 text-ink text-xs"
                            >
                              <option value="">
                                {assigned ? assigned.name : 'Select designer...'}
                              </option>
                              {designers.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name} ({d.email.split('@')[0]})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/inquiries/${inq.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:border-ink text-ink font-medium"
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
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Catalog Orders — Material Check Queue</h2>
            <Link
              href="/orders/pending"
              className="text-xs font-medium text-ink hover:underline inline-flex items-center gap-1"
            >
              Open Full Approvals Queue <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          {pendingOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              No catalog orders pending material check.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {pendingOrders.map((ord) => (
                <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-ink">#{ord.order_number}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-ink">
                        {ord.order_status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs text-muted uppercase">
                        {ord.order_type} • {ord.total_quantity} pcs
                      </span>
                    </div>
                    <div className="text-xs text-muted mt-1">
                      {ord.profile?.company_name ||
                        ord.profile?.full_name ||
                        ord.shipping_address?.fullName ||
                        'Customer'}{' '}
                      • {ord.items?.[0]?.design_title || 'Catalog Design'} (
                      {ord.items?.[0]?.fabric_name || 'Standard Fabric'} /{' '}
                      {ord.items?.[0]?.colorway_name || 'Standard'})
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-sm font-semibold text-ink">
                        ${Number(ord.items_total || 0).toFixed(2)}
                      </div>
                      <div className="text-[11px] text-muted">{formatAge(ord.created_at)}</div>
                    </div>
                    <Link
                      href="/orders/pending"
                      className="px-3 py-1.5 rounded-lg bg-ink text-white dark:bg-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Review
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Active Production Jobs</h2>
            <Link href="/jobs" className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">
              All Jobs <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          {jobs.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No active jobs on the floor.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-muted uppercase border-b border-border">
                  <tr>
                    <th className="px-4 py-3 font-medium">Job #</th>
                    <th className="px-4 py-3 font-medium">Party / Client</th>
                    <th className="px-4 py-3 font-medium">Current Stage</th>
                    <th className="px-4 py-3 font-medium">Delivery</th>
                    <th className="px-4 py-3 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {jobs.slice(0, 25).map((j) => (
                    <tr key={j.jobNo} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono font-semibold text-ink">#{j.jobNo}</td>
                      <td className="px-4 py-3 text-ink">
                        <div>{j.party}</div>
                        {j.client && <div className="text-muted">{j.client}</div>}
                      </td>
                      <td className="px-4 py-3 text-ink">{j.currentStage || 'Scheduled'}</td>
                      <td className="px-4 py-3 text-muted">{j.deliveryDate || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/jobs/${j.jobNo}`}
                          className="px-2.5 py-1 rounded border border-border hover:border-ink text-ink font-medium"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
