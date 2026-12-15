-- 0004: Audit & preserve_history Triggers

CREATE TRIGGER ceo_period_scope BEFORE INSERT ON public.ceo_audit_period FOR EACH ROW EXECUTE FUNCTION public.ckd_ceo_period_scope();

CREATE TRIGGER check_approval BEFORE INSERT ON public.artifact_approval FOR EACH ROW EXECUTE FUNCTION public.ckd_check_artifact_approval();

CREATE TRIGGER check_revision BEFORE INSERT OR UPDATE ON public.business_period FOR EACH ROW EXECUTE FUNCTION public.ckd_check_financial_revision();

CREATE TRIGGER check_use BEFORE INSERT ON public.artifact_use FOR EACH ROW EXECUTE FUNCTION public.ckd_check_external_use();

CREATE TRIGGER ct_attempt_interview_notify AFTER INSERT OR UPDATE OF employer_stage ON public.application_attempt FOR EACH ROW EXECUTE FUNCTION public.ct_notify_attempt_interview();

CREATE TRIGGER enforce_role_scope BEFORE INSERT OR UPDATE ON public.role_component_requirement FOR EACH ROW EXECUTE FUNCTION public.ckd_role_requirement_scope();

CREATE TRIGGER guard_artifact BEFORE INSERT OR DELETE OR UPDATE ON public.artifact_version FOR EACH ROW EXECUTE FUNCTION public.ckd_guard_artifact_state();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.application_attachment FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.application_event FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.approval_revocation FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.artifact_approval FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.artifact_use FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.artifact_validation FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.authorization_revocation FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.business_metric_definition FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.business_metric_observation FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.career_artifact FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.ceo_audit_period FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.conflict_resolution FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.evidence_conflict FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.evidence_restriction FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.external_use_authorization FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.finding_resolution FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_audit FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_baseline FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_control FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_document FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_finding FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.governance_policy FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.review_decision FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER preserve_history BEFORE DELETE OR UPDATE ON public.source_record FOR EACH ROW EXECUTE FUNCTION public.ckd_reject_history_change();

CREATE TRIGGER protect_approved BEFORE DELETE OR UPDATE ON public.claim FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_approved();

CREATE TRIGGER protect_approved BEFORE DELETE OR UPDATE ON public.evidence_item FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_approved();

CREATE TRIGGER protect_approved BEFORE DELETE OR UPDATE ON public.experience FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_approved();

CREATE TRIGGER protect_approved BEFORE DELETE OR UPDATE ON public.project FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_approved();

CREATE TRIGGER protect_artifact_claims BEFORE INSERT OR DELETE OR UPDATE ON public.artifact_claim FOR EACH ROW EXECUTE FUNCTION public.ckd_guard_artifact_links();

CREATE TRIGGER protect_close BEFORE DELETE OR UPDATE ON public.business_period FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_business_close();

CREATE TRIGGER protect_links BEFORE INSERT OR DELETE OR UPDATE ON public.claim_evidence FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_claim_links();

CREATE TRIGGER protect_profile BEFORE INSERT OR DELETE OR UPDATE ON public.claim_review_profile FOR EACH ROW EXECUTE FUNCTION public.ckd_protect_claim_links();

CREATE TRIGGER record_used AFTER INSERT ON public.artifact_use FOR EACH ROW EXECUTE FUNCTION public.ckd_record_used_state();

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.claim FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.evidence_item FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.experience FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.project FOR EACH ROW EXECUTE FUNCTION public.ckd_touch_updated_at();

CREATE TRIGGER validate_claim BEFORE INSERT OR UPDATE ON public.claim FOR EACH ROW EXECUTE FUNCTION public.ckd_validate_claim_approval();
