# Second defensive audit pass — December 10, 2026

This report supersedes the preceding report's portal bearer-session design and critical dependency count. **Still not release-ready; nothing was published.** All implementation changes are in the repository. Neither proposed migration has been applied; no function deployment was requested or verified. Do not interpret an automatic compilation or a local SQL fixture as live deployment evidence.

## Actual live metadata / staged postconditions

Final read-only live recheck: authenticated workspace INSERT=true, workspace owner_user_id UPDATE=true, business workspace_id UPDATE=true, global user_roles INSERT=true, anon sms_opt_outs SELECT=true; portal_redeem_link does not exist. Thus these remain **live exposures**, not completed live fixes.

Live command policies: workspaces has a permissive ALL ownership/global-admin policy plus a restrictive climber policy; user_roles has owner-based INSERT/UPDATE/DELETE and admin SELECT plus restrictive climber policy. A non-climber can pass the climber restriction; it is not an ownership trust boundary. Browser grants include mutations on workspaces, businesses and user_roles. Incumbent assignment rows were never queried, changed or promoted; only aggregate role counts from the preceding pass were used.

Local isolated PostgreSQL postconditions: workspace provisioning and ownership reassignment blocked by command/column grants, restrictive policies and identity trigger; business workspace reassignment also blocked; existing owner can edit workspace metadata; global role writes blocked even for owners and even after an alternate INSERT grant; service onboarding works without any global-role auto-promotion. RLS/UI helper EXECUTE explicitly preserved after PUBLIC revocation. The alternate-global-grant test exposed a missing explicit helper grant in the first draft migration; that draft is corrected and tests pass.

## Exact SQL requiring approval

1. `supabase/migrations/20261210031000_defensive_security.sql` — revised draft, now explicitly retains required authenticated helper/UI execution.
2. `supabase/migrations/20261210033000_security_second_pass.sql` — new draft, depends on the first.

Both files must be reviewed and approved byte-for-byte under the project's standing database safety rule before applying through the normal migration tool. Neither migration changes incumbent roles, workspace ownership rows, customer rows, historic balances or charges. Test schema changes exist only in isolated local fixtures. Fresh service onboarding is allowed; normal per-business membership management stays separate from authority to mutate global admins.

Existing ownership/role assignments might predate the proposed closure. This pass cannot establish their historical legitimacy. Independent examination of assignment/ownership audit logs and trusted onboarding records is needed; no customer or auth records were enumerated and no automatic cleanup or trust bootstrap was performed.

## Implemented extension

