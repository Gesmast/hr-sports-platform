-- 1. Create jobs table
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_no BIGINT UNIQUE NOT NULL,
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
  design_request_id UUID REFERENCES public.design_requests(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  party TEXT NOT NULL,
  client TEXT,
  order_date DATE,
  delivery_date DATE,
  quotation_no TEXT,
  quotation_at TIMESTAMPTZ,
  quotation_status TEXT NOT NULL DEFAULT 'Quotation Pending' CHECK (
    quotation_status IN ('Quotation Pending', 'Quoted', 'Approved', 'Rejected', 'Not Required')
  ),
  quotation_approval_at TIMESTAMPTZ,
  priority TEXT NOT NULL DEFAULT 'Normal' CHECK (
    priority IN ('Normal', 'High', 'Urgent', 'Emergency')
  ),
  priority_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  invoice_no TEXT,
  billing_status TEXT NOT NULL DEFAULT 'Bill Pending' CHECK (
    billing_status IN ('Bill Pending', 'Billed')
  ),
  billing_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  delete_reason TEXT
);

-- 2. Link design_requests and files to jobs
ALTER TABLE public.design_requests
  ADD COLUMN IF NOT EXISTS job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS job_no BIGINT;

ALTER TABLE public.files
  ADD CONSTRAINT fk_files_job FOREIGN KEY (job_id) REFERENCES public.jobs(id) ON DELETE CASCADE;

-- 3. Create job_line_items table
CREATE TABLE IF NOT EXISTS public.job_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  job_no BIGINT NOT NULL,
  product TEXT NOT NULL,
  design TEXT,
  size_mix JSONB DEFAULT '{}'::jsonb,
  qty NUMERIC NOT NULL CHECK (qty > 0),
  fabric TEXT,
  process_type TEXT,
  stages JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  delete_reason TEXT
);

-- 4. Create stage_movements audit log table
CREATE TABLE IF NOT EXISTS public.stage_movements (
  id BIGSERIAL PRIMARY KEY,
  line_item_id UUID NOT NULL REFERENCES public.job_line_items(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  job_no BIGINT,
  product TEXT,
  stage_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  field TEXT,
  old_qty NUMERIC,
  new_qty NUMERIC,
  delta NUMERIC,
  old_text TEXT,
  new_text TEXT,
  reason TEXT,
  responsible_person TEXT,
  by_user TEXT,
  by_role TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  karachi_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Karachi')::date)
);

-- 5. Foreign key & lookup indexes
CREATE INDEX IF NOT EXISTS idx_jobs_inquiry ON public.jobs(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_jobs_design ON public.jobs(design_request_id);
CREATE INDEX IF NOT EXISTS idx_jobs_order ON public.jobs(order_id);
CREATE INDEX IF NOT EXISTS idx_jobs_user ON public.jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_job_no ON public.jobs(job_no);
CREATE INDEX IF NOT EXISTS idx_jobs_priority ON public.jobs(priority);
CREATE INDEX IF NOT EXISTS idx_jobs_billing_status ON public.jobs(billing_status);
CREATE INDEX IF NOT EXISTS idx_jobs_quotation_status ON public.jobs(quotation_status);
CREATE INDEX IF NOT EXISTS idx_jobs_deleted ON public.jobs(deleted_at) WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_job_line_items_job_id ON public.job_line_items(job_id);
CREATE INDEX IF NOT EXISTS idx_job_line_items_job_no ON public.job_line_items(job_no);
CREATE INDEX IF NOT EXISTS idx_job_line_items_deleted ON public.job_line_items(deleted_at) WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stage_movements_item ON public.stage_movements(line_item_id, stage_key);
CREATE INDEX IF NOT EXISTS idx_stage_movements_job ON public.stage_movements(job_id);
CREATE INDEX IF NOT EXISTS idx_stage_movements_date ON public.stage_movements(karachi_date);
CREATE INDEX IF NOT EXISTS idx_stage_movements_user ON public.stage_movements(user_id);

-- 6. RLS
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff read jobs" ON public.jobs
  FOR SELECT USING (public.is_company_or_admin() OR auth.uid() = user_id);

CREATE POLICY "Staff insert jobs" ON public.jobs
  FOR INSERT WITH CHECK (public.is_company_or_admin());

CREATE POLICY "Staff update jobs" ON public.jobs
  FOR UPDATE USING (public.is_company_or_admin());

CREATE POLICY "Staff read line items" ON public.job_line_items
  FOR SELECT USING (public.is_company_or_admin() OR EXISTS (
    SELECT 1 FROM public.jobs WHERE id = job_id AND user_id = auth.uid()
  ));

CREATE POLICY "Staff insert line items" ON public.job_line_items
  FOR INSERT WITH CHECK (public.is_company_or_admin());

CREATE POLICY "Staff update line items" ON public.job_line_items
  FOR UPDATE USING (public.is_company_or_admin());

CREATE POLICY "Staff read stage movements" ON public.stage_movements
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Staff insert stage movements" ON public.stage_movements
  FOR INSERT WITH CHECK (public.is_company_or_admin());
