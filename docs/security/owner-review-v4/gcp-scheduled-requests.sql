-- Add a short-lived, single-use credential to existing scheduled posts.
-- Review copy. The schedule rows keep their IDs, flags, times, recipients and bodies.
BEGIN;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
SET LOCAL lock_timeout = '4s';

CREATE SCHEMA gcp_schedule_guard AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA gcp_schedule_guard FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE gcp_schedule_guard.receipts (
  token_hash bytea PRIMARY KEY,
  worker text NOT NULL,
  payload_hash bytea NOT NULL,
  expires_at timestamptz NOT NULL
);
REVOKE ALL ON TABLE gcp_schedule_guard.receipts FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE gcp_schedule_guard.receipts ENABLE ROW LEVEL SECURITY;
CREATE INDEX receipts_expiry ON gcp_schedule_guard.receipts (expires_at);

CREATE FUNCTION gcp_schedule_guard.http_post(
  url text, body jsonb DEFAULT '{}'::jsonb, params jsonb DEFAULT '{}'::jsonb,
  headers jsonb DEFAULT '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds integer DEFAULT 5000
) RETURNS bigint LANGUAGE plpgsql SET search_path = '' AS $guard$
DECLARE
  origin constant text := 'https://qczcwyqpnxknqbmwpvna.supabase.co/functions/v1/';
  worker_name text := substr(url, length(origin) + 1);
  proof text;
  outgoing jsonb;
BEGIN
  IF url IS NULL OR left(url, length(origin)) <> origin OR worker_name NOT IN
     ('process-email-drip','process-review-queue','process-recurring-contracts','process-sms-queue',
      'refresh-kpi-snapshots','system-health-probe','eod-nudge','process-yearly-reminders','jobber-sync')
     OR body IS NULL OR jsonb_typeof(body) <> 'object' OR octet_length(body::text) > 8192 THEN
    RAISE EXCEPTION 'Invalid scheduled destination or payload';
  END IF;
  DELETE FROM gcp_schedule_guard.receipts WHERE expires_at <= statement_timestamp();
  proof := encode(extensions.gen_random_bytes(32), 'hex');
  INSERT INTO gcp_schedule_guard.receipts (token_hash, worker, payload_hash, expires_at)
  VALUES (extensions.digest(proof,'sha256'), worker_name, extensions.digest(body::text,'sha256'), clock_timestamp() + interval '5 minutes');
  SELECT coalesce(jsonb_object_agg(h.key,h.value), '{}'::jsonb) INTO outgoing
    FROM jsonb_each(coalesce(headers,'{}'::jsonb)) h WHERE lower(h.key) <> 'x-gcp-scheduled-run';
  RETURN net.http_post(url,body,params,outgoing || jsonb_build_object('X-GCP-Scheduled-Run',proof),timeout_milliseconds);
END
$guard$;
REVOKE ALL ON FUNCTION gcp_schedule_guard.http_post(text,jsonb,jsonb,jsonb,integer) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.gcp_consume_scheduled_request(p_worker text, p_body jsonb, p_proof text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $guard$
BEGIN
  IF p_proof IS NULL OR p_proof !~ '^[0-9a-f]{64}$' OR p_body IS NULL OR octet_length(p_body::text)>8192 THEN RETURN false; END IF;
  DELETE FROM gcp_schedule_guard.receipts
    WHERE token_hash = extensions.digest(p_proof,'sha256')
      AND worker = p_worker AND payload_hash = extensions.digest(p_body::text,'sha256')
      AND expires_at > clock_timestamp();
  RETURN FOUND;
END
$guard$;
REVOKE ALL ON FUNCTION public.gcp_consume_scheduled_request(text,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gcp_consume_scheduled_request(text,jsonb,text) TO service_role;

-- The migration aborts in full if any reviewed caller changed since inspection.
-- Serializable isolation also aborts on a concurrent change to a reviewed job.
DO $cutover$
DECLARE
  target record;
  job_row cron.job%ROWTYPE;
  definition text;
BEGIN
  FOR target IN SELECT * FROM (VALUES
    ('eod-nudge-dominic','da43fa3062e043be3e513d68f6123f1d'),
    ('eod-nudge-ryan','b5008e544d824679d4cd82978a06a49a'),
    ('process-email-drip-every-5-min','6b80d25d1a6d36e7f9cbd1e4a66fa837'),
    ('process-recurring-contracts-daily','0c4eb9808253ff860b694223831c967f'),
    ('process-review-queue','178c5c8d8465f61b77ed84fbb7301523'),
    ('process-sms-queue-every-minute','0519c31ea4a7b3f84eb706d87177f83a'),
    ('process-yearly-reminders-daily','dc1742935827ed466b9fefc1c344da3a'),
    ('refresh-kpi-snapshots-15m','2356f4e71ec8426d0e112dedee2245d4'),
    ('system-health-probe-5m','92abd986df2286381f2c1ede68fc6357')
  ) AS reviewed(jobname, fingerprint) LOOP
    SELECT * INTO STRICT job_row FROM cron.job WHERE jobname = target.jobname AND username = 'postgres';
    IF md5(job_row.command) <> target.fingerprint OR position('net.http_post' in job_row.command) = 0 THEN
      RAISE EXCEPTION 'Schedule changed since review: %', target.jobname;
    END IF;
    PERFORM cron.alter_job(job_row.jobid, command := replace(job_row.command,'net.http_post','gcp_schedule_guard.http_post'));
  END LOOP;
  definition := pg_get_functiondef('public.run_jobber_auto_sync()'::regprocedure);
  IF md5(definition) <> 'e93aa98ca13d2d2a18b3c074da852d31' OR position('net.http_post' in definition) = 0 THEN
    RAISE EXCEPTION 'Jobber caller changed since review';
  END IF;
  EXECUTE replace(definition,'net.http_post','gcp_schedule_guard.http_post');
END
$cutover$;
COMMIT;
