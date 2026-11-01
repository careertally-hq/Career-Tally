# CKD integration contract — PROPOSED v0.1

**This is a technology-neutral draft, not an implemented API.** Authority: evidence-first historical ADR-001, historic methodology, and user-approved immutable evidence policy. Final compatibility with historical PR #10 schemas and latest CKD governance is pending.

## Boundaries
- CKD stores canonical evidence, provenance, corrections, permissions and approval records.
- Career Tally may request *authorized views*, match requirements and produce drafts tied to immutable evidence snapshot IDs.
- Product must not write career facts to CKD via a generation endpoint. Approved human evidence intake is a separate governance workflow, outside this contract.

## Evidence view (example structure, all fields required unless specified)
```json
{
  "claim_id": "synthetic-claim-001",
  "claim_version": "1",
  "claim_type": "role_responsibility",
  "text": "Coordinated a fictional onboarding project.",
  "source_refs": ["synthetic-source-001"],
  "verification_class": "candidate_confirmed",
  "confidence": "review_required",
  "confidentiality": "internal",
  "resume_ready": false,
  "interview_ready": false,
  "approval_state": "pending",
  "correction_of": null,
  "evidence_snapshot_id": "synthetic-snapshot-001"
}
```
Values are illustrative only; enums and field types are subject to schema reconciliation. A confidence label is not evidence of approval.

## Proposed operations
1. `search_authorized_claims`: authenticated principal, tenant/project scope, job requirement IDs, purpose; return only permissioned claim views with provenance and snapshot.
2. `evaluate_requirement_mapping`: requirement-to-claim references and declared gap type; return support status, disqualifiers and Evidence Debt.
3. `request_human_review`: issue a review request, not a canonical mutation or automatic approval.
4. `generate_draft`: accept approved source snapshot and claim IDs; produce draft plus claim manifest and unsupported-claim warnings.
5. `record_output_decision`: bind human decision, artifact hash, evidence snapshot and policy version; authorization required.

## Fail-closed rules
Reject when principal, consent/purpose, tenant, claim access, provenance, snapshot freshness, required approval, or artifact lineage cannot be verified. A search miss is not proof the candidate lacks experience. Generated output cannot change evidence classification. Do not expose raw private source content in logs or Slack.

## Unresolved
Authenticated interface, field enums, tenant model, transport, audit retention, and exact schema compatibility require independent design approval.
