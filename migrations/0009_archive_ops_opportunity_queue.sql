-- 0009: CT-02 Deprecate & Read-Archive Empty Legacy ops.opportunity_queue (Reversible)
--
-- Purpose:
--   Mark ops.opportunity_queue (0 rows) as deprecated/archived in PostgreSQL catalog
--   metadata and expose a read-only archive view (archive.opportunity_queue_deprecated_v)
--   while preserving incoming foreign keys and schema compatibility documented in PR #38.
--
-- Held Invariants (DO NOT DROP YET):
--   1. public.career_tally_queue (51 rows) and public.career_tally_queue_event (65 rows)
--      remain untouched as the active primary queue source.
--   2. Incoming foreign keys remain intact:
--        - app.career_artifact.queue_id (career_artifact_queue_id_fkey, ON DELETE SET NULL)
--        - ops.packet_dispatch.queue_id (packet_dispatch_queue_id_fkey, ON DELETE CASCADE)
--   3. Existing apps/career-api/src/handlers.mjs references (14 refs) remain held until
--      an explicit schema adapter + FK migration is approved (PR #38).
--
-- Rollback:
--   See migrations/rollbacks/0009_archive_ops_opportunity_queue.down.sql
--
-- GR-04:
--   Requires human PR review and explicit approval before applying to production.

BEGIN;

-- 1. Safety gate: abort if ops.opportunity_queue contains any rows.
DO $$
DECLARE
  row_count bigint;
BEGIN
  SELECT count(*) INTO row_count FROM ops.opportunity_queue;
  IF row_count > 0 THEN
    RAISE EXCEPTION 'ABORT (CT-02): ops.opportunity_queue has % rows; expected 0 before archival', row_count;
  END IF;
END $$;

-- 2. Mark legacy table as deprecated in pg_description (catalog metadata only; zero DDL lock risk on FKs).
COMMENT ON TABLE ops.opportunity_queue IS
  'DEPRECATED (CT-02, 2026-12-29): Empty legacy table held read-frozen pending PR #38 FK/schema adapter migration. '
  'Primary active queue is public.career_tally_queue. Incoming FKs: app.career_artifact(queue_id) [SET NULL], '
  'ops.packet_dispatch(queue_id) [CASCADE]. Do NOT drop until all apps/career-api/src/handlers.mjs refs are migrated '
  'and rollback-safe pg_dump backup is verified. See docs/operations/OPS_OPPORTUNITY_QUEUE_DEPRECATION.md.';

-- 3. Create archive schema and read-only audit/compatibility view with security_invoker = true
--    so underlying FORCE ROW LEVEL SECURITY policies always apply.
CREATE SCHEMA IF NOT EXISTS archive;

GRANT USAGE ON SCHEMA archive TO careertally_app;

CREATE OR REPLACE VIEW archive.opportunity_queue_deprecated_v
  WITH (security_invoker = true) AS
SELECT *
FROM ops.opportunity_queue;

COMMENT ON VIEW archive.opportunity_queue_deprecated_v IS
  'CT-02 read-only archival view over deprecated ops.opportunity_queue (0 rows, security_invoker=true).';

REVOKE ALL ON archive.opportunity_queue_deprecated_v FROM PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON archive.opportunity_queue_deprecated_v FROM careertally_app;
GRANT SELECT ON archive.opportunity_queue_deprecated_v TO careertally_app;

COMMIT;
