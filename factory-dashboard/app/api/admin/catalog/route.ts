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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const status = searchParams.get('status');
    const q = searchParams.get('q')?.trim().toLowerCase();

    const supabase = getAdminClient();
    let query = supabase
      .from('catalog_designs')
      .select(
        `
        *,
        tiers:design_price_tiers(*),
        colorways:design_colorways(*),
        fabrics:design_fabrics(*, fabric:fabrics(*))
      `
      )
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }
    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let designs = (data || []).map((d: any) => ({
      ...d,
      tiers: [...(d.tiers || [])].sort((a, b) => a.min_qty - b.min_qty),
      colorways: [...(d.colorways || [])].sort((a, b) => a.sort_order - b.sort_order),
    }));

    if (q) {
      designs = designs.filter(
        (d: any) =>
          d.title?.toLowerCase().includes(q) ||
          d.sku?.toLowerCase().includes(q) ||
          d.subcategory?.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ designs });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load catalog designs';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = String(body.title || '').trim();
    const sku = String(body.sku || '').trim().toUpperCase();
    const category = String(body.category || '').trim();
    const subcategory = String(body.subcategory || '').trim();
    const front_image_url = String(body.front_image_url || '').trim();

    if (!title || !sku || !category || !subcategory || !front_image_url) {
      return NextResponse.json(
        { error: 'Title, SKU, category, subcategory, and front image are required' },
        { status: 400 }
      );
    }

    const slug = body.slug ? toSlug(String(body.slug)) : `${toSlug(title)}-${toSlug(sku)}`;
    const supabase = getAdminClient();

    const { data: design, error: insertError } = await supabase
      .from('catalog_designs')
      .insert({
        slug,
        title,
        sku,
        category,
        subcategory,
        short_description: body.short_description ? String(body.short_description).trim() : null,
        description: body.description ? String(body.description).trim() : null,
        front_image_url,
        back_image_url: body.back_image_url ? String(body.back_image_url).trim() : null,
        detail_image_urls: Array.isArray(body.detail_image_urls) ? body.detail_image_urls : [],
        moq: Number(body.moq || 15),
        sample_price:
          body.sample_price !== undefined && body.sample_price !== null && body.sample_price !== ''
            ? Number(body.sample_price)
            : null,
        lead_time_min_days: Number(body.lead_time_min_days || 10),
        lead_time_max_days: Number(body.lead_time_max_days || 14),
        allow_logo_upload: body.allow_logo_upload !== undefined ? Boolean(body.allow_logo_upload) : true,
        allow_roster_input: body.allow_roster_input !== undefined ? Boolean(body.allow_roster_input) : true,
        allow_color_custom: body.allow_color_custom !== undefined ? Boolean(body.allow_color_custom) : true,
        collar_options: Array.isArray(body.collar_options) ? body.collar_options : [],
        customization_schema: body.customization_schema || undefined,
        status: ['draft', 'active', 'archived'].includes(body.status) ? body.status : 'draft',
        sort_order: Number(body.sort_order || 0),
      })
      .select()
      .single();

    if (insertError || !design) {
      return NextResponse.json({ error: insertError?.message || 'Insert failed' }, { status: 400 });
    }

    // Insert price tiers
    if (Array.isArray(body.tiers) && body.tiers.length > 0) {
      const tiersPayload = body.tiers.map((t: any, idx: number) => ({
        design_id: design.id,
        min_qty: Number(t.min_qty),
        max_qty: t.max_qty !== undefined && t.max_qty !== null && t.max_qty !== '' ? Number(t.max_qty) : null,
        unit_price: Number(t.unit_price),
        sort_order: idx,
      }));
      await supabase.from('design_price_tiers').insert(tiersPayload);
    }

    // Insert colorways
    if (Array.isArray(body.colorways) && body.colorways.length > 0) {
      const colorPayload = body.colorways.map((c: any, idx: number) => ({
        design_id: design.id,
        name: String(c.name || 'Standard').trim(),
        hex_primary: String(c.hex_primary || '#111827').trim(),
        hex_secondary: c.hex_secondary ? String(c.hex_secondary).trim() : null,
        preview_image_url: c.preview_image_url ? String(c.preview_image_url).trim() : null,
        sort_order: idx,
      }));
      await supabase.from('design_colorways').insert(colorPayload);
    }

    // Insert allowed fabrics
    if (Array.isArray(body.fabrics) && body.fabrics.length > 0) {
      const fabricsPayload = body.fabrics.map((f: any, idx: number) => ({
        design_id: design.id,
        fabric_id: String(f.fabric_id),
        price_delta: Number(f.price_delta || 0),
        is_default: Boolean(f.is_default ?? idx === 0),
      }));
      await supabase.from('design_fabrics').insert(fabricsPayload);
    }

    return NextResponse.json({ design }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create catalog design';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
