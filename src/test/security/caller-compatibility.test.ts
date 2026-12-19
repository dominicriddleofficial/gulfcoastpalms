// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";

type Handler = (request: Request) => Promise<Response>;
type Context = { isAuthenticated: () => boolean; getToken: () => string | undefined };
type Tool = { name: string; handler: (input: Record<string, unknown>, context: Context) => Promise<unknown> };

function evaluate(file: string, scope: Record<string, unknown>) {
  const source = readFileSync(file, "utf8").replace(/^import .*;$/gm, "");
  const code = transformSync(source, { loader: "ts", format: "cjs", target: "es2022" }).code;
  const module = { exports: {} as Record<string, unknown> };
  new Function(...Object.keys(scope), "module", "exports", code)(...Object.values(scope), module, module.exports);
  return module.exports;
}

describe.each(["supabase/functions/mcp/index.ts", "src/lib/mcp/tools/list-businesses.ts"])("business caller %s", (file) => {
  function fixture(error: Error | null = null) {
    const calls: unknown[] = [];
    const options: unknown[] = [];
    const tools: Tool[] = [];
    const rows = [
      { id: "gcp", legal_name: "Gulf Coast Palms LLC", public_brand_name: "Gulf Coast Palms", shortcode: "GCP" },
      { id: "pps", legal_name: "Prestige Property Services LLC", public_brand_name: "Prestige Property Services", shortcode: "PPS" },
    ];
    const db = { from: (table: string) => {
      calls.push(table);
      return { select: (selection: string) => {
        calls.push(selection);
        expect(selection).toBe("id, name:legal_name, public_brand_name, shortcode");
        return { order: async (column: string) => {
          calls.push(column);
          expect(column).toBe("legal_name");
          return { error, data: rows.map(({ legal_name, ...row }) => ({ ...row, name: legal_name })) };
        } };
      } };
    } };
    const createClient = (_url: string, _key: string, config: unknown) => { options.push(config); return db; };
    const defineTool = (tool: Tool) => { tools.push(tool); return tool; };
    evaluate(file, {
      defineTool, defineTool2: defineTool, defineTool3: defineTool,
      defineTool4: defineTool, defineTool5: defineTool, defineTool6: defineTool, defineTool7: defineTool,
      defineMcp: (config: unknown) => config,
      auth: { oauth: { issuer: () => ({}) } },
      createSupabaseHandler: () => () => {},
      createClient,
      Deno: { env: { get: () => "synthetic" }, serve: () => {} },
      // Uncalled schemas of sibling tools in the generated bundle.
      z: schema(), z2: schema(), z3: schema(), z4: schema(), z5: schema(), z6: schema(),
      supabaseForUser: (ctx: Context) => createClient("fixture", "synthetic", {
        global: { headers: { Authorization: `Bearer ${ctx.getToken()}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      notAuthenticated: () => ({ isError: true }),
      dbError: (message: string) => ({ isError: true, content: [{ type: "text", text: message }] }),
      jsonResult: (payload: unknown) => ({ content: [{ type: "text", text: JSON.stringify(payload) }] }),
    });
    const tool = tools.find((item) => item.name === "list_businesses");
    if (!tool) throw new Error("Missing business tool");
    return { tool, calls, options };
  }
  it("preserves the authorized response shape and caller-token RLS", async () => {
    const f = fixture();
    const result = await f.tool.handler({}, { isAuthenticated: () => true, getToken: () => "synthetic-user-token" }) as { content: Array<{ text: string }> };
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual({ businesses: [
      { id: "gcp", name: "Gulf Coast Palms LLC", public_brand_name: "Gulf Coast Palms", shortcode: "GCP" },
      { id: "pps", name: "Prestige Property Services LLC", public_brand_name: "Prestige Property Services", shortcode: "PPS" },
    ] });
    expect(f.options).toEqual([{ global: { headers: { Authorization: "Bearer synthetic-user-token" } }, auth: { persistSession: false, autoRefreshToken: false } }]);
  });
  it("does not query for an unauthenticated caller", async () => {
    const f = fixture();
    expect(await f.tool.handler({}, { isAuthenticated: () => false, getToken: () => undefined })).toMatchObject({ isError: true });
    expect(f.calls).toHaveLength(0);
  });
  it("does not return business rows on query failure", async () => {
    const f = fixture(new Error("query failed"));
    expect(await f.tool.handler({}, { isAuthenticated: () => true, getToken: () => "synthetic" })).toMatchObject({ isError: true });
  });
});

// Only schema construction is needed; no MCP sibling handler is executed.
function schema() {
  const chain = { uuid: () => chain, optional: () => chain, describe: () => chain, int: () => chain, trim: () => chain, min: () => chain };
  return { string: () => chain, number: () => chain };
}

type Health = { check_name: string; status: string; last_ok_at: string | null; last_failure_at: string | null; updated_at: string | null };
type Probe = { item_key: string; status: string; detail: string };
function readiness(rows: Health[], error: Error | null = null, denied = false) {
  let handle: Handler | undefined;
  const healthSelect = vi.fn();
  const from = vi.fn((table: string) => {
    const chain = {
      select: (selection: string) => { if (table === "system_health_checks") healthSelect(selection); return chain; },
      is: () => chain, order: () => chain, gte: () => chain, limit: () => chain,
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: table === "system_health_checks" ? rows : [], error: table === "system_health_checks" ? error : null, count: 0 }).then(resolve),
    };
    return chain;
  });
  const db = { from, auth: { getUser: async () => ({ data: { user: { id: "synthetic-owner" } } }) }, rpc: async () => ({ data: true }) };
  const authorizeRequest = vi.fn(async (_req: Request, _headers: Record<string, string>, options: { ownerOnly: boolean; allowInternal: boolean }) => {
    expect(options).toEqual({ ownerOnly: true, allowInternal: false });
    return denied ? new Response("Forbidden", { status: 403 }) : null;
  });
  evaluate("supabase/functions/release-readiness-check/index.ts", {
    authorizeRequest, createClient: () => db, corsHeaders: {},
    Deno: { env: { get: () => "synthetic-configured" }, serve: (fn: Handler) => { handle = fn; } },
    fetch: () => { throw new Error("External calls forbidden"); },
  });
  if (!handle) throw new Error("Missing readiness handler");
  const run = handle;
  return { from, healthSelect, run: () => run(new Request("https://fixture.invalid", { headers: { Authorization: "Bearer synthetic-owner" } })) };
}
const recent = () => new Date(Date.now() - 60_000).toISOString();
const health = (check_name: string, status = "ok"): Health => ({ check_name, status, last_ok_at: recent(), last_failure_at: recent(), updated_at: recent() });
async function probes(f: ReturnType<typeof readiness>) {
  const response = await f.run();
  expect(response.status).toBe(200);
  return (await response.json() as { probes: Probe[] }).probes;
}
const services = ["stripe_webhook_verified", "simpletexting_verified", "resend_verified"];
describe("readiness health caller", () => {
  it("excludes legacy Jobber warnings and reads native jobs for readiness", async () => {
    const f = readiness([health("jobber_sync", "fail")]);
    expect((await probes(f)).map(p => p.item_key)).not.toContain("jobber_sync_verified");
    expect(f.from).toHaveBeenCalledWith("platform_jobs");
    expect(f.from).not.toHaveBeenCalledWith("jobber_jobs");
    expect(f.healthSelect).toHaveBeenCalledWith("check_name,status,last_ok_at,last_failure_at,updated_at");
  });
  it("does not treat configured credentials as live delivery verification", async () => {
    const results = await probes(readiness([health("stripe_webhook"), health("simpletexting"), health("resend_email")]));
    expect(results.find(p => p.item_key === "secrets_present")?.status).toBe("pass");
    for (const key of services) {
      expect(results.find(p => p.item_key === key)).toMatchObject({ status: "unknown" });
      expect(results.find(p => p.item_key === key)?.detail).toContain("not verified");
    }
  });
  it("makes all provider checks unknown on query failure even if partial rows exist", async () => {
    const results = await probes(readiness([health("stripe_webhook")], new Error("private database diagnostic")));
    for (const key of services) expect(results.find(p => p.item_key === key)?.status).toBe("unknown");
    expect(JSON.stringify(results)).not.toContain("private database diagnostic");
  });
  it.each(["warn", "fail"])("preserves the current %s event rather than an earlier success", async status => {
    const results = await probes(readiness([{ ...health("stripe_webhook", status), last_ok_at: new Date(Date.now() - 48 * 3600_000).toISOString() }]));
    expect(results.find(p => p.item_key === "stripe_webhook_verified")?.status).toBe(status);
  });
  it.each(["stale", "future", "invalid"])("does not pass %s event timestamps", async kind => {
    const timestamp = kind === "invalid" ? "not-a-date" : new Date(Date.now() + (kind === "future" ? 48 : -48) * 3600_000).toISOString();
    const results = await probes(readiness([{ ...health("stripe_webhook"), last_ok_at: timestamp }]));
    expect(results.find(p => p.item_key === "stripe_webhook_verified")?.status).toBe("unknown");
  });
  it("uses updated_at only when the matching event timestamp is absent", async () => {
    const results = await probes(readiness([{ ...health("stripe_webhook", "warn"), last_failure_at: null }]));
    expect(results.find(p => p.item_key === "stripe_webhook_verified")?.status).toBe("warn");
  });
  it("preserves authorization refusal before any health query", async () => {
    const f = readiness([health("stripe_webhook")], null, true);
    expect((await f.run()).status).toBe(403);
    expect(f.from).not.toHaveBeenCalled();
  });
});