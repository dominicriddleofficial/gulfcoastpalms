# Owner-approved v2 production rollout (December 10, 2026)
- [x] Verify exact approved hashes; native 0018/0019 applied and registered byte-exact, through database id 20 / slot 0019.
- [ ] Apply 0020/0021: 0020 rolls back with 42501 changing default privileges for managed superuser supabase_admin; requires provider-privileged native execution of unchanged approved SQL, no new SQL authorized.
- [x] Managed cron_auth rebinding succeeded; all 14 original schedules/13 active retained, no forced callbacks. Customized worker authentication remains unverified; dependent worker deployments held.
- [x] Deploy 28 independently compatible handlers and record submitted fingerprints; MCP explicitly withheld by provider until publication. Missing-0021 intake, customized workers and coordinated frontend publication held.
- [x] 700 synthetic tests pass; c69b3f63 host preview build succeeds; quick scan 0 critical/1 warning/2 info, retained. Existing custom-domain pages/assets return 200; publication remains 06927b6. Full partial-state receipts/limitations in docs/security/V2_PRODUCTION_CUTOVER_2026-12-10.md; native metadata/helper preserved, approval packets untouched.

# Source-only caller compatibility repairs (December 10, 2026)
- [x] Repair MCP business name selection in source and generated handler while preserving caller-token RLS and legal-name sorting (`name:legal_name`).
- [x] Align readiness checks with exact health writer names/current status timestamps; query failures/stale evidence stay unknown and configuration alone never proves delivery.
- [x] 40 synthetic caller/authorization/compatibility tests pass; readiness Deno check passes; all 12 v2 packet files byte-identical. MCP Deno check has the same seven pre-existing generated response-type errors as the unmodified HEAD handler. No database/provider/deployment/publication operations; source-only commit.

# Production SQL correction packet v2 (December 10, 2026)
- [x] Reconcile all four migrations with read-only production metadata: 121 tables, 1539 columns, 353 constraints, 416 policies, 76 routines, client/default ACLs and real customer/portal callers; no production records or writes.
- [x] Reproduce original 42703 and additional receipt default-ACL failure; final v2 succeeds in a disposable metadata-derived schema with positive deposits/reconciliation, actual signup trigger, portal consent, first-login and lead notification/transaction cases.
- [x] Produce immutable v2 SQL, exact delta, manifest and proposed tracking metadata; 0018 and 0021 changed, 0019/0020 and v1 intact; active journal remains 0017; exact duplicate legacy candidates moved to disabled docs paths.
- [x] Report coverage and limits in docs/security/owner-review-v2/README.md; no deployment/publication; 684 full-suite tests and final catalog tests passed.
- [ ] Apply v2 and deploy dependent handlers: blocked on owner approval of the changed 0018/0021 delta and subsequent production catalog/provider checks. MCP/readiness field mismatches are repaired in source only; trusted network-header/provider settings and MCP's pre-existing generated type errors remain unresolved.

# Reviewed six-file SEO integration (December 10, 2026)
- [x] Integrate the supplied six-file public patch without older branch history, CRM changes or lockfile changes.
- [x] Verify 46 targeted regressions; actual isolated prerender/SEO gate passes, 67/67 canonical HTML targets within three clicks, eleven gallery photos, per-property scope and phone/desktop quote navigation.
- [x] Record verification and build boundaries in docs/qa/SIX_FILE_SEO_INTEGRATION.md; no deployment, domain or backend changes in this request.
- [ ] Full integrated production bundle/CI evidence and production preload network check: manual project builds prohibited; awaiting normal hosting/CI release controls, not performed or claimed here.

# Production rollout attempt (December 10, 2026)
- [x] Owner approval recorded for exact 0018–0021 and coordinated reviewed frontend; all four SQL hashes and source 7283a3f verified; approved files unchanged.
- [x] Attempt exact 0018 through native tracked migration tooling; failed with 42703 because production platform_customers.deleted_at is absent; rollback/catalog and unchanged newest 0017 hash verified.
- [x] Full isolated suite: 78 files / 675 tests; exact-head host preview build succeeded; incumbent homepage read-only fetch and 14 total/13 active/1 inactive cron state confirmed.
- [ ] Resolve production schema prerequisite: separately approved additive missing column or fresh approved revised packet, with real-catalog fixture checks; no new SQL authorized/applied here.
- [ ] Apply 0018–0021, verify ACL/catalog, coordinate managed cron binding and deploy dependent functions: held on failed prerequisite; no new deploy receipts.
- [ ] Confirm full release build/security evidence and publish coordinated reviewed frontend: held on database/backend prerequisite; publication authorized but source not release-ready.
- [ ] Provider-only trusted network-header and production configuration assurance remains unverified.

