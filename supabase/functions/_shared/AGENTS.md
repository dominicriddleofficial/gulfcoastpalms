# Shared security contracts
- Accepted-quote draft invoice deposits require the service-selected target plus immutable quote/invoice identity and cents checks; direct draft payment/read remains forbidden, because approval creates a full draft invoice without publishing it.
- Terminal tokens always name a provider-verified tenant location; omitted locations resolve only a unique metadata assignment, because native legacy callers send business identity alone.
- External lead relay validates header-first credentials with fixed server-side business scope; only the confirmed incumbent partner retains legacy body-only encoding, because arbitrary shortcodes or conflicting credentials must not route leads.
- Temporary-password completion requires a verified provider update and service-managed profile flag; browser profile edits cannot clear it, because UI-only gates do not protect operational records.
- Jobber imports are historical. Keep sync and OAuth endpoints retired, preserve authenticated access checks, and never look up provider credentials. CRM history keeps its business-scoped source IDs.
- Public intake bounds streaming bodies before effects, admits server-fixed network/global limits, and commits lead/dedupe/drip work atomically; alerts are claimed once, because retries must not multiply messages or bypass budgets with client attribution.
- Yearly SQL scheduling uses an internal service-only allocator; the browser allocator keeps its tenant check, because database cron has no end-user JWT.
