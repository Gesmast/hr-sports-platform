'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Factory,
  Flame,
  Loader2,
  PauseCircle,
  Play,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Target,
  Truck,
} from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { useI18n } from '@/lib/i18n/context';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

const MUBASHER_STAGES = [
  { key: 'cutting', label: 'Cutting', ur: 'کٹنگ', ro: 'Cutting', next: 'Printing / Stitching' },
  { key: 'stitching', label: 'Stitching', ur: 'سلائی', ro: 'Stitching', next: 'Quality (QC)' },
  { key: 'clipping', label: 'Clipping', ur: 'تراش و کٹائی', ro: 'Clipping', next: 'Press & Iron' },
  { key: 'press', label: 'Press / Iron', ur: 'پریس و استری', ro: 'Press', next: 'Finishing' },
  { key: 'finishing', label: 'Finishing', ur: 'فنشنگ', ro: 'Finishing', next: 'Packing' },
  { key: 'packing', label: 'Packing', ur: 'پیکنگ', ro: 'Packing', next: 'Dispatch' },
  { key: 'dispatch', label: 'Dispatch', ur: 'ڈسپیچ', ro: 'Dispatch', next: 'Shipped' },
] as const;

const DELAY_REASONS = [
  'Fabric Short',
  'Machine Breakdown',
  'Thread / Trim Short',
  'Power Outage',
  'Operator Absent',
  'Waiting on Previous Stage',
];

interface StageBatchCard {
  jobNo: number;
  lineItemId: string;
  party: string;
  client: string;
  product: string;
  fabric: string;
  priority: string;
  deliveryDate: string;
  totalQty: number;
  stageKey: string;
  stageLabel: string;
  nextStage: string;
  status: string;
  completedQty: number;
  targetQty: number | null;
  targetDate: string | null;
  targetTiming: string | null;
  delayReason: string | null;
  reworkQty: number;
  isCarryForward: boolean;
}

