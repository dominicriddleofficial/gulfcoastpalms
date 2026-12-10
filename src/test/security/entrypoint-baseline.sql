-- Narrow synthetic workflow fixture, not production-schema evidence; no live records.
-- Customer deletion state must come from the staged correction, never an invented baseline column.

    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('fixture.uid',true),'')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('role',current_setting('fixture.role',true)) $$;
    CREATE TYPE public.app_role AS ENUM ('admin','user','operations','team_leader','limited_staff','manager');
    CREATE TABLE public.workspaces(id uuid PRIMARY KEY,owner_user_id uuid,name text,status text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
    CREATE TABLE public.businesses(id uuid PRIMARY KEY,workspace_id uuid,shortcode text);
    CREATE TABLE public.user_business_access(id uuid DEFAULT gen_random_uuid(),user_id uuid,business_id uuid,role_name text,active_status text,can_manage_payments boolean);
    CREATE TABLE public.user_roles(user_id uuid,role public.app_role);
    CREATE TABLE public.sms_opt_outs(id uuid,business_id uuid,phone text,reason text);
    CREATE POLICY "Members view opt outs" ON public.sms_opt_outs FOR SELECT USING(business_id IS NULL);
    ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Owner manages workspace" ON public.workspaces FOR ALL TO authenticated USING(owner_user_id=auth.uid());
    CREATE TABLE public.arborist_climber_access(user_id uuid);
    CREATE FUNCTION public.is_restricted_climber(_user_id uuid) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.arborist_climber_access WHERE user_id=_user_id) $$;
    CREATE FUNCTION public.has_business_access(uuid,uuid) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT false $$;
    CREATE TABLE public.platform_customers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid,display_name text,email text,phone text,do_not_contact_flag boolean DEFAULT false,customer_status text NOT NULL DEFAULT 'active',created_at timestamptz DEFAULT now());
    CREATE TABLE public.platform_leads(id uuid DEFAULT gen_random_uuid(),business_id uuid,lead_status text,inquiry_phone text,inquiry_email text,created_at timestamptz DEFAULT now());
    CREATE TABLE public.leads(id uuid);
    CREATE TABLE public.job_applications(id uuid);
    CREATE TABLE public.platform_quotes(id uuid PRIMARY KEY,business_id uuid,customer_id uuid,deleted_at timestamptz,status text,sent_at timestamptz,valid_until date,accepted_snapshot jsonb,approved_by text,approved_at timestamptz,accepted_at timestamptz,change_request_notes text,change_requested_at timestamptz);
    CREATE TABLE public.platform_jobs(id uuid,business_id uuid);
    CREATE TABLE public.platform_crew_members(id uuid,business_id uuid);
    CREATE TABLE public.jobber_jobs(id uuid,business_id uuid);
    CREATE TABLE public.payment_provider_accounts(id uuid,business_id uuid);
    CREATE TABLE public.business_settings(id uuid,business_id uuid);
    CREATE TABLE public.platform_lead_files(id uuid,business_id uuid,lead_id uuid);
    CREATE TABLE public.jobber_tokens(id uuid PRIMARY KEY DEFAULT gen_random_uuid());
    CREATE TABLE public.customer_portal_tokens(id uuid DEFAULT gen_random_uuid(),email text,token_hash text,expires_at timestamptz,consumed_at timestamptz,used_at timestamptz);
    CREATE TABLE public.email_send_log(message_id text,template_name text,recipient_email text,status text);
    CREATE TABLE public.numbering_sequences(business_id uuid,record_type text,prefix text,next_number integer,padding_length integer,updated_at timestamptz);
    CREATE TABLE public.sms_conversations(id uuid DEFAULT gen_random_uuid(),business_id uuid,customer_phone text,customer_display_name text,customer_id uuid,last_message_at timestamptz,last_message_preview text,last_message_direction text,unread_count integer,updated_at timestamptz,UNIQUE(business_id,customer_phone));
    CREATE TABLE public.stripe_events(id text PRIMARY KEY,event_type text,business_id uuid,related_entity_type text,related_entity_id uuid,payload jsonb,livemode boolean,processing_status text,error_message text);
    CREATE TABLE public.platform_invoices(id uuid PRIMARY KEY,business_id uuid,customer_id uuid,total numeric,amount_paid numeric DEFAULT 0,balance_due numeric,status text,paid_at timestamptz,deposit_required boolean DEFAULT false,deposit_amount numeric DEFAULT 0,deposit_paid boolean DEFAULT false);
    CREATE TABLE public.payment_intents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid,invoice_id uuid,customer_id uuid,provider_session_id text,provider_payment_intent_id text,amount numeric,currency text DEFAULT 'usd',status text DEFAULT 'pending',metadata_json jsonb DEFAULT '{}',created_at timestamptz DEFAULT now(),completed_at timestamptz);
    CREATE TABLE public.platform_payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid,payment_number text,invoice_id uuid,customer_id uuid,amount numeric,tip_amount numeric,method text,reference_number text,status text,payment_date date,is_deposit boolean,is_refund boolean,notes text);
    CREATE TABLE public.tap_to_pay_transactions(id uuid,payment_intent_id uuid,status text);
    CREATE TABLE public.terminal_sessions(id uuid);
    CREATE TABLE public.payment_webhook_events(event_id text,event_type text,provider text,business_id uuid,payload_json jsonb,processed boolean,processed_at timestamptz);
    CREATE TABLE storage.objects(id uuid,name text,bucket_id text);
    ALTER TABLE public.user_business_access ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Owner manages access" ON public.user_business_access FOR ALL TO authenticated USING(true) WITH CHECK(true);
    CREATE POLICY "Users create lead files" ON public.platform_lead_files FOR INSERT TO authenticated WITH CHECK(true);
    CREATE POLICY "Public can submit leads" ON public.platform_leads FOR INSERT TO anon,authenticated WITH CHECK(true);
    CREATE POLICY "Anyone can insert leads" ON public.leads FOR INSERT TO anon,authenticated WITH CHECK(true);
    CREATE POLICY "Anyone can submit applications" ON public.job_applications FOR INSERT TO anon,authenticated WITH CHECK(true);
    CREATE POLICY "Anyone can upload application files" ON storage.objects FOR INSERT WITH CHECK(true);
    CREATE FUNCTION public.read_email_batch(text,integer,integer) RETURNS SETOF text LANGUAGE sql SECURITY DEFINER AS $$ SELECT 'fixture'::text $$;
    CREATE FUNCTION public.delete_email(text,bigint) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT true $$;
    CREATE FUNCTION public.move_to_dlq(text,text,bigint,jsonb) RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$ SELECT true $$;
    CREATE FUNCTION public.enqueue_email(text,jsonb) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER AS $$ BEGIN IF current_setting('fixture.queue_fail',true)='yes' THEN RAISE EXCEPTION 'fixture queue failure'; END IF; RETURN 1; END $$;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO anon,authenticated,service_role;
    INSERT INTO public.workspaces(id,owner_user_id) VALUES('11111111-1111-4111-8111-111111111111','44444444-4444-4444-8444-444444444444');
    INSERT INTO public.businesses VALUES('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','PPS');
    INSERT INTO public.platform_customers(id,business_id,display_name,email,phone) VALUES('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Synthetic customer','Owner_%@Example.com','0000000000');
    INSERT INTO public.numbering_sequences VALUES('11111111-1111-4111-8111-111111111111','payment','PAY',1,6,now());
  
