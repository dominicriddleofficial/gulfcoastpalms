import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { normalizeEmail, PRIVATE_HEADERS, UUID_RE } from "./security-policy.ts";
const hosts = new Set(["gulfcoastpalmservices.com","www.gulfcoastpalmservices.com","gulfcoastpalms.lovable.app"]);
export async function validateDocumentEmail(req: Request, headers: Record<string,string>, kind: "quote" | "invoice"): Promise<Response | null> {
  const deny = () => new Response(JSON.stringify({ error:"Document or recipient unavailable" }),{status:403,headers:{...headers,...PRIVATE_HEADERS,"Content-Type":"application/json"}});
  try {
    const body = await req.clone().json();
    const id = body[`${kind}Id`] ?? body[`${kind}_id`];
    if (typeof id !== "string" || !UUID_RE.test(id)) return deny();
    const db=createClient(Deno.env.get("SUPABASE_URL") ?? "",Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const record=await db.from(kind === "quote" ? "platform_quotes" : "platform_invoices").select("*,platform_customers(email),businesses(public_brand_name,legal_name,support_email,from_email,workspaces(owner_user_id))").eq("id",id).is("deleted_at",null).maybeSingle();
    if (record.error || !record.data) return deny();
    const row=record.data;
    if (!normalizeEmail(body.recipientEmail) || normalizeEmail(body.recipientEmail) !== normalizeEmail(row.platform_customers?.email)) return deny();
    if (body[`${kind}Number`] !== row[`${kind}_number`]) return deny();
    if (body.total != null && Number(body.total) !== Number(row.total)) return deny();
    if (body.businessName && ![row.businesses?.public_brand_name,row.businesses?.legal_name].includes(body.businessName)) return deny();
    for (const field of ["subject","message","recipientName"]) if (body[field] != null && (typeof body[field] !== "string" || body[field].length > (field === "message" ? 12000 : 200))) return deny();
    const link=body[kind === "quote" ? "quoteUrl" : "paymentUrl"];
    if (link) { const url=new URL(link); if (url.protocol !== "https:" || !hosts.has(url.hostname) || !url.pathname.endsWith(`/${id}`)) return deny(); }
    const allowed=new Set([normalizeEmail(row.businesses?.support_email),normalizeEmail(row.businesses?.from_email)]);
    const bearer=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"") ?? "";
    const current=await db.auth.getUser(bearer);
    if (!current.error && current.data.user) allowed.add(normalizeEmail(current.data.user.email));
    const ownerId=row.businesses?.workspaces?.owner_user_id;
    if (ownerId) {
      const owner=await db.from("platform_user_profiles").select("email").eq("user_id",ownerId).maybeSingle();
      if (owner.error) return deny();
      allowed.add(normalizeEmail(owner.data?.email));
    }
    for (const field of ["ownerEmail","ccEmail"]) if (body[field] && !allowed.has(normalizeEmail(body[field]))) return deny();
    return null;
  } catch { return deny(); }
}
