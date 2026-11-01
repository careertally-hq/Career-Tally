# Proposed CKD contract compatibility — 2026-11-01

## Comparators
Career-Tally Increment 02 proposed CKD_INTEGRATION_CONTRACT.md and EVIDENCE_AUTHORIZATION_MODEL.md compared against actual historical PR #10 source: EVIDENCE_CONTRACT.md, DATA_GOVERNANCE.md, docs/governance/GROUNDING_AND_CORRECTION.md and migrations 0002-0005 (partial source inspection).

## High-priority incompatibilities
1. Proposed illustrative verification_class=candidate_confirmed does not directly map to historical 0002 evidence_status enumeration (VERIFIED, SUPPORTED, PARTIALLY_SUPPORTED, UNVERIFIED, CONFLICTED, PROHIBITED, NEEDS_REVIEW, SUPERSEDED).
2. Historical SQL keeps review_stage, evidence_status, owner_decision and record_status orthogonal. Do not collapse into a single generic approval_state or infer approval from confidence.
3. Historical contract requires approved wording, maximum claim strength and ownership boundaries. Proposed contract must carry or reference these, plus negative/contradictory support.
4. Grounding specification requires deterministic checks, semantic entailment, final artifact byte review, policy and snapshot hash recording, and exact-version human approval. A simple generated-text validation is insufficient.
5. Historical privacy levels public_safe/private/restricted must be mapped explicitly. A public-safe claim is not evidence that supporting underlying private source is public.

## Recommendation (not approved)
Define schema adapters as versioned, explicit transformations; preserve original status tuples and source identifiers; fail closed on unknown enumerations and missing authorization. Reconcile exact fields and triggers against all migration files, then submit ADR-003 for owner approval.

**Verdict:** MATERIAL RECONCILIATION REQUIRED; not interface-ready.