- Browser workspace INSERT/DELETE and identity-column UPDATE revoked, residual column grants removed; restrictive command policies and immutable identity trigger protect alternate paths. Businesses receive equivalent creation/identity protection and metadata updates scoped to the owning workspace or incumbent global admin. Global role INSERT/UPDATE/DELETE become service-only with restrictive denial policies; normal authorized membership management remains on user_business_access.
- Global SMS opt-out phones/reasons have no client read/write grant; service processors retain access. Prior queue/matching RPC remediation remains staged.
- Portal magic links redeem once under a row lock, into a separate hashed 30-minute session. Refresh uses that session, not the link. Early HTML removes token query parameters before app startup; current portal navigation also strips them, and only the separate session is kept in same-origin sessionStorage. Replay/expiry/storage-refusal fixtures pass. Previously consumed bearer-style links will require a fresh link after rollout; no real link was issued.
- Public chat accepts only user/assistant messages, at most 20 messages, 2,000 characters each and 12,000 total; streaming request bytes capped at 32 KiB. Atomic limits are 20 calls/client/hour plus 200 project calls/day, keyed from request network metadata rather than supplied visitor_id. These are conservative request-count limits, **not a dollar-denominated spending ceiling**; existing model/transport/output behavior was not changed and no provider inference was run.
- Applicant upload request capped at 6 MiB and file at 5 MiB. Extension/MIME plus PDF/OLE/OOXML/audio header identification checked; private paths and expiring server proofs preserved. No malware scanner, quarantine or abandoned-upload cleanup was added. The prior three direct-insert career screens and edge-based trimmer screen already use the server-gated workflow; notify-lead remains internal. Incumbent uploads and application records unchanged.
- Staff document email validates saved customer email, document number, optional total/brand, bounded fields, official document URL and copied-recipient allowlist. Arbitrary tenant recipients/links rejected. Generic staff SMS now validates saved recipients even when business_id is supplied. Assigned crew uses a special on-my-way gate bound to saved job assignment and saved phone, with approved ETA values and a server-generated template; arbitrary body recipient/text ignored. The message preview is read-only and matches the server template.
- create-platform-job now validates the supplied quote's business/customer relationship in addition to customer/property checks. update-visit-status verifies a supplied visit belongs to the exact native job/mirror, rejects unrelated fallback IDs, and limits non-office crew updates to assigned jobs. Actual handler negative fixtures confirm mismatched visits return 403 before writes.
- Option approval keeps approved replay ahead of new eligibility checks, while new approval requires a published, nondeleted, same-business customer quote in an eligible unexpired state. Standard approval/changes use a service-only locked transition RPC with equivalent checks; public pricing keeps its single-read contract and excludes unpublished drafts while retaining accepted/converted reads. Paid invoice receipt reads remain unchanged. Canonical staff approval SMS links retained.
- Direct floating runtime imports pinned to the verified SDK versions. Deno cache/check resolves current handler graphs; `runtime-lock-candidate.json` is an audited **local candidate**, not a claimed deployed lock. Deno 2.8.3 produces format v5; deployment-runtime compatibility must be checked before installing it into a deployed function. It is kept under docs rather than silently imposing a potentially incompatible edge lock.
- Private error reports no longer carry full URLs/customer IDs/query tokens or private error stack contents. Sensitive direct-load tracker tests cover portal, staff, quote/pay and arborist paths; marketing configuration remains. No untested broad CSP was added. Existing hosting headers/CSP still require actual hosting verification.
- Critical cross-spawn advisory removed with exact 8.0.0 override; CI Node pinned to 24.23.0 via a pinned action, Bun remains 1.4.5. Vite remains supported 7.3.8, SWC plugin 4.3.3, Rollup 4.70.2, Vitest 5.1.2, Router 7.18.7, MCP SDK 3.6.4. Frozen install passed. Updated audit: **19 advisories: 0 critical, 9 high, 9 moderate, 1 low**. Zod and remaining legacy/Lighthouse transitive advisories are not claimed fixed (`dependency-audit-second-pass.json`).

## Executed checks

- Final affected run: **15 files / 139 tests passed** with `--maxWorkers=2`. Security fixtures include 30 local database tests, 14 authorization, 15 policy, 10 chat/uploads, 4 portal credential, 9 messaging and 2 actual visit-handler tests. Existing privacy, quote/deposit and owner recovery tests also pass.
- Deno checks: **10 handler roots passed**: application-upload, customer-portal-data, send-sms, send-quote-email, send-invoice-email, jobber-oauth, chat-assistant, update-visit-status, create-platform-job, approve-quote. Imports resolved only; no handler ran against providers. Initial failures (local schema auth usage, explicit policy-helper EXECUTE, crew union/relationship types and upload buffer types) were fixed and rerun.
- Automatic app type/build gate passed at 03:36:40 UTC. The harness does not retain compiled dist files here; the earlier standalone SEO command failed for missing dist/sitemap.xml. A full release-CI production build/prerender/SEO run is still unverified; no manual app build/typecheck was run contrary to the environment's automatic-gate rule.
- No actual scheduler execution, real email/SMS, charges, OAuth reauthorization, external customer data transfer, secret rotation or disclosure, browser offensive probes or real-device/Safari test.

## Scheduler evidence and unresolved coordination

