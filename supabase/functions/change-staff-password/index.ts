import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { verifiedSessionMeetsMfa, PRIVATE_HEADERS } from "../_shared/security-policy.ts";
const headers = { ...PRIVATE_HEADERS, "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Content-Type": "application/json" };
const response = (status: number, error?: string) => new Response(JSON.stringify(error ? {error} : {success:true}), {status,headers});
/** Only a provider-confirmed password update can clear the service-managed requirement. */
export async function handlePasswordChange(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST") return response(405,"Method not allowed");
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!token) return response(401,"Sign in again");
  if (!url || !key || !anon) return response(503,"Password service unavailable");
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 4096) return response(400,"Invalid request");
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object" || !("password" in body) || typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128) return response(400,"Use 8–128 characters");
    const admin = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const verified = await admin.auth.getUser(token);
    if (verified.error || !verified.data.user) return response(401,"Sign in again");
    if (!verifiedSessionMeetsMfa(verified.data.user, token)) return response(403,"Complete two-factor sign-in");
    const profile = await admin.from("platform_user_profiles").select("user_id").eq("user_id",verified.data.user.id).maybeSingle();
    if (profile.error || !profile.data) return response(403,"Staff access required");
    // Provider user endpoint validates this exact token without requiring a server-side refresh session.
    const changed = await fetch(`${url}/auth/v1/user`, {method:"PUT", headers:{Authorization:`Bearer ${token}`,apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({password:body.password})});
    if (!changed.ok) return response(400,"Password was not confirmed. Sign in again and retry.");
    const changedUser: unknown = await changed.json();
    if (!changedUser || typeof changedUser !== "object" || !("id" in changedUser) || changedUser.id !== verified.data.user.id) return response(400,"Password was not confirmed. Sign in again and retry.");
    const saved = await admin.from("platform_user_profiles").update({must_change_password:false}).eq("user_id",verified.data.user.id).select("user_id").single();
    if (saved.error || !saved.data) return response(503,"Password changed, but access could not be restored. Retry this step.");
    return response(200);
  } catch { return response(503,"Password service unavailable. Retry this step."); }
}
Deno.serve(handlePasswordChange);
