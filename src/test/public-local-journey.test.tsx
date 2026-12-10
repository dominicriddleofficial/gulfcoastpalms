import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { HelmetProvider } from "react-helmet-async";
import PalmTreeCost from "@/pages/PalmTreeCost";
import Gallery from "@/pages/Gallery";
import LearnArticle from "@/pages/learn/LearnArticle";
import PalmTypePage from "@/pages/PalmTypePage";
import Quote from "@/pages/Quote";
import { submitLead } from "@/lib/submit-lead";
import { workPhotos } from "@/data/workGallery";
import { locations } from "@/data/locations";
import { articles } from "@/data/learnArticles";
import { buildStaticContent } from "@/seo/staticContent";
import { buildRouteJsonLd } from "@/seo/jsonLd";
import { getRouteMeta } from "@/seo/routeMeta";
import { pricingContent } from "@/data/marketingJourney";
vi.mock("@/components/Layout", () => ({ default: ({children}: {children: ReactNode}) => <>{children}</> }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/lib/analytics", () => ({trackEvent: vi.fn()}));
vi.mock("@/lib/submit-lead", () => ({submitLead: vi.fn()}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.mocked(submitLead).mockResolvedValue({success: true});
});
afterEach(cleanup);
function app(path: string) {
  return render(<HelmetProvider><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/palm-tree-cost" element={<PalmTreeCost />} />
    <Route path="/gallery" element={<Gallery />} />
    <Route path="/learn/:slug" element={<LearnArticle />} />
    <Route path="/palm-trees/:slug" element={<PalmTypePage />} />
    <Route path="/quote" element={<Quote />} />
    <Route path="/thank-you" element={<output data-testid="success" />} />
  </Routes></MemoryRouter></HelmetProvider>);
}
describe("public local lead journey", () => {
  it.each(["/palm-tree-cost", "/gallery", "/learn/palm-tree-trimming-cost-florida", "/palm-trees/mule-palm"])("takes %s to a quote and submits only to a mock", async path => {
    app(path);
    const link = document.querySelector<HTMLAnchorElement>('a[href="/quote"]');
    expect(link).not.toBeNull();
    if (!link) throw new Error("Missing estimate route");
    fireEvent.click(link);
    fireEvent.change(screen.getByLabelText(/Name/), {target: {value: "Synthetic Public Request"}});
    fireEvent.change(screen.getByLabelText(/^Phone/), {target: {value: "8505550101"}});
    fireEvent.change(screen.getByLabelText("Service Needed"), {target: {value: "Palm Tree Trimming"}});
    fireEvent.change(screen.getByLabelText("Service Area"), {target: {value: "Navarre, FL"}});
    fireEvent.change(screen.getByLabelText("Tell us about your trees or palms"), {target: {value: "Two palms; quote crown care separately from haul-away."}});
    fireEvent.click(screen.getByRole("button", {name: "Request My Free Quote"}));
    await waitFor(() => expect(screen.getByTestId("success")).toBeInTheDocument());
    expect(submitLead).toHaveBeenCalledTimes(1);
    expect(submitLead).toHaveBeenCalledWith(expect.objectContaining({service: "Palm Tree Trimming", location: "Navarre, FL", message: "Two palms; quote crown care separately from haul-away."}));
  });
  it("keeps a failed mocked request editable instead of losing the lead", async () => {
    vi.mocked(submitLead).mockResolvedValue({success: false, error: "Synthetic failure"});
    app("/quote");
    fireEvent.change(screen.getByLabelText(/Name/), {target: {value: "Synthetic retry"}});
    fireEvent.change(screen.getByLabelText(/^Phone/), {target: {value: "8505550101"}});
    fireEvent.click(screen.getByRole("button", {name: "Request My Free Quote"}));
    await waitFor(() => expect(submitLead).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", {name: "Request My Free Quote"})).toBeEnabled());
    expect(screen.getByLabelText(/Name/)).toHaveValue("Synthetic retry");
  });
  it("uses eleven unique existing image assets, without reusing a photo as another result", () => {
    app("/gallery");
    expect(workPhotos).toHaveLength(11);
    expect(new Set(workPhotos.map(p => p.src)).size).toBe(11);
    expect(screen.getAllByRole("img").map(img => img.getAttribute("src"))).toEqual(workPhotos.map(p => p.src));
    expect(buildStaticContent()["/gallery"].blocks.flatMap(b => b.images ?? [])).toEqual(workPhotos);
    expect(buildRouteJsonLd()["/gallery"].map(s => s["@type"])).toEqual(["CollectionPage"]);
  });
  it("retains separate self-canonical educational and quote-scope routes", () => {
    expect(getRouteMeta("/palm-tree-cost")?.canonical).toBe("https://gulfcoastpalmservices.com/palm-tree-cost");
    expect(getRouteMeta("/learn/palm-tree-trimming-cost-florida")?.canonical).toBe("https://gulfcoastpalmservices.com/learn/palm-tree-trimming-cost-florida");
    expect(buildStaticContent()["/palm-tree-cost"].blocks.slice(0,-1)).toEqual(pricingContent.blocks);
  });
  it("gives every existing city, species and educational route a crawlable estimate/service-area journey", () => {
    const pages = buildStaticContent();
    const paths = [...locations.map(l => `/${l.slug}`), ...articles.map(a => `/learn/${a.slug}`), "/palm-trees/mule-palm"];
    for (const path of paths) {
      const links = pages[path].blocks.flatMap(b => b.links ?? []).map(l => l.href);
      expect(links).toContain("/quote");
      expect(links).toContain("/service-areas");
      expect(links).toContain("/services/palm-tree-trimming");
      expect(links).toContain("/palm-tree-cost");
    }
  });
});
