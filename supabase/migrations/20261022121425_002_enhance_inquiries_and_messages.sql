-- 1. Enhance inquiries table with operational & workflow tracking columns
ALTER TABLE public.inquiries
  ADD COLUMN IF NOT EXISTS client_party TEXT,
  ADD COLUMN IF NOT EXISTS club_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS assigned_designer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_accounts_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS first_response_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS response_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_customer_message_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_staff_message_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_first_response_met BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS client_approval_unlocked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS design_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS designer_handover_notes TEXT,
  ADD COLUMN IF NOT EXISTS quote_expires_at TIMESTAMPTZ;

-- 2. Update status constraint for inquiries
ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_status_check;
ALTER TABLE public.inquiries ADD CONSTRAINT inquiries_status_check CHECK (
  status IN (
    'pending', 'in_design', 'design_approved',
    'quoted', 'quote_expired', 'expired', 'converted',
    'past_inactive', 'rejected'
  )
);

-- 3. Indexes for inquiries
CREATE INDEX IF NOT EXISTS idx_inquiries_assigned_designer ON public.inquiries(assigned_designer_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_assigned_accounts ON public.inquiries(assigned_accounts_id);

-- 4. Update inquiry_messages table
ALTER TABLE public.inquiry_messages DROP CONSTRAINT IF EXISTS inquiry_messages_sender_type_check;
ALTER TABLE public.inquiry_messages ADD CONSTRAINT inquiry_messages_sender_type_check CHECK (
  sender_type IN ('client', 'company', 'staff')
);

ALTER TABLE public.inquiry_messages
  ADD COLUMN IF NOT EXISTS thread_scope TEXT NOT NULL DEFAULT 'design' CHECK (thread_scope IN ('design', 'accounts', 'internal')),
  ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_inquiry_messages_thread ON public.inquiry_messages(inquiry_id, thread_scope);