function getDueBadge(dateStr: string): { label: string; tone: string } {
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

export function ProductionInChargeDashboardView() {
  const { currentUser } = useRole();
  const { isUrdu, isRoman } = useI18n();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);

  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState<string>('cutting');
  const [search, setSearch] = useState('');
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, number>>({});
  const [clipperType, setClipperType] = useState<Record<string, 'Worker' | 'Contract Base'>>({});
  const [clipperName, setClipperName] = useState<Record<string, string>>({});
  const [holdKey, setHoldKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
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

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data/jobs');
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } catch (err) {
      console.error('Failed to load production floor jobs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const todayIso = new Date().toISOString().slice(0, 10);

  // Build stage cards across Mubasher's 7 owned stages
  const allStageCards = useMemo(() => {
    const out: StageBatchCard[] = [];
    jobs.forEach((j: any) => {
      const item = j.items?.[0];
      if (!item) return;
      const stages = item.stages || {};

      MUBASHER_STAGES.forEach((st) => {
        const stObj = stages[st.key] || {};
        const status = stObj.status || 'Pending';
        if (status === 'Not Required') return;

        const targetDate = stObj.targetDate || null;
        const isCarryForward =
          Boolean(targetDate && targetDate < todayIso && status !== 'Complete');

        out.push({
          jobNo: j.job_no ?? j.jobNo,
          lineItemId: item.id,
          party: j.party || 'Client',
          client: j.client || '',
          product: item.product || 'Custom Apparel',
          fabric: item.fabric || '',
          priority: j.priority || 'Normal',
          deliveryDate: j.delivery_date || 'TBD',
          totalQty: Number(item.qty) || Number(j.totalQty) || 0,
          stageKey: st.key,
          stageLabel: tr(st.label, st.ur, st.ro),
          nextStage: st.next,
          status,
          completedQty: Number(stObj.completedQty) || 0,
          targetQty: stObj.targetQty ? Number(stObj.targetQty) : null,
          targetDate,
          targetTiming: stObj.targetTiming || null,
          delayReason: stObj.delayReason || null,
          reworkQty: Number(stObj.reworkQty) || 0,
          isCarryForward,
        });
      });
    });
    return out;
  }, [jobs, todayIso, isUrdu, isRoman]);

  // Active emergencies across Mubasher's 7 stages
  const emergencyCards = useMemo(
    () =>
      allStageCards.filter(
        (c) => (c.priority === 'Emergency' || c.priority === 'Urgent') && c.status !== 'Complete'
      ),
    [allStageCards]
  );

  // QC Rework returned to Mubasher's departments (Cutting / Stitching)
  const reworkCards = useMemo(
    () => allStageCards.filter((c) => c.status === 'Rework' || c.reworkQty > 0),
    [allStageCards]
  );

  // Per-stage counts for the 7-stage station strip
  const stageBadgeCounts = useMemo(() => {
    const map: Record<string, { open: number; carry: number }> = {};
    MUBASHER_STAGES.forEach((s) => (map[s.key] = { open: 0, carry: 0 }));
    allStageCards.forEach((c) => {
      if (c.status !== 'Complete' && map[c.stageKey]) {
        map[c.stageKey].open += 1;
        if (c.isCarryForward) map[c.stageKey].carry += 1;
      }
    });
    return map;
  }, [allStageCards]);

  // Cards for currently selected stage (or Emergency view)
  const scopedCards = useMemo(() => {
    let base =
      selectedStage === 'emergency'
        ? emergencyCards
        : allStageCards.filter((c) => c.stageKey === selectedStage);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (c) =>
          String(c.jobNo).includes(q) ||
          c.party.toLowerCase().includes(q) ||
          c.product.toLowerCase().includes(q)
      );
    }
    return base;
  }, [allStageCards, emergencyCards, selectedStage, search]);

  const waitingCards = useMemo(
    () => scopedCards.filter((c) => c.status === 'Pending'),
    [scopedCards]
  );
  const runningCards = useMemo(
    () =>
      scopedCards.filter((c) =>
        ['In Process', 'In Progress', 'Hold', 'Rework'].includes(c.status)
      ),
    [scopedCards]
  );
  const completedCards = useMemo(
    () => scopedCards.filter((c) => c.status === 'Complete'),
    [scopedCards]
  );

  const stageTargetPieces = useMemo(
    () =>
      [...waitingCards, ...runningCards].reduce(
        (s, c) => s + (c.targetQty || 0),
        0
      ),
    [waitingCards, runningCards]
  );

  const carryForwardCount = useMemo(
    () => [...waitingCards, ...runningCards].filter((c) => c.isCarryForward).length,
    [waitingCards, runningCards]
  );

  const handleStageUpdate = async (
    card: StageBatchCard,
    targetStatus: string,
    completedQty?: number,
    delayReason?: string
  ) => {
    const keyId = `${card.lineItemId}:${card.stageKey}`;
    if (card.stageKey === 'clipping' && targetStatus !== 'Hold') {
      const cName = (clipperName[keyId] || '').trim();
      if (targetStatus === 'Complete' && !cName) {
        alert(tr('Please enter who clipped these pieces (Worker / Contract name).', 'تراش کرنے والے کا نام درج کریں۔', 'Clipping karne wale ka naam likhein.'));
        return;
      }
    }

    setBusyKey(keyId);
    try {
      const cType = clipperType[keyId] || 'Worker';
      const cName = (clipperName[keyId] || '').trim();
      const remarks =
        card.stageKey === 'clipping' && cName
          ? `Clipped by ${cType}: ${cName}`
          : undefined;

      const res = await fetch(`/api/data/jobs/${card.jobNo}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'patch_stage',
          lineItemId: card.lineItemId,
          stageKey: card.stageKey,
          targetStatus,
          completedQty: completedQty ?? card.completedQty,
          responsiblePerson: cName || currentUser.name,
          delayReason: delayReason ?? null,
          handoverTo: targetStatus === 'Complete' ? card.nextStage : undefined,
          remarks,
        }),
      });
      if (res.ok) {
        setToastMsg(
          `Job #${card.jobNo} (${card.stageLabel}) → ${
            targetStatus === 'Complete' ? `Completed & handed to ${card.nextStage}` : targetStatus
          }`
        );
        setHoldKey(null);
        setTimeout(() => setToastMsg(null), 4000);
        await loadJobs();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const renderCard = (card: StageBatchCard) => {
    const keyId = `${card.lineItemId}:${card.stageKey}`;
    const draftQty = qtyDrafts[keyId] ?? card.completedQty;
    const pct = card.totalQty > 0 ? Math.min(100, Math.round((draftQty / card.totalQty) * 100)) : 0;
    const due = getDueBadge(card.deliveryDate);
    const isBusy = busyKey === keyId;
    const isUrgent = card.priority === 'Urgent' || card.priority === 'Emergency';
    const isHold = card.status === 'Hold';
    const isDone = card.status === 'Complete';

    return (
      <div
        key={keyId}
        className={`rounded-2xl border bg-white dark:bg-surface p-4 space-y-3 shadow-2xs transition hover:shadow-sm ${
          card.priority === 'Emergency'
            ? 'border-rose-300 dark:border-rose-800'
            : card.isCarryForward
            ? 'border-amber-300 dark:border-amber-800'
            : 'border-slate-200/80 dark:border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-xs font-black">
              #{card.jobNo}
            </span>
            {selectedStage === 'emergency' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                {card.stageLabel}
              </span>
            )}
            {isUrgent && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 inline-flex items-center gap-1">
                <Flame className="w-3 h-3" /> {card.priority}
              </span>
            )}
            {card.isCarryForward && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                {tr('Carry Forward', 'پچھلا بقایا', 'Carry Forward')}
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

        <div>
          <div className="font-extrabold text-sm text-slate-900 dark:text-white">{card.party}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {card.product}
            {card.fabric ? ` • ${card.fabric}` : ''}
          </div>
        </div>

        {/* Coordinator Assigned Target */}
        {card.targetQty ? (
          <div className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800 text-[11px] font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr('Coordinator Target', 'ہدف', 'Target')}: {card.targetQty} pcs
              {card.targetTiming ? ` • ${card.targetTiming.split(' ')[0]}` : ''}
              {card.targetDate ? ` (${card.targetDate})` : ''}
            </span>
          </div>
        ) : null}

        {isHold && card.delayReason && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{card.delayReason}</span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {draftQty} / {card.totalQty} pcs
            </span>
            <span className="text-slate-400">{pct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                isDone ? 'bg-emerald-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Clipping Worker / Contract Selector (Section 1.9) */}
        {card.stageKey === 'clipping' && !isDone && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-border space-y-1.5 text-xs">
            <div className="text-[10px] font-mono font-bold uppercase text-muted flex items-center gap-1">
              <Scissors className="w-3 h-3" />
              {tr('Who clipped these pieces?', 'تراش کس نے کی؟', 'Clipping kis ne ki?')}
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={clipperType[keyId] || 'Worker'}
                onChange={(e) => setClipperType((p) => ({ ...p, [keyId]: e.target.value as any }))}
                className="px-2 py-1 rounded-lg border border-border bg-white dark:bg-slate-800 text-[11px]"
              >
                <option value="Worker">{tr('Worker', 'کاریگر', 'Worker')}</option>
                <option value="Contract Base">{tr('Contract Base', 'ٹھیکہ', 'Contract Base')}</option>
              </select>
              <input
                value={clipperName[keyId] || ''}
                onChange={(e) => setClipperName((p) => ({ ...p, [keyId]: e.target.value }))}
                placeholder={tr('Name...', 'نام...', 'Naam...')}
                className="flex-1 px-2 py-1 rounded-lg border border-border bg-white dark:bg-slate-800 text-[11px]"
              />
            </div>
          </div>
        )}

        {/* Action Controls */}
        {!isDone ? (
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            {card.status === 'Pending' ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStageUpdate(card, 'In Process', draftQty)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>{tr('Start Stage Run', 'کام شروع کریں', 'Kaam Shuru Karein')}</span>
              </button>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setQtyDrafts((p) => ({ ...p, [keyId]: Math.min(card.totalQty, draftQty + 10) }))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-mono font-bold cursor-pointer"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setQtyDrafts((p) => ({ ...p, [keyId]: Math.min(card.totalQty, draftQty + 25) }))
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
                        [keyId]: Math.min(card.totalQty, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-mono text-xs text-center"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStageUpdate(card, 'In Process', draftQty)}
                    className="flex-1 py-1.5 rounded-lg border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
                  >
                    {tr('Save', 'محفوظ', 'Save')}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStageUpdate(card, 'Complete', card.totalQty)}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{tr(`Done → ${card.nextStage}`, `مکمل ← ${card.nextStage}`, `Done → ${card.nextStage}`)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHoldKey(holdKey === keyId ? null : keyId)}
                    className="px-3 py-2 rounded-xl border border-amber-300 text-amber-700 hover:bg-amber-50 text-xs font-bold cursor-pointer"
                  >
                    {tr('Hold', 'ہولڈ', 'Hold')}
                  </button>
                </div>

                {holdKey === keyId && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 space-y-1.5">
                    <div className="text-[10px] font-mono font-bold uppercase text-amber-800 dark:text-amber-300">
                      {tr('Select Delay / Hold Reason', 'تاخیر کی وجہ منتخب کریں', 'Hold ki Wajah Chunein')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DELAY_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleStageUpdate(card, 'Hold', draftQty, r)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-emerald-600 font-bold inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tr(`Handed to ${card.nextStage}`, `${card.nextStage} کو حوالہ کر دیا`, `${card.nextStage} handover ho gaya`)}
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-slate-400">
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
      {/* Top Personalized Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-surface border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <Factory className="w-3.5 h-3.5 text-emerald-600" />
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
            {tr(
              'Production Floor Command • Daily Targets, Stage Handovers & Line Execution',
              'پروڈکشن فلور کمانڈ • روزانہ اہداف، اسٹیج حوالگی اور لائن مانیٹرنگ',
              'Production Floor Command • Rozana Targets, Handovers aur Line Execution'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search Job #, Party...', 'جاب یا پارٹی تلاش کریں...', 'Job #, Party search karein...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 w-52 focus:outline-none"
            />
          </div>
          <Link
            href="/store"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Boxes className="w-3.5 h-3.5 text-amber-600" />
            {tr('Store / Material', 'اسٹور / میٹریل', 'Store / Material')}
          </Link>
          <QuickPingButton
            defaultTargetRole="hamza"
            label={tr('Ping Coordinator / Owner', 'کوآرڈینیٹر / مالک کو اطلاع', 'Coordinator / Owner Ping')}
            compact={false}
          />
          <button
            type="button"
            onClick={loadJobs}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

      {/* Rework Returned from QC Banner */}
      {reworkCards.length > 0 && (
        <div className="rounded-2xl border border-purple-200 dark:border-purple-900 bg-purple-50/50 dark:bg-purple-950/20 p-4 space-y-2">
          <div className="text-xs font-mono font-bold uppercase text-purple-800 dark:text-purple-300 flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4" />
            <span>{tr(`Rework Returned from QC (${reworkCards.length})`, `کوالٹی سے واپس آنے والا ری ورک (${reworkCards.length})`, `QC se Rework (${reworkCards.length})`)}</span>
          </div>
          <div className="space-y-1.5">
            {reworkCards.map((rc) => (
              <div
                key={`rw-${rc.lineItemId}-${rc.stageKey}`}
                className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-surface px-3.5 py-2.5 rounded-xl border border-purple-200/70 text-xs"
              >
                <div>
                  <span className="font-mono font-extrabold text-ink">#{rc.jobNo}</span> •{' '}
                  <span className="font-bold text-ink">{rc.party}</span> ({rc.stageLabel}) —{' '}
                  <span className="text-purple-700 font-semibold">{rc.reworkQty || rc.totalQty} pcs</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleStageUpdate(rc, 'Complete', rc.totalQty)}
                  className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer"
                >
                  {tr('Rework Completed → Return to QC', 'ری ورک مکمل ← کوالٹی کو بھیجیں', 'Rework Done → QC Bhejein')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive 7-Stage Station Selector Strip + Urgent/Emergency Tab */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface p-3 shadow-2xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          <button
            type="button"
            onClick={() => setSelectedStage('emergency')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              selectedStage === 'emergency'
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 shadow-2xs'
                : 'border-rose-200/70 dark:border-rose-900/40 bg-rose-50/20 hover:border-rose-400'
            }`}
          >
            <div className="text-[10px] font-mono font-bold uppercase text-rose-600 flex items-center gap-1">
              <Flame className="w-3 h-3" /> {tr('Urgent', 'فوری', 'Urgent')}
            </div>
            <div className="text-lg font-extrabold text-rose-700 dark:text-rose-300 mt-1">
              {emergencyCards.length}
            </div>
          </button>

          {MUBASHER_STAGES.map((st) => {
            const counts = stageBadgeCounts[st.key] || { open: 0, carry: 0 };
            const active = selectedStage === st.key;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => setSelectedStage(st.key)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 shadow-2xs'
                    : counts.open > 0
                    ? 'border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/15 hover:border-emerald-400'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                  <span>{tr(st.label, st.ur, st.ro)}</span>
                  {counts.carry > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" title="Carry Forward" />
                  )}
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                  {counts.open}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Stage KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Assigned Target', 'مقررہ ہدف', 'Assigned Target')}</span>
            <Target className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {stageTargetPieces} pcs
          </div>
          <div className="text-[11px] text-slate-500">{tr('Set by Operations Coordinator', 'کوآرڈینیٹر کا مقرر کردہ', 'Coordinator ka target')}</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Running / Open', 'جاری بیچز', 'Running / Open')}</span>
            <Factory className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {waitingCards.length + runningCards.length}
          </div>
          <div className="text-[11px] text-slate-500">
            {runningCards.length} {tr('in progress', 'جاری', 'jaari')} • {waitingCards.length} {tr('waiting', 'منتظر', 'waiting')}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Carry Forward', 'پچھلا بقایا', 'Carry Forward')}</span>
            <AlertTriangle className={`w-4 h-4 ${carryForwardCount > 0 ? 'text-amber-500' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1.5">{carryForwardCount}</div>
          <div className="text-[11px] text-slate-500">{tr('Past target date', 'ہدف کی تاریخ گزر چکی', 'Target date guzar chuki')}</div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-surface shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{tr('Completed', 'مکمل شدہ', 'Mukammal')}</span>
            <Truck className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1.5">{completedCards.length}</div>
          <div className="text-[11px] text-slate-500">{tr('Handed to next station', 'اگلے اسٹیشن کو حوالہ', 'Agle station ko handover')}</div>
        </div>
      </div>

      {/* 3-Lane Visual Kanban Board */}
      {loading ? (
        <div className="rounded-3xl border border-border bg-white dark:bg-surface py-16 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" /> {tr('Loading floor workload...', 'فلور لوڈ ہو رہا ہے...', 'Floor load ho raha hai...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Lane 1: Waiting */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/30 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-500" /> {tr('Waiting to Start', 'شروع ہونے کا انتظار', 'Shuru Hone ka Intezar')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-xs font-mono font-bold">
                {waitingCards.length}
              </span>
            </div>
            {waitingCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                {tr('No waiting batches here.', 'کوئی بیچ منتظر نہیں۔', 'Koi batch waiting mein nahi.')}
              </div>
            ) : (
              waitingCards.map(renderCard)
            )}
          </div>

          {/* Lane 2: Running / On Hold */}
          <div className="rounded-3xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/25 dark:bg-emerald-950/10 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                <Factory className="w-4 h-4" /> {tr('Running / On Hold', 'جاری / ہولڈ', 'Jaari / Hold')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-mono font-bold">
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

          {/* Lane 3: Completed */}
          <div className="rounded-3xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/25 dark:bg-blue-950/10 p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {tr('Completed & Handed Over', 'مکمل اور حوالہ شدہ', 'Mukammal aur Handover')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-mono font-bold">
                {completedCards.length}
              </span>
            </div>
            {completedCards.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                {tr('No completed batches yet.', 'ابھی کوئی بیچ مکمل نہیں ہوا۔', 'Abhi koi batch mukammal nahi.')}
              </div>
            ) : (
              completedCards.map(renderCard)
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
