'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { calculateInquiryTimers, formatHMS } from '@/lib/sla-engine';
import {
  MessageSquareText,
  Search,
  Clock,
  ArrowRight,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Globe,
  PenTool,
  RefreshCw,
  Timer,
  Flame,
  Receipt,
  Palette,
} from 'lucide-react';

export default function InquiriesListPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser, currentRole } = useRole();

  const isCoordinator = currentRole === 'hamza';
  const isDesigner = currentRole === 'usman';
  const isAccounts = currentRole === 'umair';

  const [activeTab, setActiveTab] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [karachiTime, setKarachiTime] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setActiveTab('all');
  }, [currentRole]);

  useEffect(() => {
    const updateTime = () => {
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
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadInquiries = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data/inquiries');
      if (res.ok) {
        const data = await res.json();
        const list: any[] = [];

        if (data.inquiries && data.inquiries.length > 0) {
          data.inquiries.forEach((iq: any) => {
            const partyName = iq.user?.company_name || iq.user?.full_name || 'Website Customer';
            list.push({
              id: iq.id,
              source: 'website',
              ref: iq.reference_id || iq.id.slice(0, 8),
              party: partyName,
              garment: iq.garment_type || 'Custom Apparel',
              qty: iq.quantity || 0,
              createdAt: iq.created_at,
              assignedAt: iq.assigned_at,
              firstResponseAt: iq.first_response_at,
              assignedDesignerId: iq.assigned_designer_id,
              status: iq.status || 'pending',
              assignedDesigner: iq.designer?.full_name || (iq.assigned_designer_id ? 'Assigned' : 'Unassigned'),
            });
          });
        }

        if (data.requests && data.requests.length > 0) {
          data.requests.forEach((r: any) => {
            list.push({
              id: r.id,
              source: 'cad_spec',
              ref: r.request_no || 'REQ-' + r.id.slice(-4),
              party: r.client_party || 'CLIENT PARTY',
              garment: r.product || r.requirement || 'Garment Set',
              qty: r.order_qty || 0,
              createdAt: r.created_at || new Date().toISOString(),
              assignedAt: r.created_at,
              firstResponseAt: r.design_status === 'Approved' ? r.created_at : null,
              assignedDesignerId: r.designer || null,
              status: r.design_status || 'In Design',
              assignedDesigner: r.designer || 'Design Desk',
            });
          });
        }

        setItems(list);
      }
    } catch (err) {
      console.error('Failed to load inquiries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInquiries();
  }, []);

  // Role-scoped inquiry list
  const roleScopedItems = useMemo(() => {
    let base = items;
    if (isDesigner) {
      const uid = String(currentUser.id || '').toLowerCase();
      const uname = String(currentUser.name || '').toLowerCase();
      base = items.filter((it) => {
        const dId = String(it.assignedDesignerId || '').toLowerCase();
        const dName = String(it.assignedDesigner || '').toLowerCase();
        return dId === uid || (uname && dName.includes(uname));
      });
    } else if (isAccounts) {
      base = items.filter((it) =>
        ['design_approved', 'Approved', 'quoted', 'converted'].includes(it.status)
      );
    }

    return base.map((it) => {
      const timers = calculateInquiryTimers({
        createdAt: it.createdAt,
        assignedAt: it.assignedAt,
        firstResponseAt: it.firstResponseAt,
        isAssigned: Boolean(it.assignedDesignerId),
      });
      const elapsedHrs = Math.max(
        0,
        (Date.now() - new Date(it.createdAt || Date.now()).getTime()) / (1000 * 60 * 60)
      );
      const slaPct =
        timers.master24h.status === 'MET'
          ? 100
          : Math.min(100, Math.max(4, Math.round((elapsedHrs / 24) * 100)));
      return { ...it, timers, slaPct };
    });
  }, [items, isDesigner, isAccounts, currentUser.id, currentUser.name]);

  // Computed KPI counts per role
  const unassignedCount = useMemo(
    () => roleScopedItems.filter((i) => !i.assignedDesignerId).length,
    [roleScopedItems]
  );
  const inDesignCount = useMemo(
    () =>
      roleScopedItems.filter((i) => ['pending_designer', 'in_design', 'In Design'].includes(i.status))
        .length,
    [roleScopedItems]
  );
  const awaitingReplyCount = useMemo(
    () => roleScopedItems.filter((i) => !i.firstResponseAt).length,
    [roleScopedItems]
  );
  const approvedCount = useMemo(
    () =>
      roleScopedItems.filter((i) =>
        ['design_approved', 'Approved', 'quoted', 'converted'].includes(i.status)
      ).length,
    [roleScopedItems]
  );
  const needsQuoteCount = useMemo(
    () => roleScopedItems.filter((i) => ['design_approved', 'Approved'].includes(i.status)).length,
    [roleScopedItems]
  );
  const quotedCount = useMemo(
    () => roleScopedItems.filter((i) => i.status === 'quoted').length,
    [roleScopedItems]
  );
  const convertedCount = useMemo(
    () => roleScopedItems.filter((i) => i.status === 'converted').length,
    [roleScopedItems]
  );
  const overdueCount = useMemo(
    () =>
      roleScopedItems.filter(
        (i) =>
          i.timers.master24h.isOverdue ||
          (isCoordinator && i.timers.coordinator16h.isOverdue) ||
          (isDesigner && i.timers.designer8h?.isOverdue)
      ).length,
    [roleScopedItems, isCoordinator, isDesigner]
  );

  // Role-specific KPI Cards + Tabs
  const kpiCards = useMemo(() => {
    if (isDesigner) {
      return [
        {
          id: 'all',
          title: 'My Assigned Queue',
          value: roleScopedItems.length,
          sub: 'All threads assigned to you',
          icon: Palette,
          tone: 'border-violet-200/80 dark:border-violet-900/50 text-violet-700 dark:text-violet-300',
          activeTone: 'border-violet-400 bg-violet-50/70 dark:bg-violet-950/30',
        },
        {
          id: 'awaiting_reply',
          title: 'Awaiting 1st Reply',
          value: awaitingReplyCount,
          sub: '8h Designer reply window',
          icon: Clock,
          tone: 'border-amber-200/80 dark:border-amber-900/50 text-amber-700 dark:text-amber-300',
          activeTone: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30',
        },
        {
          id: 'design',
          title: 'Active Mockups',
          value: inDesignCount,
          sub: 'Revisions & client portal chat',
          icon: PenTool,
          tone: 'border-indigo-200/80 dark:border-indigo-900/50 text-indigo-700 dark:text-indigo-300',
          activeTone: 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30',
        },
        {
          id: 'approved',
          title: 'Design Approved',
          value: approvedCount,
          sub: 'Signed off by client',
          icon: CheckCircle2,
          tone: 'border-emerald-200/80 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300',
          activeTone: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30',
        },
      ];
    }

    if (isAccounts) {
      return [
        {
          id: 'needs_quote',
          title: 'Needs Quotation',
          value: needsQuoteCount,
          sub: 'Design approved • issue 24h quote',
          icon: Receipt,
          tone: 'border-amber-200/80 dark:border-amber-900/50 text-amber-700 dark:text-amber-300',
          activeTone: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30',
        },
        {
          id: 'quoted',
          title: 'Quotes Issued',
          value: quotedCount,
          sub: 'Awaiting customer confirmation',
          icon: Clock,
          tone: 'border-blue-200/80 dark:border-blue-900/50 text-blue-700 dark:text-blue-300',
          activeTone: 'border-blue-400 bg-blue-50/70 dark:bg-blue-950/30',
        },
        {
          id: 'converted',
          title: 'Converted Orders',
          value: convertedCount,
          sub: 'Moved into factory production',
          icon: CheckCircle2,
          tone: 'border-emerald-200/80 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300',
          activeTone: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30',
        },
        {
          id: 'all',
          title: 'All Commercials',
          value: roleScopedItems.length,
          sub: 'Approved & commercial threads',
          icon: MessageSquareText,
          tone: 'border-indigo-200/80 dark:border-indigo-900/50 text-indigo-700 dark:text-indigo-300',
          activeTone: 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30',
        },
      ];
    }

    // Owner & Operations Coordinator Funnel
    return [
      {
        id: 'unassigned',
        title: '1. Needs Assignment',
        value: unassignedCount,
        sub: '16h Coordinator assignment window',
        icon: Clock,
        tone: 'border-amber-200/70 dark:border-amber-900/40 text-amber-700 dark:text-amber-300',
        activeTone: 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30',
      },
      {
        id: 'design',
        title: '2. In Design Desk',
        value: inDesignCount,
        sub: '8h Designer reply & mockups',
        icon: PenTool,
        tone: 'border-indigo-200/70 dark:border-indigo-900/40 text-indigo-700 dark:text-indigo-300',
        activeTone: 'border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30',
      },
      {
        id: 'approved',
        title: isCoordinator ? '3. Design Approved' : '3. Approved / Quoted',
        value: approvedCount,
        sub: isCoordinator ? 'Handed off from Design Desk' : 'Ready for accounts/order',
        icon: CheckCircle2,
        tone: 'border-emerald-200/70 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300',
        activeTone: 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30',
      },
      {
        id: 'overdue',
        title: 'Overdue',
        value: overdueCount,
        sub: 'Past 16h or 24h response deadline',
        icon: AlertTriangle,
        tone: 'border-rose-200/70 dark:border-rose-900/40 text-rose-700 dark:text-rose-300',
        activeTone: 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30',
      },
    ];
  }, [
    isDesigner,
    isAccounts,
    isCoordinator,
    roleScopedItems.length,
    awaitingReplyCount,
    inDesignCount,
    approvedCount,
    needsQuoteCount,
    quotedCount,
    convertedCount,
    unassignedCount,
    overdueCount,
  ]);

  const filterTabs = useMemo(() => {
    if (isDesigner) {
      return [
        { id: 'all', label: `All Mine (${roleScopedItems.length})` },
        { id: 'awaiting_reply', label: `Needs 1st Reply (${awaitingReplyCount})` },
        { id: 'design', label: `In Design (${inDesignCount})` },
        { id: 'approved', label: `Approved (${approvedCount})` },
        { id: 'overdue', label: `Overdue (${overdueCount})` },
      ];
    }
    if (isAccounts) {
      return [
        { id: 'all', label: `All Commercials (${roleScopedItems.length})` },
        { id: 'needs_quote', label: `Needs Quote (${needsQuoteCount})` },
        { id: 'quoted', label: `Quoted (${quotedCount})` },
        { id: 'converted', label: `Converted (${convertedCount})` },
      ];
    }
    return [
      { id: 'all', label: `All Threads (${roleScopedItems.length})` },
      { id: 'unassigned', label: `Unassigned (${unassignedCount})` },
      { id: 'design', label: `In Design (${inDesignCount})` },
      { id: 'approved', label: isCoordinator ? `Design Approved (${approvedCount})` : `Approved & Quoted (${approvedCount})` },
      { id: 'overdue', label: `Overdue (${overdueCount})` },
    ];
  }, [
    isDesigner,
    isAccounts,
    isCoordinator,
    roleScopedItems.length,
    awaitingReplyCount,
    inDesignCount,
    approvedCount,
    overdueCount,
    needsQuoteCount,
    quotedCount,
    convertedCount,
    unassignedCount,
  ]);

  const filteredItems = useMemo(() => {
    return roleScopedItems.filter((it) => {
      if (activeTab === 'unassigned' && it.assignedDesignerId) return false;
      if (activeTab === 'awaiting_reply' && it.firstResponseAt) return false;
      if (activeTab === 'design' && !['pending_designer', 'in_design', 'In Design'].includes(it.status)) {
        return false;
      }
      if (activeTab === 'approved' && !['design_approved', 'Approved', 'quoted', 'converted'].includes(it.status)) {
        return false;
      }
      if (activeTab === 'needs_quote' && !['design_approved', 'Approved'].includes(it.status)) {
        return false;
      }
      if (activeTab === 'quoted' && it.status !== 'quoted') return false;
      if (activeTab === 'converted' && it.status !== 'converted') return false;
      if (
        activeTab === 'overdue' &&
        !it.timers.master24h.isOverdue &&
        !it.timers.coordinator16h.isOverdue &&
        !it.timers.designer8h?.isOverdue
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          String(it.ref).toLowerCase().includes(q) ||
          it.party?.toLowerCase().includes(q) ||
          it.garment?.toLowerCase().includes(q) ||
          it.assignedDesigner?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roleScopedItems, activeTab, search]);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const headerTitle = isUrdu
    ? 'کسٹمر انکوائریز'
    : isRoman
    ? 'Customer Inquiries'
    : isCoordinator
    ? 'Inquiries & Design Triage'
    : isDesigner
    ? 'My Design Inquiry Queue'
    : isAccounts
    ? 'Commercials & Quote Desk'
    : 'Inquiries & Response Command Desk';

  const headerDesc = isCoordinator
    ? '16h designer assignment window, 24h customer response countdown, and design intake status'
    : isDesigner
    ? '8h first-reply window, 24h customer countdown, and tech-pack revisions'
    : isAccounts
    ? 'Design-approved inquiries ready for 24h formal quotations and payment handoff'
    : 'Live 24h response tracking, designer assignment pipeline, and commercial readiness';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* Top Role-Aware Response Triage Header */}
      <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/60 dark:from-indigo-950/30 dark:via-surface dark:to-violet-950/20 border border-indigo-200/80 dark:border-indigo-900/60 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-[10px] font-bold uppercase tracking-wider">
              <Timer className="w-3 h-3" /> {isAccounts ? 'Commercial Quote Desk' : '24h Response Timer'}
            </span>
            <span>{todayStr}</span>
            <span>•</span>
            <span>{karachiTime || '...'}</span>
            {overdueCount > 0 && !isAccounts && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                <Flame className="w-3 h-3" /> {overdueCount} Overdue
              </span>
            )}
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
              placeholder="Search Ref #, Client, Designer..."
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-60 focus:outline-none focus:border-indigo-400"
            />
          </div>
          <button
            type="button"
            onClick={loadInquiries}
            className="px-4 py-2 rounded-xl border border-indigo-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50/50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Role-Tailored Funnel KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isSelected = activeTab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTab(card.id)}
              className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                isSelected ? `${card.activeTone} shadow-xs` : `${card.tone} bg-white dark:bg-surface hover:border-slate-300`
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider font-bold">
                <span>{card.title}</span>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{card.value}</div>
              <div className="text-[11px] text-slate-500 mt-1">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Filter Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-slate-400 px-2">
          Showing {filteredItems.length} of {roleScopedItems.length}
        </span>
      </div>

      {/* Inquiries Pipeline List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading inquiry pipeline...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-14 text-center text-sm text-slate-500">
            {isDesigner
              ? 'No inquiries are currently assigned to your design desk matching this filter.'
              : 'No inquiries match your filter.'}
          </div>
        ) : (
          filteredItems.map((it) => {
            const master = it.timers.master24h;
            const coord = it.timers.coordinator16h;
            const des = it.timers.designer8h;

            const isOverdue = master.isOverdue;
            const barColor =
              master.status === 'MET'
                ? 'bg-emerald-500'
                : isOverdue
                ? 'bg-rose-500'
                : it.slaPct >= 70
                ? 'bg-amber-500'
                : 'bg-indigo-500';

            const statusDisplay =
              (isCoordinator || isDesigner) && (it.status === 'quoted' || it.status === 'converted')
                ? 'design approved'
                : String(it.status).replace(/_/g, ' ');

            const createdMs = it.createdAt ? new Date(it.createdAt).getTime() : nowMs;
            const assignedMs = it.assignedAt ? new Date(it.assignedAt).getTime() : createdMs;
            const masterDiffMs = createdMs + 24 * 3600 * 1000 - nowMs;
            const coordDiffMs = createdMs + 16 * 3600 * 1000 - nowMs;
            const desDiffMs = assignedMs + 8 * 3600 * 1000 - nowMs;

            const hasReplied = Boolean(it.firstResponseAt);
            const isAlreadyCompleted =
              hasReplied || ['design_approved', 'Approved', 'quoted', 'converted'].includes(it.status);
            const repliedElapsedMs = hasReplied
              ? Math.max(0, new Date(it.firstResponseAt).getTime() - createdMs)
              : 0;

            const primaryTimerText = hasReplied
              ? `Replied in ${formatHMS(repliedElapsedMs)}`
              : isAlreadyCompleted
              ? 'Design Completed'
              : isDesigner && Boolean(it.assignedDesignerId)
              ? desDiffMs > 0
                ? `${formatHMS(desDiffMs)} left`
                : `Overdue ${formatHMS(desDiffMs)}`
              : masterDiffMs > 0
              ? `${formatHMS(masterDiffMs)} left`
              : `Overdue ${formatHMS(masterDiffMs)}`;

            const secondaryTimerText = isCoordinator
              ? Boolean(it.assignedDesignerId)
                ? 'Designer Assigned'
                : isAlreadyCompleted
                ? 'Handled • Unassigned'
                : coordDiffMs > 0
                ? `Assign: ${formatHMS(coordDiffMs)}`
                : `Overdue ${formatHMS(coordDiffMs)}`
              : isDesigner
              ? isAlreadyCompleted
                ? '8h Reply Completed'
                : `24h Clock: ${masterDiffMs > 0 ? formatHMS(masterDiffMs) : `Overdue ${formatHMS(masterDiffMs)}`}`
              : isAccounts
              ? it.status === 'quoted'
                ? 'Quote Issued'
                : it.status === 'converted'
                ? 'Order Active'
                : 'Ready for Quote'
              : !it.assignedDesignerId && !isAlreadyCompleted
              ? coordDiffMs > 0
                ? `16h Assign: ${formatHMS(coordDiffMs)}`
                : `Assign Overdue ${formatHMS(coordDiffMs)}`
              : !isAlreadyCompleted
              ? desDiffMs > 0
                ? `8h Reply: ${formatHMS(desDiffMs)}`
                : `Reply Overdue ${formatHMS(desDiffMs)}`
              : 'Completed';

            return (
              <div
                key={it.id}
                className={`rounded-2xl border bg-white dark:bg-surface p-4 sm:p-5 transition hover:shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isOverdue && !isAccounts
                    ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/10'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                {/* Left: Source, Ref, Client & Garment */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      it.source === 'website'
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600'
                        : 'bg-violet-50 dark:bg-violet-950/50 text-violet-600'
                    }`}
                  >
                    {it.source === 'website' ? <Globe className="w-5 h-5" /> : <PenTool className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                        #{it.ref}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                        {statusDisplay}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                        {it.source === 'website' ? 'Website Intake' : 'CAD Spec'}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white mt-1 truncate">
                      {it.party}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {it.garment} • <strong className="text-slate-700 dark:text-slate-300">{it.qty} pcs</strong>
                    </div>
                  </div>
                </div>

                {/* Middle: Assignee & Visible Timer ABOVE Progress Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:w-[490px] shrink-0">
                  <div className="sm:w-44">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      {isAccounts ? 'Design Sign-Off' : 'Assigned Designer'}
                    </div>
                    <div
                      className={`text-xs font-semibold flex items-center gap-1.5 mt-0.5 ${
                        !it.assignedDesignerId ? 'text-amber-600' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{it.assignedDesigner}</span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-[240px]">
                    {/* Timer text ALWAYS visible above bar */}
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          master.status === 'MET'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{primaryTimerText}</span>
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          coord.isOverdue && !it.assignedDesignerId
                            ? 'text-amber-600 font-bold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {secondaryTimerText}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${it.slaPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Right: Role-Tailored Action CTA */}
                <div className="flex items-center justify-end shrink-0">
                  <Link
                    href={`/inquiries/${it.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    <span>
                      {isAccounts
                        ? it.status === 'quoted'
                          ? 'View Quote'
                          : 'Issue Quote'
                        : isCoordinator && !it.assignedDesignerId
                        ? 'Assign & Open'
                        : 'Open Thread'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
