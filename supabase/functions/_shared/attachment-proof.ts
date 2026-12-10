export const attachmentTypes: Record<string, string[]> = {
  pdf: ["application/pdf"], doc: ["application/msword"], docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  mp3: ["audio/mpeg"], m4a: ["audio/mp4", "audio/x-m4a"], wav: ["audio/wav", "audio/x-wav"], webm: ["audio/webm"], ogg: ["audio/ogg"],
};
export async function signAttachment(path: string, expires: number, key: string): Promise<string> {
  const encoder = new TextEncoder();
  const imported = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", imported, encoder.encode(`application:${path}:${expires}`)))).map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function verifyAttachment(value: string, key: string): Promise<string | null> {
  try {
    const { path, expires, proof } = JSON.parse(value);
    if (typeof path !== "string" || !/^(resumes|voice-notes)\/[0-9a-f-]{36}\.(pdf|doc|docx|mp3|m4a|wav|webm|ogg)$/.test(path) || !Number.isFinite(expires) || expires <= Date.now() || expires > Date.now() + 16 * 60_000 || typeof proof !== "string") return null;
    const expected = await signAttachment(path, expires, key);
    if (proof.length !== expected.length) return null;
    let different = 0; for (let i = 0; i < proof.length; i++) different |= proof.charCodeAt(i) ^ expected.charCodeAt(i);
    return different === 0 ? path : null;
  } catch { return null; }
}
