-- Forward-compatible defensive remediation. No customer data or historical balances rewritten.
-- Pending operator approval under the project standing SQL approval rule.

CREATE OR REPLACE FUNCTION public.security_actor_matches(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT _user_id IS NOT NULL AND coalesce(((auth.jwt()->>'role') = 'service_role' OR _user_id = auth.uid()), false)
$$;
REVOKE ALL ON FUNCTION public.security_actor_matches(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.security_actor_matches(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.finance_is_business_owner(_user_id uuid, _business_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT EXISTS (SELECT 1 FROM businesses b JOIN workspaces w ON w.id = b.workspace_id
                 WHERE b.id = _business_id AND w.owner_user_id = _user_id))
$function$;

CREATE OR REPLACE FUNCTION public.find_duplicate_customers(_business_id uuid, _phone text DEFAULT NULL::text, _email text DEFAULT NULL::text)
 RETURNS SETOF platform_customers
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT * FROM public.platform_customers WHERE public.has_business_access(auth.uid(), _business_id) AND NOT public.is_restricted_climber(auth.uid()) AND business_id=_business_id AND ((_phone IS NOT NULL AND phone=_phone) OR (_email IS NOT NULL AND email=_email)) ORDER BY created_at DESC LIMIT 5 $function$;

CREATE OR REPLACE FUNCTION public.find_duplicate_leads(_business_id uuid, _phone text DEFAULT NULL::text, _email text DEFAULT NULL::text)
 RETURNS SETOF platform_leads
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT * FROM public.platform_leads WHERE public.has_business_access(auth.uid(), _business_id) AND NOT public.is_restricted_climber(auth.uid()) AND business_id=_business_id AND lead_status NOT IN ('lost') AND ((_phone IS NOT NULL AND inquiry_phone=_phone) OR (_email IS NOT NULL AND inquiry_email=_email)) ORDER BY created_at DESC LIMIT 5 $function$;

CREATE OR REPLACE FUNCTION public.generate_next_number(_business_id uuid, _record_type text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _prefix text;
  _next integer;
  _padding integer;
  _shortcode text;
  _result text;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND NOT public.has_business_access(auth.uid(), _business_id) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF public.is_restricted_climber(auth.uid()) THEN RAISE EXCEPTION 'Arborist-only account: unrelated API denied.' USING ERRCODE='42501'; END IF;
  SELECT prefix, next_number, padding_length INTO _prefix, _next, _padding
  FROM public.numbering_sequences
  WHERE business_id = _business_id AND record_type = _record_type
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No numbering sequence found for business % record type %', _business_id, _record_type;
  END IF;

  SELECT shortcode INTO _shortcode FROM public.businesses WHERE id = _business_id;

  _result := _shortcode || '-' || _prefix || '-' || lpad(_next::text, _padding, '0');

  UPDATE public.numbering_sequences
  SET next_number = _next + 1, updated_at = now()
  WHERE business_id = _business_id AND record_type = _record_type;

  RETURN _result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_business_ids(_user_id uuid)
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ SELECT business_id FROM public.user_business_access WHERE public.security_actor_matches(_user_id) AND NOT public.is_restricted_climber(auth.uid()) AND user_id=_user_id AND active_status='active' $function$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid, _business_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN NOT public.security_actor_matches(_user_id) THEN NULL ELSE CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.workspaces w
      JOIN public.businesses b ON b.workspace_id = w.id
      WHERE w.owner_user_id = _user_id AND b.id = _business_id
    ) THEN 'owner'
    ELSE (
      SELECT uba.role_name
      FROM public.user_business_access uba
      WHERE uba.user_id = _user_id
        AND uba.business_id = _business_id
        AND uba.active_status = 'active'
      ORDER BY CASE uba.role_name
        WHEN 'owner' THEN 1
        WHEN 'manager' THEN 2
        WHEN 'crew' THEN 3
        ELSE 4
      END
      LIMIT 1
    )
  END END;
$function$;

CREATE OR REPLACE FUNCTION public.has_business_access(_user_id uuid, _business_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT EXISTS (
    SELECT 1 FROM public.user_business_access
    WHERE user_id = _user_id AND business_id = _business_id AND active_status = 'active'
  )
  OR EXISTS (
    SELECT 1 FROM public.workspaces w
    JOIN public.businesses b ON b.workspace_id = w.id
    WHERE w.owner_user_id = _user_id AND b.id = _business_id
  ))
$function$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  ))
$function$;

CREATE OR REPLACE FUNCTION public.is_workspace_owner(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT EXISTS (SELECT 1 FROM public.workspaces WHERE owner_user_id = _user_id))
$function$;

CREATE OR REPLACE FUNCTION public.sms_upsert_conversation(_business_id uuid, _customer_phone text, _direction text, _preview text, _customer_display_name text DEFAULT NULL::text, _customer_id uuid DEFAULT NULL::uuid, _increment_unread boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _conv_id uuid;
BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND NOT public.user_has_any_role(auth.uid(), _business_id, ARRAY['owner','office_manager','manager']) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF _customer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.platform_customers c WHERE c.id=_customer_id AND c.business_id=_business_id) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF public.is_restricted_climber(auth.uid()) THEN RAISE EXCEPTION 'Arborist-only account: unrelated API denied.' USING ERRCODE='42501'; END IF;
  INSERT INTO public.sms_conversations AS c (
    business_id, customer_phone, customer_display_name, customer_id,
    last_message_at, last_message_preview, last_message_direction,
    unread_count
  )
  VALUES (
    _business_id, _customer_phone, _customer_display_name, _customer_id,
    now(), left(coalesce(_preview, ''), 100), _direction,
    CASE WHEN _increment_unread THEN 1 ELSE 0 END
  )
  ON CONFLICT (business_id, customer_phone) DO UPDATE
    SET last_message_at        = now(),
        last_message_preview   = left(coalesce(_preview, ''), 100),
        last_message_direction = _direction,
        unread_count           = CASE
                                   WHEN _increment_unread THEN c.unread_count + 1
                                   ELSE c.unread_count
                                 END,
        customer_display_name  = COALESCE(c.customer_display_name, _customer_display_name),
        customer_id            = COALESCE(c.customer_id, _customer_id),
        updated_at             = now()
  RETURNING c.id INTO _conv_id;

  RETURN _conv_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.user_has_any_role(_user_id uuid, _business_id uuid, _roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT
    (
      'owner' = ANY(_roles)
      AND EXISTS (
        SELECT 1
        FROM public.workspaces w
        JOIN public.businesses b ON b.workspace_id = w.id
        WHERE w.owner_user_id = _user_id
          AND b.id = _business_id
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.user_business_access uba
      WHERE uba.user_id = _user_id
        AND uba.business_id = _business_id
        AND uba.role_name = ANY(_roles)
        AND uba.active_status = 'active'
    ))
$function$;

CREATE OR REPLACE FUNCTION public.user_has_role(_user_id uuid, _business_id uuid, _role text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.security_actor_matches(_user_id) AND (SELECT
    -- workspace owners are always 'owner'
    (
      _role = 'owner'
      AND EXISTS (
        SELECT 1
        FROM public.workspaces w
        JOIN public.businesses b ON b.workspace_id = w.id
        WHERE w.owner_user_id = _user_id
          AND b.id = _business_id
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.user_business_access uba
      WHERE uba.user_id = _user_id
        AND uba.business_id = _business_id
        AND uba.role_name = _role
        AND uba.active_status = 'active'
    ))
$function$;

-- Remove anonymous/default EXECUTE from every application definer. Trigger execution is not blocked.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature, p.proname, p.prorettype='trigger'::regtype AS trigger_fn
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef LOOP
 EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.signature);
 EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.signature);
 -- Preserve legitimate UI/policy callers explicitly; do not rely on inherited PUBLIC execution.
 IF NOT f.trigger_fn AND f.proname IN ('has_role','has_business_access','is_workspace_owner','get_user_role',
 'user_has_role','user_has_any_role','get_user_business_ids','finance_is_business_owner','finance_import_bank_csv',
 'find_duplicate_customers','find_duplicate_leads','generate_next_number','close_clock_session_with_reason',
 'flag_stale_clock_sessions','get_audit_logs_filtered','get_email_send_log_filtered','get_yearly_trimming_count',
 'get_yearly_trimming_for_job','get_yearly_trimming_roster','set_yearly_trimming_for_job','sms_upsert_conversation',
 'invoice_accepted_quote','climber_session','climber_can_work','is_restricted_climber',
 'arborist_can_access','arborist_can_review','arborist_photo_access','website_analytics_summary') THEN
 EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);
 END IF;
 IF f.trigger_fn OR f.proname IN ('read_email_batch','delete_email','move_to_dlq','enqueue_email',
 'backfill_jobber_to_platform','create_business_notification','get_business_recipient_user_ids',
 'create_yearly_auto_job','process_yearly_autoschedule','run_jobber_auto_sync','email_queue_dispatch','email_queue_wake') THEN
 EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', f.signature);
 END IF;
 END LOOP;
END $$;
-- Policies evaluating identity helpers must not apply to anon after helper revocation.
DO $$ DECLARE p record; BEGIN
 FOR p IN SELECT * FROM pg_policies WHERE schemaname='public' AND roles && ARRAY['public','anon']::name[]
 AND concat(qual,' ',with_check) ~ '(has_business_access|is_workspace_owner|has_role|user_has_role|user_has_any_role)\(' LOOP
 EXECUTE format('ALTER POLICY %I ON %I.%I TO authenticated',p.policyname,p.schemaname,p.tablename);
 END LOOP;
END $$;
-- Integration credentials and portal capabilities are server-only; no browser bypass.
REVOKE ALL ON public.jobber_tokens, public.customer_portal_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.jobber_tokens, public.customer_portal_tokens TO service_role;
-- Active assignments remain unchanged. Owners may only manage access inside their own workspace.
ALTER POLICY "Owner manages access" ON public.user_business_access
 USING (EXISTS (SELECT 1 FROM public.businesses b JOIN public.workspaces w ON w.id=b.workspace_id WHERE b.id=user_business_access.business_id AND w.owner_user_id=(select auth.uid())))
 WITH CHECK (EXISTS (SELECT 1 FROM public.businesses b JOIN public.workspaces w ON w.id=b.workspace_id WHERE b.id=user_business_access.business_id AND w.owner_user_id=(select auth.uid())));
-- Public intake is handled by validated server entrypoints, never direct table insertion.
DO $$ DECLARE p record; BEGIN
 FOR p IN SELECT * FROM pg_policies WHERE schemaname='public' AND tablename IN ('platform_leads','leads','job_applications')
 AND cmd='INSERT' AND roles && ARRAY['public','anon']::name[] LOOP
 EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,p.tablename);
 END LOOP;
