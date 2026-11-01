# CT3 exact-version architecture v0.3 — Proposed implementation contract

**Date:** 2026-11-01. **Status:** PROPOSED FOR VERSION-SPECIFIC PROJECT LEAD REVIEW. Directional architecture and CKD governance approved 2026-11-01; this document's implementation choices are not individually approved or deployed.

## Source
Product Career-Tally PR #5 head 4a0d89e23e09b3a39053f88c0973caa1a55652fc; historical CKD PR #10 source f56512c0b834019f6d6395cf1ab27f087a66ad7b. Preserve four orthogonal review states (review_stage, evidence_status, owner_decision, record_status), original enum spellings and immutable source lineage.

## Chosen logical service boundaries (proposed)
1. **Identity gateway** validates authenticated session on the server and resolves principal ID and tenant from a trusted account store. Do not trust user-supplied identity or tenant claims.
2. **CKD read adapter** uses restricted DB credentials and tenant- and owner-bound queries; database RLS adds defense in depth. Do not rely on caller-set custom session variables; verify pool isolation and forbid elevated runtime privileges.
3. **Evidence governance decision engine** resolves current source references, independent reviewer/owner decisions, approved claim strength, confidentiality, contradiction and revocation state; fail closed when unavailable.
4. **Artifact composer** creates a deterministic claim manifest and evidence snapshot, renders versioned bytes and computes SHA-256 hashes of bytes/manifest/snapshot. Do not equate client-calculated hashes to trusted source verification.
5. **Human approval service** stores authenticated actor and exact hashes, time, policy version, decision, and revocation in protected storage. Only authorized exact-version artifacts may be used externally.
6. **Audit service** records purpose, decision, actor, object/tenant, source/policy version and denial reason with private content redacted.

## Versioned API proposal
- `POST /v1/opportunities/intake`: synthetically test job source capture and requirements extraction.
- `POST /v1/ckd/claims/resolve`: authenticated principal and claim refs; output only policy-authorized, minimally disclosed claim views; never accept principal IDs as authority.
- `POST /v1/opportunities/{id}/assess`: selected requirements and claim references → Role DNA, gap matrix and explainable decision.
- `POST /v1/artifacts/draft`: evidence snapshot + manifest → draft immutable version with hashes.
- `POST /v1/artifacts/{id}/approve`: authenticated human approves a single immutable hash set, records policy/actor.
- `POST /v1/artifacts/{id}/release-check`: recheck authorization, revocation and exact hashes; refuse changed content.
This list is a PROPOSAL, not an implemented or exposed API.

## API failure semantics
Default deny; unknown/expired/unauthenticated principals 401, authenticated but forbidden objects 403 (or uniformly 404 to avoid enumeration), invalid input 400, state conflicts 409, temporary policy/CKD inability 503 with no fallback allow. Never return private evidence in errors/logs. Enforce idempotency and tenant ownership on mutations.

## Exact approval contract
The first portable demonstrator `packages/contracts/ct3-decision.mjs` only checks fields already supplied as JSON. It does **not** authenticate the supplied `principal.authenticated` boolean, verify cryptographic hashes against actual bytes, authorize object access, prove provenance, or persist approval records. These are requirements for CT4/CT9, not currently passing guarantees.

## CT4 prerequisites
Select and approve runtime/language, identity issuer, backend persistent store and DB isolation pattern before connecting real data. Build first with synthetic data. Verify login issuance and revocation, cross-tenant API and DB test matrix, evidence policy retrieval and policy-version pinning, artifact bytes and approval ledger with independent QA. No production integrations without explicit authorization.

## Reconciliation blockers
Historical accepted governance and PR #10 still draft; exact adopted CKD policy revision and mapping of historical relational provenance/owner level remain unresolved. Independent security review not performed. Do not merge or deploy automatically.