# Arborist + quote workflow (GCP)
- [x] GCP-Q-000054: original preview/save failures not reproduced in fresh authenticated local/published mobile sessions; explicit preview layers/focus and persistent customer resolution errors hardened; authorized scope/customer saved and reopened, 42 focused checks pass, build OK; no publication. Separate manual typecheck not run (automatic harness gate).
- [x] Replace new disposal pairing with independent customer add-ons; 68 focused tests and 238 isolated SQL checks; editor/reopen and public mobile/desktop fixtures verified; no production writes or publication.
- [x] Fix mobile deposit/save controls and readable scope; 28 focused tests pass; owner-authenticated PPS-Q-000007 update and version 2 readback verified without sending or publishing.
- [x] Final narrow fix: preserve required tree descriptions in disposal scope and block disabling with unrelated choice groups; 22 affected tests pass, preview build OK, public/PDF scope plumbing reviewed; no publication or real records/messages
- [x] 1. Private arborist quote link (guest form, staff send/disable/replace)
- [x] 1a. Suppress GA/Ads/Meta + app analytics on private link page
- [x] 2. Arborist report -> customer quote draft (staff-only, price confirmation, dedupe)
- [x] 3. Customer-selectable quote options (required / optional / pick-one groups, server-authoritative approval, invoices use chosen lines)
- [x] Restricted permanent climber login and office provisioning; isolated own-report/photo/disabled-account checks and live grants verified
- [x] Deterministic report conversion, whole-job override, hauling default and opt-in disposal alternatives; save/reopen mock verified
- [x] 70 affected app tests, 196 isolated report/quote/climber checks, desktop/390px intercepted preview checks; migration and functions deployed, website unpublished
- [ ] Actual climber-account sign-in, recovery, submission and office realtime readback: requires owner-provided identity and authorization to create/use real account/report (not performed under no-real-record constraint)

# Cinematic homepage preview (GCP)
- [x] Hidden noindex /preview/cinematic-home with poster-only hero, two service quote paths, player ready for films
- [x] Reviewed films + chapter times wired; real-film QA at 4 sizes, proofs in docs/qa/gcp-cinematic (still unpublished)
- [x] First-frame posters, 375 framing, compiled-build default-autoplay QA, breakpoint source swap
- [ ] Owner review of preview and explicit decision to swap into /: waiting on owner

# Defensive security remediation (December 2026)
- [x] Effective catalog, policy, storage and complete function/caller inventory (report in docs/security)
- [ ] Compatible RPC and browser-bypass rollout: proposed SQL passes isolated postconditions; blocked on exact SQL approval
- [ ] Positive edge authorization rollout: staged; deployment depends on approved migration and cron credential verification
- [ ] Portal/privacy rollout: implemented and locally tested; dependent migration/deployment not approved
- [ ] Payment rollout: implemented and isolated fixtures pass; depends on approved migration/deployment
- [ ] Toolchain: requested core packages patched, frozen install passed; remaining advisories and hosting verification listed in report
- [x] 92 targeted tests, automatic type/build gate, and evidence report; full production SEO build/deployment still unverified

# Second defensive audit pass
- [x] Workspace/business ownership and global-role boundary implemented; effective live metadata and synthetic command tests verified (SQL still unapplied)
- [x] Single-use portal redemption/session and URL privacy implemented and isolated tests pass (rollout requires SQL approval)
- [x] Bounded chat, verified uploads, recipient scope and linked job/visit validation implemented and targeted tests pass
- [x] Closed/published/expired quote transitions and compatible replay implemented; isolated SQL tests pass
- [ ] Scheduler identity repair: retain cadence/active flags; pending exact SQL and managed binding approval
- [x] Pinned direct floating runtime imports, 139 affected tests, 10 Deno handler checks and automatic build gate pass; deployment and full CI remain unverified

