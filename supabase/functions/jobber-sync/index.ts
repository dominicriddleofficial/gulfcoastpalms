import { denyClimberRequest } from "../_shared/climber-deny.ts";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";

const headers = {
  ...PRIVATE_HEADERS,
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

// Keep the old URL safe for cached clients and previously scheduled calls.
// The CRM uses the saved imports directly, without a provider connection.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return Response.json({ error: "Invalid request" }, { status: 405, headers });
  const denied = await denyClimberRequest(req, headers, {
    roles: ["owner", "manager", "office_manager"],
    requireTarget: true,
  });
  if (denied) return denied;
  return Response.json({
    success: false,
    code: "JOBBER_RETIRED",
    error: "Jobber sync has ended. Previously imported records remain available.",
    needs_reconnect: false,
  }, { status: 410, headers });
});
