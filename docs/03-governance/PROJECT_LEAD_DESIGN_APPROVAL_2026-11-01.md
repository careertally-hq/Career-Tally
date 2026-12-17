# Project Lead decision — Governance and product-to-CKD architecture

**Decision date:** 2026-11-01
**Authority:** Project Lead, explicit approval in Career Tally Completion Command Center conversation.

## Approved scope
Project Lead explicitly approved proceeding with the **authoritative governance policy and product-to-CKD architecture** discussed in CT1/CT2. Treat this as approval of the proposed design direction and its governing separation of evidence authority, roles, and access boundaries. The previously proposed ADR-003 and CKD contract require an exact versioned decision record before a release can rely on their specific text; no claim is made that every historical draft policy line or unreviewed change was approved individually.

Approved direction:
- Verified and authorized CKD evidence remains authoritative and immutable.
- Product performs job intake, requirement analysis, Role DNA, evidence matching, gap classification, fit recommendations and human-reviewed artifact creation.
- Independent review stage, evidence status, owner decision and record status remain distinct.
- Product-to-CKD access must enforce authenticated identity, tenant/object authorization, confidentiality, revocation, audit and explicit exact-version approval.
- Build/test with synthetic data first; no production CKD connection without separate operational authorization.

## Not authorized
No permission to merge PRs, elevate draft personal claims, access private CKD, deploy, install self-hosted runtime workers, change secrets/repository settings, post Slack messages or submit applications. Technical security tests remain required.

## Next sequence
CT2 synthetic tenant-scoped persistence/authorization negative testing → independent security review → CT2 gate, then CT3 exact-version architecture and contract ratification → CT4 development foundation. Treat source-specific governance conflict closure as conditional pending reconciliation of exact approved revision.
