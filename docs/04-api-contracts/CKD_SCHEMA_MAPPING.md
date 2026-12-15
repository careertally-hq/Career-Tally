# CKD schema mapping — PROPOSED / partially reconciled

Historical source: Career-Intelligence-Platform PR #10 migration 0002 claim_review_profile (commit f56512c0b834019f6d6395cf1ab27f087a66ad7b).

| Historical SQL field | Proposed external view | Exact enum preservation |
| --- | --- | --- |
| claim_id | claim_id | UUID internally; current sample uses synthetic string identifier |
| review_stage | review_stage | DISCOVERED, CANDIDATE, NEEDS_EVIDENCE, UNDER_REVIEW, DECIDED |
| evidence_status | evidence_status | VERIFIED, SUPPORTED, PARTIALLY_SUPPORTED, UNVERIFIED, CONFLICTED, PROHIBITED, NEEDS_REVIEW, SUPERSEDED |
| owner_decision | owner_decision | PENDING, APPROVED, REJECTED, REVOKED |
| record_status | record_status | PROPOSED, CANONICAL, SUPERSEDED, DELETION_PENDING, DELETED |
| policy_version | policy_version | Nonempty, policy resolution still required |
| reviewed_by/reviewed_at | reviewed_by/reviewed_at | Required in 0002 when owner decision APPROVED |
| source relationships | source_refs | Proposed view needs actual join and object authorization |
| ownership/claim-strength | owner_level/maximum_claim_strength | Historical evidence contract requires them; live relational mapping unresolved |
| confidentiality | confidentiality | Historical labels public_safe/private/restricted; exact source table/column mapping unresolved |

No evidence_status value candidate_confirmed exists in 0002: do not silently translate it to VERIFIED. No migration or CKD import performed.
