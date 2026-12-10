#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { JSDOM } from "jsdom";
import { rawRoutes, buildRouteMeta, SITE_ORIGIN } from "../src/seo/routes.data.mjs";
import { isDiscoveryTarget, reachablePages, publicPricingViolations } from "../src/seo/public-release-policy.mjs";

const routes = buildRouteMeta();
const knownPaths = new Set(routes.map((route) => route.path));
const sitemap = new JSDOM(await fs.readFile("dist/sitemap.xml", "utf8"), { contentType: "text/xml" });
const urls = [...sitemap.window.document.querySelectorAll("loc")].map((node) => node.textContent);
const expected = rawRoutes.filter((r) => !r.noindex && (!r.canonicalPath || r.canonicalPath === r.path)).map((r) => `${SITE_ORIGIN}${r.path}`);
assert.deepEqual(urls.sort(), expected.sort(), "Sitemap must contain exactly the canonical, indexable pages");
assert.equal(urls.length, new Set(urls).size, "Duplicate sitemap URLs");
assert.ok(urls.every(url => !/^\/(platform|admin|portal|pay|q|employee)(\/|$)/.test(new URL(url).pathname)), "Private URL in sitemap");
const robots = await fs.readFile("dist/robots.txt", "utf8");
assert.ok(!/^Disallow:\s*\/\s*$/m.test(robots), "Public site blocked by robots");
assert.ok(robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`), "Missing production sitemap directive");
let internalLinks = 0;
let schemas = 0;
const canonicalPaths = new Set(expected.map(url => new URL(url).pathname));
const graph = new Map();
let pricingPages = 0;

for (const route of routes) {
  const filename = route.path === "/" ? "dist/index.html" : `dist${route.path}/index.html`;
  const dom = new JSDOM(await fs.readFile(filename, "utf8"));
  const doc = dom.window.document;
  const one = (selector) => {
    assert.equal(doc.querySelectorAll(selector).length, 1, `${route.path}: expected one ${selector}`);
    return doc.querySelector(selector);
  };
  assert.equal(one("title").textContent, route.title);
  assert.equal(one('meta[name="description"]').content, route.description);
  assert.equal(one('meta[property="og:title"]').content, route.title);
  assert.equal(one('meta[property="og:description"]').content, route.description);
  assert.equal(one('meta[name="twitter:title"]').content, route.title);
  assert.equal(one('meta[name="robots"]').content.includes("noindex"), route.noindex);
  if (route.path.startsWith("/services/")) {
    const firstSections = [...doc.querySelectorAll("main section")].slice(0, 2);
    assert.equal(firstSections.length, 2, route.path + ": missing service introduction");
    for (const section of firstSections) {
      assert.ok(section.querySelector("p"), route.path + ": missing initial service text");
      assert.ok(![section, ...section.querySelectorAll("[style]")].some(node => node.style.opacity === "0"), route.path + ": hidden first-view content");
    }
  }
  assert.ok(one("h1").textContent.trim(), `${route.path}: empty heading`);
  assert.ok(doc.querySelector("#seo-static-content")?.textContent.trim().length > 100, `${route.path}: empty initial body`);
  assert.ok(doc.querySelector('#seo-static-content a[href="/quote"]'), `${route.path}: missing crawlable quote link`);
  assert.ok(!doc.body.textContent.includes("[PRICE]"), `${route.path}: placeholder price`);
  // Careers contain pay rates, not customer service pricing; don't alter that separate journey.
  if (!route.path.startsWith("/careers/")) {
    const publicText = [doc.querySelector("#seo-static-content")?.textContent ?? "", doc.title,
      ...[...doc.querySelectorAll("meta[content]")].map(tag => tag.content),
      ...[...doc.querySelectorAll('script[type="application/ld+json"]')].map(tag => tag.textContent)].join(" ");
    assert.ok(!publicPricingViolations(publicText), `${route.path}: public pricing privacy violation`);
    pricingPages++;
  }
  if (canonicalPaths.has(route.path)) graph.set(route.path, [...doc.querySelectorAll('a[href]')]
    .filter(link => !(link.getAttribute("rel") || "").split(/\s+/).includes("nofollow"))
    .map(link => new URL(link.getAttribute("href"), `${SITE_ORIGIN}${route.path}`))
    .filter(url => url.origin === SITE_ORIGIN && canonicalPaths.has(url.pathname))
    .map(url => url.pathname));
  if (route.noindex && route.keepCanonical) {
    assert.equal(one('link[rel="canonical"]').getAttribute("href"), route.canonical);
    assert.equal(doc.querySelectorAll('script[type="application/ld+json"]').length, 0);
  } else if (route.noindex) {
    assert.equal(doc.querySelectorAll('link[rel="canonical"]').length, 0);
    assert.equal(doc.querySelectorAll('script[type="application/ld+json"]').length, 0);
  } else {
    assert.equal(one('link[rel="canonical"]').getAttribute("href"), route.canonical);
    assert.equal(one('meta[property="og:url"]').content, route.canonical);
  }
  for (const link of doc.querySelectorAll('#seo-static-content a[href^="/"]')) {
    internalLinks++;
    const path = new URL(link.getAttribute("href"), SITE_ORIGIN).pathname;
    assert.ok(knownPaths.has(path), `${route.path}: broken internal link ${path}`);
  }
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    schemas++;
    const data = JSON.parse(script.textContent);
    if (data["@type"] === "HomeAndConstructionBusiness") {
      assert.equal(data["@id"], `${SITE_ORIGIN}/#business`);
      assert.ok(!data.aggregateRating && !data.geo && !data.openingHoursSpecification);
    }
    if (data["@type"] === "BreadcrumbList") {
      for (const item of data.itemListElement) {
        assert.ok(knownPaths.has(new URL(item.item).pathname), `${route.path}: nonexistent breadcrumb ${item.item}`);
      }
    }
  }
  if (route.path === "/gallery") {
    const images = [...doc.querySelectorAll('#seo-static-content figure img')];
    assert.equal(images.length, 11, "Gallery must expose each individual photo in initial HTML");
    assert.equal(new Set(images.map(image => image.getAttribute("src"))).size, 11, "Gallery repeats a work photo");
    for (const image of images) {
      assert.ok(image.alt && Number(image.width) > 0 && Number(image.height) > 0, "Gallery image missing description or dimensions");
      await fs.access(`dist${image.getAttribute("src")}`);
    }
  }
  dom.window.close();
}

