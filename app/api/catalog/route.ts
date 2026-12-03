import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const subcategory = searchParams.get('subcategory');

    const supabase = await createClient();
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
      .eq('status', 'active')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (category) query = query.eq('category', category);
    if (subcategory) query = query.eq('subcategory', subcategory);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const designs = (data || []).map((d: any) => ({
      ...d,
      tiers: [...(d.tiers || [])].sort((a, b) => a.min_qty - b.min_qty),
      colorways: [...(d.colorways || [])].sort((a, b) => a.sort_order - b.sort_order),
    }));

    return NextResponse.json({ designs });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load catalog';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
