import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";
import { publicJson, publicLead, intakeDigest, admitPublicRequest, PUBLIC_ORIGINS, IntakeRefusal } from "../_shared/public-intake.ts";
function corsHeadersFor(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return { ...PRIVATE_HEADERS, "Access-Control-Allow-Origin": PUBLIC_ORIGINS.includes(origin) ? origin : PUBLIC_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version", "Access-Control-Allow-Methods": "POST, OPTIONS" };
}
Deno.serve(async req => {
  const headers = { ...corsHeadersFor(req), "Content-Type": "application/json" };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ success: false, error: "Invalid request" }, 405);
  if (req.headers.has("origin") && !PUBLIC_ORIGINS.includes(req.headers.get("origin") ?? "")) return reply({ success: false, error: "Invalid request" }, 403);
  try {
    const body = await publicJson(req);
    if (typeof body.website === "string" && body.website.trim()) return reply({ success: true });
    if (typeof body.formRenderTime === "number" && Number.isFinite(body.formRenderTime) && Date.now() - body.formRenderTime < 2000) return reply({ success: false, error: "Please wait a moment, then submit again." }, 429);
    const lead = publicLead(body, req);
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    if (!key || !url) return reply({ success: false, error: "Could not save your request. Please try again or call us." }, 503);
    const db = createClient(url, key, { auth: { persistSession: false } });
    if (!await admitPublicRequest(db, req, "submit-lead", key)) return reply({ success: false, error: "Please try again later or call us." }, 429);
    // Contact identity, not user-controlled source, controls the retry key. Server HMAC never leaves this process.
    const receipt = await intakeDigest(`lead:${lead.phone || lead.email}`, key);
    const saved = await db.rpc("security_save_public_lead", { _receipt: receipt, _lead: lead });
    if (saved.error || !saved.data || typeof saved.data.lead_id !== "string") return reply({ success: false, error: "Could not save your request. Please try again or call us." }, 503);
    if (saved.data.duplicate !== true) {
      // Claim once before alerting. Retries/concurrency cannot replay alerts; no automatic provider retries.
      const claim = await db.rpc("security_claim_public_lead_alert", { _receipt: receipt, _lead_id: saved.data.lead_id });
      if (!claim.error && claim.data === true) {
        try { await db.functions.invoke("notify-lead", { body: { name: lead.name, phone: lead.phone, email: lead.email, service: lead.service, location: lead.location, message: lead.message } }); }
        catch { /* Saved requests remain successful if the independently guarded alert fails. */ }
      }
    }
    return reply({ success: true, duplicate: saved.data.duplicate === true });
  } catch (error) {
    return reply({ success: false, error: error instanceof IntakeRefusal ? error.message : "Could not save your request. Please try again or call us." }, error instanceof IntakeRefusal ? error.status : 503);
  }
});
