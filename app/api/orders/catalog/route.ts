import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { sendOrderRequestReceivedEmail } from '@/lib/email/templates/catalog-orders';

export const dynamic = 'force-dynamic';

const RosterRowSchema = z.object({
  player_name: z.string().optional().nullable(),
  player_number: z.string().optional().nullable(),
  size: z.string().min(1),
  notes: z.string().optional().nullable(),
});

const CatalogOrderSchema = z.object({
  designId: z.string().uuid(),
  colorwayId: z.string().uuid().optional().nullable(),
  fabricId: z.string().uuid().optional().nullable(),
  collarName: z.string().max(120).optional().nullable(),
  sizeBreakdown: z.record(z.string(), z.number().int().min(0)),
  rosterEntries: z.array(RosterRowSchema).optional().default([]),
  logoUrl: z.string().optional().nullable(),
  customizationDetails: z.record(z.string(), z.unknown()).optional().default({}),
  customizationNotes: z.string().max(2000).optional().nullable(),
  shippingAddress: z.object({
    fullName: z.string().min(2),
    company: z.string().optional().default(''),
    email: z.string().email().optional(),
    phone: z.string().min(5),
    street: z.string().min(3),
    city: z.string().min(2),
    state: z.string().optional().default(''),
    postalCode: z.string().optional().default(''),
    country: z.string().min(2),
  }),
  turnstileToken: z.string().optional(),
});

