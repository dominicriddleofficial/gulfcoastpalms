import { describe, expect, it } from "vitest";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { careerApplicationSchema, leadFormSchema, emergencyFormSchema } from "../../lib/validation";

describe("patched validation compatibility", () => {
  it("keeps lead sanitization and optional contact fields", () => {
    expect(leadFormSchema.parse({ name: "<b>Synthetic Visitor</b>", phone: "", email: "" })).toMatchObject({ name: "Synthetic Visitor", phone: "", email: "" });
    const invalid = leadFormSchema.safeParse({ name: "X", email: "invalid" });
    expect(invalid.success).toBe(false);
    if (!invalid.success) expect(invalid.error.issues.map((issue) => issue.path[0])).toEqual(expect.arrayContaining(["name", "email"]));
  });
  it("preserves career acknowledgment and required emergency contact", () => {
    expect(careerApplicationSchema.safeParse({ full_name: "Synthetic Applicant", phone: "8505550100", acknowledged: false }).success).toBe(false);
    expect(careerApplicationSchema.safeParse({ full_name: "Synthetic Applicant", phone: "8505550100", acknowledged: true }).success).toBe(true);
    expect(emergencyFormSchema.safeParse({ name: "Synthetic Visitor", phone: "", address: "123 Test Lane" }).success).toBe(false);
  });
  it("supports the React Hook Form resolver with transformed v4 schemas", async () => {
    const schema = z.object({ name: z.string().trim().min(2), email: z.string().email() });
    const resolver = zodResolver(schema);
    const options = { fields: {}, shouldUseNativeValidation: false };
    const good = await resolver({ name: " Synthetic ", email: "fixture@example.invalid" }, undefined, options);
    expect(good).toEqual({ errors: {}, values: { name: "Synthetic", email: "fixture@example.invalid" } });
    const bad = await resolver({ name: "X", email: "invalid" }, undefined, options);
    expect(bad.errors).toHaveProperty("email");
    expect(bad.values).toEqual({});
  });
});