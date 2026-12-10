// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import * as intake from "../../../supabase/functions/_shared/public-intake";
import * as proof from "../../../supabase/functions/_shared/attachment-proof";
import * as policy from "../../../supabase/functions/_shared/security-policy";
import { jobberConnection } from "../../../supabase/functions/_shared/jobber-connection";
import { RELAY_BUSINESSES } from "../../../supabase/functions/_shared/external-lead-contract";
type Handler = (req: Request) => Promise<Response>;
function evaluate(file: string, scope: Record<string, unknown>) {
  const source = readFileSync(file, "utf8").replace(/^import .*;$/gm, "");
  const code = transformSync(source, { loader: "ts", format: "cjs", target: "es2022" }).code;
  const injected = Object.entries(scope).filter(([name]) => !new RegExp(`(?:const|function|class)\\s+${name}\\b`).test(source));
  const module = { exports: {} as Record<string, unknown> };
  new Function(...injected.map(([name]) => name), "exports", "module", code)(...injected.map(([, value]) => value), module.exports, module);
  return module.exports;
}
function fixture() {
  const state = { allowed: true, saveError: false, duplicate: false, claim: true, proofError: false, inserted: 0, uploads: [] as string[], alerts: 0, external: 0,
    rpcs: [] as Array<{ name: string; params: Record<string, unknown> }>, legacyReads: 0, scoped: false, mapping: true, ambiguous: false, dbError: false, user: true, membership: true };
  const queries: Array<{ table: string; filter: string; value: unknown }> = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: state.user ? { id: "synthetic-user" } : null }, error: null }) },
    rpc: async (name: string, params: Record<string, unknown>) => {
      state.rpcs.push({ name, params });
      if (name === "security_admit_public_request") return { data: state.allowed, error: state.dbError ? new Error("private") : null };
      if (name === "security_save_public_lead") return { data: state.saveError ? null : { lead_id: "synthetic-lead", duplicate: state.duplicate }, error: state.saveError ? new Error("private") : null };
      if (name === "security_claim_public_lead_alert") return { data: state.claim, error: null };
      if (name === "is_restricted_climber") return { data: false, error: null };
      throw new Error("Unexpected RPC");
    },
    functions: { invoke: async () => { state.alerts++; return { data: {}, error: null }; } },
    storage: { from: (bucket: string) => ({ upload: async (path: string) => { expect(bucket).toBe("applications"); state.uploads.push(path); return { error: state.proofError ? new Error("private") : null }; } }) },
    from: (table: string) => {
      const filters: Record<string, unknown> = {};
      const token = { id: "synthetic-connection", business_id: null, access_token: "synthetic-access", refresh_token: "synthetic-refresh", expires_at: new Date(Date.now() + 86400000).toISOString() };
      const result = () => ({ error: table === "jobber_tokens" && state.dbError || table === "jobber_tokens" && filters.business_id === null && state.ambiguous ? new Error("private") : null,
        data: table === "platform_user_profiles" ? { must_change_password: false } : table === "user_business_access" ? (state.membership ? [{ business_id: filters.business_id ?? RELAY_BUSINESSES.GCP, role_name: "owner" }, { business_id: RELAY_BUSINESSES.PPS, role_name: "owner" }] : [])
        : table === "businesses" ? (filters.shortcode ? (state.mapping ? { id: RELAY_BUSINESSES.GCP } : null) : [])
        : table === "jobber_tokens" ? filters.business_id === null ? token : state.scoped ? { ...token, business_id: filters.business_id } : null : { id: "synthetic-application" } });
      const chain = { select: () => chain, eq: (filter: string, value: unknown) => { filters[filter] = value; queries.push({ table, filter, value }); return chain; },
        is: (filter: string, value: unknown) => { filters[filter] = value; if (table === "jobber_tokens") state.legacyReads++; return chain; },
        insert: () => { state.inserted++; return chain; }, update: () => chain, upsert: () => chain, maybeSingle: async () => result(), single: async () => result(),
        then: (resolve: (r: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve) };
      return chain;
    }
  };
  const env: Record<string, string> = { SUPABASE_URL: "https://fixture.invalid", SUPABASE_SERVICE_ROLE_KEY: "synthetic-service", JOBBER_CLIENT_ID: "synthetic-client", JOBBER_CLIENT_SECRET: "synthetic-provider" };
  const scope = { ...intake, ...proof, ...policy, jobberConnection, createClient: () => db, DOMINIC_PHONE: "+10000000000", console: { log: () => {}, error: () => {}, warn: () => {} },
    fetch: async () => { state.external++; return new Response(JSON.stringify({ data: { account: { name: "Fixture" } }, access_token: "synthetic-access", refresh_token: "synthetic-refresh", expires_in: 3600 }), { status: 200 }); },
    Deno: { env: { get: (key: string) => env[key] } } };
  const authorize = evaluate("supabase/functions/_shared/authorize.ts", scope).authorizeRequest;
  const scheduled = evaluate("supabase/functions/_shared/scheduled-request.ts", { ...scope, authorizeRequest: authorize }).authorizeScheduledRequest;
  const run = (file: string, req: Request) => {
    let handler: Handler | undefined;
    evaluate(`supabase/functions/${file}/index.ts`, { ...scope, authorizeRequest: authorize, denyClimberRequest: authorize, authorizeScheduledRequest: scheduled, Deno: { ...scope.Deno, serve: (fn: Handler) => { handler = fn; } } });
    if (!handler) throw new Error("Handler not registered");
    return handler(req);
  };
  return { state, queries, run };
}
const visitor = (body: unknown, extra: Record<string, string> = {}) => new Request("https://fixture.invalid", { method: "POST", headers: { apikey: "sb_publishable_synthetic", "Content-Type": "application/json", origin: intake.PUBLIC_ORIGINS[0], "x-forwarded-for": "192.0.2.1", ...extra }, body: JSON.stringify(body) });
const valid = { name: "Synthetic Applicant", phone: "(850) 555-0100", service: "Palm trimming", message: "Please call back" };
describe("actual anonymous submit-lead entry point", () => {
  it("accepts a publishable non-JWT key, fixes tenant attribution and claims one alert", async () => {
    const f = fixture(); const r = await f.run("submit-lead", visitor({ ...valid, business_id: RELAY_BUSINESSES.PPS, lead_status: "won", lead_source: "trusted-owner", to: "+10000000001", page_context: { utm_source: "google", utm_medium: "cpc", landing_page_url: "https://gulfcoastpalmservices.com/quote?token=private#secret", referrer_url: "https://search.example/result?token=private" } }));
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ success: true, duplicate: false }); expect(f.state.alerts).toBe(1);
    const lead = f.state.rpcs.find(rpc => rpc.name === "security_save_public_lead")?.params._lead as Record<string, unknown>;
    expect(lead.phone).toBe("+18505550100"); expect(lead.lead_source).toBe("Google Ads"); expect(lead.landing_page_url).toBe("https://gulfcoastpalmservices.com/quote"); expect(lead.referrer_url).toBe("https://search.example"); expect(lead.business_id).toBeUndefined(); expect(lead.to).toBeUndefined();
  });
  it.each(["name", "source", "service", "location", "message"])("rejects oversized %s before any database or outbound effects", async field => {
    const f = fixture(); const r = await f.run("submit-lead", visitor({ ...valid, [field]: "x".repeat(field === "message" ? 4001 : 201) })); expect(r.status).toBe(400); expect(f.state.rpcs).toHaveLength(0); expect(f.state.alerts).toBe(0);
  });
  it.each([null, [], "string"])("rejects non-object body %j", async body => { const f = fixture(); expect((await f.run("submit-lead", visitor(body))).status).toBe(400); expect(f.state.rpcs).toHaveLength(0); });
  it("bounds a body without trusting content-length", async () => { const f = fixture(); expect((await f.run("submit-lead", visitor({ ...valid, unknown: "x".repeat(17000) }))).status).toBe(413); expect(f.state.rpcs).toHaveLength(0); });
  it.each(["limit", "limit-error", "save", "duplicate", "claim"])("prevents duplicate or unsafe effects for %s", async mode => {
    const f = fixture(); f.state.allowed = mode !== "limit"; f.state.dbError = mode === "limit-error"; f.state.saveError = mode === "save"; f.state.duplicate = mode === "duplicate"; f.state.claim = mode !== "claim";
    const r = await f.run("submit-lead", visitor(valid)); expect(f.state.alerts).toBe(0); expect(await r.text()).not.toContain("private"); if (mode.startsWith("limit")) expect(f.state.rpcs.some(r => r.name === "security_save_public_lead")).toBe(false);
  });
  it("treats client honeypot/timing only as spam hints, with no false fast-submission success", async () => { const f = fixture(); expect(await (await f.run("submit-lead", visitor({ ...valid, website: "bot" }))).json()).toEqual({ success: true }); expect((await f.run("submit-lead", visitor({ ...valid, formRenderTime: Date.now() }))).status).toBe(429); expect(f.state.rpcs).toHaveLength(0); });
  it("ignores a forged left-side peer and strips private URLs", async () => { const a = fixture(), b = fixture(); await a.run("submit-lead", visitor(valid, { "x-forwarded-for": "198.51.100.1, 192.0.2.9" })); await b.run("submit-lead", visitor(valid, { "x-forwarded-for": "203.0.113.1, 192.0.2.9" })); expect(a.state.rpcs[0].params._network).toBe(b.state.rpcs[0].params._network); expect(intake.safePublicUrl("https://gulfcoastpalmservices.com/reset-password#secret", true)).toBeNull(); expect(intake.safePublicUrl("https://user:password@example.com/x")).toBeNull(); });
  it("groups rotating IPv6 addresses by /64 and normalizes mapped IPv4 peers", async () => {
    const a=fixture(),b=fixture(),c=fixture(),d=fixture();
    await a.run("submit-lead",visitor(valid,{"x-forwarded-for":"2001:db8:1234:5678::1"}));
    await b.run("submit-lead",visitor(valid,{"x-forwarded-for":"2001:0db8:1234:5678:abcd:0:0:2"}));
    await c.run("submit-lead",visitor(valid,{"x-forwarded-for":"::ffff:192.0.2.9"}));
    await d.run("submit-lead",visitor(valid,{"x-forwarded-for":"192.0.2.9"}));
    expect(a.state.rpcs[0].params._network).toBe(b.state.rpcs[0].params._network);
    expect(c.state.rpcs[0].params._network).toBe(d.state.rpcs[0].params._network);
  });
});
describe("actual anonymous application upload + submit contract", () => {
  const fileRequest = (ext: string, mime: string, bytes: Uint8Array) => { const form = new FormData(); form.set("kind", "resumes"); form.set("file", new File([Uint8Array.from(bytes)], `resume.${ext}`, { type: mime })); return new Request("https://fixture.invalid", { method: "POST", headers: { apikey: "sb_publishable_synthetic", origin: intake.PUBLIC_ORIGINS[0] }, body: form }); };
  const png = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1]);
  it.each(["jpg", "jpeg", "png", "pdf"])("uploads and submits a signed %s résumé using only the publishable key", async ext => {
    const f = fixture(); const bytes = ext === "png" ? png : ext === "pdf" ? new TextEncoder().encode("%PDF-1.7") : Uint8Array.from([255,216,255,224,0,0]);
    const response = await f.run("application-upload", fileRequest(ext, ext === "png" ? "image/png" : ext === "pdf" ? "application/pdf" : "image/jpeg", bytes)); expect(response.status).toBe(200);
    const { attachment } = await response.json(); expect(await proof.verifyAttachment(attachment, "synthetic-service")).toBe(f.state.uploads[0]);
    const submit = await f.run("submit-application", visitor({ full_name: "Synthetic Applicant", phone: "8505550100", position: "Trimmer", acknowledged: true, resume_url: attachment })); expect(submit.status).toBe(200); expect(f.state.inserted).toBe(1);
  });
  it.each(["forged", "expired", "wrong-kind"])("refuses a %s attachment before insert/alert", async mode => { const f = fixture(); const path = mode === "wrong-kind" ? "voice-notes/11111111-1111-4111-8111-111111111111.mp3" : "resumes/11111111-1111-4111-8111-111111111111.jpg"; const expires = mode === "expired" ? Date.now()-1 : Date.now()+60000; const value = JSON.stringify({ path, expires, proof: mode === "forged" ? "wrong" : await proof.signAttachment(path, expires, "synthetic-service") }); const r = await f.run("submit-application", visitor({ full_name: "Synthetic", phone: "8505550100", resume_url: value })); expect(r.status).toBe(400); expect(f.state.inserted).toBe(0); expect(f.state.external).toBe(0); });
  it("refuses disguised HTML, incorrect MIME, oversized files and denied admission without storing", async () => { const f = fixture(); for (const req of [fileRequest("jpg", "image/jpeg", new TextEncoder().encode("<html>")), fileRequest("png", "image/jpeg", png), fileRequest("jpg", "image/jpeg", new Uint8Array(5*1024*1024+1))]) expect((await f.run("application-upload", req)).status).not.toBe(200); f.state.allowed=false; expect((await f.run("application-upload",fileRequest("png","image/png",png))).status).toBe(429); expect(f.state.uploads).toHaveLength(0); });
  it("bounds application bodies before outbound effects", async () => { const f=fixture(); expect((await f.run("submit-application",visitor({ full_name:"Synthetic",phone:"8505550100",unknown:"x".repeat(17000) }))).status).toBe(413); expect(f.state.inserted).toBe(0); expect(f.state.external).toBe(0); });
});
describe("real Jobber sync/status/refresh entry points with synthetic provider only", () => {
  const staff = (business: string) => new Request("https://fixture.invalid", { method: "POST", headers: { Authorization: "Bearer synthetic-session" }, body: JSON.stringify({ businessId: business, action: "test" }) });
  const oauth = (business: string, action: string) => new Request(`https://fixture.invalid?business_id=${business}&action=${action}`, { headers: { Authorization: "Bearer synthetic-session" } });
  it("uses the uniquely verified incumbent GCP mapping for sync and status", async () => { const f=fixture(); expect((await f.run("jobber-sync",staff(RELAY_BUSINESSES.GCP))).status).toBe(200); expect(f.state.external).toBe(1); expect(f.state.legacyReads).toBe(1); const r=await f.run("jobber-oauth",oauth(RELAY_BUSINESSES.GCP,"status")); expect((await r.json()).connected).toBe(true); expect(f.queries).toContainEqual({table:"businesses",filter:"id",value:RELAY_BUSINESSES.GCP}); });
  it("denies PPS legacy sync/status/refresh before reading or refreshing the global credential", async () => { const f=fixture(); const r=await f.run("jobber-sync",staff(RELAY_BUSINESSES.PPS)); expect((await r.json()).needs_reconnect).toBe(true); const status=await f.run("jobber-oauth",oauth(RELAY_BUSINESSES.PPS,"status")); expect((await status.json()).connected).toBe(false); expect((await f.run("jobber-oauth",oauth(RELAY_BUSINESSES.PPS,"refresh"))).status).toBe(404); expect(f.state.legacyReads).toBe(0); expect(f.state.external).toBe(0); });
  it("retains an explicitly scoped new PPS connection without changing its business", async () => { const f=fixture(); f.state.scoped=true; const r=await f.run("jobber-sync",staff(RELAY_BUSINESSES.PPS)); expect((await r.json()).success).toBe(true); expect(f.state.legacyReads).toBe(0); expect(f.queries.some(q=>q.table==="businesses"&&q.filter==="shortcode")).toBe(false); });
  it("refreshes only a verified scoped connection through the actual handler using a synthetic provider", async () => { const f=fixture();f.state.scoped=true;const r=await f.run("jobber-oauth",oauth(RELAY_BUSINESSES.PPS,"refresh"));expect((await r.json()).success).toBe(true);expect(f.state.legacyReads).toBe(0);expect(f.state.external).toBe(1);expect(f.queries).toContainEqual({table:"jobber_tokens",filter:"id",value:"synthetic-connection"}); });
  it.each(["mapping","ambiguous","lookup"])("fails closed for %s failure with a neutral owner/reconnect status", async mode=>{ const f=fixture();f.state.mapping=mode!=="mapping";f.state.ambiguous=mode==="ambiguous";f.state.dbError=mode==="lookup";const r=await f.run("jobber-sync",staff(RELAY_BUSINESSES.GCP));expect(r.status).toBe(503);expect((await r.json()).needs_reconnect).toBe(true);expect(f.state.external).toBe(0); });
  it("preserves positive verified staff and tenant checks",async()=>{const f=fixture();f.state.membership=false;expect((await f.run("jobber-sync",staff(RELAY_BUSINESSES.GCP))).status).toBe(403);f.state.user=false;expect((await f.run("jobber-sync",staff(RELAY_BUSINESSES.GCP))).status).toBe(401);expect(f.state.legacyReads).toBe(0);});
});
