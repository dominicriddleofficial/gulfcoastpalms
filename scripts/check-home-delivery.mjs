#!/usr/bin/env node
/** Post-build assertions on shipped HTML, not source-only preload assumptions. */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const html = await fs.readFile(path.join(root, "index.html"), "utf8");
const hints = html.match(/<link\b[^>]*data-gcp-home-hero[^>]*>/g) ?? [];
if (hints.length !== 1) throw new Error("Homepage must declare exactly one hero preload");
const hint = hints[0];
for (const flag of ['as="image"', 'imagesizes="100vw"', 'fetchpriority="high"', 'media="not all"']) {
  if (!hint.includes(flag)) throw new Error(`Missing hero preload flag: ${flag}`);
}
if (!html.includes('data-gcp-home-hero-enable')) throw new Error("Missing homepage-only image activation");
if (html.indexOf('data-gcp-home-hero') < html.indexOf('name="viewport"')) throw new Error("Hero responsive preload precedes viewport");
if (/<link[^>]*rel="modulepreload"[^>]*Platform(?:Dashboard|Layout)-/.test(html)) throw new Error("Unconditional staff preload on homepage");
if (!html.includes('data-gcp-platform-preload')) throw new Error("Missing platform-only cold-start hints");
const manifest = JSON.parse(await fs.readFile(path.join(root, "asset-manifest.json"), "utf8"));
if (!manifest.platform.some((url) => url.includes("PlatformDashboard-")) || !manifest.platform.some((url) => url.includes("PlatformLayout-"))) throw new Error("Missing staff precache assets");
const urls = (hint.match(/imagesrcset="([^"]*)"/)?.[1] ?? hint.match(/href="([^"]*)"/)?.[1] ?? "").split(",").map((value) => value.trim().split(/\s+/)[0]);
for (const url of urls) {
  if (url.startsWith("/assets/")) await fs.access(path.join(root, url));
}
const quote = await fs.readFile(path.join(root, "quote/index.html"), "utf8");
if (!quote.includes('data-gcp-page="/quote"') || !quote.includes('name="phone"') || !quote.includes('method="post"') || !quote.includes('data-gcp-first-view')) throw new Error("The initial quote must include the styled form");
if (/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com/i.test(quote)) throw new Error("External font request in the quote document");
for (const slug of ["palm-tree-trimming-navarre-fl", "services/tree-removal"]) {
  const initial = await fs.readFile(path.join(root, slug, "index.html"), "utf8");
  if (!initial.includes(`data-gcp-page="/${slug}"`) || !initial.includes('data-gcp-first-view')) throw new Error("Missing rendered first view: " + slug);
}
if (hint.includes("image/avif") && (!html.includes('type="image/avif"') || !/data-img-srcset="[^"]+\.webp \d+w/i.test(html))) throw new Error("The smaller hero must retain its WebP fallback");
const species = await fs.readFile(path.join(root, "palm-trees/mule-palm/index.html"), "utf8");
if (!species.includes('data-gcp-page="/palm-trees/mule-palm"')) throw new Error("The species guide should render before JavaScript");
const thumbnails = [...species.matchAll(/<source\b[^>]*type="image\/avif"[^>]*srcset="([^"]+)"/gi)];
if (thumbnails.length !== 4) throw new Error("Missing related-palm photographs");
for (const [, set] of thumbnails) {
  if (!set.includes(" 160w")) throw new Error("Missing small species thumbnail");
  for (const row of set.split(",")) await fs.access(path.join(root, row.trim().split(/\s+/)[0]));
}
let cityPages = 0;
let pages = 0;
async function inspect(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await inspect(file);
    else if (entry.name === "index.html" && file !== path.join(root, "index.html")) {
      const body = await fs.readFile(file, "utf8");
      if (body.includes('data-gcp-home-hero')) throw new Error(`Homepage image hint leaked into ${file}`);
      if (/<link[^>]*rel="modulepreload"[^>]*Platform(?:Dashboard|Layout)-/.test(body)) throw new Error(`Staff preload leaked into ${file}`);
      if (/^palm-tree-trimming-[a-z0-9-]+-fl$/.test(path.basename(path.dirname(file)))) {
        const candidateSet = body.match(/data-gcp-city-photo[^>]*imagesrcset="([^"]+)"/i)?.[1];
        const pictureSet = body.match(/<source\b[^>]*type="image\/avif"[^>]*srcset="([^"]+)"/i)?.[1];
        if (!candidateSet || candidateSet !== pictureSet) throw new Error("City preload does not match its hero: " + file);
        for (const candidate of candidateSet.split(",")) await fs.access(path.join(root, candidate.trim().split(/\s+/)[0]));
        cityPages++;
      } else if (body.includes("data-gcp-city-photo")) throw new Error("City photo leaked into " + file);
      pages++;
    }
  }
}
await inspect(root);
if (cityPages !== 14 || html.includes("data-gcp-city-photo")) throw new Error("Incorrect city hero coverage");
console.log(`[home-delivery] PASS: one responsive hero hint (${urls.length} candidates), ${pages} other route documents without homepage/staff preload leakage; platform manifest retained`);