Read-only cron metadata retained exact schedule/active flags; raw command bodies or embedded values were never emitted. Literal JWT-shaped material occurs in process-email-drip-every-5-min, process-review-queue (disabled), process-recurring-contracts-daily, process-sms-queue-every-minute, refresh-kpi-snapshots-15m, system-health-probe-5m, eod-nudge-ryan and eod-nudge-dominic. The two eod-nudge jobs lack an Authorization header. process-yearly-reminders-daily uses Vault authorization; Jobber auto-sync is a SQL helper. No job was altered, reactivated or invoked.

Atomic scheduler/consumer migration is **not done**: the project's exact-SQL approval rule and managed cron binding repair must be satisfied first. Use the managed `cron_auth` rebinding/scheduler tooling, not guessed credentials or hand-authored HTTP cron SQL; preserve each existing schedule and active flag, including disabled reviews. No provider secret is requested or guessed. Runtime acceptance of the current stored cron identities was not verified; new exact internal guards must not be deployed ahead of coordinated repair. Source-pinned consumers alone do not prove cron compatibility.

## Remaining release limits

- Exact SQL approval/application, post-application effective catalog verification, scheduler repair and explicit function deployment/readback.
- Full release CI build/prerender/SEO, compiled browser privacy/takeover checks and actual hosting header/CSP behavior.
- Historical ownership/global-admin assignment legitimacy needs independent audit-log examination; nothing was promoted or removed.
- Legacy global Jobber fallback/backfill scoping, independent revocable legacy document capabilities, fully transactional intake notification dedupe, upload malware handling/cleanup, and the 19 residual dependency advisories remain incomplete from the preceding pass.
- No live provider/collection/cron verification; no real Safari or mobile-device claim. Do not publish or call the overall remediation complete.

## Changed paths in this pass

- `.github/workflows/perf.yml`
- `AGENTS.md`
- `bun.lock`
- `docs/security/dependency-audit-second-pass.json`
- `docs/security/runtime-lock-candidate.json`
- `index.html`
- `package-lock.json`
- `package.json`
- `roadmap.md`
- `src/components/platform/schedule/OnMyWaySheet.tsx`
- `src/components/platform/schedule/VisitActionPanel.tsx`
- `src/lib/portal-session.ts`
- `src/main.tsx`
- `src/pages/platform/PlatformSchedule.tsx`
- `src/pages/portal/CustomerPortal.tsx`
- `src/test/preview-no-tracking.test.ts`
- `src/test/security/approve-options-baseline.sql`
- `src/test/security/catalog-and-payments.test.ts`
- `src/test/security/chat-and-uploads.test.ts`
- `src/test/security/messaging.test.ts`
- `src/test/security/portal-session.test.ts`
- `src/test/security/visit-links.test.ts`
- `supabase/functions/_shared/attachment-proof.ts`
- `supabase/functions/_shared/authorize.ts`
- `supabase/functions/_shared/chat-input.ts`
- `supabase/functions/_shared/crew-message.ts`
- `supabase/functions/_shared/document-email.ts`
- `supabase/functions/application-upload/index.ts`
- `supabase/functions/approve-quote/index.ts`
- `supabase/functions/arborist-link/index.ts`
- `supabase/functions/chat-assistant/index.ts`
- `supabase/functions/create-platform-job/index.ts`
- `supabase/functions/customer-portal-data/index.ts`
- `supabase/functions/jobber-oauth/index.ts`
- `supabase/functions/manage-climber-access/index.ts`
- `supabase/functions/process-email-drip/index.ts`
- `supabase/functions/process-email-queue/index.ts`
- `supabase/functions/process-recurring-contracts/index.ts`
- `supabase/functions/quote-ai/index.ts`
- `supabase/functions/release-readiness-check/index.ts`
- `supabase/functions/send-invoice-email/index.ts`
- `supabase/functions/send-quote-email/index.ts`
- `supabase/functions/send-sms/index.ts`
- `supabase/functions/terminal-connection-token/index.ts`
- `supabase/functions/terminal-create-payment/index.ts`
- `supabase/functions/update-visit-status/index.ts`
- `supabase/migrations/20261210031000_defensive_security.sql`
- `supabase/migrations/20261210033000_security_second_pass.sql`
