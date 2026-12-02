/**
 * Integration: real PlatformAuthProvider + RoleRoute + PlatformCrew +
 * OperationsSection Crew tile, with an OLD non-default history key left by
 * the previous release's navigate("/platform/crew", { replace: true }).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  listeners: [] as Array<(e: string, s: unknown) => void>,
  mode: "ok" as "ok" | "outage",
  role: "owner" as "owner" | "manager" | "crew",
  selected: "biz1" as string | null,
  getUser: null as null | (() => Promise<unknown>),
  eligible: true,
}));
const USER = { id: "u1", email: "owner@example.com" };

function tableData(table: string): unknown {
  const owner = h.role === "owner";
  const map: Record<string, unknown> = {
    workspaces: owner ? [{ id: "w1" }] : [],
    user_roles: [],
    user_business_access: owner ? [] : [{ id: "a1", business_id: "biz1", role_name: h.role, default_business: true }],
    businesses: [{ id: "biz1", public_brand_name: "Gulf Coast Palms", shortcode: "GCP", logo_url: null }],
  };
  return map[table] ?? [];
}
function builder(table: string): unknown {
  const run = () => (h.mode === "outage" ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve({ data: tableData(table), error: null, count: 0 }));
  const target = { then: (a: (v: unknown) => unknown, b: (e: unknown) => unknown) => run().then(a, b) };
  const proxy: unknown = new Proxy(target, { get: (t, k) => (k === "then" ? t.then : () => proxy) });
  return proxy;
}
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => builder(t),
    rpc: () => (h.mode === "outage" ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve({ data: null, error: null })),
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: () => undefined,
    auth: {
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        h.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => { h.listeners = h.listeners.filter((l) => l !== cb); } } } };
      },
      getSession: () => new Promise(() => undefined),
      getUser: () => (h.getUser ? h.getUser() : Promise.resolve({ data: { user: USER }, error: null })),
      refreshSession: () => Promise.resolve({ data: { session: null }, error: { status: 400, message: "bad" } }),
      signOut: () => Promise.resolve({ error: null }),
    },
  },
}));
vi.mock("@/contexts/BusinessContext", () => ({
  useBusinessContext: () => ({ selectedBusinessId: h.selected, setSelectedBusinessId: (id: string | null) => { h.selected = id; } }),
}));
vi.mock("@/lib/offlineMirror", () => ({
  wipeOfflineMirror: () => undefined,
  listMirroredBusinesses: async () => (h.eligible ? ["biz1"] : []),
  getMirrorSavedAt: async () => Date.now() - 60_000,
  readMirror: async () => null,
}));
vi.mock("@/lib/offline/sync", () => ({ startSyncEngine: () => undefined, processQueueOnce: async () => undefined }));
vi.mock("@/lib/offline/db", () => ({ getOfflineDB: async () => ({ getAll: async () => [], put: async () => undefined, transaction: () => ({ store: { put: async () => undefined }, done: Promise.resolve() }) }), setMeta: async () => undefined }));
vi.mock("@/lib/offline/hooks", () => ({ useOnlineStatus: () => true, usePendingCount: () => 0, useLastSyncedAt: () => null, useQueueStats: () => ({ pending: 0, syncing: 0, failed: 0 }) }));
vi.mock("@/lib/offline/usePullToRefresh", () => ({ usePullToRefresh: () => ({ pullDistance: 0, refreshing: false }) }));

import { PlatformAuthProvider } from "@/hooks/usePlatformAuth";
import RoleRoute from "@/components/platform/RoleRoute";
import PlatformCrew from "@/pages/platform/PlatformCrew";
import OperationsSection from "@/components/platform/dashboard/OperationsSection";
import { setOfflineMode } from "@/lib/offlineMode";

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}
function Dashboard() {
  return <div><h1>Owner dashboard</h1><OperationsSection /></div>;
}

function renderApp(entry: { pathname: string; key?: string; state?: unknown }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[entry]}>
        <PlatformAuthProvider>
          <Where />
          <Routes>
            <Route path="/platform" element={<RoleRoute allow={["owner", "office_manager", "manager"]}><Dashboard /></RoleRoute>} />
            <Route path="/platform/crew" element={<RoleRoute allow={["owner", "manager", "crew"]}><PlatformCrew /></RoleRoute>} />
          </Routes>
        </PlatformAuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
function emit(event: string, session: unknown) {
  act(() => { h.listeners.forEach((l) => l(event, session)); });
}
function seedOwnerSnapshot() {
  localStorage.setItem("platform_access_snapshot:u1", JSON.stringify({
    v: 1, userId: "u1", userEmail: USER.email, isOwner: true, isAdmin: false, selectedBusinessId: "biz1",
    businessAccess: [{ id: "", business_id: "biz1", role_name: "owner", default_business: true, business: { id: "biz1", public_brand_name: "GCP", shortcode: "GCP", logo_url: null } }],
  }));
}
const where = () => screen.getByTestId("where").textContent;
const OLD_ENTRY = { pathname: "/platform/crew", key: "x7k2old", state: null };

beforeEach(() => {
  h.listeners = []; h.mode = "ok"; h.role = "owner"; h.selected = "biz1"; h.getUser = null; h.eligible = true;
  localStorage.clear(); sessionStorage.clear(); setOfflineMode(false);
});
afterEach(cleanup);

describe("crew intent with an old release's history entry", () => {
  it("stranded owner: old key, null state, no marker, cached offline → real Retry click → /platform", async () => {
    seedOwnerSnapshot();
    h.mode = "outage";
    h.getUser = () => Promise.reject(new TypeError("Failed to fetch"));
    renderApp(OLD_ENTRY);
    emit("INITIAL_SESSION", { user: USER });
    expect(await screen.findByTestId("offline-mode-banner")).toBeInTheDocument();
    expect(where()).toBe("/platform/crew");
    expect(sessionStorage.getItem("platform_crew_intent")).toBeNull();

    h.mode = "ok"; h.getUser = null;
    fireEvent.click(screen.getAllByRole("button", { name: /retry connection/i })[0]);
    await waitFor(() => expect(where()).toBe("/platform"));
    expect(await screen.findByText("Owner dashboard")).toBeInTheDocument();
  });

  it("owner opening the old crew entry while online also lands on the dashboard", async () => {
    renderApp(OLD_ENTRY);
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform"));
  });

  it("owner who taps the Crew tile on the dashboard stays on crew, and Dashboard link returns", async () => {
    renderApp({ pathname: "/platform", key: "fresh" });
    emit("INITIAL_SESSION", { user: USER });
    const tile = await screen.findByRole("link", { name: /crew workload/i });
    fireEvent.click(tile);
    await waitFor(() => expect(where()).toBe("/platform/crew"));
    expect(sessionStorage.getItem("platform_crew_intent")).toBe("u1");
    const dash = await screen.findByRole("link", { name: "Dashboard" });
    fireEvent.click(dash);
    await waitFor(() => expect(where()).toBe("/platform"));
    expect(sessionStorage.getItem("platform_crew_intent")).toBeNull();
  });

  it("another account's leftover crew choice does not count", async () => {
    sessionStorage.setItem("platform_crew_intent", "someone-else");
    renderApp(OLD_ENTRY);
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform"));
  });

  it.each(["manager", "crew"] as const)("%s on the old crew entry keeps the crew page", async (role) => {
    h.role = role;
    renderApp(OLD_ENTRY);
    emit("INITIAL_SESSION", { user: USER });
    expect(await screen.findByRole("button", { name: "Today" })).toBeInTheDocument();
    expect(where()).toBe("/platform/crew");
  });

  it("crew opening the dashboard is still sent to crew by its role guard", async () => {
    h.role = "crew"; h.selected = null;
    renderApp({ pathname: "/platform", key: "fresh" });
    // Separate account id: the role lookup caches per user+workspace across tests.
    emit("INITIAL_SESSION", { user: { id: "u-crew", email: "crew@example.com" } });
    await waitFor(() => expect(where()).toBe("/platform/crew"));
  });
});

describe("stale async results", () => {
  it("an old retry finishing after sign-out/unmount does not change anything", async () => {
    seedOwnerSnapshot();
    h.mode = "outage";
    h.getUser = () => Promise.reject(new TypeError("Failed to fetch"));
    const { unmount } = renderApp(OLD_ENTRY);
    emit("INITIAL_SESSION", { user: USER });
    expect(await screen.findByTestId("offline-mode-banner")).toBeInTheDocument();
    let release: (v: unknown) => void = () => undefined;
    h.getUser = () => new Promise((r) => { release = r; });
    fireEvent.click(screen.getAllByRole("button", { name: /retry connection/i })[0]);
    unmount();
    h.mode = "ok";
    await act(async () => { release({ data: { user: USER }, error: null }); await Promise.resolve(); });
    expect(sessionStorage.getItem("platform_return_to")).toBeNull();
  });

  it("a slow offline-eligibility check cannot undo a newer live success", async () => {
    seedOwnerSnapshot();
    let releaseMirror: (v: string[]) => void = () => undefined;
    const mirror = await import("@/lib/offlineMirror");
    const spy = vi.spyOn(mirror, "listMirroredBusinesses").mockImplementationOnce(() => new Promise((r) => { releaseMirror = r; }));
    renderApp({ pathname: "/platform", key: "fresh" });
    emit("INITIAL_SESSION", null); // starts the slow eligibility check
    emit("SIGNED_IN", { user: USER }); // newer live success
    await waitFor(() => expect(screen.getByText("Owner dashboard")).toBeInTheDocument());
    await act(async () => { releaseMirror(["biz1"]); await Promise.resolve(); await Promise.resolve(); });
    expect(screen.queryByTestId("offline-mode-banner")).toBeNull();
    expect(where()).toBe("/platform");
    spy.mockRestore();
  });
});
