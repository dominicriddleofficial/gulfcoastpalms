import type { ReactNode } from "react";
import { keepPreviousData, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrewRoutes } from "@/hooks/useCrewRoutes";
import { useGeocodedAddresses } from "@/hooks/useGeocodedJobs";
import { useGoogleMapsKey } from "@/hooks/useGoogleMapsKey";

const { from, invoke, auth } = vi.hoisted(() => ({
  from: vi.fn(),
  invoke: vi.fn(),
  auth: { userId: "staff", selectedBusinessId: "gcp", offlineMode: false, accessDenied: false },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from, functions: { invoke } } }));
vi.mock("@/hooks/usePlatformAuth", () => ({ usePlatformAuth: () => auth }));

function query(abortSignal: (signal: AbortSignal) => unknown) {
  return {
    select: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), abortSignal,
  };
}

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: {
    staleTime: 300_000, placeholderData: keepPreviousData, retry: false, retryDelay: 0,
  } } });
  Object.assign(auth, { userId: "staff", selectedBusinessId: "gcp", offlineMode: false, accessDenied: false });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("schedule map requests", () => {
  it("stops trail reads while hidden, refreshes on resume and polls at 20s", async () => {
    vi.useFakeTimers();
    from.mockImplementation((table) => query(async () => ({
      data: table === "platform_clock_sessions" ? [{ id: "s" }] : [{ clock_session_id: "s", lat: 30, lng: -87 }],
    })));
    const day = new Date(2026, 11, 18);
    const { result, rerender } = renderHook(
      ({ visible, business }) => useCrewRoutes(business, day, visible),
      { wrapper, initialProps: { visible: false, business: "gcp" } },
    );
    const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    await advance(40_000);
    expect(from).not.toHaveBeenCalled();
    rerender({ visible: true, business: "gcp" });
    await advance(10);
    expect(result.current.data?.[0].points).toHaveLength(1);
    expect(from).toHaveBeenCalledTimes(2);
    await advance(20_000);
    expect(from).toHaveBeenCalledTimes(4);
    rerender({ visible: false, business: "gcp" });
    await advance(60_000);
    expect(from).toHaveBeenCalledTimes(4);
    rerender({ visible: true, business: "gcp" });
    await advance(10);
    expect(from).toHaveBeenCalledTimes(6);
    rerender({ visible: false, business: "pps" });
    expect(result.current.data).toBeUndefined();
  });

  it("shares only the active user and workspace's map configuration", async () => {
    invoke.mockResolvedValueOnce({ data: { apiKey: "first" } })
      .mockResolvedValueOnce({ data: { apiKey: "second" } });
    const { result, rerender } = renderHook(
      () => [useGoogleMapsKey(true, 2), useGoogleMapsKey()], { wrapper },
    );
    await waitFor(() => expect(result.current.map(r => r.apiKey)).toEqual(["first", "first"]));
    expect(invoke).toHaveBeenCalledTimes(1);
    auth.selectedBusinessId = "pps";
    rerender();
    expect(result.current[0].apiKey).toBeNull();
    await waitFor(() => expect(result.current[0].apiKey).toBe("second"));
    auth.userId = "";
    rerender();
    expect(result.current[0].apiKey).toBeNull();
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("keeps schedule map requests lazy and retries transient errors", async () => {
    invoke.mockResolvedValueOnce({ error: new Error("network") }).mockResolvedValueOnce({ data: { apiKey: "ok" } });
    const { result, rerender } = renderHook((enabled) => useGoogleMapsKey(enabled, 2), { wrapper, initialProps: false });
    expect(invoke).not.toHaveBeenCalled();
    rerender(true);
    await waitFor(() => expect(result.current.apiKey).toBe("ok"));
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("uses cached pins, requests only missing addresses and ignores reordering", async () => {
    from.mockReturnValue(query(async () => ({ data: [{ address: "A", lat: 1, lng: 2 }] })));
    invoke.mockResolvedValue({ data: { results: { B: { status: "success", lat: 3, lng: 4 } } } });
    const { result, rerender } = renderHook(useGeocodedAddresses, { initialProps: ["B", "A", "B"] });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.coords).toEqual({ A: { lat: 1, lng: 2 }, B: { lat: 3, lng: 4 } });
    expect(invoke).toHaveBeenCalledWith("geocode", expect.objectContaining({ body: { addresses: ["B"] } }));
    rerender(["A", "B"]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("does not invoke geocoding when a cache read finishes after switching days", async () => {
    let release!: (value: unknown) => void;
    from.mockReturnValue(query(() => new Promise(resolve => { release = resolve; })));
    const { result, rerender } = renderHook(useGeocodedAddresses, { initialProps: ["old"] });
    rerender([]);
    await act(async () => { release({ data: [] }); });
    expect(result.current).toEqual({ coords: {}, loading: false });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("cancels obsolete batches and ignores stale results", async () => {
    let release!: (value: unknown) => void;
    from.mockReturnValue(query(async () => ({ data: [] })));
    invoke.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
    const { result, rerender } = renderHook(useGeocodedAddresses, {
      initialProps: Array.from({ length: 51 }, (_, i) => String(i)),
    });
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    const [, { body, signal }] = invoke.mock.calls[0];
    expect(body.addresses).toHaveLength(25);
    rerender([]);
    expect(signal.aborted).toBe(true);
    await act(async () => { release({ data: { results: { "0": { status: "success", lat: 3, lng: 4 } } } }); });
    expect(result.current).toEqual({ coords: {}, loading: false });
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
