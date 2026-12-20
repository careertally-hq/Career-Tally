# CT2 — Security, privacy and governance checkpoint

**Date:** 2026-11-01
**Overall:** CONDITIONAL; synthetic controls tested, live security architecture NOT IMPLEMENTED.

## Implementation
Branch security/ct2-synthetic-authorization, draft PR #5 stacked on product PR #4. Added packages/security/authorize-claim.mjs and tests/security-authorization.test.mjs, GitHub Actions CT2 synthetic security tests workflow. Existing CKD evidence contracts and historical migrations unchanged.

## Tested receipts
- Initial synthetic security run 41333993300 FAILED because missing-subject negative fixture used undefined and the helper substituted its default valid subject.
- Test corrected with null at commit a3ec6c7565e089ae34c19e4c58c04fe02f621903.
- CT2 test run 41334035405 SUCCESS.
- CKD contract tests 41334035430 SUCCESS.
- Documentation quality 41334035412 SUCCESS.

## Threat model and limits
Synthetic deny scenarios tested: cross-tenant, cross-owner, revoked, superseded, unsupported, restricted/private, incorrect policy, missing reviewer identity, missing exact artifact approval and wrong artifact SHA, unassigned reviewer and non-candidate external use.
This pure evaluator accepts caller-provided subject/owner/approval fields; a malicious caller could falsify all of them. **Not a production authorization enforcement point.** No identity provider, trusted session, tenant-scoped database query, verified approval service, immutable policy snapshots, revocation freshness, contradiction engine, prompt injection defense, secure audit logging or final-byte/claim manifest verification has been implemented or independently tested.

## Gate matrix
| Control | Status |
| --- | --- |
| Synthetic authorization deny tests | PASS |
| Existing synthetic claim contract tests | PASS |
| CI least-privilege declared read permission | VERIFIED in workflow configuration |
| Actual authentication | NOT IMPLEMENTED |
| Trusted authorization decision service | NOT IMPLEMENTED |
| Tenant-scoped database access | NOT IMPLEMENTED |
| Artifact hash and owner approval attestation | NOT IMPLEMENTED |
| Prompt-injection/privacy leak testing end-to-end | NOT RUN |
| Separate agent/human independent QA | NOT PERFORMED |
| Project Lead adoption of ADR-003 / current CKD governance | OPEN |

## CT1 blockers preserved
Final governing CKD revision not owner-confirmed; ADR-003 remains proposed. Historic recovery gaps and PR merge approvals remain. No private CKD evidence may be connected.

## Decision
CT2 remains CONDITIONAL / not accepted for production. Proceed with CT2 next workstream: design trusted principal and policy decision boundary; add a synthetic end-to-end request/authorization interface that cannot take caller supplied authorization booleans; define tenant-safe persistence constraints and adversarial fixtures. CT3 architecture approval still requires Project Lead sign-off.

No merges, deployments, private CKD data access, self-hosted runtime changes or Slack publication.
