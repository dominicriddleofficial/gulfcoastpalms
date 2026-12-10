-- Pending owner approval of these exact bytes. Apply after both preceding security migrations.
-- No records, identities or secrets are modified.
BEGIN;
DO $$ DECLARE t record; c record; owner_name text; BEGIN
 FOR t IN SELECT cls.relname FROM pg_class cls JOIN pg_namespace n ON n.oid=cls.relnamespace WHERE n.nspname='public' AND cls.relkind IN ('r','p') LOOP
  EXECUTE format('REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE public.%I FROM PUBLIC, anon, authenticated',t.relname);
  FOR c IN SELECT attname FROM pg_attribute WHERE attrelid=format('public.%I',t.relname)::regclass AND attnum>0 AND NOT attisdropped LOOP
   EXECUTE format('REVOKE REFERENCES (%I) ON public.%I FROM PUBLIC,anon,authenticated',c.attname,t.relname);
  END LOOP;
 END LOOP;
 FOR owner_name IN SELECT DISTINCT r.rolname FROM pg_roles r WHERE r.rolname IN ('postgres','supabase_admin') OR r.oid IN(SELECT defaclrole FROM pg_default_acl WHERE defaclnamespace='public'::regnamespace AND defaclobjtype='r') LOOP
  EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE TRUNCATE,TRIGGER,REFERENCES ON TABLES FROM PUBLIC,anon,authenticated',owner_name);
 END LOOP;
END $$;
-- This is a server-managed completion flag, not an editable profile preference.
REVOKE INSERT,UPDATE,DELETE ON public.platform_user_profiles FROM PUBLIC,anon,authenticated;
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='platform_user_profiles' LOOP
  EXECUTE format('REVOKE INSERT (%I), UPDATE (%I) ON public.platform_user_profiles FROM PUBLIC,anon,authenticated',c.column_name,c.column_name);
 END LOOP;
END $$;
GRANT SELECT ON public.platform_user_profiles TO authenticated;
GRANT UPDATE(display_name,crew_tracking_consent_at) ON public.platform_user_profiles TO authenticated;
GRANT ALL ON public.platform_user_profiles TO service_role;
CREATE OR REPLACE FUNCTION public.security_guard_profile_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND (NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.email IS DISTINCT FROM OLD.email OR NEW.must_change_password IS DISTINCT FROM OLD.must_change_password) THEN
  RAISE EXCEPTION 'profile_identity_is_server_managed' USING ERRCODE='42501';
 END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.security_guard_profile_identity() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_guard_profile_identity() TO service_role;
CREATE TRIGGER security_profile_identity BEFORE UPDATE ON public.platform_user_profiles FOR EACH ROW EXECUTE FUNCTION public.security_guard_profile_identity();
CREATE OR REPLACE FUNCTION public.security_password_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (select auth.uid()) IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.platform_user_profiles WHERE user_id=(select auth.uid()) AND must_change_password)
$$;
REVOKE ALL ON FUNCTION public.security_password_ready() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.security_password_ready() TO authenticated,service_role;
-- Existing shell/profile reads remain possible to show the required action; operational records stay inaccessible.
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relrowsecurity LOOP
  IF t.relname NOT IN ('platform_user_profiles','user_roles','workspaces','businesses','user_business_access','arborist_climber_access') THEN
   EXECUTE format('CREATE POLICY security_temporary_password ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((select public.security_password_ready())) WITH CHECK ((select public.security_password_ready()))',t.relname);
  END IF;
 END LOOP;
