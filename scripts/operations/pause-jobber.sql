-- Operational change only. Preserve the job, command, history and all imports.
-- To undo only this pause, use the same predicate with active => true and
-- NOT active after restoring the matching provider code and configuration.
SELECT jobid, jobname, cron.alter_job(jobid, active => false)
FROM cron.job
WHERE jobname = 'jobber-auto-sync-every-30min'
  AND active
  AND lower(regexp_replace(command, '[[:space:]]', '', 'g')) = 'selectpublic.run_jobber_auto_sync();';
