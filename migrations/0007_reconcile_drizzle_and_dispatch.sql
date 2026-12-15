-- 0007: Reconcile app.* / ops.* Schemas, pgvector, Opportunity Queue, Career Artifact & Packet Dispatch

CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS ops;

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;

GRANT USAGE ON SCHEMA app, ops TO careertally_app;

-- Ensure public.career_tally_queue_event is also tenant-scoped before exposing via ops.queue_event
ALTER TABLE public.career_tally_queue_event
  ADD COLUMN IF NOT EXISTS tester_id text NOT NULL DEFAULT 'default';

CREATE INDEX IF NOT EXISTS idx_ct_queue_event_tester_id
  ON public.career_tally_queue_event (tester_id, created_at DESC);

ALTER TABLE public.career_tally_queue_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_tally_queue_event FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tester_isolation_queue_event ON public.career_tally_queue_event;
CREATE POLICY tester_isolation_queue_event ON public.career_tally_queue_event
  USING (tester_id = ops.require_tenant_id())
  WITH CHECK (tester_id = ops.require_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_tally_queue_event TO careertally_app;

-- Operational Daily Feed & Application Queue (ops.opportunity_queue)
CREATE TABLE IF NOT EXISTS ops.opportunity_queue (
  queue_id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           text NOT NULL,
  job_posting_id      uuid REFERENCES public.job_posting(job_posting_id) ON DELETE SET NULL,
  opportunity_id      uuid REFERENCES public.opportunity(opportunity_id) ON DELETE SET NULL,
  dedupe_key          text NOT NULL,
  company_name        text NOT NULL,
  role_title          text NOT NULL,
  normalized_title    text,
  location_text       text,
  work_mode           text NOT NULL DEFAULT 'unknown' CHECK (work_mode IN ('remote', 'hybrid', 'onsite', 'unknown')),
  source_channel      text NOT NULL DEFAULT 'manual',
  posting_url         text NOT NULL,
  posting_text        text,
  target_company_tag  text,
  queue_state         text NOT NULL DEFAULT 'discovered' CHECK (
    queue_state IN (
      'discovered',
      'audited',
      'queued_for_apply',
      'target_company_learning',
      'apply_prepped',
      'submitted',
      'interview',
      'skipped'
    )
  ),
  fit_score           numeric(5,2),
  readiness_score     numeric(5,2),
  audit_summary       jsonb NOT NULL DEFAULT '{}'::jsonb,
  evidence_debt       jsonb NOT NULL DEFAULT '[]'::jsonb,
  debt_resolved_at    timestamptz,
  packet_summary      jsonb NOT NULL DEFAULT '{}'::jsonb,
  portal_type         text NOT NULL DEFAULT 'unknown',
  posting_embedding   vector,
  is_synthetic        boolean NOT NULL DEFAULT false,
  queued_for_apply_at timestamptz,
  prepped_at          timestamptz,
  submitted_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ops_opportunity_queue_tenant_dedupe_key UNIQUE (tenant_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS idx_ops_opp_queue_tenant_state
  ON ops.opportunity_queue (tenant_id, queue_state, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ops_opp_queue_target
  ON ops.opportunity_queue (tenant_id, target_company_tag)
  WHERE target_company_tag IS NOT NULL;

DROP TRIGGER IF EXISTS touch_updated_at ON ops.opportunity_queue;
CREATE TRIGGER touch_updated_at
  BEFORE UPDATE ON ops.opportunity_queue
  FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

ALTER TABLE ops.opportunity_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops.opportunity_queue FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_ops_opportunity_queue ON ops.opportunity_queue;
CREATE POLICY tenant_isolation_ops_opportunity_queue ON ops.opportunity_queue
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON ops.opportunity_queue TO careertally_app;

-- Reconciled Application-Schema Career Artifact Header (app.career_artifact)
-- Preserves append-only immutability via public.ckd_reject_history_change() under FORCE ROW LEVEL SECURITY.
CREATE TABLE IF NOT EXISTS app.career_artifact (
  artifact_id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           text NOT NULL,
  public_artifact_id  uuid REFERENCES public.career_artifact(artifact_id) ON DELETE RESTRICT,
  opportunity_id      uuid REFERENCES public.opportunity(opportunity_id) ON DELETE SET NULL,
  queue_id            uuid REFERENCES ops.opportunity_queue(queue_id) ON DELETE SET NULL,
  artifact_type       text NOT NULL CHECK (
    artifact_type IN (
      'RESUME',
      'CV',
      'COVER_LETTER',
      'AUDIT',
      'APPLICATION_ANSWERS',
      'INTERVIEW',
      'STAR',
      'PROFILE',
      'OTHER'
    )
  ),
  template_id         text NOT NULL DEFAULT 'ct:onyx-v1',
  generic_purpose     text,
  lifecycle           text NOT NULL DEFAULT 'DRAFT' CHECK (
    lifecycle IN ('DRAFT', 'CKD_VALIDATED', 'USER_APPROVED', 'USED', 'SUPERSEDED')
  ),
  content_sha256      text CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[0-9a-f]{64}$'),
  manifest_sha256     text CHECK (manifest_sha256 IS NULL OR manifest_sha256 ~ '^[0-9a-f]{64}$'),
  object_locator      text,
  content_embedding   vector,
  claim_snapshot      jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_synthetic        boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_career_artifact_scope_check CHECK (
    ((opportunity_id IS NOT NULL OR queue_id IS NOT NULL) AND generic_purpose IS NULL)
    OR (opportunity_id IS NULL AND queue_id IS NULL AND generic_purpose IS NOT NULL AND btrim(generic_purpose) <> '')
  )
);

CREATE INDEX IF NOT EXISTS idx_app_career_artifact_tenant_created
  ON app.career_artifact (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_career_artifact_queue
  ON app.career_artifact (tenant_id, queue_id)
  WHERE queue_id IS NOT NULL;

DROP TRIGGER IF EXISTS preserve_history ON app.career_artifact;
CREATE TRIGGER preserve_history
  BEFORE DELETE OR UPDATE ON app.career_artifact
  FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

ALTER TABLE app.career_artifact ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.career_artifact FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_app_career_artifact ON app.career_artifact;
CREATE POLICY tenant_isolation_app_career_artifact ON app.career_artifact
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON app.career_artifact TO careertally_app;

-- Packet Compilation, Validation & Delivery Dispatch Ledger (ops.packet_dispatch)
CREATE TABLE IF NOT EXISTS ops.packet_dispatch (
  dispatch_id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           text NOT NULL,
  queue_id            uuid NOT NULL REFERENCES ops.opportunity_queue(queue_id) ON DELETE CASCADE,
  artifact_id         uuid REFERENCES app.career_artifact(artifact_id) ON DELETE RESTRICT,
  template_id         text NOT NULL DEFAULT 'ct:onyx-v1',
  dispatch_status     text NOT NULL DEFAULT 'QUEUED' CHECK (
    dispatch_status IN ('QUEUED', 'COMPILING', 'VALIDATED', 'DISPATCHED', 'FAILED')
  ),
  delivery_channel    text NOT NULL DEFAULT 'agentmail',
  recipient_address   text,
  provider_message_id text,
  pdf_sha256          text CHECK (pdf_sha256 IS NULL OR pdf_sha256 ~ '^[0-9a-f]{64}$'),
  receipt_sha256      text CHECK (receipt_sha256 IS NULL OR receipt_sha256 ~ '^[0-9a-f]{64}$'),
  pdftotext_verified  boolean NOT NULL DEFAULT false,
  ntfy_notified       boolean NOT NULL DEFAULT false,
  trace_log           jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message       text,
  is_synthetic        boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  dispatched_at       timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ops_packet_dispatch_tenant_status
  ON ops.packet_dispatch (tenant_id, dispatch_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ops_packet_dispatch_queue
  ON ops.packet_dispatch (tenant_id, queue_id, created_at DESC);

DROP TRIGGER IF EXISTS touch_updated_at ON ops.packet_dispatch;
CREATE TRIGGER touch_updated_at
  BEFORE UPDATE ON ops.packet_dispatch
  FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

ALTER TABLE ops.packet_dispatch ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops.packet_dispatch FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_ops_packet_dispatch ON ops.packet_dispatch;
CREATE POLICY tenant_isolation_ops_packet_dispatch ON ops.packet_dispatch
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON ops.packet_dispatch TO careertally_app;

-- Reconciled Drizzle-compatible app.* & ops.* views over public.* baseline tables
-- security_invoker = true ensures caller permissions and underlying RLS always apply.
CREATE OR REPLACE VIEW app.job_posting WITH (security_invoker = true) AS
  SELECT * FROM public.job_posting;

CREATE OR REPLACE VIEW app.opportunity WITH (security_invoker = true) AS
  SELECT * FROM public.opportunity;

CREATE OR REPLACE VIEW app.application_attempt WITH (security_invoker = true) AS
  SELECT * FROM public.application_attempt;

CREATE OR REPLACE VIEW app.claim WITH (security_invoker = true) AS
  SELECT * FROM public.claim;

CREATE OR REPLACE VIEW app.evidence_item WITH (security_invoker = true) AS
  SELECT * FROM public.evidence_item;

CREATE OR REPLACE VIEW app.experience WITH (security_invoker = true) AS
  SELECT * FROM public.experience;

CREATE OR REPLACE VIEW app.project WITH (security_invoker = true) AS
  SELECT * FROM public.project;

CREATE OR REPLACE VIEW app.evidence_debt_item WITH (security_invoker = true) AS
  SELECT * FROM public.evidence_debt_item;

CREATE OR REPLACE VIEW ops.beta_feedback WITH (security_invoker = true) AS
  SELECT * FROM public.beta_feedback;

CREATE OR REPLACE VIEW ops.watchlist WITH (security_invoker = true) AS
  SELECT * FROM public.career_tally_watchlist;

CREATE OR REPLACE VIEW ops.legacy_queue WITH (security_invoker = true) AS
  SELECT * FROM public.career_tally_queue;

CREATE OR REPLACE VIEW ops.queue_event WITH (security_invoker = true) AS
  SELECT * FROM public.career_tally_queue_event;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  app.job_posting,
  app.opportunity,
  app.application_attempt,
  ops.beta_feedback,
  ops.watchlist,
  ops.legacy_queue,
  ops.queue_event
TO careertally_app;

GRANT SELECT ON
  app.claim,
  app.evidence_item,
  app.experience,
  app.project,
  app.evidence_debt_item
TO careertally_app;
