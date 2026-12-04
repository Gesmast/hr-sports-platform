import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getAdminClient();

    const { data, error } = await supabase
      .from('catalog_designs')
      .select(
        `
        *,
        tiers:design_price_tiers(*),
        colorways:design_colorways(*),
        fabrics:design_fabrics(*, fabric:fabrics(*))
      `
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || 'Not found' }, { status: 404 });
    }

    return NextResponse.json({ design: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load design';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const supabase = getAdminClient();

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    const scalarFields = [
      'title',
      'slug',
      'sku',
      'category',
      'subcategory',
      'short_description',
      'description',
      'front_image_url',
      'back_image_url',
      'detail_image_urls',
      'moq',
      'sample_price',
      'lead_time_min_days',
      'lead_time_max_days',
      'allow_logo_upload',
      'allow_roster_input',
      'allow_color_custom',
      'collar_options',
      'customization_schema',
      'status',
      'sort_order',
    ];

    for (const key of scalarFields) {
      if (body[key] !== undefined) {
        if (key === 'sample_price') {
          updates[key] = body[key] === '' || body[key] === null ? null : Number(body[key]);
        } else if (['moq', 'lead_time_min_days', 'lead_time_max_days', 'sort_order'].includes(key)) {
          updates[key] = Number(body[key]);
        } else {
          updates[key] = body[key];
        }
      }
    }

    const { data: design, error } = await supabase
      .from('catalog_designs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (Array.isArray(body.tiers)) {
      await supabase.from('design_price_tiers').delete().eq('design_id', id);
      if (body.tiers.length > 0) {
        await supabase.from('design_price_tiers').insert(
          body.tiers.map((t: any, idx: number) => ({
            design_id: id,
            min_qty: Number(t.min_qty),
            max_qty: t.max_qty !== undefined && t.max_qty !== null && t.max_qty !== '' ? Number(t.max_qty) : null,
            unit_price: Number(t.unit_price),
            sort_order: idx,
          }))
        );
      }
    }

    if (Array.isArray(body.colorways)) {
      await supabase.from('design_colorways').delete().eq('design_id', id);
      if (body.colorways.length > 0) {
        await supabase.from('design_colorways').insert(
          body.colorways.map((c: any, idx: number) => ({
            design_id: id,
            name: String(c.name || 'Standard').trim(),
            hex_primary: String(c.hex_primary || '#111827').trim(),
            hex_secondary: c.hex_secondary ? String(c.hex_secondary).trim() : null,
            preview_image_url: c.preview_image_url ? String(c.preview_image_url).trim() : null,
            sort_order: idx,
          }))
        );
      }
    }

    if (Array.isArray(body.fabrics)) {
      await supabase.from('design_fabrics').delete().eq('design_id', id);
      if (body.fabrics.length > 0) {
        await supabase.from('design_fabrics').insert(
          body.fabrics.map((f: any, idx: number) => ({
            design_id: id,
            fabric_id: String(f.fabric_id),
            price_delta: Number(f.price_delta || 0),
            is_default: Boolean(f.is_default ?? idx === 0),
          }))
        );
      }
    }

    return NextResponse.json({ design });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update design';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getAdminClient();

    const { error } = await supabase
      .from('catalog_designs')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to archive design';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
