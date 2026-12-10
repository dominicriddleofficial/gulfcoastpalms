SET LOCAL lock_timeout = '4s';
DO $mfa$
BEGIN
  IF coalesce(current_setting('pgrst.db_pre_request',true),'') <> '' OR EXISTS (
    SELECT FROM pg_catalog.pg_db_role_setting s, unnest(s.setconfig) AS item
    WHERE s.setdatabase IN (0,(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database()))
    AND s.setrole IN (0,(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='authenticator'))
    AND item LIKE 'pgrst.db_pre_request=%' AND item <> 'pgrst.db_pre_request='
  ) THEN RAISE EXCEPTION 'An existing API request hook requires separate review'; END IF;
END
$mfa$;
ALTER ROLE authenticator SET pgrst.db_pre_request TO 'public.require_staff_session_mfa';
NOTIFY pgrst, 'reload config';
