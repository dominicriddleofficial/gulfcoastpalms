-- Requires the preceding defensive_security migration. Pending exact-SQL approval; no incumbent assignments changed.
-- Trust is never established by a newly browser-provisioned workspace or membership field.
REVOKE ALL ON public.workspaces FROM PUBLIC, anon, authenticated;
-- Table revocation alone does not remove existing column grants.
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='workspaces' LOOP
 EXECUTE format('REVOKE INSERT (%I), UPDATE (%I), REFERENCES (%I) ON public.workspaces FROM PUBLIC, anon, authenticated',c.column_name,c.column_name,c.column_name);
 END LOOP;
END $$;
GRANT SELECT ON public.workspaces TO authenticated;
GRANT UPDATE (name,status,updated_at) ON public.workspaces TO authenticated;
GRANT ALL ON public.workspaces TO service_role;
CREATE POLICY security_no_workspace_provision ON public.workspaces AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false);
CREATE POLICY security_no_workspace_delete ON public.workspaces AS RESTRICTIVE FOR DELETE TO authenticated USING(false);
CREATE OR REPLACE FUNCTION public.guard_workspace_identity()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id) THEN
 RAISE EXCEPTION 'workspace_identity_is_server_managed' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_workspace_identity() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_workspace_identity() TO service_role;
CREATE TRIGGER security_workspace_identity BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.guard_workspace_identity();
-- Ordinary workspace membership management is separate from global staff/admin authority.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER ON public.user_roles FROM PUBLIC,anon,authenticated;
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='user_roles' LOOP
 EXECUTE format('REVOKE INSERT (%I), UPDATE (%I), REFERENCES (%I) ON public.user_roles FROM PUBLIC, anon, authenticated',c.column_name,c.column_name,c.column_name);
 END LOOP;
END $$;
GRANT ALL ON public.user_roles TO service_role;
CREATE POLICY security_global_roles_insert ON public.user_roles AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false);
CREATE POLICY security_global_roles_update ON public.user_roles AS RESTRICTIVE FOR UPDATE TO authenticated USING(false) WITH CHECK(false);
CREATE POLICY security_global_roles_delete ON public.user_roles AS RESTRICTIVE FOR DELETE TO authenticated USING(false);
REVOKE ALL ON public.sms_opt_outs FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.sms_opt_outs TO service_role;
-- Global phone/reason opt-outs remain private. Gateway/queue processors use service_role.
ALTER POLICY "Members view opt outs" ON public.sms_opt_outs TO authenticated USING(false);

