# Source conflict and decision register — 2026-11-01

| ID | Conflict or decision debt | Observed sources | Status | Required decision |
| --- | --- | --- | --- | --- |
| C-01 | Historical accepted public app source vs currently private Career-Tally | Historical ADR-002; current repo metadata | OPEN | Retain private until explicit owner approval and public content review |
| C-02 | Historical schema work vs no product API | PR #10 paths and description; product main tree | OPEN | Approve ownership and interface boundaries before migration |
| C-03 | Reported SQL success vs native operational readiness | PR #10 test claims and explicit limitations | OPEN | Independently rerun schema tests and staging gates |
| C-04 | Past GitHub access 404 in Stouter vs successful GitHub connector read | Stouter PMO history; live connected GitHub | OPEN | Check account-specific integration permissions, do not assume repaired |
| C-05 | Historical accepted governance vs possible newer approved correction contract | Historical docs; latest approval not fully retrieved | BLOCKED | Confirm authoritative governing revision |
| C-06 | PR #1 baseline not merged | Career-Tally PR #1 | OPEN | Review and approve before merge; this incremental PR targets PR #1 branch |
