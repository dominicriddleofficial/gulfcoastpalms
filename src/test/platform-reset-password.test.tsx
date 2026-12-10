import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
const h = vi.hoisted(() => ({ getUser: vi.fn(), update: vi.fn(), reset: vi.fn(), event: undefined as ((event: string) => void) | undefined }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  getUser: h.getUser, updateUser: h.update, resetPasswordForEmail: h.reset,
  onAuthStateChange: (callback: (event: string) => void) => { h.event = callback; return { data: { subscription: { unsubscribe: vi.fn() } } }; },
} } }));
import ClimberAccount from "@/pages/platform/ClimberAccount";
beforeEach(() => { vi.clearAllMocks(); h.getUser.mockResolvedValue({ data: { user: { id: "synthetic-recovery" } }, error: null }); h.update.mockResolvedValue({ error: null }); });
afterEach(cleanup);
const mount = () => render(<MemoryRouter initialEntries={["/reset-password"]}><ClimberAccount /></MemoryRouter>);
describe("public password recovery with mocked auth only", () => {
  it("opens after live validation even when the recovery event and hash were consumed before mount", async () => {
    mount(); expect(await screen.findByLabelText("New password")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "SyntheticPassword!123" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Password updated.");
    expect(h.update).toHaveBeenCalledWith({ password: "SyntheticPassword!123" }); expect(h.reset).not.toHaveBeenCalled();
  });
  it("does not accept a recovery event without a verified current user", async () => {
    h.getUser.mockResolvedValue({ data: { user: null }, error: new Error("expired") }); mount();
    await act(async () => h.event?.("PASSWORD_RECOVERY"));
    expect(screen.queryByLabelText("New password")).toBeNull(); expect(h.update).not.toHaveBeenCalled();
  });
  it("cannot reopen on a late validation result after sign-out", async () => {
    let finish: ((value: unknown) => void) | undefined;
    h.getUser.mockImplementation(() => new Promise((resolve) => { finish = resolve; })); mount();
    await act(async () => h.event?.("SIGNED_OUT"));
    await act(async () => finish?.({ data: { user: { id: "old-session" } }, error: null }));
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("keeps a refused provider change on the form without reporting success", async () => {
    h.update.mockResolvedValue({ error: { message: "Open a fresh recovery link." } }); mount();
    fireEvent.change(await screen.findByLabelText("New password"), { target: { value: "SyntheticPassword!123" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Open a fresh recovery link."));
    expect(screen.getByRole("button", { name: "Update password" })).toBeEnabled(); expect(h.reset).not.toHaveBeenCalled();
  });
});