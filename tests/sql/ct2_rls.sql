\set ON_ERROR_STOP on
BEGIN;
CREATE SCHEMA ct2_test;
CREATE TABLE ct2_test.claim (
 id text PRIMARY KEY,
 tenant_id text NOT NULL,
 owner_id text NOT NULL,
 content text NOT NULL
);
INSERT INTO ct2_test.claim VALUES
 ('a','tenant-a','owner-a','synthetic-a'),
 ('b','tenant-b','owner-b','synthetic-b'),
 ('c','tenant-a','owner-c','synthetic-c');
CREATE ROLE ct2_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE ct2_other NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA ct2_test TO ct2_runtime,ct2_other;
GRANT SELECT ON ct2_test.claim TO ct2_runtime,ct2_other;
ALTER TABLE ct2_test.claim ENABLE ROW LEVEL SECURITY;
ALTER TABLE ct2_test.claim FORCE ROW LEVEL SECURITY;
CREATE POLICY scoped_read ON ct2_test.claim FOR SELECT TO ct2_runtime,ct2_other
 USING (tenant_id = current_setting('ct2.tenant_id',true) AND owner_id = current_setting('ct2.owner_id',true));
COMMIT;
\echo 'TEST: scoped read'
BEGIN;
SET LOCAL ROLE ct2_runtime;
SELECT set_config('ct2.tenant_id','tenant-a',true);
SELECT set_config('ct2.owner_id','owner-a',true);
DO $$ BEGIN
 IF (SELECT count(*) FROM ct2_test.claim) != 1 THEN RAISE EXCEPTION 'same owner read failed'; END IF;
 IF EXISTS (SELECT 1 FROM ct2_test.claim WHERE id='b') THEN RAISE EXCEPTION 'cross tenant leak'; END IF;
 IF EXISTS (SELECT 1 FROM ct2_test.claim WHERE id='c') THEN RAISE EXCEPTION 'cross owner leak'; END IF;
END $$;
ROLLBACK;
\echo 'TEST: no scope denies'
BEGIN;
SET LOCAL ROLE ct2_other;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM ct2_test.claim) THEN RAISE EXCEPTION 'unscoped read leak'; END IF;
END $$;
ROLLBACK;
\echo 'TEST: role cannot write or disable RLS'
DO $$ BEGIN
 IF has_table_privilege('ct2_runtime','ct2_test.claim','INSERT') THEN RAISE EXCEPTION 'runtime INSERT allowed'; END IF;
 IF has_table_privilege('ct2_runtime','ct2_test.claim','UPDATE') THEN RAISE EXCEPTION 'runtime UPDATE allowed'; END IF;
 IF has_table_privilege('ct2_runtime','ct2_test.claim','DELETE') THEN RAISE EXCEPTION 'runtime DELETE allowed'; END IF;
 IF (SELECT rolbypassrls FROM pg_roles WHERE rolname='ct2_runtime') THEN RAISE EXCEPTION 'runtime BYPASSRLS allowed'; END IF;
END $$;
\echo 'TEST: transaction-local scope resets'
BEGIN;
SET LOCAL ROLE ct2_runtime;
SELECT set_config('ct2.tenant_id','tenant-a',true);
SELECT set_config('ct2.owner_id','owner-a',true);
ROLLBACK;
BEGIN;
SET LOCAL ROLE ct2_runtime;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM ct2_test.claim) THEN RAISE EXCEPTION 'scope leaked across transactions'; END IF;
END $$;
ROLLBACK;
\echo 'PASS: synthetic RLS checks'
