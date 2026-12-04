ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_inquiries_sla_active
  ON public.inquiries(created_at DESC)
  WHERE first_response_at IS NULL;
