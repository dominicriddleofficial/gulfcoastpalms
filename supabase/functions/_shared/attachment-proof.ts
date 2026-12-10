export const attachmentTypes: Record<string, string[]> = {
  pdf: ["application/pdf"], doc: ["application/msword"], docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  jpg: ["image/jpeg"], jpeg: ["image/jpeg"], png: ["image/png"],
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
    if (typeof path !== "string" || !/^(resumes|voice-notes)\/[0-9a-f-]{36}\.(pdf|doc|docx|jpg|jpeg|png|mp3|m4a|wav|webm|ogg)$/.test(path) || !Number.isFinite(expires) || expires <= Date.now() || expires > Date.now() + 16 * 60_000 || typeof proof !== "string") return null;
    const expected = await signAttachment(path, expires, key);
    if (proof.length !== expected.length) return null;
    let different = 0; for (let i = 0; i < proof.length; i++) different |= proof.charCodeAt(i) ^ expected.charCodeAt(i);
    return different === 0 ? path : null;
  } catch { return null; }
}
export function validAttachmentHeader(ext: string, bytes: Uint8Array): boolean {
  const ascii=(start:number,end:number)=>String.fromCharCode(...bytes.slice(start,end));
  if(ext==="jpg" || ext==="jpeg") return bytes.length>=4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if(ext==="png") return [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n) && ascii(12,16)==="IHDR" && bytes.length>=24;
  if(ext==="pdf") return ascii(0,5)==="%PDF-";
  if(ext==="doc") return [208,207,17,224,161,177,26,225].every((n,i)=>bytes[i]===n);
  if(ext==="docx") return bytes[0]===80 && bytes[1]===75 && new TextDecoder("latin1").decode(bytes).includes("word/document.xml");
  if(ext==="wav") return ascii(0,4)==="RIFF" && ascii(8,12)==="WAVE";
  if(ext==="mp3") return ascii(0,3)==="ID3" || (bytes[0]===255 && (bytes[1]&224)===224);
  if(ext==="m4a") return ascii(4,8)==="ftyp";
  if(ext==="webm") return [26,69,223,163].every((n,i)=>bytes[i]===n);
  if(ext==="ogg") return ascii(0,4)==="OggS";
  return false;
}
export async function limitedRequestBytes(req: Request, maximum: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maximum) {
        // A cloned request's cancellation can wait for the unread original.
        void reader.cancel().catch(() => {});
        throw new Error("Body too large");
      }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
  return all;
}
