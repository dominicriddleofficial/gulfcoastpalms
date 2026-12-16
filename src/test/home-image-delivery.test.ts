import { describe, expect, it } from "vitest";
import { cinematicPortraitPoster, cinematicPoster } from "../data/cinematicHero";
import { homeHeroPreload, homeImagePreloadPlugin } from "../../scripts/homeImagePreload";
import { existsSync, readFileSync } from "node:fs";

describe("homepage image delivery", () => {
  it("uses the exact mobile and desktop sources from the cinematic hero", () => {
    const markup = homeHeroPreload();
    expect(markup).toContain(`imagesrcset="${cinematicPortraitPoster.avif}"`);
    expect(markup).toContain(`imagesrcset="${cinematicPoster.avif}"`);
    expect(markup.match(/rel="preload"/g)).toHaveLength(2);
    expect(markup.match(/type="image\/avif"/g)).toHaveLength(2);
    expect(markup.match(/imagesizes="100vw"/g)).toHaveLength(2);
    expect(markup).not.toMatch(/hero-palms|\.mp4|\.webp|\.jpg/);
  });

  it("has files for every candidate and fallback format", () => {
    for (const poster of [cinematicPortraitPoster, cinematicPoster]) {
      for (const format of ["avif", "webp", "jpg"] as const) {
        for (const item of poster[format].split(", ")) {
          const [path, size] = item.split(" ");
          expect(existsSync("public" + path), path).toBe(true);
          expect(size).toMatch(/^\d+w$/);
        }
      }
    }
  });

  it("activates mutually exclusive poster hints on home only, never on a fallback URL", () => {
    for (const pathname of ["/", "/platform", "/platform/crew", "/preview/cinematic-home", "/services", "/unknown"]) {
      const page = document.implementation.createHTMLDocument();
      page.head.innerHTML = homeHeroPreload();
      const links = Array.from(page.querySelectorAll("link"));
      expect(links.map(link => link.media)).toEqual(["not all", "not all"]);
      const script = page.querySelector("script")?.textContent ?? "";
      new Function("location", "document", script)({ pathname }, page);
      expect(links.map(link => link.media)).toEqual(pathname === "/"
        ? ["(max-width: 767px)", "(min-width: 768px)"]
        : ["not all", "not all"]);
    }
  });

  it("retains staff hints while not declaring unconditional staff modulepreloads", () => {
    const source = readFileSync("vite.config.ts", "utf8");
    expect(source).toContain('link.rel="modulepreload"');
    expect(source).toContain("location.pathname");
    expect(source).not.toContain('`<link rel="modulepreload" crossorigin href="/${file}">`');
    expect(source).toContain('fileName: "asset-manifest.json"');
  });

  it("places both responsive hints immediately after the viewport", async () => {
    const hook = homeImagePreloadPlugin().transformIndexHtml;
    if (!hook || typeof hook === "function") throw new Error("Missing post-HTML hook");
    const result = await Reflect.apply(hook.handler, {}, ['<head><meta name="viewport" content="width=device-width"></head>']);
    expect(String(result)).toContain('content="width=device-width">\n<link data-gcp-home-hero');
  });
});
