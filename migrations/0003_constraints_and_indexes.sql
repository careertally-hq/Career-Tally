-- 0003: Primary Keys, Foreign Keys & Indexes

CREATE VIEW public.business_profitability AS
 SELECT business_period_id,
    operating_entity,
    period_start,
    period_end,
    currency,
    revision,
    ((net_revenue - direct_delivery_cost) - fixed_operating_cost) AS operating_contribution,
    ((net_revenue - direct_delivery_cost) / (NULLIF(completed_journeys, 0))::numeric) AS contribution_per_journey,
    (direct_delivery_cost / (NULLIF(completed_journeys, 0))::numeric) AS delivery_cost_per_journey,
        CASE
            WHEN (forecast_monthly_net_burn > (0)::numeric) THEN (unrestricted_operating_cash / forecast_monthly_net_burn)
            ELSE NULL::numeric
        END AS runway_months
   FROM public.business_period p
  WHERE ((basis = 'ACTUAL'::text) AND (completeness = 'COMPLETE'::text) AND (review_status = 'APPROVED'::text) AND (NOT (EXISTS ( SELECT 1
           FROM public.business_period s
          WHERE ((s.supersedes_period_id = p.business_period_id) AND (s.review_status = 'APPROVED'::text))))));

ALTER TABLE ONLY public.application_attachment
    ADD CONSTRAINT application_attachment_pkey PRIMARY KEY (application_attachment_id);

ALTER TABLE ONLY public.application_attempt
    ADD CONSTRAINT application_attempt_import_identity_key UNIQUE (import_identity);

ALTER TABLE ONLY public.application_attempt
    ADD CONSTRAINT application_attempt_pkey PRIMARY KEY (application_attempt_id);

ALTER TABLE ONLY public.application_event
    ADD CONSTRAINT application_event_pkey PRIMARY KEY (application_event_id);

ALTER TABLE ONLY public.approval_revocation
    ADD CONSTRAINT approval_revocation_pkey PRIMARY KEY (revocation_id);

ALTER TABLE ONLY public.artifact_approval
    ADD CONSTRAINT artifact_approval_pkey PRIMARY KEY (approval_id);

ALTER TABLE ONLY public.artifact_claim
    ADD CONSTRAINT artifact_claim_pkey PRIMARY KEY (artifact_version_id, claim_id, rendered_location);

ALTER TABLE ONLY public.artifact_use
    ADD CONSTRAINT artifact_use_authorization_id_key UNIQUE (authorization_id);

ALTER TABLE ONLY public.artifact_use
    ADD CONSTRAINT artifact_use_pkey PRIMARY KEY (use_id);

ALTER TABLE ONLY public.artifact_validation
    ADD CONSTRAINT artifact_validation_pkey PRIMARY KEY (validation_id);

ALTER TABLE ONLY public.artifact_validation
    ADD CONSTRAINT artifact_validation_validation_id_artifact_version_id_key UNIQUE (validation_id, artifact_version_id);

ALTER TABLE ONLY public.artifact_version
    ADD CONSTRAINT artifact_version_artifact_id_version_key UNIQUE (artifact_id, version);

ALTER TABLE ONLY public.artifact_version
    ADD CONSTRAINT artifact_version_artifact_version_id_content_sha256_evidenc_key UNIQUE (artifact_version_id, content_sha256, evidence_snapshot_sha256, claim_manifest_sha256, policy_id, policy_version);

ALTER TABLE ONLY public.artifact_version
    ADD CONSTRAINT artifact_version_pkey PRIMARY KEY (artifact_version_id);

ALTER TABLE ONLY public.authorization_revocation
    ADD CONSTRAINT authorization_revocation_pkey PRIMARY KEY (authorization_id);

ALTER TABLE ONLY public.business_metric_definition
    ADD CONSTRAINT business_metric_definition_pkey PRIMARY KEY (metric_id, definition_version);

ALTER TABLE ONLY public.business_metric_observation
    ADD CONSTRAINT business_metric_observation_pkey PRIMARY KEY (observation_id);

ALTER TABLE ONLY public.business_period
    ADD CONSTRAINT business_period_operating_entity_period_start_period_end_cu_key UNIQUE (operating_entity, period_start, period_end, currency, basis, revision);

ALTER TABLE ONLY public.business_period
    ADD CONSTRAINT business_period_pkey PRIMARY KEY (business_period_id);

ALTER TABLE ONLY public.career_artifact
    ADD CONSTRAINT career_artifact_pkey PRIMARY KEY (artifact_id);

ALTER TABLE ONLY public.career_tally_followup_nudge
    ADD CONSTRAINT career_tally_followup_nudge_entity_type_entity_id_milestone_key UNIQUE (entity_type, entity_id, milestone_days);

