// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalog, productionCatalogFixture } from "./production-catalog-fixture";
import type { PGlite } from "@electric-sql/pglite";
import { reviewedMigrationPath } from "./reviewed-migrations";
const files = ["0018_defensive_security.sql","0019_security_second_pass.sql","0020_security_compatibility.sql","0021_security_entrypoints.sql"];
describe("production-derived schema-only correction",()=>{
  it("reproduces the original 42703 and rolls back against the real customer columns",async()=>{
    expect(catalog.columns.filter(c=>c.table==="platform_customers").some(c=>c.name==="deleted_at")).toBe(false);
    const db=await productionCatalogFixture();
    try {
      await db.exec("BEGIN");
      await expect(db.exec(readFileSync(`docs/security/owner-review-v1/migrations/${files[0]}`,"utf8"))).rejects.toMatchObject({code:"42703"});
      await db.exec("ROLLBACK");
      expect((await db.query("SELECT to_regclass('public.security_rate_windows') AS t")).rows).toEqual([{t:null}]);
    } finally {await db.close();}
  },60000);
  it("applies the final migrations as a non-superuser and preserves the reserved creator defaults", async () => {
    const db = await productionCatalogFixture(true);
    const reservedDefaults = async () => (await db.query(
      "SELECT defaclacl::text FROM pg_default_acl WHERE defaclrole='supabase_admin'::regrole AND defaclnamespace='public'::regnamespace AND defaclobjtype='r'"
    )).rows;
    try {
      for (const file of files.slice(0, 2)) await db.exec(readFileSync(reviewedMigrationPath(file), "utf8"));
      const before = await reservedDefaults();
      expect(before).toHaveLength(1);
      await db.exec("BEGIN");
      await expect(db.exec(readFileSync(`docs/security/owner-review-v2/migrations/${files[2]}`, "utf8"))).rejects.toMatchObject({code:"42501"});
      await db.exec("ROLLBACK");
      for (const file of files.slice(2)) await db.exec(readFileSync(reviewedMigrationPath(file), "utf8"));
      await db.exec("CREATE TABLE public.future_app_table_fixture (id integer)");
      expect(await reservedDefaults()).toEqual(before);
      const browserGrants = await db.query(`SELECT count(*)::int AS n FROM pg_class c CROSS JOIN pg_roles r
        WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p') AND r.rolname IN ('anon','authenticated')
        AND (has_table_privilege(r.oid,c.oid,'MAINTAIN,TRUNCATE,TRIGGER') OR has_any_column_privilege(r.oid,c.oid,'REFERENCES'))`);
      expect(browserGrants.rows).toEqual([{n:0}]);
    } finally {
      await db.close();
    }
  }, 60_000);
  it("applies all four candidate slots from the same schema-only baseline",async()=>{
    const db=await productionCatalogFixture();
    try {
      for (const file of files) await db.exec(readFileSync(reviewedMigrationPath(file), "utf8"));
      expect((await db.query("SELECT column_default,is_nullable,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='platform_customers' AND column_name='deleted_at'")).rows).toEqual([{column_default:null,is_nullable:"YES",data_type:"timestamp with time zone"}]);
      expect((await db.query("SELECT count(*)::int AS n FROM public.platform_payments")).rows).toEqual([{n:0}]);
      expect((await db.query("SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations")).rows).toEqual([{n:18}]);
    } finally {await db.close();}
  },60000);
  it("reproduces the original receipt postcondition failure once production default ACLs are included",async()=>{
    const db=await productionCatalogFixture();
    try{
      for(const file of files.slice(0,3))await db.exec(readFileSync(`docs/security/owner-review-v2/migrations/${file}`,"utf8"));
      await db.exec("BEGIN");
      await expect(db.exec(readFileSync(`docs/security/owner-review-v1/migrations/${files[3]}`,"utf8"))).rejects.toThrow("receipt_privacy_postcondition_failed");
      await db.exec("ROLLBACK");
      expect((await db.query("SELECT to_regclass('public.security_public_lead_receipts') AS t")).rows).toEqual([{t:null}]);
    }finally{await db.close();}
  },60000);
});

