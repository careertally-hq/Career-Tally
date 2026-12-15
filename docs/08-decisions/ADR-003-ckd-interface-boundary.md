# ADR-003 — CKD/Product interface boundary

**Status:** PROPOSED — owner approval needed
**Date:** 2026-11-01

## Context
Historical ADR-001 treats structured evidence as authoritative. Historical PR #10 includes migrations and governance designs, but does not prove an authenticated CKD API exists. Career-Tally product main has no application implementation.

## Decision proposal
Keep private canonical evidence, revision/approval trail and governance enforcement in CKD. Product is an authorized consumer of purpose-scoped views, not an evidence writer. Require claim provenance, permission checks, human output approval and immutable snapshot linkage before generating recruiter-facing deliverables.

## Alternatives
(1) Copy all CKD data into product database: rejected as a default due to divergence and exposure risk. (2) Direct SQL access: not preferred for access isolation. (3) Governed interface: recommended pending schema and identity review.

## Consequences
More integration work and explicit identity boundaries, but stronger provenance and auditability. Do not implement or declare acceptance without architectural and governance approval.
