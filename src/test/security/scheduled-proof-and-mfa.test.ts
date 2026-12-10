// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it } from "vitest";

const review = "docs/security/owner-review-v4/";
const scheduleSql = readFileSync(review + "gcp-scheduled-requests.sql","utf8");
const mfaSql = readFileSync(review + "staff-session-mfa.sql","utf8");
const origin = "https://qczcwyqpnxknqbmwpvna.supabase.co/functions/v1/";
const uid = "00000000-0000-4000-8000-000000000001";
let db: PGlite;
beforeEach(async () => {
  db = new PGlite();
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE authenticator;");
});
afterEach(async () => { await db.close(); });

async function scheduleFixture() {
  await db.exec(`
    CREATE SCHEMA extensions; CREATE SCHEMA cron; CREATE SCHEMA net;
    CREATE FUNCTION extensions.gen_random_bytes(n integer) RETURNS bytea LANGUAGE sql AS $$SELECT decode(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),'hex')$$;
    CREATE FUNCTION extensions.digest(v text, alg text) RETURNS bytea LANGUAGE sql AS $$SELECT sha256(convert_to(v,'UTF8'))$$;
    CREATE TABLE cron.job(jobid bigint PRIMARY KEY,jobname text UNIQUE,username text,active boolean,schedule text,command text);
    CREATE TABLE net.captured(id bigint GENERATED ALWAYS AS IDENTITY, url text,body jsonb,headers jsonb);
    CREATE FUNCTION net.http_post(url text,body jsonb DEFAULT '{}',params jsonb DEFAULT '{}',headers jsonb DEFAULT '{}',timeout_milliseconds integer DEFAULT 5000)
    RETURNS bigint LANGUAGE sql AS $$INSERT INTO net.captured(url,body,headers) VALUES($1,$2,$4) RETURNING id$$;
    CREATE FUNCTION cron.alter_job(job_id bigint,schedule text DEFAULT null,command text DEFAULT null,database text DEFAULT null,username text DEFAULT null,active boolean DEFAULT null)
    RETURNS void LANGUAGE sql AS $$UPDATE cron.job SET command=coalesce($3,cron.job.command) WHERE jobid=$1$$;`);
  const names = [...scheduleSql.matchAll(/\('([a-z0-9-]+)','([a-f0-9]{32})'\)/g)];
  expect(names).toHaveLength(9);
  let sql = scheduleSql;
  for (const [index, [,name,existingHash]] of names.entries()) {
    const worker = name.startsWith("eod-nudge") ? "eod-nudge" : name.replace(/-(every-5-min|every-minute|daily|15m|5m)$/,"");
    const command = "SELECT net.http_post(url := '" + origin + worker + "', body := jsonb_build_object('run',42));";
    await db.query("INSERT INTO cron.job VALUES($1,$2,'postgres',$3,'fixture cadence',$4)",[index+1,name,name!=="process-review-queue",command]);
    sql=sql.replace(existingHash,createHash("md5").update(command).digest("hex"));
  }
  await db.exec("CREATE FUNCTION public.run_jobber_auto_sync() RETURNS bigint LANGUAGE sql AS $$SELECT net.http_post('"+origin+"jobber-sync','{}')$$;");
  const definition = await db.query<{ fingerprint:string }>("SELECT md5(pg_get_functiondef('public.run_jobber_auto_sync()'::regprocedure)) AS fingerprint");
  return sql.replace("e93aa98ca13d2d2a18b3c074da852d31",definition.rows[0].fingerprint);
}

