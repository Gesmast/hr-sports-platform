'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Flame,
  Hash,
  Loader2,
  Lock,
  LockOpen,
  MessageSquareText,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { useI18n } from '@/lib/i18n/context';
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

interface DesignRequestItem {
  product: string;
  process: string;
  qty: number;
}

interface DesignRequestRow {
  id: string;
  request_no: string;
  client_party: string;
  club_name?: string | null;
  contact?: string | null;
  requirement?: string;
  product?: string | null;
  designer_id?: string | null;
  designer_name?: string | null;
  design_status: string;
  revision_no: number;
  order_qty?: number | null;
  delivery_date?: string | null;
  items?: DesignRequestItem[];
  hold_reason?: string | null;
  hold_note?: string | null;
  close_status?: string | null;
  close_reason?: string | null;
  close_note?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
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
  }>;
}

interface FloorJobRow {
  id: string;
  job_no?: number;
  jobNo?: number;
  party?: string;
  priority?: string;
  currentStage?: string;
  isActive?: boolean;
  items?: Array<{
    product?: string;
    stages?: Record<string, any>;
  }>;
}

const GARMENT_CHECKLIST = ['Shirt', 'Trouser', 'Sweater', 'Upper', 'Shorts', 'Jacket'];
const PRINT_ONLY_OPTIONS = ['Only Print', 'Only Print & Transfer'];
const CLOSE_REASONS = ['No Reply', 'Rate Issue', 'Design Not Liked', 'Went Elsewhere', 'Other'];
const HOLD_REASONS = ['Client', 'Material Short', 'Payment Pending', 'Other'];

