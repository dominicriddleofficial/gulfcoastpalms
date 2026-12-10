import { limitedRequestBytes } from "./attachment-proof.ts";
interface IntakeDatabase { rpc(name: string, params: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>; }
export const PUBLIC_BODY_LIMIT = 16384;
export const PUBLIC_ORIGINS = ["https://gulfcoastpalmservices.com", "https://www.gulfcoastpalmservices.com", "https://gulfcoastpalms.lovable.app", "https://id-preview--2e9a44f0-ac4c-4ebd-ad4f-dd591d732484.lovable.app", "http://localhost:5173", "http://localhost:8080"];
export class IntakeRefusal extends Error { constructor(message: string, public status = 400) { super(message); } }
export async function publicJson(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get("content-length")) > PUBLIC_BODY_LIMIT) throw new IntakeRefusal("Request too large", 413);
  let bytes: Uint8Array;
  try { bytes = await limitedRequestBytes(req, PUBLIC_BODY_LIMIT); } catch { throw new IntakeRefusal("Request too large", 413); }
  try {
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body as Record<string, unknown>;
  } catch { throw new IntakeRefusal("Invalid request"); }
}
export function cleanPublicText(value: unknown, maximum: number, multiline = false): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > maximum) throw new IntakeRefusal("Input too long or invalid");
  return value.replace(/<[^>]*>/g, "").replace(multiline ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g : /[\x00-\x1f\x7f]/g, " ").trim();
}
export function safePublicUrl(value: unknown, siteOnly = false): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (siteOnly && !PUBLIC_ORIGINS.includes(url.origin)) return null;
    if (/^\/(platform|portal|admin|ops|app|employee|pay|q|arborist-link|preview|reset-password)(\/|$)/.test(url.pathname) || url.pathname.startsWith("/quote/") || url.pathname.startsWith("/.lovable/")) return null;
    return siteOnly ? url.origin + url.pathname : url.origin;
  } catch { return null; }
}
export async function intakeDigest(value: string, key: string): Promise<string> {
  const signing = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", signing, new TextEncoder().encode(value)))).map(b => b.toString(16).padStart(2, "0")).join("");
}
function peerNetwork(value: string): string {
  const ipv4 = (input: string) => {
    const parts = input.split(".");
    return parts.length === 4 && parts.every(p => /^\d{1,3}$/.test(p) && Number(p) <= 255) ? parts.map(Number).join(".") : null;
  };
  const v4 = ipv4(value);
  if (v4) return v4;
  if (value.toLowerCase().startsWith("::ffff:")) return ipv4(value.slice(7)) ?? "unknown";
  const halves = value.toLowerCase().split("::");
  if (halves.length > 2) return "unknown";
  const left = halves[0] ? halves[0].split(":") : [], right = halves[1] ? halves[1].split(":") : [];
  const omitted = 8 - left.length - right.length;
  if ((halves.length === 1 && omitted !== 0) || (halves.length === 2 && omitted < 1)) return "unknown";
  const groups = halves.length === 1 ? left : [...left, ...Array.from({ length: omitted }, () => "0"), ...right];
  if (groups.length !== 8 || !groups.every(g => /^[0-9a-f]{1,4}$/.test(g))) return "unknown";
  return groups.slice(0, 4).map(g => g.padStart(4, "0")).join(":") + "::/64";
}
export async function admitPublicRequest(db: IntakeDatabase, req: Request, endpoint: string, key: string): Promise<boolean> {
  // Use only the rightmost gateway peer, never client-supplied left-hand entries.
  // Confirm the host's peer-header convention before rollout; global limits do not trust this header.
  // A missing/unusable peer shares one fail-closed bucket; global limits remain independent of network headers.
  const peer = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const network = peer.length <= 64 ? peerNetwork(peer) : "unknown";
  const result = await db.rpc("security_admit_public_request", { _network: await intakeDigest(`network:${network}`, key), _endpoint: endpoint });
  return !result.error && result.data === true;
}
export function publicLead(body: Record<string, unknown>, req: Request) {
  const name = cleanPublicText(body.name, 100), rawPhone = cleanPublicText(body.phone, 30), email = cleanPublicText(body.email, 255).toLowerCase();
  const digits = rawPhone.replace(/\D/g, "");
  const phone = digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith("1") ? `+${digits}` : rawPhone.startsWith("+") && digits.length >= 7 && digits.length <= 15 ? `+${digits}` : "";
  if (!name || (!phone && !email) || (rawPhone && !phone) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new IntakeRefusal("Please enter your name and a valid phone or email.");
  const ctx = body.page_context && typeof body.page_context === "object" && !Array.isArray(body.page_context) ? body.page_context as Record<string, unknown> : {};
  const source = cleanPublicText(body.source, 100) || "website";
  const utm_source = cleanPublicText(ctx.utm_source, 100), utm_medium = cleanPublicText(ctx.utm_medium, 100);
  // Attribution is a label only. It never supplies tenant, permissions, alert recipients, status or queue contents.
  const lead_source = utm_source === "google" && utm_medium === "cpc" ? "Google Ads" : ["facebook", "instagram"].includes(utm_source) ? "Facebook/Instagram Ads" : utm_source === "google" && utm_medium === "organic" ? "Google Organic" : "Direct / Unknown";
  const origin = req.headers.get("origin");
  return { name, phone, email, source, service: cleanPublicText(body.service, 200), location: cleanPublicText(body.location, 200), message: cleanPublicText(body.message, 4000, true),
    sqft: typeof body.sqft === "number" && Number.isFinite(body.sqft) && body.sqft >= 0 && body.sqft <= 10000000 ? body.sqft : null,
    lead_source, website_origin: origin && PUBLIC_ORIGINS.includes(origin) ? origin : null,
    landing_page_url: safePublicUrl(ctx.landing_page_url, true), referrer_url: safePublicUrl(ctx.referrer_url), utm_source: utm_source || null, utm_medium: utm_medium || null,
    utm_campaign: cleanPublicText(ctx.utm_campaign, 200) || null, utm_content: cleanPublicText(ctx.utm_content, 200) || null, utm_term: cleanPublicText(ctx.utm_term, 200) || null };
}
