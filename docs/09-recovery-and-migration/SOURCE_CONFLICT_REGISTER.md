# Source conflict and decision register — 2026-11-01

| ID | Conflict or decision debt | Observed sources | Status | Required decision |
| --- | --- | --- | --- | --- |
| C-01 | Historical accepted public app source vs currently private Career-Tally | Historical ADR-002; current repo metadata | OPEN | Retain private until explicit owner approval and public content review |
| C-02 | Historical schema work vs no product API | PR #10 paths and description; product main tree | OPEN | Approve ownership and interface boundaries before migration |
| C-03 | Reported SQL success vs native operational readiness | PR #10 test claims and explicit limitations | OPEN | Independently rerun schema tests and staging gates |
| C-04 | Past GitHub access 404 in Stouter vs successful GitHub connector read | Stouter PMO history; live connected GitHub | OPEN | Check account-specific integration permissions, do not assume repaired |
| C-05 | Historical accepted governance vs possible newer approved correction contract | Historical docs; latest approval not fully retrieved | BLOCKED | Confirm authoritative governing revision |
| C-06 | PR #1 baseline not merged | Career-Tally PR #1 | OPEN | Review and approve before merge; this incremental PR targets PR #1 branch |

## CT1 disposition addendum — 2026-11-01

- C-03: HISTORICAL DATABASE EXECUTION GAP CLOSED *for isolated migration and restore tests only*: PGlite run 41320190255 and native PostgreSQL run 41320190165 succeeded on historical PR #11 head ba97ca586933db0ff51ec0ade9948a3d84eaee08. Production authentication, tenant isolation, and full security remain OPEN and must not be reclassified as passed.
- C-01, C-02, C-04, C-05 and C-06 remain OPEN/BLOCKED as originally stated; do not edit earlier historical wording in place.
- CT1 authoritative checkpoint: CT1_BASELINE_RECONCILIATION.md. Overall CT1 CONDITIONAL.