ALTER TABLE ONLY public.career_tally_followup_nudge
    ADD CONSTRAINT career_tally_followup_nudge_pkey PRIMARY KEY (nudge_id);

ALTER TABLE ONLY public.career_tally_interview_dossier
    ADD CONSTRAINT career_tally_interview_dossier_entity_type_entity_id_key UNIQUE (entity_type, entity_id);

ALTER TABLE ONLY public.career_tally_interview_dossier
    ADD CONSTRAINT career_tally_interview_dossier_pkey PRIMARY KEY (dossier_id);

ALTER TABLE ONLY public.ceo_audit_period
    ADD CONSTRAINT ceo_audit_period_pkey PRIMARY KEY (audit_id, business_period_id);

ALTER TABLE ONLY public.claim_evidence
    ADD CONSTRAINT claim_evidence_pkey PRIMARY KEY (claim_id, evidence_item_id);

ALTER TABLE ONLY public.claim
    ADD CONSTRAINT claim_pkey PRIMARY KEY (claim_id);

ALTER TABLE ONLY public.claim_review_profile
    ADD CONSTRAINT claim_review_profile_pkey PRIMARY KEY (claim_id);

ALTER TABLE ONLY public.conflict_resolution
    ADD CONSTRAINT conflict_resolution_pkey PRIMARY KEY (conflict_id);

