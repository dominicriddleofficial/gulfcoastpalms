import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const browserKey = "sb_publishable_synthetic";
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); vi.doUnmock("@/integrations/supabase/client"); });
describe("actual public browser callers and gateway settings", () => {
  it.each(["application-upload", "submit-application", "submit-lead"])("%s explicitly accepts non-JWT publishable browser keys", name => {
    const config = readFileSync("supabase/config.toml", "utf8");
    expect(config.match(new RegExp(`\\[functions\\.${name}\\]\\s*verify_jwt\\s*=\\s*(true|false)`))?.[1]).toBe("false");
  });
  it("the real upload helper sends only the publishable key and a multipart file", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://fixture.invalid"); vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", browserKey);
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ attachment: "synthetic-signed-proof" }), { status: 200 })); vi.stubGlobal("fetch", fetcher);
    const { uploadApplicationFile } = await import("@/lib/application-upload");
    expect(await uploadApplicationFile(new File(["%PDF-1.7"], "resume.pdf", { type: "application/pdf" }), "resumes")).toBe("synthetic-signed-proof");
    const [url, options] = fetcher.mock.calls[0] as [string, RequestInit]; expect(url).toBe("https://fixture.invalid/functions/v1/application-upload");
    expect(new Headers(options.headers).get("apikey")).toBe(browserKey); expect(new Headers(options.headers).has("authorization")).toBe(false); expect(options.body).toBeInstanceOf(FormData);
  });
  it.each(["submit-lead", "submit-application"])("invokeEdge/%s uses the actual client visitor contract without a user JWT", async name => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200, headers: { "Content-Type": "application/json" } }));
    const db = createClient("https://fixture.invalid", browserKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: fetcher } });
    vi.doMock("@/integrations/supabase/client", () => ({ supabase: db }));
    const { invokeEdge } = await import("@/lib/invoke-edge"); expect(await invokeEdge(name, { name: "Synthetic" })).toEqual({ data: { success: true }, error: null });
    const [url, options] = fetcher.mock.calls[0] as [string, RequestInit]; expect(url).toContain(`/functions/v1/${name}`);
    const headers = new Headers(options.headers);
    expect(headers.get("apikey")).toBe(browserKey);
    // The two locked SDK versions omit the visitor bearer or repeat the public key.
    expect([null, `Bearer ${browserKey}`]).toContain(headers.get("authorization"));
  });
});
