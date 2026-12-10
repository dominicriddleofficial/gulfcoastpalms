# Owner-review v2 — exact correction only

## Status

**Staged and tested locally; not applied, deployed or published.** The owner approved v1's four exact files, not these changed bytes. Only the three deltas below need new exact-SQL review; 0019 and 0020 remain byte-identical to v1. The original packet is intact.

Starting source: `916ed1dc4c361e42b1dab77c5b4a9ce1f69049b4`. Read-only live baseline remains Drizzle id 18 / slot 0017, created_at `1794251206929`, hash `c548c4ae066bb8b2abbada36b6aad18737a583cc6960e91b84d164aa8eaadc4e`. No production record, auth row, secret value or cron command was read. No production write or external provider action occurred.

## Final ordered files and SHA-256

Paths below are relative to this folder; eventual native-tracked paths are `drizzle/migrations/<same filename>`.

| Slot | File | SHA-256 | Change from v1 |
|---|---|---|---|
| 0018 | `migrations/0018_defensive_security.sql` | `780f5ca7719cf76c5cd1c8b099edccdf1584276758437854e79943008240ee4d` | One nullable column statement and one portal lookup predicate |
| 0019 | `migrations/0019_security_second_pass.sql` | `ae93fccc66a659d8d3ff086426ec3ab985bf9039f7d8e52e87d16294e0bbc0e0` | None |
| 0020 | `migrations/0020_security_compatibility.sql` | `3c5ff74642848ee5c2e70812707a41e8645f5a5c8536c4739f87295244f13d77` | None |
| 0021 | `migrations/0021_security_entrypoints.sql` | `cb1f2d33d9cbf0f6cd1ab5a19f16396c29eb53bb6372c252d6a862e5272a619b` | One explicit private-table ACL revocation |

`delta-from-v1.diff` is the exact unified diff, not a paraphrase. `manifest.json` hashes every packet SQL/metadata/evidence file. Do not edit these SQL files after review without a new hash/delta and fresh approval of the affected bytes.

## Exact changes and why the one-column-only candidate was insufficient

1. **0018, immediately before the first customer `deleted_at` index:**

```sql
ALTER TABLE public.platform_customers ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
```

No default, NOT NULL, backfill, UPDATE or data rewrite. It supplies deletion-state reads already used by staged authorization, platform-job, Terminal and portal callers. The actual customer table has 27 columns, `customer_status NOT NULL DEFAULT 'active'`, and no `deleted_at`. The old simplified fixture invented `deleted_at` in its CREATE TABLE; it also omitted real default table ACLs and most constraints/triggers. That is why v1 passed those tests and failed production.

2. **0018 `portal_exact_customers`:** retain literal normalized email matching and `deleted_at IS NULL`; additionally require `lower(btrim(c.customer_status))='active'` and `c.do_not_contact_flag IS NOT TRUE`. This is not a backfill of archive state into deletion. Existing customer creation explicitly writes `active`; no customer archive/delete transition was found in the operational customer page/hook. Unknown/inactive/archive statuses cannot be treated as active portal identities. Opt-out and soft deletion are independently denied; NULL consent flags retain the existing non-opted-out interpretation. The request caller already avoided opted-out matches, but the session/data caller used every RPC result, so enforcing this inside the RPC closes that sibling path without changing callers.

3. **0021, immediately after creating `security_public_lead_receipts`, before its GRANT:**

```sql
REVOKE ALL ON TABLE public.security_rate_windows, public.jobber_oauth_states, public.payment_reconciliation_keys, public.customer_portal_sessions, public.security_public_lead_receipts FROM PUBLIC, anon, authenticated;
```

Production default ACLs grant ordinary client roles privileges on newly created tables. With those real ACLs loaded, original 0021 aborts with `receipt_privacy_postcondition_failed` even after the missing column is corrected. All five new private tables receive explicit client revocation while retaining their existing service-role grants and RLS. This adds no broader default-privilege change and touches no existing business data. 0019/0020 therefore stay unchanged; 0021 cannot honestly remain byte-identical.

## Faithful disposable verification

Evidence lives in `src/test/security/production-catalog-v2.json`, `production-catalog-fixture.ts` and `production-correction.test.ts`.

