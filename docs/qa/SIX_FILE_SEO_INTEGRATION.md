# Reviewed six-file SEO integration — December 10, 2026

## Scope
- Integrated the supplied public patch into shared source based on `8042c1615cc8debddb8978c8a295fed8f2675577`, retaining the preceding production rollout failure record.
- No isolated branch history or older CRM code imported. The referenced isolated commit was not available locally; the supplied patch was the source of truth.
- Six requested files changed: homepage preload plugin, Footer, shared public navigation, careers hub, static content, and homepage delivery test. Both lockfiles, routing, tests outside the supplied test change, backend code/settings, approved SQL and domains remain unchanged.
- Homepage preload now selects the one emitted runtime srcset instead of gathering all encodings of the same source photo, rejects missing assets/duplicate widths, and retains override behavior and homepage-only activation. Company/legal links and career role links are shared by runtime and initial HTML.

## Verification
- 46 targeted tests passed across six files: homepage delivery, pricing/discovery policy, public local journey, private-preview suppression, quote deposit preview and password recovery. Quote submissions were intercepted by existing fixtures, not sent to production.
- Isolated current-source generation ran the actual prerender script and SEO gate with a clearly synthetic HTML stylesheet/manifest template; this is not a Vite production bundle. Generated 72 route documents, 67 canonical sitemap entries, 162 schemas and 2,679 ordinary internal HTML links.
- The real SEO gate passed: 66 non-career public body/head/schema privacy checks, 55/55 established targets reachable, eleven unique gallery photos with real files/dimensions/descriptions, all metadata and private/404 fallback rules.
- Additional traversal used only ordinary canonical HTML anchors in those generated documents: **67/67 sitemap canonicals reachable from `/`, maximum three clicks**. Private/noindex routes were not added to the graph or sitemap.
- Browser checks at 390×844 @3x and 1440×1000 @1x: homepage image decoded with one request for its chosen development-server image URL, no horizontal overflow, Footer → Careers → trimmer role works, all eleven gallery images decoded, individual-property cost scope visible and quote link opens the actual form. Screenshots inspected; no page errors. All non-local requests were blocked; no real submission or provider effect.
- The supplied handler fixture covers the duplicate same-width encoding regression and exact runtime/preload match. Browser development-server evidence does **not** establish one production preload/download; that still needs the emitted release bundle.

## Build/publication boundary
- Latest automatic local validation after edits: build OK at `2026-12-10T05:01:57Z`.
- A manual project production build is prohibited in this environment. The existing CI build includes prerender, SEO and image delivery gates; no fresh CI receipt or production bundle is claimed here. Host build status must be read for the committed integrated revision rather than treating the preceding reviewed-head build as evidence for new edits.
- No publication, second deployment, domain change, migration, cron binding or function deployment was performed for this request. The preceding database rollout remains stopped at the missing production `platform_customers.deleted_at` prerequisite, as recorded separately; this public patch does not fix or overwrite that record.