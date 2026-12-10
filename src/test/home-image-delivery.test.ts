import { describe, expect, it } from "vitest";
import { heroDelivery, parseHeroCandidates } from "../data/heroDelivery";
import { homeHeroPreload, homeImagePreloadPlugin } from "../../scripts/homeImagePreload";
import type { OutputBundle } from "rollup";
import { readFileSync } from "node:fs";


const candidates = [480, 640, 960, 1280, 1600, 1920].map((width) => ({ src: `/assets/hero-${width}.webp`, width }));
describe("homepage image delivery", () => {
  it("matches the exact default responsive candidates in runtime and preload", () => {
    const hero = heroDelivery(candidates);
    expect(hero.src).toBe("/assets/hero-1280.webp");
    expect(parseHeroCandidates(hero.srcSet ?? "")).toEqual(candidates);
    const markup = homeHeroPreload(candidates);
    expect(markup).toContain(`imagesrcset="${hero.srcSet}"`);
    expect(markup).toContain('imagesizes="100vw"');
    expect(markup.match(/rel="preload"/g)).toHaveLength(1);
    expect(markup).not.toContain("image/avif");
  });
  it("preloads only the AVIF set selected by modern browsers", () => {
    const avif = candidates.map(image => ({ ...image, src: image.src.replace(".webp", ".avif") }));
    const markup = homeHeroPreload(avif);
    expect(markup).toContain('type="image/avif"');
    expect(markup).toContain(heroDelivery(avif).srcSet);
    expect(markup).not.toContain(".webp");
  });
  it("uses the configured replacement without requesting the default image", () => {
    const override = "https://images.example.com/owner-hero.jpg?version=2&quality=80";
    expect(heroDelivery(candidates, override)).toEqual({ src: override, srcSet: undefined, sizes: "100vw" });
    const markup = homeHeroPreload(candidates, override);
    expect(markup).toContain("version=2&amp;quality=80");
    expect(markup).not.toContain("imagesrcset=");
    expect(markup).not.toContain("/assets/hero-");
  });
  it("enables the hero preload only on the actual homepage, not a staff fallback", () => {
    const markup = homeHeroPreload(candidates);
    for (const pathname of ["/", "/platform", "/platform/crew", "/preview/cinematic-home", "/services"]) {
      document.head.innerHTML = markup;
      const script = document.querySelector("script")?.textContent ?? "";
      new Function("location", "document", script)({ pathname }, document);
      expect(document.querySelector("link")?.media).toBe(pathname === "/" ? "all" : "not all");
    }
  });
  it("retains staff hints while not declaring unconditional staff modulepreloads", () => {
    const source = readFileSync("vite.config.ts", "utf8");
    expect(source).toContain('link.rel="modulepreload"');
    expect(source).toContain("location.pathname");
    expect(source).not.toContain('`<link rel="modulepreload" crossorigin href="/${file}">`');
    expect(source).toContain('fileName: "asset-manifest.json"');
  });
  it("preloads the homepage's exact emitted set even when another route encodes the same width", async () => {
    const runtimeSet = "/assets/hero-palms-480-abc.webp 480w, /assets/hero-palms-1280-abc.webp 1280w";
    const bundle = {
      "assets/home.js": {
        type: "chunk", modules: { "/src/data/assets.ts": {} }, code: JSON.stringify(runtimeSet),
      },
      "assets/about.js": {
        type: "chunk", modules: { "/src/pages/About.tsx": {} }, code: '"/assets/hero-palms-1280-about.webp"',
      },
      ...Object.fromEntries([
        "assets/hero-palms-480-abc.webp", "assets/hero-palms-1280-abc.webp", "assets/hero-palms-1280-about.webp",
      ].map((fileName) => [fileName, { type: "asset", fileName }])),
    } as unknown as OutputBundle;
    const plugin = homeImagePreloadPlugin();
    const hook = plugin.transformIndexHtml;
    if (!hook || typeof hook === "function") throw new Error("Missing post-HTML hook");
    const handler = hook.handler;
    const result: unknown = await Reflect.apply(handler, {}, ['<head><meta name="viewport" content="width=device-width"></head>', { path: "/index.html", filename: "index.html", bundle }]);
    expect(result).toContain('href="/assets/hero-palms-1280-abc.webp"');
    expect(result).toContain('imagesrcset="/assets/hero-palms-480-abc.webp 480w, /assets/hero-palms-1280-abc.webp 1280w"');
    expect(result).not.toContain('1280-about');
    expect(String(result).indexOf('data-gcp-home-hero')).toBeGreaterThan(String(result).indexOf('name="viewport"'));
  });
});