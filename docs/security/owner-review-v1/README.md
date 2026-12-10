# Owner-review packet v1 — December 10, 2026

**Approval requested for the exact four ordered SQL files below; nothing has been applied or deployed.**
No approval is inferred from implementation authorization. Any change to these bytes requires a revised packet, an explanation, and fresh explicit owner approval.

## Final ordered production SQL

| Order | Proposed production path | SHA-256 |
|---|---|---|
| 0018 | `drizzle/migrations/0018_defensive_security.sql` | `21a56c9c1d0f0500b0544416f8936f75c02b3ef308c823b9760b86e6c8e04616` |
| 0019 | `drizzle/migrations/0019_security_second_pass.sql` | `ae93fccc66a659d8d3ff086426ec3ab985bf9039f7d8e52e87d16294e0bbc0e0` |
| 0020 | `drizzle/migrations/0020_security_compatibility.sql` | `3c5ff74642848ee5c2e70812707a41e8645f5a5c8536c4739f87295244f13d77` |
| 0021 | `drizzle/migrations/0021_security_entrypoints.sql` | `c3a85b4c4fbfadddfd1068018c9f5aab2f42b11e806132c07ff58177943c0d9f` |

The `migrations/` files are copy-exact final SQL. `manifest.json` hashes those files and all proposed metadata. Migrations 0018 and 0019 retain the previously staged SQL bytes. 0020 removes the standalone BEGIN/COMMIT wrapper from the previous compatibility candidate so tracked migration execution owns its transaction; its new hash requires approval. 0021 adds service-only yearly numbering and atomic public intake. No historical 0000–0017 SQL is rewritten.

## Drizzle registration and application boundary

`meta/_journal.json` is the complete **proposed**, not active, journal: current entries 0000–0017 are retained and contiguous 0018–0021 appended, strictly increasing after live created_at 1794251206929. Proposed snapshots chain from 0017's id using the project's existing empty custom-SQL snapshot convention. They are review material, not claims of introspected models. The actual active journal remains at 0017 so no automatic process can apply unapproved SQL.

After explicit approval, use normal Lovable tracked migration tooling with these SQL bytes in order. Let the tool register its actual journal/snapshots; verify contiguous order, timestamps beyond live 0017 and catalog postconditions. Do not manually edit the active journal or replay historical migrations. If tooling changes the SQL or cannot preserve this ordering, stop and request a revised approval.

## Evidence

- Four SQL files applied in order to isolated PostgreSQL fixtures; 15 packet tests pass, including proposed journal/snapshot checks.
- Actual upload/application/lead/Jobber handler fixtures: 35 tests pass; six actual browser-client/config contracts pass. Last complete suite: 78 files / 674 tests (before the additional journal test); latest focused run: 56 tests pass.
- Five changed server handlers pass Deno check; automatic preview build OK. No manual full Vite production build is permitted in this environment; no CI receipt is claimed.
- Current-source isolated real prerender/SEO/image gates pass: 72 route documents, 67 canonical URLs, 2249 HTML links, 162 schemas, 55/55 established targets reachable, 66 public pricing privacy checks, one six-candidate hero hint, no unrelated staff preload leakage.
- Phone/desktop browser fixture: real JPEG upload helper and application caller send publishable browser keys and reach /careers/thank-you; recovery direct-load and marketing-to-private transitions suppress trackers/referrers. All external requests intercepted; no real application, charge, provider exchange, or message. Synthetic invalid recovery link UI is not a verified real recovery session.

## Live read-only prerequisites

Newest applied migration remains 0017: id 18, created_at 1794251206929, hash c548c4ae066bb8b2abbada36b6aad18737a583cc6960e91b84d164aa8eaadc4e. One incumbent legacy connection and one exact configured GCP business match were verified without reading credentials. 14 cron jobs remain, 13 active and one inactive; one active direct SQL yearly scheduler runs with an owner-capable database role. Vault secret presence confirmed only. Public intake transaction/limit functions remain absent live.

## Remaining deployment constraints and owner decisions

1. Exact approval and normal tracked application of all four files, followed by live ACL/catalog verification. Handlers depending on these functions are not deployed.
2. Managed HTTP cron repair must use `rebind_secrets(credential="cron_auth")`. Its schema describes a write, with no documented dry-run; it was not called under the no-live-write instruction. No hand-authored HTTP cron SQL, secret edits, schedule/flag changes or worker invocation. Direct SQL yearly numbering does not require HTTP JWT or this managed HTTP repair.
3. The host's trusted visitor peer-header convention is not documented by available platform knowledge. Intake normalizes the rightmost peer (IPv6 /64, mapped IPv4; unknown shares a bucket), rejects forged left-hand peers in fixtures, and independently imposes global atomic budgets. Confirm the host overwrites/appends that trusted peer before claiming production per-network guarantees; no live provider effects were used to test it.
4. Frontend coordination is a separate owner decision: the current main branch includes the separately requested unpublished marketing/SEO/performance work. The hosting publication reference publishes the current saved version; it documents no arbitrary isolated commit selector. **Do not publish this head automatically or interpret this packet as approval to release unrelated marketing.** If exact security-only frontend isolation is unavailable, the owner must decide the coordinated release scope before removing incumbent anonymous bypass paths.
5. Full release build/CI and post-deployment handler behavior remain unverified. Original payment/portal dependent deployments remain held; no paid rows, roles, identities, storage visibility or customer records were changed.

## Guarded behavior

Jobber sync/status/refresh share the verified incumbent GCP binding and reject other-business legacy access before reading tokens; duplicate/missing mapping fails clearly. New explicitly scoped connections retain their tenant. Yearly SQL scheduling preserves existing eligibility, job status, dates and cron flags, using a service-only allocator while browser numbering stays tenant-checked.

Application uploads retain private storage and signed path/expiry proof, enforce 5 MiB files/6 MiB multipart streaming and real JPEG/PNG signatures; caller gateway settings accept non-JWT publishable keys without weakening those checks. Public leads enforce 16 KiB bodies and bounded contacts/messages, strip private URL/query/hash/referrer details, fix business/status/recipients server-side, atomically admit network/global budgets, commit contact dedupe/native+legacy lead/drip enrollment together, and claim alerts at most once. An alert provider failure is not retried automatically; the lead remains saved. No malware scanner or cleanup feature is claimed.