CREATE TABLE public.platform_user_profiles(user_id uuid PRIMARY KEY,email text,display_name text,must_change_password boolean DEFAULT false,crew_tracking_consent_at timestamptz);
ALTER TABLE storage.objects ADD COLUMN metadata jsonb;
ALTER TABLE public.platform_jobs ADD COLUMN customer_id uuid, ADD COLUMN property_id uuid, ADD COLUMN job_number text, ADD COLUMN title text, ADD COLUMN description text, ADD COLUMN job_type text, ADD COLUMN status text, ADD COLUMN priority text, ADD COLUMN tags jsonb, ADD COLUMN scheduled_start date, ADD COLUMN scheduled_end date, ADD COLUMN estimated_duration_minutes integer, ADD COLUMN subtotal numeric, ADD COLUMN tax_total numeric, ADD COLUMN total numeric, ADD COLUMN internal_notes text, ADD COLUMN client_notes text, ADD COLUMN origin text, ADD COLUMN source text, ADD COLUMN is_read_only boolean, ADD COLUMN deleted_at timestamptz;
ALTER TABLE public.platform_jobs ALTER COLUMN id SET DEFAULT gen_random_uuid();
CREATE TABLE public.platform_job_visits(id uuid DEFAULT gen_random_uuid(),business_id uuid,job_id uuid,visit_number integer,title text,status text,scheduled_date date,scheduled_start_time time,scheduled_end_time time,property_id uuid,internal_notes text);
ALTER TABLE public.platform_customers ADD COLUMN yearly_trimming boolean DEFAULT false;
ALTER TABLE public.platform_leads ADD COLUMN inquiry_name text,ADD COLUMN requested_service text,ADD COLUMN requested_service_category text,ADD COLUMN message text,ADD COLUMN source_name text,ADD COLUMN urgency_level text,ADD COLUMN lead_source text,ADD COLUMN raw_payload_json jsonb,ADD COLUMN website_origin text,ADD COLUMN landing_page_url text,ADD COLUMN referrer_url text,ADD COLUMN utm_source text,ADD COLUMN utm_medium text,ADD COLUMN utm_campaign text,ADD COLUMN utm_content text,ADD COLUMN utm_term text;
ALTER TABLE public.leads ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.leads ADD COLUMN name text,ADD COLUMN phone text,ADD COLUMN email text,ADD COLUMN source text,ADD COLUMN service text,ADD COLUMN location text,ADD COLUMN message text,ADD COLUMN sqft integer,ADD COLUMN lead_source text;
CREATE TABLE public.email_drip_enrollments(id uuid DEFAULT gen_random_uuid(),lead_id uuid,business_id uuid,sequence_type text,current_step integer,next_send_at timestamptz,status text);
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.create_yearly_auto_job(_source_job_id uuid)
 RETURNS TABLE(out_job_id uuid, out_scheduled_date date, out_created boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _src public.platform_jobs%ROWTYPE;
  _target date;
  _existing_id uuid;
  _existing_date date;
  _new_id uuid;
  _num text;
  _visit public.platform_job_visits%ROWTYPE;
BEGIN
 IF public.is_restricted_climber(auth.uid()) THEN RAISE EXCEPTION 'Arborist-only account: unrelated API denied.' USING ERRCODE='42501'; END IF;
  SELECT * INTO _src FROM public.platform_jobs
   WHERE id = _source_job_id AND deleted_at IS NULL;
  IF NOT FOUND OR _src.customer_id IS NULL OR _src.scheduled_start IS NULL THEN
    RETURN;
  END IF;

  -- Seasonal + forward-only rule: only sources dated July 1, 2026 or later
  -- (and month July or later) are eligible. No archaeology.
  IF _src.scheduled_start::date < DATE '2026-07-01' THEN
    RETURN;
  END IF;
  IF EXTRACT(MONTH FROM _src.scheduled_start) < 7 THEN
    RETURN;
  END IF;

  -- Roll +1 year at a time until strictly in the future.
  _target := (_src.scheduled_start + INTERVAL '1 year')::date;
  WHILE _target <= CURRENT_DATE LOOP
    _target := (_target + INTERVAL '1 year')::date;
  END LOOP;

  SELECT pj.id, pj.scheduled_start INTO _existing_id, _existing_date
  FROM public.platform_jobs pj
  WHERE pj.customer_id = _src.customer_id
    AND pj.deleted_at IS NULL
    AND pj.status IN ('scheduled','in_progress')
    AND pj.scheduled_start BETWEEN (_target - 45) AND (_target + 45)
  ORDER BY ABS(pj.scheduled_start - _target)
  LIMIT 1;

  IF _existing_id IS NOT NULL THEN
    RETURN QUERY SELECT _existing_id, _existing_date, false;
    RETURN;
  END IF;

  _num := public.generate_next_number(_src.business_id, 'job');

  INSERT INTO public.platform_jobs (
    business_id, job_number, customer_id, property_id, title, description,
    job_type, status, priority, tags,
    scheduled_start, scheduled_end, estimated_duration_minutes,
    subtotal, tax_total, total,
    internal_notes, client_notes, origin, source, is_read_only
  ) VALUES (
    _src.business_id, _num, _src.customer_id, _src.property_id, _src.title, _src.description,
    COALESCE(_src.job_type,'one_time'), 'scheduled', COALESCE(_src.priority,'normal'), COALESCE(_src.tags,'[]'::jsonb),
    _target,
    CASE WHEN _src.scheduled_end IS NOT NULL
         THEN (_target + (_src.scheduled_end - _src.scheduled_start))
         ELSE NULL END,
    COALESCE(_src.estimated_duration_minutes, 60),
    COALESCE(_src.subtotal, 0), COALESCE(_src.tax_total, 0), COALESCE(_src.total, 0),
    _src.internal_notes, _src.client_notes, 'yearly_auto', 'platform', false
  ) RETURNING id INTO _new_id;

  SELECT * INTO _visit FROM public.platform_job_visits pv
    WHERE pv.job_id = _src.id
    ORDER BY pv.visit_number ASC NULLS LAST, pv.scheduled_date ASC NULLS LAST
    LIMIT 1;

  IF FOUND THEN
    INSERT INTO public.platform_job_visits (
      business_id, job_id, visit_number, title, status,
      scheduled_date, scheduled_start_time, scheduled_end_time,
      property_id, internal_notes
    ) VALUES (
      _src.business_id, _new_id, 1,
      COALESCE(_visit.title, _src.title),
      'scheduled',
      _target,
      _visit.scheduled_start_time,
      _visit.scheduled_end_time,
      COALESCE(_visit.property_id, _src.property_id),
      NULL
    );
  ELSE
    INSERT INTO public.platform_job_visits (
      business_id, job_id, visit_number, title, status, scheduled_date, property_id
    ) VALUES (
      _src.business_id, _new_id, 1, _src.title, 'scheduled', _target, _src.property_id
    );
  END IF;

  RETURN QUERY SELECT _new_id, _target, true;
END;
$function$;
CREATE OR REPLACE FUNCTION public.process_yearly_autoschedule()
 RETURNS TABLE(created_count integer, skipped_count integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _rec RECORD; _res RECORD; _created int := 0; _skipped int := 0;
BEGIN
 IF public.is_restricted_climber(auth.uid()) THEN RAISE EXCEPTION 'Arborist-only account: unrelated API denied.' USING ERRCODE='42501'; END IF;
 FOR _rec IN
  WITH last_past AS (
   SELECT DISTINCT ON (pj.customer_id) pj.customer_id,pj.id AS job_id,pj.scheduled_start
   FROM public.platform_jobs pj JOIN public.platform_customers c ON c.id=pj.customer_id AND c.yearly_trimming=true
   WHERE pj.deleted_at IS NULL AND pj.status NOT IN ('canceled','cancelled') AND pj.scheduled_start IS NOT NULL
    AND pj.scheduled_start<=CURRENT_DATE-1 AND pj.origin IS DISTINCT FROM 'yearly_auto'
   ORDER BY pj.customer_id,pj.scheduled_start DESC
  ) SELECT lp.customer_id,lp.job_id,lp.scheduled_start FROM last_past lp
  WHERE lp.scheduled_start::date>=DATE '2026-07-01' AND EXTRACT(MONTH FROM lp.scheduled_start)>=7
   AND NOT EXISTS(SELECT 1 FROM public.platform_jobs f WHERE f.customer_id=lp.customer_id AND f.deleted_at IS NULL
    AND f.status IN ('scheduled','in_progress') AND f.scheduled_start>CURRENT_DATE)
 LOOP
  BEGIN
   SELECT * INTO _res FROM public.create_yearly_auto_job(_rec.job_id);
   IF _res.out_created THEN _created:=_created+1; ELSE _skipped:=_skipped+1; END IF;
  EXCEPTION WHEN OTHERS THEN _skipped:=_skipped+1;
  END;
 END LOOP;
 RETURN QUERY SELECT _created,_skipped;
END;
$function$;
CREATE SCHEMA cron;
CREATE TABLE cron.job(jobid bigint,jobname text,schedule text,active boolean,command text);
INSERT INTO cron.job VALUES(1,'synthetic-yearly','26 1 * * *',true,'SELECT public.process_yearly_autoschedule()'),(2,'synthetic-paused','51 * * * *',false,'synthetic-untouched');
