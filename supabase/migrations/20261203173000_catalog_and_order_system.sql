-- Pre-Made 2D Apparel Catalog & Two-Stage Order System

-- 1. Fabrics Library
CREATE TABLE IF NOT EXISTS public.fabrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  gsm INTEGER,
  composition TEXT,
  finish_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Catalog Designs (2D Pre-Made Apparel Products)
CREATE TABLE IF NOT EXISTS public.catalog_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  short_description TEXT,
  description TEXT,
  front_image_url TEXT NOT NULL,
  back_image_url TEXT,
  detail_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  moq INTEGER NOT NULL DEFAULT 10,
  sample_price NUMERIC(10,2),
  lead_time_min_days INTEGER NOT NULL DEFAULT 14,
  lead_time_max_days INTEGER NOT NULL DEFAULT 21,
  allow_logo_upload BOOLEAN NOT NULL DEFAULT true,
  allow_roster_input BOOLEAN NOT NULL DEFAULT true,
  allow_color_custom BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Design Price Tiers
CREATE TABLE IF NOT EXISTS public.design_price_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.catalog_designs(id) ON DELETE CASCADE,
  min_qty INTEGER NOT NULL,
  max_qty INTEGER,
  unit_price NUMERIC(10,2) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 4. Design Colorways
CREATE TABLE IF NOT EXISTS public.design_colorways (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  design_id UUID NOT NULL REFERENCES public.catalog_designs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hex_primary TEXT NOT NULL,
  hex_secondary TEXT,
  preview_image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 5. Design Allowed Fabrics (Many-to-Many)
CREATE TABLE IF NOT EXISTS public.design_fabrics (
  design_id UUID NOT NULL REFERENCES public.catalog_designs(id) ON DELETE CASCADE,
  fabric_id UUID NOT NULL REFERENCES public.fabrics(id) ON DELETE CASCADE,
  price_delta NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (design_id, fabric_id)
);

-- 6. Extend public.orders for Two-Stage Lifecycle & Deferred Payment Hooks
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders
  ALTER COLUMN order_status SET DEFAULT 'pending_approval';
ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_status_check CHECK (
    order_status IN (
      'pending_approval',
      'awaiting_customer',
      'confirmed',
      'in_production',
      'completed',
      'rejected',
      'cancelled'
    )
  );

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_source TEXT NOT NULL DEFAULT 'custom_quote'
    CHECK (order_source IN ('custom_quote', 'catalog_design')),
  ADD COLUMN IF NOT EXISTS order_type TEXT NOT NULL DEFAULT 'bulk'
    CHECK (order_type IN ('bulk', 'sample')),
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS items_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shipping_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'deposit_requested', 'deposit_paid', 'balance_requested', 'paid', 'refunded')),
  ADD COLUMN IF NOT EXISTS approved_by UUID,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS hold_note TEXT,
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;

-- 7. Order Items (Normalized Line Items)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  design_id UUID REFERENCES public.catalog_designs(id) ON DELETE SET NULL,
  design_title TEXT NOT NULL,
  design_sku TEXT,
  colorway_id UUID REFERENCES public.design_colorways(id) ON DELETE SET NULL,
  colorway_name TEXT,
  fabric_id UUID REFERENCES public.fabrics(id) ON DELETE SET NULL,
  fabric_name TEXT,
  size_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  quantity INTEGER NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  line_total NUMERIC(12,2) NOT NULL,
  logo_url TEXT,
  customization_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Order Roster Entries (Normalized Player Names & Numbers)
CREATE TABLE IF NOT EXISTS public.order_roster_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  player_name TEXT,
  player_number TEXT,
  size TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Order Payments (Deferred Payment Milestones Hook)
CREATE TABLE IF NOT EXISTS public.order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  milestone TEXT NOT NULL CHECK (milestone IN ('deposit', 'balance', 'sample', 'refund')),
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  method TEXT,
  reference_code TEXT,
  proof_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'refunded')),
  notes TEXT,
  recorded_by UUID,
  recorded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Order Events (Audit Trail)
