# Approved production rollout attempt — December 10, 2026

## Result: stopped at the first production migration

The owner explicitly approved the four exact SQL files in owner-review v1 and separately authorized the coordinated security/marketing frontend release. Approval is no longer the blocker for those exact files. No approved SQL was changed.

Source examined: `main`, `7283a3f3f7961f9416bcd43cf5432f1c5439e358`, initially clean. The separate Core Command project was not accessed. All reviewed marketing, pricing privacy, gallery and performance work remains intact.

## Exact SQL and native migration attempt

All four on-disk SQL SHA-256 values match the owner's explicit approval:

| Order | Packet path under `docs/security/owner-review-v1/migrations/` | SHA-256 | Production status |
|---|---|---|---|
| 0018 | `0018_defensive_security.sql` | `21a56c9c1d0f0500b0544416f8936f75c02b3ef308c823b9760b86e6c8e04616` | Attempted through native `lov_database.migration`; failed and rolled back |
| 0019 | `0019_security_second_pass.sql` | `ae93fccc66a659d8d3ff086426ec3ab985bf9039f7d8e52e87d16294e0bbc0e0` | Not attempted; ordered predecessor failed |
| 0020 | `0020_security_compatibility.sql` | `3c5ff74642848ee5c2e70812707a41e8645f5a5c8536c4739f87295244f13d77` | Not attempted |
| 0021 | `0021_security_entrypoints.sql` | `c3a85b4c4fbfadddfd1068018c9f5aab2f42b11e806132c07ff58177943c0d9f` | Not attempted |

The native ingestion operation accepted the first raw SQL submission but PostgreSQL rejected it with **42703: column `deleted_at` does not exist**, position 14432. In the approved file, line 300 creates `platform_customers_email_literal_idx` with `WHERE deleted_at IS NULL`; line 305 also uses `c.deleted_at`. Read-only production `information_schema.columns` confirms `public.platform_customers` has no `deleted_at` column. The same dependency appears in 0019. This is a real production schema incompatibility, not an unavailable publish operation or a renewed demand for approval on the already approved bytes.

Before and after the attempt, the newest applied Drizzle row is unchanged:

- id: **18**, corresponding to **0017**
- created_at: **1794251206929**
- hash: **c548c4ae066bb8b2abbada36b6aad18737a583cc6960e91b84d164aa8eaadc4e**

After rollback, `security_actor_matches(uuid)`, `security_rate_windows`, and `reconcile_stripe_payment(...)` remain absent. No new migration/journal/snapshot files remain from the failed native operation. The tool's incidental bracket-notation change to `drizzle.config.ts` was restored to the original source. No manual migration bookkeeping, catalog writes, historical replay or workaround SQL was used.

The local pre-existing ZIP hashes to `ee0cf5e8d5937d66f9f36d7b05a6a91e312624c0cfa94dba5da998df52c9fdea`, rather than the ZIP hash in the request. This discrepancy was disclosed; the four individually approved SQL hashes all match, so it did not prevent the exact-file attempt. The approved packet and ZIP were not edited.

## Verification and separate release statuses

| Area | Evidence / status |
|---|---|
| Synthetic regressions | **78 files / 675 tests passed**, full Vitest run, `TZ=America/Chicago`, two workers; includes owner packet catalog, actual public entrypoint handlers, payment/deposit/Terminal fixtures, portal/privacy, recovery and dashboard/crew regressions. No real provider effects. These fixtures do not establish compatibility with the missing production column. |
| Host build | Preview build `br_7d122e87-3b89-5b08-84db-6deac80ef7e6` succeeded for exact reviewed source SHA, finished `2026-12-10T04:49:11Z`; host reported preview in sync. Latest local observability entry: build OK at `2026-12-10T04:59:12Z`. |
| Release build / SEO | Host checks returned no configured check results for that SHA. No new full production build, prerender/SEO artifact or CI receipt is claimed; manual project builds are prohibited in this environment. Earlier isolated SEO/image evidence remains in the existing QA reports, not upgraded to release evidence. |
| Security scan | App MCP scan complete/current, no findings. Database scan stale: two informational and two warning findings; supply-chain scan stale, no findings recorded. No claim of a current clean security or dependency audit. |
| Ordinary public verification | Existing production homepage fetched successfully without submissions; relevant GCP title, 32 HTML anchors, no reviewed `data-gcp-home-hero` hint in the incumbent HTML. Not evidence that queued frontend changes are published. |
| Database | No migration applied; postconditions unavailable because approved 0018 fails. |
| Backend deploy receipts | None for this request. All migration-dependent handlers remain held; prior independently deployed receiver/Terminal receipts are not new rollout receipts. |
| Managed cron binding | Not invoked: no cutover follows the failed prerequisite. Vault secret presence checked only (one). Cron remains **14 total / 13 active / 1 inactive**, before and after; no job names/schedules/flags changed, no commands/tokens printed, no workers forced. |
| Frontend publication | Not requested from hosting because prerequisite migration/backend confirmation failed. Coordinated publication is authorized, but the source is **not release-ready**. No alternate project or unrelated work released. |
| Provider-only assurances | Trusted visitor peer-header convention and production provider/header settings remain unverified; no live webhook replay, charge, message, customer submission or account mutation used to check them. |

## Concrete remedy required

Preserve the four approved files. Review and test a **separately approved additive prerequisite** supplying the missing nullable `public.platform_customers.deleted_at` column, with the isolated fixture baseline reflecting the actual production catalog, before retrying the same four byte-exact files through native tracking. Alternatively, the owner may approve a revised packet that removes that unsupported dependency; that would require fresh approval for changed bytes. Neither alternative was authored or applied during this attempt. Additional catalog compatibility must be checked before asserting the prerequisite alone makes all four migrations deployable.

After the schema prerequisite is resolved: re-read live journal hashes, retry exact ordered native ingestion without replay, verify ACL/catalog postconditions, perform supported cron binding with preserved schedule/activation proof, deploy matching dependents, obtain actual release-build/security evidence, then publish the authorized coordinated frontend. The failure is not solved by another native ingestion of the unchanged SQL against the unchanged catalog.