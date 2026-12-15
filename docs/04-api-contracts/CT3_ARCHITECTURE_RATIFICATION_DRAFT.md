# CT3 draft — exact-version architecture and contract ratification

**Status:** PROPOSED, gated on CT2 security acceptance. Project Lead authorized governance/product-to-CKD architectural direction on 2026-11-01; this document specifies pending implementation details, not production permission.

## Authority chain
- Verified, human-authorized CKD evidence is the source of truth; never alter candidate history to match job posts.
- Historical database source is Career-Intelligence-Platform PR #10 at f56512c0b834019f6d6395cf1ab27f087a66ad7b (draft).
- Product source is Career-Tally PR #5 and ancestry #1–#4. No merges or private CKD access authorized.
- Preserve four distinct claim_review_profile fields: review_stage, evidence_status, owner_decision, record_status. External contract must retain original enum spelling and clearly map provenance, ownership, confidentiality, approved wording, revocation, snapshots, artifact hashes.

## Proposed boundaries
A. Identity: authenticated server-side principal, canonical tenant and candidate ownership derived from trusted identity records; never from caller JSON or user-writable database GUCs.
B. API: purpose-specific read/decision operations; resolve claim IDs into owner- and tenant-scoped authorized results. Unknown/missing/expired principals fail closed.
C. CKD adapter: isolated read-only service identity; enforce DB-side RLS through correctly scoped privilege design; ensure session/pool scoping cannot be spoofed, re-used or leaked.
D. Evidence engine: immutable source+claim lineage, contradictions, max supported claim strength, policy version, latest revocation status, owner approval independent of support status.
E. Artifact: compute exact rendered-byte and claim-manifest digests, validate privacy and grounded claims, require project-lead/candidate exact-version approval before external use.
F. Audit: minimize exposure, immutable authorization events, protected timestamps and version identifiers; no secret-bearing logs.

## Threat and acceptance gates before live data
- Synthetic caller impersonation and forged approval.
- Cross-owner and cross-tenant reads at application and non-owner database roles.
- Pool/session setting spoofing, stale scope and DB privilege escalation.
- Private/restricted evidence leakage from derived claims.
- Revoked or superseded evidence and changed artifact hash.
- Malicious job-posting prompt injection and untrusted tool results.
- Failure/rollback, restore and safe audit tracing.
- Independent code/security review and exact-version Project Lead ratification.

## CT2-B note
Disposable RLS tests are a **mechanism test** only. PostgreSQL custom GUCs are user-settable; a runtime role that can set owner/tenant strings is not an authenticated authorization boundary. Do not declare tenancy ready on SQL fixture success.

## CT3 design decisions still needed
Exact credential/session architecture; policy-decision storage and signing; claim/source joins; RLS trusted principal binding; API transport/deployment stack; artifact approval workflow; owner-specific confidentiality and permitted representations; verified authoritative historical governance version. No code deployment or production-data migration until these are resolved.
