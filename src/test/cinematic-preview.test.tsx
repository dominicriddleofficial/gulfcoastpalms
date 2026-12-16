import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { buildRouteMeta, rawRoutes } from "@/seo/routes.data.mjs";
import { isTrackablePath } from "@/lib/analytics";
import { chapterAt, cinematicChapters, cinematicMedia, cinematicServices } from "@/data/cinematicHero";
import CinematicHero from "@/components/cinematic/CinematicHero";

describe("cinematic homepage preview", () => {
  it("is noindex, canonical to / and left out of the sitemap", () => {
    const m = buildRouteMeta().find((r) => r.path === "/preview/cinematic-home");
    expect(m?.noindex).toBe(true);
    expect(m?.canonical).toBe("https://gulfcoastpalmservices.com/");
    const indexable = rawRoutes.filter((r) => r.noindex !== true).map((r) => r.path);
    expect(indexable).not.toContain("/preview/cinematic-home");
  });

  it("leaves the homepage metadata unchanged", () => {
    const home = buildRouteMeta().find((r) => r.path === "/");
    expect(home?.title).toBe("Gulf Coast Palms | Tree Services & Palm Care on the Emerald Coast");
    expect(home?.canonical).toBe("https://gulfcoastpalmservices.com/");
    expect(home?.noindex).toBe(false);
  });

  it("is not tracked by site analytics", () => {
    expect(isTrackablePath("/preview/cinematic-home")).toBe(false);
    expect(isTrackablePath("/")).toBe(true);
  });

  it("routes the two services to the existing quote form values", () => {
    expect(cinematicServices.map((s) => s.quoteHref)).toEqual([
      "/quote?service=Tree+Removal&source=hero_cinematic_tree",
      "/quote?service=Palm+Tree+Trimming&source=hero_cinematic_palm",
    ]);
  });

  it("cues chapters from media time", () => {
    const ch = [{ id: "a", start: 0 }, { id: "b", start: 4 }, { id: "c", start: 9 }];
    expect(chapterAt(0, ch)).toBe("a");
    expect(chapterAt(4.01, ch)).toBe("b");
    expect(chapterAt(30, ch)).toBe("c");
  });

  it("shows the real heading and no play control while there is no film", () => {
    render(<MemoryRouter><CinematicHero media={{}} /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tree Removal & Palm Tree Trimming");
    expect(screen.queryByRole("button", { name: /play film/i })).toBeNull();
    expect(screen.getByText(/coastal flyover/i)).toBeTruthy();
  });

  it("uses the reviewed chapter starts on one shared timeline", () => {
    expect(cinematicChapters.map((c) => [c.id, c.start])).toEqual([
      ["canopy", 0], ["shore", 3.5],
    ]);
    expect(chapterAt(3.49)).toBe("canopy");
    expect(chapterAt(3.5)).toBe("shore");
    expect(chapterAt(7)).toBe("shore");
  });

  it("has exactly one film per device and the corrected service wording", () => {
    expect(cinematicMedia.mobile?.mp4).toMatch(/coast-portrait\.mp4$/);
    expect(cinematicMedia.desktop?.mp4).toMatch(/coast\.mp4$/);
    const copy = cinematicServices.map((s) => s.detail).join(" ");
    expect(copy).not.toMatch(/storm/i);
    expect(cinematicServices.map((s) => s.detail)).toEqual([
      "Tree removal planned around your property.",
      "Careful trimming for a clean, natural canopy.",
    ]);
  });

  it("offers a real Play control when a film exists but autoplay has not started", () => {
    render(<MemoryRouter><CinematicHero /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /play film/i })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /free quote/i }).length).toBeGreaterThan(0);
  });

  it("does not mount the film until the poster has been decoded", async () => {
    let release = () => {};
    const decode = vi.fn(() => new Promise<void>((r) => { release = r; }));
    const orig = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = decode;
    const fetchFilm = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("film"));
    const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:hero");
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    try {
      const { container } = render(<MemoryRouter><CinematicHero media={{ mobile: { mp4: "/m.mp4" }, desktop: { mp4: "/d.mp4" } }} /></MemoryRouter>);
      const img = container.querySelector("img.cine-frame") as HTMLImageElement;
      fireEvent.load(img);
      expect(decode).toHaveBeenCalled();
      expect(screen.queryByTestId("cinematic-video")).toBeNull();
      expect(fetchFilm).not.toHaveBeenCalled();
      await act(async () => { release(); await Promise.resolve(); await Promise.resolve(); });
      expect(fetchFilm).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("cinematic-video")).toHaveAttribute("src", "blob:hero");
    } finally {
      play.mockRestore();
      create.mockRestore();
      fetchFilm.mockRestore();
      HTMLImageElement.prototype.decode = orig;
    }
  });
});
