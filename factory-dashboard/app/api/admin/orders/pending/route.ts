import { NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = getAdminClient();

    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        *,
        profile:profiles(id, full_name, email, company_name, phone),
        items:order_items(*, roster:order_roster_entries(*)),
        payments:order_payments(*),
        events:order_events(*)
      `
      )
      .in('order_status', ['pending_approval', 'awaiting_customer', 'confirmed'])
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ orders: data || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load pending orders';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