it("keeps schedules and request contents, grants no browser access, and accepts a proof only once for the intended worker and body",async()=>{
  const sql=await scheduleFixture();
  const baseline=await db.query("SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobid");
  await db.exec(sql);
  expect((await db.query("SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobid")).rows).toEqual(baseline.rows);
  expect((await db.query("SELECT * FROM net.captured")).rows).toHaveLength(0);
  const { rows }=await db.query<{command:string}>("SELECT command FROM cron.job WHERE jobname='eod-nudge-ryan'");
  await db.exec(rows[0].command);
  const result=await db.query<{ proof:string }>("SELECT headers->>'X-GCP-Scheduled-Run' AS proof FROM net.captured");
  const proof=result.rows[0].proof; expect(proof).toMatch(/^[0-9a-f]{64}$/);
  async function consume(worker:string,body:object) {
    return (await db.query<{valid:boolean}>("SELECT public.gcp_consume_scheduled_request($1,$2::jsonb,$3) AS valid",[worker,JSON.stringify(body),proof])).rows[0].valid;
  }
  expect(await consume("process-sms-queue",{run:42})).toBe(false);
  expect(await consume("eod-nudge",{run:43})).toBe(false);
  expect(await consume("eod-nudge",{run:42})).toBe(true);
  expect(await consume("eod-nudge",{run:42})).toBe(false);
  await db.exec("SELECT public.run_jobber_auto_sync()");
  expect((await db.query("SELECT 1 FROM net.captured WHERE url LIKE '%/jobber-sync' AND headers ? 'X-GCP-Scheduled-Run'")).rows).toHaveLength(1);
  await db.exec("UPDATE gcp_schedule_guard.receipts SET expires_at=now()-interval '1 second'");
  expect((await db.query<{valid:boolean}>("SELECT public.gcp_consume_scheduled_request('jobber-sync','{}',headers->>'X-GCP-Scheduled-Run') AS valid FROM net.captured WHERE url LIKE '%/jobber-sync'")).rows[0].valid).toBe(false);
  for (const role of ["anon","authenticated"]) {
    expect((await db.query<{can:boolean}>("SELECT has_function_privilege($1,'public.gcp_consume_scheduled_request(text,jsonb,text)','execute') OR has_schema_privilege($1,'gcp_schedule_guard','usage') AS can",[role])).rows[0].can).toBe(false);
  }
});
it("rolls back all earlier job edits when one caller changes after review",async()=>{
  const sql=await scheduleFixture();
  await db.exec("UPDATE cron.job SET command='SELECT 1' WHERE jobname='system-health-probe-5m'");
  await expect(db.exec(sql)).rejects.toThrow(/changed since review/); await db.exec("ROLLBACK");
  expect((await db.query("SELECT 1 FROM cron.job WHERE command LIKE '%gcp_schedule_guard%'")).rows).toHaveLength(0);
  expect((await db.query("SELECT to_regnamespace('gcp_schedule_guard') AS ns")).rows).toEqual([{ns:null}]);
});

it("requires a second factor for enrolled sessions across table and API gates while preserving public, service and unenrolled access",async()=>{
  await db.exec(`CREATE SCHEMA auth; CREATE TABLE auth.mfa_factors(user_id uuid,status text);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT auth.jwt()->>'role'$$;
    CREATE TABLE public.fixture(id int); INSERT INTO public.fixture VALUES (1);
    ALTER TABLE public.fixture ENABLE ROW LEVEL SECURITY; GRANT SELECT ON public.fixture TO authenticated;
    CREATE POLICY fixture_read ON public.fixture FOR SELECT TO authenticated USING(true);`);
  await db.exec(mfaSql);
  const claims = async(role:string,aal:string)=>{await db.query("SELECT set_config('request.jwt.claims',$1,false)",[JSON.stringify({role,sub:uid,aal})]);};
  await claims("authenticated","aal1"); await db.exec("SET ROLE authenticated");
  expect((await db.query("SELECT * FROM public.fixture")).rows).toHaveLength(1);
  await db.exec("RESET ROLE"); await db.query("INSERT INTO auth.mfa_factors VALUES($1,'verified')",[uid]); await db.exec("SET ROLE authenticated");
  expect((await db.query("SELECT * FROM public.fixture")).rows).toHaveLength(0);
  await expect(db.query("SELECT public.require_staff_session_mfa()")).rejects.toThrow(/two-factor/);
  await claims("authenticated","aal2"); expect((await db.query("SELECT * FROM public.fixture")).rows).toHaveLength(1);
  await db.query("SELECT public.require_staff_session_mfa()");
  await db.exec("RESET ROLE");
  for (const role of ["anon","service_role"]) { await claims(role,"aal1"); await db.exec("SET ROLE "+role); await db.query("SELECT public.require_staff_session_mfa()"); await db.exec("RESET ROLE"); }
});
