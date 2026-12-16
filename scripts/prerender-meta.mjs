#!/usr/bin/env node
/**
 * Post-build SEO prerender.
 *
 * For every route in `src/seo/routes.data.mjs`, copy `dist/index.html`
 * to `dist/<route>/index.html` and rewrite the <head> so that non-JS
 * crawlers (Googlebot, Facebook, X, LinkedIn, Slack) see per-page
 * <title>, meta description, canonical, Open Graph, Twitter cards, and
 * robots directives without needing to execute the SPA.
 *
 * The runtime <SEOHead> still runs and overwrites the head client-side
 * with the same values (both sides source from routeMeta) so there is
 * no drift.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { firstViewStyles } from "./first-view-css.mjs";
import { loadPublicRenderer } from "./load-public-render.mjs";
import { build as esbuild } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const distDir = path.join(projectRoot, "dist");
const indexPath = path.join(distDir, "index.html");

const { rawRoutes, buildRouteMeta, SITE_ORIGIN, DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_ALT } = await import(
  path.join(projectRoot, "src", "seo", "routes.data.mjs")
);
const { writeLlmsTxt } = await import(
  path.join(projectRoot, "scripts", "generate-llms-txt.mjs")
);
const { writeSitemap } = await import(
  path.join(projectRoot, "scripts", "generate-sitemap.mjs")
);

const { isPrivateRoute } = await import(path.join(projectRoot, "src", "seo", "indexing-policy.mjs"));

const NOT_FOUND_TITLE = "Page Not Found | Gulf Coast Palms";
const NOT_FOUND_DESCRIPTION =
  "That page doesn't exist. Browse Gulf Coast Palms palm tree trimming, removal and installation services across Northwest Florida, or call (850) 910-1290.";

/**
 * Bundle `src/seo/staticContent.ts` (and the data modules it imports) into a
 * temporary ESM file we can import from this Node script. Image imports are
 * stubbed — only text copy is needed here.
 */
async function loadStaticContent(entry = path.join("src", "seo", "staticContent.ts")) {
  const outFile = path.join(
    await fs.mkdtemp(path.join(os.tmpdir(), "gcp-seo-")),
    "static-content.mjs",
  );
  await esbuild({
    entryPoints: [path.join(projectRoot, entry)],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: outFile,
    logLevel: "silent",
    plugins: [
      {
        name: "stub-assets",
        setup(b) {
          // `?raw` CSS (the cinematic first view) is inlined as text.
          b.onResolve({ filter: /\.css\?raw$/ }, (args) => ({
            path: path.resolve(args.resolveDir, args.path.replace(/\?raw$/, "")),
            namespace: "raw-css",
          }));
          b.onLoad({ filter: /.*/, namespace: "raw-css" }, async (args) => ({
            contents: await fs.readFile(args.path, "utf8"),
            loader: "text",
          }));
          // Any non-code asset import (images, fonts, css) resolves to a stub.
          b.onResolve({ filter: /\.(png|jpe?g|webp|avif|svg|gif|css)(\?.*)?$/ }, (args) => ({
            path: args.path,
            namespace: "asset-stub",
          }));
          b.onLoad({ filter: /.*/, namespace: "asset-stub" }, () => ({
            contents: 'export default "";',
            loader: "js",
          }));
          // Resolve the project's `@` / `@img` aliases.
          b.onResolve({ filter: /^@img\// }, (args) => ({
            path: args.path,
            namespace: "asset-stub",
          }));
          b.onResolve({ filter: /^@\// }, async (args) => {
            const result = await b.resolve("./" + args.path.slice(2), {
              resolveDir: path.join(projectRoot, "src"),
              kind: "import-statement",
            });
            if (result.errors.length) return { errors: result.errors };
            return { path: result.path, external: result.external };
          });
        },
      },
    ],
  });
  const mod = await import(`file://${outFile}`);
  return mod;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Strip the light markdown markers used in some copy strings. */