ALTER TABLE ONLY public.evidence_conflict
    ADD CONSTRAINT evidence_conflict_pkey PRIMARY KEY (conflict_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_pkey PRIMARY KEY (evidence_debt_item_id);

ALTER TABLE ONLY public.evidence_item
    ADD CONSTRAINT evidence_item_pkey PRIMARY KEY (evidence_item_id);

ALTER TABLE ONLY public.evidence_restriction
    ADD CONSTRAINT evidence_restriction_pkey PRIMARY KEY (restriction_id);

ALTER TABLE ONLY public.experience
    ADD CONSTRAINT experience_pkey PRIMARY KEY (experience_id);

ALTER TABLE ONLY public.external_use_authorization
    ADD CONSTRAINT external_use_authorization_idempotency_key_key UNIQUE (idempotency_key);

ALTER TABLE ONLY public.external_use_authorization
    ADD CONSTRAINT external_use_authorization_pkey PRIMARY KEY (authorization_id);

ALTER TABLE ONLY public.finding_resolution
    ADD CONSTRAINT finding_resolution_pkey PRIMARY KEY (finding_resolution_id);

ALTER TABLE ONLY public.gap_assessment
    ADD CONSTRAINT gap_assessment_pkey PRIMARY KEY (gap_assessment_id);

ALTER TABLE ONLY public.gap_type
    ADD CONSTRAINT gap_type_pkey PRIMARY KEY (gap_type_code);

ALTER TABLE ONLY public.governance_audit
    ADD CONSTRAINT governance_audit_pkey PRIMARY KEY (audit_id);

ALTER TABLE ONLY public.governance_baseline
    ADD CONSTRAINT governance_baseline_baseline_id_manifest_sha256_key UNIQUE (baseline_id, manifest_sha256);

ALTER TABLE ONLY public.governance_baseline
    ADD CONSTRAINT governance_baseline_pkey PRIMARY KEY (baseline_id);

ALTER TABLE ONLY public.governance_control
    ADD CONSTRAINT governance_control_pkey PRIMARY KEY (control_id, control_version);

ALTER TABLE ONLY public.governance_document
    ADD CONSTRAINT governance_document_document_id_document_version_content_sh_key UNIQUE (document_id, document_version, content_sha256);

ALTER TABLE ONLY public.governance_document
    ADD CONSTRAINT governance_document_pkey PRIMARY KEY (document_id, document_version);

ALTER TABLE ONLY public.governance_finding
    ADD CONSTRAINT governance_finding_pkey PRIMARY KEY (finding_id);

ALTER TABLE ONLY public.governance_policy
    ADD CONSTRAINT governance_policy_pkey PRIMARY KEY (policy_id, policy_version);

ALTER TABLE ONLY public.job_posting
    ADD CONSTRAINT job_posting_pkey PRIMARY KEY (job_posting_id);

ALTER TABLE ONLY public.occupation_concept
    ADD CONSTRAINT occupation_concept_pkey PRIMARY KEY (occupation_concept_id);

ALTER TABLE ONLY public.occupation_external_code
    ADD CONSTRAINT occupation_external_code_pkey PRIMARY KEY (occupation_external_code_id);

ALTER TABLE ONLY public.occupation_external_code
    ADD CONSTRAINT occupation_external_code_taxonomy_version_id_external_code_key UNIQUE (taxonomy_version_id, external_code);

ALTER TABLE ONLY public.opportunity
    ADD CONSTRAINT opportunity_pkey PRIMARY KEY (opportunity_id);

ALTER TABLE ONLY public.posting_requirement
    ADD CONSTRAINT posting_requirement_pkey PRIMARY KEY (requirement_id);

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_pkey PRIMARY KEY (project_id);

ALTER TABLE ONLY public.requirement_evidence_match
    ADD CONSTRAINT requirement_evidence_match_pkey PRIMARY KEY (match_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_pkey PRIMARY KEY (review_decision_id);

ALTER TABLE ONLY public.role_boundary_type
    ADD CONSTRAINT role_boundary_type_pkey PRIMARY KEY (role_boundary_code);

ALTER TABLE ONLY public.role_component_assessment
    ADD CONSTRAINT role_component_assessment_pkey PRIMARY KEY (role_component_assessment_id);

ALTER TABLE ONLY public.role_component_requirement
    ADD CONSTRAINT role_component_requirement_pkey PRIMARY KEY (role_component_assessment_id, requirement_id);

ALTER TABLE ONLY public.source_record
    ADD CONSTRAINT source_record_pkey PRIMARY KEY (source_record_id);

ALTER TABLE ONLY public.source_record
    ADD CONSTRAINT source_record_source_key_source_version_key UNIQUE (source_key, source_version);

ALTER TABLE ONLY public.taxonomy
    ADD CONSTRAINT taxonomy_pkey PRIMARY KEY (taxonomy_id);

ALTER TABLE ONLY public.taxonomy
    ADD CONSTRAINT taxonomy_taxonomy_key_key UNIQUE (taxonomy_key);

ALTER TABLE ONLY public.taxonomy_version
    ADD CONSTRAINT taxonomy_version_pkey PRIMARY KEY (taxonomy_version_id);

ALTER TABLE ONLY public.taxonomy_version
    ADD CONSTRAINT taxonomy_version_taxonomy_id_version_label_key UNIQUE (taxonomy_id, version_label);

CREATE INDEX idx_claim_review_status ON public.claim USING btree (review_status);

CREATE INDEX idx_conflict_claim ON public.evidence_conflict USING btree (claim_id);

CREATE INDEX idx_evidence_debt_status ON public.evidence_debt_item USING btree (status, priority);

CREATE INDEX idx_evidence_experience ON public.evidence_item USING btree (experience_id);

CREATE INDEX idx_evidence_project ON public.evidence_item USING btree (project_id);

CREATE INDEX idx_gap_requirement ON public.gap_assessment USING btree (requirement_id, hard_barrier, criticality DESC);

CREATE INDEX idx_match_requirement ON public.requirement_evidence_match USING btree (requirement_id);

CREATE INDEX idx_posting_status ON public.job_posting USING btree (posting_status, last_verified_at);

CREATE INDEX idx_requirement_posting ON public.posting_requirement USING btree (job_posting_id, criticality DESC);

CREATE INDEX idx_restriction_claim ON public.evidence_restriction USING btree (claim_id);

CREATE INDEX idx_restriction_evidence ON public.evidence_restriction USING btree (evidence_item_id);

CREATE INDEX idx_role_component_posting ON public.role_component_assessment USING btree (job_posting_id, estimated_weight DESC);

CREATE UNIQUE INDEX one_approved_period_successor ON public.business_period USING btree (supersedes_period_id) WHERE (review_status = 'APPROVED'::text);

CREATE UNIQUE INDEX uq_taxonomy_current ON public.taxonomy_version USING btree (taxonomy_id) WHERE is_current;

-- Table-dependent CKD validation & trigger functions (defined post-0002 table creation)
CREATE FUNCTION public.ckd_artifact_support_ok(v_id uuid) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  SELECT EXISTS (SELECT 1 FROM artifact_claim WHERE artifact_version_id=v_id)
  AND NOT EXISTS (
    SELECT 1 FROM artifact_claim ac JOIN claim c USING(claim_id)
    LEFT JOIN claim_review_profile p USING(claim_id)
    WHERE ac.artifact_version_id=v_id AND
      (c.review_status<>'approved' OR p.claim_id IS NULL OR p.owner_decision<>'APPROVED'
       OR p.record_status<>'CANONICAL' OR p.evidence_status NOT IN ('VERIFIED','SUPPORTED')
       OR EXISTS (SELECT 1 FROM claim successor WHERE successor.supersedes_id=c.claim_id AND successor.review_status='approved')
       OR EXISTS (SELECT 1 FROM claim_evidence ce JOIN evidence_item successor ON successor.supersedes_id=ce.evidence_item_id
          WHERE ce.claim_id=c.claim_id AND successor.review_status='approved')
       OR EXISTS (SELECT 1 FROM evidence_restriction r WHERE r.claim_id=c.claim_id OR r.evidence_item_id IN
          (SELECT evidence_item_id FROM claim_evidence WHERE claim_id=c.claim_id))
       OR EXISTS (SELECT 1 FROM evidence_conflict ec WHERE (ec.claim_id=c.claim_id OR ec.evidence_item_id IN
          (SELECT evidence_item_id FROM claim_evidence WHERE claim_id=c.claim_id)) AND NOT EXISTS
          (SELECT 1 FROM conflict_resolution cr WHERE cr.conflict_id=ec.conflict_id AND cr.disposition='resolved'))))
$$;

CREATE FUNCTION public.ckd_ceo_period_scope() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM governance_audit WHERE audit_id=NEW.audit_id AND audit_type='CEO') THEN
    RAISE EXCEPTION 'Financial period may link only to a CEO audit';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_check_artifact_approval() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM 1 FROM artifact_version WHERE artifact_version_id=NEW.artifact_version_id FOR UPDATE;
  IF NOT EXISTS(SELECT 1 FROM artifact_validation v JOIN artifact_version a USING(artifact_version_id)
    WHERE v.validation_id=NEW.validation_id AND v.artifact_version_id=NEW.artifact_version_id
      AND v.result='PASS' AND a.lifecycle IN ('CKD_VALIDATED','USER_APPROVED','USED')) THEN
    RAISE EXCEPTION 'Approval requires validated exact artifact version';
  END IF;
  IF NOT ckd_artifact_support_ok(NEW.artifact_version_id) THEN RAISE EXCEPTION 'Approval support is stale or restricted'; END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_check_external_use() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE x external_use_authorization; a artifact_approval; v artifact_version;
BEGIN
  SELECT * INTO x FROM external_use_authorization WHERE authorization_id=NEW.authorization_id FOR UPDATE;
  SELECT * INTO a FROM artifact_approval WHERE approval_id=x.approval_id FOR UPDATE;
  SELECT * INTO v FROM artifact_version WHERE artifact_version_id=a.artifact_version_id FOR UPDATE;
  IF x.authorization_id IS NULL OR x.expires_at<=now() OR (a.expires_at IS NOT NULL AND a.expires_at<=now())
      OR EXISTS(SELECT 1 FROM approval_revocation WHERE approval_id=a.approval_id)
      OR EXISTS(SELECT 1 FROM authorization_revocation WHERE authorization_id=x.authorization_id)
      OR v.lifecycle NOT IN ('USER_APPROVED','USED') OR NOT ckd_artifact_support_ok(v.artifact_version_id) THEN
    RAISE EXCEPTION 'External-use authorization is invalid, expired or revoked';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_check_financial_revision() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE p business_period;
BEGIN
  IF NEW.supersedes_period_id IS NOT NULL THEN
    SELECT * INTO p FROM business_period WHERE business_period_id=NEW.supersedes_period_id;
    IF NOT FOUND OR (p.operating_entity,p.period_start,p.period_end,p.currency,p.basis)
       IS DISTINCT FROM (NEW.operating_entity,NEW.period_start,NEW.period_end,NEW.currency,NEW.basis)
       OR NEW.revision <= p.revision THEN RAISE EXCEPTION 'Financial revision must preserve period scope and increase revision'; END IF;
  ELSIF NEW.revision <> 1 THEN RAISE EXCEPTION 'Financial revisions require an explicit predecessor';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_guard_artifact_links() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE id UUID; state TEXT;
BEGIN
  FOR id IN SELECT DISTINCT x FROM unnest(ARRAY[
    CASE WHEN TG_OP<>'INSERT' THEN OLD.artifact_version_id END,
    CASE WHEN TG_OP<>'DELETE' THEN NEW.artifact_version_id END]) x WHERE x IS NOT NULL LOOP
    SELECT lifecycle INTO state FROM artifact_version WHERE artifact_version_id=id FOR UPDATE;
    IF state<>'DRAFT' OR EXISTS(SELECT 1 FROM artifact_validation WHERE artifact_version_id=id AND result='PASS') THEN
      RAISE EXCEPTION 'Validated artifact claim manifest is immutable';
    END IF;
  END LOOP;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_guard_artifact_state() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.lifecycle<>'DRAFT' THEN RAISE EXCEPTION 'Artifact starts as DRAFT'; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Artifact history requires governed privacy maintenance'; END IF;
  IF (OLD.lifecycle<>'DRAFT' OR EXISTS(SELECT 1 FROM artifact_validation WHERE artifact_version_id=OLD.artifact_version_id AND result='PASS'))
      AND (to_jsonb(NEW)-'lifecycle') IS DISTINCT FROM (to_jsonb(OLD)-'lifecycle') THEN
    RAISE EXCEPTION 'Validated/approved artifact bytes and metadata are immutable';
  END IF;
  IF NEW.lifecycle=OLD.lifecycle THEN RETURN NEW; END IF;
  IF NOT ((OLD.lifecycle='DRAFT' AND NEW.lifecycle='CKD_VALIDATED') OR
          (OLD.lifecycle='CKD_VALIDATED' AND NEW.lifecycle='USER_APPROVED') OR
          (OLD.lifecycle='USER_APPROVED' AND NEW.lifecycle='USED') OR
          (OLD.lifecycle<>'SUPERSEDED' AND NEW.lifecycle='SUPERSEDED')) THEN
    RAISE EXCEPTION 'Invalid artifact lifecycle transition';
  END IF;
  IF NEW.lifecycle IN ('CKD_VALIDATED','USER_APPROVED') AND NOT ckd_artifact_support_ok(NEW.artifact_version_id) THEN
    RAISE EXCEPTION 'Artifact support is ineligible';
  END IF;
  IF NEW.lifecycle='CKD_VALIDATED' AND NOT EXISTS (SELECT 1 FROM artifact_validation WHERE artifact_version_id=NEW.artifact_version_id AND result='PASS') THEN
    RAISE EXCEPTION 'Validation PASS receipt required';
  END IF;
  IF NEW.lifecycle='USER_APPROVED' AND NOT EXISTS (SELECT 1 FROM artifact_approval a WHERE a.artifact_version_id=NEW.artifact_version_id
     AND (a.expires_at IS NULL OR a.expires_at>now()) AND NOT EXISTS(SELECT 1 FROM approval_revocation r WHERE r.approval_id=a.approval_id)) THEN
    RAISE EXCEPTION 'Current exact-version approval required';
  END IF;
  IF NEW.lifecycle='USED' AND NOT EXISTS (SELECT 1 FROM artifact_use u JOIN external_use_authorization x USING(authorization_id)
      JOIN artifact_approval a USING(approval_id) WHERE a.artifact_version_id=NEW.artifact_version_id) THEN
    RAISE EXCEPTION 'Confirmed use required';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_protect_approved() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF OLD.review_status='approved'
      OR (TG_TABLE_NAME='experience' AND EXISTS (SELECT 1 FROM evidence_item
          WHERE experience_id=(to_jsonb(OLD)->>'experience_id')::uuid AND review_status='approved'))
      OR (TG_TABLE_NAME='project' AND EXISTS (SELECT 1 FROM evidence_item
          WHERE project_id=(to_jsonb(OLD)->>'project_id')::uuid AND review_status='approved')) THEN
        RAISE EXCEPTION 'Approved % rows cannot be rewritten; create a successor', TG_TABLE_NAME;
    END IF;
    IF TG_OP='DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_protect_claim_links() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE id UUID; s TEXT;
BEGIN
  FOR id IN SELECT DISTINCT x FROM unnest(ARRAY[
      CASE WHEN TG_OP<>'INSERT' THEN OLD.claim_id END,
      CASE WHEN TG_OP<>'DELETE' THEN NEW.claim_id END]) x WHERE x IS NOT NULL LOOP
    SELECT review_status INTO s FROM claim WHERE claim_id=id FOR UPDATE;
    IF s='approved' THEN RAISE EXCEPTION 'Approved claim support/profile cannot change'; END IF;
  END LOOP;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_record_used_state() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  UPDATE artifact_version SET lifecycle='USED' WHERE lifecycle='USER_APPROVED' AND artifact_version_id IN
    (SELECT a.artifact_version_id FROM artifact_approval a JOIN external_use_authorization x USING(approval_id)
      WHERE x.authorization_id=NEW.authorization_id);
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_role_requirement_scope() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (SELECT job_posting_id FROM posting_requirement WHERE requirement_id=NEW.requirement_id)
      IS DISTINCT FROM (SELECT job_posting_id FROM role_component_assessment WHERE role_component_assessment_id=NEW.role_component_assessment_id)
  THEN RAISE EXCEPTION 'Role component and requirement must belong to the same posting'; END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ckd_role_weight_budget() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE pid UUID; total NUMERIC;
BEGIN
  FOR pid IN SELECT DISTINCT x FROM unnest(ARRAY[
    CASE WHEN TG_OP<>'INSERT' THEN OLD.job_posting_id END,
    CASE WHEN TG_OP<>'DELETE' THEN NEW.job_posting_id END]) x WHERE x IS NOT NULL LOOP
    PERFORM 1 FROM job_posting WHERE job_posting_id=pid FOR UPDATE;
    SELECT coalesce(sum(estimated_weight),0) INTO total FROM role_component_assessment
      WHERE job_posting_id=pid AND review_status='approved';
    IF total>1 THEN RAISE EXCEPTION 'Approved role weights exceed 1 for posting %',pid; END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

CREATE FUNCTION public.ckd_validate_claim_approval() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.review_status='approved' THEN
    IF NOT EXISTS (SELECT 1 FROM claim_review_profile p WHERE p.claim_id=NEW.claim_id
          AND p.owner_decision='APPROVED' AND p.record_status='CANONICAL'
          AND p.evidence_status IN ('VERIFIED','SUPPORTED')) THEN
      RAISE EXCEPTION 'Claim approval requires reviewed support profile';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM claim_evidence ce JOIN evidence_item e USING(evidence_item_id)
        WHERE ce.claim_id=NEW.claim_id AND ce.support_type='supports' AND e.review_status='approved'
          AND e.source_record_id IS NOT NULL) THEN
      RAISE EXCEPTION 'Claim approval requires approved source-linked supporting evidence';
    END IF;
    IF EXISTS (SELECT 1 FROM claim_evidence WHERE claim_id=NEW.claim_id AND support_type='contradicts') OR
       EXISTS (SELECT 1 FROM evidence_conflict c WHERE (c.claim_id=NEW.claim_id OR c.evidence_item_id IN
          (SELECT evidence_item_id FROM claim_evidence WHERE claim_id=NEW.claim_id)) AND NOT EXISTS
          (SELECT 1 FROM conflict_resolution r WHERE r.conflict_id=c.conflict_id AND r.disposition='resolved')) OR
       EXISTS (SELECT 1 FROM evidence_restriction r WHERE r.claim_id=NEW.claim_id OR r.evidence_item_id IN
          (SELECT evidence_item_id FROM claim_evidence WHERE claim_id=NEW.claim_id)) THEN
      RAISE EXCEPTION 'Claim has conflicting or restricted support';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER role_weight_budget AFTER INSERT OR DELETE OR UPDATE ON public.role_component_assessment DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.ckd_role_weight_budget();

