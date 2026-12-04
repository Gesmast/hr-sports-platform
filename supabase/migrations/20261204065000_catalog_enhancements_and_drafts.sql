-- Add collar_options and customization_schema to catalog_designs
ALTER TABLE public.catalog_designs
  ADD COLUMN IF NOT EXISTS collar_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS customization_schema JSONB NOT NULL DEFAULT '{
    "logoSlots": ["Club / Company Logo", "Sponsor Logo", "Right Sleeve", "Left Sleeve"],
    "enableNameStyle": true,
    "enableNumberStyle": true,
    "enableTeamName": true,
    "allowedFonts": ["Athletic Block", "Slam Dunk", "Varsity", "Classic Serif", "Modern Sans", "Bold Condensed"],
    "allowedTextColors": [
      {"name": "White", "hex": "#FFFFFF"},
      {"name": "Black", "hex": "#111827"},
      {"name": "Gold", "hex": "#F59E0B"},
      {"name": "Royal Blue", "hex": "#1E40AF"},
      {"name": "Crimson", "hex": "#DC2626"}
    ]
  }'::jsonb;

-- Add collar_name and customization_details to order_items
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS collar_name TEXT,
  ADD COLUMN IF NOT EXISTS customization_details JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Persistent Design Drafts for both Guests (guest_token) and Logged-In Users (user_id)
CREATE TABLE IF NOT EXISTS public.design_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  guest_token TEXT,
  design_id UUID NOT NULL REFERENCES public.catalog_designs(id) ON DELETE CASCADE,
  design_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  draft_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_design_drafts_user ON public.design_drafts(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_design_drafts_guest ON public.design_drafts(guest_token, updated_at DESC);

ALTER TABLE public.design_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own design drafts" ON public.design_drafts;
CREATE POLICY "Users can manage own design drafts" ON public.design_drafts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
