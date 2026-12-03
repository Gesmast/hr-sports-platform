-- 1. Create store_records
CREATE TABLE IF NOT EXISTS public.store_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  job_no BIGINT,
  material TEXT NOT NULL,
  required_qty NUMERIC DEFAULT 0,
  available_qty NUMERIC DEFAULT 0,
  requisition_status TEXT DEFAULT 'Pending' CHECK (
    requisition_status IN ('Pending', 'Issued', 'Shortage', 'Cancelled')
  ),
  required_by_date DATE,
  issued_qty NUMERIC DEFAULT 0,
  issued_at TIMESTAMPTZ,
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  received_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  shortage_reason TEXT,
  remarks TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  delete_reason TEXT
);

-- 2. Create activity_log
CREATE TABLE IF NOT EXISTS public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT,
  entity_id TEXT,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  job_no BIGINT,
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  field TEXT,
  old_value JSONB,
  new_value JSONB,
  message TEXT NOT NULL,
  by_user TEXT,
  role TEXT,
  client_date TEXT DEFAULT to_char(now() AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD'),
  client_time TEXT DEFAULT to_char(now() AT TIME ZONE 'Asia/Karachi', 'HH12:MI AM'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Create notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id BIGSERIAL PRIMARY KEY,
  target_role TEXT,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  job_no BIGINT,
  inquiry_id UUID REFERENCES public.inquiries(id) ON DELETE SET NULL,
  request_no TEXT,
  stage TEXT,
  message TEXT NOT NULL,
  is_urgent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Create notification_reads
CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id BIGINT NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);

-- 5. Create notification_rules
CREATE TABLE IF NOT EXISTS public.notification_rules (
  event_type TEXT NOT NULL,
  target_role TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (event_type, target_role)
);

-- 6. Create daily_targets
CREATE TABLE IF NOT EXISTS public.daily_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_date DATE NOT NULL,
  department TEXT NOT NULL,
  target_qty NUMERIC NOT NULL CHECK (target_qty >= 0),
  set_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Create hrsg_settings
CREATE TABLE IF NOT EXISTS public.hrsg_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Create hrsg_rule_violations
CREATE TABLE IF NOT EXISTS public.hrsg_rule_violations (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_name TEXT,
  role TEXT,
  table_name TEXT,
  row_id TEXT,
  stage_key TEXT,
  code TEXT,
  detail TEXT,
  enforced BOOLEAN DEFAULT false
);

-- 9. Indexes
CREATE INDEX IF NOT EXISTS idx_store_records_job_id ON public.store_records(job_id);
CREATE INDEX IF NOT EXISTS idx_store_records_job_no ON public.store_records(job_no);
CREATE INDEX IF NOT EXISTS idx_store_records_deleted ON public.store_records(deleted_at) WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_activity_log_job ON public.activity_log(job_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_job_no ON public.activity_log(job_no);
CREATE INDEX IF NOT EXISTS idx_activity_log_inquiry ON public.activity_log(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON public.activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_client_date ON public.activity_log(client_date);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(target_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_role ON public.notifications(target_role);
CREATE INDEX IF NOT EXISTS idx_notifications_job_no ON public.notifications(job_no);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_targets_date ON public.daily_targets(target_date);
CREATE INDEX IF NOT EXISTS idx_rule_violations_at ON public.hrsg_rule_violations(at DESC);

-- 10. Enable RLS
ALTER TABLE public.store_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrsg_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrsg_rule_violations ENABLE ROW LEVEL SECURITY;

-- 11. Policies
CREATE POLICY "Staff read store records" ON public.store_records
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Staff write store records" ON public.store_records
  FOR ALL USING (public.is_company_or_admin());

CREATE POLICY "Staff read activity log" ON public.activity_log
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Staff insert activity log" ON public.activity_log
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Staff read notifications" ON public.notifications
  FOR SELECT USING (
    public.is_company_or_admin() AND (
      target_user_id IS NULL OR target_user_id = auth.uid() OR
      target_role IS NULL OR target_role = public._current_role()
    )
  );

CREATE POLICY "Staff insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (public.is_company_or_admin());

CREATE POLICY "Users manage own notification reads" ON public.notification_reads
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Staff read notification rules" ON public.notification_rules
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Staff read daily targets" ON public.daily_targets
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Staff manage daily targets" ON public.daily_targets
  FOR ALL USING (public.is_company_or_admin());

CREATE POLICY "Staff read settings" ON public.hrsg_settings
  FOR SELECT USING (public.is_company_or_admin());

CREATE POLICY "Owner read violations" ON public.hrsg_rule_violations
  FOR SELECT USING (public._is_owner());