export function DesignerDashboardView() {
  const { currentUser, currentRole, staffList } = useRole();
  const { isUrdu, isRoman } = useI18n();
  const isOwner = currentRole === 'owner';
  const isCoordinator = currentRole === 'hamza';
  const isSupervisorView = isOwner || isCoordinator;
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);
  const [selectedDesignerId, setSelectedDesignerId] = useState<string>('all');

  const [activeTab, setActiveTab] = useState<'requests' | 'inquiries' | 'orders' | 'history'>('requests');
  const [reqFilter, setReqFilter] = useState<'active' | 'in_design' | 'awaiting_qty' | 'ready_job' | 'converted'>('active');
  const [dateRange, setDateRange] = useState<'all' | 'this_month' | 'last_month' | 'this_week' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'delivery'>('newest');
  const [reqPage, setReqPage] = useState<number>(1);
  const [totalReqPages, setTotalReqPages] = useState<number>(1);
  const [totalReqCount, setTotalReqCount] = useState<number>(0);
  const [actPage, setActPage] = useState<number>(1);
  const [totalActPages, setTotalActPages] = useState<number>(1);
  const [totalActCount, setTotalActCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [requests, setRequests] = useState<DesignRequestRow[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<DesignerInquiryRow[]>([]);
  const [floorJobs, setFloorJobs] = useState<FloorJobRow[]>([]);
  const [catalogOrders, setCatalogOrders] = useState<CatalogOrderSpecRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [mounted, setMounted] = useState(false);

  // Per-card local edit buffers
  const [cardEdits, setCardEdits] = useState<Record<string, any>>({});

  // New Design Request Modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newParty, setNewParty] = useState('');
  const [newClub, setNewClub] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newSelectedGarments, setNewSelectedGarments] = useState<Record<string, string>>({ Shirt: 'Sublimation' });
  const [newOthers, setNewOthers] = useState('');
  const [newPrintOnly, setNewPrintOnly] = useState<string>('');
  const [creatingReq, setCreatingReq] = useState(false);

  // Close Request Modal state
  const [closingReqId, setClosingReqId] = useState<string | null>(null);
  const [closeReason, setCloseReason] = useState('No Reply');
  const [closeNote, setCloseNote] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const drParams = new URLSearchParams({
        role: currentRole,
        userId: currentUser.id,
        page: String(reqPage),
        pageSize: '25',
        actPage: String(actPage),
        actPageSize: '25',
      });
      if (dateRange === 'custom') {
        if (customFrom) drParams.set('from', customFrom);
        if (customTo) drParams.set('to', customTo);
      }
      const drUrl = `/api/data/design-requests?${drParams.toString()}`;
      const jobsUrl = `/api/data/jobs?role=${encodeURIComponent(currentRole)}&userId=${encodeURIComponent(currentUser.id)}`;
      const [drRes, inqRes, jobRes, ordRes] = await Promise.all([
        fetch(drUrl),
        fetch('/api/data/inquiries'),
        fetch(jobsUrl),
        fetch('/api/admin/orders/pending'),
      ]);
      const drJson = await drRes.json();
      const inqJson = await inqRes.json();
      const jobJson = await jobRes.json();
      const ordJson = await ordRes.json();

      setRequests(drJson.requests || []);
      setTotalReqPages(drJson.totalPages || 1);
      setTotalReqCount(drJson.totalRequests || (drJson.requests || []).length);
      setActivities(drJson.activities || []);
      setTotalActPages(drJson.totalActPages || 1);
      setTotalActCount(drJson.totalActivities || (drJson.activities || []).length);
      setInquiries(inqJson.inquiries || []);
      setFloorJobs(jobJson.jobs || []);
      setCatalogOrders(ordJson.orders || []);
    } catch (err) {
      console.error('Failed to load designer desk:', err);
    } finally {
      setLoading(false);
    }
  }, [currentRole, currentUser.id, reqPage, actPage, dateRange, customFrom, customTo]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Strict per-designer isolation for Website Inquiries (Owner & Coordinator see all, Owner can filter by designer)
  const visibleInquiries = useMemo(() => {
    const base = isSupervisorView
      ? isOwner && selectedDesignerId !== 'all'
        ? inquiries.filter((i) => i.assigned_designer_id === selectedDesignerId)
        : inquiries
      : inquiries.filter((i) => i.assigned_designer_id === currentUser.id);
    return base.filter((i) => {
      if (i.status === 'cancelled') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          (i.reference_id || i.id).toLowerCase().includes(q) ||
          (i.user?.company_name || i.user?.full_name || '').toLowerCase().includes(q) ||
          (i.garment_type || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [inquiries, isSupervisorView, isOwner, selectedDesignerId, currentUser.id, searchQuery]);

  // Printing & Heat Transfer Rework / Emergency alerts ONLY (per Section 1.4 & 2.7)
  const printReworkAndEmergencies = useMemo(() => {
    const alerts: Array<{ jobNo: number | string; party: string; stage: string; kind: 'Rework' | 'Emergency'; detail: string }> = [];
    floorJobs.forEach((job) => {
      if (job.isActive === false) return;
      const jNo = job.job_no ?? job.jobNo ?? '';
      const firstItem = job.items?.[0];
      const stages = firstItem?.stages || {};
      ['printing', 'heatTransfer'].forEach((stKey) => {
        const stObj = stages[stKey] || {};
        const stLabel = stKey === 'printing' ? 'Sublimation Printing' : 'Heat Transfer';
        if (stObj.status === 'Rework' || Number(stObj.reworkQty) > 0) {
          alerts.push({
            jobNo: jNo,
            party: job.party || 'Client',
            stage: stLabel,
            kind: 'Rework',
            detail: `${stObj.reworkQty || ''} pcs returned for artwork/print rework`.trim(),
          });
        } else if (
          job.priority === 'Emergency' &&
          stObj.status !== 'Complete' &&
          stObj.status !== 'Not Required'
        ) {
          alerts.push({
            jobNo: jNo,
            party: job.party || 'Client',
            stage: stLabel,
            kind: 'Emergency',
            detail: `Emergency job pending at ${stLabel}`,
          });
        }
      });
    });
    return alerts;
  }, [floorJobs]);

  // Section 2.7 Design Request KPI buckets
  const inDesignRequests = useMemo(
    () => requests.filter((r) => ['Pending', 'In Progress', 'Proof Uploaded', 'Hold'].includes(r.design_status)),
    [requests]
  );
  const awaitingQtyRequests = useMemo(
    () => requests.filter((r) => r.design_status === 'Approved' && !(Number(r.order_qty) > 0)),
    [requests]
  );
  const readyForJobRequests = useMemo(
    () => requests.filter((r) => r.design_status === 'Approved' && Number(r.order_qty) > 0),
    [requests]
  );
  const convertedRequests = useMemo(
    () => requests.filter((r) => r.design_status === 'Converted'),
    [requests]
  );

  const isInDateRange = useCallback(
    (iso?: string | null) => {
      if (dateRange === 'all' || !iso) return true;
      const d = new Date(iso);
      const now = new Date();
      if (dateRange === 'this_week') {
        return now.getTime() - d.getTime() <= 7 * 86400 * 1000;
      }
      if (dateRange === 'this_month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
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

  // Dynamic list of all users with the Designer role (supports adding new designers anytime)
  const allDesigners = useMemo(
    () => staffList.filter((s) => s.role === 'usman'),
    [staffList]
  );

  // Per-Designer Leaderboard & Executive Report Metrics (Owner View)
  const designerLeaderboard = useMemo(() => {
    if (!isOwner) return [];
    const rows = allDesigners.map((d) => {
      const dReqs = requests.filter(
        (r) =>
          isInDateRange(r.created_at) &&
          (r.designer_id === d.id ||
            r.created_by === d.id ||
            (r.designer_name || '').toLowerCase() === d.name.toLowerCase())
      );
      const dInqs = inquiries.filter(
        (i) => isInDateRange(i.created_at) && i.assigned_designer_id === d.id
      );
      const dActs = activities.filter(
        (a) => isInDateRange(a.created_at) && a.user_id === d.id
      );

      const activeQueue = dReqs.filter((r) =>
        ['Pending', 'In Progress', 'Proof Uploaded', 'Hold'].includes(r.design_status)
      ).length;
      const created = dReqs.length;
      const approved = dReqs.filter(
        (r) => r.design_status === 'Approved' || r.design_status === 'Converted'
      ).length;
      const converted = dReqs.filter((r) => r.design_status === 'Converted').length;
      const totalPieces = dReqs
        .filter((r) => r.design_status === 'Converted' || r.design_status === 'Approved')
        .reduce((s, r) => s + (Number(r.order_qty) || 0), 0);
      const conversionPct = created > 0 ? Math.round((converted / created) * 100) : 0;
      const avgRevisions =
        created > 0
          ? (dReqs.reduce((s, r) => s + (Number(r.revision_no) || 0), 0) / created).toFixed(1)
          : '0.0';

      const webAssigned = dInqs.length;
      const webReplied = dInqs.filter((i) => Boolean(i.first_response_at)).length;
      const webApproved = dInqs.filter((i) =>
        ['design_approved', 'pending_quotation', 'quoted', 'completed'].includes(i.status || '')
      ).length;

      const replied = dInqs.filter((i) => Boolean(i.first_response_at));
      const onTime8h = replied.filter((i) => {
        const start = i.assigned_at
          ? new Date(i.assigned_at).getTime()
          : new Date(i.created_at || 0).getTime();
        return new Date(i.first_response_at || 0).getTime() - start <= 8 * 3600 * 1000;
      }).length;
      const onTimePct = replied.length > 0 ? Math.round((onTime8h / replied.length) * 100) : 100;

      const score = converted * 30 + (approved + webApproved) * 15 + (created + webAssigned) * 5 + Math.round(onTimePct * 0.5);

      return {
        id: d.id,
        name: d.name,
        email: d.email || '',
        webAssigned,
        webReplied,
        webApproved,
        activeQueue,
        created,
        approved,
        converted,
        totalPieces,
        conversionPct,
        avgRevisions,
        onTimePct,
        loggedActions: dActs.length,
        score,
      };
    });

    return rows.sort((a, b) => b.score - a.score || b.converted - a.converted || b.created - a.created);
  }, [isOwner, allDesigners, requests, inquiries, activities, isInDateRange]);

  const filteredRequests = useMemo(() => {
    let base = requests.filter((r) => isInDateRange(r.created_at));
    if (isOwner && selectedDesignerId !== 'all') {
      const targetDesigner = allDesigners.find((d) => d.id === selectedDesignerId);
      base = base.filter(
        (r) =>
          r.designer_id === selectedDesignerId ||
          r.created_by === selectedDesignerId ||
          (targetDesigner && (r.designer_name || '').toLowerCase() === targetDesigner.name.toLowerCase())
      );
    }
    if (reqFilter === 'active') {
      base = base.filter((r) => r.design_status !== 'Converted' && r.design_status !== 'Rejected');
    } else if (reqFilter === 'in_design') {
      base = base.filter((r) => ['Pending', 'In Progress', 'Proof Uploaded', 'Hold'].includes(r.design_status));
    } else if (reqFilter === 'awaiting_qty') {
      base = base.filter((r) => r.design_status === 'Approved' && !(Number(r.order_qty) > 0));
    } else if (reqFilter === 'ready_job') {
      base = base.filter((r) => r.design_status === 'Approved' && Number(r.order_qty) > 0);
    } else if (reqFilter === 'converted') {
      base = base.filter((r) => r.design_status === 'Converted');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      base = base.filter(
        (r) =>
          r.request_no?.toLowerCase().includes(q) ||
          r.client_party?.toLowerCase().includes(q) ||
          (r.club_name || '').toLowerCase().includes(q) ||
          (r.designer_name || '').toLowerCase().includes(q)
      );
    }

    return [...base].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'delivery') {
        const da = a.delivery_date ? new Date(a.delivery_date).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.delivery_date ? new Date(b.delivery_date).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [requests, reqFilter, searchQuery, sortBy, isInDateRange, isOwner, selectedDesignerId, allDesigners]);

  // Monthly / Date-Scoped Performance KPIs for Audit Reports & Leaderboards
  const performanceMetrics = useMemo(() => {
    const scopedReqs = requests.filter((r) => isInDateRange(r.created_at));
    const scopedInqs = visibleInquiries.filter((i) => isInDateRange(i.created_at));
    const scopedActs = activities.filter((a) => isInDateRange(a.created_at));

    const created = scopedReqs.length;
    const approved = scopedReqs.filter((r) => r.design_status === 'Approved' || r.design_status === 'Converted').length;
    const converted = scopedReqs.filter((r) => r.design_status === 'Converted').length;
    const totalPieces = scopedReqs
      .filter((r) => r.design_status === 'Converted' || r.design_status === 'Approved')
      .reduce((s, r) => s + (Number(r.order_qty) || 0), 0);
    const conversionPct = created > 0 ? Math.round((converted / created) * 100) : 0;
    const avgRevisions =
      created > 0
        ? (scopedReqs.reduce((s, r) => s + (Number(r.revision_no) || 0), 0) / created).toFixed(1)
        : '0.0';

    const repliedInqs = scopedInqs.filter((i) => Boolean(i.first_response_at));
    const onTime8h = repliedInqs.filter((i) => {
      const start = i.assigned_at ? new Date(i.assigned_at).getTime() : new Date(i.created_at || 0).getTime();
      const rep = new Date(i.first_response_at || 0).getTime();
      return rep - start <= 8 * 3600 * 1000;
    }).length;
    const onTimePct = repliedInqs.length > 0 ? Math.round((onTime8h / repliedInqs.length) * 100) : 100;

    const completedHistory = scopedReqs.filter((r) =>
      ['Approved', 'Converted', 'Rejected'].includes(r.design_status)
    );

    return {
      created,
      approved,
      converted,
      totalPieces,
      conversionPct,
      avgRevisions,
      onTimePct,
      loggedActions: scopedActs.length,
      completedHistory,
      scopedActs,
    };
  }, [requests, visibleInquiries, activities, isInDateRange]);

  const getCardEdit = (r: DesignRequestRow) => {
    if (cardEdits[r.id]) return cardEdits[r.id];
    return {
      design_status: r.design_status,
      revision_no: r.revision_no || 0,
      hold_reason: r.hold_reason || 'Client',
      hold_note: r.hold_note || '',
      delivery_date: r.delivery_date || '',
      items:
        Array.isArray(r.items) && r.items.length > 0
          ? r.items.map((it) => ({ ...it }))
          : [{ product: r.product || 'Custom Kit', process: 'Sublimation', qty: Number(r.order_qty) || 0 }],
    };
  };

  const updateCardEdit = (id: string, patch: Record<string, any>) => {
    setCardEdits((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || getCardEdit(requests.find((x) => x.id === id)!)), ...patch },
    }));
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParty.trim() || !newClub.trim()) return;

    const itemsList: DesignRequestItem[] = [];
    if (newPrintOnly) {
      itemsList.push({ product: newPrintOnly, process: newPrintOnly, qty: 0 });
    } else {
      Object.entries(newSelectedGarments).forEach(([garment, proc]) => {
        if (proc) itemsList.push({ product: garment, process: proc, qty: 0 });
      });
      if (newOthers.trim()) {
        newOthers
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((other) => itemsList.push({ product: other, process: 'Sublimation', qty: 0 }));
      }
    }

    if (itemsList.length === 0) {
      alert('Please select at least one garment item or print work option.');
      return;
    }

    setCreatingReq(true);
    try {
      const res = await fetch('/api/data/design-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_party: newParty.trim(),
          club_name: newClub.trim(),
          contact: newContact.trim(),
          designer_id: currentUser.id,
          designer_name: currentUser.name,
          created_by: currentUser.id,
          items: itemsList,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        flashNotice(`Design Request ${json.request.request_no} created under ${currentUser.name}.`);
        setShowNewModal(false);
        setNewParty('');
        setNewClub('');
        setNewContact('');
        setNewOthers('');
        setNewPrintOnly('');
        setNewSelectedGarments({ Shirt: 'Sublimation' });
        await loadAll();
      } else {
        alert(json.error || 'Could not create design request.');
      }
    } finally {
      setCreatingReq(false);
    }
  };

  const handlePatchRequest = async (id: string, payload: Record<string, any>, successMsg: string) => {
    setActionBusyId(id);
    try {
      const res = await fetch('/api/data/design-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          userId: currentUser.id,
          userName: currentUser.name,
          ...payload,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        flashNotice(json.jobNo ? `Allotted Job #${json.jobNo} successfully!` : successMsg);
        await loadAll();
      } else {
        alert(json.error || 'Action failed.');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUnlockApproval = async (inquiryId: string) => {
    setActionBusyId(inquiryId);
    try {
      const res = await fetch(`/api/data/inquiries/${inquiryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientApprovalUnlocked: true }),
      });
      if (res.ok) {
        flashNotice('Client approval gate unlocked.');
        await loadAll();
      }
    } finally {
      setActionBusyId(null);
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
      {/* Top Personalized Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <Palette className="w-3.5 h-3.5 text-indigo-600" />
            <span>{todayStr}</span>
            <span>•</span>
            <span className="text-slate-700 dark:text-slate-300">{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">
              • {tr('Factory Shift Active', 'فیکٹری شفٹ فعال ہے', 'Factory Shift Active')}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            {isUrdu ? `السلام علیکم! ${currentUser.name}` : `Aslam-o-Alaikum! ${currentUser.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {tr('Design & Order Desk', 'ڈیزائن اور آرڈر ڈیسک', 'Design aur Order Desk')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr('Search Request #, Party, Club...', 'ریکویسٹ، پارٹی یا کلب تلاش کریں...', 'Request #, Party, Club search karein...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white w-56 focus:outline-none focus:border-slate-400"
            />
          </div>

          {!isCoordinator && (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              {tr('New Design Request', 'نئی ڈیزائن ریکویسٹ', 'Nayi Design Request')}
            </button>
          )}

          <QuickPingButton
            defaultTargetRole="owner"
            label={tr('Ping Owner / Team', 'مالک / ٹیم کو اطلاع دیں', 'Owner / Team ko Ping karein')}
            compact={false}
          />

          <button
            type="button"
            onClick={loadAll}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {tr('Refresh', 'ریفریش', 'Refresh')}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Owner Executive Design Department Report & Leaderboard */}
      {isOwner && (
        <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/60 bg-white dark:bg-surface overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/70 dark:from-indigo-950/30 dark:via-surface dark:to-violet-950/20 border-b border-indigo-200/60 dark:border-indigo-900/50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                {tr('Executive Owner Report', 'مالک کی ایگزیکٹو رپورٹ', 'Owner Executive Report')}
              </div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {tr(
                  'Design Team Performance & Leaderboard',
                  'ڈیزائن ٹیم کی کارکردگی اور لیڈر بورڈ',
                  'Design Team Performance aur Leaderboard'
                )}
              </h2>
            </div>

            {/* Filter pills to personalize the view for any single designer */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedDesignerId('all')}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  selectedDesignerId === 'all'
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {tr('All Designers', 'تمام ڈیزائنرز', 'Tamam Designers')}
              </button>
              {allDesigners.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDesignerId(d.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                    selectedDesignerId === d.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-bold">{tr('Rank & Designer', 'درجہ اور ڈیزائنر', 'Rank & Designer')}</th>
                  <th className="px-4 py-3 font-bold text-center text-indigo-700 dark:text-indigo-300">
                    {tr('Website Inquiries (Assigned / Approved)', 'ویب سائٹ انکوائریز', 'Website Inquiries')}
                  </th>
                  <th className="px-4 py-3 font-bold text-center text-indigo-700 dark:text-indigo-300">
                    {tr('8h Reply On-Time', '8 گھنٹے جواب', '8h On-Time')}
                  </th>
                  <th className="px-4 py-3 font-bold text-center text-emerald-700 dark:text-emerald-300">
                    {tr('Offline Requests (Created / Approved)', 'آف لائن ڈیزائن', 'Offline Requests')}
                  </th>
                  <th className="px-4 py-3 font-bold text-center text-emerald-700 dark:text-emerald-300">
                    {tr('Jobs Allotted (Pieces)', 'جابز (پیسز)', 'Jobs (Pieces)')}
                  </th>
                  <th className="px-4 py-3 font-bold text-center">{tr('Avg Rev', 'اوسط ریویژن', 'Avg Rev')}</th>
                  <th className="px-5 py-3 font-bold text-right">{tr('Activity Logs', 'لاگز', 'Logs')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {designerLeaderboard.map((row, idx) => {
                  const isSelected = selectedDesignerId === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedDesignerId(isSelected ? 'all' : row.id)}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-6 h-6 rounded-full font-mono text-[11px] font-black flex items-center justify-center ${
                              idx === 0
                                ? 'bg-amber-100 text-amber-800'
                                : idx === 1
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
                            <div className="text-[10px] font-mono text-slate-400">{row.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono">
                        <span className="font-bold text-indigo-600">{row.webAssigned}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="font-bold text-emerald-600">{row.webApproved}</span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                            row.onTimePct >= 90
                              ? 'bg-emerald-100 text-emerald-700'
                              : row.onTimePct >= 75
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {row.onTimePct}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono">
                        <span className="font-bold text-slate-900 dark:text-white">{row.created}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="font-bold text-emerald-600">{row.approved}</span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-slate-900 dark:text-white">
                        {row.converted} <span className="text-slate-400 font-normal">({row.totalPieces} pcs)</span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-slate-600 dark:text-slate-300">{row.avgRevisions}</td>
                      <td className="px-5 py-3.5 text-right font-mono text-slate-500">{row.loggedActions}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printing & Heat Transfer Rework / Emergency Strip + Quick Station Spotlight */}
      <div className="rounded-2xl border border-purple-200/80 dark:border-purple-900/60 bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/70 dark:from-indigo-950/30 dark:via-surface dark:to-purple-950/30 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            <span>
              {tr(
                'Sublimation Printing & Heat Transfer Hub',
                'سبلیمیشن پرنٹنگ اور ہیٹ ٹرانسفر مرکز',
                'Sublimation Printing aur Heat Transfer Hub'
              )}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {tr(
              `${floorJobs.filter((j) => (j.currentStage || '').toLowerCase() === 'printing').length} ${isOwner ? 'team' : 'of your'} jobs in Printing • ${floorJobs.filter((j) => ['heattransfer', 'heat_transfer'].includes((j.currentStage || '').toLowerCase())).length} in Heat Transfer • ${printReworkAndEmergencies.length} Rework / Emergency alerts`,
              `${floorJobs.filter((j) => (j.currentStage || '').toLowerCase() === 'printing').length} جابز پرنٹنگ میں • ${floorJobs.filter((j) => ['heattransfer', 'heat_transfer'].includes((j.currentStage || '').toLowerCase())).length} ہیٹ ٹرانسفر میں • ${printReworkAndEmergencies.length} ری ورک / ایمرجنسی الرٹس`,
              `${floorJobs.filter((j) => (j.currentStage || '').toLowerCase() === 'printing').length} jobs Printing mein • ${floorJobs.filter((j) => ['heattransfer', 'heat_transfer'].includes((j.currentStage || '').toLowerCase())).length} Heat Transfer mein • ${printReworkAndEmergencies.length} Rework / Emergency alerts`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/stations/printing"
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-2xs"
          >
            {tr('Printing Station →', 'پرنٹنگ سٹیشن →', 'Printing Station →')}
          </Link>
          <Link
            href="/stations/heat-transfer"
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-2xs"
          >
            {tr('Heat Transfer Press →', 'ہیٹ ٹرانسفر پریس →', 'Heat Transfer Press →')}
          </Link>
        </div>
      </div>

      {printReworkAndEmergencies.length > 0 && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-2">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            <span>Printing &amp; Heat Transfer Rework / Emergencies ({printReworkAndEmergencies.length})</span>
          </div>
          <div className="space-y-1.5">
            {printReworkAndEmergencies.map((al, i) => (
              <div
                key={`${al.jobNo}-${al.stage}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-surface px-3.5 py-2 rounded-xl border border-rose-200/70 dark:border-rose-900/40 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-extrabold text-slate-900 dark:text-white">#{al.jobNo}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{al.party}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                    {al.kind} • {al.stage}
                  </span>
                  <span className="text-slate-500">{al.detail}</span>
                </div>
                <Link
                  href={`/jobs/${al.jobNo}`}
                  className="text-xs font-bold text-rose-700 dark:text-rose-300 hover:underline"
                >
                  Open Job →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Section 2.7 Clickable KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('requests');
            setReqFilter('in_design');
          }}
          className={`p-5 rounded-2xl border text-left transition shadow-2xs cursor-pointer ${
            activeTab === 'requests' && reqFilter === 'in_design'
              ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('In Design', 'ڈیزائن جاری', 'Design Jaari')}</span>
            <Palette className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {inDesignRequests.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {tr('Pending, In Progress & Hold', 'زیر التواء، جاری اور ہولڈ', 'Pending, Jaari aur Hold')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('requests');
            setReqFilter('awaiting_qty');
          }}
          className={`p-5 rounded-2xl border text-left transition shadow-2xs cursor-pointer ${
            activeTab === 'requests' && reqFilter === 'awaiting_qty'
              ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/30'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Awaiting Client Qty', 'کلائنٹ کی تعداد کا انتظار', 'Client Qty ka Intezar')}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {awaitingQtyRequests.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {tr('Approved • waiting on piece counts', 'منظور شدہ • پیسز کی تعداد باقی', 'Approved • pieces ki tadaad baaki')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('requests');
            setReqFilter('ready_job');
          }}
          className={`p-5 rounded-2xl border text-left transition shadow-2xs cursor-pointer ${
            activeTab === 'requests' && reqFilter === 'ready_job'
              ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Ready for Job Number', 'جاب نمبر کے لیے تیار', 'Job Number ke liye Tayyar')}</span>
            <Hash className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {readyForJobRequests.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {tr('Qty confirmed • ready to allot', 'تعداد کنفرم • جاب نمبر الاٹ کریں', 'Qty confirm • job allot karein')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('requests');
            setReqFilter('converted');
          }}
          className={`p-5 rounded-2xl border text-left transition shadow-2xs cursor-pointer ${
            activeTab === 'requests' && reqFilter === 'converted'
              ? 'border-slate-400 bg-slate-100/70 dark:bg-slate-800/40'
              : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{tr('Converted to Job', 'جاب میں تبدیل شدہ', 'Job mein Tabdeel')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {convertedRequests.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {tr('Hidden by default • click to view', 'دیکھنے کے لیے کلک کریں', 'Dekhne ke liye click karein')}
          </div>
        </button>
      </div>

      {/* Main Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'requests',
                label: `${tr('Design Requests', 'ڈیزائن ریکویسٹس', 'Design Requests')} (${requests.filter((r) => r.design_status !== 'Converted').length})`,
              },
              {
                id: 'inquiries',
                label: `${tr('Website Inquiries', 'ویب سائٹ انکوائریز', 'Website Inquiries')} (${visibleInquiries.length})`,
              },
              {
                id: 'orders',
                label: `${tr('Catalog Order Artwork', 'کیٹلاگ آرڈر آرٹ ورک', 'Catalog Order Artwork')} (${catalogOrders.length})`,
              },
              {
                id: 'history',
                label: `${isOwner ? tr('Team History & KPIs', 'ٹیم ہسٹری اور کارکردگی', 'Team History aur KPIs') : tr('History & My KPIs', 'ہسٹری اور کارکردگی', 'History aur Performance')} (${performanceMetrics.completedHistory.length})`,
              },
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

        {/* Date Filter & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as any);
              setReqPage(1);
              setActPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink font-semibold"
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
                  setReqPage(1);
                  setActPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink font-mono text-[11px]"
              />
              <span className="text-muted">→</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setReqPage(1);
                  setActPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink font-mono text-[11px]"
              />
            </div>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink font-semibold"
          >
            <option value="newest">{tr('Sort: Newest', 'ترتیب: تازہ ترین', 'Sort: Naya Pehle')}</option>
            <option value="oldest">{tr('Sort: Oldest', 'ترتیب: پرانا پہلے', 'Sort: Purana Pehle')}</option>
            <option value="delivery">{tr('Sort: Nearest Delivery', 'ترتیب: قریبی ڈیلیوری', 'Sort: Qareebi Delivery')}</option>
          </select>
        </div>

        {activeTab === 'requests' && (
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            {(
              [
                { id: 'active', label: 'Active' },
                { id: 'in_design', label: 'In Design' },
                { id: 'awaiting_qty', label: 'Awaiting Qty' },
                { id: 'ready_job', label: 'Ready for Job #' },
                { id: 'converted', label: 'Converted' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReqFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  reqFilter === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface py-16 flex items-center justify-center text-sm text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading design desk...
        </div>
      ) : activeTab === 'requests' ? (
        <div className="space-y-3">
          {filteredRequests.length === 0 ? (
            <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-14 text-center space-y-3">
              <div className="text-sm text-slate-500">
                No design requests in this filter yet.
              </div>
              {!isCoordinator && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Your First Design Request
                </button>
              )}
            </div>
          ) : (
            filteredRequests.map((req) => {
              const isExpanded = expandedId === req.id;
              const edit = getCardEdit(req);
              const isBusy = actionBusyId === req.id;
              const isConverted = req.design_status === 'Converted';
              const isApproved = req.design_status === 'Approved';
              const hasAllQty =
                isApproved &&
                Array.isArray(edit.items) &&
                edit.items.length > 0 &&
                edit.items.every((it: DesignRequestItem) => Number(it.qty) > 0);

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-2xs"
                >
                  {/* Card Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                    className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                          {req.request_no}
                        </span>
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
                          {req.client_party}
                        </span>
                        {req.club_name && (
                          <span className="text-xs text-slate-500">• {req.club_name}</span>
                        )}
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
                            req.design_status === 'Approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : req.design_status === 'Converted'
                              ? 'bg-blue-100 text-blue-700'
                              : req.design_status === 'Hold'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {req.design_status}
                        </span>
                        {req.close_status === 'pending' && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Close Requested
                          </span>
                        )}
                        {isSupervisorView && req.designer_name && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold">
                            Designer: {req.designer_name}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {req.product || req.requirement}
                        {Number(req.order_qty) > 0 ? ` • ${req.order_qty} pcs` : ''}
                        {req.delivery_date ? ` • Delivery: ${req.delivery_date}` : ''}
                        {` • Rev #${req.revision_no || 0}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono">{req.created_at?.slice(0, 10)}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {/* Expanded Card Body */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20 space-y-4 text-xs">
                      {/* Close Request Banner */}
                      {req.close_status === 'pending' && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-rose-800 dark:text-rose-200 font-semibold">
                            Close Requested — Reason: {req.close_reason}
                            {req.close_note ? ` (${req.close_note})` : ''}
                          </div>
                          <div className="flex items-center gap-2">
                            {isOwner ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handlePatchRequest(req.id, { action: 'approve_close' }, 'Close request approved.')}
                                  className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                                >
                                  Approve Close
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handlePatchRequest(req.id, { action: 'reject_close' }, 'Close request rejected.')}
                                  className="px-3 py-1 rounded-lg border border-border bg-white dark:bg-slate-900 text-ink font-semibold cursor-pointer"
                                >
                                  Reject Close
                                </button>
                              </>
                            ) : !isCoordinator ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handlePatchRequest(req.id, { action: 'withdraw_close' }, 'Close request withdrawn.')}
                                className="px-3 py-1 rounded-lg border border-rose-300 bg-white text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> Withdraw Request
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}

                      {/* Section A: Design Status & Revision (Read-only for Coordinator) */}
                      {!isConverted && !isCoordinator && (
                        <div className="p-4 rounded-xl border border-border bg-white dark:bg-surface space-y-3">
                          <div className="font-mono text-[11px] font-bold uppercase text-muted">
                            Design Progress &amp; Status
                          </div>
                          <div className="flex flex-wrap items-end gap-3">
                            <div>
                              <label className="block text-[10px] font-mono uppercase text-muted mb-1">Status</label>
                              <select
                                value={edit.design_status}
                                onChange={(e) => updateCardEdit(req.id, { design_status: e.target.value })}
                                className="px-3 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink text-xs"
                              >
                                <option value="Pending">Pending</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Proof Uploaded">Proof Uploaded</option>
                                <option value="Approved">Approved</option>
                                <option value="Hold">Hold</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-mono uppercase text-muted mb-1">Revision #</label>
                              <input
                                type="number"
                                min={0}
                                value={edit.revision_no}
                                onChange={(e) => updateCardEdit(req.id, { revision_no: Number(e.target.value) })}
                                className="w-20 px-3 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink font-mono text-xs"
                              />
                            </div>
                            {edit.design_status === 'Hold' && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-muted mb-1">Hold Reason</label>
                                  <select
                                    value={edit.hold_reason}
                                    onChange={(e) => updateCardEdit(req.id, { hold_reason: e.target.value })}
                                    className="px-3 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink text-xs"
                                  >
                                    {HOLD_REASONS.map((hr) => (
                                      <option key={hr} value={hr}>{hr}</option>
                                    ))}
                                  </select>
                                </div>
                                <div className="flex-1 min-w-[180px]">
                                  <label className="block text-[10px] font-mono uppercase text-muted mb-1">Hold Note</label>
                                  <input
                                    value={edit.hold_note}
                                    onChange={(e) => updateCardEdit(req.id, { hold_note: e.target.value })}
                                    placeholder="Details..."
                                    className="w-full px-3 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 text-ink text-xs"
                                  />
                                </div>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handlePatchRequest(
                                  req.id,
                                  {
                                    action: 'save_design',
                                    design_status: edit.design_status,
                                    revision_no: edit.revision_no,
                                    hold_reason: edit.hold_reason,
                                    hold_note: edit.hold_note,
                                  },
                                  `Saved design status (${edit.design_status}).`
                                )
                              }
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-3.5 h-3.5" /> Save Design
                            </button>

                            {req.close_status !== 'pending' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setClosingReqId(req.id);
                                  setCloseReason('No Reply');
                                  setCloseNote('');
                                }}
                                className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 font-semibold inline-flex items-center gap-1 cursor-pointer ml-auto"
                              >
                                <Lock className="w-3.5 h-3.5" /> Request Close
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Section B: Client-Confirmed Qty & Delivery Date (after Approved) */}
                      {isApproved && !isCoordinator && (
                        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-surface space-y-3">
                          <div className="font-mono text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                            Client-Confirmed Order Quantities &amp; Delivery Date
                          </div>
                          <div className="space-y-2">
                            {edit.items.map((it: DesignRequestItem, idx: number) => (
                              <div key={`${it.product}-${idx}`} className="flex flex-wrap items-center gap-3">
                                <span className="w-40 font-semibold text-ink">{it.product}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono">
                                  {it.process}
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  value={it.qty}
                                  onChange={(e) => {
                                    const nextItems = edit.items.map((x: DesignRequestItem, j: number) =>
                                      j === idx ? { ...x, qty: Number(e.target.value) } : x
                                    );
                                    updateCardEdit(req.id, { items: nextItems });
                                  }}
                                  placeholder="Qty"
                                  className="w-24 px-2.5 py-1 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                                />
                                <span className="text-muted">pcs</span>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-end gap-3 pt-1">
                            <div>
                              <label className="block text-[10px] font-mono uppercase text-muted mb-1">Delivery Date</label>
                              <input
                                type="date"
                                value={edit.delivery_date}
                                onChange={(e) => updateCardEdit(req.id, { delivery_date: e.target.value })}
                                className="px-3 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handlePatchRequest(
                                  req.id,
                                  {
                                    action: 'save_qty',
                                    items: edit.items,
                                    delivery_date: edit.delivery_date,
                                  },
                                  'Confirmed quantities saved.'
                                )
                              }
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              Save Qty
                            </button>

                            {hasAllQty && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handlePatchRequest(
                                    req.id,
                                    { action: 'allot_job', delivery_date: edit.delivery_date },
                                    'Job number allotted!'
                                  )
                                }
                                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                              >
                                <Hash className="w-3.5 h-3.5" /> Allot Job Number
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : activeTab === 'inquiries' ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          {visibleInquiries.length === 0 ? (
            <div className="p-14 text-center text-sm text-slate-500">
              No website inquiries are currently assigned to {currentUser.name}.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {visibleInquiries.map((inq) => {
                const createdMs = inq.created_at ? new Date(inq.created_at).getTime() : nowMs;
                const assignedMs = inq.assigned_at ? new Date(inq.assigned_at).getTime() : createdMs;
                const masterDiffMs = createdMs + 24 * 3600 * 1000 - nowMs;
                const desDiffMs = assignedMs + 8 * 3600 * 1000 - nowMs;
                const isDone =
                  Boolean(inq.first_response_at) ||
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
                            isDone ? 'text-emerald-600' : desDiffMs <= 0 ? 'text-rose-600' : 'text-amber-600'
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
                        !isCoordinator &&
                        ['pending_designer', 'in_design'].includes(inq.status || '') && (
                          <button
                            type="button"
                            disabled={actionBusyId === inq.id}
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
      ) : activeTab === 'orders' ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
          {catalogOrders.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              {tr('No pending catalog orders with artwork.', 'آرٹ ورک کے ساتھ کوئی کیٹلاگ آرڈر نہیں۔', 'Artwork ke sath koi catalog order nahi.')}
            </div>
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
      ) : (
        /* History & Monthly Performance KPIs Tab */
        <div className="space-y-5">
          {/* 6 Monthly Performance KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Designs Created', 'بنائے گئے ڈیزائن', 'Designs Banaye')}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{performanceMetrics.created}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Designs Approved', 'منظور شدہ ڈیزائن', 'Designs Approved')}</div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">{performanceMetrics.approved}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Jobs Allotted', 'جابز بنے', 'Jobs Allot')}</div>
              <div className="text-2xl font-extrabold text-indigo-600 mt-1">
                {performanceMetrics.converted}{' '}
                <span className="text-xs font-mono text-slate-400">({performanceMetrics.conversionPct}%)</span>
              </div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Total Pieces', 'کل پیسز', 'Kul Pieces')}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{performanceMetrics.totalPieces}</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('8h On-Time Reply', '8 گھنٹے میں جواب', '8h On-Time Reply')}</div>
              <div className="text-2xl font-extrabold text-teal-600 mt-1">{performanceMetrics.onTimePct}%</div>
            </div>
            <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface">
              <div className="text-[10px] font-mono uppercase text-slate-500">{tr('Avg Revisions / Logs', 'اوسط ریویژن / لاگز', 'Avg Rev / Logs')}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {performanceMetrics.avgRevisions}{' '}
                <span className="text-xs font-mono text-slate-400">/ {performanceMetrics.loggedActions}</span>
              </div>
            </div>
          </div>

          {/* Completed & Converted Design History */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tr('Completed & Converted Design History', 'مکمل اور تبدیل شدہ ڈیزائن ہسٹری', 'Mukammal aur Converted Design History')}
              </h2>
              <span className="text-xs font-mono text-slate-400">
                {performanceMetrics.completedHistory.length} {tr('records', 'ریکارڈز', 'records')}
              </span>
            </div>
            {performanceMetrics.completedHistory.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {tr('No completed or converted designs in this date range.', 'اس تاریخ میں کوئی مکمل ڈیزائن نہیں ملا۔', 'Is date range mein koi mukammal design nahi mila.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {performanceMetrics.completedHistory.map((item: any) => (
                  <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-slate-900 dark:text-white">{item.request_no}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{item.client_party}</span>
                        {item.club_name && <span className="text-slate-500">• {item.club_name}</span>}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                          {item.design_status}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {item.product || item.requirement} • {item.order_qty || 0} pcs • Rev #{item.revision_no || 0} • {item.created_at?.slice(0, 10)}
                      </div>
                    </div>
                    {item.job_no ? (
                      <Link
                        href={`/jobs/${item.job_no}`}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-mono font-bold hover:underline"
                      >
                        Job #{item.job_no} →
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            {totalReqPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500">
                  {tr(`Page ${reqPage} of ${totalReqPages} (${totalReqCount} total)`, `صفحہ ${reqPage} از ${totalReqPages} (کل ${totalReqCount})`, `Page ${reqPage} / ${totalReqPages} (Kul ${totalReqCount})`)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reqPage <= 1}
                    onClick={() => setReqPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Previous', 'پچھلا', 'Pichla')}
                  </button>
                  <button
                    type="button"
                    disabled={reqPage >= totalReqPages}
                    onClick={() => setReqPage((p) => Math.min(totalReqPages, p + 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Next', 'اگلا', 'Agla')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Monthly Logged Activity Timeline (For Audit Reports & Leaderboards) */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tr('Logged Activity History (Audit & Leaderboard Trail)', 'سرگرمیوں کا ریکارڈ (آڈٹ لاگ)', 'Activity History (Audit Log)')}
              </h2>
              <span className="text-xs font-mono text-slate-400">
                {totalActCount} {tr('entries', 'اندراجات', 'entries')}
              </span>
            </div>
            {performanceMetrics.scopedActs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {tr('Activity logs will appear here as you create, update, and convert designs.', 'جیسے ہی آپ ڈیزائن بنائیں یا اپ ڈیٹ کریں گے، ریکارڈ یہاں نظر آئے گا۔', 'Jaise hi aap design banayein ya update karein, record yahan aayega.')}
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {performanceMetrics.scopedActs.map((act: any) => (
                  <div key={act.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-slate-800 dark:text-slate-200 font-medium">{act.message}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {act.by_user} • {act.client_date || act.created_at?.slice(0, 10)} {act.client_time || ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {totalActPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500">
                  {tr(`Page ${actPage} of ${totalActPages} (${totalActCount} logs)`, `صفحہ ${actPage} از ${totalActPages} (کل ${totalActCount})`, `Page ${actPage} / ${totalActPages} (Kul ${totalActCount})`)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={actPage <= 1}
                    onClick={() => setActPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Previous', 'پچھلا', 'Pichla')}
                  </button>
                  <button
                    type="button"
                    disabled={actPage >= totalActPages}
                    onClick={() => setActPage((p) => Math.min(totalActPages, p + 1))}
                    className="px-3 py-1 rounded-lg border border-border disabled:opacity-40 font-semibold cursor-pointer"
                  >
                    {tr('Next', 'اگلا', 'Agla')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* + New Design Request Modal (Portal) */}
      {mounted &&
        showNewModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setShowNewModal(false)}
          >
            <div
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-white dark:bg-surface p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 font-bold">
                    Design &amp; Order Desk • {currentUser.name}
                  </div>
                  <h3 className="text-base font-extrabold text-ink">New Offline / WhatsApp Design Request</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="p-1.5 rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-muted cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateRequest} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase text-muted mb-1">
                      Client / Party Name *
                    </label>
                    <input
                      required
                      value={newParty}
                      onChange={(e) => setNewParty(e.target.value)}
                      placeholder="e.g. Zee Sports UK"
                      className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono font-bold uppercase text-muted mb-1">
                      Club / Team Name *
                    </label>
                    <input
                      required
                      value={newClub}
                      onChange={(e) => setNewClub(e.target.value)}
                      placeholder="e.g. Yorkshire Cricket Club"
                      className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-muted mb-1">
                    Contact (WhatsApp / Phone / Email)
                  </label>
                  <input
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    placeholder="Optional contact info"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-mono font-bold uppercase text-muted">
                    Garment Items &amp; Process (Sublimation vs Cut &amp; Sew)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {GARMENT_CHECKLIST.map((g) => {
                      const checked = Boolean(newSelectedGarments[g]);
                      return (
                        <div
                          key={g}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border bg-slate-50/70 dark:bg-slate-900/50"
                        >
                          <label className="flex items-center gap-2 font-semibold text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={Boolean(newPrintOnly)}
                              onChange={(e) => {
                                setNewSelectedGarments((prev) => {
                                  const next = { ...prev };
                                  if (e.target.checked) next[g] = 'Sublimation';
                                  else delete next[g];
                                  return next;
                                });
                              }}
                            />
                            <span>{g}</span>
                          </label>
                          {checked && !newPrintOnly && (
                            <select
                              value={newSelectedGarments[g]}
                              onChange={(e) =>
                                setNewSelectedGarments((prev) => ({ ...prev, [g]: e.target.value }))
                              }
                              className="px-2 py-0.5 rounded border border-border bg-white dark:bg-slate-800 text-[11px]"
                            >
                              <option value="Sublimation">Sublimation</option>
                              <option value="Cut & Sew">Cut &amp; Sew</option>
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase text-muted mb-1">
                    Others (comma-separated)
                  </label>
                  <input
                    value={newOthers}
                    disabled={Boolean(newPrintOnly)}
                    onChange={(e) => setNewOthers(e.target.value)}
                    placeholder="e.g. Cap, Bib, Tracksuit"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink disabled:opacity-50"
                  />
                </div>

                <div className="p-3 rounded-xl border border-border bg-slate-50 dark:bg-slate-900/60 space-y-1.5">
                  <div className="text-[10px] font-mono font-bold uppercase text-muted">
                    Or Print Work Only (Skips stitching/finishing stages)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setNewPrintOnly('')}
                      className={`px-3 py-1 rounded-lg border font-semibold cursor-pointer ${
                        !newPrintOnly ? 'bg-slate-900 text-white' : 'bg-white dark:bg-slate-800 border-border'
                      }`}
                    >
                      Full Garment
                    </button>
                    {PRINT_ONLY_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setNewPrintOnly(opt)}
                        className={`px-3 py-1 rounded-lg border font-semibold cursor-pointer ${
                          newPrintOnly === opt ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-800 border-border'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewModal(false)}
                    className="px-4 py-2 rounded-xl border border-border text-muted font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingReq}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {creatingReq ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Create Request
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Request Close Modal (Portal) */}
      {mounted &&
        closingReqId &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setClosingReqId(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl border border-border bg-white dark:bg-surface p-6 shadow-2xl space-y-4 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-extrabold text-ink">Request to Close Design</h3>
              <p className="text-muted">
                Closing a design request requires Owner approval. Select a reason below:
              </p>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Reason</label>
                <select
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900"
                >
                  {CLOSE_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-muted mb-1">Note (Optional)</label>
                <textarea
                  rows={2}
                  value={closeNote}
                  onChange={(e) => setCloseNote(e.target.value)}
                  placeholder="Short explanation for Owner..."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClosingReqId(null)}
                  className="px-4 py-2 rounded-xl border border-border text-muted font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const targetId = closingReqId;
                    setClosingReqId(null);
                    await handlePatchRequest(
                      targetId,
                      { action: 'request_close', close_reason: closeReason, close_note: closeNote },
                      'Close request submitted to Owner.'
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  Submit Close Request
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </motion.div>
  );
}
