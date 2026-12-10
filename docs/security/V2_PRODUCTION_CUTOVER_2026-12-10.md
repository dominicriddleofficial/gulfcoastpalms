# Owner-review-v2 production cutover — partial, not release-ready

## Approval and scope

The owner's explicit approval of corrected 0018 and 0021, together with their standing approval of byte-identical 0019 and 0020, was supplied in the December 10 rollout request. The authoritative files are the four migrations at revision `77d9871cc5dab45f79dc7580c3f6a06fb5112d5e`, still unchanged at reviewed source `b3888508b8aac046bd39bc14bb869ed7397553e7`. Both review packets and all their metadata remain byte-identical. No v1 SQL, substitute SQL, role-changing SQL, historical payment writes or manual migration-history writes were submitted.

The native migration tool saved successful source/metadata changes in `c69b3f63bb2f176219894e6a63b392ff7359037a`. Its commit title is not evidence of a complete rollout: only 0018 and 0019 actually applied.

## Actual database receipts

| Slot | SHA-256 | Result |
|---|---|---|
| 0017 | `c548c4ae066bb8b2abbada36b6aad18737a583cc6960e91b84d164aa8eaadc4e` | Incumbent id 18, created_at 1794251206929 |
| 0018 | `780f5ca7719cf76c5cd1c8b099edccdf1584276758437854e79943008240ee4d` | Applied, id 19, created_at 1796880847333 |
| 0019 | `ae93fccc66a659d8d3ff086426ec3ab985bf9039f7d8e52e87d16294e0bbc0e0` | Applied, id 20, created_at 1796880899834 |
| 0020 | `3c5ff74642848ee5c2e70812707a41e8645f5a5c8536c4739f87295244f13d77` | Attempted byte-exact; failed and rolled back |
| 0021 | `cb1f2d33d9cbf0f6cd1ab5a19f16396c29eb53bb6372c252d6a862e5272a619b` | Not attempted; must follow successful 0020 |

Successful files were compared byte-for-byte with the approved packet and their real database hashes read back before the next attempt. Native metadata ends at 0019; no active entry or source file was fabricated for 0020/0021.

### Concrete blocker and remedy

0020 returned PostgreSQL **42501**, `permission denied to change default privileges`, at its approved statement:

```sql
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE TRUNCATE,TRIGGER,REFERENCES ON TABLES FROM PUBLIC,anon,authenticated
```

Read-only role metadata identifies `supabase_admin` as a superuser and `postgres` as non-superuser. The native execution connection cannot change the managed superuser's default privileges. The first DO block rolled back; the real journal remains id 20 / 0019. `security_password_ready()` and `security_public_lead_receipts` remain absent, while 0018/0019 routines are present.

The provider must supply a supported native tracked execution identity permitted to execute this unchanged 0020, then run unchanged 0021. The available migration tool exposes no execution-role selector; there is no documented authorized alternative for byte-exact privileged ingestion. Do not edit out this statement, create membership grants, mark the migration applied, skip to 0021 or replay 0018/0019. No fresh approval of the same four files is required; different SQL would require new approval.

## Effective grants and partial-state limits

- `read_email_batch`, `delete_email`, `move_to_dlq`, `enqueue_email`, portal lookup/issue/redeem, `transition_public_quote` and `reconcile_stripe_payment`: anon and authenticated EXECUTE **false**, service_role EXECUTE **true**, verified in the live catalog.
- `generate_next_number`, `has_business_access` and `is_workspace_owner`: anon EXECUTE **false**, authenticated and service_role EXECUTE **true**, preserving authorized callers.
- Browser SELECT on `jobber_tokens` and `customer_portal_tokens` **false**; service-role access remains.
- New `security_rate_windows`, `jobber_oauth_states`, `payment_reconciliation_keys`, `customer_portal_sessions`: RLS enabled, zero policies, service access true. Default client SELECT grants still exist, but RLS has no client allow policy. The explicit grant removal approved in 0021 has **not** happened; do not describe these tables as having the final ACL state.
- Browser workspace owner reassignment and global-role UPDATE privileges **false**. Browser UPDATE of `platform_user_profiles.must_change_password` still **true**: 0020's protection has not applied.
- Customer `deleted_at` is nullable `timestamp with time zone`, with no default. No customer rows were read or backfilled.
- New atomic website/applicant intake routines and SQL-only yearly allocator are absent until 0021. Incumbent public direct-intake/upload permissions were tightened by 0018; end-to-end intake and next scheduled yearly allocation must not be claimed healthy in this partial state. The new frontend and those dependent handlers are held rather than deployed against missing routines.

