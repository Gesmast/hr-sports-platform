'use client';

import React, { useState, useEffect } from 'react';
import { calculateFirstResponseSla, formatHMS, SlaCalculation } from '@/lib/sla-engine';
import { Clock, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

interface SlaTimerBadgeProps {
  createdAt: string;
  isFirstResponseMet: boolean;
  deadline?: string | null;
  compact?: boolean;
}

export function SlaTimerBadge({
  createdAt,
  isFirstResponseMet,
  deadline,
  compact = false,
}: SlaTimerBadgeProps) {
  const { t, isUrdu, isRoman } = useI18n();
  const [sla, setSla] = useState<SlaCalculation>(() =>
    calculateFirstResponseSla(createdAt, isFirstResponseMet, deadline)
  );
  const [liveHMS, setLiveHMS] = useState<string>(() => {
    const startMs = new Date(createdAt).getTime();
    const dlMs = deadline ? new Date(deadline).getTime() : startMs + 8 * 3600 * 1000;
    return formatHMS(dlMs - Date.now());
  });

  useEffect(() => {
    const update = () => {
      setSla(calculateFirstResponseSla(createdAt, isFirstResponseMet, deadline));
      const startMs = new Date(createdAt).getTime();
      const dlMs = deadline ? new Date(deadline).getTime() : startMs + 8 * 3600 * 1000;
      setLiveHMS(formatHMS(dlMs - Date.now()));
    };
    update();
    const timer = setInterval(update, 1000);

    return () => clearInterval(timer);
  }, [createdAt, isFirstResponseMet, deadline]);

  if (sla.status === 'MET') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[#ECFDF5] text-[#10B981] border border-[#A7F3D0] dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/40">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
        <span>{isUrdu ? '8 گھنٹے میں جواب مکمل' : isRoman ? '8h Reply Poora' : '8h Reply On Time'}</span>
      </span>
    );
  }

  if (sla.isOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FEE2E2] dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/40 animate-pulse">
        <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />
        <span>
          {isUrdu
            ? `${liveHMS} تاخیر`
            : isRoman
            ? `${liveHMS} late ho gaya`
            : `Overdue -${liveHMS}`}
        </span>
      </span>
    );
  }

  if (sla.isNearOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A] dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40">
        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] animate-bounce" />
        <span>
          {isUrdu
            ? `انتباہ: ${liveHMS} باقی`
            : isRoman
            ? `Warning: ${liveHMS} baaki`
            : `1hr Warning (${liveHMS} left)`}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-mono font-medium bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] dark:bg-surface-elevated dark:text-muted dark:border-border">
      <Clock className="w-3.5 h-3.5 text-[#64748B]" />
      <span>
        {isUrdu
          ? `${liveHMS} باقی`
          : isRoman
          ? `${liveHMS} baaki hai`
          : `${liveHMS} left`}
      </span>
    </span>
  );
}
