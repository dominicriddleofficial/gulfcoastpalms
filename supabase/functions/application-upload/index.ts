import { createClient } from "npm:@supabase/supabase-js@2.104.0";
import { attachmentTypes, signAttachment, validAttachmentHeader, limitedRequestBytes } from "../_shared/attachment-proof.ts";
import { PRIVATE_HEADERS } from "../_shared/security-policy.ts";
import { admitPublicRequest, PUBLIC_ORIGINS } from "../_shared/public-intake.ts";
Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { ...PRIVATE_HEADERS, "Access-Control-Allow-Origin": PUBLIC_ORIGINS.includes(origin) ? origin : PUBLIC_ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "Invalid request" }, 405);
  if (origin && !PUBLIC_ORIGINS.includes(origin)) return reply({ error: "Invalid request" }, 403);
  if (Number(req.headers.get("content-length")) > 6 * 1024 * 1024) return reply({ error: "File too large" }, 413);
  try {
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    if (!key || !url) return reply({ error: "Upload unavailable" }, 503);
    const db = createClient(url, key);
    if (!await admitPublicRequest(db, req, "application-upload", key)) return reply({ error: "Upload unavailable. Try later." }, 429);
    let bytes: Uint8Array<ArrayBuffer>;
    try { bytes = await limitedRequestBytes(req, 6 * 1024 * 1024); } catch { return reply({ error: "File too large" }, 413); }
    const data = await new Response(bytes, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData();
    const file = data.get("file"), kind = data.get("kind");
    if (!(file instanceof File) || file.size <= 0 || !["resumes", "voice-notes"].includes(String(kind))) return reply({ error: "Invalid attachment" }, 400);
    if (file.size > 5 * 1024 * 1024) return reply({ error: "File too large" }, 413);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const resume = ["pdf", "doc", "docx", "jpg", "jpeg", "png"];
    if (!attachmentTypes[ext]?.includes(file.type) || (kind === "resumes" ? !resume.includes(ext) : resume.includes(ext))) return reply({ error: "Unsupported attachment" }, 400);
    if (!validAttachmentHeader(ext, new Uint8Array(await file.arrayBuffer()))) return reply({ error: "Unsupported attachment" }, 400);
    const path = `${kind}/${crypto.randomUUID()}.${ext}`;
    const uploaded = await db.storage.from("applications").upload(path, file, { contentType: file.type, upsert: false });
    if (uploaded.error) return reply({ error: "Upload unavailable" }, 503);
    const expires = Date.now() + 15 * 60_000;
    return reply({ attachment: JSON.stringify({ path, expires, proof: await signAttachment(path, expires, key) }) });
  } catch { return reply({ error: "Upload unavailable" }, 503); }
});
