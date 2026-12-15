-- 0006: Multi-Tenant Beta Isolation (app.current_tenant_id + FORCE RLS) & Beta Feedback Table

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'careertally_app') THEN
    CREATE ROLE careertally_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS ops;

-- Fail-closed tenant session GUC accessor (closes CR-02)
CREATE OR REPLACE FUNCTION ops.require_tenant_id()
RETURNS text
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_tenant text;
BEGIN
  v_tenant := NULLIF(BTRIM(current_setting('app.current_tenant_id', true)), '');
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'SECURITY_VIOLATION: app.current_tenant_id session setting is required'
      USING ERRCODE = '42501';
  END IF;
  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION ops.require_tenant_id() FROM PUBLIC;
GRANT USAGE ON SCHEMA ops TO careertally_app;
GRANT EXECUTE ON FUNCTION ops.require_tenant_id() TO careertally_app;

-- Add tester_id scoping to primary beta user-facing tables
ALTER TABLE public.job_posting            ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';
ALTER TABLE public.opportunity            ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';
ALTER TABLE public.career_artifact        ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';
ALTER TABLE public.application_attempt    ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';
ALTER TABLE public.career_tally_watchlist ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';
ALTER TABLE public.career_tally_queue     ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';

CREATE INDEX IF NOT EXISTS idx_job_posting_tester_id         ON public.job_posting (tester_id);
CREATE INDEX IF NOT EXISTS idx_opportunity_tester_id         ON public.opportunity (tester_id);
CREATE INDEX IF NOT EXISTS idx_career_artifact_tester_id     ON public.career_artifact (tester_id);
CREATE INDEX IF NOT EXISTS idx_application_attempt_tester_id ON public.application_attempt (tester_id);
CREATE INDEX IF NOT EXISTS idx_ct_watchlist_tester_id        ON public.career_tally_watchlist (tester_id);
CREATE INDEX IF NOT EXISTS idx_ct_queue_tester_id            ON public.career_tally_queue (tester_id);

-- Beta tester feedback table
CREATE TABLE IF NOT EXISTS public.beta_feedback (
  feedback_id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tester_id     text NOT NULL,
  stage         text NOT NULL,
  rating        smallint CHECK (rating BETWEEN 1 AND 5),
  category      text NOT NULL DEFAULT 'general',
  notes         text NOT NULL,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_beta_feedback_tester_id ON public.beta_feedback (tester_id, created_at DESC);

-- Enable & Force Row Level Security keyed on ops.require_tenant_id() (app.current_tenant_id)
ALTER TABLE public.job_posting            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_posting            FORCE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity            FORCE ROW LEVEL SECURITY;
ALTER TABLE public.career_artifact        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_artifact        FORCE ROW LEVEL SECURITY;
ALTER TABLE public.application_attempt    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_attempt    FORCE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_watchlist FORCE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_queue     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_queue     FORCE ROW LEVEL SECURITY;
ALTER TABLE public.beta_feedback          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beta_feedback          FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tester_isolation_job_posting ON public.job_posting;
CREATE POLICY tester_isolation_job_posting ON public.job_posting
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_opportunity ON public.opportunity;
CREATE POLICY tester_isolation_opportunity ON public.opportunity
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_career_artifact ON public.career_artifact;
CREATE POLICY tester_isolation_career_artifact ON public.career_artifact
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_application_attempt ON public.application_attempt;
CREATE POLICY tester_isolation_application_attempt ON public.application_attempt
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_watchlist ON public.career_tally_watchlist;
CREATE POLICY tester_isolation_watchlist ON public.career_tally_watchlist
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_queue ON public.career_tally_queue;
CREATE POLICY tester_isolation_queue ON public.career_tally_queue
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

DROP POLICY IF EXISTS tester_isolation_feedback ON public.beta_feedback;
CREATE POLICY tester_isolation_feedback ON public.beta_feedback
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

GRANT USAGE ON SCHEMA public TO careertally_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.job_posting,
  public.opportunity,
  public.career_artifact,
  public.application_attempt,
  public.career_tally_watchlist,
  public.career_tally_queue,
  public.beta_feedback
TO careertally_app;
