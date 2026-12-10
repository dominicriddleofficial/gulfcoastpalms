# Authorized rollout follow-up — December 10, 2026

Final review-only SQL and proposed ordered metadata are now in `owner-review-v1/README.md`; they supersede this historical release sequence. The active journal is unchanged. No frontend publication is authorized; an isolated security-only release versus the current head's queued marketing is a separate owner decision.

## Actual rollout, not source-only claims
- Only `receive-external-lead` was explicitly deployed. Tool receipt: success; submitted source/settings SHA-256 `11751cdb7aacfecb4b59eee22736d05781c802d36f74c9d122559655df9ceb0b`.
- Deployed ordinary GET returned HTTP **405** and the expected neutral `Method not allowed` body. This verifies running handler behavior, not an independently downloaded revision/source hash. No valid lead, notification, provider call, email, SMS, payment or OAuth exchange was tested live.
- Receiver dependency now uses exact `npm:zod@4.6.7`; header-first, matching-dual and incumbent PPS body-only contracts retain their synthetic tests. Configured integration credential presence checked by names-only secret tooling; no secret values read or rotated.
- No other function deployed, no frontend publication, no database write. Migration-dependent handlers and cron consumers remain held.

## Original approval evidence
This is not based on newly generated security notes. Read directly with:

`git show 06927b68379c28d76ed5c4dee63399503623f431:CLAUDE.md`

At pre-audit lines 91–93:

> DATABASE SAFETY
> Never run a write query (UPDATE, DELETE, INSERT, ALTER, DROP) without showing me
> the exact SQL first and getting explicit approval. Read queries are fine.

The latest request explicitly says to surface a genuine pre-existing forward-write restriction if found. This one names ALTER, INSERT and UPDATE without limiting it to rollback. Therefore no forward migration was applied on the disputed premise. No platform approval refusal/card occurred: the blocking evidence is the owner's actual pre-audit instruction, not a tool refusal or newly generated requirement.

Exact reviewed SQL remains unchanged:
- `supabase/migrations/20261210031000_defensive_security.sql`: `21a56c9c1d0f0500b0544416f8936f75c02b3ef308c823b9760b86e6c8e04616`
- `supabase/migrations/20261210033000_security_second_pass.sql`: `ae93fccc66a659d8d3ff086426ec3ab985bf9039f7d8e52e87d16294e0bbc0e0`
- `docs/security/security-compatibility.pending.sql`: `e28ed39291814129bdcd05ffdcd8c2c6eedec0214ef16e8aa21511c8ef4811cb`

All three were reviewed and their isolated fixtures passed. They remain pending, not newly inserted into the Drizzle journal. Journal/snapshots and historical SQL were not rewritten. The first forward migration removes direct public intake rights and requires coordinated frontend release; applying it while withholding the new frontend would break incumbent career forms. No attempt was made to hide that sequencing dependency.

## Live catalog / migration evidence (read-only)
- Newest actual `drizzle.__drizzle_migrations` row: **id 18**, created_at **1794251206929**, hash `c548c4ae066bb8b2abbada36b6aad18737a583cc6960e91b84d164aa8eaadc4e`, exactly matching `0017_pps_option_deposit_same_invoice.sql`.
- Preceding live hashes exactly match repository 0014, 0015 and 0016. No newer migration was applied.
- Queue RPCs still effectively executable by anon/authenticated. Public table count **120**; structural browser privileges remain on **114 anon / 117 authenticated** tables.
- `portal_redeem_link`, `security_password_ready`, `reconcile_stripe_payment` absent; browser password-flag UPDATE remains true. These are live exposures, not completed fixes.
- Cron aggregate: **14 jobs, 13 active / 1 inactive, 1 Vault-bound, 7 containing Authorization, 8 containing embedded JWT-shaped material**. Vault binding count **1**. No commands, secrets, recipients or identities emitted; no schedule/active flag changed or worker invoked.
- Managed cron repair requires the supported `cron_auth` rebinding path before consumer replacement. It was not called: it writes managed bindings and does not establish that every existing HTTP job would accept new guards. No substitute credential or hand-authored scheduler SQL was used.