function resolveTierPrice(
  tiers: Array<{ min_qty: number; max_qty: number | null; unit_price: number }>,
  quantity: number
): number {
  const sorted = [...tiers].sort((a, b) => a.min_qty - b.min_qty);
  for (const t of sorted) {
    if (quantity >= t.min_qty && (t.max_qty === null || quantity <= t.max_qty)) {
      return Number(t.unit_price);
    }
  }
  if (sorted.length === 0) return 0;
  if (quantity < sorted[0].min_qty) return Number(sorted[0].unit_price);
  return Number(sorted[sorted.length - 1].unit_price);
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || user.is_anonymous) {
      return NextResponse.json(
        { error: 'Please sign in to submit your order request.' },
        { status: 401 }
      );
    }

    const rawBody = await req.json();
    const parsed = CatalogOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid order details', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Optional Turnstile verification when configured
    if (process.env.TURNSTILE_SECRET_KEY) {
      if (!input.turnstileToken) {
        return NextResponse.json({ error: 'Security check required' }, { status: 400 });
      }
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: process.env.TURNSTILE_SECRET_KEY,
          response: input.turnstileToken,
        }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyJson.success) {
        return NextResponse.json({ error: 'Security verification failed' }, { status: 403 });
      }
    }

    const admin = createAdminClient();

    // Load active design + tiers + colorways + fabrics
    const { data: design, error: designErr } = await admin
      .from('catalog_designs')
      .select(
        `
        *,
        tiers:design_price_tiers(*),
        colorways:design_colorways(*),
        fabrics:design_fabrics(*, fabric:fabrics(*))
      `
      )
      .eq('id', input.designId)
      .eq('status', 'active')
      .single();

    if (designErr || !design) {
      return NextResponse.json({ error: 'Design is not available for ordering.' }, { status: 404 });
    }

    // Derive final size breakdown from roster if provided, else sizeBreakdown
    const finalSizes: Record<string, number> = {};
    if (input.rosterEntries.length > 0) {
      for (const row of input.rosterEntries) {
        const s = row.size.trim().toUpperCase();
        finalSizes[s] = (finalSizes[s] || 0) + 1;
      }
    } else {
      for (const [k, v] of Object.entries(input.sizeBreakdown)) {
        if (v > 0) finalSizes[k.toUpperCase()] = v;
      }
    }

    const totalQty = Object.values(finalSizes).reduce((sum, n) => sum + n, 0);
    if (totalQty <= 0) {
      return NextResponse.json({ error: 'Please select at least 1 piece.' }, { status: 400 });
    }

    const colorway =
      (design.colorways || []).find((c: any) => c.id === input.colorwayId) ||
      (design.colorways || [])[0] ||
      null;

    const fabricLink =
      (design.fabrics || []).find((f: any) => f.fabric_id === input.fabricId) ||
      (design.fabrics || []).find((f: any) => f.is_default) ||
      (design.fabrics || [])[0] ||
      null;

    const fabricDelta = Number(fabricLink?.price_delta || 0);
    const collarOptions = Array.isArray(design.collar_options) ? design.collar_options : [];
    const matchedCollar = input.collarName
      ? collarOptions.find((c: any) => c.name === input.collarName)
      : collarOptions[0] || null;
    const collarDelta = Number(matchedCollar?.price_delta || 0);

    const orderType: 'bulk' | 'sample' = totalQty < Number(design.moq || 15) ? 'sample' : 'bulk';

    const baseUnitPrice =
      orderType === 'sample' && design.sample_price !== null && design.sample_price !== undefined
        ? Number(design.sample_price)
        : resolveTierPrice(design.tiers || [], totalQty);

    const unitPrice = Math.max(0, Number((baseUnitPrice + fabricDelta + collarDelta).toFixed(2)));
    const itemsTotal = Number((unitPrice * totalQty).toFixed(2));

    // Ensure profile exists
    await admin.from('profiles').upsert(
      {
        id: user.id,
        email: user.email || input.shippingAddress.email || '',
        full_name: input.shippingAddress.fullName,
        company_name: input.shippingAddress.company || null,
        phone: input.shippingAddress.phone,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );

    const year = new Date().getFullYear();
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const orderNumber = `ORD-${year}-${suffix}`;

    const { data: order, error: orderErr } = await admin
      .from('orders')
      .insert({
        order_number: orderNumber,
        user_id: user.id,
        order_status: 'pending_approval',
        order_source: 'catalog_design',
        order_type: orderType,
        currency: 'USD',
        total_quantity: totalQty,
        unit_price: unitPrice,
        items_total: itemsTotal,
        shipping_total: 0,
        total_amount: itemsTotal,
        payment_status: 'unpaid',
        shipping_address: input.shippingAddress,
        spec_summary: {
          design_id: design.id,
          design_title: design.title,
          design_sku: design.sku,
          colorway_name: colorway?.name || 'Standard',
          fabric_name: fabricLink?.fabric?.name || 'Standard Fabric',
          collar_name: matchedCollar?.name || null,
          sizes: finalSizes,
          order_type: orderType,
          customization_details: input.customizationDetails || {},
        },
      })
      .select()
      .single();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: orderErr?.message || 'Could not create order request.' },
        { status: 500 }
      );
    }

    const { data: orderItem } = await admin
      .from('order_items')
      .insert({
        order_id: order.id,
        design_id: design.id,
        design_title: design.title,
        design_sku: design.sku,
        colorway_id: colorway?.id || null,
        colorway_name: colorway?.name || 'Standard',
        fabric_id: fabricLink?.fabric_id || null,
        fabric_name: fabricLink?.fabric?.name || 'Standard Fabric',
        collar_name: matchedCollar?.name || null,
        size_breakdown: finalSizes,
        quantity: totalQty,
        unit_price: unitPrice,
        line_total: itemsTotal,
        logo_url: input.logoUrl || null,
        customization_details: input.customizationDetails || {},
        customization_notes: input.customizationNotes || null,
      })
      .select()
      .single();

    if (orderItem && input.rosterEntries.length > 0) {
      await admin.from('order_roster_entries').insert(
        input.rosterEntries.map((r) => ({
          order_item_id: orderItem.id,
          player_name: r.player_name || null,
          player_number: r.player_number || null,
          size: r.size.trim().toUpperCase(),
          notes: r.notes || null,
        }))
      );
    }

    await admin.from('order_events').insert({
      order_id: order.id,
      actor_type: 'customer',
      actor_id: user.id,
      event_type: 'submitted',
      title: 'Order request received',
      message: `${totalQty} pcs (${orderType}) submitted for material availability check.`,
    });

    // Notify factory roles
    const notifTitle = `New Catalog Order Request #${orderNumber}`;
    const notifMsg = `${design.title} (${totalQty} pcs, ${orderType}) from ${input.shippingAddress.fullName} is pending material check.`;
    await admin.from('notifications').insert([
      {
        target_role: 'owner',
        type: 'catalog_order',
        title: notifTitle,
        message: notifMsg,
        link: '/orders/pending',
        is_read: false,
      },
      {
        target_role: 'hamza',
        type: 'catalog_order',
        title: notifTitle,
        message: notifMsg,
        link: '/orders/pending',
        is_read: false,
      },
    ]);

    const recipientEmail = user.email || input.shippingAddress.email;
    if (recipientEmail) {
      await sendOrderRequestReceivedEmail({
        to: recipientEmail,
        customerName: input.shippingAddress.fullName,
        orderNumber,
        designTitle: design.title,
        designSku: design.sku,
        colorwayName: colorway?.name || 'Standard',
        fabricName: fabricLink?.fabric?.name || 'Standard Fabric',
        quantity: totalQty,
        orderType,
        itemsTotal,
      }).catch((e) => console.error('Order received email failed:', e));
    }

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.order_number,
      orderStatus: order.order_status,
      orderType,
      unitPrice,
      itemsTotal,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Order submission failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
