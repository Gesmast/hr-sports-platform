'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface StoreRecord {
  id: string;
  job_no?: number | null;
  material: string;
  required_qty: number;
  available_qty: number;
  requisition_status: string;
  required_by_date?: string | null;
  issued_qty?: number | null;
  remarks?: string | null;
  created_at: string;
}

export default function StoreInventoryPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser, currentRole } = useRole();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);
  const canEdit = currentRole === 'owner' || currentRole === 'aamir' || (currentRole as string) === 'store';

  const [records, setRecords] = useState<StoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'all' | 'Pending' | 'Shortage' | 'Issued'>('all');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newJobNo, setNewJobNo] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [newReqQty, setNewReqQty] = useState('');
  const [newAvailQty, setNewAvailQty] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newRemarks, setNewRemarks] = useState('');
  const [edits, setEdits] = useState<Record<string, any>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');

  useEffect(() => {
    const tick = () => {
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
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data/store');
      if (res.ok) {
        const json = await res.json();
        setRecords(json.records || []);
      }
    } catch (err) {
      console.error('Failed to load store records:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const pendingCount = useMemo(() => records.filter((r) => r.requisition_status === 'Pending').length, [records]);
  const issuedCount = useMemo(() => records.filter((r) => r.requisition_status === 'Issued').length, [records]);
  const shortageCount = useMemo(
    () => records.filter((r) => r.requisition_status === 'Shortage' || Number(r.required_qty) > Number(r.available_qty)).length,
    [records]
  );

  const visibleRecords = useMemo(() => {
    return records.filter((r) => {
      if (filterTab === 'Pending' && r.requisition_status !== 'Pending') return false;
      if (filterTab === 'Issued' && r.requisition_status !== 'Issued') return false;
      if (filterTab === 'Shortage' && !(r.requisition_status === 'Shortage' || Number(r.required_qty) > Number(r.available_qty))) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          r.material.toLowerCase().includes(q) ||
          String(r.job_no || '').includes(q) ||
          (r.remarks || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, filterTab, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMaterial.trim()) return;
    setSavingId('new');
    try {
      const res = await fetch('/api/data/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_no: newJobNo ? Number(newJobNo) : null,
          material: newMaterial.trim(),
          required_qty: Number(newReqQty) || 0,
          available_qty: Number(newAvailQty) || 0,
          required_by_date: newDate || null,
          remarks: newRemarks.trim() || null,
          userId: currentUser.id,
        }),
      });
      if (res.ok) {
        setToastMsg(`Added material request for "${newMaterial.trim()}".`);
        setShowNew(false);
        setNewJobNo('');
        setNewMaterial('');
        setNewReqQty('');
        setNewAvailQty('');
        setNewDate('');
        setNewRemarks('');
        setTimeout(() => setToastMsg(null), 4000);
        await loadRecords();
      }
    } finally {
      setSavingId(null);
    }
  };

  const getEdit = (r: StoreRecord) =>
    edits[r.id] || {
      required_qty: r.required_qty,
      available_qty: r.available_qty,
      requisition_status: r.requisition_status,
      required_by_date: r.required_by_date || '',
      remarks: r.remarks || '',
    };

  const handleSave = async (r: StoreRecord) => {
    const e = getEdit(r);
    setSavingId(r.id);
    try {
      const res = await fetch('/api/data/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: r.id,
          ...e,
          issued_qty: e.requisition_status === 'Issued' ? Number(e.required_qty) : undefined,
          userId: currentUser.id,
        }),
      });
      if (res.ok) {
        setToastMsg(`Saved "${r.material}" (${e.requisition_status}).`);
        setTimeout(() => setToastMsg(null), 4000);
        await loadRecords();
      }
    } finally {
      setSavingId(null);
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
      {/* Top Personalized Store Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/60 dark:from-amber-950/20 dark:via-surface dark:to-orange-950/20 border border-amber-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-[10px] font-bold uppercase">
              <Boxes className="w-3 h-3" /> {tr('Store & Fabric Inventory', 'اسٹور اور فیبرک انوینٹری', 'Store & Material')}
            </span>
            <span>{todayStr}</span>
            <span>•</span>
            <span>{karachiTime || '...'}</span>
            {!canEdit && <span className="text-slate-500 font-bold">• View Only</span>}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
            {isUrdu ? `السلام علیکم! ${currentUser.name}` : `Aslam-o-Alaikum! ${currentUser.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {tr(
              'Fabric Stock Shortfalls, Job Material Requisitions & Floor Dispatch Tracking',
              'کپڑے کی کمی، جاب میٹریل ریکویزیشن اور اسٹور اجراء کا نظام',
              'Fabric Shortage, Material Requisitions aur Floor Stock Tracking'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search material, Job #...', 'میٹریل یا جاب تلاش کریں...', 'Material, Job # search...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-white dark:bg-slate-900 w-52 focus:outline-none"
            />
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              {tr('New Request', 'نئی درخواست', 'Nayi Request')}
            </button>
          )}
          <QuickPingButton defaultTargetRole="owner" label={tr('Ping Owner / Prod', 'مالک / پروڈکشن کو اطلاع', 'Owner / Prod Ping')} compact={false} />
          <button
            type="button"
            onClick={loadRecords}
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

      {/* New Material Request Inline Form */}
      {showNew && canEdit && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-3xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-surface shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs"
        >
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Job # (Optional)</label>
            <input
              type="number"
              value={newJobNo}
              onChange={(e) => setNewJobNo(e.target.value)}
              placeholder="e.g. 10201"
              className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Material / Fabric *</label>
            <input
              required
              value={newMaterial}
              onChange={(e) => setNewMaterial(e.target.value)}
              placeholder="e.g. AeroVent Micro-Mesh 145 GSM (kg)"
              className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Required Qty</label>
            <input
              type="number"
              min={0}
              value={newReqQty}
              onChange={(e) => setNewReqQty(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase text-muted mb-1">Available Qty</label>
            <input
              type="number"
              min={0}
              value={newAvailQty}
              onChange={(e) => setNewAvailQty(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={savingId === 'new'}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {savingId === 'new' ? 'Saving...' : tr('Add Record', 'شامل کریں', 'Add Record')}
          </button>
        </form>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'all' ? 'border-slate-900 bg-slate-50 dark:bg-slate-900/40' : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Total Requests', 'کل درخواستیں', 'Kul Requests')}</span>
            <Boxes className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">{records.length}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('Shortage')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'Shortage' ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30' : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Material Short', 'میٹریل کی کمی', 'Material Short')}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-extrabold text-rose-600 mt-2">{shortageCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('Pending')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'Pending' ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/30' : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Pending Issue', 'اجراء باقی', 'Pending Issue')}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-amber-600 mt-2">{pendingCount}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('Issued')}
          className={`p-5 rounded-2xl border text-left transition cursor-pointer ${
            filterTab === 'Issued' ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30' : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Issued to Floor', 'جاری شدہ', 'Issued')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2">{issuedCount}</div>
        </button>
      </div>

      {/* Store Requisition Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface py-16 flex items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading store records...
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="rounded-3xl border border-border bg-white dark:bg-surface p-14 text-center text-sm text-muted">
            {tr('No store material requests yet. Click "New Request" to add one.', 'کوئی اسٹور ریکارڈ موجود نہیں۔', 'Koi store record nahi. Nayi Request add karein.')}
          </div>
        ) : (
          visibleRecords.map((r) => {
            const e = getEdit(r);
            const shortAmt = Math.max(0, (Number(e.required_qty) || 0) - (Number(e.available_qty) || 0));
            return (
              <div
                key={r.id}
                className={`rounded-2xl border bg-white dark:bg-surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs shadow-2xs ${
                  shortAmt > 0 ? 'border-rose-300 dark:border-rose-800' : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.job_no ? (
                      <Link
                        href={`/jobs/${r.job_no}`}
                        className="px-2 py-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono font-black"
                      >
                        #{r.job_no}
                      </Link>
                    ) : null}
                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">{r.material}</span>
                    {shortAmt > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-mono font-bold">
                        Short: {shortAmt}
                      </span>
                    )}
                  </div>
                  {r.remarks && <div className="text-slate-500">{r.remarks}</div>}
                </div>

                <div className="flex flex-wrap items-end gap-2.5 shrink-0">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">Required</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={e.required_qty}
                      onChange={(ev) => setEdits((p) => ({ ...p, [r.id]: { ...e, required_qty: Number(ev.target.value) } }))}
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">Available</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={e.available_qty}
                      onChange={(ev) => setEdits((p) => ({ ...p, [r.id]: { ...e, available_qty: Number(ev.target.value) } }))}
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-muted mb-1">Status</label>
                    <select
                      disabled={!canEdit}
                      value={e.requisition_status}
                      onChange={(ev) => setEdits((p) => ({ ...p, [r.id]: { ...e, requisition_status: ev.target.value } }))}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Shortage">Shortage</option>
                      <option value="Issued">Issued</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={savingId === r.id}
                      onClick={() => handleSave(r)}
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {savingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>{tr('Save', 'محفوظ', 'Save')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </motion.div>
  );
}
