import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PlatformAnalytics from "@/pages/platform/PlatformAnalytics";
import PlatformSchedule from "@/pages/platform/PlatformSchedule";
import PlatformSettings from "@/pages/platform/PlatformSettings";
import JobberOAuthCallback from "@/pages/platform/JobberOAuthCallback";

const api = vi.hoisted(() => ({
  auth: { userId: "staff", selectedBusinessId: "biz", isOwner: false, businesses: [] },
  invoke: vi.fn(), rpc: vi.fn(), from: vi.fn(), eq: vi.fn(),
}));
vi.mock("@/contexts/BusinessContext", () => ({ useBusinessContext: () => api.auth }));
vi.mock("@/components/platform/ConversionFunnelWidget", () => ({ default: () => null }));
vi.mock("recharts", async importOriginal => ({
  ...await importOriginal<typeof import("recharts")>(), ResponsiveContainer: () => null,
}));
vi.mock("@/hooks/usePlatformAuth", () => ({ usePlatformAuth: () => api.auth }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  functions: { invoke: api.invoke }, rpc: api.rpc, from: api.from,
  auth: { getUser: async () => ({ data: { user: null } }) },
} }));
vi.mock("@/components/platform/PlatformLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/platform/schedule/ClockBar", () => ({ ClockBar: () => null }));
vi.mock("@/components/platform/ContactCustomerSheet", () => ({ ContactCustomerSheet: () => null }));
vi.mock("@/components/platform/settings/TeamMembersSection", () => ({ default: () => null }));
vi.mock("@/components/platform/settings/CrewMembersSection", () => ({ default: () => null }));
vi.mock("@/components/platform/settings/CrewTrackingSection", () => ({ CrewTrackingSection: () => null }));
vi.mock("@/components/platform/settings/DataExportSection", () => ({ default: () => null }));
vi.mock("@/components/platform/settings/ReviewRequestTextSection", () => ({ default: () => null }));
vi.mock("@/components/platform/settings/TipsSection", () => ({ default: () => null }));

function mount(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<MemoryRouter><QueryClientProvider client={client}>{page}</QueryClientProvider></MemoryRouter>);
}

describe("local Jobber history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.auth.isOwner = false;
    api.from.mockImplementation((table: string) => ({
      data: null, count: 3,
      select() { return this; }, order() { return this; }, limit() { return this; },
      eq(key: string, value: string) { api.eq(table, key, value); return this; },
      maybeSingle() { return this; },
    }));
  });
  afterEach(cleanup);

  it("has no provider requests in the layout, settings, schedule, analytics or old callback", () => {
    const paths = ["components/platform/PlatformLayout", ...[
      "PlatformSettings", "PlatformSchedule", "PlatformAnalytics", "JobberOAuthCallback",
    ].map(name => "pages/platform/" + name)];
    for (const path of paths) {
      expect(readFileSync("src/" + path + ".tsx", "utf8")).not.toMatch(/jobber-(sync|oauth|auto-sync-check)/i);
    }
  });

  it("loads and refreshes both imported and native visits with the scoped weekly RPC alone", async () => {
    api.rpc.mockResolvedValue({ data: ["jobber_synced", "jobber_import", "platform"].map(source => ({
      id: source, source, title: source, scheduled_start: new Date().toISOString(),
    })) });
    mount(<PlatformSchedule />);
    for (const title of ["jobber_synced", "jobber_import", "platform"]) expect(await screen.findByText(title)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Refresh schedule" }));
    await waitFor(() => expect(api.rpc).toHaveBeenCalledTimes(2));
    for (const call of api.rpc.mock.calls) expect(call).toEqual(["get_schedule_jobs", expect.objectContaining({ p_business_id: "biz" })]);
    expect(api.invoke).not.toHaveBeenCalled();
    expect(api.from).not.toHaveBeenCalled();
  });

  it("keeps imported job value in analytics without double counting a platform mirror", async () => {
    const scheduled_start = (new Date().getFullYear() - 1) + "-07-01";
    api.from.mockImplementation((table: string) => ({
      select() { return this; }, order() { return this; }, gte() { return this; }, lt() { return this; },
      eq(key: string, value: string) { api.eq(table, key, value); return this; },
      range: async () => ({ data: table === "platform_jobs"
        ? [{ scheduled_start, id: "copy", source_system: "jobber", source_record_id: "old", total: 200 }]
        : [{ scheduled_start, id: "old", total_amount: 200 }, { scheduled_start, id: "other", total_amount: 145 }] }),
    }));
    mount(<PlatformAnalytics />);
    expect((await screen.findAllByText("$345"))[0]).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Refresh job analytics" }));
    await waitFor(() => expect(api.eq).toHaveBeenCalledTimes(4));
    for (const table of ["platform_jobs", "jobber_jobs"]) {
      expect(api.eq).toHaveBeenCalledWith(table, "business_id", "biz");
    }
    expect(api.invoke).not.toHaveBeenCalled();
  });

  it.each([true, false])("loads scoped archive counts on demand and restricts diagnostics (owner %s)", async isOwner => {
    api.auth.isOwner = isOwner;
    mount(<PlatformSettings />);
    const archive = await screen.findByText("Jobber import history");
    expect(api.from).not.toHaveBeenCalledWith("terminal_sessions");
    expect(api.from).not.toHaveBeenCalledWith("sync_logs");
    expect(api.from).not.toHaveBeenCalledWith(expect.stringMatching(/^jobber_/));
    fireEvent.click(archive);
    expect(await screen.findByText(/Clients 3 · Jobs 3 · Properties 3/)).toBeVisible();
    for (const table of ["jobber_jobs", "jobber_clients", "jobber_properties"]) {
      expect(api.eq).toHaveBeenCalledWith(table, "business_id", "biz");
    }
    expect(api.from.mock.calls.filter(([table]) => table === "sync_logs")).toHaveLength(isOwner ? 1 : 0);
    expect(api.invoke).not.toHaveBeenCalled();
  });

  it("discards parameters from obsolete callbacks", async () => {
    function Destination() {
      const { pathname, search } = useLocation();
      return <p>{pathname + search}</p>;
    }
    render(<MemoryRouter initialEntries={["/platform/integrations/jobber/callback?state=old&code=unused"]}>
      <Routes>
        <Route path="/platform/integrations/jobber/callback" element={<JobberOAuthCallback />} />
        <Route path="/platform/settings" element={<Destination />} />
      </Routes>
    </MemoryRouter>);
    expect(await screen.findByText("/platform/settings")).toBeVisible();
    expect(api.invoke).not.toHaveBeenCalled();
  });
});