CREATE TABLE public.customer_portal_sessions (
 token_hash text PRIMARY KEY, portal_token_id uuid NOT NULL, email text NOT NULL,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.customer_portal_sessions TO service_role;
ALTER TABLE public.customer_portal_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX customer_portal_sessions_token_idx ON public.customer_portal_sessions(portal_token_id);
CREATE OR REPLACE FUNCTION public.portal_redeem_link(_link_hash text,_session_hash text)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t public.customer_portal_tokens; expiry timestamptz:=now()+interval '30 minutes'; BEGIN
 IF _link_hash !~ '^[0-9a-f]{64}$' OR _session_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_link'; END IF;
 SELECT * INTO t FROM public.customer_portal_tokens WHERE token_hash=_link_hash FOR UPDATE;
 IF NOT FOUND OR t.consumed_at IS NOT NULL OR t.expires_at<=now() THEN RAISE EXCEPTION 'invalid_link'; END IF;
 UPDATE public.customer_portal_tokens SET consumed_at=now(),used_at=now() WHERE id=t.id;
 INSERT INTO public.customer_portal_sessions(token_hash,portal_token_id,email,expires_at) VALUES(_session_hash,t.id,t.email,expiry);
 RETURN expiry;
END $$;
REVOKE ALL ON FUNCTION public.portal_redeem_link(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.portal_redeem_link(text,text) TO service_role;
-- An already-approved snapshot remains replay-readable, but unpublished/closed/expired work cannot newly approve.
DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.approve_quote_options(uuid,text,uuid[],text)'::regprocedure) INTO def;
 def:=replace(def, 'IF q.status IN (''declined'', ''expired'') THEN',
 'IF q.customer_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.platform_customers c WHERE c.id=q.customer_id AND c.business_id=q.business_id AND c.deleted_at IS NULL) OR NOT EXISTS(SELECT 1 FROM public.businesses b WHERE b.id=q.business_id AND upper(b.shortcode) IN (''GCP'',''PPS'')) OR q.sent_at IS NULL OR q.status NOT IN (''sent'',''viewed'',''changes_requested'') OR (q.valid_until IS NOT NULL AND q.valid_until<CURRENT_DATE) THEN RAISE EXCEPTION ''quote_not_eligible''; END IF;
  IF q.status IN (''declined'', ''expired'') THEN');
 IF def NOT LIKE '%quote_not_eligible%' THEN RAISE EXCEPTION 'quote_guard_anchor_missing'; END IF;
 EXECUTE def;
END $$;
-- Fail closed if inheritance or residual column privileges still permit self-provisioning/global mutation.
DO $$ BEGIN
 IF has_table_privilege('authenticated','public.workspaces','INSERT') OR has_any_column_privilege('authenticated','public.workspaces','INSERT')
 OR has_column_privilege('authenticated','public.workspaces','owner_user_id','UPDATE')
 OR has_table_privilege('authenticated','public.user_roles','INSERT') OR has_any_column_privilege('authenticated','public.user_roles','INSERT')
 OR has_any_column_privilege('authenticated','public.user_roles','UPDATE') THEN RAISE EXCEPTION 'identity_privilege_postcondition_failed'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.transition_public_quote(_quote_id uuid,_action text,_name text,_notes text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.platform_quotes; BEGIN
 SELECT * INTO q FROM public.platform_quotes WHERE id=_quote_id FOR UPDATE;
 IF NOT FOUND OR q.deleted_at IS NOT NULL OR q.customer_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.businesses b WHERE b.id=q.business_id AND upper(b.shortcode) IN ('GCP','PPS')) THEN RAISE EXCEPTION 'quote_not_found'; END IF;
 IF _action='approve' AND q.status IN ('approved','accepted','won','converted') THEN RETURN 'already_approved'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.platform_customers c WHERE c.id=q.customer_id AND c.business_id=q.business_id AND c.deleted_at IS NULL) OR q.sent_at IS NULL OR q.status NOT IN ('sent','viewed','changes_requested') OR (q.valid_until IS NOT NULL AND q.valid_until<CURRENT_DATE) THEN RAISE EXCEPTION 'quote_not_eligible'; END IF;
 IF _action='approve' THEN
 IF _name IS NULL OR length(btrim(_name)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid_name'; END IF;
 UPDATE public.platform_quotes SET status='approved',approved_by=btrim(_name),approved_at=now(),accepted_at=now() WHERE id=q.id;
 RETURN 'approved';
 ELSIF _action='request_changes' THEN
 IF _notes IS NULL OR length(btrim(_notes)) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'invalid_notes'; END IF;
 UPDATE public.platform_quotes SET status='changes_requested',change_request_notes=btrim(_notes),change_requested_at=now() WHERE id=q.id;
 RETURN 'changes_requested';
 END IF;
 RAISE EXCEPTION 'invalid_action';
END $$;
REVOKE ALL ON FUNCTION public.transition_public_quote(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.transition_public_quote(uuid,text,text,text) TO service_role;

-- Retain the pricing read's single-snapshot contract while closing unpublished draft reads.
DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.quote_public_pricing(uuid)'::regprocedure) INTO def;
 def:=replace(def,'q.id = _quote_id AND q.deleted_at IS NULL','q.id = _quote_id AND q.deleted_at IS NULL AND q.customer_id IS NOT NULL AND q.status <> ''draft'' AND (q.sent_at IS NOT NULL OR q.status IN (''approved'',''accepted'',''won'',''converted''))');
 IF def NOT LIKE '%q.sent_at IS NOT NULL%' THEN RAISE EXCEPTION 'pricing_visibility_anchor_missing'; END IF;
 EXECUTE def;
END $$;
-- Alternate ownership route: browser users cannot create/reassign a business to another workspace.
REVOKE INSERT,UPDATE,DELETE ON public.businesses FROM PUBLIC,anon,authenticated;
DO $$ DECLARE c record; BEGIN
 FOR c IN SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='businesses' LOOP
 EXECUTE format('REVOKE INSERT (%I), UPDATE (%I), REFERENCES (%I) ON public.businesses FROM PUBLIC,anon,authenticated',c.column_name,c.column_name,c.column_name);
 IF c.column_name NOT IN ('id','workspace_id','created_at') THEN EXECUTE format('GRANT UPDATE (%I) ON public.businesses TO authenticated',c.column_name); END IF;
 END LOOP;
END $$;
GRANT ALL ON public.businesses TO service_role;
CREATE POLICY security_no_business_provision ON public.businesses AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(false);
CREATE POLICY security_no_business_delete ON public.businesses AS RESTRICTIVE FOR DELETE TO authenticated USING(false);
CREATE POLICY security_business_metadata_update ON public.businesses AS RESTRICTIVE FOR UPDATE TO authenticated
 USING(EXISTS(SELECT 1 FROM public.workspaces w WHERE w.id=businesses.workspace_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))
 WITH CHECK(EXISTS(SELECT 1 FROM public.workspaces w WHERE w.id=businesses.workspace_id AND w.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')));
CREATE OR REPLACE FUNCTION public.guard_business_identity() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id) THEN RAISE EXCEPTION 'business_identity_is_server_managed' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_business_identity() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_business_identity() TO service_role;
CREATE TRIGGER security_business_identity BEFORE UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION public.guard_business_identity();
