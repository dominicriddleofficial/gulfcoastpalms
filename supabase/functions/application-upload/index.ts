import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { attachmentTypes, signAttachment, validAttachmentHeader, limitedRequestBytes } from "../_shared/attachment-proof.ts";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";
const headers = { ...PRIVATE_HEADERS, "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type", "Content-Type": "application/json" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "Invalid request" }, 405);
  const length = Number(req.headers.get("content-length"));
  if (length > 6 * 1024 * 1024) return reply({ error: "File too large" }, 413);
  try {
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", key);
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip)))).map(b => b.toString(16).padStart(2, "0")).join("");
    const limit = await db.rpc("security_take_rate_limit", { _key: `application-upload:${hash}`, _limit: 10, _seconds: 3600 });
    if (limit.error || !limit.data) return reply({ error: "Upload unavailable. Try later." }, 429);
    const bytes=await limitedRequestBytes(req,6*1024*1024);
    const data = await new Response(bytes, {headers:{"Content-Type":req.headers.get("content-type") ?? ""}}).formData();
    const file = data.get("file");
    const kind = data.get("kind");
    if (!(file instanceof File) || file.size <= 0 || file.size > 5 * 1024 * 1024 || !["resumes", "voice-notes"].includes(String(kind))) return reply({ error: "Invalid attachment" }, 400);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!attachmentTypes[ext]?.includes(file.type) || (kind === "resumes" && !["pdf", "doc", "docx"].includes(ext)) || (kind === "voice-notes" && ["pdf", "doc", "docx"].includes(ext))) return reply({ error: "Unsupported attachment" }, 400);
    if (!validAttachmentHeader(ext,new Uint8Array(await file.arrayBuffer()))) return reply({error:"Unsupported attachment"},400);
    const path = `${kind}/${crypto.randomUUID()}.${ext}`;
    const uploaded = await db.storage.from("applications").upload(path, file, { contentType: file.type, upsert: false });
    if (uploaded.error) return reply({ error: "Upload unavailable" }, 503);
    const expires = Date.now() + 15 * 60_000;
    return reply({ attachment: JSON.stringify({ path, expires, proof: await signAttachment(path, expires, key) }) });
  } catch { return reply({ error: "Upload unavailable" }, 503); }
});
