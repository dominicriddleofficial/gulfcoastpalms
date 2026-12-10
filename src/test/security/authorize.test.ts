// @vitest-environment node
import { describe, expect, it } from "vitest";
import { transformSync } from "esbuild";
import { readFileSync } from "node:fs";
import { verifiedSessionMeetsMfa, PRIVATE_HEADERS, STAFF_ROLES, UUID_RE } from "../../../supabase/functions/_shared/security-policy";
const code = transformSync(readFileSync("supabase/functions/_shared/authorize.ts", "utf8").replace(/^import .*;$/gm, "").replace(/export /g, ""), { loader: "ts", format: "cjs", target: "es2022" }).code;
const biz = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
type Fixture = { user?: boolean; restricted?: boolean; restrictionError?: boolean; passwordRequired?: boolean; profileError?: boolean; role?: string; active?: boolean; owner?: boolean; permission?: boolean; targetBusiness?: string };
async function check(f: Fixture, body: Record<string, unknown> = { business_id: biz }, options: Record<string, unknown> = {}, token = "synthetic-user") {
  const db = {
    auth: { getUser: async () => ({ data: { user: f.user === false ? null : { id: "synthetic-user-id" } }, error: f.user === false ? new Error("expired") : null }) },
    rpc: async () => ({ data: f.restricted ?? false, error: f.restrictionError ? new Error("outage") : null }),
    from: (table: string) => {
      const result = { data: table === "platform_user_profiles" ? {must_change_password: f.passwordRequired ?? false} : table === "user_business_access" ? (f.active === false ? [] : [{ business_id: biz, role_name: f.role ?? "office_manager", can_manage_payments: f.permission ?? true }]) : table === "businesses" ? (f.owner ? [{ id: biz }] : []) : { business_id: f.targetBusiness ?? biz }, error: table === "platform_user_profiles" && f.profileError ? new Error("outage") : null };
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => result, then: (resolve: (v: typeof result) => unknown) => Promise.resolve(result).then(resolve) };
      return chain;
    },
  };
  const run = new Function("createClient", "Deno", "PRIVATE_HEADERS", "STAFF_ROLES", "UUID_RE", "verifiedSessionMeetsMfa", code + "\nreturn authorizeRequest;")(() => db, { env: { get: (name: string) => name === "SUPABASE_SERVICE_ROLE_KEY" ? "synthetic-server-only" : "https://isolated.invalid" } }, PRIVATE_HEADERS, STAFF_ROLES, UUID_RE, verifiedSessionMeetsMfa);
  return run(new Request("https://isolated.invalid/function", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body) }), {}, options) as Promise<Response | null>;
}
describe("positive staff and internal authorization", () => {
  it("rejects missing credentials", async () => expect((await check({}, {}, {}, ""))?.status).toBe(401));
  it("rejects invalid and expired sessions", async () => expect((await check({ user: false }))?.status).toBe(401));
  it("rejects restricted climbers", async () => expect((await check({ restricted: true }))?.status).toBe(403));
  it("fails closed on restriction lookup outage", async () => expect((await check({ restrictionError: true }))?.status).toBe(403));
  it("rejects inactive assignments", async () => expect((await check({ active: false }))?.status).toBe(403));
  it("rejects outstanding temporary credentials", async () => expect((await check({ passwordRequired: true }))?.status).toBe(403));
  it("fails closed on password-state lookup failure", async () => expect((await check({ profileError: true }))?.status).toBe(403));
  it("rejects unknown role names", async () => expect((await check({ role: "made-up-admin" }))?.status).toBe(403));
  it("requires payment collection permission", async () => expect((await check({ permission: false }, { business_id: biz }, { permission: "can_manage_payments" }))?.status).toBe(403));
  it("allows active office staff with collection permission", async () => expect(await check({}, { business_id: biz }, { permission: "can_manage_payments" })).toBeNull());
  it("preserves real workspace-owner access without a membership row", async () => expect(await check({ owner: true, active: false }, { business_id: biz }, { ownerOnly: true })).toBeNull());
  it("rejects a target in another business even if the body claims this one", async () => expect((await check({ targetBusiness: other }, { business_id: biz, invoiceId: biz }))?.status).toBe(403));
  it("derives camel-case invoice targets for legacy email callers", async () => expect(await check({}, { invoiceId: biz }, { requireTarget: true })).toBeNull());
  it("rejects user tokens for global workers", async () => expect((await check({}, {}, { internalOnly: true }))?.status).toBe(401));
  it("accepts only the exact configured internal credential", async () => expect(await check({}, {}, { internalOnly: true }, "synthetic-server-only")).toBeNull());
  it("does not accept an unsigned service-role claim", async () => expect((await check({ user: false }, {}, {}, "eyJ.fake-service-role.unsigned"))?.status).toBe(401));
});
