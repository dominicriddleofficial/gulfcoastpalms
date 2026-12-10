# Defensive remediation review — December 10, 2026

## Release status: NOT ready to publish or deploy

Current owner-review packet and sequencing are in `owner-review-v1/README.md`; they supersede release instructions below. No automatic frontend publication is authorized, and separately queued marketing work must not ride a security-only release. Exact SQL approval, supported migration registration and any isolated frontend scope are separate owner decisions.

This is a staged defensive implementation, not a completed live remediation. No frontend publication, production migration, explicit function deployment, real messages, charges, OAuth reauthorization, record enumeration or secret rotation was performed. Existing staff/business assignment rows and historical money rows were not changed.

The standing project rule requires showing exact SQL and obtaining explicit approval before database writes. The exact proposed SQL is `supabase/migrations/20261210031000_defensive_security.sql`. It has **not been applied**. Review and approve that exact file before applying it through the normal migration tool. Deploy dependent handlers only after its successful application and catalog postconditions. A source change or automatic compile is not proof of deployed runtime behavior.

## Evidence and checks

- Read-only effective production catalog: 76 public routines captured in `catalog-before.json`, using `has_function_privilege` rather than ACL text alone. Public/storage policies, role-inheritance query, schema CREATE privileges, bucket visibility, permission-column names, assignment aggregates and cron names/schedules inspected without customer enumeration.
- `anon` and `authenticated` cannot CREATE in public schema. Current search paths are pinned to public/empty paths; SQL bodies retained rather than wholesale rewritten.
- Existing `climber_deny_unrelated` policies are **RESTRICTIVE**, not permissive bypasses. Sensitive buckets (`applications`, arborist photos, financial files, job photos and platform documents) are already private. Public site-assets and SOP buckets remain public.
- Actual active business assignments: two owner and two office_manager mappings. Both kinds have communications/payments permissions; office managers do not have settings permission. No mappings were altered or promoted.
- Final live recheck: `read_email_batch(text,integer,integer)`, `delete_email(text,bigint)`, `move_to_dlq(text,text,bigint,jsonb)`, `enqueue_email(text,jsonb)` **still grant effective EXECUTE to anon and authenticated**, and service_role. This is a remaining live exposure, not a claimed fix.
- Local isolated PostgreSQL test applies the entire proposed migration against synthetic schema/rows. All four queue routines become anon=false, authenticated=false, service_role=true. Credential tables lose browser access; new tables have grants, RLS and no client policies. This is **local postcondition evidence only**.
- Final targeted run: `bunx vitest run src/test/security src/test/preview-no-tracking.test.ts src/test/arborist-link-token-safety.test.tsx src/test/analytics.test.ts src/test/view-quote-deposit.test.tsx src/test/pps-quote-options.test.tsx src/test/platform-auth-recovery.test.tsx src/test/platform-crew-intent.test.tsx src/test/platform-login-reauth.test.tsx --maxWorkers=2`: **11 files / 92 tests passed**.
- New tests: policy 15, positive authorization 14, isolated catalog/payment migration 14. SQL tests cover exact wildcard-containing mixed-case email, concurrent issuance limits, token rollback on queue error, caller-bound role lookup, single-use OAuth state, deposit/tip splitting, concurrent credits, failed-event retry, missing local registration retry, unpaid/mismatched state refusal and legacy provider-reference dedupe.
- Existing owner retry/crew-intent/reauth and quote/deposit tests pass after router/test-runner upgrades. Mock outage and offline-cache warnings are expected fixture output; a pre-existing React fetchPriority warning remains.
- Initial test failures were corrected: incompatible jsdom/esbuild realm, missing synthetic baseline helper, numeric scale in assertions, restored native history across inline-script tests and new matcher typings. Final automatic build/typecheck gate: **build OK at 03:19:06 UTC**.
- `bun install --frozen-lockfile` passed (Bun 1.4.5, Node 24.23.0). npm lock regenerated with scripts disabled. Stale bun.lockb removed.
- Standalone `node scripts/check-seo.mjs` **did not complete**: automatic harness does not retain `dist/sitemap.xml` in the checkout. A complete `bun run build` (including prerender and SEO) must run in release CI. No manual app build/typecheck was run because this environment requires the automatic gate. Do not interpret the automatic gate as a verified full production build/SEO run.
- No real-device/Safari checks, provider webhook deliveries, scheduler executions or live customer flows were run. No new function version is verified live.

## Implemented changes (pending backend rollout)

### Catalog and browser bypass

Forward migration revokes PUBLIC/anon execution from application definers; removes authenticated execution from privileged queues/global jobs/notification helpers and trigger routines without dropping triggers. Caller-identity helpers preserve authorized self evaluation and service calls; customer matching and numbering gain business checks. Credentials and portal token tables become service-only. Existing business scope is reinforced by restrictive policies, public intake insert policies removed, lead-file parent relationship checked, and direct browser writes to provider reconciliation records revoked. Assignments and historic balances are preserved.

### Runtime

