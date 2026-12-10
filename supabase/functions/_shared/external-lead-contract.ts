/** Fixed incumbent relay scope. No caller-supplied business id or pattern matching. */
export const RELAY_BUSINESSES: Readonly<Record<string, string>> = {
  GCP: "b0000000-0000-0000-0000-000000000001",
  PPS: "b0000000-0000-0000-0000-000000000002",
};
export function relayShortcode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return ["GCP", "PPS"].includes(code) ? code : null;
}
/** SHA-256 makes comparison length fixed; no credentials or digests are logged. */
export async function constantTimeKey(left: string, right: string): Promise<boolean> {
  const bytes = new TextEncoder();
  const [a,b] = await Promise.all([crypto.subtle.digest("SHA-256",bytes.encode(left)), crypto.subtle.digest("SHA-256",bytes.encode(right))]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let difference = 0;
  for (let i=0;i<x.length;i++) difference |= x[i] ^ y[i];
  return difference === 0;
}
export async function relayCredential(header: string | null, body: unknown, expected: string, code: string | null): Promise<boolean> {
  if (!expected || !code) return false;
  const legacy = typeof body === "string" ? body : null;
  if (header !== null) {
    if (!header || !await constantTimeKey(header, expected)) return false;
    return legacy === null ? body === undefined : await constantTimeKey(header, legacy);
  }
  // Confirmed PPS partner legacy contract only. Remove after its header rollout is verified.
  return code === "PPS" && legacy !== null && await constantTimeKey(legacy, expected);
}
