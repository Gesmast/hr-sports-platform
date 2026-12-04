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
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export default function MasterJobsPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser } = useRole();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'urgent'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'dispatched'>('active');
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ total: 0, active: 0, dispatched: 0 });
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

  const getStageDisplay = (stage: string) => {
    const stageMap: Record<string, { en: string; ur: string; roman: string; color: string }> = {
      cutting: { en: 'Cutting Line', ur: 'کٹنگ لائن', roman: 'Cutting Line', color: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900' },
      printing: { en: 'Sublimation Printing', ur: 'سبلیمیشن پرنٹنگ', roman: 'Sublimation Printing', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900' },
      heatTransfer: { en: 'Heat Transfer Press', ur: 'ہیٹ ٹرانسفر پریس', roman: 'Heat Transfer Press', color: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900' },
      stitching: { en: 'Stitching Floor', ur: 'سلائی فلور', roman: 'Stitching Floor', color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900' },
      quality: { en: 'QC Inspection', ur: 'کوالٹی معائنہ', roman: 'Quality Check (QC)', color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900' },
      clipping: { en: 'Clipping & Trim', ur: 'تراش و کٹائی', roman: 'Clipping & Trim', color: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900' },
      press: { en: 'Press & Ironing', ur: 'پریس و استری', roman: 'Pressing aur Ironing', color: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900' },
      finishing: { en: 'Finishing Line', ur: 'فنشنگ لائن', roman: 'Finishing Line', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900' },
      packing: { en: 'Packing Desk', ur: 'پیکنگ ڈیسک', roman: 'Packing Desk', color: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900' },
      dispatch: { en: 'Ready for Dispatch', ur: 'تیار برائے روانگی', roman: 'Dispatch Ready', color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900' },
      Dispatched: { en: 'Dispatched & Complete', ur: 'روانہ شدہ و مکمل', roman: 'Dispatch Ho Chuki', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900' },
      'Pending Start': { en: 'Pending Start', ur: 'شروع ہونا باقی', roman: 'Pending Start', color: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
      Complete: { en: 'Complete', ur: 'مکمل', roman: 'Mukammal', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900' },
    };

    const found = stageMap[stage];
    if (found) {
      return {
        label: isUrdu ? found.ur : isRoman ? found.roman : found.en,
        color: found.color,
      };
    }
    return {
      label: stage,
      color: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    };
  };

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data/jobs');
      if (res.ok) {
        const data = await res.json();
        const list = data.jobs || [];
        setCounts({
          total: data.totalCount || data.count || list.length,
          active: data.activeCount ?? list.filter((j: any) => j.isActive).length,
          dispatched: data.dispatchedCount ?? list.filter((j: any) => !j.isActive).length,
        });

        setJobs(
          list.map((j: any) => ({
            id: j.id,
            jobNo: j.job_no ?? j.jobNo,
            party: j.party || 'DIRECT CLIENT',
            client: j.client || 'Standard Production',
            orderDate: j.order_date || j.created_at?.slice(0, 10) || '—',
            deliveryDate: j.delivery_date || 'TBD',
            priority: j.priority || 'Normal',
            product: j.items?.[0]?.product || 'Garment Set',
            qty:
              j.totalQty ||
              j.items?.reduce((acc: number, it: any) => acc + (Number(it.qty) || 0), 0) ||
              0,
            currentStage: j.currentStage || 'cutting',
            isActive: j.isActive ?? j.currentStage !== 'Dispatched',
          }))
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
  }, []);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (statusFilter === 'active' && !j.isActive) return false;
      if (statusFilter === 'dispatched' && j.isActive) return false;
      if (priorityFilter === 'urgent' && j.priority !== 'Urgent' && j.priority !== 'Emergency') {
        return false;
      }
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
  }, [jobs, statusFilter, priorityFilter, search]);

  const urgentCount = useMemo(
    () => jobs.filter((j) => j.priority === 'Urgent' || j.priority === 'Emergency').length,
    [jobs]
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
            {isUrdu ? 'پروڈکشن جابز' : isRoman ? 'Production Jobs' : 'Production Jobs'} — {currentUser.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Live factory floor batches, stage progress, and delivery schedules
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Job #, Party, Product..."
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white w-56 focus:outline-none focus:border-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={loadJobs}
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
          onClick={() => {
            setStatusFilter('active');
            setPriorityFilter('all');
          }}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Floor Jobs</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {counts.active}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">In production stages</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setPriorityFilter('urgent');
          }}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Urgent Priority</span>
            <AlertCircle className={`w-4 h-4 ${urgentCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {urgentCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Flagged for fast movement</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('dispatched');
            setPriorityFilter('all');
          }}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Dispatched</span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {counts.dispatched}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Completed &amp; shipped</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setPriorityFilter('all');
          }}
          className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface text-left hover:border-slate-400 transition shadow-2xs cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Jobs</span>
            <CheckCircle2 className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {counts.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">All recorded batches</div>
        </button>
      </div>

      {/* Filter Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['active', 'dispatched', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab} Jobs
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPriorityFilter((p) => (p === 'urgent' ? 'all' : 'urgent'))}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
            priorityFilter === 'urgent'
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          Urgent Only ({urgentCount})
        </button>
      </div>

      {/* Master Jobs Table */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading production jobs...
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="p-14 text-center text-sm text-slate-500">
            No production jobs match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Job #</th>
                  <th className="px-5 py-3.5 font-semibold">Party &amp; Product</th>
                  <th className="px-5 py-3.5 font-semibold">Qty</th>
                  <th className="px-5 py-3.5 font-semibold">Current Stage</th>
                  <th className="px-5 py-3.5 font-semibold">Priority</th>
                  <th className="px-5 py-3.5 font-semibold">Delivery Date</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {filteredJobs.map((job) => {
                  const stageInfo = getStageDisplay(job.currentStage);
                  return (
                    <tr
                      key={job.jobNo}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                    >
                      <td className="px-5 py-4 font-mono font-bold text-slate-900 dark:text-white">
                        #{job.jobNo}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {job.party}
                        </div>
                        <div className="text-slate-500">
                          {job.product} {job.client ? `• ${job.client}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-900 dark:text-white">
                        {job.qty} pcs
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${stageInfo.color}`}
                        >
                          {stageInfo.label}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                            job.priority === 'Urgent' || job.priority === 'Emergency'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {job.priority}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500 font-mono">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {job.deliveryDate}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/jobs/${job.jobNo}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition"
                        >
                          Open Job <ArrowRight className="w-3.5 h-3.5" />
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
