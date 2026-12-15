-- 0002: Core Career Knowledge Database Tables (Sanitized Schema-Only)

CREATE TABLE public.application_attachment (
    application_attachment_id uuid DEFAULT gen_random_uuid() NOT NULL,
    application_attempt_id uuid NOT NULL,
    attachment_kind text NOT NULL,
    provenance_state text NOT NULL,
    object_locator text,
    content_sha256 text,
    source_locator text NOT NULL,
    verified_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT application_attachment_attachment_kind_check CHECK ((attachment_kind = ANY (ARRAY['RESUME'::text, 'LETTER'::text, 'ANSWERS'::text, 'POSTING'::text, 'RECEIPT'::text, 'OTHER'::text]))),
    CONSTRAINT application_attachment_check CHECK ((((provenance_state = ANY (ARRAY['ORIGINAL_AVAILABLE'::text, 'RECONSTRUCTED'::text])) AND (object_locator IS NOT NULL) AND (btrim(object_locator) <> ''::text) AND (content_sha256 IS NOT NULL)) OR ((provenance_state = ANY (ARRAY['MISSING'::text, 'NOT_APPLICABLE'::text])) AND (object_locator IS NULL) AND (content_sha256 IS NULL)))),
    CONSTRAINT application_attachment_content_sha256_check CHECK ((content_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT application_attachment_provenance_state_check CHECK ((provenance_state = ANY (ARRAY['ORIGINAL_AVAILABLE'::text, 'RECONSTRUCTED'::text, 'MISSING'::text, 'NOT_APPLICABLE'::text]))),
    CONSTRAINT application_attachment_source_locator_check CHECK ((btrim(source_locator) <> ''::text))
);

CREATE TABLE public.application_attempt (
    application_attempt_id uuid DEFAULT gen_random_uuid() NOT NULL,
    opportunity_id uuid NOT NULL,
    source_record_id uuid,
    submission_status text DEFAULT 'NOT_SUBMITTED'::text NOT NULL,
    source_reported_date text,
    date_precision text DEFAULT 'UNKNOWN'::text NOT NULL,
    confirmation_locator text,
    employer_stage text DEFAULT 'UNKNOWN'::text NOT NULL,
    disposition text DEFAULT 'ACTIVE'::text NOT NULL,
    import_identity text,
    recorded_by text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT application_attempt_check CHECK (((submission_status <> ALL (ARRAY['USER_CONFIRMED'::text, 'SYSTEM_VERIFIED'::text])) OR ((confirmation_locator IS NOT NULL) AND (btrim(confirmation_locator) <> ''::text)))),
    CONSTRAINT application_attempt_check1 CHECK (((date_precision = 'UNKNOWN'::text) OR ((source_reported_date IS NOT NULL) AND (btrim(source_reported_date) <> ''::text)))),
    CONSTRAINT application_attempt_date_precision_check CHECK ((date_precision = ANY (ARRAY['EXACT'::text, 'DAY'::text, 'MONTH'::text, 'YEAR'::text, 'UNKNOWN'::text]))),
    CONSTRAINT application_attempt_disposition_check CHECK ((disposition = ANY (ARRAY['ACTIVE'::text, 'WITHDRAWN'::text, 'CLOSED'::text]))),
    CONSTRAINT application_attempt_employer_stage_check CHECK ((employer_stage = ANY (ARRAY['UNKNOWN'::text, 'APPLIED'::text, 'SCREENING'::text, 'INTERVIEW'::text, 'OFFER'::text, 'REJECTED'::text]))),
    CONSTRAINT application_attempt_submission_status_check CHECK ((submission_status = ANY (ARRAY['NOT_SUBMITTED'::text, 'USER_CONFIRMED'::text, 'SYSTEM_VERIFIED'::text, 'UNCERTAIN'::text])))
);

CREATE TABLE public.application_event (
    application_event_id uuid DEFAULT gen_random_uuid() NOT NULL,
    application_attempt_id uuid NOT NULL,
    event_type text NOT NULL,
    source_locator text NOT NULL,
    event_at timestamp with time zone,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE public.approval_revocation (
    revocation_id uuid DEFAULT gen_random_uuid() NOT NULL,
    approval_id uuid NOT NULL,
    actor text NOT NULL,
    reason text NOT NULL,
    revoked_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.artifact_approval (
    approval_id uuid DEFAULT gen_random_uuid() NOT NULL,
    artifact_version_id uuid NOT NULL,
    validation_id uuid NOT NULL,
    approved_by text NOT NULL,
    intended_use text NOT NULL,
    approved_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    CONSTRAINT artifact_approval_approved_by_check CHECK ((btrim(approved_by) <> ''::text)),
    CONSTRAINT artifact_approval_check CHECK (((expires_at IS NULL) OR (expires_at > approved_at))),
    CONSTRAINT artifact_approval_intended_use_check CHECK ((btrim(intended_use) <> ''::text))
);

CREATE TABLE public.artifact_claim (
    artifact_version_id uuid NOT NULL,
    claim_id uuid NOT NULL,
    rendered_location text NOT NULL,
    rendered_text text NOT NULL
);

CREATE TABLE public.artifact_use (
    use_id uuid DEFAULT gen_random_uuid() NOT NULL,
    authorization_id uuid NOT NULL,
    confirmation_type text NOT NULL,
    confirmation_locator text NOT NULL,
    used_at timestamp with time zone NOT NULL,
    recorded_by text NOT NULL,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT artifact_use_confirmation_locator_check CHECK ((btrim(confirmation_locator) <> ''::text)),
    CONSTRAINT artifact_use_confirmation_type_check CHECK ((confirmation_type = ANY (ARRAY['USER_CONFIRMED'::text, 'SYSTEM_VERIFIED'::text]))),
    CONSTRAINT artifact_use_recorded_by_check CHECK ((btrim(recorded_by) <> ''::text))
);

CREATE TABLE public.artifact_validation (
    validation_id uuid DEFAULT gen_random_uuid() NOT NULL,
    artifact_version_id uuid NOT NULL,
    content_sha256 text NOT NULL,
    evidence_snapshot_sha256 text NOT NULL,
    claim_manifest_sha256 text NOT NULL,
    policy_id text NOT NULL,
    policy_version text NOT NULL,
    result text NOT NULL,
    final_bytes_checked boolean NOT NULL,
    all_material_claims_checked boolean NOT NULL,
    validator_identity text NOT NULL,
    validator_version text NOT NULL,
    report_locator text NOT NULL,
    validated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT artifact_validation_check CHECK (((result <> 'PASS'::text) OR (final_bytes_checked AND all_material_claims_checked))),
    CONSTRAINT artifact_validation_report_locator_check CHECK ((btrim(report_locator) <> ''::text)),
    CONSTRAINT artifact_validation_result_check CHECK ((result = ANY (ARRAY['PASS'::text, 'FAIL'::text, 'UNKNOWN'::text]))),
    CONSTRAINT artifact_validation_validator_identity_check CHECK ((btrim(validator_identity) <> ''::text))
);

CREATE TABLE public.artifact_version (
    artifact_version_id uuid DEFAULT gen_random_uuid() NOT NULL,
    artifact_id uuid NOT NULL,
    version integer NOT NULL,
    lifecycle text DEFAULT 'DRAFT'::text NOT NULL,
    filename text NOT NULL,
    title text NOT NULL,
    author_label text NOT NULL,
    subject text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    position_work_type text,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    object_locator text NOT NULL,
    content_sha256 text NOT NULL,
    evidence_snapshot_sha256 text NOT NULL,
    claim_manifest_sha256 text NOT NULL,
    policy_id text NOT NULL,
    policy_version text NOT NULL,
    renderer_version text NOT NULL,
    template_version text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT artifact_version_claim_manifest_sha256_check CHECK ((claim_manifest_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT artifact_version_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT artifact_version_content_sha256_check CHECK ((content_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT artifact_version_evidence_snapshot_sha256_check CHECK ((evidence_snapshot_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT artifact_version_filename_check CHECK ((btrim(filename) <> ''::text)),
    CONSTRAINT artifact_version_lifecycle_check CHECK ((lifecycle = ANY (ARRAY['DRAFT'::text, 'CKD_VALIDATED'::text, 'USER_APPROVED'::text, 'USED'::text, 'SUPERSEDED'::text]))),
    CONSTRAINT artifact_version_object_locator_check CHECK ((btrim(object_locator) <> ''::text)),
    CONSTRAINT artifact_version_version_check CHECK ((version > 0))
);

CREATE TABLE public.authorization_revocation (
    authorization_id uuid NOT NULL,
    actor text NOT NULL,
    reason text NOT NULL,
    revoked_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.business_metric_definition (
    metric_id text NOT NULL,
    definition_version text NOT NULL,
    name text NOT NULL,
    formula text NOT NULL,
    grain text NOT NULL,
    source_requirement text NOT NULL,
    owner_role text NOT NULL,
    cadence text NOT NULL,
    caveats text NOT NULL
);

CREATE TABLE public.business_metric_observation (
    observation_id uuid DEFAULT gen_random_uuid() NOT NULL,
    business_period_id uuid NOT NULL,
    metric_id text NOT NULL,
    definition_version text NOT NULL,
    value_numeric numeric(24,8),
    unit text NOT NULL,
    evidence_locator text NOT NULL,
    measured_at timestamp with time zone NOT NULL,
    measurement_status text NOT NULL,
    missing_reason text,
    CONSTRAINT business_metric_observation_check CHECK ((((measurement_status = 'MISSING'::text) AND (value_numeric IS NULL) AND (missing_reason IS NOT NULL) AND (btrim(missing_reason) <> ''::text)) OR ((measurement_status <> 'MISSING'::text) AND (value_numeric IS NOT NULL)))),
    CONSTRAINT business_metric_observation_measurement_status_check CHECK ((measurement_status = ANY (ARRAY['MEASURED'::text, 'ESTIMATED'::text, 'MISSING'::text]))),
    CONSTRAINT business_metric_observation_value_numeric_check CHECK (((value_numeric IS NULL) OR (value_numeric <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric]))))
);

CREATE TABLE public.business_period (
    business_period_id uuid DEFAULT gen_random_uuid() NOT NULL,
    operating_entity text NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL,
    currency text NOT NULL,
    basis text NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    net_revenue numeric(20,6),
    direct_delivery_cost numeric(20,6),
    fixed_operating_cost numeric(20,6),
    completed_journeys bigint,
    unrestricted_operating_cash numeric(20,6),
    forecast_monthly_net_burn numeric(20,6),
    cash_as_of date,
    forecast_locator text,
    source_locator text NOT NULL,
    allocation_method text NOT NULL,
    method_version text NOT NULL,
    completeness text DEFAULT 'INCOMPLETE'::text NOT NULL,
    review_status text DEFAULT 'PROPOSED'::text NOT NULL,
    reviewer text,
    reviewed_at timestamp with time zone,
    supersedes_period_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT business_period_allocation_method_check CHECK ((btrim(allocation_method) <> ''::text)),
    CONSTRAINT business_period_basis_check CHECK ((basis = ANY (ARRAY['ACTUAL'::text, 'SCENARIO'::text]))),
    CONSTRAINT business_period_check CHECK ((period_end > period_start)),
    CONSTRAINT business_period_check1 CHECK (((completeness <> 'COMPLETE'::text) OR ((net_revenue IS NOT NULL) AND (direct_delivery_cost IS NOT NULL) AND (fixed_operating_cost IS NOT NULL) AND (completed_journeys IS NOT NULL)))),
    CONSTRAINT business_period_check2 CHECK (((review_status <> 'APPROVED'::text) OR ((completeness = 'COMPLETE'::text) AND (reviewer IS NOT NULL) AND (btrim(reviewer) <> ''::text) AND (reviewed_at IS NOT NULL)))),
    CONSTRAINT business_period_check3 CHECK (((unrestricted_operating_cash IS NULL) OR (cash_as_of IS NOT NULL))),
    CONSTRAINT business_period_check4 CHECK (((forecast_monthly_net_burn IS NULL) OR ((forecast_locator IS NOT NULL) AND (btrim(forecast_locator) <> ''::text)))),
    CONSTRAINT business_period_completed_journeys_check CHECK ((completed_journeys >= 0)),
    CONSTRAINT business_period_completeness_check CHECK ((completeness = ANY (ARRAY['INCOMPLETE'::text, 'COMPLETE'::text]))),
    CONSTRAINT business_period_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT business_period_direct_delivery_cost_check CHECK (((direct_delivery_cost IS NULL) OR ((direct_delivery_cost >= (0)::numeric) AND (direct_delivery_cost < 'Infinity'::numeric)))),
    CONSTRAINT business_period_fixed_operating_cost_check CHECK (((fixed_operating_cost IS NULL) OR ((fixed_operating_cost >= (0)::numeric) AND (fixed_operating_cost < 'Infinity'::numeric)))),
    CONSTRAINT business_period_forecast_monthly_net_burn_check CHECK (((forecast_monthly_net_burn IS NULL) OR (forecast_monthly_net_burn <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric])))),
    CONSTRAINT business_period_net_revenue_check CHECK (((net_revenue IS NULL) OR (net_revenue <> ALL (ARRAY['NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric])))),
    CONSTRAINT business_period_operating_entity_check CHECK ((btrim(operating_entity) <> ''::text)),
    CONSTRAINT business_period_review_status_check CHECK ((review_status = ANY (ARRAY['PROPOSED'::text, 'APPROVED'::text, 'REJECTED'::text]))),
    CONSTRAINT business_period_revision_check CHECK ((revision > 0)),
    CONSTRAINT business_period_source_locator_check CHECK ((btrim(source_locator) <> ''::text)),
    CONSTRAINT business_period_unrestricted_operating_cash_check CHECK (((unrestricted_operating_cash IS NULL) OR ((unrestricted_operating_cash >= (0)::numeric) AND (unrestricted_operating_cash < 'Infinity'::numeric))))
);

CREATE TABLE public.career_artifact (
    artifact_id uuid DEFAULT gen_random_uuid() NOT NULL,
    opportunity_id uuid,
    generic_purpose text,
    artifact_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT career_artifact_artifact_type_check CHECK ((artifact_type = ANY (ARRAY['RESUME'::text, 'CV'::text, 'COVER_LETTER'::text, 'AUDIT'::text, 'APPLICATION_ANSWERS'::text, 'INTERVIEW'::text, 'STAR'::text, 'PROFILE'::text, 'OTHER'::text]))),
    CONSTRAINT career_artifact_check CHECK ((((opportunity_id IS NOT NULL) AND (generic_purpose IS NULL)) OR ((opportunity_id IS NULL) AND (generic_purpose IS NOT NULL) AND (btrim(generic_purpose) <> ''::text))))
);

CREATE TABLE public.career_tally_followup_nudge (
    nudge_id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    milestone_days integer NOT NULL,
    draft_path text NOT NULL,
    audit_note text DEFAULT ''::text NOT NULL,
    is_synthetic boolean DEFAULT false NOT NULL,
    notified_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT career_tally_followup_nudge_entity_type_check CHECK ((entity_type = ANY (ARRAY['queue'::text, 'attempt'::text]))),
    CONSTRAINT career_tally_followup_nudge_milestone_days_check CHECK ((milestone_days = ANY (ARRAY[7, 14, 21])))
);

CREATE TABLE public.career_tally_interview_dossier (
    dossier_id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    company_name text NOT NULL,
    role_title text NOT NULL,
    dossier_path text NOT NULL,
    searxng_sources integer DEFAULT 0 NOT NULL,
    model_used text NOT NULL,
    is_synthetic boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT career_tally_interview_dossier_entity_type_check CHECK ((entity_type = ANY (ARRAY['queue'::text, 'attempt'::text])))
);

CREATE TABLE public.ceo_audit_period (
    audit_id uuid NOT NULL,
    business_period_id uuid NOT NULL
);

CREATE TABLE public.claim (
    claim_id uuid DEFAULT gen_random_uuid() NOT NULL,
    approved_wording text,
    proposed_wording text NOT NULL,
    prohibited_wording text,
    ownership_level text NOT NULL,
    maximum_claim_strength text NOT NULL,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    confidence numeric(4,3) NOT NULL,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    supersedes_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT claim_approval_metadata CHECK (((review_status <> 'approved'::text) OR ((approved_wording IS NOT NULL) AND (btrim(approved_wording) <> ''::text) AND (reviewed_by IS NOT NULL) AND (btrim(reviewed_by) <> ''::text) AND (reviewed_at IS NOT NULL)))),
    CONSTRAINT claim_confidence_check CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT claim_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT claim_ownership_level_check CHECK ((ownership_level = ANY (ARRAY['owned'::text, 'led'::text, 'managed'::text, 'designed'::text, 'coordinated'::text, 'executed'::text, 'supported'::text, 'collaborated'::text, 'observed'::text]))),
    CONSTRAINT claim_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.claim_evidence (
    claim_id uuid NOT NULL,
    evidence_item_id uuid NOT NULL,
    support_type text DEFAULT 'supports'::text NOT NULL,
    CONSTRAINT claim_evidence_support_type_check CHECK ((support_type = ANY (ARRAY['supports'::text, 'partially_supports'::text, 'contradicts'::text, 'context_only'::text])))
);

CREATE TABLE public.claim_review_profile (
    claim_id uuid NOT NULL,
    review_stage text DEFAULT 'CANDIDATE'::text NOT NULL,
    evidence_status text DEFAULT 'UNVERIFIED'::text NOT NULL,
    owner_decision text DEFAULT 'PENDING'::text NOT NULL,
    record_status text DEFAULT 'PROPOSED'::text NOT NULL,
    policy_version text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    rationale text NOT NULL,
    CONSTRAINT claim_review_profile_check CHECK (((owner_decision <> 'APPROVED'::text) OR ((review_stage = 'DECIDED'::text) AND (record_status = 'CANONICAL'::text) AND (reviewed_by IS NOT NULL) AND (btrim(reviewed_by) <> ''::text) AND (reviewed_at IS NOT NULL)))),
    CONSTRAINT claim_review_profile_evidence_status_check CHECK ((evidence_status = ANY (ARRAY['VERIFIED'::text, 'SUPPORTED'::text, 'PARTIALLY_SUPPORTED'::text, 'UNVERIFIED'::text, 'CONFLICTED'::text, 'PROHIBITED'::text, 'NEEDS_REVIEW'::text, 'SUPERSEDED'::text]))),
    CONSTRAINT claim_review_profile_owner_decision_check CHECK ((owner_decision = ANY (ARRAY['PENDING'::text, 'APPROVED'::text, 'REJECTED'::text, 'REVOKED'::text]))),
    CONSTRAINT claim_review_profile_policy_version_check CHECK ((btrim(policy_version) <> ''::text)),
    CONSTRAINT claim_review_profile_rationale_check CHECK ((btrim(rationale) <> ''::text)),
    CONSTRAINT claim_review_profile_record_status_check CHECK ((record_status = ANY (ARRAY['PROPOSED'::text, 'CANONICAL'::text, 'SUPERSEDED'::text, 'DELETION_PENDING'::text, 'DELETED'::text]))),
    CONSTRAINT claim_review_profile_review_stage_check CHECK ((review_stage = ANY (ARRAY['DISCOVERED'::text, 'CANDIDATE'::text, 'NEEDS_EVIDENCE'::text, 'UNDER_REVIEW'::text, 'DECIDED'::text])))
);

CREATE TABLE public.conflict_resolution (
    conflict_id uuid NOT NULL,
    disposition text NOT NULL,
    reviewer text NOT NULL,
    rationale text NOT NULL,
    decided_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT conflict_resolution_disposition_check CHECK ((disposition = ANY (ARRAY['resolved'::text, 'accepted_uncertainty'::text, 'rejected_claim'::text]))),
    CONSTRAINT conflict_resolution_rationale_check CHECK ((btrim(rationale) <> ''::text)),
    CONSTRAINT conflict_resolution_reviewer_check CHECK ((btrim(reviewer) <> ''::text))
);

CREATE TABLE public.evidence_conflict (
    conflict_id uuid DEFAULT gen_random_uuid() NOT NULL,
    claim_id uuid,
    evidence_item_id uuid,
    description text NOT NULL,
    source_record_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_conflict_check CHECK (((claim_id IS NOT NULL) OR (evidence_item_id IS NOT NULL))),
    CONSTRAINT evidence_conflict_description_check CHECK ((btrim(description) <> ''::text))
);

CREATE TABLE public.evidence_debt_item (
    evidence_debt_item_id uuid DEFAULT gen_random_uuid() NOT NULL,
    evidence_item_id uuid,
    claim_id uuid,
    debt_type text NOT NULL,
    description text NOT NULL,
    evidence_needed text NOT NULL,
    resolution_path text,
    priority text NOT NULL,
    confidence numeric(4,3) NOT NULL,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    requirement_id uuid,
    gap_assessment_id uuid,
    job_posting_id uuid,
    CONSTRAINT evidence_debt_has_subject CHECK ((num_nonnulls(evidence_item_id, claim_id, requirement_id, gap_assessment_id, job_posting_id) >= 1)),
    CONSTRAINT evidence_debt_item_confidence_check CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT evidence_debt_item_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT evidence_debt_item_priority_check CHECK ((priority = ANY (ARRAY['critical'::text, 'high'::text, 'medium'::text, 'low'::text]))),
    CONSTRAINT evidence_debt_item_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'resolved'::text, 'wont_resolve'::text])))
);

CREATE TABLE public.evidence_item (
    evidence_item_id uuid DEFAULT gen_random_uuid() NOT NULL,
    experience_id uuid,
    project_id uuid,
    evidence_type text NOT NULL,
    description text NOT NULL,
    ownership_level text NOT NULL,
    confidence numeric(4,3) NOT NULL,
    confidence_method text NOT NULL,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    source_record_id uuid,
    artifact_available boolean DEFAULT false NOT NULL,
    corroboration_status text,
    evidence_date date,
    frequency_estimate text,
    scope_level text,
    scale_value numeric,
    scale_unit text,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_to timestamp with time zone,
    supersedes_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT approved_evidence_provenance CHECK (((review_status <> 'approved'::text) OR (source_record_id IS NOT NULL))),
    CONSTRAINT evidence_item_check CHECK (((experience_id IS NOT NULL) OR (project_id IS NOT NULL))),
    CONSTRAINT evidence_item_confidence_check CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT evidence_item_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT evidence_item_ownership_level_check CHECK ((ownership_level = ANY (ARRAY['owned'::text, 'led'::text, 'managed'::text, 'designed'::text, 'coordinated'::text, 'executed'::text, 'supported'::text, 'collaborated'::text, 'observed'::text]))),
    CONSTRAINT evidence_item_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.evidence_restriction (
    restriction_id uuid DEFAULT gen_random_uuid() NOT NULL,
    claim_id uuid,
    evidence_item_id uuid,
    reason text NOT NULL,
    actor text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT evidence_restriction_actor_check CHECK ((btrim(actor) <> ''::text)),
    CONSTRAINT evidence_restriction_check CHECK ((num_nonnulls(claim_id, evidence_item_id) = 1)),
    CONSTRAINT evidence_restriction_reason_check CHECK ((btrim(reason) <> ''::text))
);

CREATE TABLE public.experience (
    experience_id uuid DEFAULT gen_random_uuid() NOT NULL,
    employer_name text NOT NULL,
    official_title text NOT NULL,
    normalized_title text,
    start_date date,
    end_date date,
    employment_type text,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_to timestamp with time zone,
    supersedes_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source_record_id uuid,
    CONSTRAINT approved_experience_provenance CHECK (((review_status <> 'approved'::text) OR (source_record_id IS NOT NULL))),
    CONSTRAINT experience_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT experience_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.external_use_authorization (
    authorization_id uuid DEFAULT gen_random_uuid() NOT NULL,
    approval_id uuid NOT NULL,
    authorized_by text NOT NULL,
    action text NOT NULL,
    destination text NOT NULL,
    disclosure_scope text NOT NULL,
    idempotency_key text NOT NULL,
    authorized_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT external_use_authorization_action_check CHECK ((action = ANY (ARRAY['SUBMIT'::text, 'SEND'::text, 'PUBLISH'::text, 'RECORD_MANUAL_USE'::text]))),
    CONSTRAINT external_use_authorization_authorized_by_check CHECK ((btrim(authorized_by) <> ''::text)),
    CONSTRAINT external_use_authorization_check CHECK ((expires_at > authorized_at)),
    CONSTRAINT external_use_authorization_destination_check CHECK ((btrim(destination) <> ''::text)),
    CONSTRAINT external_use_authorization_disclosure_scope_check CHECK ((btrim(disclosure_scope) <> ''::text))
);

CREATE TABLE public.finding_resolution (
    finding_resolution_id uuid DEFAULT gen_random_uuid() NOT NULL,
    finding_id uuid NOT NULL,
    disposition text NOT NULL,
    evidence_locator text NOT NULL,
    reviewer text NOT NULL,
    rationale text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT finding_resolution_disposition_check CHECK ((disposition = ANY (ARRAY['OPEN'::text, 'REMEDIATED'::text, 'ACCEPTED_WITHIN_AUTHORITY'::text, 'REOPENED'::text])))
);

CREATE TABLE public.gap_assessment (
    gap_assessment_id uuid DEFAULT gen_random_uuid() NOT NULL,
    requirement_id uuid NOT NULL,
    gap_type_code text NOT NULL,
    criticality smallint NOT NULL,
    distance smallint NOT NULL,
    hard_barrier boolean DEFAULT false NOT NULL,
    evidence_recoverability numeric(4,3),
    confidence numeric(4,3) NOT NULL,
    rationale text NOT NULL,
    taxonomy_version_id uuid,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT gap_assessment_confidence_check CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT gap_assessment_criticality_check CHECK (((criticality >= 0) AND (criticality <= 5))),
    CONSTRAINT gap_assessment_distance_check CHECK (((distance >= 0) AND (distance <= 5))),
    CONSTRAINT gap_assessment_evidence_recoverability_check CHECK (((evidence_recoverability >= (0)::numeric) AND (evidence_recoverability <= (1)::numeric))),
    CONSTRAINT gap_assessment_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.gap_type (
    gap_type_code text NOT NULL,
    label text NOT NULL,
    definition text NOT NULL,
    can_be_hard_barrier boolean NOT NULL,
    evidence_resolvable boolean NOT NULL,
    normally_trainable boolean NOT NULL
);

CREATE TABLE public.governance_audit (
    audit_id uuid DEFAULT gen_random_uuid() NOT NULL,
    baseline_id text NOT NULL,
    audit_type text NOT NULL,
    subject_sha256 text NOT NULL,
    scope text NOT NULL,
    reviewer text NOT NULL,
    reviewer_kind text NOT NULL,
    disposition text NOT NULL,
    evidence_locator text NOT NULL,
    rationale text NOT NULL,
    conditions text,
    supersedes_audit_id uuid,
    decided_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT governance_audit_audit_type_check CHECK ((audit_type = ANY (ARRAY['CONSTITUTION'::text, 'GOVERNANCE'::text, 'SECURITY'::text, 'CEO'::text, 'CONFLICT_RESOLUTION'::text, 'OWNER_ADOPTION'::text, 'DEPLOYMENT'::text]))),
    CONSTRAINT governance_audit_check CHECK (((disposition <> 'ACCEPT_WITH_CONDITIONS'::text) OR ((conditions IS NOT NULL) AND (btrim(conditions) <> ''::text)))),
    CONSTRAINT governance_audit_check1 CHECK (((reviewer_kind = 'HUMAN'::text) OR (disposition <> ALL (ARRAY['ACCEPT'::text, 'ACCEPT_WITH_CONDITIONS'::text])))),
    CONSTRAINT governance_audit_disposition_check CHECK ((disposition = ANY (ARRAY['ACCEPT'::text, 'ACCEPT_WITH_CONDITIONS'::text, 'REVISE'::text, 'REJECT'::text, 'INSUFFICIENT_DATA'::text]))),
    CONSTRAINT governance_audit_evidence_locator_check CHECK ((btrim(evidence_locator) <> ''::text)),
    CONSTRAINT governance_audit_rationale_check CHECK ((btrim(rationale) <> ''::text)),
    CONSTRAINT governance_audit_reviewer_check CHECK ((btrim(reviewer) <> ''::text)),
    CONSTRAINT governance_audit_reviewer_kind_check CHECK ((reviewer_kind = ANY (ARRAY['HUMAN'::text, 'AI_SELF_REVIEW'::text]))),
    CONSTRAINT governance_audit_scope_check CHECK ((btrim(scope) <> ''::text)),
    CONSTRAINT governance_audit_subject_sha256_check CHECK ((subject_sha256 ~ '^[0-9a-f]{64}$'::text))
);

CREATE TABLE public.governance_baseline (
    baseline_id text NOT NULL,
    title text NOT NULL,
    manifest_sha256 text NOT NULL,
    source_commit text NOT NULL,
    status text DEFAULT 'PROPOSED'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT governance_baseline_manifest_sha256_check CHECK ((manifest_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT governance_baseline_source_commit_check CHECK ((source_commit ~ '^[0-9a-f]{40}$'::text)),
    CONSTRAINT governance_baseline_status_check CHECK ((status = ANY (ARRAY['PROPOSED'::text, 'HISTORICAL'::text])))
);

CREATE TABLE public.governance_control (
    control_id text NOT NULL,
    control_version text NOT NULL,
    baseline_id text NOT NULL,
    control_name text NOT NULL,
    requirement text NOT NULL,
    implementation_status text DEFAULT 'UNKNOWN'::text NOT NULL,
    CONSTRAINT governance_control_implementation_status_check CHECK ((implementation_status = ANY (ARRAY['UNKNOWN'::text, 'EXISTS'::text, 'PARTIAL'::text, 'MISSING'::text, 'CONFLICT'::text])))
);

CREATE TABLE public.governance_document (
    document_id text NOT NULL,
    document_version text NOT NULL,
    baseline_id text NOT NULL,
    relative_path text NOT NULL,
    content_sha256 text NOT NULL,
    document_status text DEFAULT 'PROPOSED'::text NOT NULL,
    CONSTRAINT governance_document_content_sha256_check CHECK ((content_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT governance_document_document_status_check CHECK ((document_status = ANY (ARRAY['PROPOSED'::text, 'HISTORICAL'::text]))),
    CONSTRAINT governance_document_relative_path_check CHECK ((relative_path !~ '(^/|(^|/)\.\.(/|$))'::text))
);

CREATE TABLE public.governance_finding (
    finding_id uuid DEFAULT gen_random_uuid() NOT NULL,
    audit_id uuid NOT NULL,
    control_id text,
    control_version text,
    severity text NOT NULL,
    finding text NOT NULL,
    evidence_locator text NOT NULL,
    accountable_owner text NOT NULL,
    required_resolution text NOT NULL,
    CONSTRAINT governance_finding_severity_check CHECK ((severity = ANY (ARRAY['CRITICAL'::text, 'HIGH'::text, 'MEDIUM'::text, 'LOW'::text])))
);

CREATE TABLE public.governance_policy (
    policy_id text NOT NULL,
    policy_version text NOT NULL,
    document_id text NOT NULL,
    document_version text NOT NULL,
    content_sha256 text NOT NULL,
    status text DEFAULT 'PROPOSED'::text NOT NULL,
    CONSTRAINT governance_policy_content_sha256_check CHECK ((content_sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT governance_policy_status_check CHECK ((status = ANY (ARRAY['PROPOSED'::text, 'HISTORICAL'::text])))
);

CREATE TABLE public.job_posting (
    job_posting_id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_record_id uuid,
    employer_name text,
    advertised_title text NOT NULL,
    normalized_title text,
    description_text text NOT NULL,
    first_observed_at timestamp with time zone,
    last_observed_at timestamp with time zone,
    last_verified_at timestamp with time zone,
    posting_status text DEFAULT 'active'::text NOT NULL,
    work_arrangement text,
    location_text text,
    salary_min numeric,
    salary_max numeric,
    salary_currency character(3),
    salary_period text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    role_boundary_code text,
    CONSTRAINT job_posting_posting_status_check CHECK ((posting_status = ANY (ARRAY['active'::text, 'expired'::text, 'removed'::text, 'unknown'::text])))
);

CREATE TABLE public.occupation_concept (
    occupation_concept_id uuid DEFAULT gen_random_uuid() NOT NULL,
    canonical_label text NOT NULL,
    description text,
    concept_status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT occupation_concept_concept_status_check CHECK ((concept_status = ANY (ARRAY['active'::text, 'deprecated'::text, 'merged'::text, 'split'::text, 'experimental'::text])))
);

CREATE TABLE public.occupation_external_code (
    occupation_external_code_id uuid DEFAULT gen_random_uuid() NOT NULL,
    occupation_concept_id uuid NOT NULL,
    taxonomy_version_id uuid NOT NULL,
    external_code text NOT NULL,
    external_label text NOT NULL,
    mapping_type text NOT NULL,
    mapping_confidence numeric(4,3) NOT NULL,
    source_record_id uuid,
    valid_from date,
    valid_to date,
    CONSTRAINT occupation_external_code_mapping_confidence_check CHECK (((mapping_confidence >= (0)::numeric) AND (mapping_confidence <= (1)::numeric))),
    CONSTRAINT occupation_external_code_mapping_type_check CHECK ((mapping_type = ANY (ARRAY['exact'::text, 'broader'::text, 'narrower'::text, 'partial'::text, 'composite'::text, 'predecessor'::text, 'successor'::text, 'unresolved'::text])))
);

CREATE TABLE public.opportunity (
    opportunity_id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_posting_id uuid,
    organization_label text NOT NULL,
    role_label text NOT NULL,
    requisition_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.posting_requirement (
    requirement_id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_posting_id uuid NOT NULL,
    requirement_text text NOT NULL,
    requirement_type text NOT NULL,
    criticality smallint NOT NULL,
    source_location text,
    extraction_confidence numeric(4,3) NOT NULL,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    CONSTRAINT posting_requirement_criticality_check CHECK (((criticality >= 0) AND (criticality <= 5))),
    CONSTRAINT posting_requirement_extraction_confidence_check CHECK (((extraction_confidence >= (0)::numeric) AND (extraction_confidence <= (1)::numeric))),
    CONSTRAINT posting_requirement_requirement_type_check CHECK ((requirement_type = ANY (ARRAY['responsibility'::text, 'required'::text, 'preferred'::text, 'credential'::text, 'tool'::text, 'context'::text, 'outcome'::text]))),
    CONSTRAINT posting_requirement_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.project (
    project_id uuid DEFAULT gen_random_uuid() NOT NULL,
    experience_id uuid,
    project_name text NOT NULL,
    description text,
    start_date date,
    end_date date,
    confidentiality_level text DEFAULT 'private'::text NOT NULL,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source_record_id uuid,
    supersedes_id uuid,
    CONSTRAINT approved_project_provenance CHECK (((review_status <> 'approved'::text) OR (source_record_id IS NOT NULL))),
    CONSTRAINT project_confidentiality_level_check CHECK ((confidentiality_level = ANY (ARRAY['public_safe'::text, 'private'::text, 'restricted'::text]))),
    CONSTRAINT project_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.requirement_evidence_match (
    match_id uuid DEFAULT gen_random_uuid() NOT NULL,
    requirement_id uuid NOT NULL,
    claim_id uuid,
    evidence_item_id uuid,
    match_type text NOT NULL,
    method_version text NOT NULL,
    rationale text NOT NULL,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    CONSTRAINT requirement_evidence_match_check CHECK (((match_type = ANY (ARRAY['absent'::text, 'blocked'::text])) OR (claim_id IS NOT NULL) OR (evidence_item_id IS NOT NULL))),
    CONSTRAINT requirement_evidence_match_check1 CHECK (((review_status <> 'approved'::text) OR ((reviewed_by IS NOT NULL) AND (reviewed_at IS NOT NULL)))),
    CONSTRAINT requirement_evidence_match_match_type_check CHECK ((match_type = ANY (ARRAY['direct'::text, 'transferable'::text, 'partial'::text, 'absent'::text, 'blocked'::text]))),
    CONSTRAINT requirement_evidence_match_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'approved'::text, 'rejected'::text, 'superseded'::text])))
);

CREATE TABLE public.review_decision (
    review_decision_id uuid DEFAULT gen_random_uuid() NOT NULL,
    entity_type text NOT NULL,
    entity_id uuid NOT NULL,
    decision text NOT NULL,
    rationale text NOT NULL,
    reviewer text NOT NULL,
    decided_at timestamp with time zone DEFAULT now() NOT NULL,
    experience_id uuid,
    project_id uuid,
    evidence_item_id uuid,
    claim_id uuid,
    requirement_id uuid,
    gap_assessment_id uuid,
    role_component_assessment_id uuid,
    evidence_debt_item_id uuid,
    CONSTRAINT review_decision_decision_check CHECK ((decision = ANY (ARRAY['approve'::text, 'reject'::text, 'needs_evidence'::text, 'restrict'::text, 'supersede'::text]))),
    CONSTRAINT review_decision_typed_subject CHECK (((num_nonnulls(experience_id, project_id, evidence_item_id, claim_id, requirement_id, gap_assessment_id, role_component_assessment_id, evidence_debt_item_id) = 1) AND
CASE entity_type
    WHEN 'experience'::text THEN ((experience_id IS NOT NULL) AND (experience_id = entity_id))
    WHEN 'project'::text THEN ((project_id IS NOT NULL) AND (project_id = entity_id))
    WHEN 'evidence_item'::text THEN ((evidence_item_id IS NOT NULL) AND (evidence_item_id = entity_id))
    WHEN 'claim'::text THEN ((claim_id IS NOT NULL) AND (claim_id = entity_id))
    WHEN 'posting_requirement'::text THEN ((requirement_id IS NOT NULL) AND (requirement_id = entity_id))
    WHEN 'gap_assessment'::text THEN ((gap_assessment_id IS NOT NULL) AND (gap_assessment_id = entity_id))
    WHEN 'role_component_assessment'::text THEN ((role_component_assessment_id IS NOT NULL) AND (role_component_assessment_id = entity_id))
    WHEN 'evidence_debt_item'::text THEN ((evidence_debt_item_id IS NOT NULL) AND (evidence_debt_item_id = entity_id))
    ELSE false
END))
);

CREATE TABLE public.role_boundary_type (
    role_boundary_code text NOT NULL,
    label text NOT NULL,
    definition text NOT NULL
);

CREATE TABLE public.role_component_assessment (
    role_component_assessment_id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_posting_id uuid NOT NULL,
    occupation_concept_id uuid NOT NULL,
    estimated_weight numeric(5,4) NOT NULL,
    confidence numeric(4,3) NOT NULL,
    rationale text NOT NULL,
    method_version text NOT NULL,
    taxonomy_version_id uuid,
    review_status text DEFAULT 'proposed'::text NOT NULL,
    CONSTRAINT role_component_assessment_confidence_check CHECK (((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))),
    CONSTRAINT role_component_assessment_estimated_weight_check CHECK (((estimated_weight >= (0)::numeric) AND (estimated_weight <= (1)::numeric))),
    CONSTRAINT role_component_assessment_review_status_check CHECK ((review_status = ANY (ARRAY['proposed'::text, 'needs_evidence'::text, 'approved'::text, 'rejected'::text, 'superseded'::text, 'restricted'::text])))
);

CREATE TABLE public.role_component_requirement (
    role_component_assessment_id uuid CONSTRAINT role_component_requirement_role_component_assessment_i_not_null NOT NULL,
    requirement_id uuid NOT NULL
);

CREATE TABLE public.source_record (
    source_record_id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_key text NOT NULL,
    source_type text NOT NULL,
    authority_level text NOT NULL,
    source_version text,
    source_uri text,
    retrieved_at timestamp with time zone,
    checksum_sha256 text,
    license_name text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.taxonomy (
    taxonomy_id uuid DEFAULT gen_random_uuid() NOT NULL,
    taxonomy_key text NOT NULL,
    name text NOT NULL,
    jurisdiction text,
    authority text NOT NULL,
    source_record_id uuid
);

CREATE TABLE public.taxonomy_version (
    taxonomy_version_id uuid DEFAULT gen_random_uuid() NOT NULL,
    taxonomy_id uuid NOT NULL,
    version_label text NOT NULL,
    released_on date,
    retrieved_at timestamp with time zone NOT NULL,
    checksum_sha256 text,
    is_current boolean DEFAULT false NOT NULL,
    source_record_id uuid
);
