-- Final intake/scheduler candidate; no production execution until exact owner approval.
-- No scheduler invocation, credential backfill, paid-row change, cron change or provider request.
CREATE OR REPLACE FUNCTION public.security_internal_next_number(_business_id uuid, _record_type text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p text; n integer; pad integer; code text;
BEGIN
 SELECT s.prefix,s.next_number,s.padding_length,b.shortcode INTO p,n,pad,code
 FROM public.numbering_sequences s JOIN public.businesses b ON b.id=s.business_id
 WHERE s.business_id=_business_id AND s.record_type=_record_type FOR UPDATE OF s;
 IF NOT FOUND OR n IS NULL OR n<1 OR pad IS NULL OR pad NOT BETWEEN 1 AND 20 OR p IS NULL OR code IS NULL THEN RAISE EXCEPTION 'numbering_unavailable'; END IF;
 UPDATE public.numbering_sequences SET next_number=n+1,updated_at=now() WHERE business_id=_business_id AND record_type=_record_type;
 RETURN code||'-'||p||'-'||lpad(n::text,pad,'0');
END $$;
REVOKE ALL ON FUNCTION public.security_internal_next_number(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_internal_next_number(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.generate_next_number(_business_id uuid, _record_type text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF auth.jwt()->>'role' IS DISTINCT FROM 'service_role' AND public.has_business_access((select auth.uid()),_business_id) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF public.is_restricted_climber((select auth.uid())) THEN RAISE EXCEPTION 'Arborist-only account: unrelated API denied.' USING ERRCODE='42501'; END IF;
 RETURN public.security_internal_next_number(_business_id,_record_type);
END $$;
REVOKE ALL ON FUNCTION public.generate_next_number(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.generate_next_number(uuid,text) TO authenticated,service_role;
-- Preserve the incumbent scheduler body and every eligibility rule; fail if its reviewed anchor drifted.
DO $$ DECLARE d text; anchor text:='public.generate_next_number(_src.business_id, ''job'')'; BEGIN
 SELECT pg_get_functiondef('public.create_yearly_auto_job(uuid)'::regprocedure) INTO d;
 IF length(d)-length(replace(d,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'yearly_allocator_anchor_missing_or_duplicate'; END IF;
 EXECUTE replace(d,anchor,'public.security_internal_next_number(_src.business_id, ''job'')');
END $$;
REVOKE ALL ON FUNCTION public.create_yearly_auto_job(uuid),public.process_yearly_autoschedule() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_yearly_auto_job(uuid),public.process_yearly_autoschedule() TO service_role;

-- Server-fixed budgets. A failed per-network admission does not consume the global budget.
CREATE OR REPLACE FUNCTION public.security_admit_public_request(_network text,_endpoint text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE per_network integer; total integer; BEGIN
 IF _network IS NULL OR _network !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'invalid_network'; END IF;
 CASE _endpoint WHEN 'submit-lead' THEN per_network:=10;total:=200;
 WHEN 'application-upload' THEN per_network:=10;total:=200;
 WHEN 'submit-application' THEN per_network:=5;total:=100;
 ELSE RAISE EXCEPTION 'invalid_endpoint'; END CASE;
 IF NOT public.security_take_rate_limit('public:'||_endpoint||':'||_network,per_network,3600) THEN RETURN false; END IF;
 RETURN public.security_take_rate_limit('public:'||_endpoint||':global',total,3600);
END $$;
REVOKE ALL ON FUNCTION public.security_admit_public_request(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_admit_public_request(text,text) TO service_role;
CREATE TABLE public.security_public_lead_receipts (
 receipt_hash text PRIMARY KEY, expires_at timestamptz NOT NULL,
 lead_id uuid, legacy_id uuid, alert_claimed_at timestamptz
);
REVOKE ALL ON TABLE public.security_rate_windows, public.jobber_oauth_states, public.payment_reconciliation_keys, public.customer_portal_sessions, public.security_public_lead_receipts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.security_public_lead_receipts TO service_role;
ALTER TABLE public.security_public_lead_receipts ENABLE ROW LEVEL SECURITY;
CREATE INDEX security_public_lead_receipts_lead_idx ON public.security_public_lead_receipts(lead_id);
-- A single transaction serializes concurrent contact retries and guards the drip enrollment.
CREATE OR REPLACE FUNCTION public.security_save_public_lead(_receipt text,_lead jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.security_public_lead_receipts; pid uuid; lid uuid; gcp uuid:='b0000000-0000-0000-0000-000000000001'; BEGIN
 IF _receipt IS NULL OR _receipt !~ '^[0-9a-f]{64}$' OR jsonb_typeof(_lead) IS DISTINCT FROM 'object'
 OR length(coalesce(_lead->>'name','')) NOT BETWEEN 1 AND 100
 OR length(coalesce(_lead->>'phone',''))>20 OR length(coalesce(_lead->>'email',''))>255
 OR (coalesce(_lead->>'phone','')='' AND coalesce(_lead->>'email','')='')
 OR length(coalesce(_lead->>'message',''))>4000 OR length(coalesce(_lead->>'service',''))>200
 OR length(coalesce(_lead->>'location',''))>200 OR length(coalesce(_lead->>'source',''))>100
 OR NOT EXISTS(SELECT 1 FROM public.businesses WHERE id=gcp AND shortcode='GCP') THEN RAISE EXCEPTION 'invalid_lead'; END IF;
 INSERT INTO public.security_public_lead_receipts(receipt_hash,expires_at) VALUES(_receipt,now()+interval '10 minutes') ON CONFLICT(receipt_hash) DO NOTHING;
 SELECT * INTO r FROM public.security_public_lead_receipts WHERE receipt_hash=_receipt FOR UPDATE;
 IF r.lead_id IS NOT NULL AND r.expires_at>now() THEN RETURN jsonb_build_object('duplicate',true,'lead_id',r.lead_id); END IF;
 INSERT INTO public.platform_leads(business_id,inquiry_name,inquiry_phone,inquiry_email,requested_service,requested_service_category,message,source_name,urgency_level,lead_status,lead_source,raw_payload_json,website_origin,landing_page_url,referrer_url,utm_source,utm_medium,utm_campaign,utm_content,utm_term)
 VALUES(gcp,_lead->>'name',nullif(_lead->>'phone',''),nullif(_lead->>'email',''),nullif(_lead->>'service',''),nullif(_lead->>'service',''),nullif(_lead->>'message',''),_lead->>'source','normal','new',_lead->>'lead_source',jsonb_build_object('location',_lead->>'location','sqft',_lead->'sqft','source',_lead->>'source'),_lead->>'website_origin',_lead->>'landing_page_url',_lead->>'referrer_url',_lead->>'utm_source',_lead->>'utm_medium',_lead->>'utm_campaign',_lead->>'utm_content',_lead->>'utm_term') RETURNING id INTO pid;
 INSERT INTO public.leads(name,phone,email,source,service,location,message,sqft,lead_source)
 VALUES(_lead->>'name',nullif(_lead->>'phone',''),nullif(_lead->>'email',''),_lead->>'source',nullif(_lead->>'service',''),nullif(_lead->>'location',''),nullif(_lead->>'message',''),round((_lead->>'sqft')::numeric)::integer,_lead->>'lead_source') RETURNING id INTO lid;
 INSERT INTO public.email_drip_enrollments(lead_id,business_id,sequence_type,current_step,next_send_at,status)
 VALUES(lid,gcp,'post_lead',0,now()+interval '5 minutes','active');
 UPDATE public.security_public_lead_receipts SET lead_id=pid,legacy_id=lid,expires_at=now()+interval '10 minutes',alert_claimed_at=NULL WHERE receipt_hash=_receipt;
 RETURN jsonb_build_object('duplicate',false,'lead_id',pid);
END $$;
REVOKE ALL ON FUNCTION public.security_save_public_lead(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_save_public_lead(text,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.security_claim_public_lead_alert(_receipt text,_lead_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE n integer; BEGIN
 UPDATE public.security_public_lead_receipts SET alert_claimed_at=now()
 WHERE receipt_hash=_receipt AND lead_id=_lead_id AND expires_at>now() AND alert_claimed_at IS NULL;
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION public.security_claim_public_lead_alert(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.security_claim_public_lead_alert(text,uuid) TO service_role;
DO $$ DECLARE f regprocedure; BEGIN
 FOREACH f IN ARRAY ARRAY['public.security_internal_next_number(uuid,text)'::regprocedure,'public.create_yearly_auto_job(uuid)'::regprocedure,'public.process_yearly_autoschedule()'::regprocedure,'public.security_admit_public_request(text,text)'::regprocedure,'public.security_save_public_lead(text,jsonb)'::regprocedure,'public.security_claim_public_lead_alert(text,uuid)'::regprocedure] LOOP
  IF has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('authenticated',f,'EXECUTE') OR NOT has_function_privilege('service_role',f,'EXECUTE') THEN RAISE EXCEPTION 'entrypoint_acl_postcondition_failed: %',f; END IF;
 END LOOP;
 IF has_table_privilege('anon','public.security_public_lead_receipts','SELECT') OR has_table_privilege('authenticated','public.security_public_lead_receipts','SELECT') THEN RAISE EXCEPTION 'receipt_privacy_postcondition_failed'; END IF;
 IF NOT has_function_privilege('authenticated','public.generate_next_number(uuid,text)','EXECUTE') THEN RAISE EXCEPTION 'browser_allocator_grant_missing'; END IF;
END $$;
