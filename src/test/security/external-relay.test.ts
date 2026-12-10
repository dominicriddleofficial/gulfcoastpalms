// @vitest-environment node
import { describe, expect, it } from "vitest";
import { relayCredential, relayShortcode, RELAY_BUSINESSES } from "../../../supabase/functions/_shared/external-lead-contract";
const key="synthetic-partner-credential";
describe("incumbent cross-project relay credential contracts",()=>{
 it("accepts header-only PPS relay",async()=>expect(await relayCredential(key,undefined,key,"PPS")).toBe(true));
 it("accepts matching header/body PPS relay",async()=>expect(await relayCredential(key,key,key,"PPS")).toBe(true));
 it("accepts confirmed legacy PPS body-only relay",async()=>expect(await relayCredential(null,key,key,"PPS")).toBe(true));
 it("rejects conflicting dual encoding",async()=>expect(await relayCredential(key,"different",key,"PPS")).toBe(false));
 it("never falls back from an invalid or empty supplied header",async()=>{expect(await relayCredential("wrong",key,key,"PPS")).toBe(false);expect(await relayCredential("",key,key,"PPS")).toBe(false);});
 it("rejects legacy body-only requests from unconfirmed partners",async()=>expect(await relayCredential(null,key,key,"GCP")).toBe(false));
 it("preserves the existing fixed GCP header scope",async()=>expect(await relayCredential(key,undefined,key,"GCP")).toBe(true));
 it("normalizes only exact known shortcodes, not patterns",()=>{expect(relayShortcode(" pPs ")).toBe("PPS");for(const s of ["%","PPS%","GCP_","PPS-extra",""])expect(relayShortcode(s)).toBeNull();expect(RELAY_BUSINESSES.PPS).toBe("b0000000-0000-0000-0000-000000000002");});
 it("rejects missing credentials or missing server configuration",async()=>{expect(await relayCredential(null,undefined,key,"PPS")).toBe(false);expect(await relayCredential(key,key,"","PPS")).toBe(false);});
});
