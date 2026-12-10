const SESSION_KEY = "gcp-portal-session";
export type PortalCredential = { kind: "link" | "session"; token: string };
export function readPortalCredential(): PortalCredential | null {
  const w = window as Window & { __gcpPortalLinkToken?: string };
  const url = new URL(window.location.href);
  const link = w.__gcpPortalLinkToken ?? url.searchParams.get("token");
  delete w.__gcpPortalLinkToken;
  if (url.searchParams.has("token")) { url.searchParams.delete("token"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); }
  if (link) return /^[0-9a-f]{64}$/.test(link) ? { kind: "link", token: link } : null;
  try {
    const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null");
    if (stored && typeof stored.token === "string" && /^[0-9a-f]{64}$/.test(stored.token) && Date.parse(stored.expiresAt) > Date.now()) return { kind: "session", token: stored.token };
    sessionStorage.removeItem(SESSION_KEY);
  } catch { /* Storage refusal never exposes a credential in a URL. */ }
  return null;
}
export function savePortalSession(token: string, expiresAt: string): void {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token, expiresAt })); } catch { /* Current in-memory view still works. */ }
}