ALTER TABLE ONLY public.application_attachment
    ADD CONSTRAINT application_attachment_application_attempt_id_fkey FOREIGN KEY (application_attempt_id) REFERENCES public.application_attempt(application_attempt_id);

ALTER TABLE ONLY public.application_attempt
    ADD CONSTRAINT application_attempt_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES public.opportunity(opportunity_id);

ALTER TABLE ONLY public.application_attempt
    ADD CONSTRAINT application_attempt_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.application_event
    ADD CONSTRAINT application_event_application_attempt_id_fkey FOREIGN KEY (application_attempt_id) REFERENCES public.application_attempt(application_attempt_id);

ALTER TABLE ONLY public.approval_revocation
    ADD CONSTRAINT approval_revocation_approval_id_fkey FOREIGN KEY (approval_id) REFERENCES public.artifact_approval(approval_id);

ALTER TABLE ONLY public.artifact_approval
    ADD CONSTRAINT artifact_approval_validation_id_artifact_version_id_fkey FOREIGN KEY (validation_id, artifact_version_id) REFERENCES public.artifact_validation(validation_id, artifact_version_id);

ALTER TABLE ONLY public.artifact_claim
    ADD CONSTRAINT artifact_claim_artifact_version_id_fkey FOREIGN KEY (artifact_version_id) REFERENCES public.artifact_version(artifact_version_id);

