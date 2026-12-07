'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  PauseCircle,
  Play,
  Printer,
  RefreshCw,
  Search,
  Target,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface VisualStationBoardProps {
  station: 'printing' | 'heatTransfer';
}

interface StationBatchCard {
  jobId: string;
  jobNo: number;
  lineItemId: string;
  party: string;
  client: string;
  product: string;
  fabric: string;
  priority: string;
  deliveryDate: string;
  totalQty: number;
  status: string;
  completedQty: number;
  targetQty: number | null;
  targetDate: string | null;
  targetTiming: string | null;
  delayReason: string | null;
  responsiblePerson: string | null;
}

function getDaysBadge(dateStr: string): { label: string; tone: string } {
  if (!dateStr || dateStr === 'TBD') {
    return { label: 'TBD', tone: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  }
  const diff = Math.ceil(
    (new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24)
  );
  if (diff < 0) return { label: `${Math.abs(diff)}d late`, tone: 'bg-rose-100 text-rose-700' };
  if (diff === 0) return { label: 'Due Today', tone: 'bg-amber-100 text-amber-800' };
  if (diff <= 3) return { label: `${diff}d left`, tone: 'bg-amber-50 text-amber-700' };
  return { label: `${diff}d left`, tone: 'bg-emerald-50 text-emerald-700' };
}

export function VisualStationBoard({ station }: VisualStationBoardProps) {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser, currentRole } = useRole();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);

  const isPrinting = station === 'printing';
  const nextStationName = isPrinting ? 'Heat Transfer' : 'Stitching Floor';

  const [batches, setBatches] = useState<StationBatchCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, number>>({});
  const [holdCardId, setHoldCardId] = useState<string | null>(null);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');

  useEffect(() => {
    const update = () => {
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
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/data/jobs?role=${encodeURIComponent(currentRole)}&userId=${encodeURIComponent(currentUser.id)}`
      );
      if (res.ok) {
        const data = await res.json();
        const cards: StationBatchCard[] = [];
        (data.jobs || []).forEach((j: any) => {
          const item = j.items?.[0];
          if (!item) return;
          const stages = item.stages || {};
          const stObj = stages[station] || (station === 'heatTransfer' ? stages.heat_transfer : null) || {};
          const rawStatus = stObj.status || 'Pending';
          if (rawStatus === 'Not Required') return;

          cards.push({
            jobId: j.id,
            jobNo: j.job_no ?? j.jobNo,
            lineItemId: item.id,
            party: j.party || 'Direct Client',
            client: j.client || '',
            product: item.product || 'Custom Apparel',
            fabric: item.fabric || '',
            priority: j.priority || 'Normal',
            deliveryDate: j.delivery_date || 'TBD',
            totalQty: Number(item.qty) || Number(j.totalQty) || 0,
            status: rawStatus,
            completedQty: Number(stObj.completedQty) || 0,
            targetQty: stObj.targetQty ? Number(stObj.targetQty) : null,
            targetDate: stObj.targetDate || null,
            targetTiming: stObj.targetTiming || null,
            delayReason: stObj.delayReason || null,
            responsiblePerson: stObj.responsiblePerson || null,
          });
        });
        setBatches(cards);
      }
    } catch (err) {
      console.error('Failed to load station batches:', err);
    } finally {
      setLoading(false);
    }
  }, [currentRole, currentUser.id, station]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const filtered = useMemo(() => {
    return batches.filter((b) => {
      if (onlyUrgent && b.priority !== 'Urgent' && b.priority !== 'Emergency') return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          String(b.jobNo).includes(q) ||
          b.party.toLowerCase().includes(q) ||
          b.product.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [batches, onlyUrgent, search]);

  const waitingCards = useMemo(
    () => filtered.filter((b) => b.status === 'Pending' || !b.status),
    [filtered]
  );
  const runningCards = useMemo(
    () => filtered.filter((b) => b.status === 'In Process' || b.status === 'In Progress' || b.status === 'Hold' || b.status === 'Rework'),
    [filtered]
  );
  const doneCards = useMemo(
    () => filtered.filter((b) => b.status === 'Complete'),
    [filtered]
  );

  const totalRemainingPieces = useMemo(
    () =>
      [...waitingCards, ...runningCards].reduce(
        (sum, b) => sum + Math.max(0, b.totalQty - b.completedQty),
        0
      ),
    [waitingCards, runningCards]
  );

  const issueReasons = isPrinting
    ? ['Paper Roll Empty', 'Ink / Head Clean', 'Artwork Revision', 'Machine Breakdown']
    : ['Temperature Calibration', 'Fabric Short', 'Print Reprint Needed', 'Press Breakdown'];

  const handleUpdateStage = async (
    card: StationBatchCard,
    targetStatus: string,
    completedQty?: number,
    delayReason?: string
  ) => {
    setBusyCardId(card.lineItemId);
    try {
      const res = await fetch(`/api/data/jobs/${card.jobNo}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'patch_stage',
          lineItemId: card.lineItemId,
          stageKey: station,
          targetStatus,
          completedQty: completedQty ?? card.completedQty,
          responsiblePerson: currentUser.name,
          delayReason: delayReason ?? null,
          handoverTo: targetStatus === 'Complete' ? nextStationName : undefined,
        }),
      });
      if (res.ok) {
        setToastMsg(
          `Job #${card.jobNo} → ${targetStatus === 'Complete' ? `Completed & handed to ${nextStationName}` : targetStatus}`
        );
        setHoldCardId(null);
        setTimeout(() => setToastMsg(null), 4000);
        await loadBatches();
      }
    } finally {
      setBusyCardId(null);
    }
  };

  const renderCard = (card: StationBatchCard) => {
    const draftQty = qtyDrafts[card.lineItemId] ?? card.completedQty;
    const pct = card.totalQty > 0 ? Math.min(100, Math.round((draftQty / card.totalQty) * 100)) : 0;
    const due = getDaysBadge(card.deliveryDate);
    const isBusy = busyCardId === card.lineItemId;
    const isUrgent = card.priority === 'Urgent' || card.priority === 'Emergency';
    const isHold = card.status === 'Hold';
    const isDone = card.status === 'Complete';

    return (
      <div
        key={card.lineItemId}
        className={`rounded-2xl border bg-white dark:bg-surface p-4 space-y-3.5 shadow-2xs transition hover:shadow-sm ${
          card.priority === 'Emergency'
            ? 'border-rose-300 dark:border-rose-800'
            : isHold
            ? 'border-amber-300 dark:border-amber-800'
            : 'border-slate-200/80 dark:border-slate-800'
        }`}
      >
        {/* Card Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-xs font-black">
              #{card.jobNo}
            </span>
            {isUrgent && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 inline-flex items-center gap-1">
                <Flame className="w-3 h-3" /> {card.priority}
              </span>
            )}
            {isHold && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                <PauseCircle className="w-3 h-3" /> Hold
              </span>
            )}
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${due.tone}`}>
            {due.label}
          </span>
        </div>

        {/* Party & Garment */}
        <div>
          <div className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
            {card.party}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {card.product}
            {card.fabric ? ` • ${card.fabric}` : ''}
          </div>
        </div>

        {/* Coordinator Target Chip */}
        {card.targetQty ? (
          <div className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr('Target', 'ہدف', 'Target')}: {card.targetQty} pcs
              {card.targetTiming ? ` • ${card.targetTiming.split(' ')[0]}` : ''}
            </span>
          </div>
        ) : null}

        {isHold && card.delayReason && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{card.delayReason}</span>
          </div>
        )}

        {/* Visual Piece Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {draftQty} / {card.totalQty} pcs
            </span>
            <span className="text-slate-400">{pct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                isDone
                  ? 'bg-emerald-500'
                  : isPrinting
                  ? 'bg-gradient-to-r from-indigo-500 to-cyan-500'
                  : 'bg-gradient-to-r from-orange-500 to-rose-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Interactive Touch Controls */}
        {!isDone ? (
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            {card.status === 'Pending' ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleUpdateStage(card, 'In Process', draftQty)}
                className={`w-full py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  isPrinting ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-orange-600 hover:bg-orange-700'
                }`}
              >
                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>{tr('Start Batch Now', 'بیچ شروع کریں', 'Batch Shuru Karein')}</span>
              </button>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setQtyDrafts((p) => ({ ...p, [card.lineItemId]: Math.min(card.totalQty, draftQty + 10) }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-mono font-bold cursor-pointer"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQtyDrafts((p) => ({ ...p, [card.lineItemId]: Math.min(card.totalQty, draftQty + 25) }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-mono font-bold cursor-pointer"
                  >
                    +25
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={card.totalQty}
                    value={draftQty}
                    onChange={(e) =>
                      setQtyDrafts((p) => ({
                        ...p,
                        [card.lineItemId]: Math.min(card.totalQty, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs text-center"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStage(card, 'In Process', draftQty)}
                    className="flex-1 py-1.5 rounded-lg border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
                  >
                    {tr('Save', 'محفوظ', 'Save')}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUpdateStage(card, 'Complete', card.totalQty)}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{tr(`Done → ${nextStationName}`, `مکمل ← ${nextStationName}`, `Done → ${nextStationName}`)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHoldCardId(holdCardId === card.lineItemId ? null : card.lineItemId)}
                    className="px-3 py-2 rounded-xl border border-amber-300 text-amber-700 hover:bg-amber-50 text-xs font-bold cursor-pointer"
                  >
                    {tr('Hold', 'ہولڈ', 'Hold')}
                  </button>
                </div>

                {holdCardId === card.lineItemId && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 space-y-1.5">
                    <div className="text-[10px] font-mono font-bold uppercase text-amber-800 dark:text-amber-300">
                      {tr('Select Issue / Delay Reason', 'تاخیر کی وجہ منتخب کریں', 'Hold ki Wajah Chunein')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {issueReasons.map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => handleUpdateStage(card, 'Hold', draftQty, reason)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                        >
                          {reason}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-emerald-600 font-bold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tr(`Sent to ${nextStationName}`, `${nextStationName} کو بھیج دیا گیا`, `${nextStationName} bhej diya`)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
          <span className="inline-flex items-center gap-1 font-mono">
            <Calendar className="w-3 h-3" /> {card.deliveryDate}
          </span>
          <Link
            href={`/jobs/${card.jobNo}`}
            className="font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-0.5"
          >
            {tr('Job Card', 'جاب کارڈ', 'Job Card')} <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-12"
    >
      {/* Hero Header */}
      <div
        className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 border shadow-xs ${
          isPrinting
            ? 'bg-gradient-to-br from-indigo-50/90 via-white to-cyan-50/70 dark:from-indigo-950/30 dark:via-surface dark:to-cyan-950/20 border-indigo-200/80 dark:border-indigo-900/60'
            : 'bg-gradient-to-br from-orange-50/90 via-white to-rose-50/70 dark:from-orange-950/30 dark:via-surface dark:to-rose-950/20 border-orange-200/80 dark:border-orange-900/60'
        }`}
      >
        <div>
          <div
            className={`text-xs font-mono font-semibold flex flex-wrap items-center gap-2 ${
              isPrinting ? 'text-indigo-700 dark:text-indigo-300' : 'text-orange-700 dark:text-orange-300'
            }`}
          >
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                isPrinting
                  ? 'bg-indigo-100 dark:bg-indigo-900/50'
                  : 'bg-orange-100 dark:bg-orange-900/50'
              }`}
            >
              {isPrinting ? <Printer className="w-3 h-3" /> : <Flame className="w-3 h-3" />}
              {isPrinting ? tr('Station 02 • Sublimation', 'اسٹیشن 02 • پرنٹنگ', 'Station 02 • Printing') : tr('Station 03 • Rotary Press', 'اسٹیشن 03 • ہیٹ ٹرانسفر', 'Station 03 • Heat Transfer')}
            </span>
            <span>{karachiTime || '...'}</span>
            <span>• {totalRemainingPieces} pcs {tr('remaining', 'باقی', 'baaki')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
            {isPrinting
              ? tr('Sublimation Printing Floor Board', 'سبلیمیشن پرنٹنگ فلور بورڈ', 'Sublimation Printing Board')
              : tr('Heat Transfer Press Floor Board', 'ہیٹ ٹرانسفر پریس فلور بورڈ', 'Heat Transfer Press Board')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isPrinting
              ? tr('Visual batch cards — tap to start print runs, log completed pieces, and hand over to Heat Transfer', 'بیچ شروع کریں، مکمل پیسز درج کریں، اور ہیٹ ٹرانسفر کو حوالہ کریں', 'Batch shuru karein, pieces update karein aur Heat Transfer ko handover karein')
              : tr('Visual rotary press board — track heat-transferred pieces, flag holds, and hand over to Stitching', 'ہیٹ ٹرانسفر مکمل کریں، مسائل رپورٹ کریں، اور سلائی کو حوالہ کریں', 'Heat transfer complete karein aur Stitching ko handover karein')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search Job #, Party...', 'جاب یا پارٹی تلاش کریں...', 'Job #, Party search karein...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-white dark:bg-slate-900 w-52 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyUrgent((u) => !u)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
              onlyUrgent ? 'bg-rose-600 text-white border-rose-600' : 'bg-white dark:bg-slate-900 border-border text-slate-700 dark:text-slate-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {tr('Urgent Only', 'صرف فوری', 'Sirf Urgent')}
          </button>
          <QuickPingButton defaultTargetRole="hamza" label={tr('Ping Coordinator', 'کوآرڈینیٹر کو اطلاع', 'Coordinator Ping')} compact={false} />
          <button
            type="button"
            onClick={loadBatches}
            className="px-3.5 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

      {/* 3-Column Visual Kanban Board */}
      {loading ? (
        <div className="rounded-3xl border border-border bg-white dark:bg-surface py-16 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" /> {tr('Loading live station board...', 'اسٹیشن بورڈ لوڈ ہو رہا ہے...', 'Station board load ho raha hai...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Column 1: Waiting to Start */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Clock className="w-4 h-4 text-slate-500" />
                <span>{tr('Waiting to Start', 'شروع ہونے کا انتظار', 'Shuru Hone ka Intezar')}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-mono font-bold">
                {waitingCards.length}
              </span>
            </div>
            {waitingCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                {tr('No batches waiting.', 'کوئی بیچ زیر التواء نہیں۔', 'Koi batch waiting mein nahi.')}
              </div>
            ) : (
              waitingCards.map(renderCard)
            )}
          </div>

          {/* Column 2: Running Now */}
          <div
            className={`rounded-3xl border p-4 space-y-3 ${
              isPrinting
                ? 'border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/30 dark:bg-indigo-950/10'
                : 'border-orange-200/80 dark:border-orange-900/50 bg-orange-50/30 dark:bg-orange-950/10'
            }`}
          >
            <div className="flex items-center justify-between px-1">
              <div
                className={`flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider ${
                  isPrinting ? 'text-indigo-700 dark:text-indigo-300' : 'text-orange-700 dark:text-orange-300'
                }`}
              >
                {isPrinting ? <Printer className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
                <span>{tr('Running Now', 'ابھی جاری ہے', 'Abhi Jaari Hai')}</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                  isPrinting ? 'bg-indigo-100 text-indigo-700' : 'bg-orange-100 text-orange-700'
                }`}
              >
                {runningCards.length}
              </span>
            </div>
            {runningCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                {tr('No active runs right now.', 'ابھی کوئی بیچ جاری نہیں۔', 'Abhi koi batch jaari nahi.')}
              </div>
            ) : (
              runningCards.map(renderCard)
            )}
          </div>

          {/* Column 3: Completed & Handed Over */}
          <div className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/10 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>{tr('Completed & Handed Over', 'مکمل اور حوالہ شدہ', 'Mukammal aur Handover')}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-mono font-bold">
                {doneCards.length}
              </span>
            </div>
            {doneCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                {tr('No completed batches yet.', 'ابھی کوئی بیچ مکمل نہیں ہوا۔', 'Abhi koi batch mukammal nahi.')}
              </div>
            ) : (
              doneCards.map(renderCard)
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
