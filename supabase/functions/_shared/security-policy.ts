/** Pure policies shared by runtime handlers and isolated regression tests. */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
export const STAFF_ROLES = ["owner", "office_manager", "manager", "operations", "team_leader", "limited_staff", "crew", "user", "admin"];
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
export function exactEmail(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}
export function paymentBalance(invoice: { balance_due?: number | string | null; total?: number | string | null; amount_paid?: number | string | null }): number {
  const value = invoice.balance_due ?? Math.max(0, Number(invoice.total ?? 0) - Number(invoice.amount_paid ?? 0));
  return Number.isFinite(Number(value)) ? Math.max(0, Math.round(Number(value) * 100)) : 0;
}
export function invoicePayable(invoice: { status: string; deleted_at?: string | null; customer_id?: string | null; sent_at?: string | null }): boolean {
  return !invoice.deleted_at && !!invoice.customer_id && ["sent", "viewed", "partial", "overdue"].includes(invoice.status);
}
export function productionReturnOrigin(shortcode: string): string {
  // Both brands' existing public pay routes are served by this production origin.
  if (!["GCP", "PPS"].includes(shortcode.toUpperCase())) throw new Error("Unsupported payment business");
  return "https://gulfcoastpalmservices.com";
}
export function stillOwedDeposit(invoice: { deposit_amount?: number | string | null; amount_paid?: number | string | null }, balance: number): number {
  return Math.min(balance, Math.max(0, Math.round(Number(invoice.deposit_amount ?? 0) * 100) - Math.round(Number(invoice.amount_paid ?? 0) * 100)));
}

/** Call only after Auth verifies this exact bearer and returns its user. */
export function verifiedSessionMeetsMfa(user: { id: string; factors?: { status: string }[] }, bearer: string): boolean {
  if (!user.factors?.some(f => f.status === "verified")) return true;
  try {
    const token = bearer.replace(/^Bearer\s+/i, "");
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const claims = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return claims.sub === user.id && claims.aal === "aal2";
  } catch { return false; }
}