## Managed scheduling

`rebind_secrets(credential="cron_auth")` succeeded: managed scheduling authentication synchronized, missing generated `_shared/cron-auth.ts` restored, existing helpers and schedules preserved. No rotation was requested. The restored helper was not wired into customized workers as a speculative replacement.

Safe schedule listing after repair confirms the same **14 jobs / 13 active / 1 inactive**, identical ids, names and schedules. The review queue stays inactive. No commands or credential values were returned, no job was invoked, and no schedule was rewritten. These original jobs have no canonical managed target metadata in the safe listing. Binding success does **not** establish customized callback authentication; stricter worker deployment remains held. Existing worker versions were retained.

## Compatible handler deployment receipts

The provider reported successful deployment of the 28 handlers below. Fingerprints are the tool's submitted-source SHA-256 covering files/settings, not an independently downloaded live-code hash. No handler was invoked to send a message, create a record, charge a payment, inspect customers or force a worker.

| Handler | Submitted source SHA-256 |
|---|---|
| arborist-link | `2d2d804cdd5b92ba1fa77b0be255af6947dfd82047d2db32096884e02d28faad` |
| change-staff-password | `d3ee1c72db2ae1510097f6f3a8620086876c98f12007000eaee0f44b8bdcaecf` |
| chat-assistant | `02d12256dd8aacae67610d00ab56f90ba89895b14c946067c6d42c5d7a80bb87` |
| create-checkout | `80676390c0a332d9c1fb930a6b8579319881e86e81aeed8bb5126c76279cf743` |
| create-platform-job | `90b27c6aed154411f8c41c3e40a0fc10be07f4e5427711da3922a3a8fee94875` |
| customer-portal-data | `ab451a370b3e5fda0e54709e55de38f8f9e270df34c2db23776645c0cb14d04e` |
| customer-portal-request | `5ed9019bf69d12cd38eb69d5985797b14fd90ca2178499584b22f84031995c2f` |
| get-invoice-public | `1ef1424ad0f1e0e97439722ffb8b5ad3d7b86e1919e47dc46efffc512e22df92` |
| get-quote-public | `f6570f918d8643245916ba2d86e741a86aab1d56c50c120b4ef330d8f768836f` |
| invite-team-member | `623f01925714a05edf3843fe2ec91fa237b9f9352822088be94eb88b00f3981d` |
| jobber-oauth | `ba4af8ccde9db3139e9539da9140508c2cd751cbff065b6a01c5718385b1cd5a` |
| manage-climber-access | `75f1e134c201c0af04da45ac96fc74c21c981ccd038e26bbb9e56473cdffb372` |
| notify-lead | `cf44e32c0c7c5e5f55f8332e497521f07a787fe40f094b669549f6e90a20ddaa` |
| quote-ai | `bb9212fbfdabae5d3c0d3c019405bb8fa3d53563e4997a92e8cf55772ca6ae18` |
| receive-external-lead | `b505ed19ad414eb0ad9e2339b764d38b59d914d6fffffae17978cbec0e2f7ce9` |
| reconciliation-audit | `c937295fa0c5f335dfe41bf1a15708e57597e555d203f5843dbd6489445ebff1` |
| reconciliation-repair | `054c2e61732ff349484ba2fa9ec5ac9ac09cd6e2ee551aaa41f11836c8105694` |
| release-readiness-check | `90bfe9fe8089c3bf0585bfb77b576a126d02b935ee4cc994e37282dd7920ac21` |
| resend-approval-sms | `6911f2c41182dde119dfa2279e013891bd17866d603baabcafb704a6110a79da` |
| send-invoice-email | `5b0874622ecc0d0d0f0412103109941ff1835d325e6f3ee2013be68f2a317e71` |
| send-quote-email | `c70375c0c8b0597f8e6e9a946fc20150a2c22da0d6e2b812711ebb775c977078` |
| send-sms | `e0d7cdd5c4958036c97d1a44652a2564cc555f2483e5dd94a1a80e844d4e87d9` |
| stripe-webhook | `505090e242816a059d217aef8708905b7c4a7bc8e4e615e84665fbd89e948872` |
| terminal-connection-token | `d02be36093c211ea0776da843e6c07b1e39061cbffb80d9d1ac10f92b262150f` |
| terminal-create-payment | `512e6c58109cb3739a0dca5c687756e5d6e61819ecfbc8f6761f4139ec5398fd` |
| update-address | `e1ca603a0d711bdacec37490c1127c92b9dc423d9f5afa5ce5dfc19349c9a342` |
| update-visit-status | `aa12bb91bb6fda3f29b73169b55bb9476cfc9539bec320f15889752a1c27f89d` |
| approve-quote | `30de0d405ece758736b76c4aa87740dded0184e8fffba9036e3255b9e8b041a0` |

