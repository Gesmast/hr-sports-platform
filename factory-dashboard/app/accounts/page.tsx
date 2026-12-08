'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  ExternalLink,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useRole } from '@/lib/auth/role-context';
import { QuickPingButton } from '@/components/shared/QuickPingButton';

interface PaymentInstallment {
  id: string;
  jobNo?: number | null;
  offlineId?: string | null;
  source: 'job' | 'offline';
  party: string;
  amount: number;
  currency: string;
  paymentType: 'advance' | 'partial' | 'final';
  method: string;
  referenceNo?: string | null;
  paidDate: string;
  proofUrl?: string | null;
  proofName?: string | null;
  notes?: string | null;
  recordedBy: string;
  recordedAt: string;
}

interface JobPaymentLedger {
  jobNo: number;
  currency: string;
  invoiceTotal: number;
  payments: PaymentInstallment[];
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  updatedAt: string;
}

interface OfflinePaymentLedger {
  id: string;
  refCode: string;
  party: string;
  phone?: string | null;
  description: string;
  invoiceNo?: string | null;
  linkedJobNo?: number | null;
  currency: string;
  invoiceTotal: number;
  payments: PaymentInstallment[];
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface AccountJobRow {
  id: string;
  jobNo: number;
  party: string;
  client: string;
  product: string;
  qty: number;
  priority: string;
  deliveryDate: string;
  currentStage: string;
  isActive: boolean;
  isWebsiteOrder: boolean;
  quotationNo: string;
  quotationStatus: string;
  invoiceNo: string;
  billingStatus: string;
}

const CURRENCIES = ['PKR', 'USD', 'GBP', 'EUR', 'AED'];
const PAYMENT_METHODS = [
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Easypaisa / JazzCash',
  'Wire / SWIFT',
  'PayPal / Wise',
];

function formatMoney(amount: number, currency = 'PKR') {
  return `${currency} ${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function summarizeByCurrency(items: { currency: string; amount: number }[]): string {
  const map: Record<string, number> = {};
  for (const it of items) {
    if (!it.amount) continue;
    map[it.currency] = (map[it.currency] || 0) + it.amount;
  }
  const entries = Object.entries(map);
  if (entries.length === 0) return 'PKR 0';
  return entries.map(([cur, amt]) => formatMoney(amt, cur)).join(' • ');
}

export default function AccountsDashboardPage() {
  const { isUrdu, isRoman } = useI18n();
  const { currentUser } = useRole();
  const tr = (en: string, ur: string, ro: string) => (isUrdu ? ur : isRoman ? ro : en);

  const [activeTab, setActiveTab] = useState<'pending' | 'quotations' | 'settled' | 'history'>('pending');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'website' | 'offline'>('all');
  const [jobs, setJobs] = useState<AccountJobRow[]>([]);
  const [ledgers, setLedgers] = useState<Record<number, JobPaymentLedger>>({});
  const [offlineLedgers, setOfflineLedgers] = useState<OfflinePaymentLedger[]>([]);
  const [allPayments, setAllPayments] = useState<PaymentInstallment[]>([]);
  const [approvedInquiries, setApprovedInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [karachiTime, setKarachiTime] = useState('');

  // Inline quotation/invoice edits per job
  const [edits, setEdits] = useState<
    Record<
      number,
      {
        quotationNo: string;
        quotationStatus: string;
        invoiceNo: string;
        invoiceTotal: string;
        currency: string;
      }
    >
  >({});
  const [savingJobNo, setSavingJobNo] = useState<number | null>(null);

  // Expanded payment rows
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  // Record Payment Modal state (works for both Job & Standalone Offline)
  const [payModal, setPayModal] = useState<{
    mode: 'job' | 'offline';
    jobNo?: number;
    offlineId?: string;
    refLabel: string;
    party: string;
    currency: string;
    invoiceTotal: number;
    totalPaid: number;
    remaining: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payInvoiceTotal, setPayInvoiceTotal] = useState('');
  const [payCurrency, setPayCurrency] = useState('PKR');
  const [payType, setPayType] = useState<'advance' | 'partial' | 'final'>('partial');
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofName, setProofName] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  // New Standalone Offline Account Modal
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [offParty, setOffParty] = useState('');
  const [offPhone, setOffPhone] = useState('');
  const [offDesc, setOffDesc] = useState('');
  const [offInvoiceNo, setOffInvoiceNo] = useState('');
  const [offLinkedJob, setOffLinkedJob] = useState('');
  const [offCurrency, setOffCurrency] = useState('PKR');
  const [offTotal, setOffTotal] = useState('');
  const [offInitialAmt, setOffInitialAmt] = useState('');
  const [offMethod, setOffMethod] = useState('Cash');
  const [offRef, setOffRef] = useState('');
  const [offNotes, setOffNotes] = useState('');
  const [offProofUrl, setOffProofUrl] = useState<string | null>(null);
  const [offProofName, setOffProofName] = useState<string | null>(null);
  const [uploadingOffProof, setUploadingOffProof] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);

  // Proof Image Lightbox
  const [lightboxProof, setLightboxProof] = useState<{ url: string; name?: string | null; title?: string } | null>(
    null
  );

  // History filters & pagination
  const [histFrom, setHistFrom] = useState('');
  const [histTo, setHistTo] = useState('');
  const [histPage, setHistPage] = useState(1);
  const HIST_PAGE_SIZE = 25;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [jobRes, inqRes, payRes] = await Promise.all([
        fetch('/api/data/jobs'),
        fetch('/api/data/inquiries'),
        fetch('/api/data/accounts/payments'),
      ]);
      const jobJson = await jobRes.json();
      const inqJson = await inqRes.json();
      const payJson = await payRes.json();

      const mappedJobs: AccountJobRow[] = (jobJson.jobs || []).map((j: any) => ({
        id: j.id,
        jobNo: j.job_no ?? j.jobNo,
        party: j.party || 'Direct Client',
        client: j.client || '',
        product: j.items?.[0]?.product || 'Custom Apparel',
        qty: j.totalQty || j.items?.[0]?.qty || 0,
        priority: j.priority || 'Normal',
        deliveryDate: j.delivery_date || 'TBD',
        currentStage: j.currentStage || 'cutting',
        isActive: j.isActive ?? j.currentStage !== 'Dispatched',
        isWebsiteOrder: Boolean(j.order_id || j.inquiry_id),
        quotationNo: j.quotation_no || '',
        quotationStatus: j.quotation_status || 'Quotation Pending',
        invoiceNo: j.invoice_no || '',
        billingStatus: j.billing_status || 'Bill Pending',
      }));
      setJobs(mappedJobs);
      setLedgers(payJson.ledgers || {});
      setOfflineLedgers(payJson.offlineLedgers || []);
      setAllPayments(payJson.allPayments || []);

      const readyInqs = (inqJson.inquiries || []).filter((iq: any) =>
        ['design_approved', 'pending_quotation', 'quoted'].includes(iq.status || '')
      );
      setApprovedInquiries(readyInqs);
    } catch (err) {
      console.error('Failed to load accounts data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Unified Account Records (combining Jobs + Standalone Offline Ledgers)
  const unifiedAccounts = useMemo(() => {
    const jobEntries = jobs.map((j) => {
      const l = ledgers[j.jobNo];
      const invoiceTotal = l?.invoiceTotal || 0;
      const totalPaid = l?.totalPaid || 0;
      const remainingBalance = l ? l.remainingBalance : 0;
      const paymentStatus: 'unpaid' | 'partial' | 'paid' = l
        ? l.paymentStatus
        : j.billingStatus === 'Billed'
        ? 'paid'
        : 'unpaid';

      return {
        key: `job-${j.jobNo}`,
        mode: 'job' as const,
        jobNo: j.jobNo,
        offlineId: undefined,
        refLabel: `Job #${j.jobNo}`,
        party: j.party,
        subtitle: `${j.product} • ${j.qty} pcs`,
        sourceLabel: j.isWebsiteOrder ? 'Website Order' : 'Offline Factory Job',
        isWebsite: j.isWebsiteOrder,
        invoiceNo: j.invoiceNo,
        quotationNo: j.quotationNo,
        quotationStatus: j.quotationStatus,
        currency: l?.currency || 'PKR',
        invoiceTotal,
        totalPaid,
        remainingBalance,
        paymentStatus,
        payments: l?.payments || [],
        deliveryDate: j.deliveryDate,
        job: j,
      };
    });

    const offlineEntries = offlineLedgers.map((o) => ({
      key: `off-${o.id}`,
      mode: 'offline' as const,
      jobNo: o.linkedJobNo || undefined,
      offlineId: o.id,
      refLabel: o.refCode,
      party: o.party,
      subtitle: `${o.description}${o.phone ? ` • ${o.phone}` : ''}`,
      sourceLabel: 'Offline Direct / Walk-in',
      isWebsite: false,
      invoiceNo: o.invoiceNo || '',
      quotationNo: '',
      quotationStatus: 'Not Required',
      currency: o.currency,
      invoiceTotal: o.invoiceTotal,
      totalPaid: o.totalPaid,
      remainingBalance: o.remainingBalance,
      paymentStatus: o.paymentStatus,
      payments: o.payments || [],
      deliveryDate: o.createdAt.slice(0, 10),
      job: undefined,
    }));

    return [...offlineEntries, ...jobEntries];
  }, [jobs, ledgers, offlineLedgers]);

  // Financial KPIs
  const pendingAccounts = useMemo(
    () => unifiedAccounts.filter((a) => a.paymentStatus !== 'paid'),
    [unifiedAccounts]
  );
  const partialAccounts = useMemo(
    () => unifiedAccounts.filter((a) => a.paymentStatus === 'partial'),
    [unifiedAccounts]
  );
  const settledAccounts = useMemo(
    () => unifiedAccounts.filter((a) => a.paymentStatus === 'paid'),
    [unifiedAccounts]
  );

  const totalCollectedSummary = useMemo(
    () => summarizeByCurrency(allPayments.map((p) => ({ currency: p.currency, amount: p.amount }))),
    [allPayments]
  );
  const totalRemainingSummary = useMemo(
    () =>
      summarizeByCurrency(
        pendingAccounts.map((a) => ({ currency: a.currency, amount: a.remainingBalance }))
      ),
    [pendingAccounts]
  );

  const visibleAccounts = useMemo(() => {
    let base =
      activeTab === 'pending'
        ? pendingAccounts
        : activeTab === 'settled'
        ? settledAccounts
        : unifiedAccounts.filter((a) => a.mode === 'job');

    if (sourceFilter === 'website') base = base.filter((a) => a.isWebsite);
    if (sourceFilter === 'offline') base = base.filter((a) => !a.isWebsite);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      base = base.filter(
        (a) =>
          a.refLabel.toLowerCase().includes(q) ||
          a.party.toLowerCase().includes(q) ||
          a.subtitle.toLowerCase().includes(q) ||
          a.invoiceNo.toLowerCase().includes(q) ||
          a.quotationNo.toLowerCase().includes(q)
      );
    }
    return base;
  }, [activeTab, pendingAccounts, settledAccounts, unifiedAccounts, sourceFilter, search]);

  // History filtering + pagination
  const filteredHistory = useMemo(() => {
    let list = allPayments;
    if (sourceFilter === 'offline') list = list.filter((p) => p.source === 'offline' || !jobs.find((j) => j.jobNo === p.jobNo)?.isWebsiteOrder);
    if (sourceFilter === 'website') list = list.filter((p) => p.source === 'job' && jobs.find((j) => j.jobNo === p.jobNo)?.isWebsiteOrder);

    if (histFrom) list = list.filter((p) => (p.paidDate || p.recordedAt.slice(0, 10)) >= histFrom);
    if (histTo) list = list.filter((p) => (p.paidDate || p.recordedAt.slice(0, 10)) <= histTo);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.party.toLowerCase().includes(q) ||
          String(p.jobNo || '').includes(q) ||
          (p.referenceNo || '').toLowerCase().includes(q) ||
          (p.method || '').toLowerCase().includes(q) ||
          (p.notes || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [allPayments, sourceFilter, histFrom, histTo, search, jobs]);

  const totalHistPages = Math.max(1, Math.ceil(filteredHistory.length / HIST_PAGE_SIZE));
  const pagedHistory = filteredHistory.slice((histPage - 1) * HIST_PAGE_SIZE, histPage * HIST_PAGE_SIZE);

  const getEdit = (j: AccountJobRow) => {
    const l = ledgers[j.jobNo];
    return (
      edits[j.jobNo] || {
        quotationNo: j.quotationNo,
        quotationStatus: j.quotationStatus,
        invoiceNo: j.invoiceNo,
        invoiceTotal: l?.invoiceTotal ? String(l.invoiceTotal) : '',
        currency: l?.currency || 'PKR',
      }
    );
  };

  const setField = (
    j: AccountJobRow,
    patch: Partial<{
      quotationNo: string;
      quotationStatus: string;
      invoiceNo: string;
      invoiceTotal: string;
      currency: string;
    }>
  ) => {
    setEdits((prev) => ({
      ...prev,
      [j.jobNo]: { ...getEdit(j), ...patch },
    }));
  };

  const handleSaveJobInvoice = async (j: AccountJobRow) => {
    const e = getEdit(j);
    setSavingJobNo(j.jobNo);
    try {
      const res = await fetch('/api/data/accounts/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_invoice',
          jobNo: j.jobNo,
          quotationNo: e.quotationNo,
          quotationStatus: e.quotationStatus,
          invoiceNo: e.invoiceNo,
          invoiceTotal: Number(e.invoiceTotal) || 0,
          currency: e.currency,
        }),
      });
      if (res.ok) {
        showToast(`Saved invoice & quotation for Job #${j.jobNo}.`);
        await loadData();
      }
    } finally {
      setSavingJobNo(null);
    }
  };

  const openPayModal = (acc: (typeof unifiedAccounts)[number]) => {
    setPayModal({
      mode: acc.mode,
      jobNo: acc.jobNo,
      offlineId: acc.offlineId,
      refLabel: acc.refLabel,
      party: acc.party,
      currency: acc.currency,
      invoiceTotal: acc.invoiceTotal,
      totalPaid: acc.totalPaid,
      remaining: acc.remainingBalance,
    });
    setPayInvoiceTotal(acc.invoiceTotal > 0 ? String(acc.invoiceTotal) : '');
    setPayCurrency(acc.currency || 'PKR');
    setPayAmount(acc.remainingBalance > 0 ? String(acc.remainingBalance) : '');
    setPayType(acc.totalPaid === 0 ? 'advance' : 'partial');
    setPayMethod('Bank Transfer');
    setPayRef('');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNotes('');
    setProofUrl(null);
    setProofName(null);
  };

  const uploadProofFile = async (
    file: File,
    jobTag: string,
    onDone: (url: string, name: string) => void,
    setBusy: (b: boolean) => void
  ) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('jobNo', jobTag);
      const res = await fetch('/api/data/accounts/upload-proof', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (res.ok && json.url) {
        onDone(json.url, json.fileName || file.name);
      } else {
        alert(json.error || 'Could not upload receipt proof.');
      }
    } catch {
      alert('Network error uploading receipt.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;

    setSubmittingPay(true);
    try {
      const payload =
        payModal.mode === 'offline'
          ? {
              action: 'add_offline_payment',
              offlineId: payModal.offlineId,
              amount: amt,
              invoiceTotal: payInvoiceTotal !== '' ? Number(payInvoiceTotal) : payModal.invoiceTotal,
              currency: payCurrency,
              paymentType: payType,
              method: payMethod,
              referenceNo: payRef,
              paidDate: payDate,
              proofUrl,
              proofName,
              notes: payNotes,
              recordedBy: currentUser.name,
            }
          : {
              action: 'add_payment',
              jobNo: payModal.jobNo,
              party: payModal.party,
              amount: amt,
              invoiceTotal: payInvoiceTotal !== '' ? Number(payInvoiceTotal) : payModal.invoiceTotal,
              currency: payCurrency,
              paymentType: payType,
              method: payMethod,
              referenceNo: payRef,
              paidDate: payDate,
              proofUrl,
              proofName,
              notes: payNotes,
              recordedBy: currentUser.name,
            };

      const res = await fetch('/api/data/accounts/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok) {
        const l = json.ledger || json.offlineLedger;
        const msg =
          l?.paymentStatus === 'paid'
            ? `Recorded ${formatMoney(amt, payCurrency)} for ${payModal.refLabel} — Fully Settled!`
            : `Recorded partial payment of ${formatMoney(amt, payCurrency)} for ${payModal.refLabel} — Remaining ${formatMoney(l?.remainingBalance || 0, payCurrency)} stays Pending.`;
        showToast(msg);
        setPayModal(null);
        await loadData();
      } else {
        alert(json.error || 'Failed to record payment.');
      }
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleCreateOfflineAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offParty.trim()) return;
    setSavingOffline(true);
    try {
      const res = await fetch('/api/data/accounts/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_offline',
          party: offParty.trim(),
          phone: offPhone.trim() || null,
          description: offDesc.trim() || 'Offline / Walk-in Order',
          invoiceNo: offInvoiceNo.trim() || null,
          linkedJobNo: offLinkedJob ? Number(offLinkedJob) : null,
          currency: offCurrency,
          invoiceTotal: Number(offTotal) || 0,
          initialAmount: Number(offInitialAmt) || 0,
          method: offMethod,
          referenceNo: offRef.trim() || null,
          notes: offNotes.trim() || null,
          proofUrl: offProofUrl,
          proofName: offProofName,
          recordedBy: currentUser.name,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(`Created offline account ${json.offlineLedger?.refCode} for ${offParty.trim()}.`);
        setShowOfflineModal(false);
        setOffParty('');
        setOffPhone('');
        setOffDesc('');
        setOffInvoiceNo('');
        setOffLinkedJob('');
        setOffTotal('');
        setOffInitialAmt('');
        setOffRef('');
        setOffNotes('');
        setOffProofUrl(null);
        setOffProofName(null);
        await loadData();
      } else {
        alert(json.error || 'Failed to create offline account.');
      }
    } finally {
      setSavingOffline(false);
    }
  };

  const handleDeletePayment = async (p: PaymentInstallment) => {
    if (!confirm(`Void this payment of ${formatMoney(p.amount, p.currency)}? The remaining balance will be recalculated.`)) {
      return;
    }
    const qs = p.offlineId
      ? `offlineId=${encodeURIComponent(p.offlineId)}&paymentId=${encodeURIComponent(p.id)}`
      : `jobNo=${p.jobNo}&paymentId=${encodeURIComponent(p.id)}`;
    const res = await fetch(`/api/data/accounts/payments?${qs}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Payment entry voided and balance recalculated.');
      await loadData();
    }
  };

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Preview math inside Record Payment modal
  const modalEffectiveTotal = payInvoiceTotal !== '' ? Number(payInvoiceTotal) || 0 : payModal?.invoiceTotal || 0;
  const modalAfterPaid = (payModal?.totalPaid || 0) + (Number(payAmount) || 0);
  const modalAfterRemaining = Math.max(0, Number((modalEffectiveTotal - modalAfterPaid).toFixed(2)));
  const isModalPartial = (Number(payAmount) || 0) > 0 && (modalEffectiveTotal === 0 || modalAfterRemaining > 0.009);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="space-y-6 max-w-[1580px] mx-auto pb-14"
    >
      {/* Top Personalized Accounts Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-emerald-50/80 via-white to-blue-50/70 dark:from-emerald-950/20 dark:via-surface dark:to-blue-950/20 border border-emerald-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-[10px] font-bold uppercase">
              <DollarSign className="w-3 h-3" /> {tr('Accounts, Payments & Offline Ledger', 'اکاؤنٹس، ادائیگیاں اور آف لائن کھاتہ', 'Accounts, Payments & Offline Ledger')}
            </span>
            <span>{todayStr}</span>
            <span>•</span>
            <span>{karachiTime || '...'}</span>
            <span className="text-emerald-600 font-semibold">• {tr('Factory Shift Active', 'فیکٹری شفٹ فعال', 'Factory Shift Active')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1.5">
            {isUrdu ? `السلام علیکم! ${currentUser.name}` : `Aslam-o-Alaikum! ${currentUser.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {tr(
              'Track full & partial payments with receipt proof for both Website Orders and Offline / Walk-in clients.',
              'ویب سائٹ اور آف لائن کلائنٹس کی مکمل و جزوی ادائیگیاں اور رسید ثبوت مینیج کریں۔',
              'Website aur Offline clients ki full/partial payments aur receipt proof manage karein.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('Search Job #, Party, Ref...', 'جاب، پارٹی یا حوالہ تلاش کریں...', 'Job #, Party, Ref...')}
              className="pl-9 pr-3 py-2 text-xs rounded-xl border border-border bg-white dark:bg-slate-900 w-52 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowOfflineModal(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tr('New Offline Invoice / Payment', 'نیا آف لائن کھاتہ / ادائیگی', 'New Offline Payment')}
          </button>
          <QuickPingButton defaultTargetRole="owner" label={tr('Ping Owner', 'مالک کو اطلاع', 'Owner Ping')} compact={false} />
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl border border-border bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {tr('Refresh', 'ریفریش', 'Refresh')}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button type="button" onClick={() => setToastMsg(null)} className="text-emerald-600 hover:text-emerald-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 Live Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className="text-left rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-surface p-4 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-amber-700 dark:text-amber-300">
            <span>{tr('Pending & Partial', 'بقایا اور جزوی ادائیگیاں', 'Pending & Partial')}</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900 dark:text-white">{pendingAccounts.length}</div>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1 font-semibold">
            {partialAccounts.length} {tr('partially paid (balance due)', 'جزوی ادا شدہ (بقایا باقی)', 'partially paid (balance due)')}
          </p>
        </button>

        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-rose-700 dark:text-rose-300">
            <span>{tr('Outstanding Receivable', 'کل واجب الادا رقم', 'Outstanding Balance')}</span>
            <Wallet className="w-4 h-4" />
          </div>
          <div className="mt-2 text-lg sm:text-xl font-black text-rose-700 dark:text-rose-300 break-words">
            {totalRemainingSummary}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {tr('Unpaid + partial balances remaining', 'غیر ادا شدہ اور جزوی بقایا جات', 'Unpaid + partial remaining')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className="text-left rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-surface p-4 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300">
            <span>{tr('Total Collected', 'کل وصول شدہ رقم', 'Total Collected')}</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="mt-2 text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 break-words">
            {totalCollectedSummary}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {allPayments.length} {tr('recorded payment receipts', 'درج شدہ ادائیگی رسیدیں', 'recorded receipts')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settled')}
          className="text-left rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-white dark:bg-surface p-4 shadow-xs hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase text-blue-700 dark:text-blue-300">
            <span>{tr('Fully Paid / Settled', 'مکمل ادا شدہ', 'Fully Paid')}</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="mt-2 text-3xl font-black text-slate-900 dark:text-white">{settledAccounts.length}</div>
          <p className="text-[11px] text-slate-500 mt-1">
            {tr('Zero balance remaining', 'کوئی بقایا باقی نہیں', 'Zero balance remaining')}
          </p>
        </button>
      </div>

      {/* Tabs + Source Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'pending', label: tr(`Pending & Partial (${pendingAccounts.length})`, `بقایا / جزوی (${pendingAccounts.length})`, `Pending & Partial (${pendingAccounts.length})`), icon: Clock },
            { id: 'quotations', label: tr(`Quotations (${jobs.length})`, `کوٹیشنز (${jobs.length})`, `Quotations (${jobs.length})`), icon: FileText },
            { id: 'settled', label: tr(`Fully Paid (${settledAccounts.length})`, `مکمل ادا شدہ (${settledAccounts.length})`, `Fully Paid (${settledAccounts.length})`), icon: CheckCircle2 },
            { id: 'history', label: tr(`Payment History (${allPayments.length})`, `ادائیگیوں کی ہسٹری (${allPayments.length})`, `Payment History (${allPayments.length})`), icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setHistPage(1);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Website vs Offline Filter */}
        <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
          {[
            { id: 'all', label: tr('All Sources', 'تمام ذرائع', 'All') },
            { id: 'offline', label: tr('Offline / Factory', 'آف لائن / فیکٹری', 'Offline') },
            { id: 'website', label: tr('Website Orders', 'ویب سائٹ آرڈرز', 'Website') },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSourceFilter(s.id as any);
                setHistPage(1);
              }}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                sourceFilter === s.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Website Inquiries Awaiting Formal Quotation (shown on Quotations tab) */}
      {activeTab === 'quotations' && approvedInquiries.length > 0 && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/15 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
              <Globe className="w-4 h-4" />
              {tr('Website Inquiries Ready for Quotation', 'ویب سائٹ انکوائریز برائے کوٹیشن', 'Website Inquiries Ready for Quote')}
            </h2>
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              {approvedInquiries.length} {tr('inquiries', 'انکوائریز', 'inquiries')}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {approvedInquiries.map((iq) => (
              <div
                key={iq.id}
                className="rounded-xl bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {iq.client_name || iq.company_name || 'Website Client'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {iq.product_type || 'Custom Apparel'} • {iq.quantity || '—'} pcs •{' '}
                    <span className="uppercase font-semibold">{iq.status}</span>
                  </div>
                </div>
                <Link
                  href={`/inquiries/${iq.id}`}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  {tr('Quote', 'کوٹیشن', 'Quote')}
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          {tr('Loading live accounts & payment ledger...', 'اکاؤنٹس اور ادائیگیاں لوڈ ہو رہی ہیں...', 'Loading accounts ledger...')}
        </div>
      ) : activeTab === 'history' ? (
        /* ================= TAB 4: PAYMENT HISTORY & RECEIPTS ================= */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-white dark:bg-surface p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>{tr('Date Range:', 'تاریخ:', 'Date Range:')}</span>
            </div>
            <input
              type="date"
              value={histFrom}
              onChange={(e) => {
                setHistFrom(e.target.value);
                setHistPage(1);
              }}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={histTo}
              onChange={(e) => {
                setHistTo(e.target.value);
                setHistPage(1);
              }}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
            />
            {(histFrom || histTo) && (
              <button
                type="button"
                onClick={() => {
                  setHistFrom('');
                  setHistTo('');
                  setHistPage(1);
                }}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                {tr('Clear Dates', 'صاف کریں', 'Clear')}
              </button>
            )}
            <div className="ml-auto text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {tr('Filtered Total:', 'فلٹر شدہ کل:', 'Filtered Total:')}{' '}
              {summarizeByCurrency(filteredHistory.map((p) => ({ currency: p.currency, amount: p.amount })))}
            </div>
          </div>

          {pagedHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-white dark:bg-surface p-12 text-center text-sm text-slate-500">
              {tr('No payment receipts recorded in this range yet.', 'اس دوران کوئی ادائیگی درج نہیں ہوئی۔', 'No payment receipts found.')}
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-white dark:bg-surface overflow-x-auto shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-border text-[11px] uppercase text-slate-500 font-bold">
                  <tr>
                    <th className="px-4 py-3">{tr('Date', 'تاریخ', 'Date')}</th>
                    <th className="px-4 py-3">{tr('Account / Party', 'کھاتہ / پارٹی', 'Account / Party')}</th>
                    <th className="px-4 py-3">{tr('Type & Method', 'قسم اور طریقہ', 'Type & Method')}</th>
                    <th className="px-4 py-3">{tr('Amount Paid', 'ادا شدہ رقم', 'Amount Paid')}</th>
                    <th className="px-4 py-3">{tr('Proof Receipt', 'رسید ثبوت', 'Proof Receipt')}</th>
                    <th className="px-4 py-3">{tr('Recorded By', 'درج کنندہ', 'Recorded By')}</th>
                    <th className="px-4 py-3 text-right">{tr('Action', 'عمل', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pagedHistory.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.paidDate || p.recordedAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{p.party}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <span>{p.jobNo ? `Job #${p.jobNo}` : 'Offline Direct'}</span>
                          {p.referenceNo && <span>• Ref: {p.referenceNo}</span>}
                        </div>
                        {p.notes && <div className="text-[11px] text-slate-500 italic mt-0.5">{p.notes}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                          {p.paymentType}
                        </span>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{p.method}</div>
                      </td>
                      <td className="px-4 py-3 font-black text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        {formatMoney(p.amount, p.currency)}
                      </td>
                      <td className="px-4 py-3">
                        {p.proofUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxProof({
                                url: p.proofUrl!,
                                name: p.proofName,
                                title: `${p.party} — ${formatMoney(p.amount, p.currency)}`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 font-bold text-[11px] cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            {tr('View Proof', 'رسید دیکھیں', 'View Proof')}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">{tr('No image', 'کوئی تصویر نہیں', 'No image')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-400">{p.recordedBy}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(p)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Void payment entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalHistPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {histPage} of {totalHistPages} ({filteredHistory.length} receipts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={histPage <= 1}
                  onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-border disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={histPage >= totalHistPages}
                  onClick={() => setHistPage((p) => Math.min(totalHistPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-border disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : visibleAccounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-white dark:bg-surface p-12 text-center text-sm text-slate-500">
          {tr('No accounts found in this view.', 'اس فہرست میں کوئی کھاتہ موجود نہیں۔', 'No accounts in this view.')}
        </div>
      ) : (
        /* ================= TABS 1, 2, 3: ACCOUNT CARDS WITH PARTIAL PAYMENT PROGRESS ================= */
        <div className="space-y-4">
          {visibleAccounts.map((acc) => {
            const pct =
              acc.invoiceTotal > 0
                ? Math.min(100, Math.round((acc.totalPaid / acc.invoiceTotal) * 100))
                : acc.paymentStatus === 'paid'
                ? 100
                : 0;
            const isExpanded = Boolean(expandedKeys[acc.key]);
            const jobEdit = acc.job ? getEdit(acc.job) : null;

            return (
              <div
                key={acc.key}
                className={`rounded-2xl border bg-white dark:bg-surface p-4 sm:p-5 shadow-xs space-y-4 ${
                  acc.paymentStatus === 'partial'
                    ? 'border-amber-300 dark:border-amber-800/70'
                    : acc.paymentStatus === 'paid'
                    ? 'border-emerald-200 dark:border-emerald-900/50'
                    : 'border-border'
                }`}
              >
                {/* Top Row: Identity + Payment Status Badge + Primary Record Payment Action */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {acc.jobNo ? (
                        <Link
                          href={`/jobs/${acc.jobNo}`}
                          className="text-sm font-mono font-black text-blue-600 hover:underline"
                        >
                          {acc.refLabel}
                        </Link>
                      ) : (
                        <span className="text-sm font-mono font-black text-emerald-700 dark:text-emerald-300">
                          {acc.refLabel}
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          acc.isWebsite
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {acc.isWebsite ? <Globe className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                        {acc.sourceLabel}
                      </span>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          acc.paymentStatus === 'paid'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : acc.paymentStatus === 'partial'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        }`}
                      >
                        {acc.paymentStatus === 'paid'
                          ? tr('Fully Paid', 'مکمل ادا شدہ', 'Fully Paid')
                          : acc.paymentStatus === 'partial'
                          ? tr('Partially Paid • Pending', 'جزوی ادا شدہ • بقایا باقی', 'Partially Paid • Pending')
                          : tr('Unpaid • Pending', 'غیر ادا شدہ • بقایا', 'Unpaid • Pending')}
                      </span>

                      {acc.invoiceNo && (
                        <span className="text-[11px] font-mono text-slate-500">INV: {acc.invoiceNo}</span>
                      )}
                    </div>

                    <div className="text-base font-extrabold text-slate-900 dark:text-white">{acc.party}</div>
                    <div className="text-xs text-slate-500">{acc.subtitle}</div>
                  </div>

                  {/* Financial Summary Strip + Record Payment CTA */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-border px-3.5 py-2 text-xs">
                      <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          {tr('Invoice Total', 'کل بل', 'Total')}
                        </div>
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {acc.invoiceTotal > 0 ? formatMoney(acc.invoiceTotal, acc.currency) : tr('Not Set', 'مقرر نہیں', 'Not Set')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-emerald-600">
                          {tr('Paid', 'وصول شدہ', 'Paid')}
                        </div>
                        <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                          {formatMoney(acc.totalPaid, acc.currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-rose-600">
                          {tr('Remaining', 'بقایا', 'Remaining')}
                        </div>
                        <div className="font-extrabold text-rose-700 dark:text-rose-300">
                          {formatMoney(acc.remainingBalance, acc.currency)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPayModal(acc)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      {acc.paymentStatus === 'partial'
                        ? tr('Record Next Installment', 'اگلی قسط درج کریں', 'Record Installment')
                        : tr('Record Payment', 'ادائیگی درج کریں', 'Record Payment')}
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                {acc.invoiceTotal > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-500">
                        {tr('Payment Progress', 'ادائیگی کی پیشرفت', 'Payment Progress')} ({pct}%)
                      </span>
                      <span className="text-slate-500">
                        {acc.payments.length} {tr('installment(s) recorded', 'اقساط درج', 'installment(s)')}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-500' : 'bg-slate-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Inline Quotation & Invoice Total Editor for Job-linked rows */}
                {acc.job && jobEdit && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-border/70">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                        {tr('Quotation #', 'کوٹیشن #', 'Quote #')}
                      </label>
                      <input
                        value={jobEdit.quotationNo}
                        onChange={(e) => setField(acc.job!, { quotationNo: e.target.value })}
                        placeholder="QT-2026-001"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                        {tr('Quote Status', 'کوٹیشن سٹیٹس', 'Quote Status')}
                      </label>
                      <select
                        value={jobEdit.quotationStatus}
                        onChange={(e) => setField(acc.job!, { quotationStatus: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
                      >
                        <option value="Quotation Pending">Quotation Pending</option>
                        <option value="Quoted">Quoted</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Not Required">Not Required</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                        {tr('Invoice #', 'انوائس #', 'Invoice #')}
                      </label>
                      <input
                        value={jobEdit.invoiceNo}
                        onChange={(e) => setField(acc.job!, { invoiceNo: e.target.value })}
                        placeholder="INV-2026-001"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                        {tr('Currency', 'کرنسی', 'Currency')}
                      </label>
                      <select
                        value={jobEdit.currency}
                        onChange={(e) => setField(acc.job!, { currency: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                        {tr('Invoice Total', 'کل انوائس رقم', 'Invoice Total')}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={jobEdit.invoiceTotal}
                        onChange={(e) => setField(acc.job!, { invoiceTotal: e.target.value })}
                        placeholder="150000"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-border bg-slate-50 dark:bg-slate-900 font-bold"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={savingJobNo === acc.job.jobNo}
                        onClick={() => handleSaveJobInvoice(acc.job!)}
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {savingJobNo === acc.job.jobNo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        {tr('Save Invoice', 'محفوظ کریں', 'Save Invoice')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Installments & Receipts Drawer Toggle */}
                {acc.payments.length > 0 && (
                  <div className="pt-2 border-t border-border/70">
                    <button
                      type="button"
                      onClick={() => setExpandedKeys((prev) => ({ ...prev, [acc.key]: !prev[acc.key] }))}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      {isExpanded
                        ? tr('Hide Payment Receipts', 'رسیدیں چھپائیں', 'Hide Receipts')
                        : tr(
                            `View ${acc.payments.length} Recorded Payment(s) & Proofs`,
                            `${acc.payments.length} درج شدہ ادائیگیاں اور رسیدیں دیکھیں`,
                            `View ${acc.payments.length} Payments & Proofs`
                          )}
                    </button>

                    {isExpanded && (
                      <div className="mt-3 space-y-2">
                        {acc.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-border px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-black text-emerald-700 dark:text-emerald-300">
                                {formatMoney(p.amount, p.currency)}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-[10px] font-bold uppercase">
                                {p.paymentType}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300 font-semibold">{p.method}</span>
                              {p.referenceNo && (
                                <span className="font-mono text-[11px] text-slate-500">Ref: {p.referenceNo}</span>
                              )}
                              <span className="text-[11px] text-slate-400">{p.paidDate}</span>
                              {p.notes && <span className="text-[11px] text-slate-500 italic">— {p.notes}</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              {p.proofUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightboxProof({
                                      url: p.proofUrl!,
                                      name: p.proofName,
                                      title: `${acc.party} (${acc.refLabel}) — ${formatMoney(p.amount, p.currency)}`,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 text-[11px] font-bold cursor-pointer"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {tr('View Proof', 'رسید دیکھیں', 'View Proof')}
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">{tr('No proof attached', 'کوئی رسید نہیں', 'No proof')}</span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeletePayment(p)}
                                className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                                title="Void payment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MODAL 1: RECORD PAYMENT (PARTIAL OR FULL + OPTIONAL PROOF) ================= */}
      {payModal && (
        <div className="fixed inset-0 z-[9998] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {tr('Record Payment', 'ادائیگی درج کریں', 'Record Payment')} — {payModal.refLabel}
                </h3>
                <p className="text-xs text-slate-500">{payModal.party}</p>
              </div>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-6 space-y-4 overflow-y-auto text-xs">
              {/* Live Summary Strip */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-3 border border-border">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Invoice Total</div>
                  <div className="font-extrabold text-slate-900 dark:text-white">
                    {formatMoney(modalEffectiveTotal, payCurrency)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-600">Already Paid</div>
                  <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                    {formatMoney(payModal.totalPaid, payCurrency)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-rose-600">Current Due</div>
                  <div className="font-extrabold text-rose-700 dark:text-rose-300">
                    {formatMoney(Math.max(0, modalEffectiveTotal - payModal.totalPaid), payCurrency)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Currency', 'کرنسی', 'Currency')}
                  </label>
                  <select
                    value={payCurrency}
                    onChange={(e) => setPayCurrency(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Invoice Total (Editable)', 'کل انوائس رقم', 'Invoice Total')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={payInvoiceTotal}
                    onChange={(e) => setPayInvoiceTotal(e.target.value)}
                    placeholder="e.g. 150000"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950 font-bold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {tr('Amount Received Now *', 'ابھی موصول شدہ رقم *', 'Amount Received Now *')}
                  </label>
                  {modalEffectiveTotal > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPayAmount(String(Number((modalEffectiveTotal * 0.5).toFixed(2))));
                          setPayType('advance');
                        }}
                        className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold cursor-pointer"
                      >
                        50% Advance
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const rem = Math.max(0, Number((modalEffectiveTotal - payModal.totalPaid).toFixed(2)));
                          setPayAmount(String(rem));
                          setPayType('final');
                        }}
                        className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer"
                      >
                        Full Balance
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Enter full or partial amount"
                  className="w-full px-3 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 text-sm font-black"
                />

                {isModalPartial && (
                  <div className="mt-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                    {tr(
                      `Partial Payment: Remaining ${formatMoney(modalAfterRemaining, payCurrency)} will stay in Pending until fully paid.`,
                      `جزوی ادائیگی: بقایا ${formatMoney(modalAfterRemaining, payCurrency)} مکمل ادائیگی تک پینڈنگ رہے گا۔`,
                      `Partial Payment: Baaqi ${formatMoney(modalAfterRemaining, payCurrency)} Pending rahega.`
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Payment Type', 'ادائیگی کی قسم', 'Payment Type')}
                  </label>
                  <select
                    value={payType}
                    onChange={(e) => setPayType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  >
                    <option value="advance">Advance / Deposit</option>
                    <option value="partial">Partial Installment</option>
                    <option value="final">Final Balance</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Payment Method', 'ادائیگی کا طریقہ', 'Payment Method')}
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Transaction / Slip Ref #', 'ٹرانزیکشن / سلپ #', 'Ref / Slip #')}
                  </label>
                  <input
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="e.g. IBFT-94821"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Payment Date', 'ادائیگی کی تاریخ', 'Payment Date')}
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              {/* Optional Proof-of-Payment Image Attachment */}
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  {tr('Proof of Payment Image / Receipt (Optional)', 'ادائیگی کی رسید / تصویر (اختیاری)', 'Proof of Payment Image (Optional)')}
                </label>
                {proofUrl ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {!proofUrl.toLowerCase().endsWith('.pdf') ? (
                        <img
                          src={proofUrl}
                          alt="Payment proof"
                          className="w-10 h-10 rounded-lg object-cover border border-border shrink-0"
                        />
                      ) : (
                        <FileText className="w-8 h-8 text-emerald-600 shrink-0" />
                      )}
                      <div className="truncate">
                        <div className="font-bold text-emerald-800 dark:text-emerald-200 truncate">{proofName || 'Receipt attached'}</div>
                        <div className="text-[10px] text-emerald-600">Uploaded securely</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProofUrl(null);
                        setProofName(null);
                      }}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 p-4 cursor-pointer transition-colors">
                    {uploadingProof ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        <span className="font-semibold text-slate-600">Uploading proof...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-emerald-600" />
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {tr('Click to attach bank slip / screenshot (JPG, PNG, PDF)', 'رسید یا اسکرین شاٹ اپلوڈ کریں (اختیاری)', 'Attach bank slip / screenshot (Optional)')}
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      disabled={uploadingProof}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          uploadProofFile(
                            f,
                            String(payModal.jobNo || payModal.offlineId || 'offline'),
                            (u, n) => {
                              setProofUrl(u);
                              setProofName(n);
                            },
                            setUploadingProof
                          );
                        }
                      }}
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  {tr('Notes (Optional)', 'نوٹس (اختیاری)', 'Notes (Optional)')}
                </label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Received via Meezan Bank, balance due before dispatch"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="px-4 py-2 rounded-xl border border-border font-bold cursor-pointer"
                >
                  {tr('Cancel', 'منسوخ', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingPay || uploadingProof}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {submittingPay ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  {tr('Save Payment', 'ادائیگی محفوظ کریں', 'Save Payment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: NEW STANDALONE OFFLINE INVOICE / PAYMENT ================= */}
      {showOfflineModal && (
        <div className="fixed inset-0 z-[9998] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {tr('New Offline / Walk-in Client Account', 'نیا آف لائن / واک ان کھاتہ', 'New Offline Client Payment')}
                </h3>
                <p className="text-xs text-slate-500">
                  {tr('For WhatsApp, local, or walk-in orders not placed on the website.', 'واٹس ایپ یا واک ان آرڈرز کے لیے جو ویب سائٹ پر نہیں ہیں۔', 'WhatsApp ya walk-in clients ke liye jo website par nahi hain.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOfflineModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOfflineAccount} className="p-6 space-y-3.5 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Client / Party Name *', 'کلائنٹ / پارٹی کا نام *', 'Client / Party Name *')}
                  </label>
                  <input
                    required
                    value={offParty}
                    onChange={(e) => setOffParty(e.target.value)}
                    placeholder="e.g. Sialkot Strikers Club"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Phone / WhatsApp', 'فون / واٹس ایپ', 'Phone / WhatsApp')}
                  </label>
                  <input
                    value={offPhone}
                    onChange={(e) => setOffPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                  {tr('Order Description', 'آرڈر کی تفصیل', 'Order Description')}
                </label>
                <input
                  value={offDesc}
                  onChange={(e) => setOffDesc(e.target.value)}
                  placeholder="e.g. 80 Cricket Kits + Tracksuits (Walk-in)"
                  className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Currency</label>
                  <select
                    value={offCurrency}
                    onChange={(e) => setOffCurrency(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Invoice # (Opt)</label>
                  <input
                    value={offInvoiceNo}
                    onChange={(e) => setOffInvoiceNo(e.target.value)}
                    placeholder="OFF-01"
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Job # (Opt)</label>
                  <input
                    type="number"
                    value={offLinkedJob}
                    onChange={(e) => setOffLinkedJob(e.target.value)}
                    placeholder="10201"
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Total Invoice Amount *', 'کل انوائس رقم *', 'Total Invoice Amount *')}
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={offTotal}
                    onChange={(e) => setOffTotal(e.target.value)}
                    placeholder="120000"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {tr('Initial / Partial Paid Now (Opt)', 'ابتدائی / جزوی ادائیگی (اختیاری)', 'Initial / Partial Paid Now')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={offInitialAmt}
                    onChange={(e) => setOffInitialAmt(e.target.value)}
                    placeholder="50000 (leave 0 if unpaid)"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 font-bold"
                  />
                </div>
              </div>

              {Number(offInitialAmt) > 0 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Method</label>
                      <select
                        value={offMethod}
                        onChange={(e) => setOffMethod(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Ref / Slip #</label>
                      <input
                        value={offRef}
                        onChange={(e) => setOffRef(e.target.value)}
                        placeholder="Cash Receipt / IBFT"
                        className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      {tr('Proof of Payment Image (Optional)', 'ادائیگی کی رسید تصویر (اختیاری)', 'Proof of Payment Image (Optional)')}
                    </label>
                    {offProofUrl ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2">
                        <span className="font-bold text-emerald-800 truncate">{offProofName}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setOffProofUrl(null);
                            setOffProofName(null);
                          }}
                          className="text-rose-500 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 p-3 cursor-pointer">
                        {uploadingOffProof ? (
                          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        ) : (
                          <Upload className="w-4 h-4 text-emerald-600" />
                        )}
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {uploadingOffProof ? 'Uploading...' : 'Attach receipt / bank slip (Optional)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          disabled={uploadingOffProof}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              uploadProofFile(
                                f,
                                'offline',
                                (u, n) => {
                                  setOffProofUrl(u);
                                  setOffProofName(n);
                                },
                                setUploadingOffProof
                              );
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">Notes</label>
                <input
                  value={offNotes}
                  onChange={(e) => setOffNotes(e.target.value)}
                  placeholder="Optional remarks..."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOfflineModal(false)}
                  className="px-4 py-2 rounded-xl border border-border font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOffline || uploadingOffProof}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {savingOffline ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {tr('Create Offline Account', 'آف لائن کھاتہ بنائیں', 'Create Offline Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: PROOF OF PAYMENT LIGHTBOX ================= */}
      {lightboxProof && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxProof(null)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-border shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {lightboxProof.title || 'Payment Proof'}
                </div>
                {lightboxProof.name && <div className="text-[11px] text-slate-500 truncate">{lightboxProof.name}</div>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxProof.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Full
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxProof(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              {lightboxProof.url.toLowerCase().endsWith('.pdf') ? (
                <iframe src={lightboxProof.url} className="w-full h-[65vh] rounded-xl border border-border" />
              ) : (
                <img
                  src={lightboxProof.url}
                  alt={lightboxProof.name || 'Payment Proof'}
                  className="max-w-full max-h-[68vh] rounded-xl object-contain shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