const reachable = reachablePages(graph);
const discoveryTargets = [...canonicalPaths].filter(isDiscoveryTarget);
const orphans = discoveryTargets.filter(path => !reachable.has(path));
assert.deepEqual(orphans, [], "Established public pages must be reachable from / through ordinary canonical HTML anchors");
for (const filename of ["llms.txt", "llms-full.txt", "404.html"]) {
  assert.ok(!publicPricingViolations(await fs.readFile(`dist/${filename}`, "utf8")), `${filename}: public pricing privacy violation`);
}
console.log(`[public-release] PASS: ${pricingPages} page bodies/heads/schema checked; ${discoveryTargets.length}/${discoveryTargets.length} established pages reachable from /; campaigns, careers, private/noindex and operational routes not forced into navigation`);

// Exercise the shipped fallback script without loading analytics or making requests.
const home = await fs.readFile("dist/index.html", "utf8");
for (const path of ["/platform", "/platform/leads", "/portal", "/pay/test/invoice", "/quote/gcp/example", "/reset-password#access_token=synthetic-only&type=recovery", "/employee/gulf-coast-palms/sop/team-leader", "/does-not-exist", "/quote", "/careers/gulf-coast-palms/team-leader"]) {
  const dom = new JSDOM(home, { url: `${SITE_ORIGIN}${path}`, runScripts: "outside-only" });
  const doc = dom.window.document;
  dom.window.eval(doc.querySelector("script[data-arborist-capture]").textContent);
  dom.window.eval(doc.querySelector("script[data-gcp-route-guard]").textContent);
  doc.dispatchEvent(new dom.window.Event("DOMContentLoaded"));
  const publicPage = knownPaths.has(path);
  assert.equal(doc.querySelector('meta[name="robots"]').content.includes("noindex"), !publicPage, `Fallback indexing: ${path}`);
  if (!publicPage) {
    assert.equal(doc.querySelectorAll('link[rel="canonical"], #seo-static-content, script[type="application/ld+json"]').length, 0, `Homepage leakage: ${path}`);
    assert.equal(doc.title.includes("Page Not Found"), path === "/does-not-exist", `Private route mislabeled: ${path}`);
  }
  if (path.startsWith("/reset-password")) {
    assert.equal(dom.window.__gcpNoTracking, true, "Recovery must suppress trackers in initial HTML");
    assert.equal(doc.querySelector('meta[name="referrer"]').content, "no-referrer", "Recovery must suppress referrers");
  }
  dom.window.close();
}
console.log(`[seo-check] PASS: ${routes.length} pages, ${urls.length} canonical sitemap URLs, ${internalLinks} internal links, ${schemas} schema payloads, 11 gallery photos; metadata, content, robots and private/404 fallback rules`);
