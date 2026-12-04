import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const GUEST_COOKIE_NAME = 'hr_guest_draft_token';
const NINETY_DAYS_SEC = 60 * 60 * 24 * 90;

export async function GET(req: NextRequest) {
  try {
    const designId = req.nextUrl.searchParams.get('designId');
    const cookieStore = await cookies();
    const guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();

    // Auto-claim guest drafts when logged in
    if (user && !user.is_anonymous && guestToken) {
      await admin
        .from('design_drafts')
        .update({ user_id: user.id })
        .eq('guest_token', guestToken)
        .is('user_id', null);
    }

    let query = admin
      .from('design_drafts')
      .select('*')
      .order('updated_at', { ascending: false });

    if (user && !user.is_anonymous) {
      query = query.eq('user_id', user.id);
    } else if (guestToken) {
      query = query.eq('guest_token', guestToken);
    } else {
      return NextResponse.json({ drafts: [] });
    }

    if (designId) {
      query = query.eq('design_id', designId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ drafts: data || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load drafts';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const designId = String(body.designId || '').trim();
    const designSlug = String(body.designSlug || '').trim();
    const title = String(body.title || 'Saved Design Draft').trim();
    const draftData = body.draftData || {};
    const draftId = body.draftId ? String(body.draftId) : null;

    if (!designId || !designSlug) {
      return NextResponse.json({ error: 'Design ID and slug are required' }, { status: 400 });
    }

    const cookieStore = await cookies();
    let guestToken = cookieStore.get(GUEST_COOKIE_NAME)?.value;
    let setNewCookie = false;
    if (!guestToken) {
      guestToken = crypto.randomUUID();
      setNewCookie = true;
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const isLoggedIn = Boolean(user && !user.is_anonymous);

    let savedDraft = null;
    if (draftId) {
      let upd = admin
        .from('design_drafts')
        .update({ title, draft_data: draftData, updated_at: nowIso })
        .eq('id', draftId);
      upd = isLoggedIn ? upd.eq('user_id', user!.id) : upd.eq('guest_token', guestToken);
      const { data } = await upd.select().single();
      savedDraft = data;
    }

    if (!savedDraft) {
      const { data, error } = await admin
        .from('design_drafts')
        .insert({
          user_id: isLoggedIn ? user!.id : null,
          guest_token: guestToken,
          design_id: designId,
          design_slug: designSlug,
          title,
          draft_data: draftData,
          updated_at: nowIso,
        })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      savedDraft = data;
    }

    const res = NextResponse.json({ draft: savedDraft });
    if (setNewCookie) {
      res.cookies.set(GUEST_COOKIE_NAME, guestToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: NINETY_DAYS_SEC,
      });
    }
    return res;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save draft';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