- Captured schema-only production metadata: **121 tables (120 public plus storage.objects), 1,539 columns, 353 constraints, 416 policies, 338 indexes, 76 public routines, 64 public triggers**, role flags/ACLs, six explicit column grants, 105 default-ACL entries, and all 18 Drizzle registry hashes. No application rows were copied. Metadata captures all public tables because 0018–0021 contain catalog-wide ACL/policy loops.
- Reconstructed actual column types/defaults/nullability/generated expressions, primary/unique/check/foreign keys, indexes, enabled RLS and policies, effective routine execute grants, client table/column privileges, and applicable default table ACLs in disposable PGlite PostgreSQL. Retained actual public SQL/PLpgSQL definitions, including dynamically replaced anchors, numbering, quote guards, notifications and payment reconciliation prerequisites. Added the production-confirmed application-owned Auth signup trigger; its target routine is the actual definition.
- Original 0018 reproduces **42703** against this baseline; transaction rollback leaves the new rate table absent. With corrected 0018, original 0021 separately reproduces **receipt_privacy_postcondition_failed** when production default ACLs are present. Final v2 applies all four slots from the same metadata baseline.
- Late-bound cases execute actual routines/triggers, not merely CREATE FUNCTION: PPS 25% approval produces a full draft $10,875 invoice / $2,718.75 deposit; reconciliation leaves $8,156.25 due and only one payment across independent duplicate events; repeat deposit refused. Portal issue/redeem succeeds once and queue failure rolls back issuance. Active literal-email lookup succeeds; archive/opt-out/deleted identities fail. Actual signup trigger creates the temporary-password profile; authenticated operation is denied until service-side clearance, and foreign-tenant access stays denied. Public native+legacy lead/drip transaction and real notification trigger succeed once; alert claim is idempotent. Service-only private routines/tables remain inaccessible to browsers, while authorized browser numbering survives.
- Full suite: **79 files / 684 tests passed**. Final rerun after including actual Auth trigger: **9 production-correction tests passed**. The earlier 122 targeted handler/workflow checks also passed; the final full suite includes the added default-ACL failure test.

## Preflight completeness and material limits

- **DDL/routine application:** all four final SQL files successfully execute in order against the metadata-derived local schema, with actual replacement anchors and postconditions. This is stronger than the prior invented fixture, but not proof of native production execution.
- **Provider isolation:** three routines containing HTTP/Vault/scheduler provider bodies (`email_queue_dispatch`, `email_queue_wake`, `run_jobber_auto_sync`) were excluded before output and replaced locally with explicit failing provider boundaries, preserving signatures/effective execute grants. Synthetic `pgmq` records test transactional queue behavior only. No hosted cron scheduling, managed binding, provider writes or worker run was simulated as a production success.
- **Version/owner limits:** PGlite is not the hosted PostgreSQL/extensions stack. PG18 `MAINTAIN` privileges are recorded but not executed locally; they do not govern requested SELECT/INSERT/UPDATE/DELETE/REFERENCES/TRIGGER/TRUNCATE gates. Provider-managed Auth/storage lifecycle triggers are not recreated, except the app-owned signup trigger. The local creator is the test superuser; service/admin schema-owner behavior, native migration session permissions and extension integration remain production cutover checks. Public table/routine dependencies from pg_depend do not enumerate late-bound PLpgSQL strings; representative calls and explicit dynamic-anchor assertions supplement, not replace, that gap.
- **Caller reconciliation:** inspected current platform customer creation/profile preferences and portal request/data, quote read/approval, checkout, Terminal, staff authorization/password, intake/upload and worker boundaries. A constant-select scan checked 443 handler fields against staged columns and identified three pre-existing out-of-scope mismatches: MCP requests `businesses.name` (actual model uses legal/public names); release-readiness requests `system_health_checks.service_name` and `checked_at` (actual metadata differs). These handlers are not repaired or represented as rollout-ready by a speculative schema addition. Dynamic selects, nested joins and provider-side contracts need their own fixture coverage.
- **Archive/consent semantics:** no live status distribution was read, so the active portal allowlist deliberately fails closed on unknown statuses. The new column does not convert existing status values or invent customer deletions. Contact opt-out is not rewritten into a prohibition on token-authorized invoice/quote payment; those pre-existing billing capabilities retain their saved-record/token checks. The correction strengthens portal identity lookup only and does not claim every customer lifecycle path has been redesigned.
- Existing isolated handler fixtures cover public draft invoice refusal, repeated/zero balances, post-payment receipt, publishable upload/application contracts and bounded leads; they are synthetic, not a live-provider receipt. Trusted network-header convention, cron credential binding and actual provider/runtime settings remain separate rollout prerequisites.

## Tracking and duplicate-candidate safety

- Active `drizzle/migrations/meta/_journal.json` remains at 0017; no active migration SQL or snapshots were edited. `meta/` contains proposed ordinary ordered registration 0018–0021 with increasing timestamps after live 0017 and chained empty custom-SQL snapshots, unchanged from v1's proposed registration. Native tooling owns final registration; this packet is not installed bookkeeping.
- The two known unapplied December security duplicates were byte-verified against v1 and moved out of `supabase/migrations/` to `docs/security/legacy-candidates/*.sql.disabled`, preserving their bytes. Historical migrations remain unchanged. Legacy algorithm tests now explicitly read v1, not an automatically selectable migration-directory copy. Docs-only pending candidates are not in the active Drizzle path.
- No native isolated schema-only branching option was exposed by the available guidance; no remote branch or production test target was created. Disposable local PostgreSQL was used instead.
- This packet does not authorize new SQL, function deployment, publication, an approval for unchanged statements, or a change to frontend scope. After approval of the changed delta, retry only the final ordered packet through native tracking, verify live hashes/catalog, then handle dependent deployment and provider prerequisites separately.