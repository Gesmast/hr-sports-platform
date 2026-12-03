-- 1. Expand profiles check constraint to include all manufacturing roles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (
  role IN (
    'client', 'company', 'admin',
    'owner', 'hamza', 'usman', 'umair', 'mubasher', 'ashfaq',
    'supervisor', 'printer', 'heatpress', 'cutter', 'store', 'aamir', 'viewer'
  )
);

-- 2. Add operational columns to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS home_role TEXT,
  ADD COLUMN IF NOT EXISTS allowed_roles TEXT[];

-- 3. Update helper functions with secure search_path
CREATE OR REPLACE FUNCTION public.is_company_or_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND active = true
      AND role IN ('company', 'admin', 'owner', 'hamza', 'usman', 'umair', 'mubasher', 'ashfaq', 'supervisor')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public._current_role()
RETURNS text AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND active = true;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public._is_active_user()
RETURNS boolean AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND active = true);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public._is_owner()
RETURNS boolean AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner' AND active = true);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.hrsg_me()
RETURNS TABLE (o_role text, o_name text) AS $$
  SELECT role, full_name FROM public.profiles WHERE id = auth.uid() AND active = true;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- 4. Update RLS policies on profiles
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Staff read all active profiles" ON public.profiles;
DROP POLICY IF EXISTS "Owner manage profiles" ON public.profiles;

CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_company_or_admin());

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public._is_owner());
