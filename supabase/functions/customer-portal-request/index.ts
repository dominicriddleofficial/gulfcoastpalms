import { PRIVATE_HEADERS, normalizeEmail } from "../_shared/security-policy.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const JSON_HEADERS = { ...corsHeaders, ...PRIVATE_HEADERS, "Content-Type": "application/json" };

const SENDER_DOMAIN = "notify.prestigeflservices.com";
const FROM_EMAIL = "portal@prestigeflservices.com";
const TOKEN_TTL_MIN = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Allowlist of origins that may appear in outbound portal magic links.
// Prevents an attacker from calling this endpoint with a phishing origin
// and receiving a legitimate-looking email pointing at attacker.com/portal.
const ALLOWED_PORTAL_ORIGINS = new Set([
  "https://gulfcoastpalmservices.com",
  "https://www.gulfcoastpalmservices.com",
  "https://gulfcoastpalms.lovable.app",
  "https://id-preview--2e9a44f0-ac4c-4ebd-ad4f-dd591d732484.lovable.app",
  "http://localhost:5173",
  "http://localhost:8080",
]);
const DEFAULT_PORTAL_ORIGIN = "https://gulfcoastpalmservices.com";

function escapeHtml(v: string): string {
  return v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

async function sha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function genToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { email, origin } = await req.json();
    if (!email || typeof email !== "string" || !normalizeEmail(email)) {
      return new Response(JSON.stringify({ error: "Invalid email" }), { status: 400, headers: JSON_HEADERS });
    }
    const normalized = normalizeEmail(email);
    if (!normalized) return new Response(JSON.stringify({ error: "Invalid email" }), { status: 400, headers: JSON_HEADERS });
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // Atomic limits precede matching; unknown and known addresses receive the same response.
    const ipHash = await sha256(req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
    const emailHash = await sha256(normalized);
    const [emailLimit, ipLimit] = await Promise.all([
      supabase.rpc("security_take_rate_limit", { _key: `portal-email:${emailHash}`, _limit: 5, _seconds: 3600 }),
      supabase.rpc("security_take_rate_limit", { _key: `portal-ip:${ipHash}`, _limit: 20, _seconds: 3600 }),
    ]);
    if (emailLimit.error || ipLimit.error || !emailLimit.data || !ipLimit.data) {
      return new Response(JSON.stringify({ success: true }), { headers: JSON_HEADERS });
    }
    const { data: matches, error: matchError } = await supabase.rpc("portal_exact_customers", { _email: normalized });
    if (matchError) throw new Error("Lookup failed");
    const customer = matches?.find((c: { do_not_contact_flag: boolean }) => !c.do_not_contact_flag);

    // Always respond success to prevent email enumeration
    if (!customer || customer.do_not_contact_flag) {
      return new Response(JSON.stringify({ success: true }), { headers: JSON_HEADERS });
    }

    const token = genToken();
    const tokenHash = await sha256(token);
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MIN * 60_000).toISOString();

    const baseOrigin = (typeof origin === "string" && ALLOWED_PORTAL_ORIGINS.has(origin))
      ? origin
      : DEFAULT_PORTAL_ORIGIN;
    const portalUrl = `${baseOrigin}/portal?token=${token}`;

    // Business branding
    const { data: biz } = await supabase
      .from("businesses")
      .select("public_brand_name, support_email, support_phone")
      .eq("id", customer.business_id)
      .maybeSingle();
    const brandName = biz?.public_brand_name || "Customer Portal";

    const safeUrl = escapeHtml(portalUrl);
    const safeBrand = escapeHtml(brandName);
    const safeName = escapeHtml(customer.display_name || "there");

    const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
      <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;">
        <div style="background:#0a0f0a;padding:28px 32px;"><h1 style="margin:0;color:#22c55e;font-size:22px;">${safeBrand}</h1></div>
        <div style="padding:32px;">
          <p style="margin:0 0 16px;color:#27272a;font-size:15px;">Hi ${safeName},</p>
          <p style="margin:0 0 24px;color:#52525b;font-size:14px;line-height:1.6;">Click the button below to sign in to your customer portal. This link expires in ${TOKEN_TTL_MIN} minutes .</p>
          <a href="${safeUrl}" style="display:block;text-align:center;background:#22c55e;color:#fff;text-decoration:none;padding:14px 24px;border-radius:8px;font-size:15px;font-weight:600;">Sign in to your portal</a>
          <p style="margin:24px 0 0;color:#a1a1aa;font-size:11px;">If you didn't request this email, you can safely ignore it.</p>
        </div>
      </div></body></html>`;
    const text = `Hi ${customer.display_name || "there"},\n\nSign in to your portal: ${portalUrl}\n\nThis link expires in ${TOKEN_TTL_MIN} minutes.`;

    const messageId = `portal-${tokenHash.slice(0, 16)}`;
    // Token, log and queued message commit together, or none are written.
    const { error: issueError } = await supabase.rpc("portal_issue_link", {
      _email: normalized, _token_hash: tokenHash, _expires_at: expiresAt,
      _payload: {
        to: normalized, from: `${brandName} <${FROM_EMAIL}>`, subject: `Sign in to ${brandName}`,
        html, text, sender_domain: SENDER_DOMAIN, message_id: messageId,
        idempotency_key: messageId, label: "customer-portal", purpose: "transactional",
        queued_at: new Date().toISOString(),
      },
    });
    if (issueError) throw new Error("Issue failed");

    // Trigger immediate flush
    fetch(`${supabaseUrl}/functions/v1/process-email-queue`, {
      method: "POST",
      headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, "Content-Type": "application/json" },
    }).catch(() => {});

    return new Response(JSON.stringify({ success: true }), { headers: JSON_HEADERS });
  } catch (err) {
    return new Response(JSON.stringify({ success: true }), { headers: JSON_HEADERS });
  }
});