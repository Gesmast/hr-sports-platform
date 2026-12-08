import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const LEDGER_PREFIX = 'accounts_ledger_job_';
const OFFLINE_PREFIX = 'accounts_offline_ledger_';

export interface PaymentInstallment {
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

export interface JobPaymentLedger {
  jobNo: number;
  currency: string;
  invoiceTotal: number;
  payments: PaymentInstallment[];
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  updatedAt: string;
}

export interface OfflinePaymentLedger {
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

function computeTotals(invoiceTotalRaw: number, payments: PaymentInstallment[]) {
  const invoiceTotal = Math.max(0, Number(invoiceTotalRaw) || 0);
  const totalPaid = Number(
    payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2)
  );
  const remainingBalance = Math.max(0, Number((invoiceTotal - totalPaid).toFixed(2)));

  let paymentStatus: 'unpaid' | 'partial' | 'paid' = 'unpaid';
  if (totalPaid > 0) {
    if (invoiceTotal > 0 && remainingBalance <= 0.009) {
      paymentStatus = 'paid';
    } else {
      paymentStatus = 'partial';
    }
  }
  return { invoiceTotal, totalPaid, remainingBalance, paymentStatus };
}

function computeJobLedger(raw: Partial<JobPaymentLedger>, jobNo: number): JobPaymentLedger {
  const currency = raw.currency || 'PKR';
  const payments = Array.isArray(raw.payments) ? raw.payments : [];
  const totals = computeTotals(raw.invoiceTotal || 0, payments);

  return {
    jobNo,
    currency,
    payments,
    ...totals,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function computeOfflineLedger(raw: Partial<OfflinePaymentLedger>, id: string): OfflinePaymentLedger {
  const currency = raw.currency || 'PKR';
  const payments = Array.isArray(raw.payments) ? raw.payments : [];
  const totals = computeTotals(raw.invoiceTotal || 0, payments);

  return {
    id,
    refCode: raw.refCode || `OFF-${id.slice(0, 6).toUpperCase()}`,
    party: raw.party || 'Walk-in / Offline Client',
    phone: raw.phone || null,
    description: raw.description || 'Offline Order',
    invoiceNo: raw.invoiceNo || null,
    linkedJobNo: raw.linkedJobNo || null,
    currency,
    payments,
    ...totals,
    createdBy: raw.createdBy || 'Umair (Accounts)',
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

async function readJobLedger(sb: ReturnType<typeof getAdminClient>, jobNo: number): Promise<JobPaymentLedger> {
  const { data } = await sb.from('hrsg_settings').select('value').eq('key', `${LEDGER_PREFIX}${jobNo}`).maybeSingle();
  if (!data?.value) return computeJobLedger({}, jobNo);
  try {
    return computeJobLedger(JSON.parse(data.value), jobNo);
  } catch {
    return computeJobLedger({}, jobNo);
  }
}

async function saveJobLedger(sb: ReturnType<typeof getAdminClient>, ledger: JobPaymentLedger) {
  const nowIso = new Date().toISOString();
  const normalized = computeJobLedger({ ...ledger, updatedAt: nowIso }, ledger.jobNo);
  const { error } = await sb.from('hrsg_settings').upsert(
    { key: `${LEDGER_PREFIX}${ledger.jobNo}`, value: JSON.stringify(normalized), updated_at: nowIso },
    { onConflict: 'key' }
  );
  if (error) throw error;
  return normalized;
}

async function readOfflineLedger(sb: ReturnType<typeof getAdminClient>, id: string): Promise<OfflinePaymentLedger | null> {
  const { data } = await sb.from('hrsg_settings').select('value').eq('key', `${OFFLINE_PREFIX}${id}`).maybeSingle();
  if (!data?.value) return null;
  try {
    return computeOfflineLedger(JSON.parse(data.value), id);
  } catch {
    return null;
  }
}

async function saveOfflineLedger(sb: ReturnType<typeof getAdminClient>, ledger: OfflinePaymentLedger) {
  const nowIso = new Date().toISOString();
  const normalized = computeOfflineLedger({ ...ledger, updatedAt: nowIso }, ledger.id);
  const { error } = await sb.from('hrsg_settings').upsert(
    { key: `${OFFLINE_PREFIX}${ledger.id}`, value: JSON.stringify(normalized), updated_at: nowIso },
    { onConflict: 'key' }
  );
  if (error) throw error;
  return normalized;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const jobNoParam = searchParams.get('jobNo');
    const sb = getAdminClient();

    if (jobNoParam) {
      const jobNo = Number(jobNoParam);
      if (isNaN(jobNo)) {
        return NextResponse.json({ success: false, error: 'Invalid jobNo' }, { status: 400 });
      }
      const ledger = await readJobLedger(sb, jobNo);
      return NextResponse.json({ success: true, ledger });
    }

    const [jobRowsRes, offlineRowsRes] = await Promise.all([
      sb.from('hrsg_settings').select('key, value').like('key', `${LEDGER_PREFIX}%`),
      sb.from('hrsg_settings').select('key, value').like('key', `${OFFLINE_PREFIX}%`),
    ]);

    const ledgers: Record<number, JobPaymentLedger> = {};
    const offlineLedgers: OfflinePaymentLedger[] = [];
    const allPayments: PaymentInstallment[] = [];

    for (const row of jobRowsRes.data || []) {
      const num = Number(row.key.replace(LEDGER_PREFIX, ''));
      if (isNaN(num)) continue;
      try {
        const parsed = computeJobLedger(JSON.parse(row.value), num);
        ledgers[num] = parsed;
        allPayments.push(...parsed.payments);
      } catch {}
    }

    for (const row of offlineRowsRes.data || []) {
      const id = row.key.replace(OFFLINE_PREFIX, '');
      try {
        const parsed = computeOfflineLedger(JSON.parse(row.value), id);
        offlineLedgers.push(parsed);
        allPayments.push(...parsed.payments);
      } catch {}
    }

    offlineLedgers.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    allPayments.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

    return NextResponse.json({ success: true, ledgers, offlineLedgers, allPayments });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action = 'add_payment' } = body;
    const sb = getAdminClient();
    const nowIso = new Date().toISOString();

    // -------------------------------------------------------------------
    // 1. Create a brand-new standalone OFFLINE client invoice / ledger
    // -------------------------------------------------------------------
    if (action === 'create_offline') {
      const party = String(body.party || '').trim();
      if (!party) {
        return NextResponse.json({ success: false, error: 'Client / Party name is required.' }, { status: 400 });
      }
      const id = crypto.randomUUID();
      const refCode = `OFF-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      const currency = body.currency || 'PKR';
      const invoiceTotal = Math.max(0, Number(body.invoiceTotal) || 0);
      const initialPayments: PaymentInstallment[] = [];

      const initialAmt = Number(body.initialAmount) || 0;
      if (initialAmt > 0) {
        initialPayments.push({
          id: crypto.randomUUID(),
          offlineId: id,
          jobNo: body.linkedJobNo ? Number(body.linkedJobNo) : null,
          source: 'offline',
          party,
          amount: Number(initialAmt.toFixed(2)),
          currency,
          paymentType: body.paymentType || (invoiceTotal > 0 && initialAmt >= invoiceTotal ? 'final' : 'advance'),
          method: body.method || 'Cash',
          referenceNo: body.referenceNo?.trim() || null,
          paidDate: body.paidDate || nowIso.slice(0, 10),
          proofUrl: body.proofUrl || null,
          proofName: body.proofName || null,
          notes: body.notes?.trim() || null,
          recordedBy: body.recordedBy || 'Umair (Accounts)',
          recordedAt: nowIso,
        });
      }

      const created = await saveOfflineLedger(sb, {
        id,
        refCode,
        party,
        phone: body.phone?.trim() || null,
        description: body.description?.trim() || 'Offline / Walk-in Order',
        invoiceNo: body.invoiceNo?.trim() || null,
        linkedJobNo: body.linkedJobNo ? Number(body.linkedJobNo) : null,
        currency,
        invoiceTotal,
        payments: initialPayments,
        totalPaid: 0,
        remainingBalance: invoiceTotal,
        paymentStatus: 'unpaid',
        createdBy: body.recordedBy || 'Umair (Accounts)',
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      // Notify Owner
      try {
        await sb.from('notifications').insert({
          target_role: 'owner',
          event_type: 'payment_recorded',
          request_no: created.refCode,
          title: `Offline Account Created: ${created.party} (${created.refCode})`,
          message:
            initialAmt > 0
              ? `${created.createdBy} logged offline order for ${created.party}: Total ${created.currency} ${created.invoiceTotal.toLocaleString()}, Paid ${created.currency} ${created.totalPaid.toLocaleString()}, Remaining ${created.currency} ${created.remainingBalance.toLocaleString()}.`
              : `${created.createdBy} logged offline invoice for ${created.party}: Total ${created.currency} ${created.invoiceTotal.toLocaleString()} (Unpaid).`,
          is_urgent: false,
          created_at: nowIso,
        });
      } catch {}

      return NextResponse.json({ success: true, offlineLedger: created });
    }

    // -------------------------------------------------------------------
    // 2. Add a partial or final payment to an existing OFFLINE ledger
    // -------------------------------------------------------------------
    if (action === 'add_offline_payment') {
      const offlineId = String(body.offlineId || '');
      const existing = await readOfflineLedger(sb, offlineId);
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Offline ledger not found.' }, { status: 404 });
      }
      const amount = Number(body.amount);
      if (!amount || amount <= 0) {
        return NextResponse.json({ success: false, error: 'Payment amount must be greater than 0.' }, { status: 400 });
      }

      const invoiceTotal =
        body.invoiceTotal !== undefined && Number(body.invoiceTotal) >= 0
          ? Number(body.invoiceTotal)
          : existing.invoiceTotal;
      const currency = body.currency || existing.currency || 'PKR';

      const newPayment: PaymentInstallment = {
        id: crypto.randomUUID(),
        offlineId,
        jobNo: existing.linkedJobNo || null,
        source: 'offline',
        party: existing.party,
        amount: Number(amount.toFixed(2)),
        currency,
        paymentType: body.paymentType || 'partial',
        method: body.method || 'Cash',
        referenceNo: body.referenceNo?.trim() || null,
        paidDate: body.paidDate || nowIso.slice(0, 10),
        proofUrl: body.proofUrl || null,
        proofName: body.proofName || null,
        notes: body.notes?.trim() || null,
        recordedBy: body.recordedBy || 'Umair (Accounts)',
        recordedAt: nowIso,
      };

      const updated = await saveOfflineLedger(sb, {
        ...existing,
        currency,
        invoiceTotal,
        payments: [newPayment, ...existing.payments],
      });

      try {
        const statusLabel =
          updated.paymentStatus === 'paid'
            ? 'Fully Paid'
            : `Partial Payment (Remaining: ${updated.currency} ${updated.remainingBalance.toLocaleString()})`;
        await sb.from('notifications').insert({
          target_role: 'owner',
          event_type: 'payment_recorded',
          request_no: updated.refCode,
          title: `Offline Payment: ${updated.party} (${updated.refCode})`,
          message: `${newPayment.recordedBy} recorded ${newPayment.currency} ${newPayment.amount.toLocaleString()} (${newPayment.method}) for ${updated.party} — ${statusLabel}.${newPayment.proofUrl ? ' Receipt attached.' : ''}`,
          is_urgent: false,
          created_at: nowIso,
        });
      } catch {}

      return NextResponse.json({ success: true, payment: newPayment, offlineLedger: updated });
    }

    // -------------------------------------------------------------------
    // 3. Job-Linked Payments (Works for BOTH Offline Jobs & Website Jobs)
    // -------------------------------------------------------------------
    const jobNo = Number(body.jobNo);
    if (!jobNo || isNaN(jobNo)) {
      return NextResponse.json({ success: false, error: 'Valid jobNo is required.' }, { status: 400 });
    }

    const current = await readJobLedger(sb, jobNo);

    if (action === 'set_invoice') {
      const invoiceTotal = Math.max(0, Number(body.invoiceTotal) || 0);
      const currency = body.currency || current.currency || 'PKR';

      const updatedLedger = await saveJobLedger(sb, {
        ...current,
        invoiceTotal,
        currency,
      });

      const nextBillingStatus = updatedLedger.paymentStatus === 'paid' ? 'Billed' : 'Bill Pending';

      const jobPatch: Record<string, any> = {
        billing_status: nextBillingStatus,
        updated_at: nowIso,
      };
      if (body.quotationNo !== undefined) jobPatch.quotation_no = String(body.quotationNo).trim() || null;
      if (body.quotationStatus !== undefined) {
        jobPatch.quotation_status = body.quotationStatus;
        if (body.quotationStatus === 'Quoted') jobPatch.quotation_at = nowIso;
        if (body.quotationStatus === 'Approved') jobPatch.quotation_approval_at = nowIso;
      }
      if (body.invoiceNo !== undefined) jobPatch.invoice_no = String(body.invoiceNo).trim() || null;
      if (nextBillingStatus === 'Billed') jobPatch.billing_at = nowIso;

      await sb.from('jobs').update(jobPatch).eq('job_no', jobNo);

      return NextResponse.json({ success: true, ledger: updatedLedger, billingStatus: nextBillingStatus });
    }

    // Default action: add_payment for a Job #
    const amount = Number(body.amount);
    if (!amount || amount <= 0) {
      return NextResponse.json({ success: false, error: 'Payment amount must be greater than 0.' }, { status: 400 });
    }

    const invoiceTotal =
      body.invoiceTotal !== undefined && Number(body.invoiceTotal) >= 0
        ? Number(body.invoiceTotal)
        : current.invoiceTotal;
    const currency = body.currency || current.currency || 'PKR';

    const newPayment: PaymentInstallment = {
      id: crypto.randomUUID(),
      jobNo,
      source: 'job',
      party: body.party || 'Client',
      amount: Number(amount.toFixed(2)),
      currency,
      paymentType: body.paymentType || 'partial',
      method: body.method || 'Bank Transfer',
      referenceNo: body.referenceNo?.trim() || null,
      paidDate: body.paidDate || nowIso.slice(0, 10),
      proofUrl: body.proofUrl || null,
      proofName: body.proofName || null,
      notes: body.notes?.trim() || null,
      recordedBy: body.recordedBy || 'Umair (Accounts)',
      recordedAt: nowIso,
    };

    const updatedLedger = await saveJobLedger(sb, {
      ...current,
      currency,
      invoiceTotal,
      payments: [newPayment, ...current.payments],
    });

    // Partial Payment Rule: stays 'Bill Pending' whenever remainingBalance > 0
    const nextBillingStatus = updatedLedger.paymentStatus === 'paid' ? 'Billed' : 'Bill Pending';

    const jobPatch: Record<string, any> = {
      billing_status: nextBillingStatus,
      updated_at: nowIso,
    };
    if (body.invoiceNo) jobPatch.invoice_no = String(body.invoiceNo).trim();
    if (nextBillingStatus === 'Billed') jobPatch.billing_at = nowIso;

    const { data: jobRow } = await sb
      .from('jobs')
      .update(jobPatch)
      .eq('job_no', jobNo)
      .select('id, order_id, party')
      .maybeSingle();

    if (jobRow?.order_id) {
      try {
        await sb.from('order_payments').insert({
          order_id: jobRow.order_id,
          milestone: newPayment.paymentType === 'advance' ? 'deposit' : 'balance',
          amount: newPayment.amount,
          currency: newPayment.currency,
          method: newPayment.method,
          reference_code: newPayment.referenceNo,
          proof_url: newPayment.proofUrl,
          status: 'verified',
          notes: newPayment.notes,
          recorded_at: nowIso,
        });
        await sb
          .from('orders')
          .update({
            payment_status: updatedLedger.paymentStatus === 'paid' ? 'paid' : 'deposit_paid',
            updated_at: nowIso,
          })
          .eq('id', jobRow.order_id);
      } catch {}
    }

    try {
      const statusLabel =
        updatedLedger.paymentStatus === 'paid'
          ? 'Fully Paid'
          : `Partial Payment (Remaining: ${updatedLedger.currency} ${updatedLedger.remainingBalance.toLocaleString()})`;
      await sb.from('notifications').insert({
        target_role: 'owner',
        event_type: 'payment_recorded',
        job_no: jobNo,
        job_id: jobRow?.id || null,
        title: `Payment Recorded: Job #${jobNo}`,
        message: `${newPayment.recordedBy} recorded ${newPayment.currency} ${newPayment.amount.toLocaleString()} (${newPayment.method}) for Job #${jobNo} (${jobRow?.party || newPayment.party}) — ${statusLabel}.${newPayment.proofUrl ? ' Receipt attached.' : ''}`,
        is_urgent: false,
        created_at: nowIso,
      });
    } catch {}

    try {
      await sb.from('activity_log').insert({
        entity_type: 'job_payment',
        entity_id: newPayment.id,
        job_id: jobRow?.id || null,
        job_no: jobNo,
        field: 'payment',
        new_value: newPayment as any,
        message: `Recorded ${newPayment.paymentType} payment of ${newPayment.currency} ${newPayment.amount.toLocaleString()} via ${newPayment.method} for Job #${jobNo}. Remaining: ${updatedLedger.currency} ${updatedLedger.remainingBalance.toLocaleString()}.`,
        by_user: newPayment.recordedBy,
        role: 'umair',
      });
    } catch {}

    return NextResponse.json({
      success: true,
      payment: newPayment,
      ledger: updatedLedger,
      billingStatus: nextBillingStatus,
    });
  } catch (err: any) {
    console.error('[Accounts Payments POST Error]:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const jobNoParam = searchParams.get('jobNo');
    const offlineId = searchParams.get('offlineId');
    const paymentId = searchParams.get('paymentId');

    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'paymentId is required.' }, { status: 400 });
    }

    const sb = getAdminClient();

    if (offlineId) {
      const existing = await readOfflineLedger(sb, offlineId);
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Offline ledger not found.' }, { status: 404 });
      }
      const updated = await saveOfflineLedger(sb, {
        ...existing,
        payments: existing.payments.filter((p) => p.id !== paymentId),
      });
      return NextResponse.json({ success: true, offlineLedger: updated });
    }

    const jobNo = Number(jobNoParam);
    if (!jobNo || isNaN(jobNo)) {
      return NextResponse.json({ success: false, error: 'jobNo or offlineId is required.' }, { status: 400 });
    }

    const current = await readJobLedger(sb, jobNo);
    const updatedLedger = await saveJobLedger(sb, {
      ...current,
      payments: current.payments.filter((p) => p.id !== paymentId),
    });

    const nextBillingStatus = updatedLedger.paymentStatus === 'paid' ? 'Billed' : 'Bill Pending';

    await sb
      .from('jobs')
      .update({
        billing_status: nextBillingStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('job_no', jobNo);

    return NextResponse.json({
      success: true,
      ledger: updatedLedger,
      billingStatus: nextBillingStatus,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