Positive verified user + active role + saved-target business/action checks replace negative-only climber guards. Exact server credential gates global queue/cron workers; unsigned decoded service-role claims no longer authorize email processing. Messaging resolves camel/snake-case saved quote/invoice IDs and SMS legacy phone targets within permitted businesses. Specialized public capability and provider endpoints remain separate; MCP uses its updated verified OAuth/user-RLS SDK.

Jobber initiation/callback/refresh require an owner; status remains scoped staff-readable and sync allows owner/manager/office_manager. Redirect fixed to `https://gulfcoastpalmservices.com/platform/integrations/jobber/callback`. State is hashed, user/business bound, expiring and atomically single-use. No global token deletion; new tokens are business-scoped. Existing global connection is retained as legacy fallback. Browser callers now send the actual session and use safe status instead of reading credential tables.

Portal matching uses service-only SQL `lower(btrim(email)) = lower(btrim(parameter))`, not pattern matching. Atomic email/IP issuance limits precede matching, unknown/suppressed addresses receive success, and token/log/email queue commit together. Draft quotes/invoices/jobs are omitted, query failures do not become empty successful responses, and expiry/write errors are checked. Existing portal token remains a short-lived bearer for repeat data reads until expiry; misleading one-use email wording was removed, not falsely enforced by breaking subsequent loads.

Sensitive direct-load routes establish tracking suppression before GA/Ads/Meta configuration or idle loaders; crossing marketing/private boundaries starts a clean document so loaded trackers do not receive private SPA URLs. Private responses/header declarations use no-store/no-referrer. Global no-JS Meta image removed because the root HTML is also a dynamic-route fallback; **JS marketing tracking remains**, but the old no-JS homepage pixel is intentionally no longer retained. Actual hosting response headers/CSP were not verified.

Checkout ignores supplied return origin, uses canonical HTTPS production origin for both existing brand pay routes, respects explicit zero, charges only still-owed deposits and applies tips separately. Only nondeleted eligible sent/viewed/partial/overdue customer invoices can collect. GCP quote checkout remains prohibited. Existing open no-tip deposit sessions are reused. Terminal collection requires payment permission, same-business invoice/customer and a provider-verified location; no secret substring is stored.

Stripe signature uses asynchronous verification and neutral errors. Paid sessions and card-present success reconcile through one service-only transaction, checking a registered local intent and exact money/currency/customer scope, separating tips, locking invoice rows and deduping event plus payment/session. Failed/processing events can retry, any database error returns a retryable failure, legacy provider references cannot be recredited, and historic balances are not rewritten. Refund handling remains informational as before.

Applicant forms now use bounded server upload capabilities and validated submission instead of anonymous storage/table writes and notify_only bypass. Attachments retain private paths; proof binds path/expiry and untrusted URLs are refused. Existing applicant records/objects are not deleted. Malware scanning/quarantine and abandoned-upload cleanup are **not implemented**.

## Complete function inventory and expected boundary

- Public intake/utility: chat-assistant, customer-portal-request, submit-lead, submit-application, track-event, application-upload (new).
- Public capability: approve-quote, arborist-link (guest actions), create-checkout, customer-portal-data, get-invoice-public, get-quote-public.
- Provider signature: stripe-webhook.
- External integration credential: receive-external-lead.
- Internal server/global workers: notify-lead, eod-nudge, process-email-drip, process-email-queue, process-recurring-contracts, process-review-queue, process-sms-queue, process-yearly-reminders, refresh-kpi-snapshots.
- Staff/business/action: create-platform-job, dispatch-automation-event, geocode, jobber-sync (also server), maps-config, quote-ai, resend-approval-sms, send-invoice-email, send-quote-email, send-sms, terminal-connection-token, terminal-create-payment, update-address, update-visit-status.
- Owner/special administrative: invite-team-member, jobber-oauth, manage-climber-access, qa-run, reconciliation-audit, reconciliation-repair, release-readiness-check, system-health-probe.
- MCP: SDK verified OAuth + user-scoped RLS.
- `_shared`: not an endpoint. Original inventory contains 45 deployable functions; application-upload adds one.

## Remaining restrictions and operator/release work

