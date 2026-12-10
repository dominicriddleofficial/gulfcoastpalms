// @vitest-environment node
import { describe, expect, it } from "vitest";
import { normalizeEmail, exactEmail, paymentBalance, invoicePayable, productionReturnOrigin, stillOwedDeposit } from "../../../supabase/functions/_shared/security-policy";
import { signAttachment, verifyAttachment } from "../../../supabase/functions/_shared/attachment-proof";
import { webcrypto } from "node:crypto";
describe("literal customer identity", () => {
  it("normalizes mixed case without expanding percent or underscore", () => {
    expect(normalizeEmail("  Owner_%@Example.COM  ")).toBe("owner_%@example.com");
    expect(exactEmail("Owner_%@Example.com", "owner_%@example.com")).toBe(true);
    expect(exactEmail("owner12@example.com", "owner_%@example.com")).toBe(false);
  });
  it("rejects invalid and oversized identities", () => {
    expect(normalizeEmail("not-email")).toBeNull();
    expect(normalizeEmail("a".repeat(255) + "@example.com")).toBeNull();
  });
});
describe("public payment rules", () => {
  it("honors an explicit zero balance even on a positive invoice", () => expect(paymentBalance({ balance_due: 0, total: 1000 })).toBe(0));
  it("falls back only for absent balance and subtracts recorded paid money", () => expect(paymentBalance({ balance_due: null, total: 1000, amount_paid: 250 })).toBe(75000));
  it.each(["draft", "paid", "void", "deleted"])("does not expose %s for collection", status => expect(invoicePayable({ status, customer_id: "customer" })).toBe(false));
  it("refuses a deleted sent invoice", () => expect(invoicePayable({ status: "sent", customer_id: "customer", deleted_at: "2026-12-01" })).toBe(false));
  it("allows legacy sent links with a customer", () => expect(invoicePayable({ status: "sent", customer_id: "customer" })).toBe(true));
  it("charges a 25 percent deposit, not the whole balance", () => expect(stillOwedDeposit({ deposit_amount: 250, amount_paid: 0 }, 100000)).toBe(25000));
  it("subtracts partial deposits in cents", () => expect(stillOwedDeposit({ deposit_amount: 1134.38, amount_paid: 134.38 }, 440312)).toBe(100000));
  it("does not recharge a paid deposit", () => expect(stillOwedDeposit({ deposit_amount: 250, amount_paid: 250 }, 75000)).toBe(0));
  it("returns only the established production origin for both brands", () => {
    expect(productionReturnOrigin("GCP")).toBe("https://gulfcoastpalmservices.com");
    expect(productionReturnOrigin("PPS")).toBe("https://gulfcoastpalmservices.com");
    expect(() => productionReturnOrigin("evil.example")).toThrow();
  });
});
describe("attachment redemption", () => {
  it("accepts only the original path before expiry", async () => {
    const originalCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
    try {
      const path = "resumes/11111111-1111-4111-8111-111111111111.pdf";
      const expires = Date.now() + 60000;
      const proof = await signAttachment(path, expires, "isolated-test-only");
      expect(await verifyAttachment(JSON.stringify({ path, expires, proof }), "isolated-test-only")).toBe(path);
      expect(await verifyAttachment(JSON.stringify({ path: path.replace("11111111", "22222222"), expires, proof }), "isolated-test-only")).toBeNull();
      expect(await verifyAttachment(JSON.stringify({ path, expires: Date.now() - 1, proof }), "isolated-test-only")).toBeNull();
      expect(await verifyAttachment("resumes/legacy-unproven.pdf", "isolated-test-only")).toBeNull();
    } finally { Object.defineProperty(globalThis, "crypto", { value: originalCrypto, configurable: true }); }
  });
});
