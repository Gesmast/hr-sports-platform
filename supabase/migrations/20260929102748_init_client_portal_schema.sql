-- 1. Helper function for Company Portal / Admin role check
CREATE OR REPLACE FUNCTION public.is_company_or_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('company', 'admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  company_name TEXT,
  phone TEXT,
  shipping_address JSONB DEFAULT '{}'::jsonb,
  role TEXT DEFAULT 'client' CHECK (role IN ('client', 'company', 'admin')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Trigger on auth.users for automatic profile creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, company_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'company_name', '')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Inquiries Table
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  garment_type TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  fabric_spec TEXT,
  target_price NUMERIC(10,2),
  custom_spec_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'quoted', 'expired', 'converted', 'past_inactive')
  ),
  pdf_url TEXT,
  inquiry_metadata JSONB DEFAULT '{}'::jsonb,
  last_activity_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Inquiry Attachments Table
CREATE TABLE IF NOT EXISTS public.inquiry_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT,
  storage_path TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'inquiry-attachments',
  file_category TEXT CHECK (
    file_category IN ('tech_pack', 'spec_sheet', 'size_chart', 'vector_artwork', 'inspiration_image', 'other')
  ),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Inquiry Messages Table
CREATE TABLE IF NOT EXISTS public.inquiry_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('client', 'company')),
  message_content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Quotes Table
CREATE TABLE IF NOT EXISTS public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID NOT NULL REFERENCES public.inquiries(id) ON DELETE CASCADE,
  quote_number TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  moq INTEGER NOT NULL,
  lead_time TEXT NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'expired', 'superseded', 'accepted')
  ),
  terms_notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Quote Price Tiers Table
CREATE TABLE IF NOT EXISTS public.quote_price_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  min_quantity INTEGER NOT NULL,
  max_quantity INTEGER,
  unit_price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
  quote_id UUID REFERENCES public.quotes(id) ON DELETE RESTRICT,
  order_status TEXT NOT NULL DEFAULT 'in_production' CHECK (
    order_status IN ('in_production', 'completed', 'cancelled')
  ),
  total_quantity INTEGER NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  total_amount NUMERIC(10,2) NOT NULL,
  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  spec_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  pdf_url TEXT,
  tracking_carrier TEXT,
  tracking_number TEXT,
  shipped_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Order Tracking Stages Table
CREATE TABLE IF NOT EXISTS public.order_tracking_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  stage_index INTEGER NOT NULL CHECK (stage_index BETWEEN 1 AND 5),
  stage_key TEXT NOT NULL CHECK (
    stage_key IN ('order_confirmed', 'fabric_cutting', 'printing_assembly', 'quality_packing', 'shipped')
  ),
  stage_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'complete')),
  reached_at TIMESTAMPTZ,
  images JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  tracking_number TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_inquiries_user_id ON public.inquiries(user_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON public.inquiries(status);
CREATE INDEX IF NOT EXISTS idx_inquiries_created_at ON public.inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiry_attachments_inquiry_id ON public.inquiry_attachments(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_inquiry_messages_inquiry_id ON public.inquiry_messages(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_quotes_inquiry_id ON public.quotes(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status ON public.quotes(status);
CREATE INDEX IF NOT EXISTS idx_quote_price_tiers_quote_id ON public.quote_price_tiers(quote_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_order_status ON public.orders(order_status);
CREATE INDEX IF NOT EXISTS idx_order_tracking_stages_order_id ON public.order_tracking_stages(order_id);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiry_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_price_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_tracking_stages ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users view own inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Users insert own inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Users update own inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Users view own inquiry attachments" ON public.inquiry_attachments;
DROP POLICY IF EXISTS "Users insert attachments to own inquiry" ON public.inquiry_attachments;
DROP POLICY IF EXISTS "Users view messages in own inquiry" ON public.inquiry_messages;
DROP POLICY IF EXISTS "Users insert messages in own inquiry" ON public.inquiry_messages;
DROP POLICY IF EXISTS "Users view quotes for own inquiry" ON public.quotes;
DROP POLICY IF EXISTS "Company can manage quotes" ON public.quotes;
DROP POLICY IF EXISTS "Users view price tiers for own quotes" ON public.quote_price_tiers;
DROP POLICY IF EXISTS "Company can manage price tiers" ON public.quote_price_tiers;
DROP POLICY IF EXISTS "Users view own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can create order via conversion" ON public.orders;
DROP POLICY IF EXISTS "Company can update orders" ON public.orders;
DROP POLICY IF EXISTS "Users view tracking for own orders" ON public.order_tracking_stages;
DROP POLICY IF EXISTS "Company can update tracking stages" ON public.order_tracking_stages;

-- Create Policies
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_company_or_admin());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_company_or_admin());

CREATE POLICY "Users view own inquiries" ON public.inquiries FOR SELECT USING (auth.uid() = user_id OR public.is_company_or_admin());
CREATE POLICY "Users insert own inquiries" ON public.inquiries FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_company_or_admin());
CREATE POLICY "Users update own inquiries" ON public.inquiries FOR UPDATE USING (auth.uid() = user_id OR public.is_company_or_admin());

CREATE POLICY "Users view own inquiry attachments" ON public.inquiry_attachments FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid()) OR public.is_company_or_admin()
);
CREATE POLICY "Users insert attachments to own inquiry" ON public.inquiry_attachments FOR INSERT WITH CHECK (
  auth.uid() = uploaded_by AND (
    EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid()) OR public.is_company_or_admin()
  )
);

CREATE POLICY "Users view messages in own inquiry" ON public.inquiry_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid()) OR public.is_company_or_admin()
);
CREATE POLICY "Users insert messages in own inquiry" ON public.inquiry_messages FOR INSERT WITH CHECK (
  auth.uid() = sender_id AND (
    EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid()) OR public.is_company_or_admin()
  )
);

CREATE POLICY "Users view quotes for own inquiry" ON public.quotes FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid()) OR public.is_company_or_admin()
);
CREATE POLICY "Company can manage quotes" ON public.quotes FOR ALL USING (public.is_company_or_admin());

CREATE POLICY "Users view price tiers for own quotes" ON public.quote_price_tiers FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.quotes q
    JOIN public.inquiries i ON i.id = q.inquiry_id
    WHERE q.id = quote_id AND (i.user_id = auth.uid() OR public.is_company_or_admin())
  )
);
CREATE POLICY "Company can manage price tiers" ON public.quote_price_tiers FOR ALL USING (public.is_company_or_admin());

CREATE POLICY "Users view own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id OR public.is_company_or_admin());
CREATE POLICY "Users can create order via conversion" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id OR public.is_company_or_admin());
CREATE POLICY "Company can update orders" ON public.orders FOR UPDATE USING (public.is_company_or_admin());

CREATE POLICY "Users view tracking for own orders" ON public.order_tracking_stages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE id = order_id AND user_id = auth.uid()) OR public.is_company_or_admin()
);
CREATE POLICY "Company can update tracking stages" ON public.order_tracking_stages FOR ALL USING (public.is_company_or_admin());
