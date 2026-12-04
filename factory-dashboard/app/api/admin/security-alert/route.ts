import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const userName = String(body.userName || 'Unknown Staff').trim();
    const userEmail = String(body.userEmail || 'unknown').trim();
    const userRole = String(body.userRole || 'unknown').trim();
    const pathname = String(body.pathname || '/').trim();

    const supabase = getAdminClient();
    await supabase.from('notifications').insert({
      target_role: 'owner',
      event_type: 'unauthorized_access_attempt',
      title: `Unauthorized Access Attempt: ${pathname}`,
      message: `${userName} (${userEmail}, role: ${userRole}) attempted to open restricted page ${pathname}.`,
      link: '/attendance-report/users',
      is_urgent: true,
      is_read: false,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to log security alert';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
