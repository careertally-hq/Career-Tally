-- 0001: Extensions & Table-Independent Trigger Helper Functions (Sanitized Schema-Only)

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

CREATE FUNCTION public.ckd_protect_business_close() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.review_status='APPROVED' THEN RAISE EXCEPTION 'Approved business period is immutable; append a reconciled revision'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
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

CREATE FUNCTION public.ckd_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END;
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
