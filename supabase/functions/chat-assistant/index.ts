import { limitedRequestBytes } from "../_shared/attachment-proof.ts";
import { validatePublicChat } from "../_shared/chat-input.ts";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const ALLOWED_ORIGINS = [
  "https://gulfcoastpalmservices.com",
  "https://www.gulfcoastpalmservices.com",
  "https://gulfcoastpalms.lovable.app",
  "https://id-preview--2e9a44f0-ac4c-4ebd-ad4f-dd591d732484.lovable.app",
  "http://localhost:5173",
  "http://localhost:8080",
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

const SYSTEM_PROMPT = `You're Gulf Coast Palms' AI assistant. Be warm, professional and conversational like a knowledgeable neighbor. Reply in 2-3 sentences unless asked for detail.
Licensed, insured, 5-star rated, over 500 jobs completed in 2025. Serving Florida's Emerald Coast (Pensacola, Gulf Breeze, Navarre, Fort Walton Beach, Destin, 30A, Perdido Key). Referrer and referred customer each get $100 off.

Always say "prices vary". Give approximate ranges, never invent specific prices.
- Palm trimming (dead fronds and seed pods) $15-$25 per standard palm, more if tall or overgrown.
- Palm diamond cutting (resort-quality cross-hatch pattern) and trunk skinning (smooth finish, pest prevention) priced per foot of trunk height.
- Palm installation (species selection, planting, 1-year warranty) and tree trimming/removal (oak, pine, crape myrtle, etc.) priced by size and species.
- Safe palm removal, debris cleanup, stump grinding, hurricane palm preparation, HOA and commercial maintenance programs, landscaping (hedge trimming, mulch, pine straw, sod, bed cleanups).

Encourage calls or texts to (850) 910-1290 for quotes. Texting photos gets instant quotes. Say "text us a photo for an exact quote". Acknowledge shared contact info (name, phone, email) and tell them the team will reach out. For other topics, politely suggest calling the team.`;

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const raw = new TextDecoder().decode(await limitedRequestBytes(req,32*1024));
    if (new TextEncoder().encode(raw).byteLength > 32 * 1024) return new Response(JSON.stringify({ error: "Invalid request" }), { status: 413, headers: corsHeaders });
    const messages = validatePublicChat(JSON.parse(raw)?.messages);
    if (!messages) return new Response(JSON.stringify({ error: "Invalid conversation" }), { status: 400, headers: corsHeaders });
    // Client visitor_id is not an admission credential. Both limits commit atomically per key.
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip)))).map(b=>b.toString(16).padStart(2,"0")).join("");
    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const limits = await Promise.all([
      db.rpc("security_take_rate_limit", { _key: `chat-client:${hash}`, _limit: 20, _seconds: 3600 }),
      db.rpc("security_take_rate_limit", { _key: "chat-global", _limit: 200, _seconds: 86400 }),
    ]);
    if (limits.some(r => r.error || r.data !== true)) return new Response(JSON.stringify({ error: "Chat is temporarily unavailable. Please call or text us." }), { status: 429, headers: corsHeaders });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: req.signal,
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Too many requests. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      console.error("AI service unavailable", response.status);
      return new Response(JSON.stringify({ error: "AI service temporarily unavailable." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch {
    console.error("chat-assistant request failed");
    return new Response(JSON.stringify({ error: true, message: "An error occurred. Please try again.", code: "SERVER_ERROR" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
