\set ON_ERROR_STOP on
BEGIN;
CREATE SCHEMA ct4_synthetic;
CREATE TABLE ct4_synthetic.artifact (
 artifact_id text PRIMARY KEY,
 tenant_id text NOT NULL,
 owner_id text NOT NULL,
 bytes_sha256 text NOT NULL CHECK(bytes_sha256 ~ '^[0-9a-f]{64}$'),
 manifest_sha256 text NOT NULL CHECK(manifest_sha256 ~ '^[0-9a-f]{64}$'),
 policy_version text NOT NULL,
 UNIQUE(artifact_id,tenant_id,owner_id,bytes_sha256)
);
CREATE TABLE ct4_synthetic.approval_event (
 event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 artifact_id text NOT NULL REFERENCES ct4_synthetic.artifact(artifact_id),
 actor_id text NOT NULL,
 action text NOT NULL CHECK(action IN ('APPROVED','REVOKED')),
 artifact_bytes_sha256 text NOT NULL CHECK(artifact_bytes_sha256 ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO ct4_synthetic.artifact VALUES('synthetic-1','tenant-a','owner-a',repeat('a',64),repeat('b',64),'p1');
INSERT INTO ct4_synthetic.approval_event(artifact_id,actor_id,action,artifact_bytes_sha256)
 VALUES('synthetic-1','owner-a','APPROVED',repeat('a',64));
INSERT INTO ct4_synthetic.approval_event(artifact_id,actor_id,action,artifact_bytes_sha256)
 VALUES('synthetic-1','owner-a','REVOKED',repeat('a',64));
DO $$ BEGIN
 IF (SELECT count(*) FROM ct4_synthetic.approval_event) != 2 THEN RAISE EXCEPTION 'missing events'; END IF;
 IF (SELECT action FROM ct4_synthetic.approval_event ORDER BY event_id DESC LIMIT 1) <> 'REVOKED' THEN RAISE EXCEPTION 'revocation not latest'; END IF;
END $$;
ROLLBACK;
\echo 'PASS synthetic approval event ledger - does not confer production authorization'
