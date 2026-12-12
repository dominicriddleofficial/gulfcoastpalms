import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient } from "@tanstack/react-query";
import { CheckedStaffId } from "@/contexts/CheckedStaffId";
import PlatformAccountCheck from "@/components/platform/PlatformAccountCheck";
import RecordList from "@/components/platform/RecordList";
import { scheduleWeek, scheduleWeekQuery } from "@/hooks/scheduleWeek";
import { fetchPlatformQuotes } from "@/hooks/usePlatformQuotes";

const mock = vi.hoisted(() => ({
  account: { userId: "owner", loading: false, offlineMode: false },
  profile: vi.fn(),
  rpc: vi.fn(),
  quotes: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/hooks/usePlatformAuth", () => ({ usePlatformAuth: () => mock.account }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from, rpc: mock.rpc } }));

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(mock.account, { userId: "owner", loading: false, offlineMode: false });
  mock.from.mockImplementation((table: string) => {
    if (table === "platform_user_profiles") return {
      select: () => ({ eq: () => ({ maybeSingle: mock.profile }) }),
    };
    if (table === "platform_quotes") return {
      select: mock.quotes,
    };
    throw new Error("Unexpected table: " + table);
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const ready = { data: { must_change_password: false }, error: null };
function checked(id: string | null = "owner") {
  return <MemoryRouter initialEntries={["/platform"]}>
    <CheckedStaffId.Provider value={id}>
      <Routes>
        <Route path="/platform/change-password" element={<p>Reset password</p>} />
        <Route path="*" element={<>
          <Link to="/platform/jobs">Go to jobs</Link>
          <PlatformAccountCheck><p>Private screen</p></PlatformAccountCheck>
        </>} />
      </Routes>
    </CheckedStaffId.Provider>
  </MemoryRouter>;
}

it("starts the password lookup during access resolution and requires both results", async () => {
  mock.account.loading = true;
  mock.profile.mockResolvedValue(ready);
  const view = render(checked());
  await act(async () => {});
  expect(mock.profile).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Private screen")).toBeNull();
  mock.account.loading = false;
  view.rerender(checked());
  expect(await screen.findByText("Private screen")).toBeTruthy();
  expect(mock.profile).toHaveBeenCalledTimes(1);
  view.rerender(checked("different-user"));
  await act(async () => {});
  expect(screen.queryByText("Private screen")).toBeNull();
});

it("fails closed on a profile outage, retries and checks again on navigation", async () => {
  mock.profile.mockResolvedValueOnce({ data: null, error: new Error("offline") })
    .mockResolvedValueOnce(ready)
    .mockResolvedValueOnce({ data: { must_change_password: true }, error: null });
  render(checked());
  const retry = await screen.findByRole("button", { name: "Retry connection" });
  expect(screen.queryByText("Private screen")).toBeNull();
  fireEvent.click(retry);
  expect(await screen.findByText("Private screen")).toBeTruthy();
  fireEvent.click(screen.getByText("Go to jobs"));
  expect(screen.queryByText("Private screen")).toBeNull();
  expect(await screen.findByText("Reset password")).toBeTruthy();
});

it("ignores a late success on the previous path", async () => {
  let done!: (value: typeof ready) => void;
  mock.profile.mockReturnValueOnce(new Promise(resolve => { done = resolve; }))
    .mockResolvedValueOnce({ error: new Error("unreachable") });
  render(checked());
  fireEvent.click(screen.getByText("Go to jobs"));
  await screen.findByRole("button", { name: "Retry connection" });
  await act(async () => done(ready));
  expect(screen.queryByText("Private screen")).toBeNull();
});

it("requires a verified identity for live records and preserves offline recovery", () => {
  const view = render(checked(null));
  expect(screen.queryByText("Private screen")).toBeNull();
  mock.account.offlineMode = true;
  view.rerender(checked(null));
  expect(screen.getByText("Private screen")).toBeTruthy();
  expect(mock.profile).not.toHaveBeenCalled();
});

it("shares a single raw schedule request for a tap and mount without mixing weeks or businesses", async () => {
  const client = new QueryClient();
  const week = scheduleWeek(new Date(2026, 11, 11));
  const same = scheduleWeek(new Date(2026, 11, 12));
  expect(week.start.getDay()).toBe(0);
  expect(week.end.getDay()).toBe(6);
  mock.rpc.mockResolvedValue({ data: [{ id: "visit" }], error: null });
  const tap = client.prefetchQuery(scheduleWeekQuery("a", week));
  const rows = await client.fetchQuery(scheduleWeekQuery("a", same));
  await tap;
  expect(rows).toEqual([{ id: "visit" }]);
  expect(mock.rpc).toHaveBeenCalledTimes(1);
  await client.fetchQuery(scheduleWeekQuery("a", scheduleWeek(new Date(2026, 11, 13))));
  await client.fetchQuery(scheduleWeekQuery("b", week));
  expect(mock.rpc).toHaveBeenCalledTimes(3);
  client.clear();
});

it("uses one left embed for named, overridden and unassigned quotes", async () => {
  const rows = [
    { customer_id: "a", customer: { display_name: "Client" } },
    { customer_id: "b", customer: { display_name: "Company" }, billing_name: "Recipient" },
    { customer_id: null, customer: null },
  ];
  mock.quotes.mockReturnValue({ order: () => ({ limit: () => ({ eq: async () => ({ data: rows }) }) }) });
  const result = await fetchPlatformQuotes("one", "all");
  expect(mock.quotes).toHaveBeenCalledWith("*, customer:platform_customers!platform_quotes_customer_id_fkey(display_name)");
  expect(mock.from).toHaveBeenCalledTimes(1);
  expect(result.map(r => r.customer_name)).toEqual(["Client", "Recipient", "No customer yet"]);
  expect(result[1].customer_display_name).toBe("Company");
});

it("renders in batches, with a manual fallback and full-list search", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const all = Array.from({ length: 1702 }, (_, i) => "Record " + i);
  const list = (term: string) => <RecordList rows={all.filter(row => row.includes(term))} key={term}>
    {row => <p key={row}>{row}</p>}
  </RecordList>;
  const view = render(list(""));
  expect(screen.getByText("Record 0")).toBeTruthy();
  expect(screen.queryByText("Record 30")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Show more/ }));
  expect(screen.getByText("Record 30")).toBeTruthy();
  view.rerender(list("1701"));
  expect(screen.getByText("Record 1701")).toBeTruthy();
  expect(screen.queryByText("Record 0")).toBeNull();
});