The tool explicitly **withheld MCP**: the normal publisher deploys it, not this immediate development-instance function deployment. The project has one Cloud backend shared by preview and production; the tool's instance wording does not prove an additional production MCP deployment. Independent live-source readback was not supplied by management tools, so it is not claimed.

Held: `submit-lead`, `submit-application`, `application-upload` (missing 0021 routines); `jobber-sync`, `process-email-drip`, `process-email-queue`, `process-recurring-contracts`, `process-review-queue`, `process-sms-queue`, `process-yearly-reminders`, `refresh-kpi-snapshots`, `eod-nudge`, `system-health-probe` (customized scheduler authentication/coordination unresolved); MCP and coordinated frontend publication. Unrelated handlers were not replaced.

## Verification and frontend state

- Full final synthetic suite: **80 files / 700 tests passed**, `TZ=America/Chicago bunx vitest run --maxWorkers=2`. Includes production-derived isolated catalog fixtures, 25% accepted-quote deposit and reconciliation, portal/consent, first-login, tenant/role guards, public lead/applicant fixtures, pricing/privacy, gallery and image/navigation tests. No production database was used by these fixtures.
- The initial full run had one obsolete test expecting the active journal to end at 0017. It was updated to verify an exact approved native prefix, byte-exact active SQL and independent native/proposed snapshot chains; the final full run passed. It does not assert that all four have applied.
- Actual host preview run **`br_5a455302-1bf4-5a7f-8f30-45d4371be69b` succeeded** at `2026-12-10T05:36:31Z` for `c69b3f63bb2f176219894e6a63b392ff7359037a`; diagnostics and failed targets empty. Stored project checks list is empty. This is a preview build receipt, not a publication or fresh production prerender/SEO artifact receipt.
- Latest local automatic validation after the journal test change: build OK at `2026-12-10T05:40:26Z`. Manual project production builds are prohibited in this environment. No missing CI configuration was used as a veto; the concrete publication blocker is missing live 0020/0021 and intake dependencies.
- Quick host security scan completed at `2026-12-10T05:42:01.723608232Z`: **0 critical, 1 warning, 2 informational findings**, all retained. Warning covers site-assets editing without owner binding; 0020's approved storage boundary remains unapplied. No findings were ignored and no unsolicited deep scan was started.
- Publish state still identifies **`06927b68379c28d76ed5c4dee63399503623f431`**, last published `2026-12-02T20:13:52.863154Z`. No publish request was issued, no duplicate/reverting release occurred, and domains were not changed.
- Read-only custom-domain GETs for `/`, `/services`, `/gallery`, `/palm-tree-cost` returned 200 with the expected titles/canonicals. Incumbent `/assets/index-BgEdIt6i.js` returned 200, 168505 bytes, JavaScript content type. The reviewed homepage preload marker is absent, confirming these are the existing site, not the reviewed new release.

## Remaining operator constraints

1. Provider-privileged native execution of exact 0020, then exact 0021; verify their hashes and final ACL/password/intake/yearly postconditions.
2. Verify original callback credentials against stricter workers without rotating credentials or forcing jobs, then deploy dependent workers and intake together.
3. Publish the coordinated source only after those live dependencies pass; normal publisher supplies the actual production build. Verify matching domain assets, generated sitemap/HTML and hero delivery afterward.
4. MCP deploys through that publication; its seven pre-existing generated response-type errors remain separately documented. Provider delivery and real customer workflows were intentionally not exercised.

This source is **not release-ready** while those blockers remain. Preserve the two successful migrations and deployed compatible handlers; do not undo them or replay them to recover the missing steps.