# Public local SEO and lead journey (separate marketing change)
- [x] Owner pricing privacy and HTML discovery: individual quote factors, 45 targeted tests, generated SEO gate PASS (55/55 established targets reachable, 66 public page privacy checks, 2249 HTML links); no publication, evidence in docs/qa/PUBLIC_PRICING_DISCOVERY.md
- [x] Align cost guide, local quote scope and palm/city FAQs without unverified service rates
- [x] Shared visible comparison and semantic service/area/quote links in runtime and initial HTML
- [x] Individual existing-work photo gallery without invented job pairs or locations
- [x] 26 focused tests, isolated real prerender + SEO gate (72 routes/67 canonical URLs/971 internal links/162 schemas), mobile and desktop checks; no publishing
- [ ] Full production-bundle + post-build gate evidence: environment supplies only automatic build OK, not production artifacts; manual project builds prohibited here. Isolated prerender/SEO verification completed, not misreported as a production build.

# Final compatibility/security verification
- [x] Header-first relay and confirmed PPS legacy contract; synthetic checks only
- [ ] Structural privilege, temporary-password, tenant/profile and site-asset boundaries; exact SQL approval required before application
- [x] Managed password UI/handler, 123 synthetic/security/public regressions and mobile checks; source only
- [x] Supported hosting evidence, compatible document CSP/privacy and final staged/deployed report; actual response headers require provider configuration

# Focused homepage image/performance follow-up
- [x] Responsive hero and thumbnail delivery, matching initial-HTML priority and platform-only cold-start hints
- [x] 27 focused tests; phone/desktop app checks and eight resource-fixture cases; real isolated prerender/SEO/delivery gates pass; automatic build OK; no publication
- [ ] Full production-bundle verification: manual project builds prohibited; automatic validation exposes no production artifacts. Isolated evidence and exact limitation recorded in docs/qa/HOMEPAGE_IMAGE_DELIVERY.md

# Authorized rollout follow-up
- [x] Final owner-review v1 packet: four immutable ordered SQL files/hashes and proposed journal/snapshots; 15 isolated catalog tests; active journal unchanged, no live writes/deployment/publication
- [x] Close legacy Jobber fallback using verified existing project binding; real sync/status/refresh handler fixtures pass
- [x] Stage service-only SQL yearly allocator; anonymous application/lead contracts, atomic limits and recovery privacy verified; 56 final focused tests, 674 full-suite tests and five Deno entry points pass
- [ ] Public network-header production assurance: host trusted peer-header convention undocumented; global atomic budgets independently enforced, confirm trusted peer before rollout
- [x] Payment regression repairs: 40 new handler/location tests, 103 targeted checks; actual 0017 draft/25% fixture and phone/desktop receipt/refusal verified; no charges/publication
- [x] Independent Terminal deployment: scoped metadata resolution, successful receipt and live invalid-session 401; no mapping/credential changes
- [ ] Checkout coordinated deployment: repaired and tested, blocked by absent live reconcile_stripe_payment and exact pending SQL approval; details in docs/security/PAYMENT_REGRESSION_FOLLOWUP.md
- [ ] Forward database rollout: owner confirms pre-existing exact-SQL approval requirement; review v1 packet awaits explicit approval before any live write
- [ ] Coordinate managed cron repair before worker deployment: blocked by forward-write approval and binding/job compatibility verification
- [x] Patch verified compatible dependencies and both locks; run synthetic security/recovery/public regressions and report current production/development advisories
- [x] Report actual live catalog/deployment evidence and remaining release-build limitation; no frontend publication
- [x] Receiver deployed with source fingerprint receipt and neutral GET 405 readback; cron aggregates checked, workers held for managed binding coordination
- [x] Compatible patches, frozen install, 191 targeted/562 full tests; native Bun production scan clean, npm 0 high/critical with six moderate full-lock/one low production residuals
- [x] Original pre-audit SQL restriction and newest live Drizzle 0017 fingerprint verified; exact pending SQL unchanged, report in docs/security/ROLLOUT_FOLLOWUP.md