const OWNER="44444444-4444-4444-8444-444444444444",STAFF="55555555-5555-4555-8555-555555555555",WORK="66666666-6666-4666-8666-666666666666",PPS="11111111-1111-4111-8111-111111111111",GCP="b0000000-0000-0000-0000-000000000001",CUSTOMER="22222222-2222-4222-8222-222222222222",QUOTE="33333333-3333-4333-8333-333333333333",LINE="77777777-7777-4777-8777-777777777777";
let workflowDb: PGlite | undefined;
function database(){if(!workflowDb) throw new Error("Fixture unavailable");return workflowDb;}
async function query(sql:string,args:unknown[]=[]){return (await database().query<Record<string,unknown>>(sql,args)).rows;}
async function rejected(sql:string,args:unknown[],message:string){
  await database().exec("SAVEPOINT expected_failure");
  try{await expect(query(sql,args)).rejects.toThrow(message);}finally{await database().exec("ROLLBACK TO SAVEPOINT expected_failure; RELEASE SAVEPOINT expected_failure");}
}
describe("late-bound workflows on real metadata with synthetic records only",()=>{
  beforeAll(async()=>{
    workflowDb=await productionCatalogFixture();
    for (const file of files) await database().exec(readFileSync(reviewedMigrationPath(file), "utf8"));
    await database().exec(`SELECT set_config('fixture.role','service_role',false);
      INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES('${OWNER}','owner@fixture.invalid','{}'),('${STAFF}','staff@fixture.invalid','{"must_change_password":true,"display_name":"Synthetic staff"}');
      INSERT INTO public.workspaces(id,name,owner_user_id) VALUES('${WORK}','Synthetic workspace','${OWNER}');
      INSERT INTO public.businesses(id,workspace_id,legal_name,public_brand_name,shortcode) VALUES('${PPS}','${WORK}','Synthetic PPS','Synthetic PPS','PPS'),('${GCP}','${WORK}','Synthetic GCP','Synthetic GCP','GCP');
      INSERT INTO public.user_business_access(user_id,business_id,role_name,active_status) VALUES('${STAFF}','${PPS}','crew','active');
      INSERT INTO public.platform_customers(id,business_id,display_name,email,phone) VALUES('${CUSTOMER}','${PPS}','Synthetic customer','person_%@fixture.invalid','0000000000');
      INSERT INTO public.numbering_sequences(business_id,record_type,prefix,next_number,padding_length) VALUES('${PPS}','invoice','INV',1,6),('${PPS}','payment','PAY',1,6),('${PPS}','job','J',1,6);`);
  },60000);
  beforeEach(async()=>{await database().exec("BEGIN; SELECT set_config('fixture.role','service_role',true),set_config('fixture.uid','',true)");});
  afterEach(async()=>{await database().exec("ROLLBACK");});
  afterAll(async()=>{await workflowDb?.close();});
  it("keeps portal addresses literal and refuses archived, soft-deleted and opted-out identities",async()=>{
    expect(await query("SELECT id FROM public.portal_exact_customers(' PERSON_%@fixture.invalid ')")).toEqual([{id:CUSTOMER}]);
    expect(await query("SELECT id FROM public.portal_exact_customers('person12@fixture.invalid')")).toEqual([]);
    await database().exec(`UPDATE public.platform_customers SET customer_status='archived' WHERE id='${CUSTOMER}'`);
    expect(await query("SELECT id FROM public.portal_exact_customers('person_%@fixture.invalid')")).toEqual([]);
    await database().exec(`UPDATE public.platform_customers SET customer_status='ACTIVE',do_not_contact_flag=true WHERE id='${CUSTOMER}'`);
    expect(await query("SELECT id FROM public.portal_exact_customers('person_%@fixture.invalid')")).toEqual([]);
    await database().exec(`UPDATE public.platform_customers SET do_not_contact_flag=false,deleted_at=now() WHERE id='${CUSTOMER}'`);
    expect(await query("SELECT id FROM public.portal_exact_customers('person_%@fixture.invalid')")).toEqual([]);
    await database().exec(`UPDATE public.platform_customers SET deleted_at=NULL WHERE id='${CUSTOMER}'`);
    expect(await query("SELECT id FROM public.portal_exact_customers('person_%@fixture.invalid')")).toEqual([{id:CUSTOMER}]);
  });
  it("issues and redeems portal state once, preserving queue rollback and expiring sessions",async()=>{
    const payload=JSON.stringify({to:"person_%@fixture.invalid",message_id:"fixture-message"});
    await query("SELECT public.portal_issue_link($1,$2,now()+interval '30 minutes',$3)",["person_%@fixture.invalid","a".repeat(64),payload]);
    const result=await query("SELECT public.portal_redeem_link($1,$2) AS expiry",["a".repeat(64),"b".repeat(64)]);
    expect(result[0].expiry).toBeTruthy();
    await rejected("SELECT public.portal_redeem_link($1,$2)",["a".repeat(64),"c".repeat(64)],"invalid_link");
    expect(await query("SELECT count(*)::int AS n FROM public.customer_portal_sessions")).toEqual([{n:1}]);
    await database().exec("SELECT set_config('fixture.queue_fail','yes',true)");
    await rejected("SELECT public.portal_issue_link($1,$2,now()+interval '30 minutes',$3)",["person_%@fixture.invalid","d".repeat(64),payload],"fixture queue failure");
    expect(await query("SELECT count(*)::int AS n FROM public.customer_portal_tokens")).toEqual([{n:1}]);
  });
  it("blocks first-login operational access until the server-managed password flag clears",async()=>{
    await database().exec(`SELECT set_config('fixture.role','authenticated',true),set_config('fixture.uid','${STAFF}',true); SET LOCAL ROLE authenticated;`);
    expect(await query("SELECT public.security_password_ready() AS ready,public.has_business_access($1,$2) AS access",[STAFF,PPS])).toEqual([{ready:false,access:false}]);
    expect(await query("SELECT user_id FROM public.platform_user_profiles")).toEqual([{user_id:STAFF}]);
    await rejected("UPDATE public.platform_user_profiles SET must_change_password=false WHERE user_id=$1",[STAFF],"permission denied");
    await database().exec(`RESET ROLE; SELECT set_config('fixture.role','service_role',true); UPDATE public.platform_user_profiles SET must_change_password=false WHERE user_id='${STAFF}'; SELECT set_config('fixture.role','authenticated',true); SET LOCAL ROLE authenticated;`);
    expect(await query("SELECT public.security_password_ready() AS ready,public.has_business_access($1,$2) AS access",[STAFF,PPS])).toEqual([{ready:true,access:true}]);
    expect(await query("SELECT public.has_business_access($1,$2) AS access",[STAFF,GCP])).toEqual([{access:false}]);
    await database().exec("RESET ROLE");
  });
  it("creates an exact 25% draft-backed deposit and reconciles once with real invoice triggers",async()=>{
    await database().exec(`INSERT INTO public.platform_quotes(id,business_id,customer_id,quote_number,status,deposit_required_flag,deposit_type,deposit_value,total,subtotal) VALUES('${QUOTE}','${PPS}','${CUSTOMER}','PPS-Q-FIXTURE','draft',true,'percent',25,10875,10875);
      INSERT INTO public.platform_quote_line_items(id,quote_id,business_id,description,quantity,unit_price,taxable_flag,option_kind,default_selected) VALUES('${LINE}','${QUOTE}','${PPS}','Synthetic scope',1,10875,false,'optional',true);
      UPDATE public.platform_quotes SET status='sent',sent_at=now() WHERE id='${QUOTE}';`);
    const fingerprint=await query("SELECT public.quote_pricing_fingerprint($1) AS fingerprint",[QUOTE]);
    const approved=await query("SELECT public.approve_quote_options($1,'Synthetic approval',$2,$3) AS result",[QUOTE,[LINE],fingerprint[0].fingerprint]);
    expect(approved[0].result).toMatchObject({status:"approved",snapshot:{total:10875,deposit_amount:2718.75}});
    const target=await query("SELECT public.quote_deposit_checkout_target($1) AS result",[QUOTE]);
    const value=target[0].result as {invoice_id:string;charge_cents:number};
    expect(value.charge_cents).toBe(271875);
    expect(await query("SELECT status,round(total*100)::int AS total_cents,round(deposit_amount*100)::int AS deposit_cents FROM public.platform_invoices WHERE id=$1",[value.invoice_id])).toEqual([{status:"draft",total_cents:1087500,deposit_cents:271875}]);
    await query("INSERT INTO public.payment_intents(business_id,invoice_id,customer_id,provider_session_id,amount,metadata_json) VALUES($1,$2,$3,'cs_fixture',2718.75,'{\"payment_type\":\"deposit\"}')",[PPS,value.invoice_id,CUSTOMER]);
    await query("SELECT public.reconcile_stripe_payment('evt_fixture','checkout.session.completed',false,'cs_fixture','pi_fixture',271875,'usd',true)");
    await query("SELECT public.reconcile_stripe_payment('evt_second','checkout.session.completed',false,'cs_fixture','pi_fixture',271875,'usd',true)");
    expect(await query("SELECT round(amount_paid*100)::int AS paid_cents,round(balance_due*100)::int AS balance_cents,status,deposit_paid FROM public.platform_invoices WHERE id=$1",[value.invoice_id])).toEqual([{paid_cents:271875,balance_cents:815625,status:"partial",deposit_paid:true}]);
    expect(await query("SELECT count(*)::int AS n FROM public.platform_payments")).toEqual([{n:1}]);
    await rejected("SELECT public.quote_deposit_checkout_target($1)",[QUOTE],"deposit_already_paid");
  });
  it("executes lead save with real constraints/notification triggers and idempotent alert claims",async()=>{
    const lead=JSON.stringify({name:"Synthetic lead",phone:"0000000000",service:"Palm care",source:"website",message:"Written individual scope",sqft:null});
    const saved=await query("SELECT public.security_save_public_lead($1,$2) AS result",["e".repeat(64),lead]);
    const value=saved[0].result as {lead_id:string;duplicate:boolean};expect(value.duplicate).toBe(false);
    expect((await query("SELECT public.security_save_public_lead($1,$2) AS result",["e".repeat(64),lead]))[0].result).toMatchObject({duplicate:true,lead_id:value.lead_id});
    expect(await query("SELECT count(*)::int AS n FROM public.platform_leads")).toEqual([{n:1}]);
    expect(await query("SELECT count(*)::int AS n FROM public.leads")).toEqual([{n:1}]);
    expect(await query("SELECT count(*)::int AS n FROM public.email_drip_enrollments")).toEqual([{n:1}]);
    expect(await query("SELECT count(*)::int AS n FROM public.platform_notifications WHERE type='new_lead'")).toEqual([{n:1}]);
    expect(await query("SELECT public.security_claim_public_lead_alert($1,$2) AS claimed",["e".repeat(64),value.lead_id])).toEqual([{claimed:true}]);
    expect(await query("SELECT public.security_claim_public_lead_alert($1,$2) AS claimed",["e".repeat(64),value.lead_id])).toEqual([{claimed:false}]);
  });
  it("keeps exact service-only grants and tenant browser numbering, rejecting missing sequence and foreign identities",async()=>{
    const rows=await query("SELECT proname,has_function_privilege('anon',oid,'EXECUTE') AS anon,has_function_privilege('authenticated',oid,'EXECUTE') AS browser,has_function_privilege('service_role',oid,'EXECUTE') AS service FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('portal_exact_customers','portal_redeem_link','security_save_public_lead','reconcile_stripe_payment','security_internal_next_number','process_yearly_autoschedule')");
    expect(rows).toHaveLength(6);for(const row of rows)expect(row).toMatchObject({anon:false,browser:false,service:true});
    await database().exec(`SELECT set_config('fixture.role','authenticated',true),set_config('fixture.uid','${OWNER}',true); SET LOCAL ROLE authenticated;`);
    expect(await query("SELECT public.generate_next_number($1,'invoice') AS number",[PPS])).toEqual([{number:"PPS-INV-000001"}]);
    await rejected("SELECT public.generate_next_number($1,'missing')",[PPS],"numbering_unavailable");
    await rejected("SELECT public.security_internal_next_number($1,'invoice')",[PPS],"permission denied");
    await database().exec("RESET ROLE");
    const privateTables=await query("SELECT c.relname,has_table_privilege('anon',c.oid,'SELECT') AS anon,has_table_privilege('authenticated',c.oid,'INSERT') AS browser,has_table_privilege('service_role',c.oid,'INSERT') AS service FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname IN ('security_rate_windows','jobber_oauth_states','payment_reconciliation_keys','customer_portal_sessions','security_public_lead_receipts')");
    expect(privateTables).toHaveLength(5);for(const row of privateTables)expect(row).toMatchObject({anon:false,browser:false,service:true});
  });
});