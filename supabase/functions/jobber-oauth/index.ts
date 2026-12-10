import { authorizeRequest } from "../_shared/authorize.ts";
import { PRIVATE_HEADERS, UUID_RE } from "../_shared/security-policy.ts";
import { createClient } from "npm:@supabase/supabase-js@2.104.0";
const headers = { ...PRIVATE_HEADERS, "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const redirect = "https://gulfcoastpalmservices.com/platform/integrations/jobber/callback";
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))).map(b => b.toString(16).padStart(2, "0")).join("");
Deno.serve(async req => {
  if (req.method === "OPTIONS") return reply({});
  const denied = await authorizeRequest(req, headers, { ownerOnly: new URL(req.url).searchParams.get("action") !== "status", allowInternal: false, requireTarget: true });
  if (denied) return denied;
  try {
    const url = new URL(req.url);
    const business = url.searchParams.get("business_id");
    const action = url.searchParams.get("action");
    if (!business || !UUID_RE.test(business)) return reply({ error: "Invalid request" }, 400);
    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const identity = await db.auth.getUser(token);
    if (identity.error || !identity.data.user) return reply({ error: "Unauthorized" }, 401);
    const client = Deno.env.get("JOBBER_CLIENT_ID");
    const secret = Deno.env.get("JOBBER_CLIENT_SECRET");
    if (!client || !secret) return reply({ error: "Integration unavailable" }, 503);
    if (action === "authorize") {
      const state = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, "0")).join("");
      const saved = await db.from("jobber_oauth_states").insert({ token_hash: await digest(state), user_id: identity.data.user.id, business_id: business, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
      if (saved.error) return reply({ error: "Integration unavailable" }, 503);
      const consent = new URL("https://api.getjobber.com/api/oauth/authorize");
      consent.search = new URLSearchParams({ client_id: client, redirect_uri: redirect, response_type: "code", state }).toString();
      return reply({ url: consent.toString(), business_id: business });
    }
    const findToken = async () => {
      const scoped = await db.from("jobber_tokens").select("*").eq("business_id", business).maybeSingle();
      if (scoped.error) throw new Error("Unavailable");
      if (scoped.data) return scoped.data;
      // Existing installation has one global connection. Owner-only legacy fallback preserves it without reauthorization.
      const legacy = await db.from("jobber_tokens").select("*").is("business_id", null).limit(1).maybeSingle();
      if (legacy.error) throw new Error("Unavailable");
      return legacy.data;
    };
    if (action === "status") {
      const row = await findToken();
      return reply({ connected: !!row, expired: row ? new Date(row.expires_at) <= new Date() : false, expires_at: row?.expires_at ?? null, updated_at: row?.updated_at ?? null });
    }
    let params: Record<string, string>;
    let existingId: string | null = null;
    if (action === "callback") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      if (!code || code.length > 4096 || !state || !/^[0-9a-f]{64}$/.test(state)) return reply({ error: "Invalid authorization response" }, 400);
      const consumed = await db.rpc("jobber_consume_oauth_state", { _hash: await digest(state), _user_id: identity.data.user.id, _business_id: business });
      if (consumed.error || consumed.data !== true) return reply({ error: "Authorization expired or already used" }, 400);
      params = { grant_type: "authorization_code", code, redirect_uri: redirect };
    } else if (action === "refresh") {
      const row = await findToken();
      if (!row) return reply({ error: "Integration unavailable" }, 404);
      existingId = row.id;
      params = { grant_type: "refresh_token", refresh_token: row.refresh_token };
    } else return reply({ error: "Invalid request" }, 400);
    const response = await fetch("https://api.getjobber.com/api/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: new URLSearchParams({ client_id: client, client_secret: secret, ...params }) });
    if (!response.ok) return reply({ error: "Integration authorization failed" }, 502);
    const result = await response.json();
    if (typeof result.access_token !== "string" || typeof result.refresh_token !== "string") return reply({ error: "Integration authorization failed" }, 502);
    const expires = new Date(Date.now() + (Number(result.expires_in) > 0 ? Number(result.expires_in) : 3600) * 1000).toISOString();
    const values = { access_token: result.access_token, refresh_token: result.refresh_token, expires_at: expires, scope: result.scope ?? null };
    const saved = existingId ? await db.from("jobber_tokens").update(values).eq("id", existingId) : await db.from("jobber_tokens").upsert({ ...values, business_id: business }, { onConflict: "business_id" });
    if (saved.error) return reply({ error: "Integration unavailable" }, 503);
    return reply({ success: true, expires_at: expires });
  } catch { return reply({ error: "Integration unavailable" }, 503); }
});
