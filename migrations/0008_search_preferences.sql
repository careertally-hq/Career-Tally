-- 0008: Tenant-Scoped Automated Job Search Preferences (app.search_profile, app.search_watchlist)
-- Enforces FORCE ROW LEVEL SECURITY via ops.require_tenant_id() and GR-04 (human_submit_required = TRUE).

BEGIN;

CREATE SCHEMA IF NOT EXISTS app;
CREATE SCHEMA IF NOT EXISTS ops;

GRANT USAGE ON SCHEMA app, ops TO careertally_app;

CREATE TABLE IF NOT EXISTS app.search_profile (
  tenant_id             TEXT PRIMARY KEY,
  remote_enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  remote_regions        TEXT[] NOT NULL DEFAULT ARRAY['US-Nationwide']::TEXT[],
  hybrid_enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  onsite_enabled        BOOLEAN NOT NULL DEFAULT FALSE,
  home_city             TEXT,
  home_state            TEXT,
  home_postal_code      TEXT,
  home_country          TEXT NOT NULL DEFAULT 'US',
  max_commute_minutes   SMALLINT NOT NULL DEFAULT 60 CHECK (max_commute_minutes BETWEEN 10 AND 180),
  max_radius_miles      SMALLINT NOT NULL DEFAULT 50 CHECK (max_radius_miles BETWEEN 5 AND 150),
  allowed_states        TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  target_titles         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  required_keywords     TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  excluded_keywords     TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  excluded_companies    TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  min_salary_remote     INTEGER CHECK (min_salary_remote IS NULL OR min_salary_remote >= 0),
  min_salary_hybrid     INTEGER CHECK (min_salary_hybrid IS NULL OR min_salary_hybrid >= 0),
  min_salary_onsite     INTEGER CHECK (min_salary_onsite IS NULL OR min_salary_onsite >= 0),
  min_fit_score         SMALLINT NOT NULL DEFAULT 65 CHECK (min_fit_score BETWEEN 0 AND 100),
  enabled_portals       TEXT[] NOT NULL DEFAULT ARRAY['workday','greenhouse','lever','ashby','linkedin','indeed']::TEXT[],
  schedule_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  schedule_cron         TEXT NOT NULL DEFAULT '0 8 * * *',
  schedule_timezone     TEXT NOT NULL DEFAULT 'America/New_York',
  human_submit_required BOOLEAN NOT NULL DEFAULT TRUE CHECK (human_submit_required = TRUE),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS touch_updated_at ON app.search_profile;
CREATE TRIGGER touch_updated_at
  BEFORE UPDATE ON app.search_profile
  FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

CREATE TABLE IF NOT EXISTS app.search_watchlist (
  watchlist_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      TEXT NOT NULL,
  company_key    TEXT NOT NULL,
  display_name   TEXT NOT NULL,
  careers_url    TEXT,
  portal_hint    TEXT CHECK (portal_hint IS NULL OR portal_hint IN ('workday','greenhouse','lever','ashby','icims','other')),
  routing_mode   TEXT NOT NULL DEFAULT 'target_company_learning' CHECK (routing_mode IN ('audit_queue','target_company_learning')),
  enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT app_search_watchlist_tenant_company_key UNIQUE (tenant_id, company_key)
);

CREATE INDEX IF NOT EXISTS idx_search_watchlist_tenant_enabled
  ON app.search_watchlist (tenant_id, enabled);

DROP TRIGGER IF EXISTS touch_updated_at ON app.search_watchlist;
CREATE TRIGGER touch_updated_at
  BEFORE UPDATE ON app.search_watchlist
  FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

ALTER TABLE app.search_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.search_profile FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_app_search_profile ON app.search_profile;
CREATE POLICY tenant_isolation_app_search_profile ON app.search_profile
  FOR ALL TO careertally_app
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());

ALTER TABLE app.search_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.search_watchlist FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_app_search_watchlist ON app.search_watchlist;
CREATE POLICY tenant_isolation_app_search_watchlist ON app.search_watchlist
  FOR ALL TO careertally_app
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON
  app.search_profile,
  app.search_watchlist
TO careertally_app;

COMMIT;
