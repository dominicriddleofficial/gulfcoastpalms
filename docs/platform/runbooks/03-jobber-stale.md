# Verify the Jobber archive

1. Record counts from `jobber_jobs`, `jobber_clients`, `jobber_properties` and `jobber_job_assignments` before and after the change. Preserve links to native records, sync logs, assignments and credentials.
2. Pause the dedicated job with `scripts/operations/pause-jobber.sql`. The script matches only the named Jobber job and its original command. Zero returned rows may mean it is already paused. Verify the state below.
3. Verify a saved Jobber client and a native client open in the correct business. Check a historical week, search links, crew assignments, customer history and analytics. Local refreshes must never call jobber-oauth or jobber-sync.
4. Verify the current Jobber status no longer contributes a service warning. Old events stay available in the owner’s import log.

```sql
SELECT jobname, active, schedule
FROM cron.job
WHERE jobname ILIKE '%jobber%' OR command ILIKE '%jobber%';
```

A paused job stays in the scheduler with `active = false`. A code rollback alone should leave it paused. Never reimport to troubleshoot missing local rows. Check the selected business, date range, deleted status and source IDs first.
