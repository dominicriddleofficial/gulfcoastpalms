# Public local SEO and lead journey — December 10, 2026

## Delivered
- Kept both `/learn/palm-tree-trimming-cost-florida` (educational estimate-comparison guide) and `/palm-tree-cost` (local scope/quote decision page), with separate titles, bodies and self-canonicals.
- Removed conflicting unverified trimming/removal/trunk-finishing rates from service/city/learn data, including all fourteen city pricing cards and price FAQs. No new rates. Existing species installation ranges in `palmTypes` were retained from the owner-confirmed resource information; installation scope remains property-specific.
- Haul-away, stump work and trunk finishing are explicitly governed by the written estimate. Removed unsupported instant/same-day/booking promises from the affected service and city estimate paths.
- Added substantive trimming vs boot removal/skinning vs diamond-cutting comparison, ground-level photo guidance and estimate/service links. Educational/species templates (including Mule Palm), palm services and existing cities share the same new journey with their initial HTML. Local coverage links use the existing area hub and nearby-city data; no new city/service routes.
- Replaced invented before/after pairs, project counts, town/species assertions and unsupported filters with eleven unique individual existing photographs. Captions describe visible scenes only. Images are resized WebP assets with actual dimensions, responsive framing, eager first image and lazy subsequent loading. The initial body includes all eleven figures. Gallery and palm services link in both directions, and the gallery has service/quote/call/text paths.
- Shared page metadata and CollectionPage/WebPage schema reflect the new gallery and quote-scope wording. No new FAQ schema. Existing valid FAQ schema remains aligned with service/city data.
- Kept homepage “Tree Removal, Tree Trimming & Palm Care”, legacy quote choices, SMS/tel paths and delegated tracking. No private routes, database, functions, credentials, DNS, Google profiles or deployment changes.

## Actual verification
### Focused tests
`bunx vitest run src/test/public-local-journey.test.tsx src/test/public-tree-services.test.tsx src/test/seo-navigation.test.tsx src/test/seo-head.test.tsx src/test/analytics.test.ts --maxWorkers=2`

Final output at 03:46 UTC:
```
Test Files  5 passed (5)
Tests       26 passed (26)
```
New tests mount real public pages and navigate to the real quote form. Four mocked submissions read back the selected service, Navarre area and synthetic scope, then reach the success destination. A mocked failed submission retains input and reenables submission. No provider request or real submission occurs.

### Initial HTML and complete SEO gate
Ran the actual `prerender-meta.mjs` in `/tmp/local-seo-gate`, with the real source/data modules and a synthetic initial document/asset manifest. No app bundling took place. This isolates the initial-HTML generation and is **not production-build evidence**.
```
[prerender-meta] wrote 72 per-route index.html files (of 72 routes)
[prerender-meta] injected static body copy on 72/72 routes
[prerender-meta] injected 162 JSON-LD blocks across 72 routes
[prerender-meta] wrote dist/404.html (noindex, no canonical)
[prerender-meta] wrote dist/llms.txt (62 lines) + dist/llms-full.txt (336 lines)
[prerender-meta] wrote dist/sitemap.xml (67 entries)
```
`node scripts/check-seo.mjs` in that isolated directory:
```
[seo-check] PASS: 72 pages, 67 canonical sitemap URLs, 971 internal links, 162 schema payloads, 11 gallery photos; metadata, content, robots and private/404 fallback rules
```
The gate checks every route for one nonempty H1, nonempty initial body, route metadata/canonical/OG tags, valid internal destinations and parseable schema. All eleven gallery images exist with positive dimensions and unique sources. Sitemap exactly matches the 67 canonical indexable routes, excluding private routes, the commercial alias and noindex pages. Robots permits public crawling and references the production-domain sitemap. The sitemap generator has no `lastmod` fallback and existing XML has no `lastmod` entries.

`/commercial-palm-tree-services` retains its existing `/commercial` canonical (not a new HTTP redirect); `/payments`, thank-you routes and preview preserve existing noindex behavior. Unknown/private fallback paths stay suppressed. `/quote` is the existing crawlable contact destination; there is no new `/contact` route.

### Browser checks
Playwright against localhost at 390×844 and 1440×1000, all external requests blocked:
- `/palm-tree-cost`, `/gallery`, `/learn/palm-tree-trimming-cost-florida`, `/palm-trees/mule-palm`, `/palm-tree-trimming-navarre-fl`: one H1, working semantic quote links, no horizontal overflow.
- All eleven gallery pictures decoded at both widths.
- The pricing quote CTA navigated to `/quote`; measured height 52 px at both widths. Form filled with synthetic input only, no browser submission.
- No page errors. Screenshots visually reviewed for pricing/gallery/mobile quote and desktop gallery.
- `git diff --check` passed.

### Build limitation / remaining review
Automatic environment build log: `build OK` at `2026-12-10T03:46:00Z`. The environment does not expose production output from this signal and prohibits manual project builds. Therefore **a full production bundle followed by its SEO gate is not claimed complete**; run the existing production build workflow before release. The real initial-HTML generator and full SEO gate passed independently as described above.

No deployment or publication. Existing security work and its approval/deployment blockers remain untouched. Broader incumbent marketing claims outside the affected estimate/photo journey were not independently re-audited. Live-domain redirects, hosting-generated previews and crawler behavior were not changed or tested.

## Changed surfaces
- Shared public content: `src/data/marketingJourney.ts`, `workGallery.ts`, `learnArticles.ts`, `locations.ts`, `services.ts`.
- Runtime: `src/components/MarketingJourney.tsx`, `ServicePage.tsx`, `LocationPage.tsx`; `src/pages/PalmTreeCost.tsx`, `Gallery.tsx`, `PalmTypePage.tsx`, `PalmGuidePage.tsx`, `learn/LearnArticle.tsx`, `learn/LearnHub.tsx`.
- Initial HTML and validation: `src/seo/staticContent.ts`, `jsonLd.ts`, `routes.data.mjs`; `scripts/prerender-meta.mjs`, `check-seo.mjs`.
- Assets: `public/images/work/palm-work-1.webp` through `palm-work-11.webp` (approximately 1.1 MiB total).
- Tests/docs: `src/test/public-local-journey.test.tsx`, Vitest image alias, `AGENTS.md`, `roadmap.md`, this report.
