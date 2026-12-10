import { PRIVATE_HEADERS, invoicePayable, paymentBalance, stillOwedDeposit, productionReturnOrigin } from "../_shared/security-policy.ts";
import { eligibleDepositQuote, validatedDepositCharge, type DepositTarget, type DepositQuote } from "./deposit-policy.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const ALLOWED_ORIGINS = [
  "https://gulfcoastpalmservices.com",
  "https://www.gulfcoastpalmservices.com",
  "https://gulfcoastpalms.lovable.app",
  "https://id-preview--2e9a44f0-ac4c-4ebd-ad4f-dd591d732484.lovable.app",
  "http://localhost:5173",
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    ...PRIVATE_HEADERS,
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const log = (step: string, details?: any) => {
  console.log(`[CREATE-CHECKOUT] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);
};

async function checkRateLimit(supabase: any, identifier: string, endpoint: string, maxRequests: number, windowMinutes: number): Promise<boolean> {
  const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000).toISOString();
  await supabase.from("rate_limit_counters").delete().lt("window_start", cutoff).eq("endpoint", endpoint);

  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("rate_limit_counters")
    .select("request_count, id")
    .eq("identifier", identifier)
    .eq("endpoint", endpoint)
    .gte("window_start", windowStart)
    .maybeSingle();

  if (data && data.request_count >= maxRequests) return false;

  if (data) {
    await supabase.from("rate_limit_counters").update({ request_count: data.request_count + 1 }).eq("id", data.id);
  } else {
    await supabase.from("rate_limit_counters").insert({ identifier, endpoint, request_count: 1, window_start: new Date().toISOString() });
  }
  return true;
}

/**
 * Auto-create a deposit invoice from an approved/sent quote.
 * Returns the invoice ID, ready to be checked out.
 */
class CheckoutRefusal extends Error {}

function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
}

/** Saved deposit amount in dollars (accepted snapshot first), or null when no deposit applies. */
export function quoteDepositAmount(quote: { deposit_required_flag?: boolean | null; deposit_amount_calculated?: number | null; total?: number | null; accepted_snapshot?: { deposit_amount?: number; total?: number } | null }): number | null {
  if (quote.deposit_required_flag !== true) return null;
  const raw = Number(quote.accepted_snapshot?.deposit_amount ?? quote.deposit_amount_calculated);
  if (!Number.isFinite(raw) || raw <= 0) return null;
  const cents = Math.round(raw * 100);
  const total = Number(quote.accepted_snapshot?.total ?? quote.total);
  if (!Number.isFinite(total) || cents > Math.round(total * 100)) return null;
  return cents / 100;
}

/**
 * PPS option quotes: the deposit is paid against the ONE full invoice built from the accepted snapshot,
 * charging only the still-owed snapshot deposit (cents). Returns null for quotes without a snapshot.
 */
async function snapshotDepositTarget(supabaseAdmin: ReturnType<typeof adminClient>, quoteId: string): Promise<DepositTarget | null> {
  const { data: q, error: quoteError } = await supabaseAdmin.from("platform_quotes").select("id,business_id,customer_id,status,deleted_at,deposit_required_flag,accepted_snapshot,businesses(shortcode)").eq("id", quoteId).maybeSingle<DepositQuote>();
  if (quoteError || !q) throw new CheckoutRefusal("This quote is not available for payment.");
  if (!q?.accepted_snapshot) return null;
  if (!eligibleDepositQuote(q)) throw new CheckoutRefusal("This quote is not available for payment.");
  const { data, error } = await supabaseAdmin.rpc("quote_deposit_checkout_target", { _quote_id: quoteId });
  if (error) {
    if (/deposit_already_paid/.test(error.message)) throw new CheckoutRefusal("The deposit for this quote has already been paid.");
    if (/quote_not_payable/.test(error.message)) throw new CheckoutRefusal("This quote is not available for payment.");
    throw new Error(`Could not prepare deposit: ${error.message}`);
  }
  const chargeCents = Number(data?.charge_cents);
  if (!data?.invoice_id || !Number.isInteger(chargeCents) || chargeCents <= 0) throw new CheckoutRefusal("This quote is not available for payment.");
  const { data: current, error: currentError } = await supabaseAdmin.from("platform_quotes").select("id,business_id,customer_id,status,deleted_at,deposit_required_flag,accepted_snapshot,businesses(shortcode)").eq("id", quoteId).maybeSingle<DepositQuote>();
  if (currentError || !current || !eligibleDepositQuote(current) || current.business_id !== q.business_id
    || current.customer_id !== q.customer_id || JSON.stringify(current.accepted_snapshot) !== JSON.stringify(q.accepted_snapshot)) {
    throw new CheckoutRefusal("This quote is not available for payment.");
  }
  return { invoiceId: String(data.invoice_id), chargeCents, quote: current };
}

async function createInvoiceFromQuote(supabaseAdmin: any, quoteId: string): Promise<string> {
  // Pull quote with line items + customer + business
  const { data: quote, error: qErr } = await supabaseAdmin
    .from("platform_quotes")
    .select("*, platform_customers(id, display_name, email, phone), businesses(id, shortcode)")
    .eq("id", quoteId)
    .single();

  if (qErr || !quote || quote.deleted_at) throw new Error(`Quote not found: ${qErr?.message}`);

  // Only an approved quote with a customer that itself requires a saved deposit can start checkout.
  if (quote.businesses?.shortcode?.toUpperCase() !== "PPS") throw new CheckoutRefusal("This quote is approval-only.");
  if (!quote.customer_id) throw new CheckoutRefusal("This quote is not available for payment.");
  if (!["approved", "accepted", "won", "converted"].includes(String(quote.status))) {
    throw new CheckoutRefusal("Please approve the quote before paying a deposit.");
  }
  const depositPlan = quoteDepositAmount(quote);
  if (!depositPlan) throw new CheckoutRefusal("This quote does not require a deposit.");
  const depositAmount = depositPlan;


  // If a deposit invoice already exists for this quote, reuse it
  const { data: existing } = await supabaseAdmin
    .from("platform_invoices")
    .select("id, status, deposit_amount")
    .eq("quote_id", quoteId)
    .eq("deposit_required", true)
    .not("status", "in", "(paid,void)")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.id && Math.round(Number(existing.deposit_amount) * 100) === Math.round(depositAmount * 100)) {
    log("Reusing existing deposit invoice", { invoice_id: existing.id });
    return existing.id;
  }

  // Generate invoice number
  const { data: numData, error: numErr } = await supabaseAdmin.rpc("generate_next_number", {
    _business_id: quote.business_id,
    _record_type: "invoice",
  });
  if (numErr || !numData) throw new Error(`Failed to generate invoice number: ${numErr?.message}`);

  const invoiceNumber = numData as string;

  // Create the deposit invoice
  const { data: newInvoice, error: insErr } = await supabaseAdmin
    .from("platform_invoices")
    .insert({
      business_id: quote.business_id,
      customer_id: quote.customer_id,
      quote_id: quote.id,
      invoice_number: invoiceNumber,
      status: "sent",
      issue_date: new Date().toISOString().split("T")[0],
      subtotal: depositAmount,
      tax_total: 0,
      tax_rate: 0,
      total: depositAmount,
      balance_due: depositAmount,
      amount_paid: 0,
      deposit_required: true,
      deposit_amount: depositAmount,
      deposit_paid: false,
      public_notes: `Deposit for quote ${quote.quote_number}`,
      sent_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (insErr || !newInvoice) throw new Error(`Failed to create deposit invoice: ${insErr?.message}`);

  // Add a single line item
  await supabaseAdmin.from("platform_invoice_line_items").insert({
    business_id: quote.business_id,
    invoice_id: newInvoice.id,
    description: `Deposit — Quote ${quote.quote_number}`,
    quantity: 1,
    unit_price: depositAmount,
    line_total: depositAmount,
    sort_order: 0,
    taxable_flag: false,
  });

  log("Created deposit invoice from quote", { invoice_id: newInvoice.id, amount: depositAmount });
  return newInvoice.id;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") return new Response(JSON.stringify({ error: true, message: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY not configured");

    const supabaseAdmin = adminClient();

    const body = await req.json();
    let { invoice_id, quote_id, origin_url, tip_amount } = body;

    // Optional customer tip. Never trusted beyond "is a sane positive number";
    // it is charged on top of the invoice balance as a separate line item.
    const rawTip = Number(tip_amount);
    const tipAmount = Number.isFinite(rawTip) && rawTip > 0
      ? Math.min(Math.round(rawTip * 100) / 100, 10000)
      : 0;

    // Set only for PPS option-quote deposits: the exact still-owed deposit on the full invoice.
    let depositChargeCents: number | null = null;
    let validatedTarget: DepositTarget | null = null;

    // ── Quote-based checkout: create deposit invoice on the fly ──
    if (!invoice_id && quote_id) {
      if (typeof quote_id !== "string" || !UUID_RE.test(quote_id)) {
        return new Response(JSON.stringify({ error: true, message: "Invalid quote_id format", code: "VALIDATION_ERROR" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Rate-limit by quote
      const allowed = await checkRateLimit(supabaseAdmin, quote_id, "create-checkout-quote", 5, 60);
      if (!allowed) {
        return new Response(JSON.stringify({ error: true, message: "Too many payment attempts. Please wait before trying again.", code: "RATE_LIMITED" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const target = await snapshotDepositTarget(supabaseAdmin, quote_id);
      if (target) {
        validatedTarget = target;
        invoice_id = target.invoiceId;
        depositChargeCents = target.chargeCents;
      } else {
        invoice_id = await createInvoiceFromQuote(supabaseAdmin, quote_id);
      }
    }

    // Server-side validation
    if (!invoice_id || typeof invoice_id !== "string" || !UUID_RE.test(invoice_id)) {
      return new Response(JSON.stringify({ error: true, message: "Invalid invoice_id format", code: "VALIDATION_ERROR" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit by invoice_id — max 5 checkout sessions per invoice per hour
    const allowed = await checkRateLimit(supabaseAdmin, invoice_id, "create-checkout", 5, 60);
    if (!allowed) {
      return new Response(JSON.stringify({ error: true, message: "Too many payment attempts. Please wait before trying again.", code: "RATE_LIMITED" }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    log("Request received");

    // Fetch invoice with customer and business info — ALWAYS use server-side amount
    const { data: invoice, error: invErr } = await supabaseAdmin
      .from("platform_invoices")
      .select("*, platform_customers(display_name, email, phone), businesses(shortcode, public_brand_name)")
      .eq("id", invoice_id)
      .single();

    if (invErr || !invoice) throw new Error(`Invoice not found: ${invErr?.message}`);
    if (body.shortcode != null && String(body.shortcode).toLowerCase() !== String(invoice.businesses?.shortcode).toLowerCase()) throw new CheckoutRefusal("This invoice is not available for payment.");
    if (validatedTarget) {
      if (invoice.businesses?.shortcode?.toUpperCase() !== "PPS") throw new CheckoutRefusal("This invoice is not available for payment.");
      depositChargeCents = validatedDepositCharge(invoice, validatedTarget);
      if (depositChargeCents === null) throw new CheckoutRefusal("This quote is not available for payment.");
    } else if (!invoicePayable(invoice)) throw new CheckoutRefusal("This invoice is not available for payment.");

    // Always use server-fetched amount, never client-supplied
    const balanceCents = paymentBalance(invoice);
    const owesDeposit = invoice.deposit_required && !invoice.deposit_paid;
    const chargeCents = depositChargeCents ?? (owesDeposit ? stillOwedDeposit(invoice, balanceCents) : balanceCents);
    const balanceDue = chargeCents / 100;
    if (chargeCents <= 0 || chargeCents > balanceCents) throw new CheckoutRefusal("No balance due on this invoice.");
    const paymentType = depositChargeCents !== null || owesDeposit ? "deposit" : "balance";

    const businessName = invoice.businesses?.public_brand_name || "Payment";
    const shortcode = invoice.businesses?.shortcode || "PAY";
    const customerEmail = invoice.platform_customers?.email || undefined;
    const customerName = invoice.platform_customers?.display_name || "Customer";

    if (shortcode && !/^[A-Z0-9]{2,10}$/i.test(shortcode)) {
      throw new Error("Invalid business shortcode");
    }

    log("Creating checkout session", {
      business: businessName,
      invoiceNumber: invoice.invoice_number,
      amount: balanceDue,
    });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const baseUrl = productionReturnOrigin(shortcode);

    // Tips must ride on the SAME Checkout Session as a second line item so the
    // customer sees one charge and we pay one Stripe fee.
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: `${businessName} - Invoice ${invoice.invoice_number}`,
            description: `Payment for ${customerName}`,
          },
          unit_amount: chargeCents,
        },
        quantity: 1,
      },
    ];
    let effectiveTip = 0;
    if (tipAmount > 0) {
      const { data: tipSettings } = await supabaseAdmin
        .from("business_settings")
        .select("tips_enabled")
        .eq("business_id", invoice.business_id)
        .maybeSingle();
      if (tipSettings?.tips_enabled) {
        effectiveTip = tipAmount;
        lineItems.push({
          price_data: {
            currency: "usd",
            product_data: { name: "Tip for the crew", description: "Optional gratuity" },
            unit_amount: Math.round(tipAmount * 100),
          },
          quantity: 1,
        });
      }
    }

    // Reuse a still-open deposit session for the same amount instead of opening a second one.
    if (paymentType === "deposit" && effectiveTip === 0) {
      const since = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString();
      const { data: pending } = await supabaseAdmin.from("payment_intents")
        .select("provider_session_id, amount, metadata_json")
        .eq("invoice_id", invoice.id).eq("status", "pending").gte("created_at", since)
        .order("created_at", { ascending: false }).limit(5);
      for (const p of pending ?? []) {
        if (p.metadata_json?.payment_type !== "deposit" || Math.round(Number(p.amount) * 100) !== chargeCents) continue;
        if (Number(p.metadata_json?.tip_amount || 0) !== 0 || !p.provider_session_id) continue;
        try {
          const existing = await stripe.checkout.sessions.retrieve(p.provider_session_id);
          if (existing.status === "open" && existing.url) {
            log("Reusing open deposit session", { sessionId: existing.id });
            return new Response(JSON.stringify({ url: existing.url, session_id: existing.id, invoice_id: invoice.id }), {
              headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200,
            });
          }
        } catch (_e) { /* fall through to a new session */ }
      }
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: customerEmail,
      line_items: lineItems,
      metadata: {
        business_id: invoice.business_id,
        invoice_id: invoice.id,
        customer_id: invoice.customer_id || "",
        invoice_number: invoice.invoice_number,
        shortcode: shortcode,
        payment_type: paymentType,
        quote_id: invoice.quote_id || quote_id || "",
        invoice_amount: String(balanceDue),
        tip_amount: String(effectiveTip),
        platform_environment: "production",
      },
      success_url: `${baseUrl}/pay/${shortcode.toLowerCase()}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/pay/${shortcode.toLowerCase()}/${invoice.id}?cancelled=true`,
    });

    log("Checkout session created", { sessionId: session.id, tip: effectiveTip, items: lineItems.length });

    const registered = await supabaseAdmin.from("payment_intents").insert({
      business_id: invoice.business_id,
      invoice_id: invoice.id,
      customer_id: invoice.customer_id,
      amount: balanceDue,
      currency: "usd",
      source: "checkout",
      status: "pending",
      provider_session_id: session.id,
      payment_method_type: "card",
      metadata_json: session.metadata,
    });

    if (registered.error) {
      await stripe.checkout.sessions.expire(session.id).catch(() => {});
      throw new Error("Payment registration failed");
    }
    return new Response(JSON.stringify({ url: session.url, session_id: session.id, invoice_id: invoice.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    if (error instanceof CheckoutRefusal) {
      return new Response(JSON.stringify({ error: true, message: error.message, code: "NOT_PAYABLE" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    log("ERROR", { message: (error as Error).message });
    return new Response(JSON.stringify({ error: true, message: "Payment processing failed. Please try again.", code: "SERVER_ERROR" }), {
      headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
      status: 400,
    });
  }
});
