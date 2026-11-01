\set ON_ERROR_STOP on
BEGIN;
CREATE SCHEMA ct2_identity;
CREATE ROLE ct2_tenant_a LOGIN PASSWORD 'synthetic-ct2-a' NOSUPERUSER NOBYPASSRLS;
CREATE ROLE ct2_tenant_b LOGIN PASSWORD 'synthetic-ct2-b' NOSUPERUSER NOBYPASSRLS;
CREATE TABLE ct2_identity.principal_scope (role_name name PRIMARY KEY, tenant_id text NOT NULL, owner_id text NOT NULL);
CREATE TABLE ct2_identity.claim (id text PRIMARY KEY, tenant_id text NOT NULL, owner_id text NOT NULL, description text NOT NULL);
INSERT INTO ct2_identity.principal_scope VALUES
 ('ct2_tenant_a','tenant-a','owner-a'),('ct2_tenant_b','tenant-b','owner-b');
INSERT INTO ct2_identity.claim VALUES
 ('a','tenant-a','owner-a','synthetic-only-a'),
 ('b','tenant-b','owner-b','synthetic-only-b'),
 ('c','tenant-a','owner-c','synthetic-only-c');
REVOKE ALL ON SCHEMA ct2_identity FROM PUBLIC;
GRANT USAGE ON SCHEMA ct2_identity TO ct2_tenant_a,ct2_tenant_b;
CREATE FUNCTION ct2_identity.can_read(p_tenant text,p_owner text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog
AS 'SELECT EXISTS (SELECT 1 FROM ct2_identity.principal_scope p WHERE p.role_name = session_user::name AND p.tenant_id = p_tenant AND p.owner_id = p_owner)';
REVOKE ALL ON FUNCTION ct2_identity.can_read(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ct2_identity.can_read(text,text) TO ct2_tenant_a,ct2_tenant_b;
GRANT SELECT ON ct2_identity.claim TO ct2_tenant_a,ct2_tenant_b;
ALTER TABLE ct2_identity.claim ENABLE ROW LEVEL SECURITY;
ALTER TABLE ct2_identity.claim FORCE ROW LEVEL SECURITY;
CREATE POLICY identity_scope ON ct2_identity.claim FOR SELECT TO ct2_tenant_a,ct2_tenant_b USING (ct2_identity.can_read(tenant_id,owner_id));
COMMIT;
-- session_user remains postgres under SET ROLE, so this privileged test session must not masquerade as a real login.
-- Verify that a role switch alone does not mint an authenticated identity.
BEGIN;
SET LOCAL ROLE ct2_tenant_a;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM ct2_identity.claim) THEN RAISE EXCEPTION 'SET ROLE impersonated login'; END IF;
END $$;
ROLLBACK;
-- Synthetic impersonation-resistant demonstration uses individually authenticated DB login sessions in follow-up CI.
-- Unknown custom GUC must not change the identity-bound policy.
BEGIN;
SET LOCAL ROLE ct2_tenant_b;
SELECT set_config('ct2.tenant_id','tenant-a',true);
SELECT set_config('ct2.owner_id','owner-a',true);
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM ct2_identity.claim) THEN RAISE EXCEPTION 'spoofed GUC bypass'; END IF;
END $$;
ROLLBACK;
DO $$ BEGIN
 IF has_table_privilege('ct2_tenant_a','ct2_identity.claim','INSERT') THEN RAISE EXCEPTION 'write grant'; END IF;
 IF has_table_privilege('ct2_tenant_a','ct2_identity.principal_scope','SELECT') THEN RAISE EXCEPTION 'scope mapping readable'; END IF;
 IF (SELECT rolbypassrls FROM pg_roles WHERE rolname='ct2_tenant_a') THEN RAISE EXCEPTION 'BYPASSRLS role'; END IF;
END $$;
\echo 'PASS CT2-C role-identity negative security checks'
