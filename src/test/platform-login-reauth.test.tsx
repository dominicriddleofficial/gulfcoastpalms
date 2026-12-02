import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

const h = vi.hoisted(() => ({ listeners: [] as Array<(e: string, s: unknown) => void> }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: null, error: null }),
    auth: {
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        h.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => { h.listeners = h.listeners.filter((l) => l !== cb); } } } };
      },
      signInWithPassword: () => Promise.resolve({ data: {}, error: null }),
    },
  },
}));
vi.mock("@/lib/offlineMirror", () => ({ listMirroredBusinesses: async () => [] }));

import PlatformLogin from "@/pages/platform/PlatformLogin";

function Where() { return <p data-testid="where">{useLocation().pathname}</p>; }
const session = { user: { id: "u1" } };
const emit = (e: string, s: unknown) => act(() => { h.listeners.forEach((l) => l(e, s)); });

afterEach(() => { cleanup(); h.listeners = []; });

describe("fresh sign-in after an expired session (?reauth=1)", () => {
  it("shows the form despite a stored session and ignores unsolicited SIGNED_IN", async () => {
    render(<MemoryRouter initialEntries={["/platform/login?next=%2Fplatform&reauth=1"]}><Where /><Routes><Route path="/platform/login" element={<PlatformLogin />} /><Route path="/platform" element={<p>dash</p>} /></Routes></MemoryRouter>);
    emit("INITIAL_SESSION", session);
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    emit("SIGNED_IN", session); // token refresh / tab focus
    expect(screen.getByTestId("where").textContent).toBe("/platform/login");
  });

  it("goes to /platform after the user submits successfully", async () => {
    render(<MemoryRouter initialEntries={["/platform/login?next=%2Fplatform&reauth=1"]}><Where /><Routes><Route path="/platform/login" element={<PlatformLogin />} /><Route path="/platform" element={<p>dash</p>} /></Routes></MemoryRouter>);
    emit("INITIAL_SESSION", session);
    fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "o@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "pw" } });
    fireEvent.submit(screen.getByLabelText("Email").closest("form") as HTMLFormElement);
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/platform"));
  });

  it("without reauth, a stored session still skips the form as before", async () => {
    render(<MemoryRouter initialEntries={["/platform/login"]}><Where /><Routes><Route path="/platform/login" element={<PlatformLogin />} /><Route path="/platform" element={<p>dash</p>} /></Routes></MemoryRouter>);
    emit("INITIAL_SESSION", session);
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/platform"));
  });
});