## Dependency changes and evidence
- Registry verified: Zod **4.6.7**, resolver **5.2.2**, lodash **4.18.1**, cross-spawn **8.0.0**, image tools **10.0.1** (supports Vite 7 and Sharp ^0.35.0), TypeScript ESLint **8.75.0**. Vite stays **7.3.8**, SWC **4.3.3**, Sharp **0.35.6**. Image tools 11/12 require Vite 8 and were rejected rather than forced.
- Range-compatible transitive updates include brace-expansion 1.1.22/2.1.8, minimatch 3.1.5 and newer appropriate copies, browserslist 4.29.6, flatted 3.6.1, form-data 4.0.7, picomatch 2.3.2/4.0.7, patched ws/DOMPurify/proxy-addr/body-parser/fast-uri/ip-address/Hono, sucrase 3.35.1 and qs within declaring ranges. No new blind major override added.
- Form errors use v4 `issues`, generic form types explicitly require object output, enum error options use v4 API; sanitization, optional contacts, emergency required phone, acknowledgment and resolver transforms tested. MCP plugin regenerated its exact Zod imports from source; MCP graph cached without executing tools. Restricted-climber Zod import patched in source only, not deployed.
- Final native production scanner: **63 packages, no known vulnerabilities (0 high / 0 critical)** against `bun.lock`.
- Final npm full-lock audit: **6 moderate, 0 high, 0 critical**. npm omit-dev: **1 low, 0 high, 0 critical**. Different advisory aggregation/classification surfaces are reported separately, not silently equated.
- Remaining npm findings: legacy Drizzle/esbuild-kit fixed ~0.18.20 range, typography's exact postcss-selector-parser 6.0.10, plus npm's low esbuild advisory against 0.27.7. No compatible upstream fix exists for the exact old loader/parser ranges; no forced major override was applied. Actual installed graph audit has not been represented as a deployed edge lock audit.
- Frozen Bun install passed: **957 installs / 1056 packages, no changes**. Both project locks updated. No new edge runtime lock imposed; newer Deno lock compatibility remains unverified. Receiver uses exact imports and deployment receipt, not a claimed frozen transitive edge graph.

## Tests and UI
- Cumulative targeted suite: **22 files / 191 tests passed**, including isolated database/catalog/payments, portal, message scope, external partner contracts, first-password flag, mobile owner recovery/old history key/Retry/reauth, reset-password and private referrer/trackers, public journey/form mocks, hero delivery and quote/deposit regression.
- Full suite: `TZ=America/Chicago bunx vitest run --maxWorkers=2`: **73 files / 562 tests passed**. Existing synthetic outage/cache/error-boundary warnings are expected fixture output.
- **11 critical handler roots** passed `deno check --no-lock --config /tmp/rollout-deno/deno.json` with isolated automatic dependency resolution. An initial local-node_modules resolution failure was corrected by the isolated config, not by changing project deployment configuration.
- Reset-password now validates an already-consumed live recovery session on lazy-page mount and refuses unverified events; stale checks cannot reopen after sign-out. Four new mocked recovery tests pass; no real email/password action.
- Mobile 390×844 login and `/reset-password`: no horizontal overflow, no page errors, tracker suppression true, no-referrer, zero tracker scripts. External traffic blocked. Screenshots visually reviewed. Authenticated dashboard/first-password flows verified with mocks, not a real account mutation.
- Automatic preview type/build latest checked: **04:13:46 UTC, build OK**. Intermediate Zod typing failures corrected before that success. No manual project build/typecheck run, as prohibited by this environment.

## Release build and remaining blockers
The requested full release build/prerender/SEO run cannot be honestly claimed here: the harness does not expose production artifacts and the environment prohibits running the project's builds manually, including a copied full project build as a workaround. Existing CI runs the actual build with prerender/SEO/home delivery gates; this change adds bounded synthetic regressions and HTML/manifest artifact retention. No CI run receipt is available and no CI trigger/deployment was asserted.

Still required before calling the app fully operable after the security rollout:
1. Owner's explicit approval of the exact pending forward SQL above, followed by supported ordered tracked migration application and live postconditions.
2. Managed cron credential/job coordination and verification before deploying dependent workers, retaining the inactive review job.
3. Separate owner decision on exact frontend release scope to avoid breaking old direct-upload/intake/Jobber callers; current head includes unpublished marketing, so no automatic publication is authorized.
4. Real production build/SEO/CI receipt; frozen compatible edge-runtime lock evidence for dependent handlers; provider callback/location assumptions and supported hosting response headers remain as previously documented.
5. Independent historical assignment audit if prior trust was compromised; no assignment rows modified or promoted.

The payment transaction source and synthetic dedupe/state/deposit tests pass, but live reconciliation RPC is absent and the new webhook was not deployed. No historic payment replay, customer inspection or live financial action occurred.