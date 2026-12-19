import { authorizeRequest } from "../_shared/authorize.ts";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";

const headers = {
  ...PRIVATE_HEADERS,
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

// Older dashboards check this before requesting a sync. Never read a stored
// credential or exchange a callback code, including on a stale browser tab.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const statusOnly = new URL(req.url).searchParams.get("action") === "status";
  const denied = await authorizeRequest(req, headers, {
    ownerOnly: !statusOnly,
    allowInternal: false,
    requireTarget: true,
  });
  if (denied) return denied;
  return Response.json({
    connected: false,
    needs_reconnect: false,
    retired: true,
    ...(statusOnly ? {} : { error: "Jobber integration has ended." }),
  }, { status: statusOnly ? 200 : 410, headers });
});
