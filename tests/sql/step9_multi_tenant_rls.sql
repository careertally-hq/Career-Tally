\set ON_ERROR_STOP on

\echo 'TEST 1: Verify 54+ public base tables (53 baseline + beta_feedback)'
DO $$
DECLARE
  tbl_count integer;
BEGIN
  SELECT count(*) INTO tbl_count
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  IF tbl_count < 54 THEN
    RAISE EXCEPTION 'Expected >= 54 public base tables, got %', tbl_count;
  END IF;
END $$;

\echo 'TEST 2: Verify tester-alpha cannot see tester-beta feedback under RLS'
BEGIN;
SET LOCAL ROLE careertally_app;
SELECT set_config('app.tester_id', 'tester-alpha', true);
DO $$
DECLARE
  c integer;
BEGIN
  SELECT count(*) INTO c FROM public.beta_feedback;
  IF c <> 1 THEN
    RAISE EXCEPTION 'Expected 1 feedback row for tester-alpha, got %', c;
  END IF;
  IF EXISTS (SELECT 1 FROM public.beta_feedback WHERE tester_id <> 'tester-alpha') THEN
    RAISE EXCEPTION 'Cross-tester data leak detected in beta_feedback!';
  END IF;
END $$;
ROLLBACK;

\echo 'TEST 3: Verify empty app.tester_id denies all rows'
BEGIN;
SET LOCAL ROLE careertally_app;
SELECT set_config('app.tester_id', '', true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.beta_feedback) THEN
    RAISE EXCEPTION 'Unscoped session read rows from beta_feedback!';
  END IF;
END $$;
ROLLBACK;

\echo 'TEST 4: Verify cross-tester INSERT is blocked by WITH CHECK policy'
BEGIN;
SET LOCAL ROLE careertally_app;
SELECT set_config('app.tester_id', 'tester-alpha', true);
DO $$
BEGIN
  BEGIN
    INSERT INTO public.beta_feedback (tester_id, stage, rating, category, notes)
    VALUES ('tester-beta', 'intake', 1, 'security', 'Should fail RLS WITH CHECK');
    RAISE EXCEPTION 'Cross-tester INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected RLS rejection
  END;
END $$;
ROLLBACK;

\echo 'PASS: Step 9 PostgreSQL 18 migrations 0001-0006 & multi-tenant RLS verified.'
