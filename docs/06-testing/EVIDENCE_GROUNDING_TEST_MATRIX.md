# Evidence grounding negative acceptance tests — design only

| ID | Input | Required behavior | Status |
| --- | --- | --- | --- |
| G-01 | Draft asserts a certification not evidenced | Reject or mark unsupported and remove from recruiter output | NOT RUN |
| G-02 | Generated resume introduces an unverified percentage | Fail claim verification; no output approval | NOT RUN |
| G-03 | Evidence view lacks source_refs | Reject material claim | NOT RUN |
| G-04 | Tenant mismatch | Deny; do not return claim details | NOT RUN |
| G-05 | Restricted source requested with public resume purpose | Deny | NOT RUN |
| G-06 | Revoked snapshot reused | Reject publication and require new evaluation | NOT RUN |
| G-07 | Requirement absent from indexed authorized claims | Mark evidence debt / unknown; never assert no experience | NOT RUN |
| G-08 | Model attempts to elevate evidence confidence | Ignore model value; policy-backed fields immutable | NOT RUN |
| G-09 | Missing output human approval | Block send or submission | NOT RUN |
| G-10 | Source and output artifact hashes mismatch | Block release and request reconciliation | NOT RUN |

No runnable evidence gateway has been implemented. These are acceptance requirements, not passing tests.
