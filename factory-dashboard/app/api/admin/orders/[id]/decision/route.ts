import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';
import {
  sendOrderActionNeededEmail,
  sendOrderConfirmedEmail,
  sendOrderDeclinedEmail,
  sendPaymentReceivedProductionEmail,
} from '@/lib/email/catalog-orders';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action || '');

    const supabase = getAdminClient();
    const { data: order, error: fetchErr } = await supabase
      .from('orders')
      .select(
        `
        *,
        profile:profiles(id, full_name, email, company_name, phone),
        items:order_items(*)
      `
      )
      .eq('id', id)
      .single();

    if (fetchErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const customerEmail = order.profile?.email || order.shipping_address?.email;
    const customerName = order.profile?.full_name || order.shipping_address?.fullName || 'Customer';

    if (action === 'approve') {
      const shippingTotal = Number(body.shippingTotal || 0);
      const itemsTotal = Number(order.items_total || order.total_amount || 0);
      const totalAmount = Number((itemsTotal + shippingTotal).toFixed(2));
      const depositAmount = body.depositAmount ? Number(body.depositAmount) : null;
      const nowIso = new Date().toISOString();

      const { error: updErr } = await supabase
        .from('orders')
        .update({
          order_status: 'confirmed',
          shipping_total: shippingTotal,
          total_amount: totalAmount,
          payment_status: depositAmount && depositAmount > 0 ? 'deposit_requested' : 'unpaid',
          approved_at: nowIso,
          hold_note: null,
          hold_expires_at: null,
        })
        .eq('id', id);

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      if (depositAmount && depositAmount > 0) {
        await supabase.from('order_payments').insert({
          order_id: id,
          milestone: order.order_type === 'sample' ? 'sample' : 'deposit',
          amount: depositAmount,
          currency: order.currency || 'USD',
          status: 'pending',
          notes: body.paymentNote ? String(body.paymentNote) : 'Deposit requested upon confirmation',
        });
      }

      // Create 5 portal tracking stages if none exist
      const { count } = await supabase
        .from('order_tracking_stages')
        .select('id', { count: 'exact', head: true })
        .eq('order_id', id);

      if (!count || count === 0) {
        await supabase.from('order_tracking_stages').insert([
          { order_id: id, stage_name: 'order_received', stage_order: 1, status: 'completed', completed_at: nowIso },
          { order_id: id, stage_name: 'sample_approved', stage_order: 2, status: 'in_progress' },
          { order_id: id, stage_name: 'in_production', stage_order: 3, status: 'pending' },
          { order_id: id, stage_name: 'quality_check', stage_order: 4, status: 'pending' },
          { order_id: id, stage_name: 'shipped', stage_order: 5, status: 'pending' },
        ]);
      }

      await supabase.from('order_events').insert({
        order_id: id,
        actor_type: 'staff',
        event_type: 'confirmed',
        title: 'Order confirmed after material check',
        message: `Shipping quoted at $${shippingTotal.toFixed(2)}. Total: $${totalAmount.toFixed(2)}.`,
      });

      if (customerEmail) {
        await sendOrderConfirmedEmail({
          to: customerEmail,
          customerName,
          orderNumber: order.order_number,
          itemsTotal,
          shippingTotal,
          totalAmount,
          depositAmount,
        }).catch((e) => console.error('Confirm email failed:', e));
      }

      return NextResponse.json({ success: true, order_status: 'confirmed' });
    }

    if (action === 'hold') {
      const holdNote = String(body.holdNote || '').trim();
      if (!holdNote) {
        return NextResponse.json({ error: 'Please explain the alternative or material note.' }, { status: 400 });
      }
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const { error: updErr } = await supabase
        .from('orders')
        .update({
          order_status: 'awaiting_customer',
          hold_note: holdNote,
          hold_expires_at: expiresAt,
        })
        .eq('id', id);

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      await supabase.from('order_events').insert({
        order_id: id,
        actor_type: 'staff',
        event_type: 'awaiting_customer',
        title: 'Alternative suggested to customer',
        message: holdNote,
      });

      if (customerEmail) {
        await sendOrderActionNeededEmail({
          to: customerEmail,
          customerName,
          orderNumber: order.order_number,
          holdNote,
        }).catch((e) => console.error('Hold email failed:', e));
      }

      return NextResponse.json({ success: true, order_status: 'awaiting_customer' });
    }

    if (action === 'decline') {
      const reason = String(body.reason || '').trim();
      if (!reason) {
        return NextResponse.json({ error: 'Please provide a reason for declining.' }, { status: 400 });
      }

      const { error: updErr } = await supabase
        .from('orders')
        .update({
          order_status: 'rejected',
          rejection_reason: reason,
        })
        .eq('id', id);

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }

      await supabase.from('order_events').insert({
        order_id: id,
        actor_type: 'staff',
        event_type: 'rejected',
        title: 'Order request declined',
        message: reason,
      });

      if (customerEmail) {
        await sendOrderDeclinedEmail({
          to: customerEmail,
          customerName,
          orderNumber: order.order_number,
          reason,
        }).catch((e) => console.error('Decline email failed:', e));
      }

      return NextResponse.json({ success: true, order_status: 'rejected' });
    }

    if (action === 'record_payment_and_start') {
      const nowIso = new Date().toISOString();
      const paymentMethod = body.method ? String(body.method).trim() : 'Deferred / Direct';
      const paymentRef = body.referenceCode ? String(body.referenceCode).trim() : null;
      const amount = Number(body.amount || 0);

      if (amount > 0) {
        await supabase.from('order_payments').insert({
          order_id: id,
          milestone: order.order_type === 'sample' ? 'sample' : 'deposit',
          amount,
          currency: order.currency || 'USD',
          method: paymentMethod,
          reference_code: paymentRef,
          status: 'verified',
          recorded_at: nowIso,
          notes: body.notes ? String(body.notes) : 'Recorded in factory dashboard',
        });
      }

      // Update order status to in_production
      await supabase
        .from('orders')
        .update({
          order_status: 'in_production',
          payment_status: amount > 0 ? 'deposit_paid' : order.payment_status,
        })
        .eq('id', id);

      // Create live factory job if not already created for this order
      const { data: existingJob } = await supabase
        .from('jobs')
        .select('id, job_no')
        .eq('order_id', id)
        .maybeSingle();

      let jobNo = existingJob?.job_no;
      if (!existingJob) {
        const { data: newJob } = await supabase
          .from('jobs')
          .insert({
            order_id: id,
            user_id: order.user_id,
            party: order.profile?.company_name || customerName,
            client: customerName,
            order_date: nowIso.slice(0, 10),
            priority: order.order_type === 'sample' ? 'high' : 'normal',
            quotation_no: order.order_number,
            quotation_status: 'approved',
          })
          .select('id, job_no')
          .single();

        jobNo = newJob?.job_no;

        if (newJob && Array.isArray(order.items)) {
          for (const item of order.items) {
            await supabase.from('job_line_items').insert({
              job_id: newJob.id,
              style_name: item.design_title,
              fabric_type: item.fabric_name,
              color: item.colorway_name,
              total_qty: item.quantity,
              size_breakdown: item.size_breakdown,
            });
          }
        }
      }

      await supabase.from('order_events').insert({
        order_id: id,
        actor_type: 'staff',
        event_type: 'in_production',
        title: 'Production started',
        message: jobNo ? `Factory Job #${jobNo} created.` : 'Moved to production floor.',
      });

      if (customerEmail) {
        await sendPaymentReceivedProductionEmail({
          to: customerEmail,
          customerName,
          orderNumber: order.order_number,
          jobNo,
        }).catch((e) => console.error('Production started email failed:', e));
      }

      return NextResponse.json({ success: true, order_status: 'in_production', jobNo });
    }

    return NextResponse.json({ error: 'Unknown decision action' }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Decision failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
