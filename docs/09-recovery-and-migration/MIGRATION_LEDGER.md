# Migration ledger — preliminary, 2026-11-01

No source material has been migrated. Entries record **proposals**, not authorization.

| Source | Current source status | Target / treatment | Decision |
| --- | --- | --- | --- |
| historical docs/adr/ADR-001-evidence-first.md | Accepted in historical main | Link as authority; retain original | PROPOSED |
| historical docs/adr/ADR-002-public-private-separation.md | Accepted in historical main | Reconcile visibility conflicts before reusing | BLOCKED on decision |
| historical docs/methodology/EVIDENCE_METHODOLOGY.md | Historical methodology | Review classifications for interface contract | PROPOSED |
| historical docs/architecture/ARCHITECTURE.md | Planned stack description | Reference, not proof of deployed stack | HISTORICAL |
| historical infrastructure/compose/docker-compose.example.yml | Example; password placeholder | Never deploy/copy directly | DEFERRED |
| historical private-template/* | Private-oriented templates | Keep isolated; inspect for sensitive data before any move | EXCLUDED pending approval |
| historical PR #10 | Open rebaseline PR | Audit changes, conflict and merge eligibility | PENDING REVIEW |
| recovery archive / Notion attachments | Not verified available | Do not infer contents or migrate | BLOCKED |

Repo paths above are relative to Nubbz1992/Career-Intelligence-Platform. Historical file and Git ancestry are preserved in place.
