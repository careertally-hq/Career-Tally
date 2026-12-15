\set ON_ERROR_STOP on

\echo 'TEST 1: Verify baseline tables, app/ops schemas, pgvector, and FORCE ROW LEVEL SECURITY'
DO $$
DECLARE
  tbl_count integer;
  rls_count integer;
  trg_count integer;
BEGIN
  SELECT count(*) INTO tbl_count
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
  IF tbl_count < 54 THEN
    RAISE EXCEPTION 'Expected >= 54 public base tables, got %', tbl_count;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
    RAISE EXCEPTION 'Expected pgvector extension (vector) to be installed';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'app')
     OR NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'ops') THEN
    RAISE EXCEPTION 'Expected both app and ops schemas to exist';
  END IF;

  SELECT count(*) INTO rls_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE (n.nspname, c.relname) IN (
    ('public', 'job_posting'),
    ('public', 'opportunity'),
    ('public', 'career_artifact'),
    ('public', 'application_attempt'),
    ('public', 'career_tally_watchlist'),
    ('public', 'career_tally_queue'),
    ('public', 'career_tally_queue_event'),
    ('public', 'beta_feedback'),
    ('ops', 'opportunity_queue'),
    ('app', 'career_artifact'),
    ('ops', 'packet_dispatch')
  )
  AND c.relrowsecurity = true
  AND c.relforcerowsecurity = true;

  IF rls_count <> 11 THEN
    RAISE EXCEPTION 'Expected 11 tables with ENABLE + FORCE ROW LEVEL SECURITY, got %', rls_count;
  END IF;

  SELECT count(*) INTO trg_count
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE t.tgname = 'preserve_history'
    AND NOT t.tgisinternal
    AND (n.nspname, c.relname) IN (('public', 'career_artifact'), ('app', 'career_artifact'));

  IF trg_count <> 2 THEN
    RAISE EXCEPTION 'Expected preserve_history triggers on public.career_artifact and app.career_artifact, got %', trg_count;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'careertally_app' AND (rolsuper OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'careertally_app must be NOSUPERUSER and NOBYPASSRLS';
  END IF;
END $$;

\echo 'TEST 2: Verify missing/empty/whitespace app.current_tenant_id raises SECURITY_VIOLATION (CR-02)'
BEGIN;
SET LOCAL ROLE careertally_app;
DO $$
BEGIN
  -- 2a. Unset session GUC (never set in this session)
  BEGIN
    PERFORM ops.require_tenant_id();
    RAISE EXCEPTION 'Unset app.current_tenant_id unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%SECURITY_VIOLATION%' THEN
      RAISE EXCEPTION 'Expected SECURITY_VIOLATION message, got: %', SQLERRM;
    END IF;
  END;

  -- 2b. Unset GUC on seeded table read fails closed
  BEGIN
    PERFORM 1 FROM public.beta_feedback;
    RAISE EXCEPTION 'Unset app.current_tenant_id read rows from beta_feedback!';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%SECURITY_VIOLATION%' THEN
      RAISE EXCEPTION 'Expected SECURITY_VIOLATION on beta_feedback read, got: %', SQLERRM;
    END IF;
  END;

  -- 2c. Empty string GUC
  PERFORM set_config('app.current_tenant_id', '', true);
  BEGIN
    PERFORM ops.require_tenant_id();
    RAISE EXCEPTION 'Empty app.current_tenant_id unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%SECURITY_VIOLATION%' THEN
      RAISE EXCEPTION 'Expected SECURITY_VIOLATION for empty GUC, got: %', SQLERRM;
    END IF;
  END;

  -- 2d. Whitespace-only GUC
  PERFORM set_config('app.current_tenant_id', '   ', true);
  BEGIN
    INSERT INTO public.beta_feedback (tester_id, stage, rating, category, notes)
    VALUES ('', 'intake', 1, 'security', 'Should fail SECURITY_VIOLATION');
    RAISE EXCEPTION 'Whitespace app.current_tenant_id INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE '%SECURITY_VIOLATION%' THEN
      RAISE EXCEPTION 'Expected SECURITY_VIOLATION for whitespace GUC INSERT, got: %', SQLERRM;
    END IF;
  END;
END $$;
ROLLBACK;

\echo 'TEST 3: Verify tester-alpha cannot see tester-beta feedback under RLS & security_invoker views'
BEGIN;
SET LOCAL ROLE careertally_app;
SELECT set_config('app.current_tenant_id', ' tester-alpha ', true);
DO $$
DECLARE
  c integer;
  vc integer;
BEGIN
  IF ops.require_tenant_id() <> 'tester-alpha' THEN
    RAISE EXCEPTION 'Expected trimmed tenant id tester-alpha, got %', ops.require_tenant_id();
  END IF;

  SELECT count(*) INTO c FROM public.beta_feedback;
  IF c <> 1 THEN
    RAISE EXCEPTION 'Expected 1 feedback row for tester-alpha, got %', c;
  END IF;

  SELECT count(*) INTO vc FROM ops.beta_feedback;
  IF vc <> 1 THEN
    RAISE EXCEPTION 'Expected 1 row in ops.beta_feedback view for tester-alpha, got %', vc;
  END IF;

  IF EXISTS (SELECT 1 FROM public.beta_feedback WHERE tester_id <> 'tester-alpha') THEN
    RAISE EXCEPTION 'Cross-tester data leak detected in beta_feedback!';
  END IF;
END $$;
ROLLBACK;

\echo 'TEST 4: Verify cross-tenant INSERT is blocked by WITH CHECK across beta_feedback, queue, artifact, dispatch'
BEGIN;
SET LOCAL ROLE careertally_app;
SELECT set_config('app.current_tenant_id', 'tester-alpha', true);
DO $$
DECLARE
  v_qid uuid;
BEGIN
  -- 4a. beta_feedback
  BEGIN
    INSERT INTO public.beta_feedback (tester_id, stage, rating, category, notes)
    VALUES ('tester-beta', 'intake', 1, 'security', 'Should fail RLS WITH CHECK');
    RAISE EXCEPTION 'Cross-tester beta_feedback INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- 4b. ops.opportunity_queue
  BEGIN
    INSERT INTO ops.opportunity_queue (tenant_id, dedupe_key, company_name, role_title, posting_url, is_synthetic)
    VALUES ('tester-beta', 'syn-cross-1', 'Acme Synthetic', 'Staff Engineer', 'https://example.invalid/jobs/1', true);
    RAISE EXCEPTION 'Cross-tenant ops.opportunity_queue INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Seed valid alpha queue row for FK test
  INSERT INTO ops.opportunity_queue (tenant_id, dedupe_key, company_name, role_title, posting_url, is_synthetic)
  VALUES ('tester-alpha', 'syn-alpha-fk', 'Acme Synthetic', 'Staff Engineer', 'https://example.invalid/jobs/alpha', true)
  RETURNING queue_id INTO v_qid;

  -- 4c. app.career_artifact
  BEGIN
    INSERT INTO app.career_artifact (tenant_id, queue_id, artifact_type, template_id, is_synthetic)
    VALUES ('tester-beta', v_qid, 'RESUME', 'ct:onyx-v1', true);
    RAISE EXCEPTION 'Cross-tenant app.career_artifact INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- 4d. ops.packet_dispatch
  BEGIN
    INSERT INTO ops.packet_dispatch (tenant_id, queue_id, template_id, is_synthetic)
    VALUES ('tester-beta', v_qid, 'ct:onyx-v1', true);
    RAISE EXCEPTION 'Cross-tenant ops.packet_dispatch INSERT unexpectedly succeeded!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;
ROLLBACK;

\echo 'TEST 5: Verify preserve_history executes cleanly under FORCE ROW LEVEL SECURITY without weakening tenant isolation'
BEGIN;
SET LOCAL ROLE careertally_app;
DO $$
DECLARE
  v_pub_alpha uuid;
  v_pub_beta  uuid;
  v_app_alpha uuid;
  v_app_beta  uuid;
  v_rc        integer;
BEGIN
  -- Seed alpha artifacts
  PERFORM set_config('app.current_tenant_id', 'tester-alpha', true);
  INSERT INTO public.career_artifact (tester_id, generic_purpose, artifact_type)
  VALUES ('tester-alpha', 'synthetic-alpha-public', 'RESUME')
  RETURNING artifact_id INTO v_pub_alpha;

  INSERT INTO app.career_artifact (tenant_id, public_artifact_id, generic_purpose, artifact_type, is_synthetic)
  VALUES ('tester-alpha', v_pub_alpha, 'synthetic-alpha-app', 'RESUME', true)
  RETURNING artifact_id INTO v_app_alpha;

  -- Seed beta artifacts
  PERFORM set_config('app.current_tenant_id', 'tester-beta', true);
  INSERT INTO public.career_artifact (tester_id, generic_purpose, artifact_type)
  VALUES ('tester-beta', 'synthetic-beta-public', 'RESUME')
  RETURNING artifact_id INTO v_pub_beta;

  INSERT INTO app.career_artifact (tenant_id, public_artifact_id, generic_purpose, artifact_type, is_synthetic)
  VALUES ('tester-beta', v_pub_beta, 'synthetic-beta-app', 'RESUME', true)
  RETURNING artifact_id INTO v_app_beta;

  -- Switch back to tester-alpha and test both isolation and preserve_history
  PERFORM set_config('app.current_tenant_id', 'tester-alpha', true);

  IF (SELECT count(*) FROM public.career_artifact) <> 1 THEN
    RAISE EXCEPTION 'Expected 1 public.career_artifact row for tester-alpha';
  END IF;
  IF (SELECT count(*) FROM app.career_artifact) <> 1 THEN
    RAISE EXCEPTION 'Expected 1 app.career_artifact row for tester-alpha';
  END IF;

  -- Cross-tenant DELETE/UPDATE must affect 0 rows and must NOT leak via preserve_history
  DELETE FROM public.career_artifact WHERE artifact_id = v_pub_beta;
  GET DIAGNOSTICS v_rc = ROW_COUNT;
  IF v_rc <> 0 THEN
    RAISE EXCEPTION 'Cross-tenant DELETE on public.career_artifact affected % rows', v_rc;
  END IF;

  UPDATE app.career_artifact SET template_id = 'tamper' WHERE artifact_id = v_app_beta;
  GET DIAGNOSTICS v_rc = ROW_COUNT;
  IF v_rc <> 0 THEN
    RAISE EXCEPTION 'Cross-tenant UPDATE on app.career_artifact affected % rows', v_rc;
  END IF;

  -- Own-tenant UPDATE/DELETE must be rejected by preserve_history under FORCE RLS
  BEGIN
    UPDATE public.career_artifact SET generic_purpose = 'mutated' WHERE artifact_id = v_pub_alpha;
    RAISE EXCEPTION 'Own-tenant UPDATE on public.career_artifact bypassed preserve_history!';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%CKD history is append-only%' THEN
      RAISE EXCEPTION 'Unexpected exception on public.career_artifact UPDATE: %', SQLERRM;
    END IF;
  END;

  BEGIN
    DELETE FROM public.career_artifact WHERE artifact_id = v_pub_alpha;
    RAISE EXCEPTION 'Own-tenant DELETE on public.career_artifact bypassed preserve_history!';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%CKD history is append-only%' THEN
      RAISE EXCEPTION 'Unexpected exception on public.career_artifact DELETE: %', SQLERRM;
    END IF;
  END;

  BEGIN
    UPDATE app.career_artifact SET template_id = 'mutated' WHERE artifact_id = v_app_alpha;
    RAISE EXCEPTION 'Own-tenant UPDATE on app.career_artifact bypassed preserve_history!';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%CKD history is append-only%' THEN
      RAISE EXCEPTION 'Unexpected exception on app.career_artifact UPDATE: %', SQLERRM;
    END IF;
  END;

  BEGIN
    DELETE FROM app.career_artifact WHERE artifact_id = v_app_alpha;
    RAISE EXCEPTION 'Own-tenant DELETE on app.career_artifact bypassed preserve_history!';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%CKD history is append-only%' THEN
      RAISE EXCEPTION 'Unexpected exception on app.career_artifact DELETE: %', SQLERRM;
    END IF;
  END;
END $$;
ROLLBACK;

\echo 'TEST 6: Verify ops.opportunity_queue, app.career_artifact, ops.packet_dispatch & pgvector under RLS'
BEGIN;
SET LOCAL ROLE careertally_app;
DO $$
DECLARE
  v_qid_alpha uuid;
  v_aid_alpha uuid;
  v_did_alpha uuid;
  v_dist      double precision;
BEGIN
  PERFORM set_config('app.current_tenant_id', 'tester-alpha', true);
  INSERT INTO ops.opportunity_queue (
    tenant_id, dedupe_key, company_name, role_title, posting_url,
    queue_state, fit_score, readiness_score, posting_embedding, is_synthetic
  )
  VALUES (
    'tester-alpha', 'syn-q-alpha', 'Synthetic Labs', 'Principal Platform Engineer',
    'https://example.invalid/roles/alpha', 'audited', 92.50, 88.00, '[0.1,0.2,0.3]'::vector, true
  )
  RETURNING queue_id INTO v_qid_alpha;

  INSERT INTO app.career_artifact (
    tenant_id, queue_id, artifact_type, template_id, lifecycle,
    content_sha256, manifest_sha256, content_embedding, is_synthetic
  )
  VALUES (
    'tester-alpha', v_qid_alpha, 'RESUME', 'ct:onyx-v1', 'USER_APPROVED',
    repeat('a', 64), repeat('b', 64), '[0.1,0.2,0.3]'::vector, true
  )
  RETURNING artifact_id INTO v_aid_alpha;

  INSERT INTO ops.packet_dispatch (
    tenant_id, queue_id, artifact_id, template_id, dispatch_status, is_synthetic
  )
  VALUES (
    'tester-alpha', v_qid_alpha, v_aid_alpha, 'ct:onyx-v1', 'QUEUED', true
  )
  RETURNING dispatch_id INTO v_did_alpha;

  UPDATE ops.packet_dispatch
  SET dispatch_status = 'DISPATCHED',
      pdf_sha256 = repeat('c', 64),
      receipt_sha256 = repeat('d', 64),
      pdftotext_verified = true,
      ntfy_notified = true,
      dispatched_at = now()
  WHERE dispatch_id = v_did_alpha;

  SELECT posting_embedding <=> '[0.1,0.2,0.3]'::vector INTO v_dist
  FROM ops.opportunity_queue
  WHERE queue_id = v_qid_alpha;
  IF v_dist IS NULL OR v_dist > 0.0001 THEN
    RAISE EXCEPTION 'Expected near-zero pgvector cosine distance, got %', v_dist;
  END IF;

  -- Verify tester-beta sees zero rows across all 0007 tables
  PERFORM set_config('app.current_tenant_id', 'tester-beta', true);
  IF EXISTS (SELECT 1 FROM ops.opportunity_queue)
     OR EXISTS (SELECT 1 FROM app.career_artifact)
     OR EXISTS (SELECT 1 FROM ops.packet_dispatch) THEN
    RAISE EXCEPTION 'Cross-tenant leak detected in 0007 tables!';
  END IF;
END $$;
ROLLBACK;

\echo 'PASS: Step 9 PostgreSQL 18 migrations 0001-0007, CR-02 fail-closed RLS, preserve_history & pgvector verified.'
