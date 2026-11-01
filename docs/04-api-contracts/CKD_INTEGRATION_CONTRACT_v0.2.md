# CKD integration contract v0.2 — PROPOSED

Source: historical Career-Intelligence-Platform PR #10 at f56512c0b834019f6d6395cf1ab27f087a66ad7b, migration 0002 and EVIDENCE_CONTRACT.md. This is an **illustrative read-only interface contract**, not an approved API or application security implementation.

Explicitly preserve distinct review_stage, evidence_status, owner_decision, record_status; do not treat confidence, confirmation or support as approval. Enumerations are defined in packages/contracts/claim-review.schema.json; the companion zero-dependency validator is conservative and NOT a full policy engine.

For a candidate-approved claim to be eligible for a synthetic recruiter-facing output under the *proposed* rule, require:
- Review stage DECIDED; record status CANONICAL; owner decision APPROVED with human reviewer and timestamp.
- Evidence status VERIFIED or SUPPORTED and at least one source reference.
- Public-safe disclosure classification and purpose-scoped authorization.
- Separately confirmed exact-artifact human approval.
All uncertain, restricted, conflicted, revoked, or prohibited states fail closed.

The schema does not model negative evidence, source spans, exact-version snapshot hashes, tenant-scoped principal, owner-specific claim strength, contraindications, artifact bytes/manifest, or policy history. These MUST be resolved before live use. The validator only checks supplied inputs and cannot verify identity, cryptographic integrity, or source truth. No production application calls are implemented.
