import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StaffSecurity from "../../components/auth/StaffSecurity";

const { auth, state } = vi.hoisted(() => {
  const state = { signedIn: true, elevated: false, verified: false };
  const auth = {
    onAuthStateChange: vi.fn((callback: (event: string, session: unknown) => void) => {
      callback("INITIAL_SESSION", state.signedIn ? { user: { id: "fixture" }, access_token: "synthetic" } : null);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
    signOut: vi.fn(),
    mfa: {
      listFactors: vi.fn(async () => {
        const devices = state.verified ? [{ id: "fixture-id", friendly_name: "My authenticator", status: "verified" }] : [];
        return { data: { all: devices, totp: devices }, error: null };
      }),
      getAuthenticatorAssuranceLevel: vi.fn(async () => ({ data: { currentLevel: state.elevated ? "aal2" : "aal1", nextLevel: state.verified ? "aal2" : "aal1" }, error: null })),
      enroll: vi.fn(async () => ({ data: { id: "fixture-id", totp: { qr_code: "data:image/png;base64,Zg==", secret: "TESTKEY" } }, error: null })),
      challengeAndVerify: vi.fn(async () => { state.verified = true; state.elevated = true; return { error: null }; }),
    },
  };
  return { auth, state };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
const props = { issuer: "Fixture business", home: "/admin", login: "/admin/login", setup: true };
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); Object.assign(state, { signedIn: true, elevated: false, verified: false }); });

it("returns signed-out users to sign-in without enrolling anything", async () => {
  state.signedIn = false;
  render(<StaffSecurity {...props}>Staff information</StaffSecurity>);
  expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/admin/login");
  expect(auth.mfa.enroll).not.toHaveBeenCalled();
});
it("keeps normal routes available to an unenrolled user", async () => {
  render(<StaffSecurity {...props} setup={false}>Staff information</StaffSecurity>);
  expect(await screen.findByText("Staff information")).toBeInTheDocument();
  expect(auth.mfa.enroll).not.toHaveBeenCalled();
});
it("only enrolls on request and verifies the returned device before reporting success", async () => {
  render(<StaffSecurity {...props}>Staff information</StaffSecurity>);
  fireEvent.click(await screen.findByRole("button", { name: "Set up authenticator" }));
  expect(await screen.findByRole("img", { name: "Authenticator setup QR code" })).toBeInTheDocument();
  expect(auth.mfa.enroll).toHaveBeenCalledWith({ factorType: "totp", issuer: "Fixture business" });
  expect(screen.queryByText("Authenticator verified")).toBeNull();
  fireEvent.change(screen.getByLabelText("Six-digit authenticator code"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
  expect(await screen.findByText("Authenticator verified")).toBeInTheDocument();
  expect(auth.mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: "fixture-id", code: "123456" });
  expect(screen.queryByText("TESTKEY")).toBeNull();
});
it("withholds protected children until the enrolled user's session passes verification", async () => {
  state.verified = true;
  render(<StaffSecurity {...props} setup={false}>Staff information</StaffSecurity>);
  const field = await screen.findByLabelText("Six-digit authenticator code");
  expect(screen.queryByText("Staff information")).toBeNull();
  auth.mfa.challengeAndVerify.mockRejectedValueOnce(new Error("bad code"));
  fireEvent.change(field, { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.queryByText("Staff information")).toBeNull();
  fireEvent.change(field, { target: { value: "654321" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
  await waitFor(() => expect(screen.getByText("Staff information")).toBeInTheDocument());
});
it("withholds protected content when factor status cannot be checked", async () => {
  auth.mfa.listFactors.mockRejectedValueOnce(new Error("connection unavailable"));
  render(<StaffSecurity {...props} setup={false}>Staff information</StaffSecurity>);
  expect(await screen.findByText("Sign-in verification unavailable")).toBeInTheDocument();
  expect(screen.queryByText("Staff information")).toBeNull();
});
