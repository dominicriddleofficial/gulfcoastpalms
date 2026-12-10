import { authorizeRequest } from "../_shared/authorize.ts";
import { PRIVATE_HEADERS, UUID_RE, invoicePayable, paymentBalance, stillOwedDeposit } from "../_shared/security-policy.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  ...PRIVATE_HEADERS,
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const log = (step: string, details?: any) => {
  console.log(`[TERMINAL-CONNECTION-TOKEN] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await authorizeRequest(req, corsHeaders, { permission: "can_manage_payments", requireTarget: true, allowInternal: false });
  if (denied) return denied;
  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY not configured");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Validate auth
    const authHeader = req.headers.get("authorization");
    if (!authHeader) throw new Error("Authorization required");

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !user) throw new Error("Invalid authorization");

    const { business_id, location_id } = await req.json();
    if (typeof business_id !== "string" || !UUID_RE.test(business_id)) throw new Error("Invalid business");

    // Verify business access
    const { data: hasAccess } = await supabaseAdmin.rpc("has_business_access", {
      _user_id: user.id,
      _business_id: business_id,
    });
    if (!hasAccess) throw new Error("Access denied to this business");

    log("Creating connection token", { business_id, user_id: user.id });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // A Terminal credential must be limited to a provider-verified business location.
    if (typeof location_id !== "string" || !/^tml_/.test(location_id)) throw new Error("Location required");
    const location = await stripe.terminal.locations.retrieve(location_id);
    if (location.metadata?.business_id !== business_id) throw new Error("Location unavailable");
    // Create a connection token for Stripe Terminal
    const connectionToken = await stripe.terminal.connectionTokens.create({
      ...(location_id ? { location: location_id } : {}),
    });

    // Log the session
    const recorded = await supabaseAdmin.from("terminal_sessions").insert({
      business_id,
      user_id: user.id,
      location_id: location_id || null,
      device_type: "tap_to_pay_iphone",
      connection_token_id: null,
      status: "active",
      last_active_at: new Date().toISOString(),
    });

    if (recorded.error) throw new Error("Session could not be recorded");
    log("Connection token created successfully");

    return new Response(JSON.stringify({ secret: connectionToken.secret }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    log("Payment operation failed");
    return new Response(JSON.stringify({ error: "Payment operation unavailable" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
