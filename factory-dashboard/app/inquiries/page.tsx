'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { calculateInquiryTimers } from '@/lib/sla-engine';
import {
  MessageSquareText,
  Search,
  Clock,
  ArrowRight,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Globe,
  PenTool,
  RefreshCw,
} from 'lucide-react';

export default function InquiriesListPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser } = useRole();
  const [activeTab, setActiveTab] = useState<'all' | 'unassigned' | 'design' | 'approved'>('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (activeTab === 'unassigned' && it.assignedDesignerId) return false;
      if (activeTab === 'design' && !['pending_designer', 'in_design', 'In Design'].includes(it.status)) {
        return false;
      }
      if (activeTab === 'approved' && !['design_approved', 'Approved', 'quoted', 'converted'].includes(it.status)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          String(it.ref).toLowerCase().includes(q) ||
          it.party?.toLowerCase().includes(q) ||
          it.garment?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeTab, search]);

  const unassignedCount = useMemo(
    () => items.filter((i) => !i.assignedDesignerId).length,
    [items]
  );
  const inDesignCount = useMemo(
    () => items.filter((i) => ['pending_designer', 'in_design', 'In Design'].includes(i.status)).length,
    [items]
  );
  const approvedCount = useMemo(
    () => items.filter((i) => ['design_approved', 'Approved', 'quoted', 'converted'].includes(i.status)).length,
    [items]
  );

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
      {/* Top Greeting & Search Bar (Matching Owner Dashboard) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{todayStr}</span>
            <span>•</span>
            <span className="text-slate-700 dark:text-slate-300">{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">• Factory Shift Active</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
            {isUrdu ? 'کسٹمر انکوائریز' : isRoman ? 'Customer Inquiries' : 'Inquiries & Quote Desk'} — {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            24h customer SLA tracking, CAD design proofs, and client communication threads
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Ref #, Client, Garment..."
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white w-56 focus:outline-none focus:border-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={loadInquiries}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Inquiries</span>
            <MessageSquareText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {items.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Web &amp; CAD requests</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unassigned')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Unassigned</span>
            <AlertCircle className={`w-4 h-4 ${unassignedCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {unassignedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Need coordinator assignment</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('design')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>In Design Desk</span>
            <PenTool className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {inDesignCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Mockups &amp; client chat</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('approved')}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Approved / Quoted</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {approvedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ready for accounts/order</div>
        </button>
      </div>

      {/* Filter Pill Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        {(
          [
            { id: 'all', label: `All Inquiries (${items.length})` },
            { id: 'unassigned', label: `Unassigned (${unassignedCount})` },
            { id: 'design', label: `In Design (${inDesignCount})` },
            { id: 'approved', label: `Approved & Quoted (${approvedCount})` },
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

      {/* Inquiries Table */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading inquiries...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-14 text-center text-sm text-slate-500">
            No inquiries match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Reference</th>
                  <th className="px-5 py-3.5 font-semibold">Client &amp; Garment</th>
                  <th className="px-5 py-3.5 font-semibold">Assigned To</th>
                  <th className="px-5 py-3.5 font-semibold">Status &amp; 24h SLA</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Thread</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {filteredItems.map((it) => {
                  const timers = calculateInquiryTimers({
                    createdAt: it.createdAt,
                    assignedAt: it.assignedAt,
                    firstResponseAt: it.firstResponseAt,
                    isAssigned: Boolean(it.assignedDesignerId),
                  });

                  return (
                    <tr
                      key={it.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                    >
                      <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          {it.source === 'website' ? (
                            <Globe className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <PenTool className="w-3.5 h-3.5 text-indigo-600" />
                          )}
                          <span>#{it.ref}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {it.party}
                        </div>
                        <div className="text-slate-500">
                          {it.garment} • {it.qty} pcs
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          {it.assignedDesigner}
                        </span>
                      </td>
                      <td className="px-5 py-4 space-y-1">
                        <span className="inline-block px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium">
                          {String(it.status).replace(/_/g, ' ')}
                        </span>
                        <div className="text-[10px] font-mono">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              timers.master24h.isOverdue
                                ? 'text-red-600 font-semibold'
                                : timers.master24h.status === 'MET'
                                ? 'text-emerald-600'
                                : 'text-slate-500'
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            24h SLA:{' '}
                            {timers.master24h.isOverdue
                              ? `-${timers.master24h.formattedOverdue}`
                              : timers.master24h.formattedRemaining}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/inquiries/${it.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition"
                        >
                          Open Thread <ArrowRight className="w-3.5 h-3.5" />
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
    </motion.div>
  );
}