function plain(text) {
  return String(text).replace(/\*\*/g, "").replace(/^##\s*/, "").trim();
}

function isMarkdownHeading(text) {
  return /^##\s+/.test(String(text));
}

function renderParagraphs(paragraphs, out) {
  for (const p of paragraphs) {
    if (!p) continue;
    if (isMarkdownHeading(p)) {
      out.push(`<h3>${escapeHtml(plain(p))}</h3>`);
    } else {
      out.push(`<p>${escapeHtml(plain(p))}</p>`);
    }
  }
}

/**
 * Render a route's marketing copy as plain semantic markup. This is placed
 * inside #root, so React's `createRoot().render()` replaces it wholesale on
 * mount — no hydration, therefore no hydration-mismatch warnings.
 */
function renderStaticContent(content) {
  if (!content) return "";
  const out = [];
  out.push(`<nav aria-label="Main navigation"><a href="/">Home</a> · <a href="/services">Services</a> · <a href="/service-areas">Service areas</a> · <a href="/commercial">Commercial</a> · <a href="/learn">Palm care guides</a> · <a href="/jobs">Completed projects</a> · <a href="/quote">Free quote</a></nav>`);
  out.push(`<h1>${escapeHtml(plain(content.h1))}</h1>`);
  if (content.subheading) out.push(`<p>${escapeHtml(plain(content.subheading))}</p>`);
  for (const block of content.blocks || []) {
    if (block.heading) out.push(`<h2>${escapeHtml(plain(block.heading))}</h2>`);
    if (block.paragraphs) renderParagraphs(block.paragraphs, out);
    if (block.images) out.push(block.images.map((image, i) => `<figure><img src="${escapeAttr(image.src)}" alt="${escapeAttr(image.alt)}" width="${image.width}" height="${image.height}" loading="${i === 0 ? "eager" : "lazy"}" decoding="async" style="max-width:100%;height:auto"><figcaption>${escapeHtml(image.alt)}</figcaption></figure>`).join(""));
    if (block.links?.length) {
      out.push(`<ul>${block.links.map(({ label, href }) => `<li><a href="${escapeAttr(href)}">${escapeHtml(plain(label))}</a></li>`).join("")}</ul>`);
    }
    if (block.list && block.list.length) {
      out.push(
        `<ul>${block.list.map((li) => `<li>${escapeHtml(plain(li))}</li>`).join("")}</ul>`,
      );
    }
  }
  out.push('<p><a href="/quote">Request a free quote</a> · <a href="tel:8509101290">Call (850) 910-1290</a></p>');
  if (content.footerLinks?.length) out.push(`<footer><nav aria-label="Services and resources">${content.footerLinks.map(({label, href}) => `<a href="${escapeAttr(href)}">${escapeHtml(label)}</a>`).join(" · ")}</nav></footer>`);
  return `<div id="seo-static-content" style="max-width:760px;margin:0 auto;padding:24px 16px;line-height:1.6">${out.join(
    "",
  )}</div>`;
}

function injectBody(html, markup) {
  if (!markup) return html;
  // The built index.html ships an empty <div id="root"></div>.
  return html.replace(
    /<div id="root">\s*<\/div>/i,
    () => `<div id="root">${markup}</div>`,
  );
}

/**
 * The host's SPA fallback serves dist/index.html (the homepage document) for
 * any unmatched URL with HTTP 200, so an unknown path would otherwise inherit
 * homepage head tags. This blocking inline script — parsed before the app
 * bundle and before first paint — rewrites the head to the 404 variant and
 * drops the homepage static copy whenever the path is not a real route.
 */
function unknownRouteScript(knownPaths) {
  return `<script data-gcp-route-guard>(function(){
    var isPrivateRoute = ${isPrivateRoute.toString()};
    var p = location.pathname.replace(/\\/+$/, "") || "/";
    if (${JSON.stringify(knownPaths)}.indexOf(p) !== -1) return;
    var privatePage = isPrivateRoute(p);
    // The fallback can be painted before DOMContentLoaded on a slow phone.
    // Skip layout and font requests for the public homepage in the CRM.
    if (p === "/platform" || p.indexOf("/platform/") === 0) {
      var shellStyle = document.createElement("style");
      shellStyle.textContent = "#seo-static-content{display:none!important}";
      document.head.appendChild(shellStyle);
    }
    var title = privatePage ? "Account | Gulf Coast Palms" : ${JSON.stringify(NOT_FOUND_TITLE)};
    document.title = title;
    var robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.content = "noindex, nofollow";
    var description = document.querySelector('meta[name="description"]');
    if (description) description.content = privatePage ? "Gulf Coast Palms account and customer services." : ${JSON.stringify(NOT_FOUND_DESCRIPTION)};
    document.querySelectorAll('link[rel="canonical"],meta[property="og:url"],script[type="application/ld+json"]').forEach(function(tag){tag.remove();});
    document.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]').forEach(function(tag){tag.content=title;});
    document.addEventListener("DOMContentLoaded",function(){var copy=document.getElementById("seo-static-content");if(copy)copy.remove();});
  })();</script>`;
}

/** Build the standalone dist/404.html document (no canonical, noindex). */
function buildNotFoundDoc(template) {
  let out = rewriteHead(template, {
    path: "/404",
    title: NOT_FOUND_TITLE,
    description: NOT_FOUND_DESCRIPTION,
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: DEFAULT_OG_IMAGE_ALT,
    canonical: "",
    ogType: "website",
    noindex: true,
  });
  // No canonical and no og:url on the 404 document.
  out = out.replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, "");
  out = out.replace(/\s*<meta\s+property=["']og:url["'][^>]*>/gi, "");
  return injectBody(
    out,
    renderStaticContent({
      h1: "We couldn't find that page",
      subheading: NOT_FOUND_DESCRIPTION,
      blocks: [],
    }),
  );
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function upsertMeta(html, matcher, replacement) {
  if (matcher.test(html)) {
    return html.replace(matcher, replacement);
  }
  return html.replace(/<\/head>/i, `  ${replacement}\n</head>`);
}

function rewriteHead(html, meta) {
  const title = escapeAttr(meta.title);
  const description = escapeAttr(meta.description);
  const ogTitle = escapeAttr(meta.title);
  const ogDescription = escapeAttr(meta.description);
  const ogImage = escapeAttr(meta.ogImage || DEFAULT_OG_IMAGE);
  const ogImageAlt = escapeAttr(meta.ogImageAlt || DEFAULT_OG_IMAGE_ALT);
  const canonical = escapeAttr(meta.canonical);
  const robots = meta.noindex ? "noindex, nofollow" : "index, follow";

  let out = html;

  // <title>
  if (/<title>[^<]*<\/title>/i.test(out)) {
    out = out.replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`);
  } else {
    out = out.replace(/<\/head>/i, `  <title>${title}</title>\n</head>`);
  }

  // description
  out = upsertMeta(
    out,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${description}">`,
  );

  // robots
  out = upsertMeta(
    out,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${robots}">`,
  );

  // canonical
  out = upsertMeta(
    out,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${canonical}">`,
  );

  // Open Graph
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${ogTitle}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${ogDescription}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:image["'](?![^>]*:)[^>]*>/i,
    `<meta property="og:image" content="${ogImage}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:image:alt["'][^>]*>/i,
    `<meta property="og:image:alt" content="${ogImageAlt}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${canonical}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="${meta.ogType || "website"}">`,
  );

  // Twitter
  out = upsertMeta(
    out,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${ogTitle}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${ogDescription}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+name=["']twitter:image["'](?![^>]*:)[^>]*>/i,
    `<meta name="twitter:image" content="${ogImage}">`,
  );
  out = upsertMeta(
    out,
    /<meta\s+name=["']twitter:image:alt["'][^>]*>/i,
    `<meta name="twitter:image:alt" content="${ogImageAlt}">`,
  );

  if (meta.noindex && !meta.keepCanonical) {
    out = out.replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, "");
    out = out.replace(/\s*<meta\s+property=["']og:url["'][^>]*>/gi, "");
  }
  return out;
}

function adoptHead(html) {
  return html
    .replace(/<meta (?=(?:name=["'](?:robots|twitter:[^"']+)["']|property=["']og:[^"']+["']))/gi, '<meta data-rh="true" ')
    .replace(/<link rel=["']canonical["']/gi, '<link data-rh="true" rel="canonical"');
}

/** Render JSON-LD payloads as <script type="application/ld+json"> tags. */
function renderJsonLd(payloads) {
  if (!payloads || payloads.length === 0) return "";
  return payloads
    .map(
      (p) =>
        `<script type="application/ld+json" data-gcp-prerender>${JSON.stringify(p, null, 2).replace(
          /</g,
          "\\u003c",
        )}</script>`,
    )
    .join("\n    ");
}

function injectJsonLd(html, tags) {
  if (!tags) return html;
  return html.replace(/<\/head>/i, `    ${tags}\n</head>`);
}

function outPathFor(routePath) {
  if (routePath === "/") return indexPath;
  const rel = routePath.replace(/^\//, "").replace(/\/$/, "");
  return path.join(distDir, rel, "index.html");
}

/**
 * Make this script idempotent: strip anything a previous run injected so
 * re-running against an already-prerendered dist/index.html can never nest
 * or leak the homepage copy into other routes.
 */
function resetTemplate(html) {
  return html
    .replace(/<link data-gcp-body-font[^>]*>/g, "")
    .replace(/<style data-gcp-first-view>[\s\S]*?<\/style><link[^>]*data-gcp-full-css[^>]*>(?:<script>[^<]*<\/script>)?<noscript>(<link[^>]*>)<\/noscript>/g, "$1")
    .replace(/<script data-gcp-early-quote>[\s\S]*?<\/script>/g, "")
    .replace(/\sdata-rh="true"/g, "")
    .replace(/<script data-gcp-route-guard>[\s\S]*?<\/script>/g, "")
    .replace(/<script data-gcp-platform-preload>[\s\S]*?<\/script>/g, "")
    .replace(/\s*<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<script>\(function\(\)\{try\{var known=[\s\S]*?<\/script>/g, "")
    .replace(/(<body[^>]*>\s*)<div id="root">[\s\S]*?(?=<\/body>)/i, '$1<div id="root"></div>\n  ');
}

async function main() {
  const frameGuard = await fs.readFile(path.join(distDir, "frame-protection.js"), "utf8");
  const template = resetTemplate(await fs.readFile(indexPath, "utf8")).replace(
    '<script src="/frame-protection.js"></script>',
    () => `<script data-source="/frame-protection.js">${frameGuard}</script>`,
  );
  const platformAssets = JSON.parse(await fs.readFile(path.join(distDir, "asset-manifest.json"), "utf8")).platform || [];
  if (!/<div id="root">\s*<\/div>/i.test(template)) {
    throw new Error("index.html no longer has an empty <div id=\"root\"></div> to inject into");
  }
  const seo = await loadStaticContent();
  const renderPage = await loadPublicRenderer(projectRoot);
  const addFirstViewStyles = await firstViewStyles(template, distDir);
  const cineShell = await loadStaticContent(path.join("src", "components", "cinematic", "cinematicShell.ts"));
  const CINE_PATH = "/preview/cinematic-home";
  const staticContent = seo.buildStaticContent();
  const meta = buildRouteMeta();
  for (const route of Object.keys(staticContent)) {
    if (!meta.some((entry) => entry.path === route)) throw new Error(`Content page missing from SEO routes: ${route}`);
  }

  // Sanity: unique descriptions/paths
  const seenDesc = new Set();
  const seenPath = new Set();
  for (const m of meta) {
    if (seenPath.has(m.path)) throw new Error(`Duplicate path in routeMeta: ${m.path}`);
    if (m.canonical === `${SITE_ORIGIN}${m.path}` && seenDesc.has(m.description)) throw new Error(`Duplicate description: ${m.path}`);
    seenPath.add(m.path);
    if (m.canonical === `${SITE_ORIGIN}${m.path}`) seenDesc.add(m.description);
  }

  const routeJsonLd = seo.buildRouteJsonLd(
    Object.fromEntries(meta.map((m) => [m.path, m.title])),
  );
  let written = 0;
  let withContent = 0;
  let jsonLdBlocks = 0;
  const knownPaths = meta.map((m) => (m.path === "/" ? "/" : m.path.replace(/\/+$/, "")));
  const fallbackScript = unknownRouteScript(knownPaths);

  for (const m of meta) {
    const target = outPathFor(m.path);
    await fs.mkdir(path.dirname(target), { recursive: true });
    let rewritten = rewriteHead(template, m);
    // Site-wide LocalBusiness on every public page, then page-specific schema.
    const payloads = m.noindex ? [] : [seo.localBusinessSchema(), ...(routeJsonLd[m.path] || [])];
    rewritten = injectJsonLd(rewritten, renderJsonLd(payloads));
    jsonLdBlocks += payloads.length;
    // The hidden cinematic preview ships its real styled first view (same data as the
    // React hero) instead of plain copy; its main stylesheet moves after the markup so
    // the first view paints without waiting for it (module scripts still wait for it).
    const isCine = m.path === CINE_PATH;
    const speciesGuide = /^\/palm-trees\/[^/]+-palm$/.test(m.path);
    const interactive = m.path === "/" || m.path === "/quote" || speciesGuide || m.path.startsWith("/palm-tree-trimming-") || m.path.startsWith("/services/");
    let markup;
    if (interactive) {
      let body = await renderPage(m.path);
      if (m.path === "/") {
        // This document is also the hosting fallback for staff and unknown URLs.
        // Activate the actual responsive images only on the marketing homepage.
        const activateImages = 'function activate(nodes){nodes.forEach(function(i){["srcset","src"].forEach(function(a){var k="data-img-"+a;if(i.hasAttribute(k)){i.setAttribute(a,i.getAttribute(k));i.removeAttribute(k);}});});}';
        const homeOnly = 'location.pathname.replace(/\\/+$/,"")===""';
        const firstPicture = body.match(/<picture>[\s\S]*?<\/picture>/)?.[0];
        body = body.replace(/<(?:img|source)\b[^>]*>/gi, tag => tag.replace(/ (srcSet|src)=/gi, " data-img-$1="));
        const firstImageScript = `<script data-gcp-first-image>(function(s){${activateImages}if(${homeOnly})activate(s.previousElementSibling.querySelectorAll("source,img"));s.remove();})(document.currentScript);</script>`;
        if (firstPicture) body = body.replace("</picture>", () => "</picture>" + firstImageScript);
        body += `<script data-gcp-home-images>(function(s){${activateImages}if(${homeOnly})activate(s.parentNode.querySelectorAll("[data-img-src],[data-img-srcset]"));s.remove();})(document.currentScript);</script>`;

      }
      if (m.path === "/quote") {
        rewritten = rewritten.replace("</head>", '<script data-gcp-early-quote>document.addEventListener("input",function(e){var f=e.target.form;if(f&&f.hasAttribute("data-gcp-quote")&&e.target.name!=="website")f.dataset.started="1";},{capture:true});document.addEventListener("submit",function(e){if(e.target.matches("form[data-gcp-quote]")&&e.target.querySelector("button[type=submit]:disabled"))e.preventDefault();},true);</script></head>');
      }
      markup = `<div id="seo-static-content" data-gcp-page="${escapeAttr(m.path)}">${body}</div>`;
    } else {
      markup = isCine ? cineShell.renderCinematicShell() : renderStaticContent(staticContent[m.path]);
    }
    if (!markup) throw new Error(`Missing static content for ${m.path}`);
    withContent += 1;
    rewritten = injectBody(rewritten, markup);
    if (interactive) {
      // The cinematic page has a lazy CSS chunk. Paint its opening frame
      // immediately while retaining the full server-rendered links and FAQ.
      rewritten = addFirstViewStyles(rewritten, markup, m.path, m.path === "/" ? cineShell.cinematicFirstViewCss : "");
    }
    // Only the root document doubles as the host's SPA fallback for unknown
    // URLs, so the unknown-route head correction goes there.
    if (m.path === "/") {
      rewritten = rewritten.replace(/<\/head>/i, `  ${fallbackScript}\n</head>`);
    }
    // Keep the CRM's early preloads on /platform without downloading its
    // dashboard and layout for every marketing visitor.
    const platformPreloads = [];
    rewritten = rewritten.replace(/<link[^>]+rel="modulepreload"[^>]+href="([^" ]*\/Platform(?:Dashboard|Layout)-[^" ]+)"[^>]*>/g, (_tag, href) => {
      platformPreloads.push(href);
      return "";
    });
    if (!platformPreloads.length) platformPreloads.push(...platformAssets);
    if (m.path === "/" && platformPreloads.length) {
      const preloadScript = `<script data-gcp-platform-preload>if(/^\\/platform(?:\\/|$)/.test(location.pathname)){${JSON.stringify(platformPreloads)}.forEach(function(href){var link=document.createElement("link");link.rel="modulepreload";link.crossOrigin="";link.href=href;document.head.appendChild(link);});}</script>`;
      rewritten = rewritten.replace("</head>", `${preloadScript}</head>`);
    }
    if (m.path !== "/") rewritten = rewritten
      .replace(/<link[^>]+rel="preload"[^>]+as="image"[^>]*>/g, "")
      .replace(/<script data-gcp-home-hero-enable>[\s\S]*?<\/script>/g, "");
    if (/^\/palm-tree-trimming-[a-z0-9-]+-fl$/.test(m.path)) {
      // Share the exact URLs already rendered by this city's own hero picture.
      const sources = markup.match(/<source\b[^>]*type="image\/avif"[^>]*srcset="([^"]+)"/i)?.[1];
      if (!sources) throw new Error("Missing responsive city photograph: " + m.path);
      const image = sources.split(",")[0].trim().split(/\s+/)[0];
      const hint = `<link data-gcp-city-photo rel="preload" as="image" type="image/avif" href="${image}" imagesrcset="${sources}" imagesizes="100vw" fetchpriority="high">`;
      rewritten = rewritten.replace(/<meta name="viewport"[^>]*>/i, tag => tag + hint);
    }
    if (isCine) {
      // Preview pages are untracked: drop the no-JS Meta pixel from the compiled HTML.
      rewritten = rewritten.replace(/\s*<noscript><img[^>]*facebook\.com\/tr[^>]*><\/noscript>/g, "");
      if (/facebook\.com\/tr/.test(rewritten)) throw new Error("cinematic preview: tracking pixel not removed");
      // Poster preload right after the viewport meta (media queries need the real
      // viewport) and ahead of the app bundles.
      rewritten = rewritten.replace(/<meta name="viewport"[^>]*>/i, (tag) => `${tag}${cineShell.cinematicPosterPreloads()}`);
      if (!rewritten.includes('rel="preload" as="image" fetchpriority="high" media=')) throw new Error("cinematic preview: poster preload not placed");
      const sheets = [];
      rewritten = rewritten.replace(/<link rel="stylesheet"[^>]*href="\/assets\/[^"]+\.css"[^>]*>/g, (tag) => { sheets.push(tag); return ""; });
      if (!sheets.length) throw new Error("cinematic preview: main stylesheet link not found");
      rewritten = rewritten.replace(/(<div id="root">[\s\S]*?<\/script><\/div><\/div>)/, `$1${sheets.join("")}`);
      if (!rewritten.includes(`</div></div>${sheets[0]}`)) throw new Error("cinematic preview: stylesheet not placed after first view");
    }
    await fs.writeFile(target, adoptHead(rewritten), "utf8");
    written += 1;
  }

  console.log(
    `[prerender-meta] wrote ${written} per-route index.html files (of ${meta.length} routes)`,
  );
  console.log(
    `[prerender-meta] injected static body copy on ${withContent}/${meta.length} routes`,
  );
  console.log(
    `[prerender-meta] injected ${jsonLdBlocks} JSON-LD blocks across ${meta.length} routes`,
  );

  // Standalone 404 document — harmless if the host ignores it.
  await fs.writeFile(path.join(distDir, "404.html"), adoptHead(buildNotFoundDoc(template)), "utf8");
  console.log("[prerender-meta] wrote dist/404.html (noindex, no canonical)");

  // Also (re)generate the sitemap into dist/ from the same source of truth,
  // so the shipped bundle matches whatever routes just got prerendered.
  const llms = await writeLlmsTxt(distDir);
  console.log(`[prerender-meta] wrote dist/llms.txt (${llms.shortLines} lines) + dist/llms-full.txt (${llms.fullLines} lines)`);

  const sitemapPath = path.join(distDir, "sitemap.xml");
  const sitemapXml = await writeSitemap({ outFile: sitemapPath });
  console.log(`[prerender-meta] wrote dist/sitemap.xml (${sitemapXml.entries} entries)`);
}

main().catch((err) => {
  console.error("[prerender-meta] FAILED:", err);
  process.exit(1);
});