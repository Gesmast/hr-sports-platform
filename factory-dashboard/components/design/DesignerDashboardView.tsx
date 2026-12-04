'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  LockOpen,
  MessageSquareText,
  Palette,
  RefreshCw,
  Shirt,
} from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { calculateInquiryTimers } from '@/lib/sla-engine';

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

interface CatalogSummaryRow {
  id: string;
  title: string;
  sku: string;
  category: string;
  subcategory: string;
  status: string;
  front_image_url: string;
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

export function DesignerDashboardView() {
  const { currentUser, currentRole } = useRole();
  const [activeTab, setActiveTab] = useState<'queue' | 'catalog' | 'orders'>('queue');
  const [showAllTeam, setShowAllTeam] = useState(false);
  const [inquiries, setInquiries] = useState<DesignerInquiryRow[]>([]);
  const [catalogDesigns, setCatalogDesigns] = useState<CatalogSummaryRow[]>([]);
  const [catalogOrders, setCatalogOrders] = useState<CatalogOrderSpecRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [inqRes, catRes, ordRes] = await Promise.all([
        fetch('/api/data/inquiries'),
        fetch('/api/admin/catalog'),
        fetch('/api/admin/orders/pending'),
      ]);
      const inqJson = await inqRes.json();
      const catJson = await catRes.json();
      const ordJson = await ordRes.json();

      setInquiries(inqJson.inquiries || []);
      setCatalogDesigns(catJson.designs || []);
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

  const myInquiries = useMemo(
    () => inquiries.filter((i) => i.assigned_designer_id === currentUser.id),
    [inquiries, currentUser.id]
  );

  const visibleInquiries = useMemo(() => {
    const base = showAllTeam || currentRole === 'owner' ? inquiries : myInquiries;
    return base.filter((i) => i.status !== 'cancelled');
  }, [showAllTeam, currentRole, inquiries, myInquiries]);

  const activeDesignCount = useMemo(
    () =>
      myInquiries.filter((i) =>
        ['pending_designer', 'in_design'].includes(i.status || '')
      ).length,
    [myInquiries]
  );

  const awaitingApprovalCount = useMemo(
    () =>
      myInquiries.filter(
        (i) => i.client_approval_unlocked && i.status === 'in_design'
      ).length,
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-muted mb-1">
            <Palette className="w-3.5 h-3.5" />
            <span>Design Desk • {currentUser.email}</span>
            <span className="text-emerald-600 font-semibold">• Factory Shift Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Aslam-o-Alaikum! {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            CAD Proofs, Client Chat &amp; 8h First-Reply SLA Desk
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/website-management/catalog"
            className="px-3.5 py-2 rounded-lg bg-ink text-white dark:bg-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Shirt className="w-3.5 h-3.5" />
            Manage 2D Catalog
          </Link>
          <button
            type="button"
            onClick={loadAll}
            className="px-3.5 py-2 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:border-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>My Active Queue</span>
            <Palette className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{activeDesignCount}</div>
          <div className="text-[11px] text-muted mt-1">Assigned to {currentUser.name}</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Awaiting Client Sign-Off</span>
            <LockOpen className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{awaitingApprovalCount}</div>
          <div className="text-[11px] text-muted mt-1">Approval gate unlocked</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('queue')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Approved &amp; Handed Off</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{approvedCount}</div>
          <div className="text-[11px] text-muted mt-1">Routed to Accounts</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className="p-4 rounded-xl border border-border bg-surface text-left hover:border-ink transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>2D Catalog Designs</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-ink mt-2">{catalogDesigns.length}</div>
          <div className="text-[11px] text-muted mt-1">Storefront products</div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-ink text-white border-ink dark:bg-white dark:text-slate-900'
                : 'bg-surface text-ink border-border hover:border-ink'
            }`}
          >
            Design Queue ({visibleInquiries.length})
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
            2D Apparel Catalog ({catalogDesigns.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-ink text-white border-ink dark:bg-white dark:text-slate-900'
                : 'bg-surface text-ink border-border hover:border-ink'
            }`}
          >
            Catalog Order Artwork ({catalogOrders.length})
          </button>
        </div>

        {activeTab === 'queue' && currentRole !== 'owner' && (
          <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={showAllTeam}
              onChange={(e) => setShowAllTeam(e.target.checked)}
            />
            Show all designers&apos; inquiries
          </label>
        )}
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center text-sm text-muted gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading design desk...
        </div>
      ) : activeTab === 'queue' ? (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          {visibleInquiries.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted">
              No inquiries assigned to {currentUser.name} yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {visibleInquiries.map((inq) => {
                const timers = calculateInquiryTimers({
                  createdAt: inq.created_at,
                  assignedAt: inq.assigned_at,
                  firstResponseAt: inq.first_response_at,
                  isAssigned: Boolean(inq.assigned_designer_id),
                });
                return (
                <div key={inq.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-sm text-ink">
                        #{inq.reference_id || inq.id.slice(0, 8)}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded border border-border bg-white dark:bg-slate-900 text-ink">
                        {(inq.status || 'pending').replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`text-[11px] font-mono ${
                          timers.master24h.isOverdue
                            ? 'text-red-600 font-semibold'
                            : timers.master24h.status === 'MET'
                            ? 'text-emerald-600'
                            : 'text-muted'
                        }`}
                      >
                        24h Window: {timers.master24h.isOverdue ? `-${timers.master24h.formattedOverdue}` : timers.master24h.formattedRemaining}
                      </span>
                      {timers.designer8h && (
                        <span
                          className={`text-[11px] font-mono ${
                            timers.designer8h.isOverdue
                              ? 'text-red-600 font-semibold'
                              : timers.designer8h.status === 'MET'
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}
                        >
                          • 8h Reply: {timers.designer8h.isOverdue ? `-${timers.designer8h.formattedOverdue}` : timers.designer8h.formattedRemaining}
                        </span>
                      )}
                      {inq.client_approval_unlocked && (
                        <span className="text-xs text-emerald-600 font-medium">
                          Approval Unlocked
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted mt-1">
                      {inq.user?.company_name || inq.user?.full_name || 'Customer'} •{' '}
                      {inq.garment_type || 'Custom Apparel'} • {inq.quantity || 0} pcs
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!inq.client_approval_unlocked &&
                      ['pending_designer', 'in_design'].includes(inq.status || '') && (
                        <button
                          type="button"
                          disabled={unlockingId === inq.id}
                          onClick={() => handleUnlockApproval(inq.id)}
                          className="px-3 py-1.5 rounded-lg border border-border hover:border-ink text-xs font-medium text-ink inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LockOpen className="w-3.5 h-3.5" />
                          Unlock Client Approval
                        </button>
                      )}
                    <Link
                      href={`/inquiries/${inq.id}`}
                      className="px-3.5 py-1.5 rounded-lg bg-ink text-white dark:bg-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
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
      ) : activeTab === 'catalog' ? (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Pre-Made 2D Designs</h2>
            <Link
              href="/website-management/catalog"
              className="text-xs font-medium text-ink hover:underline inline-flex items-center gap-1"
            >
              Open Full Catalog Editor <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
          {catalogDesigns.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No 2D designs created yet.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {catalogDesigns.slice(0, 12).map((d) => (
                <Link
                  key={d.id}
                  href="/website-management/catalog"
                  className="p-3 rounded-xl border border-border bg-white dark:bg-slate-900 flex items-center gap-3 hover:border-ink transition"
                >
                  <img
                    src={d.front_image_url}
                    alt={d.title}
                    className="w-12 h-12 rounded-lg object-contain bg-[#F5F5F7] border border-border shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink truncate">{d.title}</div>
                    <div className="text-xs text-muted">
                      {d.sku} • {d.subcategory} • {d.status}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          {catalogOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No pending catalog orders.</div>
          ) : (
            <div className="divide-y divide-border">
              {catalogOrders.map((ord) => (
                <div key={ord.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-ink">
                      #{ord.order_number} ({ord.total_quantity} pcs)
                    </span>
                    <span className="text-xs text-muted">
                      {ord.profile?.company_name || ord.profile?.full_name || 'Customer'}
                    </span>
                  </div>
                  {(ord.items || []).map((item) => (
                    <div key={item.id} className="text-xs text-muted flex flex-wrap gap-4">
                      <span className="text-ink font-medium">{item.design_title}</span>
                      {item.colorway_name && <span>Colorway: {item.colorway_name}</span>}
                      {item.collar_name && <span>Collar: {item.collar_name}</span>}
                      {item.logo_url && (
                        <a
                          href={item.logo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline inline-flex items-center gap-1"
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
    </div>
  );
}
