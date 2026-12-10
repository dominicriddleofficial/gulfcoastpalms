import { RELAY_BUSINESSES } from "./external-lead-contract.ts";
interface ConnectionQuery {
  eq(field: string, value: string): ConnectionQuery;
  is(field: string, value: null): ConnectionQuery;
  maybeSingle(): PromiseLike<{ data: unknown; error: unknown }>;
}
export interface ConnectionDatabase { from(table: string): { select(columns: string): ConnectionQuery }; }
export interface JobberConnection {
  id: string; business_id: string | null; access_token: string; refresh_token: string;
  expires_at: string; updated_at?: string; scope?: string | null;
}
function connectionRow(value: unknown): JobberConnection | null {
  if (!value) return null;
  if (typeof value !== "object") throw new Error("Jobber unavailable. Ask the owner to reconnect.");
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.access_token !== "string" || typeof row.refresh_token !== "string" || typeof row.expires_at !== "string") throw new Error("Jobber unavailable. Ask the owner to reconnect.");
  return { id: row.id, access_token: row.access_token, refresh_token: row.refresh_token, expires_at: row.expires_at,
    business_id: typeof row.business_id === "string" ? row.business_id : null,
    updated_at: typeof row.updated_at === "string" ? row.updated_at : undefined, scope: typeof row.scope === "string" ? row.scope : null };
}
/** Existing resolveTargetBusinessId explicitly attributes the incumbent connection to GCP. */
export async function jobberConnection(db: ConnectionDatabase, businessId: string): Promise<JobberConnection | null> {
  const scoped = await db.from("jobber_tokens").select("*").eq("business_id", businessId).maybeSingle();
  if (scoped.error) throw new Error("Jobber unavailable. Ask the owner to reconnect.");
  if (scoped.data) {
    const row = connectionRow(scoped.data);
    if (row?.business_id !== businessId) throw new Error("Jobber unavailable. Ask the owner to reconnect.");
    return row;
  }
  // Never read an unassigned credential for another tenant, even for status/refresh/test actions.
  if (businessId !== RELAY_BUSINESSES.GCP) return null;
  const mapping = await db.from("businesses").select("id").eq("id", RELAY_BUSINESSES.GCP).eq("shortcode", "GCP").maybeSingle();
  if (mapping.error || !mapping.data || typeof mapping.data !== "object" || !("id" in mapping.data) || mapping.data.id !== businessId) throw new Error("Jobber mapping unavailable. Ask the owner to reconnect.");
  // No LIMIT: duplicate incumbent rows fail closed instead of picking an arbitrary credential.
  const legacy = await db.from("jobber_tokens").select("*").is("business_id", null).maybeSingle();
  if (legacy.error) throw new Error("Jobber mapping unavailable. Ask the owner to reconnect.");
  return connectionRow(legacy.data);
}
