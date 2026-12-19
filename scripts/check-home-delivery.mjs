#!/usr/bin/env node
/** Post-build assertions on shipped HTML, not source-only preload assumptions. */
import fs from "node:fs/promises";
import { JSDOM } from "jsdom";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const html = await fs.readFile(path.join(root, "index.html"), "utf8");
const homepage = new JSDOM(html);
const { document } = homepage.window;
// Rollup can move a shared preload helper into a manual PDF chunk, which
// would make every public visit load the export engine before any download.
for (const tag of document.querySelectorAll('link[rel="modulepreload"]')) {
  if (/\/(?:pdf-|html2pdf-|jspdf-)/i.test(tag.getAttribute("href") ?? "")) {
    throw new Error("PDF export must stay off the initial page load");
  }
}
const hints = Array.from(document.querySelectorAll('link[data-gcp-home-hero]'));
const picture = document.querySelector('[data-gcp-page="/"] .cine-hero picture');
if (!picture || !document.querySelector('style[data-gcp-first-view]')?.textContent.includes('.cine-hero')) throw new Error("Missing cinematic first view");
if (hints.length !== 2 || document.querySelectorAll('link[rel="preload"][as="image"]').length !== 2) throw new Error("Expected one homepage hero preload per orientation");
if (document.querySelector('[data-gcp-page="/"] :is(source,img):is([src],[srcset])')) throw new Error("Unconditional public image on private fallback");
for (const [index, media] of ["(max-width: 767px)", "(min-width: 768px)"].entries()) {
  const hint = hints[index];
  const devices = index === 0 ? `[media="${media}"]` : ':not([media])';
  const srcset = picture.querySelector(`source${devices}[type="image/avif"]`)?.getAttribute("data-img-srcset");
  if (!srcset || hint.getAttribute("imagesrcset") !== srcset || hint.getAttribute("data-gcp-home-hero") !== media)
    throw new Error("Homepage hint disagrees with the matching picture source: " + media);
  if (!hint.matches('[as="image"][imagesizes="100vw"][type="image/avif"][fetchpriority="high"][media="not all"]'))
    throw new Error("Missing hero preload flags: " + media);
  if (!picture.querySelector(`source${devices}[type="image/webp"][data-img-srcset]`)) throw new Error("Missing WebP fallback: " + media);
}
if (!html.includes('data-gcp-home-hero-enable')) throw new Error("Missing homepage-only image activation");
if (html.indexOf('data-gcp-home-hero') < html.indexOf('name="viewport"')) throw new Error("Hero responsive preload precedes viewport");
if (/<link[^>]*rel="modulepreload"[^>]*Platform(?:Dashboard|Layout)-/.test(html)) throw new Error("Unconditional staff preload on homepage");
if (!html.includes('data-gcp-platform-preload')) throw new Error("Missing platform-only cold-start hints");
const manifest = JSON.parse(await fs.readFile(path.join(root, "asset-manifest.json"), "utf8"));
if (!manifest.platform.some((url) => url.includes("PlatformDashboard-")) || !manifest.platform.some((url) => url.includes("PlatformLayout-"))) throw new Error("Missing staff precache assets");
const urls = [...picture.querySelectorAll("[data-img-srcset]")].flatMap(node =>
  node.getAttribute("data-img-srcset").split(",").map(value => value.trim().split(/\s+/)[0]));
if (!urls.length) throw new Error("Missing responsive posters");
for (const url of urls) await fs.access(path.join(root, url));
homepage.window.close();
const quote = await fs.readFile(path.join(root, "quote/index.html"), "utf8");
if (!quote.includes('data-gcp-page="/quote"') || !quote.includes('name="phone"') || !quote.includes('method="post"') || !quote.includes('data-gcp-first-view')) throw new Error("The initial quote must include the styled form");
if (/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com/i.test(quote)) throw new Error("External font request in the quote document");
for (const slug of ["palm-tree-trimming-navarre-fl", "services/tree-removal"]) {
  const initial = await fs.readFile(path.join(root, slug, "index.html"), "utf8");
  if (!initial.includes(`data-gcp-page="/${slug}"`) || !initial.includes('data-gcp-first-view')) throw new Error("Missing rendered first view: " + slug);
}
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
console.log(`[home-delivery] PASS: responsive cinematic hero hints (${urls.length} candidates), ${pages} other route documents without homepage/staff preload leakage; platform manifest retained`);