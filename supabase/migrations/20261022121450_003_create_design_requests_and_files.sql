-- 1. Create design_requests table
CREATE TABLE IF NOT EXISTS public.design_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_no TEXT UNIQUE NOT NULL,
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  client_party TEXT NOT NULL,
  contact TEXT,
  club_name TEXT,
  requirement TEXT NOT NULL,
  product TEXT,
  designer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  designer_name TEXT,
  design_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    design_status IN ('Pending', 'In Progress', 'Proof Uploaded', 'Approved', 'Hold', 'Rejected', 'Converted')
  ),
  revision_no INTEGER NOT NULL DEFAULT 0,
  design_completed_at TIMESTAMPTZ,
  order_qty NUMERIC,
  delivery_date DATE,
  items JSONB DEFAULT '[]'::jsonb,
  hold_reason TEXT,
  hold_note TEXT,
  hold_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  hold_at TIMESTAMPTZ,
  close_status TEXT,
  close_reason TEXT,
  close_note TEXT,
  close_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  close_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  delete_reason TEXT
);

-- 2. Create unified files table (Cloudflare R2 metadata)
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE CASCADE,
  design_request_id UUID REFERENCES public.design_requests(id) ON DELETE CASCADE,
  job_id UUID,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT,
  storage_path TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'hr-sports-inquiries',
  public_url TEXT,
  file_category TEXT CHECK (
    file_category IN ('tech_pack', 'spec_sheet', 'size_chart', 'vector_artwork', 'mockup_proof', 'production_pattern', 'inspiration_image', 'invoice', 'other')
  ),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Populate files from existing inquiry_attachments
INSERT INTO public.files (
  id, inquiry_id, uploaded_by, file_name, file_type, file_size, storage_path, storage_bucket, file_category, created_at
)
SELECT id, inquiry_id, uploaded_by, file_name, file_type, file_size, storage_path, storage_bucket, file_category, created_at
FROM public.inquiry_attachments
ON CONFLICT (id) DO NOTHING;

-- 4. Indexes
CREATE INDEX IF NOT EXISTS idx_design_requests_inquiry ON public.design_requests(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_design_requests_user ON public.design_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_design_requests_designer ON public.design_requests(designer_id);
CREATE INDEX IF NOT EXISTS idx_design_requests_status ON public.design_requests(design_status);
CREATE INDEX IF NOT EXISTS idx_design_requests_deleted ON public.design_requests(deleted_at) WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_files_inquiry ON public.files(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_files_design ON public.files(design_request_id);
CREATE INDEX IF NOT EXISTS idx_files_category ON public.files(file_category);

-- 5. RLS on design_requests and files
ALTER TABLE public.design_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read design requests" ON public.design_requests
  FOR SELECT USING (public.is_company_or_admin() OR auth.uid() = user_id);

CREATE POLICY "Staff insert design requests" ON public.design_requests
  FOR INSERT WITH CHECK (public.is_company_or_admin());

CREATE POLICY "Staff update design requests" ON public.design_requests
  FOR UPDATE USING (public.is_company_or_admin());

CREATE POLICY "Users read authorized files" ON public.files
  FOR SELECT USING (
    public.is_company_or_admin() OR
    EXISTS (SELECT 1 FROM public.inquiries WHERE id = inquiry_id AND user_id = auth.uid())
  );

CREATE POLICY "Users insert files" ON public.files
  FOR INSERT WITH CHECK (
    public.is_company_or_admin() OR
    auth.uid() = uploaded_by
  );
