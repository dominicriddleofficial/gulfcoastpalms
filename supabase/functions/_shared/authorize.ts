import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { verifiedSessionMeetsMfa, PRIVATE_HEADERS, STAFF_ROLES, UUID_RE } from "./security-policy.ts";
export type AuthorizationOptions = { internalOnly?: boolean; ownerOnly?: boolean; permission?: string; allowInternal?: boolean; requireTarget?: boolean; roles?: string[] };
const refusal = (headers: Record<string, string>, status: number) => new Response(JSON.stringify({ error: status === 401 ? "Unauthorized" : "Forbidden" }), { status, headers: { ...headers, ...PRIVATE_HEADERS, "Content-Type": "application/json" } });
/** Positive identity verification; target scope comes from saved records, never a role in the body. */
export async function authorizeRequest(req: Request, headers: Record<string, string>, options: AuthorizationOptions = {}): Promise<Response | null> {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (key && token === key && options.allowInternal !== false) return null;
  if (options.internalOnly || !token || !key) return refusal(headers, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", key, { auth: { persistSession: false } });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return refusal(headers, 401);
  if (!verifiedSessionMeetsMfa(data.user, token)) return refusal(headers, 403);
  const uid = data.user.id;
  const passwordState = await db.from("platform_user_profiles").select("must_change_password").eq("user_id", uid).maybeSingle();
  if (passwordState.error || passwordState.data?.must_change_password === true) return refusal(headers, 403);
  const restriction = await db.rpc("is_restricted_climber", { _user_id: uid });
  if (restriction.error || restriction.data !== false) return refusal(headers, 403);
  let body: Record<string, unknown> = {};
  if (req.method !== "GET") {
    try { body = await req.clone().json(); } catch { return refusal(headers, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return refusal(headers, 400);
  }
  const query = new URL(req.url).searchParams;
  let business = body.business_id ?? body.businessId ?? query.get("business_id");
  for (const [field, table] of [["invoice_id", "platform_invoices"], ["quote_id", "platform_quotes"], ["job_id", "platform_jobs"], ["visit_id", "platform_job_visits"]]) {
    const alias = field.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    const id = body[field] ?? body[alias];
    if (id == null) continue;
    if (typeof id !== "string" || !UUID_RE.test(id)) return refusal(headers, 400);
    const target = await db.from(table).select("business_id").eq("id", id).maybeSingle();
    if (target.error || !target.data || (business != null && business !== target.data.business_id)) return refusal(headers, 403);
    business = target.data.business_id;
  }
  const [members, owned] = await Promise.all([
    db.from("user_business_access").select("*").eq("user_id", uid).eq("active_status", "active"),
    db.from("businesses").select("id,workspaces!inner(owner_user_id)").eq("workspaces.owner_user_id", uid),
  ]);
  if (members.error || owned.error) return refusal(headers, 403);
  const ownedIds = new Set((owned.data ?? []).map(b => b.id));
  const eligible = (members.data ?? []).filter(m => (options.roles ?? STAFF_ROLES).includes(m.role_name) && (!options.ownerOnly || m.role_name === "owner") && (!options.permission || m[options.permission] === true || m.role_name === "owner"));
  const authorizedIds = new Set([...ownedIds, ...eligible.map(m => m.business_id)]);
  // SMS legacy callers pass only a phone. Bind it to a customer/lead/job in an authorized business.
  if (typeof body.to === "string") {
    const phone = body.to;
    const ids = [...authorizedIds].filter(id => business == null || id === business);
    if (!ids.length) return refusal(headers, 403);
    const targets = await Promise.all([
      db.from("platform_customers").select("business_id").in("business_id", ids).eq("phone", phone).is("deleted_at", null),
      db.from("platform_leads").select("business_id").in("business_id", ids).eq("inquiry_phone", phone).is("deleted_at", null),
      db.from("jobber_jobs").select("business_id").in("business_id", ids).eq("client_phone", phone),
    ]);
    if (targets.some(t => t.error) || !targets.some(t => t.data?.length)) return refusal(headers, 403);
    return null;
  }
  if (options.requireTarget && business == null) return refusal(headers, 403);
  if (business != null) return typeof business === "string" && UUID_RE.test(business) && authorizedIds.has(business) ? null : refusal(headers, 403);
  return authorizedIds.size > 0 ? null : refusal(headers, 403);
}
