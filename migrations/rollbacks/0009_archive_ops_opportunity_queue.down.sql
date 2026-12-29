-- Rollback for 0009_archive_ops_opportunity_queue.sql (CT-02)
--
-- Reverses catalog deprecation comment and removes the read-only archive view
-- without altering ops.opportunity_queue, incoming foreign keys, or public.career_tally_queue*.

BEGIN;

DROP VIEW IF EXISTS archive.opportunity_queue_deprecated_v;

COMMENT ON TABLE ops.opportunity_queue IS NULL;

-- Drop archive schema only if empty (safe no-op if other archived objects exist).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'archive')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'archive'
     )
  THEN
    DROP SCHEMA archive;
  END IF;
END $$;

COMMIT;
