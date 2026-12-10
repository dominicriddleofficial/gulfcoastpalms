// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isDiscoveryTarget, reachablePages, publicPricingViolations } from "../seo/public-release-policy.mjs";

describe("canonical HTML discovery policy", () => {
  it("walks the homepage's service and resource hubs, including cycles", () => {
    const graph = new Map([["/", ["/services", "/learn"]], ["/services", ["/services/tree-removal", "/"]],
      ["/services/tree-removal", []], ["/learn", ["/learn/palm-tree-trimming-cost-florida"]], ["/learn/palm-tree-trimming-cost-florida", []]]);
    expect([...reachablePages(graph)]).toEqual(["/", "/services", "/learn", "/services/tree-removal", "/learn/palm-tree-trimming-cost-florida"]);
  });
  it("cannot count an orphan's outgoing links or sitemap presence as homepage discovery", () => {
    const graph = new Map([["/", ["/services"]], ["/services", []], ["/services/landscaping-services", ["/"]]]);
    expect(reachablePages(graph).has("/services/landscaping-services")).toBe(false);
  });
  it("does not traverse private, aliases or noindex pages absent from the canonical graph", () => {
    expect([...reachablePages(new Map([["/", ["/platform", "/payments", "/alias"]], ["/services", []]]))]).toEqual(["/"]);
  });
  it.each(["/services/landscaping-services", "/palm-tree-trimming-navarre-fl", "/palm-trees/guides/when-to-trim-palm-trees", "/learn/palm-tree-trimming-cost-florida", "/emergency-palm-service"])("requires established page %s", path => expect(isDiscoveryTarget(path)).toBe(true));
  it.each(["/platform", "/payments", "/preview/cinematic-home", "/careers/gulf-coast-palms", "/referral", "/holiday-lighting", "/thank-you"])("preserves separate journey %s", path => expect(isDiscoveryTarget(path)).toBe(false));
});
describe("public pricing privacy guard", () => {
  it("rejects disclosure patterns without keeping any private price in the test", () => {
    expect(publicPricingViolations("Service minimum applies")).toBe(true);
    expect(publicPricingViolations("Job min. charge")).toBe(true);
    expect(publicPricingViolations("Starting at $" + "999")).toBe(true);
  });
  it("permits property-specific factors and a species-specific specimen range", () => {
    expect(publicPricingViolations("Species, height, access, trunk finish and disposal inform the written scope.")).toBe(false);
    expect(publicPricingViolations("Specimen range $350–$500; property-specific installation quote.")).toBe(false);
  });
});