ALTER TABLE ONLY public.artifact_claim
    ADD CONSTRAINT artifact_claim_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.artifact_use
    ADD CONSTRAINT artifact_use_authorization_id_fkey FOREIGN KEY (authorization_id) REFERENCES public.external_use_authorization(authorization_id);

ALTER TABLE ONLY public.artifact_validation
    ADD CONSTRAINT artifact_validation_artifact_version_id_content_sha256_evi_fkey FOREIGN KEY (artifact_version_id, content_sha256, evidence_snapshot_sha256, claim_manifest_sha256, policy_id, policy_version) REFERENCES public.artifact_version(artifact_version_id, content_sha256, evidence_snapshot_sha256, claim_manifest_sha256, policy_id, policy_version);

ALTER TABLE ONLY public.artifact_version
    ADD CONSTRAINT artifact_version_artifact_id_fkey FOREIGN KEY (artifact_id) REFERENCES public.career_artifact(artifact_id);

ALTER TABLE ONLY public.artifact_version
    ADD CONSTRAINT artifact_version_policy_id_policy_version_fkey FOREIGN KEY (policy_id, policy_version) REFERENCES public.governance_policy(policy_id, policy_version);

ALTER TABLE ONLY public.authorization_revocation
    ADD CONSTRAINT authorization_revocation_authorization_id_fkey FOREIGN KEY (authorization_id) REFERENCES public.external_use_authorization(authorization_id);

