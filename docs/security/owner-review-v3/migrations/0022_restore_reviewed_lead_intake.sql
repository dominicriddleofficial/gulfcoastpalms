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
