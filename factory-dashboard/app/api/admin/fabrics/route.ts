import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function GET() {
  try {
    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('fabrics')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ fabrics: data || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load fabrics';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Fabric name is required' }, { status: 400 });
    }

    const slug = body.slug ? toSlug(String(body.slug)) : toSlug(name);
    const gsm = body.gsm !== undefined && body.gsm !== null && body.gsm !== '' ? Number(body.gsm) : null;
    const composition = body.composition ? String(body.composition).trim() : null;
    const finish_notes = body.finish_notes ? String(body.finish_notes).trim() : null;
    const is_active = body.is_active !== undefined ? Boolean(body.is_active) : true;
    const sort_order = Number(body.sort_order ?? 0);

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('fabrics')
      .insert({
        name,
        slug,
        gsm,
        composition,
        finish_notes,
        is_active,
        sort_order,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ fabric: data }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create fabric';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Fabric id is required' }, { status: 400 });
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.slug !== undefined) updates.slug = toSlug(String(body.slug));
    if (body.gsm !== undefined) updates.gsm = body.gsm === '' || body.gsm === null ? null : Number(body.gsm);
    if (body.composition !== undefined) updates.composition = body.composition ? String(body.composition).trim() : null;
    if (body.finish_notes !== undefined) updates.finish_notes = body.finish_notes ? String(body.finish_notes).trim() : null;
    if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);
    if (body.sort_order !== undefined) updates.sort_order = Number(body.sort_order);

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('fabrics')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ fabric: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update fabric';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
