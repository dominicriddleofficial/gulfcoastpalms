import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { resolveRecoveryRoute, classifyCheckError, CheckTimeoutError, withTimeout } from "@/lib/platformRecovery";

/* ── mocked backend ─────────────────────────────────────────────────────── */
type Listener = (event: string, session: { user: { id: string; email: string } } | null) => void;
const h = vi.hoisted(() => ({
  listeners: [] as Array<(e: string, s: unknown) => void>,
  mode: "ok" as "ok" | "outage" | "expired" | "hang",
  role: "owner" as "owner" | "manager" | "crew",
  getUser: null as null | (() => Promise<unknown>),
  eligible: true,
  selected: "biz1" as string | null,
}));

const USER = { id: "u1", email: "owner@example.com" };

function result(table: string) {
  if (h.mode === "outage") return Promise.reject(new TypeError("Failed to fetch"));
  if (h.mode === "expired") return Promise.resolve({ data: null, error: { code: "PGRST301", message: "JWT expired" } });
  if (h.mode === "hang") return new Promise(() => undefined);
  const owner = h.role === "owner";
  const data: Record<string, unknown> = {
    workspaces: owner ? [{ id: "w1" }] : [],
    user_roles: [],
    user_business_access: owner ? [] : [{ id: "a1", business_id: "biz1", role_name: h.role, default_business: true }],
    businesses: [{ id: "biz1", public_brand_name: "Gulf Coast Palms", shortcode: "GCP", logo_url: null }],
    business_settings: [],
  };
  return Promise.resolve({ data: data[table], error: null });
}
function builder(table: string) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in"]) b[m] = () => b;
  b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => result(table).then(res, rej);
  return b;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => builder(t),
    rpc: () => (h.mode === "ok" ? Promise.resolve({ data: null, error: null }) : result("rpc")),
    auth: {
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        h.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => { h.listeners = h.listeners.filter((l) => l !== cb); } } } };
      },
      getSession: () => new Promise(() => undefined),
      getUser: () => (h.getUser ? h.getUser() : Promise.resolve({ data: { user: USER }, error: null })),
      refreshSession: () => Promise.resolve({ data: { session: null }, error: { status: 400, message: "Invalid Refresh Token" } }),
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
}));

import { PlatformAuthProvider, usePlatformAuth } from "@/hooks/usePlatformAuth";
import OfflineModeBanner from "@/components/platform/OfflineModeBanner";
import { setOfflineMode } from "@/lib/offlineMode";

function emit(event: string, session: unknown) {
  act(() => { h.listeners.forEach((l) => (l as Listener)(event, session as never)); });
}

function Where() {
  const loc = useLocation();
  const auth = usePlatformAuth();
  return <p data-testid="where">{loc.pathname}|{auth.offlineMode ? "offline" : "live"}</p>;
}

function renderApp(path: string) {
  const ui = (
    <PlatformAuthProvider>
      <OfflineModeBanner />
      <Where />
    </PlatformAuthProvider>
  );
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="*" element={ui} /></Routes>
    </MemoryRouter>,
  );
}

function seedSnapshot(role: "owner" | "manager" = "owner") {
  localStorage.setItem("platform_access_snapshot:u1", JSON.stringify({
    v: 1, userId: "u1", userEmail: USER.email, isOwner: role === "owner", isAdmin: false, selectedBusinessId: "biz1",
    businessAccess: [{ id: "", business_id: "biz1", role_name: role, default_business: true, business: { id: "biz1", public_brand_name: "GCP", shortcode: "GCP", logo_url: null } }],
  }));
}

const where = () => screen.getByTestId("where").textContent;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  h.listeners = []; h.mode = "ok"; h.role = "owner"; h.getUser = null; h.eligible = true; h.selected = "biz1";
  localStorage.clear(); sessionStorage.clear(); setOfflineMode(false);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

/* ── pure rules ─────────────────────────────────────────────────────────── */
describe("recovery routing rules", () => {
  const base = { path: "/platform/crew", isOwner: true, returnTo: null, recoveredFromOffline: false, crewIntent: false };
  it("sends a stranded owner on crew (no return marker) to the dashboard", () => {
    expect(resolveRecoveryRoute(base)).toBe("/platform");
  });
  it("restores the saved destination", () => {
    expect(resolveRecoveryRoute({ ...base, returnTo: "/platform?tab=x" })).toBe("/platform?tab=x");
  });
  it("keeps an owner who chose crew in this tab", () => {
    expect(resolveRecoveryRoute({ ...base, crewIntent: true, recoveredFromOffline: true })).toBeNull();
  });
  it("never moves managers or crew", () => {
    expect(resolveRecoveryRoute({ ...base, isOwner: false })).toBeNull();
  });
  it("leaves other pages alone", () => {
    expect(resolveRecoveryRoute({ ...base, path: "/platform/jobs" })).toBeNull();
  });
  it("classifies outage, expiry and timeout", async () => {
    expect(classifyCheckError(new TypeError("Failed to fetch"))).toBe("offline");
    expect(classifyCheckError({ status: 401, message: "JWT expired" })).toBe("expired");
    expect(classifyCheckError({ code: "PGRST301", message: "JWT expired" })).toBe("expired");
    expect(classifyCheckError(new CheckTimeoutError())).toBe("timeout");
    await expect(withTimeout(new Promise(() => undefined), 10)).rejects.toBeInstanceOf(CheckTimeoutError);
  });
});

