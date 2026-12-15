# CT2 — Synthetic security acceptance (PROPOSED)

**Scope:** Pure local JavaScript evaluator; synthetic fixtures only. This does NOT provide authenticated production authorization or CKD source confidentiality.

## Threat cases
- Cross-tenant access: synthetic deny.
- Cross-owner access: synthetic deny.
- Reviewer with no assigned candidate: synthetic deny.
- Revoked, superseded, unsupported evidence: synthetic deny.
- Private/restricted claim export: synthetic deny.
- Unknown purpose: synthetic deny.
- Stale exact-artifact hash or mismatched owner/policy approval: synthetic deny.
- Non-candidate publisher: synthetic deny.

## Demonstrated vs not demonstrated
This evaluator only compares caller-provided object fields. An attacker who controls subject/claim/approval values can forge an allowed decision. It is **unsafe as an external security gateway**. Production requires server-side authenticated identity, tenant-safe database queries, trustworthy signed/DB-backed approval records, object authorization, final rendered-byte validation, provenance and contradiction verification, logging controls, prompt-injection isolation, and revocation freshness.

CI must be checked before claiming tests pass. No private evidence used. ADR-003 and governing CKD policy remain PROPOSED pending Project Lead approval.

## CT2 gate
Synthetic negative policy behavior: PENDING CI at creation.
Real authentication, tenant isolation, privacy/redaction, prompt injection resistance, security assessment: NOT IMPLEMENTED/NOT RUN.
Overall CT2: CONDITIONAL. Do not connect production CKD.