END $$;
-- An owner of workspace A cannot edit B's memberships or profiles; no new owner/admin promotion.
CREATE POLICY security_membership_scope ON public.user_business_access AS RESTRICTIVE FOR ALL TO authenticated
 USING(user_id=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.businesses b JOIN public.workspaces w ON w.id=b.workspace_id WHERE b.id=user_business_access.business_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))
 WITH CHECK(EXISTS(SELECT 1 FROM public.businesses b JOIN public.workspaces w ON w.id=b.workspace_id WHERE b.id=user_business_access.business_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY security_profile_scope ON public.platform_user_profiles AS RESTRICTIVE FOR ALL TO authenticated
 USING(user_id=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.user_business_access a JOIN public.businesses b ON b.id=a.business_id JOIN public.workspaces w ON w.id=b.workspace_id WHERE a.user_id=platform_user_profiles.user_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))
 WITH CHECK(user_id=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.user_business_access a JOIN public.businesses b ON b.id=a.business_id JOIN public.workspaces w ON w.id=b.workspace_id WHERE a.user_id=platform_user_profiles.user_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')));
DO $$ DECLARE t text; cmd text; BEGIN
 FOREACH t IN ARRAY ARRAY['platform_user_profiles','user_roles','workspaces','businesses','user_business_access','arborist_climber_access'] LOOP
  FOREACH cmd IN ARRAY ARRAY['INSERT','UPDATE','DELETE'] LOOP
   EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s TO authenticated %s', 'security_password_'||lower(cmd),t,cmd,CASE WHEN cmd='INSERT' THEN 'WITH CHECK ((select public.security_password_ready()))' WHEN cmd='DELETE' THEN 'USING ((select public.security_password_ready()))' ELSE 'USING ((select public.security_password_ready())) WITH CHECK ((select public.security_password_ready()))' END);
  END LOOP;
 END LOOP;
END $$;
-- Keep existing public reads; only verified GCP workspace owners/global admins may edit this public library.
CREATE OR REPLACE FUNCTION public.security_site_asset_editor() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.security_password_ready() AND NOT public.is_restricted_climber((select auth.uid())) AND
 (EXISTS(SELECT 1 FROM public.workspaces w JOIN public.businesses b ON b.workspace_id=w.id WHERE w.owner_user_id=(select auth.uid()) AND b.shortcode='GCP') OR public.has_role((select auth.uid()),'admin'))
$$;
REVOKE ALL ON FUNCTION public.security_site_asset_editor() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.security_site_asset_editor() TO authenticated,service_role;
DROP POLICY IF EXISTS "Authenticated users can upload to site-assets" ON storage.objects;
CREATE POLICY security_site_assets_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='site-assets' AND (select public.security_site_asset_editor()) AND lower(name) ~ '\.(jpe?g|png|webp|avif|gif|ico|mp4|webm|woff2?)$' AND coalesce((metadata->>'size')::bigint,0) BETWEEN 1 AND 52428800 AND metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp','image/avif','image/gif','image/x-icon','image/vnd.microsoft.icon','video/mp4','video/webm','font/woff','font/woff2'));
DO $$ DECLARE cmd text; test text := 'bucket_id<>''site-assets'' OR ((select public.security_site_asset_editor()) AND lower(name) ~ ''\.(jpe?g|png|webp|avif|gif|ico|mp4|webm|woff2?)$'' AND coalesce((metadata->>''size'')::bigint,0) BETWEEN 1 AND 52428800 AND metadata->>''mimetype'' IN (''image/jpeg'',''image/png'',''image/webp'',''image/avif'',''image/gif'',''image/x-icon'',''image/vnd.microsoft.icon'',''video/mp4'',''video/webm'',''font/woff'',''font/woff2''))'; BEGIN
 FOREACH cmd IN ARRAY ARRAY['INSERT','UPDATE','DELETE'] LOOP
  EXECUTE format('CREATE POLICY %I ON storage.objects AS RESTRICTIVE FOR %s TO authenticated %s','security_site_assets_'||lower(cmd)||'_boundary',cmd,CASE WHEN cmd='INSERT' THEN 'WITH CHECK ('||test||')' WHEN cmd='DELETE' THEN 'USING (bucket_id<>''site-assets'' OR (select public.security_site_asset_editor()))' ELSE 'USING (bucket_id<>''site-assets'' OR (select public.security_site_asset_editor())) WITH CHECK ('||test||')' END);
 END LOOP;
END $$;
-- Privileged business/finance helpers must not bypass the temporary-password boundary through SECURITY DEFINER.
DO $$ DECLARE f record; def text; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('has_business_access','finance_is_business_owner','get_user_business_ids','user_has_any_role','user_has_role') LOOP
  SELECT pg_get_functiondef(f.signature) INTO def;
  IF def NOT LIKE '%public.security_actor_matches(_user_id)%' THEN RAISE EXCEPTION 'password_helper_anchor_missing: %',f.signature; END IF;
  EXECUTE replace(def,'public.security_actor_matches(_user_id)','(public.security_actor_matches(_user_id) AND ((auth.jwt()->>''role'')=''service_role'' OR public.security_password_ready()))');
 END LOOP;
END $$;
-- Fail closed if PUBLIC/role inheritance or column grants still expose structural commands.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace CROSS JOIN pg_roles r WHERE n.nspname='public' AND c.relkind IN ('r','p') AND r.rolname IN ('anon','authenticated') AND (has_table_privilege(r.oid,c.oid,'TRUNCATE') OR has_table_privilege(r.oid,c.oid,'TRIGGER') OR has_any_column_privilege(r.oid,c.oid,'REFERENCES'))) THEN RAISE EXCEPTION 'structural_privilege_postcondition_failed'; END IF;
 IF has_column_privilege('authenticated','public.platform_user_profiles','must_change_password','UPDATE') THEN RAISE EXCEPTION 'password_flag_privilege_postcondition_failed'; END IF;
END $$;
COMMIT;