CREATE TABLE IF NOT EXISTS public.order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'staff', 'system')),
  actor_id UUID,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_catalog_designs_cat_status ON public.catalog_designs(category, subcategory, status, sort_order);
CREATE INDEX IF NOT EXISTS idx_design_price_tiers_design ON public.design_price_tiers(design_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_design_colorways_design ON public.design_colorways(design_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders(order_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_roster_item ON public.order_roster_entries(order_item_id);
CREATE INDEX IF NOT EXISTS idx_order_payments_order ON public.order_payments(order_id);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.fabrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_price_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_colorways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_fabrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_roster_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Active Catalog
DROP POLICY IF EXISTS "Public can view active fabrics" ON public.fabrics;
CREATE POLICY "Public can view active fabrics" ON public.fabrics
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Public can view active catalog designs" ON public.catalog_designs;
CREATE POLICY "Public can view active catalog designs" ON public.catalog_designs
  FOR SELECT USING (status = 'active');

DROP POLICY IF EXISTS "Public can view active design price tiers" ON public.design_price_tiers;
CREATE POLICY "Public can view active design price tiers" ON public.design_price_tiers
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.catalog_designs d WHERE d.id = design_id AND d.status = 'active'));

DROP POLICY IF EXISTS "Public can view active design colorways" ON public.design_colorways;
CREATE POLICY "Public can view active design colorways" ON public.design_colorways
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.catalog_designs d WHERE d.id = design_id AND d.status = 'active'));

DROP POLICY IF EXISTS "Public can view active design fabrics" ON public.design_fabrics;
CREATE POLICY "Public can view active design fabrics" ON public.design_fabrics
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.catalog_designs d WHERE d.id = design_id AND d.status = 'active'));

-- Customer Policies for Orders Sub-tables
DROP POLICY IF EXISTS "Users can view own order items" ON public.order_items;
CREATE POLICY "Users can view own order items" ON public.order_items
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can view own order roster entries" ON public.order_roster_entries;
CREATE POLICY "Users can view own order roster entries" ON public.order_roster_entries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.order_items oi
      JOIN public.orders o ON o.id = oi.order_id
      WHERE oi.id = order_item_id AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can view own order payments" ON public.order_payments;
CREATE POLICY "Users can view own order payments" ON public.order_payments
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can view own order events" ON public.order_events;
CREATE POLICY "Users can view own order events" ON public.order_events
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));

-- Seed Initial Fabrics from data/materials.ts
INSERT INTO public.fabrics (name, slug, gsm, composition, finish_notes, is_active, sort_order)
VALUES
  ('AeroVent Performance Micro-Mesh', 'aerovent-micro-mesh', 145, '88% Recycled Polyester, 12% Spandex', 'Ultra-lightweight micro-pinhole mesh for matchday jerseys and hot-climate kits.', true, 1),
  ('DuraFit Interlock Knit', 'durafit-interlock', 180, '100% High-Tenacity Filament Polyester', 'Smooth, scratch-resistant interlock knit ideal for sublimated team jerseys.', true, 2),
  ('PowerFlex Compression Matrix', 'powerflex-compression', 240, '78% Polyamide (Nylon 6.6), 22% Elastane', '4-way compression knit for rashguards, athletic tights, and base layers.', true, 3),
  ('Vanguard Technical Pique', 'vanguard-technical-pique', 210, '65% Ringspun Combed Cotton, 35% Poly-Coolmax', 'Honeycomb pique weave for corporate polos and staff uniforms.', true, 4),
  ('StormTech Micro-Grid Fleece', 'stormtech-micro-fleece', 290, '95% Polyester, 5% Spandex brushed back', 'Brushed thermal fleece for warmup jackets, tracksuits, and hoodies.', true, 5),
  ('OceanThread Eco-Performance', 'oceanthread-eco', 165, '100% GRS-Certified Recycled Post-Consumer Poly', 'Certified recycled filament knit with identical tensile performance to virgin poly.', true, 6)
ON CONFLICT (slug) DO NOTHING;
