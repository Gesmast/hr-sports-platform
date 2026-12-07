'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, CheckCircle2, Flame, Loader2, Send, X } from 'lucide-react';
import { useRole } from '@/lib/auth/role-context';
import { useI18n } from '@/lib/i18n/context';

interface QuickPingButtonProps {
  defaultTargetRole?: string;
  label?: string;
  compact?: boolean;
}

const QUICK_RECIPIENTS = [
  { key: 'owner', label: 'Owner (Sir Hafeez)', target_role: 'owner', target_user_id: null },
  { key: 'hamza', label: 'Coordinator (Hamza)', target_role: 'hamza', target_user_id: null },
  { key: 'mubasher', label: 'Production (Mubasher)', target_role: 'mubasher', target_user_id: null },
  { key: 'umair', label: 'Accounts (Umair)', target_role: 'umair', target_user_id: null },
  { key: 'ashfaq', label: 'Quality (Ashfaq)', target_role: 'ashfaq', target_user_id: null },
  { key: 'aamir', label: 'Store (Aamir)', target_role: 'aamir', target_user_id: null },
  { key: 'all', label: 'All Team Broadcast', target_role: null as string | null, target_user_id: null },
];

const QUICK_PRESETS = [
  'Needs immediate Owner review / decision',
  'Job delayed / stuck on shop floor',
  'Customer waiting for reply or artwork approval',
  'Material / fabric stock shortage',
];

export function QuickPingButton({
  defaultTargetRole = 'owner',
  label,
  compact = true,
}: QuickPingButtonProps) {
  const { currentUser, currentRole, staffList } = useRole();
  const { isUrdu, isRoman } = useI18n();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [recipientKey, setRecipientKey] = useState(defaultTargetRole);

  useEffect(() => {
    setMounted(true);
  }, []);
  const [jobNoInput, setJobNoInput] = useState('');
  const [refInput, setRefInput] = useState('');
  const [message, setMessage] = useState('');
  const [isUrgent, setIsUrgent] = useState(true);
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const designerOptions = useMemo(
    () =>
      staffList
        .filter((s) => s.role === 'usman' && s.id !== currentUser.id)
        .map((d) => ({
          key: `user:${d.id}`,
          label: `Designer (${d.name})`,
          target_role: 'usman',
          target_user_id: d.id,
        })),
    [staffList, currentUser.id]
  );

  const allRecipients = useMemo(() => {
    const filteredRoles = QUICK_RECIPIENTS.filter((r) => r.target_role !== currentRole || r.key === 'all');
    return [...filteredRoles, ...designerOptions];
  }, [currentRole, designerOptions]);

  if ((currentRole as string) === 'viewer') {
    return null;
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    const chosen = allRecipients.find((r) => r.key === recipientKey) || allRecipients[0];
    const parsedJobNo = jobNoInput.trim() ? Number(jobNoInput.trim().replace('#', '')) : null;
    const cleanRef = refInput.trim() || null;

    const senderTag = `${currentUser.name} (${currentUser.title || currentRole})`;
    const contextSuffix = parsedJobNo
      ? ` • Job #${parsedJobNo}`
      : cleanRef
      ? ` • Ref ${cleanRef}`
      : '';

    setSending(true);
    try {
      const res = await fetch('/api/data/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_role: chosen?.target_role ?? 'owner',
          target_user_id: chosen?.target_user_id ?? null,
          event_type: isUrgent ? 'urgent_staff_ping' : 'staff_ping',
          title: `${isUrgent ? 'Urgent Ping' : 'Ping'} from ${senderTag}${contextSuffix}`,
          message: message.trim(),
          customer_name: senderTag,
          job_no: Number.isFinite(parsedJobNo) && parsedJobNo ? parsedJobNo : null,
          request_no: cleanRef,
          is_urgent: isUrgent,
        }),
      });

      if (res.ok) {
        setSentNotice(`Sent to ${chosen?.label || 'recipient'}`);
        setMessage('');
        setJobNoInput('');
        setRefInput('');
        setTimeout(() => {
          setSentNotice(null);
          setOpen(false);
        }, 1200);
      }
    } catch (err) {
      console.error('Failed to send ping:', err);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRecipientKey(defaultTargetRole);
          setOpen(true);
        }}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl border border-border bg-surface hover:bg-surface-hover text-ink text-xs font-semibold transition cursor-pointer shadow-2xs'
            : 'px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition cursor-pointer'
        }
        title="Ping Owner or Team Member"
      >
        <BellRing className="w-3.5 h-3.5 shrink-0 text-amber-500" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {label || tr('Ping', 'اطلاع', 'Ping')}
        </span>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-white dark:bg-surface p-5 sm:p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-amber-600 font-bold">
                    {tr('Universal Factory Ping', 'فیکٹری فوری پیغام', 'Factory Quick Ping')}
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {tr('Send Quick Alert to Owner or Team', 'مالک یا ٹیم کو فوری اطلاع بھیجیں', 'Owner ya Team ko Fori Alert Bhejein')}
                  </h3>
                </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSend} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-muted mb-1.5">
                  Send To
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allRecipients.map((rec) => (
                    <button
                      key={rec.key}
                      type="button"
                      onClick={() => setRecipientKey(rec.key)}
                      className={`px-3 py-1.5 rounded-xl border font-semibold transition cursor-pointer ${
                        recipientKey === rec.key
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                          : 'bg-slate-50 dark:bg-slate-900 border-border text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {rec.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase text-muted mb-1">
                    Job # (Optional)
                  </label>
                  <input
                    value={jobNoInput}
                    onChange={(e) => setJobNoInput(e.target.value)}
                    placeholder="e.g. 10201"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-bold uppercase text-muted mb-1">
                    Inquiry Ref (Optional)
                  </label>
                  <input
                    value={refInput}
                    onChange={(e) => setRefInput(e.target.value)}
                    placeholder="e.g. PAK-00001"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-muted mb-1.5">
                  Quick Note Templates
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMessage((prev) => (prev ? `${prev} — ${preset}` : preset))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold uppercase text-muted mb-1">
                  Message
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write what happened, which job/order needs attention, or what decision is needed..."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-slate-50 dark:bg-slate-900 text-ink text-xs resize-none focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setIsUrgent((u) => !u)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                    isUrgent
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900 text-muted border-border'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    {isUrgent
                      ? tr('Urgent Alert', 'فوری الرٹ', 'Fori Alert')
                      : tr('Normal Update', 'عام اطلاع', 'Aam Update')}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  {sentNotice && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      {sentNotice}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={sending || !message.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{tr('Send Ping', 'اطلاع بھیجیں', 'Ping Bhejein')}</span>
                  </button>
                </div>
              </div>
            </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
