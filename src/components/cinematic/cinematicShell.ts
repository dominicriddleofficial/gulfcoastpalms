/**
 * The homepage hydrates the full React tree. Its static HTML inlines the same
 * opening styles as this standalone shell for /preview/cinematic-home.
 *
 * Rendered into the prerendered HTML (and reused verbatim as that route's Suspense
 * fallback) so visitors get the real poster, H1, quote action, both service paths and
 * call/text links before the app's JavaScript and main stylesheet arrive. All copy,
 * links and media come from the same data the React hero uses; geometry comes from the
 * same cinematic.css, inlined. No player or menu controls are drawn until they work.
 */
import cineCss from "./cinematic.css?raw";
import {
  cinematicCopy, cinematicHeaderLinks, cinematicPortraitPoster, cinematicPoster, cinematicServices, heroServices,
} from "@/data/cinematicHero";
import { GCP_BUSINESS, GOOGLE_BUSINESS_URL, SMS_HREF, TEL_HREF } from "@/lib/business-info";

export const cinematicFirstViewCss = cineCss;
export const CINEMATIC_SHELL_ID = "seo-static-content";
const MOBILE = "(max-width: 767px)";

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const svg = (d: string, size: number) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${d}</svg>`;
const ARROW = '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>';
const PHONE = '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>';
const MESSAGE = '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
const STAR = '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>';

const SHELL_CSS = `
body{margin:0}
[data-cine-shell] *{box-sizing:border-box;margin:0}
[data-cine-shell] a{color:inherit;text-decoration:none}
[data-cine-shell] .cs-badge svg {fill:currentColor}
[data-cine-shell] .cs-contact{display:none}
@media(max-width:767px){
  [data-cine-shell] .cs-contact{position:fixed;inset:auto 0 0;z-index:50;display:flex}
  [data-cine-shell] .cs-contact a{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;height:52px}
}
`;

/** Responsive poster sources: exactly one is chosen by the browser for the device. */
export function cinematicPosterPreloads(): string {
  return [
    `<link rel="preload" as="image" fetchpriority="high" media="${MOBILE}" type="image/avif" imagesrcset="${esc(cinematicPortraitPoster.avif)}" imagesizes="100vw">`,
    `<link rel="preload" as="image" fetchpriority="high" media="(min-width: 768px)" type="image/avif" imagesrcset="${esc(cinematicPoster.avif)}" imagesizes="100vw">`,
  ].join("");
}

export function renderCinematicShell(): string {
  const r = GCP_BUSINESS.aggregateRating;
  const nav = cinematicHeaderLinks.map((l) => `<a href="${esc(l.to)}">${esc(l.label)}</a>`).join("");
  const cards = cinematicServices.map((s, i) => `<a class="cs-card" href="${esc(s.quoteHref)}" data-track-cta="quote_request" data-track-placement="${esc(s.placement)}"><small>0${i + 1}</small><span class="cine-card-full">${esc(s.title)}</span><span class="cine-card-short">${esc(s.shortTitle)}</span>${svg('<path d="M5 19 19 5M5 5h14v14"/>', 17)}</a>`).join("");
  return `<div id="${CINEMATIC_SHELL_ID}" data-cine-shell class="cine-page"><style>${SHELL_CSS}${cineCss}</style>`
    + `<header class="cs-head"><div class="cs-bar"><a class="cs-brand" href="/"><img src="/canopy-mark.svg" width="47" height="47" alt="">Gulf Coast Palms</a><nav class="cs-nav" aria-label="Main">${nav}</nav>`
    + `<div class="cs-right"><a class="cs-phone" href="${TEL_HREF}" data-track-placement="header" aria-label="Call ${esc(GCP_BUSINESS.phoneDisplay)}">${svg(PHONE, 16)}<span>${esc(GCP_BUSINESS.phoneDisplay)}</span></a>`
    + `<a class="cs-btn cs-hquote" href="/quote" data-track-cta="quote_request" data-track-placement="header">Free Quote${svg(ARROW, 20)}</a><span class="cs-menu-space" aria-hidden="true"></span></div></div></header>`
    + `<main class="cine-main"><section class="cine-hero" aria-labelledby="cinematic-shell-title"><div class="cine-media"><picture>`
    + `<source media="${MOBILE}" type="image/avif" srcset="${esc(cinematicPortraitPoster.avif)}" sizes="100vw">`
    + `<source media="${MOBILE}" type="image/webp" srcset="${esc(cinematicPortraitPoster.webp)}" sizes="100vw">`
    + `<source media="${MOBILE}" srcset="${esc(cinematicPortraitPoster.jpg)}" sizes="100vw">`
    + `<source type="image/avif" srcset="${esc(cinematicPoster.avif)}" sizes="100vw">`
    + `<source type="image/webp" srcset="${esc(cinematicPoster.webp)}" sizes="100vw">`
    + `<img class="cine-frame" src="${esc(cinematicPoster.fallback)}" srcset="${esc(cinematicPoster.jpg)}" sizes="100vw" alt="${esc(cinematicPoster.alt)}" width="${cinematicPoster.width}" height="${cinematicPoster.height}" fetchpriority="high" loading="eager" decoding="async"></picture>`
    + `<div class="cine-scrim" aria-hidden="true"></div></div>`
    + `<div class="cine-player"><div class="cine-player-row"><p class="cine-label">${esc(cinematicCopy.label)}</p></div></div>`
    + `<div class="cine-content cs-wrap"><div class="cine-copy"><p class="cine-eyebrow">${esc(cinematicCopy.eyebrow)}</p><h1 id="cinematic-shell-title" class="cine-title">${esc(heroServices[0])} &amp; <em>${esc(heroServices[1])}</em></h1><p class="cine-sub">${esc(cinematicCopy.subheading)}</p>`
    + `<div class="cine-actions"><a class="cs-btn cine-quote" href="/quote" data-track-cta="quote_request" data-track-placement="hero_cinematic_main">${esc(cinematicCopy.quoteLabel)}${svg(ARROW, 20)}</a>`
    + `<span class="cine-badge"><a class="cs-badge" href="${GOOGLE_BUSINESS_URL}" target="_blank" rel="noopener noreferrer">${svg(STAR, 14)}<span>${esc(Number(r.ratingValue).toFixed(1))}</span><small>${esc(r.reviewCount)} Google Reviews</small></a></span></div></div>`
    + `<nav class="cine-journey" aria-label="Choose a service">${cards}</nav></div></section></main>`
    + `<div class="cs-contact"><a href="${TEL_HREF}" data-track-placement="sticky_bar">${svg(PHONE, 20)}Call Now</a><a href="${esc(SMS_HREF)}" data-track-placement="sticky_bar">${svg(MESSAGE, 20)}Text Us a Photo</a></div>`
    + `<script>window.__gcpCineShell=document.getElementById("${CINEMATIC_SHELL_ID}").outerHTML;</script></div>`;
}