ALTER TABLE ONLY public.business_metric_observation
    ADD CONSTRAINT business_metric_observation_business_period_id_fkey FOREIGN KEY (business_period_id) REFERENCES public.business_period(business_period_id);

ALTER TABLE ONLY public.business_metric_observation
    ADD CONSTRAINT business_metric_observation_metric_id_definition_version_fkey FOREIGN KEY (metric_id, definition_version) REFERENCES public.business_metric_definition(metric_id, definition_version);

ALTER TABLE ONLY public.business_period
    ADD CONSTRAINT business_period_supersedes_period_id_fkey FOREIGN KEY (supersedes_period_id) REFERENCES public.business_period(business_period_id);

ALTER TABLE ONLY public.career_artifact
    ADD CONSTRAINT career_artifact_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES public.opportunity(opportunity_id);

ALTER TABLE ONLY public.ceo_audit_period
    ADD CONSTRAINT ceo_audit_period_audit_id_fkey FOREIGN KEY (audit_id) REFERENCES public.governance_audit(audit_id);

ALTER TABLE ONLY public.ceo_audit_period
    ADD CONSTRAINT ceo_audit_period_business_period_id_fkey FOREIGN KEY (business_period_id) REFERENCES public.business_period(business_period_id);

ALTER TABLE ONLY public.claim_evidence
    ADD CONSTRAINT claim_evidence_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.claim_evidence
    ADD CONSTRAINT claim_evidence_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.claim_review_profile
    ADD CONSTRAINT claim_review_profile_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.claim
    ADD CONSTRAINT claim_supersedes_id_fkey FOREIGN KEY (supersedes_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.conflict_resolution
    ADD CONSTRAINT conflict_resolution_conflict_id_fkey FOREIGN KEY (conflict_id) REFERENCES public.evidence_conflict(conflict_id);

ALTER TABLE ONLY public.evidence_conflict
    ADD CONSTRAINT evidence_conflict_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.evidence_conflict
    ADD CONSTRAINT evidence_conflict_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.evidence_conflict
    ADD CONSTRAINT evidence_conflict_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_gap_assessment_id_fkey FOREIGN KEY (gap_assessment_id) REFERENCES public.gap_assessment(gap_assessment_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_posting(job_posting_id);

ALTER TABLE ONLY public.evidence_debt_item
    ADD CONSTRAINT evidence_debt_item_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.posting_requirement(requirement_id);

ALTER TABLE ONLY public.evidence_item
    ADD CONSTRAINT evidence_item_experience_id_fkey FOREIGN KEY (experience_id) REFERENCES public.experience(experience_id);

ALTER TABLE ONLY public.evidence_item
    ADD CONSTRAINT evidence_item_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);

ALTER TABLE ONLY public.evidence_item
    ADD CONSTRAINT evidence_item_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.evidence_item
    ADD CONSTRAINT evidence_item_supersedes_id_fkey FOREIGN KEY (supersedes_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.evidence_restriction
    ADD CONSTRAINT evidence_restriction_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.evidence_restriction
    ADD CONSTRAINT evidence_restriction_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.experience
    ADD CONSTRAINT experience_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.experience
    ADD CONSTRAINT experience_supersedes_id_fkey FOREIGN KEY (supersedes_id) REFERENCES public.experience(experience_id);

ALTER TABLE ONLY public.external_use_authorization
    ADD CONSTRAINT external_use_authorization_approval_id_fkey FOREIGN KEY (approval_id) REFERENCES public.artifact_approval(approval_id);

ALTER TABLE ONLY public.finding_resolution
    ADD CONSTRAINT finding_resolution_finding_id_fkey FOREIGN KEY (finding_id) REFERENCES public.governance_finding(finding_id);

ALTER TABLE ONLY public.gap_assessment
    ADD CONSTRAINT gap_assessment_gap_type_code_fkey FOREIGN KEY (gap_type_code) REFERENCES public.gap_type(gap_type_code);

ALTER TABLE ONLY public.gap_assessment
    ADD CONSTRAINT gap_assessment_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.posting_requirement(requirement_id);

ALTER TABLE ONLY public.gap_assessment
    ADD CONSTRAINT gap_assessment_taxonomy_version_id_fkey FOREIGN KEY (taxonomy_version_id) REFERENCES public.taxonomy_version(taxonomy_version_id);

ALTER TABLE ONLY public.governance_audit
    ADD CONSTRAINT governance_audit_baseline_id_fkey FOREIGN KEY (baseline_id) REFERENCES public.governance_baseline(baseline_id);

ALTER TABLE ONLY public.governance_audit
    ADD CONSTRAINT governance_audit_supersedes_audit_id_fkey FOREIGN KEY (supersedes_audit_id) REFERENCES public.governance_audit(audit_id);

ALTER TABLE ONLY public.governance_control
    ADD CONSTRAINT governance_control_baseline_id_fkey FOREIGN KEY (baseline_id) REFERENCES public.governance_baseline(baseline_id);

ALTER TABLE ONLY public.governance_document
    ADD CONSTRAINT governance_document_baseline_id_fkey FOREIGN KEY (baseline_id) REFERENCES public.governance_baseline(baseline_id);

ALTER TABLE ONLY public.governance_finding
    ADD CONSTRAINT governance_finding_audit_id_fkey FOREIGN KEY (audit_id) REFERENCES public.governance_audit(audit_id);

ALTER TABLE ONLY public.governance_finding
    ADD CONSTRAINT governance_finding_control_id_control_version_fkey FOREIGN KEY (control_id, control_version) REFERENCES public.governance_control(control_id, control_version) MATCH FULL;

ALTER TABLE ONLY public.governance_policy
    ADD CONSTRAINT governance_policy_document_id_document_version_content_sha_fkey FOREIGN KEY (document_id, document_version, content_sha256) REFERENCES public.governance_document(document_id, document_version, content_sha256);

ALTER TABLE ONLY public.job_posting
    ADD CONSTRAINT job_posting_role_boundary_code_fkey FOREIGN KEY (role_boundary_code) REFERENCES public.role_boundary_type(role_boundary_code);

ALTER TABLE ONLY public.job_posting
    ADD CONSTRAINT job_posting_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.occupation_external_code
    ADD CONSTRAINT occupation_external_code_occupation_concept_id_fkey FOREIGN KEY (occupation_concept_id) REFERENCES public.occupation_concept(occupation_concept_id);

ALTER TABLE ONLY public.occupation_external_code
    ADD CONSTRAINT occupation_external_code_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.occupation_external_code
    ADD CONSTRAINT occupation_external_code_taxonomy_version_id_fkey FOREIGN KEY (taxonomy_version_id) REFERENCES public.taxonomy_version(taxonomy_version_id);

ALTER TABLE ONLY public.opportunity
    ADD CONSTRAINT opportunity_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_posting(job_posting_id);

ALTER TABLE ONLY public.posting_requirement
    ADD CONSTRAINT posting_requirement_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_posting(job_posting_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_experience_id_fkey FOREIGN KEY (experience_id) REFERENCES public.experience(experience_id);

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_supersedes_id_fkey FOREIGN KEY (supersedes_id) REFERENCES public.project(project_id);

ALTER TABLE ONLY public.requirement_evidence_match
    ADD CONSTRAINT requirement_evidence_match_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.requirement_evidence_match
    ADD CONSTRAINT requirement_evidence_match_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.requirement_evidence_match
    ADD CONSTRAINT requirement_evidence_match_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.posting_requirement(requirement_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_claim_id_fkey FOREIGN KEY (claim_id) REFERENCES public.claim(claim_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_evidence_debt_item_id_fkey FOREIGN KEY (evidence_debt_item_id) REFERENCES public.evidence_debt_item(evidence_debt_item_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_evidence_item_id_fkey FOREIGN KEY (evidence_item_id) REFERENCES public.evidence_item(evidence_item_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_experience_id_fkey FOREIGN KEY (experience_id) REFERENCES public.experience(experience_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_gap_assessment_id_fkey FOREIGN KEY (gap_assessment_id) REFERENCES public.gap_assessment(gap_assessment_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.project(project_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.posting_requirement(requirement_id);

ALTER TABLE ONLY public.review_decision
    ADD CONSTRAINT review_decision_role_component_assessment_id_fkey FOREIGN KEY (role_component_assessment_id) REFERENCES public.role_component_assessment(role_component_assessment_id);

ALTER TABLE ONLY public.role_component_assessment
    ADD CONSTRAINT role_component_assessment_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_posting(job_posting_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.role_component_assessment
    ADD CONSTRAINT role_component_assessment_occupation_concept_id_fkey FOREIGN KEY (occupation_concept_id) REFERENCES public.occupation_concept(occupation_concept_id);

ALTER TABLE ONLY public.role_component_assessment
    ADD CONSTRAINT role_component_assessment_taxonomy_version_id_fkey FOREIGN KEY (taxonomy_version_id) REFERENCES public.taxonomy_version(taxonomy_version_id);

ALTER TABLE ONLY public.role_component_requirement
    ADD CONSTRAINT role_component_requirement_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.posting_requirement(requirement_id);

ALTER TABLE ONLY public.role_component_requirement
    ADD CONSTRAINT role_component_requirement_role_component_assessment_id_fkey FOREIGN KEY (role_component_assessment_id) REFERENCES public.role_component_assessment(role_component_assessment_id);

ALTER TABLE ONLY public.taxonomy
    ADD CONSTRAINT taxonomy_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.taxonomy_version
    ADD CONSTRAINT taxonomy_version_source_record_id_fkey FOREIGN KEY (source_record_id) REFERENCES public.source_record(source_record_id);

ALTER TABLE ONLY public.taxonomy_version
    ADD CONSTRAINT taxonomy_version_taxonomy_id_fkey FOREIGN KEY (taxonomy_id) REFERENCES public.taxonomy(taxonomy_id);
