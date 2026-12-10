import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { verifiedSessionMeetsMfa, UUID_RE } from "./security-policy.ts";
export async function authorizedCrewMessage(req: Request): Promise<{ to:string; message:string } | null> {
  try {
    const body=await req.clone().json();
    if(body.purpose!=="on_my_way" || !UUID_RE.test(body.jobber_job_id ?? "") || ![15,30,45,60].includes(body.eta_minutes)) return null;
    const db=createClient(Deno.env.get("SUPABASE_URL") ?? "",Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const identity=await db.auth.getUser(req.headers.get("authorization")?.replace(/^Bearer\s+/i,"") ?? "");
    if(identity.error || !identity.data.user) return null;
    if (!verifiedSessionMeetsMfa(identity.data.user, req.headers.get("authorization") ?? "")) return null;
    const uid=identity.data.user.id;
    const restriction=await db.rpc("is_restricted_climber",{_user_id:uid});
    if(restriction.error || restriction.data!==false) return null;
    const remote=await db.from("jobber_jobs").select("id,business_id,client_name,client_phone").eq("id",body.jobber_job_id).maybeSingle();
    if(remote.error) return null;
    const native=remote.data ? null : await db.from("platform_jobs").select("id,business_id,assigned_to,assigned_crew_member_id,platform_customers(display_name,phone)").eq("id",body.jobber_job_id).is("deleted_at",null).maybeSingle();
    if(native?.error) return null;
    const job=remote.data ?? native?.data;
    if(!job) return null;
    const role=await db.rpc("get_user_role",{_user_id:uid,_business_id:job.business_id});
    if(role.error || !["owner","manager","office_manager","crew","team_leader","operations"].includes(role.data)) return null;
    if(!["owner","manager","office_manager"].includes(role.data)) {
      if(remote.data) {
        const assigned=await db.from("jobber_job_assignments").select("id").eq("jobber_job_id",job.id).eq("business_id",job.business_id).eq("user_id",uid).limit(1);
        if(assigned.error || !assigned.data?.length) return null;
      } else if(!native?.data?.assigned_to?.includes(uid) && native?.data?.assigned_crew_member_id!==uid) return null;
    }
    const nested: unknown=native?.data?.platform_customers;
    const customer=Array.isArray(nested) ? nested[0] : nested;
    const nativePhone=customer && typeof customer==="object" && "phone" in customer ? customer.phone : null;
    const nativeName=customer && typeof customer==="object" && "display_name" in customer ? customer.display_name : null;
    const to=remote.data?.client_phone ?? nativePhone;
    if(typeof to!=="string" || to.replace(/\D/g,"").length<10) return null;
    const name=remote.data?.client_name ?? nativeName;
    const first=typeof name==="string" ? name.trim().split(/\s+/)[0] : "there";
    return { to, message:`Hi ${first || "there"}, Gulf Coast Palms here — on our way to your property now. See you in about ${body.eta_minutes} min.` };
  } catch { return null; }
}
