// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { reviewedMigrationPath } from "./reviewed-migrations";
const db = new PGlite();
const business = "11111111-1111-4111-8111-111111111111", customer = "22222222-2222-4222-8222-222222222222", owner = "44444444-4444-4444-8444-444444444444", gcp = "b0000000-0000-0000-0000-000000000001";

export const orderedFiles = ["0018_defensive_security.sql", "0019_security_second_pass.sql", "0020_security_compatibility.sql", "0021_security_entrypoints.sql"];
const repairTag = "0022_restore_reviewed_lead_intake";
const repairReview = `docs/security/owner-review-v3/migrations/${repairTag}.sql`;
const rows = async (sql: string, args: unknown[] = []) => (await db.query<Record<string, unknown>>(sql, args)).rows;
let cronBefore: Record<string, unknown>[] = [], sequencesBefore: Record<string, unknown>[] = [], paidBefore: Record<string, unknown>[] = [];
beforeAll(async () => {
  await db.exec(readFileSync("src/test/security/entrypoint-baseline.sql", "utf8"));
  await db.exec(readFileSync("src/test/security/approve-options-baseline.sql", "utf8"));
  await db.exec(`CREATE FUNCTION public.quote_public_pricing(_quote_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$SELECT to_jsonb(q) FROM public.platform_quotes q WHERE q.id = _quote_id AND q.deleted_at IS NULL$$;
    INSERT INTO public.platform_invoices(id,business_id,customer_id,total,amount_paid,balance_due,status) VALUES('${customer}','${business}','${customer}',100,100,0,'paid');
    INSERT INTO public.platform_payments(id,business_id,amount,status) VALUES('${customer}','${business}',100,'completed');`);
  cronBefore = await rows("SELECT * FROM cron.job ORDER BY jobid"); sequencesBefore = await rows("SELECT * FROM public.numbering_sequences"); paidBefore = await rows("SELECT * FROM public.platform_invoices");
  for (const file of orderedFiles) await db.exec(readFileSync(`drizzle/migrations/${file}`, "utf8"));
  await db.exec(readFileSync(repairReview, "utf8"));
}, 30000);
afterAll(() => db.close());
describe("candidate packet narrow workflow regressions, not production catalog evidence", () => {
  it("preserves the recorded bytes and requires the exact approved intake correction and linked snapshots", () => {
    type Entry = { idx: number; when: number; tag: string };
    const active = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8")) as { entries: Entry[] };
    const proposed = JSON.parse(readFileSync("docs/security/owner-review-v2/meta/_journal.json", "utf8")) as { entries: Entry[] };
    expect(active.entries.slice(0, 18)).toEqual(proposed.entries.slice(0, 18));
    expect(active.entries.slice(18, 22).map(e => `${e.tag}.sql`)).toEqual(orderedFiles);
    expect(active.entries[22]?.tag).toBe(repairTag);
    for (const file of orderedFiles.slice(0, 3)) {
      expect(readFileSync(`drizzle/migrations/${file}`)).toEqual(readFileSync(reviewedMigrationPath(file)));
    }
    const approved = readFileSync(reviewedMigrationPath(orderedFiles[3]), "utf8");
    const recorded = readFileSync(`drizzle/migrations/${orderedFiles[3]}`, "utf8");
    const originalValues = "nullif(_lead->>'service',''),nullif(_lead->>'service','')";
    const submittedValues = "_lead->>'service',nullif(_lead->>'service','')";
    expect(approved.split(originalValues)).toHaveLength(2);
    expect(recorded).toBe(approved.replace(originalValues, submittedValues));
    expect(createHash("sha256").update(recorded).digest("hex")).toBe("be456ecb995d93190497b73a0b2031966908d836d1bfba854b9341ba33cf2f13");
    const statement = approved.match(/^CREATE OR REPLACE FUNCTION public\.security_save_public_lead\([\s\S]*?^END \$\$;\n/m)?.[0];
    expect(statement).toBeDefined();
    expect(readFileSync(repairReview, "utf8")).toBe(statement);
    expect(readFileSync(`drizzle/migrations/${repairTag}.sql`, "utf8")).toBe(statement);
    expect(proposed.entries.slice(18).map(e => `${e.tag}.sql`)).toEqual(orderedFiles);
    let nativePrevious = JSON.parse(readFileSync("drizzle/migrations/meta/0017_snapshot.json", "utf8")) as { id: string };
    for (const entry of active.entries.slice(18)) {
      expect(entry.idx).toBe(active.entries.indexOf(entry));
      expect(entry.when).toBeGreaterThan(active.entries[entry.idx - 1].when);
      const next = JSON.parse(readFileSync(`drizzle/migrations/meta/${String(entry.idx).padStart(4,"0")}_snapshot.json`, "utf8")) as { id: string; prevId: string };
      expect(next.prevId).toBe(nativePrevious.id); expect(next.id).not.toBe(nativePrevious.id); nativePrevious = next;
    }
    let previous = JSON.parse(readFileSync("drizzle/migrations/meta/0017_snapshot.json", "utf8")) as { id: string };
    for (const entry of proposed.entries.slice(18)) {
      expect(entry.when).toBeGreaterThan(proposed.entries[entry.idx - 1].when);
      const next = JSON.parse(readFileSync(`docs/security/owner-review-v2/meta/${String(entry.idx).padStart(4,"0")}_snapshot.json`, "utf8")) as { id: string; prevId: string };
      expect(next.prevId).toBe(previous.id); expect(next.id).not.toBe(previous.id); previous = next;
    }
  });
  it("applies the tracked security migrations and intake correction without changing schedules, counters or paid rows", async () => {
    expect(await rows("SELECT * FROM cron.job ORDER BY jobid")).toEqual(cronBefore); expect(await rows("SELECT * FROM public.numbering_sequences")).toEqual(sequencesBefore); expect(await rows("SELECT * FROM public.platform_invoices")).toEqual(paidBefore);
    expect(await rows("SELECT amount,status FROM public.platform_payments")).toEqual([{ amount: "100", status: "completed" }]);
  });
  it("preserves current tenant/role assignments and service-only integration/portal/payment boundaries", async () => {
    expect(await rows("SELECT count(*)::int AS n FROM public.user_roles")).toEqual([{ n: 0 }]);
    const functions = await rows("SELECT proname,has_function_privilege('anon',oid,'EXECUTE') AS anon,has_function_privilege('authenticated',oid,'EXECUTE') AS browser,has_function_privilege('service_role',oid,'EXECUTE') AS service FROM pg_proc WHERE proname IN ('reconcile_stripe_payment','portal_redeem_link','jobber_consume_oauth_state','security_internal_next_number','security_save_public_lead','security_admit_public_request','security_claim_public_lead_alert','create_yearly_auto_job','process_yearly_autoschedule')");
    expect(functions).toHaveLength(9); for (const f of functions) expect(f).toMatchObject({ anon: false, browser: false, service: true });
  });
  it("keeps private receipts/credential tables and structural commands unavailable to browsers", async () => {
    expect(await rows("SELECT has_table_privilege('anon','public.security_public_lead_receipts','SELECT') AS anon,has_table_privilege('authenticated','public.jobber_tokens','SELECT') AS browser,has_table_privilege('service_role','public.security_public_lead_receipts','INSERT') AS service")).toEqual([{ anon: false, browser: false, service: true }]);
    expect(await rows("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND (has_table_privilege('authenticated',c.oid,'TRUNCATE') OR has_table_privilege('anon',c.oid,'TRIGGER') OR has_any_column_privilege('authenticated',c.oid,'REFERENCES'))")).toEqual([{ n: 0 }]);
  });
  it("retains browser numbering for an authorized tenant but denies anonymous/foreign/direct internal callers", async () => {
    await db.exec(`SELECT set_config('fixture.role','authenticated',false),set_config('fixture.uid','${owner}',false); SET ROLE authenticated;`);
    try {
      expect(await rows("SELECT public.generate_next_number($1,'payment') AS number", [business])).toEqual([{ number: "PPS-PAY-000001" }]);
      await expect(rows("SELECT public.generate_next_number($1,'payment')", [gcp])).rejects.toThrow("forbidden");
      await expect(rows("SELECT public.security_internal_next_number($1,'payment')", [business])).rejects.toThrow("permission denied");
    } finally { await db.exec("RESET ROLE; SELECT set_config('fixture.role','',false),set_config('fixture.uid','',false)"); }
    await db.exec("SET ROLE anon"); try { await expect(rows("SELECT public.generate_next_number($1,'payment')", [business])).rejects.toThrow("permission denied"); } finally { await db.exec("RESET ROLE"); }
  });
  it("direct database cron creates a yearly job and visit with no auth.uid or HTTP JWT and does not mark the source completed", async () => {
    await db.exec(`INSERT INTO public.numbering_sequences VALUES('${business}','job','J',1,6,now());
      UPDATE public.platform_customers SET yearly_trimming=true WHERE id='${customer}';
      INSERT INTO public.platform_jobs(id,business_id,customer_id,title,status,scheduled_start,subtotal,total) VALUES('${customer}','${business}','${customer}','Synthetic yearly job','scheduled',(date_trunc('year',CURRENT_DATE)+interval '7 months')::date,200,200);`);
    expect(await rows("SELECT auth.uid() AS uid,auth.jwt()->>'role' AS role")).toEqual([{ uid: null, role: "" }]);
    expect(await rows("SELECT * FROM public.process_yearly_autoschedule()")).toEqual([{ created_count: 1, skipped_count: 0 }]);
    expect(await rows("SELECT count(*)::int AS n FROM public.platform_jobs WHERE origin='yearly_auto' AND scheduled_start>CURRENT_DATE AND status='scheduled' AND total=200")).toEqual([{ n: 1 }]);
    expect(await rows("SELECT count(*)::int AS n FROM public.platform_job_visits WHERE job_id IN (SELECT id FROM public.platform_jobs WHERE origin='yearly_auto')")).toEqual([{ n: 1 }]);
    expect(await rows("SELECT status FROM public.platform_jobs WHERE id=$1", [customer])).toEqual([{ status: "scheduled" }]);
    expect(await rows("SELECT * FROM public.process_yearly_autoschedule()")).toEqual([{ created_count: 0, skipped_count: 0 }]);
    expect(await rows("SELECT next_number FROM public.numbering_sequences WHERE record_type='job'")).toEqual([{ next_number: 2 }]);
  });
  it("controlled service-only numbering works without a user JWT and missing sequences fail closed", async () => {
    await db.exec("SET ROLE service_role"); try { expect(await rows("SELECT public.security_internal_next_number($1,'job') AS number", [business])).toEqual([{ number: "PPS-J-000002" }]); await expect(rows("SELECT public.security_internal_next_number($1,'missing')", [business])).rejects.toThrow("numbering_unavailable"); } finally { await db.exec("RESET ROLE"); }
  });
  it("per-network lead limit is exactly ten and exhausted peers do not drain the global limit", async () => {
    const responses = await Promise.all(Array.from({ length: 20 }, () => rows("SELECT public.security_admit_public_request($1,'submit-lead') AS allowed", ["a".repeat(64)])));
    expect(responses.filter(r => r[0].allowed)).toHaveLength(10); expect(await rows("SELECT requests FROM public.security_rate_windows WHERE key='public:submit-lead:global'")).toEqual([{ requests: 10 }]);
  });
  it("global lead limit is exactly two hundred regardless of changing networks", async () => {
    await db.exec("DELETE FROM public.security_rate_windows");
    const answers = await Promise.all(Array.from({ length: 205 }, (_, i) => rows("SELECT public.security_admit_public_request($1,'submit-lead') AS allowed", [i.toString(16).padStart(64, "0")])));
    expect(answers.filter(a => a[0].allowed)).toHaveLength(200);
  });
  it.each(["application-upload", "submit-application"])("server-fixed %s limits cannot be widened by visitors", async endpoint => {
    const responses = await Promise.all(Array.from({ length: 12 }, () => rows("SELECT public.security_admit_public_request($1,$2) AS allowed", ["b".repeat(64), endpoint])));
    expect(responses.filter(r => r[0].allowed)).toHaveLength(endpoint === "application-upload" ? 10 : 5);
    await expect(rows("SELECT public.security_admit_public_request($1,'arbitrary')", ["b".repeat(64)])).rejects.toThrow("invalid_endpoint");
  });
});
const lead = { name: "Synthetic request", phone: "+18505550100", email: "", service: "Palm trimming", location: "Navarre", source: "website", message: "Please call", lead_source: "Google Ads", sqft: 200.5 };
const save = (receipt: string) => rows("SELECT public.security_save_public_lead($1,$2) AS result", [receipt, JSON.stringify(lead)]);
describe("transactional lead/queue/alert fixtures in final ordered packet", () => {
  beforeAll(async () => { await db.exec(`INSERT INTO public.businesses(id,workspace_id,shortcode) VALUES('${gcp}','${business}','GCP')`); });
  it("stores an empty requested service as NULL and preserves the server-only grant after the correction", async () => {
    await db.exec("BEGIN");
    try {
      const {result} = (await rows("SELECT public.security_save_public_lead($1,$2) AS result", [
        "f".repeat(64), JSON.stringify({...lead, service: ""}),
      ]))[0] as {result: {lead_id: string}};
      expect(await rows("SELECT requested_service, requested_service_category FROM public.platform_leads WHERE id=$1", [result.lead_id]))
        .toEqual([{requested_service: null, requested_service_category: null}]);
      expect(await rows(`SELECT has_function_privilege('anon',p.oid,'EXECUTE') AS anon,
        has_function_privilege('authenticated',p.oid,'EXECUTE') AS signed_in,
        has_function_privilege('service_role',p.oid,'EXECUTE') AS server FROM pg_proc p
        WHERE p.oid='public.security_save_public_lead(text,jsonb)'::regprocedure`))
        .toEqual([{anon:false, signed_in:false, server:true}]);
    } finally {
      await db.exec("ROLLBACK");
    }
  });
  it("serializes repeated/concurrent requests to one native lead, legacy lead and drip enrollment", async () => {
    const replies = await Promise.all(Array.from({ length: 8 }, () => save("c".repeat(64))));
    expect(replies.filter(r => (r[0].result as { duplicate: boolean }).duplicate === false)).toHaveLength(1);
    expect(await rows("SELECT count(*)::int AS n FROM public.platform_leads WHERE business_id=$1 AND lead_status='new'", [gcp])).toEqual([{ n: 1 }]);
    expect(await rows("SELECT count(*)::int AS n FROM public.email_drip_enrollments WHERE business_id=$1 AND sequence_type='post_lead'", [gcp])).toEqual([{ n: 1 }]);
    expect(await rows("SELECT count(*)::int AS n FROM public.leads")).toEqual([{ n: 1 }]);
    expect(await rows("SELECT sqft FROM public.leads")).toEqual([{ sqft: 201 }]);
  });
  it("claims the saved alert exactly once under concurrency and rejects a mismatched id", async () => {
    const saved = (await save("c".repeat(64)))[0].result as { lead_id: string };
    const replies = await Promise.all(Array.from({ length: 8 }, () => rows("SELECT public.security_claim_public_lead_alert($1,$2) AS allowed", ["c".repeat(64), saved.lead_id])));
    expect(replies.filter(r => r[0].allowed)).toHaveLength(1); expect(await rows("SELECT public.security_claim_public_lead_alert($1,$2) AS allowed", ["c".repeat(64), customer])).toEqual([{ allowed: false }]);
  });
  it("rolls back the lead, receipt and legacy row if queue enrollment fails, so retry remains safe", async () => {
    await db.exec("CREATE FUNCTION fixture_queue_failure() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'fixture queue unavailable'; END$$; CREATE TRIGGER fixture_queue_failure BEFORE INSERT ON public.email_drip_enrollments FOR EACH ROW EXECUTE FUNCTION fixture_queue_failure()");
    try { await expect(save("d".repeat(64))).rejects.toThrow("fixture queue unavailable"); } finally { await db.exec("DROP TRIGGER fixture_queue_failure ON public.email_drip_enrollments"); }
    expect(await rows("SELECT count(*)::int AS n FROM public.security_public_lead_receipts WHERE receipt_hash=$1", ["d".repeat(64)])).toEqual([{ n: 0 }]);
    expect(await rows("SELECT count(*)::int AS n FROM public.leads")).toEqual([{ n: 1 }]);
    expect(((await save("d".repeat(64)))[0].result as { duplicate: boolean }).duplicate).toBe(false);
  });
  it("fails closed if the trusted GCP configuration is missing", async () => { await db.exec(`UPDATE public.businesses SET shortcode='UNKNOWN' WHERE id='${gcp}'`); try { await expect(save("e".repeat(64))).rejects.toThrow("invalid_lead"); } finally { await db.exec(`UPDATE public.businesses SET shortcode='GCP' WHERE id='${gcp}'`); } });
});
