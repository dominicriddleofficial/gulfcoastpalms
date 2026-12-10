import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";
const respond = (status: number, received: boolean) => new Response(JSON.stringify({ received }), { status, headers: { ...PRIVATE_HEADERS, "Content-Type": "application/json" } });
serve(async (req) => {
  if (req.method !== "POST") return respond(405, false);
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const signature = req.headers.get("stripe-signature");
  if (!key || !secret) return respond(503, false);
  if (!signature) return respond(400, false);
  const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch { return respond(400, false); }
  const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
  try {
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
      const session = event.data.object as Stripe.Checkout.Session;
      // Unpaid async checkout is not money. A later signed success event performs reconciliation.
      if (session.payment_status !== "paid") return respond(200, true);
      const paymentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
      if (!paymentId) return respond(500, false);
      const result = await db.rpc("reconcile_stripe_payment", {
        _event_id: event.id, _event_type: event.type, _livemode: event.livemode,
        _session_id: session.id, _payment_id: paymentId, _amount_cents: session.amount_total,
        _currency: session.currency, _paid: true,
      });
      if (result.error) return respond(500, false);
    } else if (event.type === "payment_intent.succeeded") {
      const payment = event.data.object as Stripe.PaymentIntent;
      // Checkout reconciles on its session event; card-present reconciliation uses the registered intent.
      const local = await db.from("payment_intents").select("source").eq("provider_payment_intent_id", payment.id).maybeSingle();
      if (local.error) return respond(500, false);
      if (payment.metadata.source === "tap_to_pay" || local.data?.source === "tap_to_pay") {
        const result = await db.rpc("reconcile_stripe_payment", { _event_id: event.id, _event_type: event.type,
          _livemode: event.livemode, _session_id: null, _payment_id: payment.id,
          _amount_cents: payment.amount_received, _currency: payment.currency, _paid: payment.status === "succeeded" });
        if (result.error) return respond(500, false);
      }
    } else if (event.type === "payment_intent.payment_failed") {
      const payment = event.data.object as Stripe.PaymentIntent;
      const result = await db.from("payment_intents").update({ status: "failed" }).eq("provider_payment_intent_id", payment.id).neq("status", "completed");
      if (result.error) return respond(500, false);
    }
    // Refund handling remains informational, as before: no historical balance mutation.
    return respond(200, true);
  } catch { return respond(500, false); }
});