END $$;

CREATE TABLE public.security_rate_windows (
 key text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), requests integer NOT NULL DEFAULT 0
);
GRANT ALL ON public.security_rate_windows TO service_role;
ALTER TABLE public.security_rate_windows ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.security_take_rate_limit(_key text, _limit integer, _seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer; BEGIN
 IF length(_key) NOT BETWEEN 1 AND 200 OR _limit NOT BETWEEN 1 AND 1000 OR _seconds NOT BETWEEN 1 AND 86400 THEN RAISE EXCEPTION 'invalid_limit'; END IF;
 INSERT INTO public.security_rate_windows AS r(key,window_start,requests) VALUES (_key,now(),1)
 ON CONFLICT(key) DO UPDATE SET
 requests=CASE WHEN r.window_start<=now()-make_interval(secs=>_seconds) THEN 1 ELSE r.requests+1 END,
 window_start=CASE WHEN r.window_start<=now()-make_interval(secs=>_seconds) THEN now() ELSE r.window_start END
 RETURNING requests INTO n;
 RETURN n<=_limit;
END $$;
REVOKE ALL ON FUNCTION public.security_take_rate_limit(text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_take_rate_limit(text,integer,integer) TO service_role;
ALTER TABLE public.platform_customers ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS platform_customers_email_literal_idx ON public.platform_customers(lower(btrim(email))) WHERE deleted_at IS NULL;
CREATE OR REPLACE FUNCTION public.portal_exact_customers(_email text)
RETURNS TABLE(id uuid, display_name text, email text, phone text, business_id uuid, do_not_contact_flag boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT c.id,c.display_name,c.email,c.phone,c.business_id,c.do_not_contact_flag
 FROM public.platform_customers c WHERE c.deleted_at IS NULL AND lower(btrim(c.customer_status))='active' AND c.do_not_contact_flag IS NOT TRUE AND lower(btrim(c.email))=lower(btrim(_email))
 ORDER BY c.created_at,c.id
$$;
REVOKE ALL ON FUNCTION public.portal_exact_customers(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.portal_exact_customers(text) TO service_role;
CREATE OR REPLACE FUNCTION public.portal_issue_link(_email text, _token_hash text, _expires_at timestamptz, _payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF _token_hash !~ '^[0-9a-f]{64}$' OR _expires_at<=now() OR _expires_at>now()+interval '31 minutes' OR _payload->>'to' IS DISTINCT FROM _email THEN RAISE EXCEPTION 'invalid_link'; END IF;
 INSERT INTO public.customer_portal_tokens(email,token_hash,expires_at) VALUES(_email,_token_hash,_expires_at);
 INSERT INTO public.email_send_log(message_id,template_name,recipient_email,status) VALUES(_payload->>'message_id','customer-portal-magic-link',_email,'pending');
 PERFORM public.enqueue_email('transactional_emails',_payload);
END $$;
REVOKE ALL ON FUNCTION public.portal_issue_link(text,text,timestamptz,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_link(text,text,timestamptz,jsonb) TO service_role;
-- Single-use expiring state; no raw token material stored.
ALTER TABLE public.jobber_tokens ADD COLUMN IF NOT EXISTS business_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS jobber_tokens_business_idx ON public.jobber_tokens(business_id);
CREATE TABLE public.jobber_oauth_states (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL, business_id uuid NOT NULL,
 expires_at timestamptz NOT NULL, consumed_at timestamptz
);
GRANT ALL ON public.jobber_oauth_states TO service_role;
ALTER TABLE public.jobber_oauth_states ENABLE ROW LEVEL SECURITY;
CREATE INDEX jobber_oauth_states_user_idx ON public.jobber_oauth_states(user_id,expires_at);
CREATE OR REPLACE FUNCTION public.jobber_consume_oauth_state(_hash text,_user_id uuid,_business_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer; BEGIN
 UPDATE public.jobber_oauth_states SET consumed_at=now() WHERE token_hash=_hash AND user_id=_user_id AND business_id=_business_id AND consumed_at IS NULL AND expires_at>now();
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION public.jobber_consume_oauth_state(text,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.jobber_consume_oauth_state(text,uuid,uuid) TO service_role;
-- Fail the migration if privileged queue calls are effectively executable through inherited grants.
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('read_email_batch','delete_email','move_to_dlq','enqueue_email') LOOP
 IF has_function_privilege('anon',f.oid,'EXECUTE') OR has_function_privilege('authenticated',f.oid,'EXECUTE') OR NOT has_function_privilege('service_role',f.oid,'EXECUTE') THEN RAISE EXCEPTION 'queue_grant_postcondition_failed'; END IF;
 END LOOP;
END $$;
-- No historical balance rewrite and no replay. New deliveries reconcile in one transaction.
CREATE TABLE public.payment_reconciliation_keys (
 provider_payment_id text PRIMARY KEY, provider_session_id text UNIQUE,
 event_id text NOT NULL, payment_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.payment_reconciliation_keys TO service_role;
ALTER TABLE public.payment_reconciliation_keys ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reconcile_stripe_payment(
 _event_id text, _event_type text, _livemode boolean, _session_id text,
 _payment_id text, _amount_cents bigint, _currency text, _paid boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.stripe_events; intent public.payment_intents; inv public.platform_invoices;
 paid_id uuid; tip_c bigint; amount_c bigint; balance_c bigint; paid_c bigint; is_dep boolean; payment_num text;
BEGIN
 IF _event_id IS NULL OR _event_type IS NULL OR _payment_id IS NULL OR _amount_cents IS NULL OR _currency IS NULL OR _paid IS DISTINCT FROM true OR _event_id !~ '^evt_' OR _event_type NOT IN ('checkout.session.completed','checkout.session.async_payment_succeeded','payment_intent.succeeded')
 OR _payment_id !~ '^pi_' OR _currency <> 'usd' OR _amount_cents<=0 OR NOT _paid THEN RAISE EXCEPTION 'invalid_payment_state'; END IF;
 -- An insert failure aborts; existing failed/processing events may retry. Success alone short-circuits.
 INSERT INTO public.stripe_events(id,event_type,livemode,payload,processing_status)
 VALUES(_event_id,_event_type,_livemode,jsonb_build_object('id',_event_id,'type',_event_type),'processing') ON CONFLICT(id) DO NOTHING;
 SELECT * INTO e FROM public.stripe_events WHERE id=_event_id FOR UPDATE;
 IF e.processing_status='success' THEN RETURN jsonb_build_object('duplicate',true); END IF;
 -- Independent Stripe events referring to one charge serialize before touching the invoice.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_payment_id,0));
 IF EXISTS(SELECT 1 FROM public.payment_reconciliation_keys WHERE provider_payment_id=_payment_id OR (_session_id IS NOT NULL AND provider_session_id=_session_id)) THEN
 UPDATE public.stripe_events SET processing_status='success' WHERE id=_event_id;
 RETURN jsonb_build_object('duplicate',true);
 END IF;
 -- Preserve old ledger credit: never credit an already-recorded provider reference again.
 IF EXISTS(SELECT 1 FROM public.platform_payments WHERE reference_number IN (_payment_id,_session_id) AND status IN ('completed','succeeded','paid') AND NOT is_refund) THEN
 INSERT INTO public.payment_reconciliation_keys(provider_payment_id,provider_session_id,event_id) VALUES(_payment_id,_session_id,_event_id);
 UPDATE public.stripe_events SET processing_status='success' WHERE id=_event_id;
 RETURN jsonb_build_object('duplicate',true,'legacy',true);
 END IF;
 SELECT * INTO intent FROM public.payment_intents
 WHERE (_session_id IS NOT NULL AND provider_session_id=_session_id) OR provider_payment_intent_id=_payment_id
 ORDER BY created_at LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_registered'; END IF;
 IF intent.currency<>'usd' THEN RAISE EXCEPTION 'currency_mismatch'; END IF;
 tip_c:=round(greatest(coalesce((intent.metadata_json->>'tip_amount')::numeric,0),0)*100);
 amount_c:=round(intent.amount*100);
 IF amount_c<=0 OR amount_c+tip_c<>_amount_cents THEN RAISE EXCEPTION 'payment_amount_mismatch'; END IF;
 is_dep:=coalesce(intent.metadata_json->>'payment_type','balance')='deposit';
 IF intent.invoice_id IS NOT NULL THEN
 SELECT * INTO inv FROM public.platform_invoices WHERE id=intent.invoice_id AND business_id=intent.business_id FOR UPDATE;
 IF NOT FOUND OR inv.customer_id IS DISTINCT FROM intent.customer_id THEN RAISE EXCEPTION 'payment_scope_mismatch'; END IF;
 END IF;
 IF intent.customer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.platform_customers WHERE id=intent.customer_id AND business_id=intent.business_id) THEN RAISE EXCEPTION 'customer_scope_mismatch'; END IF;
 payment_num:=public.generate_next_number(intent.business_id,'payment');
 INSERT INTO public.platform_payments(business_id,payment_number,invoice_id,customer_id,amount,tip_amount,method,reference_number,status,payment_date,is_deposit,is_refund,notes)
 VALUES(intent.business_id,payment_num,intent.invoice_id,intent.customer_id,amount_c/100.0,tip_c/100.0,'card',_payment_id,'completed',CURRENT_DATE,is_dep,false,'Stripe payment') RETURNING id INTO paid_id;
 IF intent.invoice_id IS NOT NULL THEN
 paid_c:=round(coalesce(inv.amount_paid,0)*100)+amount_c;
 balance_c:=greatest(0,round(inv.total*100)-paid_c);
 UPDATE public.platform_invoices SET amount_paid=paid_c/100.0,balance_due=balance_c/100.0,
 status=CASE WHEN balance_c=0 THEN 'paid' ELSE 'partial' END,
 paid_at=CASE WHEN balance_c=0 THEN now() ELSE paid_at END,
 deposit_paid=CASE WHEN deposit_required AND paid_c>=round(coalesce(deposit_amount,0)*100) THEN true ELSE deposit_paid END WHERE id=inv.id;
 END IF;
 UPDATE public.payment_intents SET status='completed',completed_at=now(),provider_payment_intent_id=_payment_id WHERE id=intent.id;
 UPDATE public.tap_to_pay_transactions SET status='completed' WHERE payment_intent_id=intent.id;
 INSERT INTO public.payment_reconciliation_keys(provider_payment_id,provider_session_id,event_id,payment_id) VALUES(_payment_id,_session_id,_event_id,paid_id);
 INSERT INTO public.payment_webhook_events(event_id,event_type,provider,business_id,payload_json,processed,processed_at)
 SELECT _event_id,_event_type,'stripe',intent.business_id,jsonb_build_object('id',_event_id,'type',_event_type),true,now()
 WHERE NOT EXISTS(SELECT 1 FROM public.payment_webhook_events WHERE event_id=_event_id);
 UPDATE public.stripe_events SET processing_status='success',business_id=intent.business_id,related_entity_type='invoice',related_entity_id=intent.invoice_id,error_message=NULL WHERE id=_event_id;
 RETURN jsonb_build_object('duplicate',false,'payment_id',paid_id);
END $$;
REVOKE ALL ON FUNCTION public.reconcile_stripe_payment(text,text,boolean,text,text,bigint,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_stripe_payment(text,text,boolean,text,text,bigint,text,boolean) TO service_role;

-- Browser uploads cannot bypass the bounded upload endpoint. Existing private objects and staff reads remain.
DROP POLICY IF EXISTS "Anyone can upload application files" ON storage.objects;
-- New reconciliation and credential rows must not be forged from the browser.
REVOKE INSERT,UPDATE,DELETE ON public.payment_intents, public.terminal_sessions, public.tap_to_pay_transactions, public.stripe_events, public.payment_webhook_events FROM anon,authenticated;
GRANT ALL ON public.payment_intents, public.terminal_sessions, public.tap_to_pay_transactions, public.stripe_events, public.payment_webhook_events TO service_role;

ALTER POLICY "Users create lead files" ON public.platform_lead_files
 WITH CHECK (public.has_business_access((select auth.uid()),business_id) AND EXISTS(SELECT 1 FROM public.platform_leads l WHERE l.id=platform_lead_files.lead_id AND l.business_id=platform_lead_files.business_id));
-- Always require tenant membership even when an older permissive global-role policy also allows a row.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['platform_customers','platform_quotes','platform_invoices','platform_payments','platform_jobs','platform_crew_members','jobber_jobs','payment_provider_accounts','business_settings'] LOOP
 EXECUTE format('CREATE POLICY security_business_scope ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_business_access((select auth.uid()),business_id)) WITH CHECK (public.has_business_access((select auth.uid()),business_id))',t);
 END LOOP;
END $$;
