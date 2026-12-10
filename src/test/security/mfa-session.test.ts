// @vitest-environment node
import { expect, it } from "vitest";
import { verifiedSessionMeetsMfa } from "../../../supabase/functions/_shared/security-policy";

const uid = "synthetic-user";
const user = { id: uid, factors: [{ status: "verified" }] };
const token = (sub: string, aal: string) => ["test", Buffer.from(JSON.stringify({ sub, aal })).toString("base64url"), "fixture"].join(".");
it("checks assurance and subject for the same user returned by Auth", () => {
  expect(verifiedSessionMeetsMfa(user,token(uid,"aal1"))).toBe(false);
  expect(verifiedSessionMeetsMfa(user,token("another-fixture","aal2"))).toBe(false);
  expect(verifiedSessionMeetsMfa(user,"invalid")).toBe(false);
  expect(verifiedSessionMeetsMfa(user,token(uid,"aal2"))).toBe(true);
  expect(verifiedSessionMeetsMfa({ id:uid, factors:[] },token(uid,"aal1"))).toBe(true);
});
