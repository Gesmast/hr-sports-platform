import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const GUEST_COOKIE_NAME = 'hr_guest_draft_token';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cookieStore = await cookies();
    const guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    let del = admin.from('design_drafts').delete().eq('id', id);

    if (user && !user.is_anonymous) {
      del = del.eq('user_id', user.id);
    } else if (guestToken) {
      del = del.eq('guest_token', guestToken);
    } else {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { error } = await del;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to delete draft';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
