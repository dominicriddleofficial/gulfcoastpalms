// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
const business = "11111111-1111-4111-8111-111111111111";
const customer = "22222222-2222-4222-8222-222222222222";
const invoice = "33333333-3333-4333-8333-333333333333";
const user = "44444444-4444-4444-8444-444444444444";
// Narrow historical algorithm regressions; production-schema evidence is production-correction.test.ts.
const migration = readFileSync("docs/security/owner-review-v1/migrations/0018_defensive_security.sql", "utf8");
beforeAll(async () => {
  await db.exec(`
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
    CREATE TABLE public.platform_customers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid,display_name text,email text,phone text,do_not_contact_flag boolean DEFAULT false,deleted_at timestamptz,created_at timestamptz DEFAULT now());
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
    INSERT INTO public.workspaces(id,owner_user_id) VALUES('${business}','${user}');
    INSERT INTO public.businesses VALUES('${business}','${business}','PPS');
    INSERT INTO public.platform_customers(id,business_id,display_name,email,phone) VALUES('${customer}','${business}','Synthetic customer','Owner_%@Example.com','0000000000');
    INSERT INTO public.numbering_sequences VALUES('${business}','payment','PAY',1,6,now());
  `);
  await db.exec(readFileSync("src/test/security/approve-options-baseline.sql","utf8"));
  await db.exec("CREATE FUNCTION public.quote_public_pricing(_quote_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT to_jsonb(q) FROM public.platform_quotes q WHERE q.id = _quote_id AND q.deleted_at IS NULL $$");
  await db.exec(migration);
  await db.exec("ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY; CREATE POLICY legacy_business_owner ON public.businesses FOR ALL TO authenticated USING(public.is_workspace_owner(auth.uid())) WITH CHECK(public.is_workspace_owner(auth.uid()))");
  await db.exec("ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY; CREATE POLICY legacy_owner_role_management ON public.user_roles FOR ALL TO authenticated USING(public.is_workspace_owner(auth.uid())) WITH CHECK(public.is_workspace_owner(auth.uid()))");
  await db.exec(readFileSync("docs/security/owner-review-v1/migrations/0019_security_second_pass.sql","utf8"));
  await db.exec("SELECT set_config('fixture.role','service_role',false)");
}, 30000);
afterAll(async () => { await db.close(); });
const result = async (sql: string, args: unknown[] = []) => (await db.query<Record<string, unknown>>(sql,args)).rows;
describe("compatible migration against isolated PostgreSQL fixtures", () => {
  it("removes effective anonymous/authenticated queue execution but preserves service execution", async () => {
    const rows = await result(`SELECT proname,has_function_privilege('anon',oid,'EXECUTE') AS anon,has_function_privilege('authenticated',oid,'EXECUTE') AS staff,has_function_privilege('service_role',oid,'EXECUTE') AS service FROM pg_proc WHERE proname IN ('read_email_batch','delete_email','move_to_dlq','enqueue_email')`);
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row).toMatchObject({anon:false,staff:false,service:true});
  });
  it("explicitly preserves authenticated policy/UI helper execution after PUBLIC is revoked",async()=>{
    expect(await result("SELECT has_function_privilege('authenticated','public.is_workspace_owner(uuid)','EXECUTE') AS owner_helper,has_function_privilege('authenticated','public.has_business_access(uuid,uuid)','EXECUTE') AS business_helper")).toEqual([{owner_helper:true,business_helper:true}]);
  });
  it("removes credential-table access and public intake bypass policies", async () => {
    expect(await result("SELECT has_table_privilege('authenticated','public.jobber_tokens','SELECT') AS readable")).toEqual([{readable:false}]);
    expect(await result("SELECT policyname FROM pg_policies WHERE policyname IN ('Public can submit leads','Anyone can insert leads','Anyone can submit applications','Anyone can upload application files')")).toEqual([]);
  });
  it("matches the mixed-case wildcard-containing address literally", async () => {
    expect(await result("SELECT id FROM public.portal_exact_customers($1)",[" owner_%@example.COM "])).toEqual([{id:customer}]);
    expect(await result("SELECT id FROM public.portal_exact_customers($1)",["owner12@example.com"])).toEqual([]);
  });
  it("rate limits concurrent requests atomically", async () => {
    const answers = await Promise.all(Array.from({length:8},()=>result("SELECT public.security_take_rate_limit('isolated-portal',5,3600) AS allowed")));
    expect(answers.filter(a => a[0]?.allowed === true)).toHaveLength(5);
  });
  it("rolls back token issuance if queueing fails", async () => {
    await db.exec("SELECT set_config('fixture.queue_fail','yes',false)");
    await expect(db.query("SELECT public.portal_issue_link($1,$2,now()+interval '30 minutes',$3)",["owner_%@example.com","a".repeat(64),JSON.stringify({to:"owner_%@example.com",message_id:"isolated"})])).rejects.toThrow();
    expect(await result("SELECT count(*)::int AS n FROM public.customer_portal_tokens")).toEqual([{n:0}]);
    await db.exec("SELECT set_config('fixture.queue_fail','no',false)");
  });
  it("binds role helpers to the caller and retains owner lookup", async () => {
    await db.exec(`SELECT set_config('fixture.role','authenticated',false),set_config('fixture.uid','${user}',false)`);
    expect(await result("SELECT public.has_business_access($1,$2) AS allowed",[user,business])).toEqual([{allowed:true}]);
    expect(await result("SELECT public.has_business_access($1,$2) AS allowed",[customer,business])).toEqual([{allowed:false}]);
    await db.exec("SELECT set_config('fixture.uid','',false)");
    expect(await result("SELECT public.security_actor_matches($1) AS allowed",[user])).toEqual([{allowed:false}]);
    await db.exec("SELECT set_config('fixture.role','service_role',false)");
  });
  it("consumes OAuth state once and checks identity/business/expiry", async () => {
    await db.query("INSERT INTO public.jobber_oauth_states VALUES('fixture-state',$1,$2,now()+interval '10 minutes',null)",[user,business]);
    expect(await result("SELECT public.jobber_consume_oauth_state('fixture-state',$1,$2) AS allowed",[customer,business])).toEqual([{allowed:false}]);
    expect(await result("SELECT public.jobber_consume_oauth_state('fixture-state',$1,$2) AS allowed",[user,business])).toEqual([{allowed:true}]);
    expect(await result("SELECT public.jobber_consume_oauth_state('fixture-state',$1,$2) AS allowed",[user,business])).toEqual([{allowed:false}]);
  });
});
async function seed() {
  await db.exec(`DELETE FROM public.payment_reconciliation_keys; DELETE FROM public.payment_webhook_events; DELETE FROM public.stripe_events; DELETE FROM public.platform_payments; DELETE FROM public.payment_intents; DELETE FROM public.platform_invoices;
    INSERT INTO public.platform_invoices VALUES('${invoice}','${business}','${customer}',4537.50,0,4537.50,'sent',null,true,1134.38,false);
    INSERT INTO public.payment_intents(business_id,invoice_id,customer_id,provider_session_id,amount,metadata_json) VALUES('${business}','${invoice}','${customer}','cs_fixture',1134.38,'{"payment_type":"deposit","tip_amount":"20"}');`);
}
const reconcile = (event="evt_fixture",session="cs_fixture",payment="pi_fixture",cents=115438,paid=true) => db.query("SELECT public.reconcile_stripe_payment($1,'checkout.session.completed',false,$2,$3,$4,'usd',$5)",[event,session,payment,cents,paid]);
describe("transactional payment fixtures, no provider calls", () => {
  it("credits one deposit, separates tip, and leaves the exact balance", async () => {
    await seed(); await reconcile();
    expect(await result("SELECT amount_paid::numeric(12,2),balance_due::numeric(12,2),deposit_paid,status FROM public.platform_invoices")).toEqual([{amount_paid:"1134.38",balance_due:"3403.12",deposit_paid:true,status:"partial"}]);
    expect(await result("SELECT amount::numeric(12,2),tip_amount::numeric(12,2) FROM public.platform_payments")).toEqual([{amount:"1134.38",tip_amount:"20.00"}]);
  });
  it("dedupes both one event and a different event for the same payment/session", async () => {
    await seed(); await Promise.all([reconcile(),reconcile()]); await reconcile("evt_second");
    expect(await result("SELECT count(*)::int AS n FROM public.platform_payments")).toEqual([{n:1}]);
  });
  it("retries an existing failed event instead of acknowledging it without credit", async () => {
    await seed(); await db.exec("INSERT INTO public.stripe_events(id,event_type,processing_status) VALUES('evt_fixture','checkout.session.completed','failed')");
    await reconcile();
    expect(await result("SELECT processing_status FROM public.stripe_events")).toEqual([{processing_status:"success"}]);
  });
  it("refuses unpaid state and rolls back mismatch without claiming the event", async () => {
    await seed(); await expect(reconcile("evt_unpaid","cs_fixture","pi_fixture",115438,false)).rejects.toThrow("invalid_payment_state");
    await expect(reconcile("evt_wrong","cs_fixture","pi_fixture",500000)).rejects.toThrow("payment_amount_mismatch");
    expect(await result("SELECT count(*)::int AS n FROM public.stripe_events")).toEqual([{n:0}]);
    expect(await result("SELECT amount_paid FROM public.platform_invoices")).toEqual([{amount_paid:"0"}]);
  });
  it("rolls back missing local registration and accepts a later retry", async () => {
    await seed(); await expect(reconcile("evt_late","cs_late","pi_late")).rejects.toThrow("payment_not_registered");
    await db.exec("UPDATE public.payment_intents SET provider_session_id='cs_late'"); await reconcile("evt_late","cs_late","pi_late");
    expect(await result("SELECT count(*)::int AS n FROM public.platform_payments")).toEqual([{n:1}]);
  });
  it("serializes distinct concurrent credits on the same invoice", async () => {
    await seed(); await db.exec(`INSERT INTO public.payment_intents(business_id,invoice_id,customer_id,provider_session_id,amount) VALUES('${business}','${invoice}','${customer}','cs_balance',3403.12)`);
    await Promise.all([reconcile(),reconcile("evt_balance","cs_balance","pi_balance",340312)]);
    expect(await result("SELECT amount_paid::numeric(12,2),balance_due::numeric(12,2),status FROM public.platform_invoices")).toEqual([{amount_paid:"4537.50",balance_due:"0.00",status:"paid"}]);
  });
  it("never recredits a legacy ledger reference", async () => {
    await seed(); await db.exec(`INSERT INTO public.platform_payments(business_id,reference_number,status,is_refund,amount) VALUES('${business}','pi_fixture','completed',false,1134.38)`);
    await reconcile();
    expect(await result("SELECT amount_paid FROM public.platform_invoices")).toEqual([{amount_paid:"0"}]);
    expect(await result("SELECT count(*)::int AS n FROM public.platform_payments")).toEqual([{n:1}]);
  });
});
describe("second-pass database boundaries", () => {
  async function asUser(uid:string,sql:string) {
    await db.exec(`SELECT set_config('fixture.role','authenticated',false),set_config('fixture.uid','${uid}',false); SET ROLE authenticated;`);
    try { return await db.exec(sql); } finally { await db.exec("RESET ROLE; SELECT set_config('fixture.role','service_role',false)"); }
  }
  it("ordinary users cannot provision a workspace or gain global admin", async () => {
    await expect(asUser(customer,`INSERT INTO public.workspaces(id,owner_user_id) VALUES(gen_random_uuid(),'${customer}')`)).rejects.toThrow();
    await expect(asUser(customer,`INSERT INTO public.user_roles VALUES('${customer}','admin')`)).rejects.toThrow();
  });
  it("existing owners retain workspace metadata editing but not global role mutation", async () => {
    await asUser(user,`UPDATE public.workspaces SET name='Synthetic workspace' WHERE id='${business}'`);
    expect(await result("SELECT name FROM public.workspaces WHERE id=$1",[business])).toEqual([{name:"Synthetic workspace"}]);
    await expect(asUser(user,`INSERT INTO public.user_roles VALUES('${customer}','admin')`)).rejects.toThrow();
    await expect(asUser(user,`UPDATE public.workspaces SET owner_user_id='${customer}' WHERE id='${business}'`)).rejects.toThrow();
  });
  it("restrictive policy still denies provisioning after an alternate INSERT grant", async () => {
    await db.exec("GRANT INSERT ON public.workspaces TO authenticated");
    try { await expect(asUser(customer,`INSERT INTO public.workspaces(id,owner_user_id) VALUES(gen_random_uuid(),'${customer}')`)).rejects.toThrow("row-level security"); }
    finally { await db.exec("REVOKE INSERT ON public.workspaces FROM authenticated"); }
  });
  it("restrictive global-role policy denies an owner even after an alternate write grant",async()=>{
    await db.exec("GRANT INSERT ON public.user_roles TO authenticated");
    try { await expect(asUser(user,`INSERT INTO public.user_roles VALUES('${customer}','admin')`)).rejects.toThrow("row-level security"); }
    finally { await db.exec("REVOKE INSERT ON public.user_roles FROM authenticated"); }
  });
  it("identity trigger still denies ownership reassignment after an alternate column grant", async () => {
    await db.exec("GRANT UPDATE(owner_user_id) ON public.workspaces TO authenticated");
    try { await expect(asUser(user,`UPDATE public.workspaces SET owner_user_id='${customer}' WHERE id='${business}'`)).rejects.toThrow("workspace_identity_is_server_managed"); }
    finally { await db.exec("REVOKE UPDATE(owner_user_id) ON public.workspaces FROM authenticated"); }
  });
  it("browser callers cannot reassign a business to bootstrap ownership",async()=>{
    await expect(asUser(user,`UPDATE public.businesses SET workspace_id='${customer}' WHERE id='${business}'`)).rejects.toThrow();
    expect(await result("SELECT has_column_privilege('authenticated','public.businesses','workspace_id','UPDATE') AS can_reassign")).toEqual([{can_reassign:false}]);
  });
  it("trusted service onboarding remains possible without promoting an existing user", async () => {
    await db.exec("SET ROLE service_role; INSERT INTO public.workspaces(id,owner_user_id,name) VALUES(gen_random_uuid(),'55555555-5555-4555-8555-555555555555','Isolated onboarding'); RESET ROLE;");
    expect(await result("SELECT count(*)::int AS n FROM public.workspaces")).toEqual([{n:2}]);
    expect(await result("SELECT count(*)::int AS n FROM public.user_roles")).toEqual([{n:0}]);
  });
  it("global SMS opt-out phones and reasons have no browser read grant", async () => {
    expect(await result("SELECT has_table_privilege('anon','public.sms_opt_outs','SELECT') AS anon,has_table_privilege('authenticated','public.sms_opt_outs','SELECT') AS staff,has_table_privilege('service_role','public.sms_opt_outs','SELECT') AS service")).toEqual([{anon:false,staff:false,service:true}]);
  });
  it("redeems one magic link into a separate session and refuses replay", async () => {
    await db.query("INSERT INTO public.customer_portal_tokens(email,token_hash,expires_at) VALUES($1,$2,now()+interval '30 minutes')",["owner_%@example.com","b".repeat(64)]);
    await db.query("SELECT public.portal_redeem_link($1,$2)",["b".repeat(64),"c".repeat(64)]);
    await expect(db.query("SELECT public.portal_redeem_link($1,$2)",["b".repeat(64),"d".repeat(64)])).rejects.toThrow("invalid_link");
    expect(await result("SELECT count(*)::int AS n FROM public.customer_portal_sessions")).toEqual([{n:1}]);
    expect(await result("SELECT email FROM public.customer_portal_sessions WHERE token_hash=$1 AND expires_at>now()",["c".repeat(64)])).toEqual([{email:"owner_%@example.com"}]);
  });
  it.each(["draft","declined","expired","converted"])("does not change a %s quote through request_changes",async status=>{
    await db.query("INSERT INTO public.platform_quotes(id,business_id,customer_id,status,sent_at,valid_until) VALUES($1,$2,$3,$4,now(),CURRENT_DATE+1) ON CONFLICT(id) DO UPDATE SET status=excluded.status,valid_until=excluded.valid_until",[invoice,business,customer,status]);
    await expect(db.query("SELECT public.transition_public_quote($1,'request_changes',null,'Synthetic note')",[invoice])).rejects.toThrow("quote_not_eligible");
  });
  it("refuses expired or unpublished standard and option approvals",async()=>{
    await db.query("UPDATE public.platform_quotes SET status='sent',sent_at=null,valid_until=CURRENT_DATE+1,accepted_snapshot=null WHERE id=$1",[invoice]);
    await expect(db.query("SELECT public.transition_public_quote($1,'approve','Fixture',null)",[invoice])).rejects.toThrow("quote_not_eligible");
    await expect(db.query("SELECT public.approve_quote_options($1,'Fixture','{}','')",[invoice])).rejects.toThrow("quote_not_eligible");
    await db.query("UPDATE public.platform_quotes SET sent_at=now(),valid_until=CURRENT_DATE-1 WHERE id=$1",[invoice]);
    await expect(db.query("SELECT public.transition_public_quote($1,'approve','Fixture',null)",[invoice])).rejects.toThrow("quote_not_eligible");
  });
  it("atomically approves eligible sent work and returns idempotent replay",async()=>{
    await db.query("UPDATE public.platform_quotes SET status='sent',sent_at=now(),valid_until=CURRENT_DATE+1 WHERE id=$1",[invoice]);
    expect(await result("SELECT public.transition_public_quote($1,'approve','Fixture',null) AS state",[invoice])).toEqual([{state:"approved"}]);
    expect(await result("SELECT public.transition_public_quote($1,'approve','Fixture',null) AS state",[invoice])).toEqual([{state:"already_approved"}]);
  });
});
