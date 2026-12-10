-- Apply to each application's Supabase database. Only enrolled staff sessions
-- require a verified second factor. Authenticator setup and challenge use Auth.
BEGIN;
SET LOCAL lock_timeout = '4s';
CREATE FUNCTION public.staff_session_meets_mfa() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $mfa$
  SELECT CASE
    WHEN coalesce(auth.role(),'') <> 'authenticated' THEN true
    WHEN auth.uid() IS NULL THEN false
    WHEN auth.jwt()->>'aal' = 'aal2' THEN true
    ELSE NOT EXISTS (SELECT FROM auth.mfa_factors f WHERE f.user_id=auth.uid() AND f.status='verified')
  END
$mfa$;
REVOKE ALL ON FUNCTION public.staff_session_meets_mfa() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_session_meets_mfa() TO anon, authenticated, service_role;

CREATE FUNCTION public.require_staff_session_mfa() RETURNS void
LANGUAGE plpgsql STABLE SET search_path = '' AS $mfa$
BEGIN
  IF NOT public.staff_session_meets_mfa() THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Complete two-factor sign-in';
  END IF;
END
$mfa$;
REVOKE ALL ON FUNCTION public.require_staff_session_mfa() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.require_staff_session_mfa() TO anon, authenticated, service_role;

DO $mfa$
DECLARE t record;
BEGIN
  IF coalesce(current_setting('pgrst.db_pre_request',true),'') <> '' OR EXISTS (
    SELECT FROM pg_catalog.pg_db_role_setting s, unnest(s.setconfig) AS item
    WHERE s.setdatabase IN (0,(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()))
    AND s.setrole IN (0,(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='authenticator'))
    AND item LIKE 'pgrst.db_pre_request=%' AND item <> 'pgrst.db_pre_request='
  ) THEN RAISE EXCEPTION 'An existing API request hook requires separate review'; END IF;
  FOR t IN SELECT n.nspname,c.relname FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind IN ('r','p') AND c.relrowsecurity AND
      (n.nspname='public' OR (n.nspname='storage' AND c.relname IN ('objects','buckets')) OR (n.nspname='realtime' AND c.relname='messages'))
  LOOP
    EXECUTE format('CREATE POLICY staff_session_mfa ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.staff_session_meets_mfa())) WITH CHECK ((SELECT public.staff_session_meets_mfa()))',t.nspname,t.relname);
  END LOOP;
END
$mfa$;
ALTER ROLE authenticator SET pgrst.db_pre_request TO 'public.require_staff_session_mfa';
NOTIFY pgrst, 'reload config';
COMMIT;
