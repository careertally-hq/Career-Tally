-- 0009_linkedin_builder.sql
-- Additive, tenant-isolated LinkedIn Builder storage (Stage C).
-- Preserves FORCE ROW LEVEL SECURITY via ops.require_tenant_id().
-- Does NOT touch ops.opportunity_queue or any CT-02 frozen tables.

CREATE TABLE IF NOT EXISTS app.linkedin_section (
  tenant_id TEXT NOT NULL DEFAULT ops.require_tenant_id(),
  section_key TEXT NOT NULL CHECK (section_key IN ('headline', 'about', 'experience')),
  current_text TEXT NOT NULL DEFAULT '',
  draft_text TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, section_key)
);

ALTER TABLE app.linkedin_section ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.linkedin_section FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS linkedin_section_tenant_isolation ON app.linkedin_section;
CREATE POLICY linkedin_section_tenant_isolation ON app.linkedin_section
  USING (tenant_id = ops.require_tenant_id())
  WITH CHECK (tenant_id = ops.require_tenant_id());
