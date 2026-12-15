-- 0006: Multi-Tenant Beta Isolation (tester_id + RLS) & Beta Feedback Table

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'careertally_app') THEN
    CREATE ROLE careertally_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;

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

-- Enable & Force Row Level Security keyed on app.tester_id
ALTER TABLE public.career_tally_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_watchlist FORCE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_queue     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_queue     FORCE ROW LEVEL SECURITY;
ALTER TABLE public.beta_feedback          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beta_feedback          FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tester_isolation_watchlist ON public.career_tally_watchlist;
CREATE POLICY tester_isolation_watchlist ON public.career_tally_watchlist
  USING (tester_id = current_setting('app.tester_id', true))
  WITH CHECK (tester_id = current_setting('app.tester_id', true));

DROP POLICY IF EXISTS tester_isolation_queue ON public.career_tally_queue;
CREATE POLICY tester_isolation_queue ON public.career_tally_queue
  USING (tester_id = current_setting('app.tester_id', true))
  WITH CHECK (tester_id = current_setting('app.tester_id', true));

DROP POLICY IF EXISTS tester_isolation_feedback ON public.beta_feedback;
CREATE POLICY tester_isolation_feedback ON public.beta_feedback
  USING (tester_id = current_setting('app.tester_id', true))
  WITH CHECK (tester_id = current_setting('app.tester_id', true));

GRANT USAGE ON SCHEMA public TO careertally_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_tally_watchlist, public.career_tally_queue, public.beta_feedback TO careertally_app;