/* ── provider scenarios ─────────────────────────────────────────────────── */
describe("platform auth recovery", () => {
  it("slow auth: goes offline at 2.5s, then a late INITIAL_SESSION recovers to the dashboard", async () => {
    seedSnapshot();
    renderApp("/platform");
    await act(async () => { await vi.advanceTimersByTimeAsync(2600); });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform|live"));
  });

  it("already-stuck owner opening at /platform/crew with no marker lands on the dashboard once verified", async () => {
    renderApp("/platform/crew");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform|live"));
  });

  it("owner who deliberately chose crew in this tab stays there", async () => {
    sessionStorage.setItem("platform_crew_intent", "u1");
    renderApp("/platform/crew");
    emit("INITIAL_SESSION", { user: USER });
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(where()).toBe("/platform/crew|live");
  });

  it("managers and crew are not moved off crew", async () => {
    for (const role of ["manager", "crew"] as const) {
      h.role = role; h.selected = "biz1";
      const { unmount } = renderApp("/platform/crew");
      emit("INITIAL_SESSION", { user: USER });
      await act(async () => { await vi.advanceTimersByTimeAsync(50); });
      expect(where()).toBe("/platform/crew|live");
      unmount(); h.listeners = [];
    }
  });

  it("retry during a real outage stays offline with an explicit message", async () => {
    seedSnapshot();
    h.mode = "outage";
    h.getUser = () => Promise.reject(new TypeError("Failed to fetch"));
    renderApp("/platform");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    fireEvent.click(screen.getByRole("button", { name: /retry connection/i }));
    expect(screen.getByRole("button", { name: /checking/i })).toBeDisabled();
    await waitFor(() => expect(screen.getByTestId("offline-retry-status").textContent).toMatch(/still can't reach/i));
    expect(where()).toBe("/platform/crew|offline");
  });

  it("retry that hangs ends with a timeout message instead of spinning forever", async () => {
    seedSnapshot();
    h.mode = "outage";
    renderApp("/platform");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    h.getUser = () => new Promise(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: /retry connection/i }));
    await act(async () => { await vi.advanceTimersByTimeAsync(8100); });
    await waitFor(() => expect(screen.getByTestId("offline-retry-status").textContent).toMatch(/too long/i));
    expect(where()).toBe("/platform/crew|offline");
  });

  it("connected but expired: stays read-only, offers a working Sign in back to /platform, keeps the saved copy", async () => {
    seedSnapshot();
    h.mode = "expired";
    h.getUser = () => Promise.resolve({ data: { user: null }, error: { status: 401, message: "JWT expired" } });
    renderApp("/platform");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    fireEvent.click(screen.getByRole("button", { name: /retry connection/i }));
    const link = await screen.findByRole("link", { name: /sign in/i });
    expect(link.getAttribute("href")).toBe("/platform/login?next=%2Fplatform&reauth=1");
    expect(localStorage.getItem("platform_access_snapshot:u1")).not.toBeNull();
  });

  it("retry only goes live after the server verifies session AND workspace access, then restores the dashboard", async () => {
    seedSnapshot();
    h.mode = "outage";
    renderApp("/platform");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    h.mode = "hang"; // session OK but workspace lookup not answered yet
    fireEvent.click(screen.getByRole("button", { name: /retry connection/i }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(where()).toBe("/platform/crew|offline");
    await act(async () => { await vi.advanceTimersByTimeAsync(8000); });
    h.mode = "ok";
    await waitFor(() => expect(screen.getByRole("button", { name: /retry connection/i })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: /retry connection/i }));
    await waitFor(() => expect(where()).toBe("/platform|live"));
  });

  it("automatic and manual retries share one check", async () => {
    seedSnapshot();
    h.mode = "outage";
    renderApp("/platform");
    emit("INITIAL_SESSION", { user: USER });
    await waitFor(() => expect(where()).toBe("/platform/crew|offline"));
    let calls = 0;
    h.getUser = () => { calls++; return new Promise((r) => setTimeout(() => r({ data: { user: null }, error: new TypeError("Failed to fetch") }), 500)); };
    act(() => { window.dispatchEvent(new Event("online")); });
    fireEvent.click(screen.getByRole("button", { name: /checking|retry/i }));
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(calls).toBe(1);
  });
});