1. Exact SQL approval and application are required; verify all effective grants/policies/storage postconditions after application. No live post-state is claimed.
2. Deploy and verify changed functions only after approved schema is present. Removal of old anonymous applicant/Jobber paths requires a separate owner release-scope decision; never publish unrelated queued marketing automatically. Frontend is not published.
3. Verify managed cron credentials against the new exact internal identity gates using approved scheduling repair/tools if needed; cron jobs were not modified or invoked. Existing cadence and inactive review cron remain unchanged.
4. Verify Jobber provider registration allows the fixed callback URL; no registration/reauthorization was attempted. Legacy global Jobber connection remains owner-managed; full per-business migration of that connection and scoping of the legacy global backfill routine remain incomplete.
5. Terminal locations must have provider `metadata.business_id` matching the business; no location value was guessed or configured. No collection tested against a provider.
6. Legacy sent UUID+shortcode document links remain capability-style links for compatibility; this is not a new independent revocable document-token system. Checkout does not require a new token that would break the already-published client. A bounded migration to stronger independent capabilities remains incomplete.
7. Sensitive-route network behavior is covered by local inline-script tests, not compiled-browser verification. Root JS marketing config is retained. Full hosting-header/CSP integration verification remains incomplete; no broad untested CSP was imposed.
8. Public lead/applicant duplicate-send concurrency beyond the existing checks is not completely remedied, and attachment malware scanning/cleanup is absent. External lead shared credential is not newly tenant-bound. Ordinary crew assignment-level enforcement and all administrative global-query scoping need further verification; current specialized climber isolation and existing authorized owner/office mappings remain intact.
9. Dependency audit is **not clean**: final npm lock reports 20 advisories (1 critical, 9 high, 9 moderate, 1 low), recorded in dependency-audit.json. The specifically upgraded Vite/Rollup/Vitest/Router/MCP packages are not flagged; remaining advisories include cross-spawn, Zod, legacy Drizzle tooling and Lighthouse/transitive utilities. Do not call this a completed toolchain remediation or a release-ready result.

## Exact pinned versions

- `@lovable.dev/mcp-js`: `3.6.4`
- `react-router-dom`: `7.18.7`
- `@electric-sql/pglite`: `0.3.14`
- `@lhci/cli`: `0.17.0`
- `@testing-library/jest-dom`: `8.0.0`
- `@vitejs/plugin-react-swc`: `4.3.3`
- `postcss`: `8.5.34`
- `rollup`: `4.70.2`
- `vite`: `7.3.8`
- `vitest`: `5.1.2`

## Changed paths

- `.github/workflows/perf.yml`
- `AGENTS.md`
- `bun.lock`
- `bun.lockb`
- `docs/security/REMEDIATION.md`
- `docs/security/catalog-before.json`
- `docs/security/dependency-audit.json`
- `index.html`
- `lighthouserc.cjs`
- `package-lock.json`
- `package.json`
- `public/_headers`
- `roadmap.md`
- `src/components/platform/PlatformLayout.tsx`
- `src/lib/application-upload.ts`
- `src/pages/careers/Groundsman.tsx`
- `src/pages/careers/PalmTreeTrimmer.tsx`
- `src/pages/careers/SalesOperations.tsx`
- `src/pages/careers/TeamLeader.tsx`
- `src/pages/pay/PayInvoice.tsx`
- `src/pages/platform/JobberOAuthCallback.tsx`
- `src/pages/platform/PlatformSettings.tsx`
- `src/pages/quote/ViewQuote.tsx`
- `src/test/arborist-link-token-safety.test.tsx`
- `src/test/preview-no-tracking.test.ts`
- `src/test/security/authorize.test.ts`
- `src/test/security/catalog-and-payments.test.ts`
- `src/test/security/policy.test.ts`
- `src/test/setup.ts`
- `supabase/functions/_shared/attachment-proof.ts`
- `supabase/functions/_shared/authorize.ts`
- `supabase/functions/_shared/climber-deny.ts`
- `supabase/functions/_shared/security-policy.ts`
- `supabase/functions/application-upload/index.ts`
- `supabase/functions/approve-quote/index.ts`
- `supabase/functions/create-checkout/index.ts`
- `supabase/functions/create-platform-job/index.ts`
- `supabase/functions/customer-portal-data/index.ts`
- `supabase/functions/customer-portal-request/index.ts`
- `supabase/functions/dispatch-automation-event/index.ts`
- `supabase/functions/eod-nudge/index.ts`
- `supabase/functions/get-invoice-public/index.ts`
- `supabase/functions/get-quote-public/index.ts`
- `supabase/functions/jobber-oauth/index.ts`
- `supabase/functions/jobber-sync/index.ts`
- `supabase/functions/mcp/index.ts`
- `supabase/functions/notify-lead/index.ts`
- `supabase/functions/process-email-drip/index.ts`
- `supabase/functions/process-email-queue/index.ts`
- `supabase/functions/process-recurring-contracts/index.ts`
- `supabase/functions/process-review-queue/index.ts`
- `supabase/functions/process-sms-queue/index.ts`
- `supabase/functions/process-yearly-reminders/index.ts`
- `supabase/functions/qa-run/index.ts`
- `supabase/functions/reconciliation-audit/index.ts`
- `supabase/functions/reconciliation-repair/index.ts`
- `supabase/functions/refresh-kpi-snapshots/index.ts`
- `supabase/functions/release-readiness-check/index.ts`
- `supabase/functions/resend-approval-sms/index.ts`
- `supabase/functions/send-invoice-email/index.ts`
- `supabase/functions/send-quote-email/index.ts`
- `supabase/functions/send-sms/index.ts`
- `supabase/functions/stripe-webhook/index.ts`
- `supabase/functions/submit-application/index.ts`
- `supabase/functions/system-health-probe/index.ts`
- `supabase/functions/terminal-connection-token/index.ts`
- `supabase/functions/terminal-create-payment/index.ts`
- `supabase/migrations/20261210031000_defensive_security.sql`
