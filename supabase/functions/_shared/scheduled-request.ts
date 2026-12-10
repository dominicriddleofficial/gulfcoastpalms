import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { IntakeRefusal, publicJson } from "./public-intake.ts";
import { authorizeRequest, type AuthorizationOptions } from "./authorize.ts";

type ScheduledWorker = "process-email-drip" | "process-review-queue" | "process-recurring-contracts"
  | "process-sms-queue" | "refresh-kpi-snapshots" | "system-health-probe" | "eod-nudge"
  | "process-yearly-reminders" | "jobber-sync";

// Only explicitly registered workers may consume a proof. Existing human and server
// callers continue through the normal authorization and tenant checks.
export async function authorizeScheduledRequest(req: Request, worker: ScheduledWorker,
  headers: Record<string,string>, options: AuthorizationOptions): Promise<Response | null> {
  const proof = req.headers.get("x-gcp-scheduled-run");
  if (proof === null) return authorizeRequest(req, headers, options);
  const reject = (status: number) => new Response(JSON.stringify({ error: "Scheduled request could not be verified" }),
    { status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method !== "POST" || !/^[0-9a-f]{64}$/.test(proof)) return reject(403);
  try {
    const body = await publicJson(req.clone());
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } });
    const { data, error } = await db.rpc("gcp_consume_scheduled_request", { p_worker: worker, p_body: body, p_proof: proof });
    if (error) return reject(503);
    return data === true ? null : reject(403);
  } catch (error) { return reject(error instanceof IntakeRefusal ? error.status : 503); }
}
