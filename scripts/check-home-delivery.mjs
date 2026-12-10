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
let pages = 0;
async function inspect(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await inspect(file);
    else if (entry.name === "index.html" && file !== path.join(root, "index.html")) {
      const body = await fs.readFile(file, "utf8");
      if (body.includes('data-gcp-home-hero')) throw new Error(`Homepage image hint leaked into ${file}`);
      if (/<link[^>]*rel="modulepreload"[^>]*Platform(?:Dashboard|Layout)-/.test(body)) throw new Error(`Staff preload leaked into ${file}`);
      pages++;
    }
  }
}
await inspect(root);
console.log(`[home-delivery] PASS: one responsive hero hint (${urls.length} candidates), ${pages} other route documents without homepage/staff preload leakage; platform manifest retained`);