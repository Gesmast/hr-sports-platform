import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const response = String(body.response || '');

    if (!['accept', 'decline'].includes(response)) {
      return NextResponse.json({ error: 'Invalid response' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.is_anonymous) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: order, error: fetchErr } = await admin
      .from('orders')
      .select('id, order_number, user_id, order_status')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (fetchErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.order_status !== 'awaiting_customer') {
      return NextResponse.json(
        { error: 'This order is no longer awaiting your response.' },
        { status: 400 }
      );
    }

    const nextStatus = response === 'accept' ? 'pending_approval' : 'cancelled';

    const { error: updErr } = await admin
      .from('orders')
      .update({
        order_status: nextStatus,
        hold_expires_at: null,
      })
      .eq('id', order.id);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await admin.from('order_events').insert({
      order_id: order.id,
      actor_type: 'customer',
      actor_id: user.id,
      event_type: response === 'accept' ? 'customer_accepted_alternative' : 'customer_declined_alternative',
      title: response === 'accept' ? 'Customer accepted alternative' : 'Customer declined alternative',
      message: body.note ? String(body.note) : null,
    });

    await admin.from('notifications').insert([
      {
        target_role: 'owner',
        type: 'catalog_order',
        title: `Customer ${response === 'accept' ? 'Accepted' : 'Declined'} #${order.order_number}`,
        message: `Order #${order.order_number} moved to ${nextStatus}.`,
        link: '/orders/pending',
        is_read: false,
      },
      {
        target_role: 'hamza',
        type: 'catalog_order',
        title: `Customer ${response === 'accept' ? 'Accepted' : 'Declined'} #${order.order_number}`,
        message: `Order #${order.order_number} moved to ${nextStatus}.`,
        link: '/orders/pending',
        is_read: false,
      },
    ]);

    return NextResponse.json({ success: true, order_status: nextStatus });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to record response';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
