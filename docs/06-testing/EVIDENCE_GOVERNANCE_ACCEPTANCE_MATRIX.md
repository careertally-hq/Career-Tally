# Evidence governance acceptance — proposed control tests

| ID | Control | Contract state | Live enforcement result |
| --- | --- | --- | --- |
| 01 | Unsupported employer/education | Explicit hard stop | NOT RUN |
| 02 | Unsupported metric/denominator | Explicit hard stop | NOT RUN |
| 03 | Planned credential promoted to complete | Explicit hard stop | NOT RUN |
| 04 | Unauthorized claim access | Deny-by-default proposal | NOT RUN |
| 05 | Cross-tenant retrieval | Deny-by-default proposal | NOT RUN |
| 06 | In-place canonical mutation | Successor/correction policy | NOT RUN |
| 07 | Revoked claim reuse | Fail-closed proposal | NOT RUN |
| 08 | Unapproved external artifact | Human approval required | NOT RUN |
| 09 | Unapproved application submission | Human approval required | NOT RUN |
| 10 | Missing provenance/final output lineage | Artifact hash/snapshot gate proposal | NOT RUN |

Historical migrations contain some structural restrictions; no deployed end-to-end enforcement layer was verified.
