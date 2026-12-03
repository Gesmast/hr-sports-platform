-- 1. Numeric extractor helper
CREATE OR REPLACE FUNCTION public.hrsg_num(v text)
RETURNS numeric AS $$
  SELECT CASE WHEN v ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' THEN v::numeric ELSE 0 END;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.hrsg_num(v jsonb)
RETURNS numeric AS $$
  SELECT CASE
    WHEN v IS NULL OR jsonb_typeof(v) = 'null' THEN 0
    WHEN jsonb_typeof(v) = 'number' THEN (v::text)::numeric
    WHEN jsonb_typeof(v) = 'string' AND (v #>> '{}') ~ '^\s*-?[0-9]+(\.[0-9]+)?\s*$' THEN (v #>> '{}')::numeric
    ELSE 0
  END;
$$ LANGUAGE sql IMMUTABLE;

-- 2. Karachi time helpers
CREATE OR REPLACE FUNCTION public.hrsg_karachi_stamp(p_ts timestamptz)
RETURNS text AS $$
  SELECT to_char(p_ts AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD HH12:MI AM');
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.hrsg_server_now()
RETURNS jsonb AS $$
  SELECT jsonb_build_object(
    'iso', now(),
    'karachi_stamp', public.hrsg_karachi_stamp(now()),
    'karachi_date', to_char(now() AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD')
  );
$$ LANGUAGE sql STABLE;

-- 3. Automatic updated_at trigger function
CREATE OR REPLACE FUNCTION public.trg_stamp_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger to relevant tables
DROP TRIGGER IF EXISTS trg_jobs_updated_at ON public.jobs;
CREATE TRIGGER trg_jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.trg_stamp_updated_at();

DROP TRIGGER IF EXISTS trg_line_items_updated_at ON public.job_line_items;
CREATE TRIGGER trg_line_items_updated_at BEFORE UPDATE ON public.job_line_items FOR EACH ROW EXECUTE FUNCTION public.trg_stamp_updated_at();

DROP TRIGGER IF EXISTS trg_design_requests_updated_at ON public.design_requests;
CREATE TRIGGER trg_design_requests_updated_at BEFORE UPDATE ON public.design_requests FOR EACH ROW EXECUTE FUNCTION public.trg_stamp_updated_at();

DROP TRIGGER IF EXISTS trg_store_records_updated_at ON public.store_records;
CREATE TRIGGER trg_store_records_updated_at BEFORE UPDATE ON public.store_records FOR EACH ROW EXECUTE FUNCTION public.trg_stamp_updated_at();

DROP TRIGGER IF EXISTS trg_inquiries_updated_at ON public.inquiries;
CREATE TRIGGER trg_inquiries_updated_at BEFORE UPDATE ON public.inquiries FOR EACH ROW EXECUTE FUNCTION public.trg_stamp_updated_at();

-- 4. Atomic apply_stage_patch
CREATE OR REPLACE FUNCTION public.apply_stage_patch(
  p_line_item_id uuid,
  p_stage_key text,
  p_patch jsonb,
  p_expected_version integer DEFAULT NULL,
  p_updated_by uuid DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_role text;
  v_row public.job_line_items%ROWTYPE;
  v_current_stage jsonb;
  v_current_version integer;
  v_new_stage jsonb;
  v_base_allowed text[];
  v_accept_roles text[];
  v_is_accept boolean;
  v_is_target boolean;
  v_allowed boolean := false;
BEGIN
  v_role := public._current_role();
  IF v_role IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', 'NOT_AUTHENTICATED');
  END IF;

  IF p_stage_key NOT IN ('printing','heatTransfer','cutting','stitching','quality','clipping','press','finishing','packing','dispatch') THEN
    RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', 'INVALID_STAGE_KEY');
  END IF;

  IF p_patch IS NULL OR p_patch = '{}'::jsonb THEN
    RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', 'EMPTY_PATCH');
  END IF;

  v_base_allowed := CASE
    WHEN p_stage_key = 'printing'     THEN ARRAY['printer','usman','hamza','owner']
    WHEN p_stage_key = 'heatTransfer' THEN ARRAY['heatpress','usman','hamza','owner']
    WHEN p_stage_key = 'cutting'      THEN ARRAY['cutter','mubasher','supervisor','hamza','owner']
    WHEN p_stage_key = 'quality'      THEN ARRAY['ashfaq','hamza','owner']
    ELSE ARRAY['mubasher','supervisor','hamza','owner']
  END;

  v_is_accept := ((p_patch ? 'acceptedAt') OR (p_patch ? 'acceptedBy'))
                 AND NOT EXISTS (SELECT 1 FROM jsonb_object_keys(p_patch) k WHERE k NOT IN ('acceptedAt','acceptedBy'));

  v_accept_roles := CASE p_stage_key
    WHEN 'printing'     THEN ARRAY['heatpress','usman','cutter','mubasher','supervisor']
    WHEN 'heatTransfer' THEN ARRAY['cutter','mubasher','supervisor']
    WHEN 'stitching'    THEN ARRAY['ashfaq']
    ELSE ARRAY['mubasher','supervisor']
  END;

  v_is_target := (p_patch ? 'targetQty') OR (p_patch ? 'targetDate') OR (p_patch ? 'targetHistory');

  IF v_role = ANY(v_base_allowed) THEN
    v_allowed := true;
  ELSIF v_is_accept AND v_role = ANY(v_accept_roles || ARRAY['hamza','owner']) THEN
    v_allowed := true;
  END IF;

  IF v_is_target AND v_role NOT IN ('hamza','owner') THEN
    v_allowed := false;
  END IF;

  IF NOT v_allowed THEN
    RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', format('FORBIDDEN: role %s may not edit stage %s', v_role, p_stage_key));
  END IF;

  SELECT * INTO v_row FROM public.job_line_items WHERE id = p_line_item_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', 'LINE_ITEM_NOT_FOUND');
  END IF;

  v_current_stage := COALESCE(v_row.stages -> p_stage_key, '{}'::jsonb);
  v_current_version := COALESCE((v_current_stage->>'_v')::integer, 0);

  IF p_expected_version IS NOT NULL AND p_expected_version <> v_current_version THEN
    RETURN jsonb_build_object(
      'ok', true, 'conflict', true,
      'server_stage', v_current_stage,
      'line_item', to_jsonb(v_row)
    );
  END IF;

  v_new_stage := v_current_stage || p_patch || jsonb_build_object('_v', v_current_version + 1);

  UPDATE public.job_line_items
  SET stages = jsonb_set(stages, ARRAY[p_stage_key], v_new_stage),
      updated_by = p_updated_by,
      updated_at = now()
  WHERE id = p_line_item_id
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'conflict', false, 'line_item', to_jsonb(v_row));
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('ok', false, 'conflict', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. get_activity_log_range
CREATE OR REPLACE FUNCTION public.get_activity_log_range(
  p_from text DEFAULT NULL,
  p_to text DEFAULT NULL,
  p_job_no bigint DEFAULT NULL
)
RETURNS SETOF public.activity_log AS $$
  SELECT *
  FROM public.activity_log
  WHERE (p_job_no IS NULL OR job_no = p_job_no)
    AND (p_from IS NULL OR client_date >= p_from)
    AND (p_to   IS NULL OR client_date <= p_to)
  ORDER BY created_at ASC, id ASC;
$$ LANGUAGE sql STABLE;
