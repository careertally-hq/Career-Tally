SET check_function_bodies = false;

-- 0001: Extensions, Types & Trigger Functions (Sanitized Schema-Only)

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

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

CREATE FUNCTION public.ckd_protect_business_close() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.review_status='APPROVED' THEN RAISE EXCEPTION 'Approved business period is immutable; append a reconciled revision'; END IF;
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

CREATE FUNCTION public.ckd_reject_history_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'CKD history is append-only; use a reviewed successor or governed privacy maintenance';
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

CREATE FUNCTION public.ckd_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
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

CREATE FUNCTION public.ct_notify_attempt_interview() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (NEW.employer_stage = 'INTERVIEW' AND (TG_OP = 'INSERT' OR OLD.employer_stage IS DISTINCT FROM 'INTERVIEW')) THEN
    PERFORM pg_notify('career_tally_interview', json_build_object('entity_type','attempt','entity_id',NEW.application_attempt_id)::text);
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.ct_notify_queue_interview() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (NEW.queue_state = 'interview' AND (TG_OP = 'INSERT' OR OLD.queue_state IS DISTINCT FROM 'interview')) THEN
    PERFORM pg_notify('career_tally_interview', json_build_object('entity_type','queue','entity_id',NEW.queue_id)::text);
  END IF;
  RETURN NEW;
END;
$$;

SET check_function_bodies = true;
