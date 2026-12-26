# Documentation index

Updated 2026-11-04. Documents are dated evidence: use their exact revision, scope and status. Older reports remain historical; later synthetic tests do not establish production readiness or approve protected operations.

| Area | Start here |
| --- | --- |
| Master Hub & Manuals | [Documentation Hub](../README.md), [Blueprint & Roadmap](../architecture/BLUEPRINT_AND_ROADMAP.md), [API Contract](../API_CONTRACT.md) |
| Product | [Requirements](../01-product/REQUIREMENTS.md), [Docker UI Demos](../assets/demos/manifest.json) |
| Architecture | [Architecture baseline](../02-architecture/ARCHITECTURE.md), [ADR-003](../08-decisions/ADR-003-ckd-interface-boundary.md) |
| Governance | [November 1 Project Lead direction](../03-governance/PROJECT_LEAD_DESIGN_APPROVAL_2026-11-01.md), [evidence authorization model](../03-governance/EVIDENCE_AUTHORIZATION_MODEL.md), [contract compatibility](../03-governance/CKD_CONTRACT_COMPATIBILITY_REPORT.md) |
| Contracts and decisions | [CKD contract v0.2](../04-api-contracts/CKD_INTEGRATION_CONTRACT_v0.2.md), [schema mapping](../04-api-contracts/CKD_SCHEMA_MAPPING.md), [CT3 v0.3 architecture](../04-api-contracts/CT3_EXACT_VERSION_ARCHITECTURE_v0.3.md), [CT3 decisions and CT4 entry](../04-api-contracts/CT3_DECISION_REGISTER_AND_CT4_ENTRY.md) |
| Development | [Contributor guide](../../CONTRIBUTING.md), [agent contract](../../AGENTS.md), [security handling](../../SECURITY.md) |
| Testing and current limits | [CT4 service checkpoint](../06-testing/CT4_SERVICE_FOUNDATION_CHECKPOINT.md), [CT4 HTTP and SQL receipt](../06-testing/CT4_HTTP_LEDGER_TEST_RECEIPT.md), [CT2-C security gate](../06-testing/CT2C_SECURITY_GATE_AND_CT3_HANDOFF.md), [security gap register](../06-testing/CKD_SECURITY_GAP_REGISTER.md) |
| Database verification | [PGlite reproduction](../06-testing/PGLITE_REPRODUCTION_REPORT.md), [native migration acceptance](../06-testing/POSTGRES_MIGRATION_ACCEPTANCE.md), [restore test](../06-testing/DATABASE_RESTORE_TEST.md) |
| Slack operations | [Integration specification](../07-operations/GITHUB_SLACK_INTEGRATION_SPEC.md), [PMO reconciliation](../07-operations/STOUTER_PMO_RECONCILIATION_REPORT.md), [sync proposal](../07-operations/STOUTER_INCREMENT_02_2_SYNC_PROPOSAL.md) |
| Recovery and migration | [Historical source inventory](../09-recovery-and-migration/HISTORICAL_SOURCE_INVENTORY.md), [migration ledger](../09-recovery-and-migration/MIGRATION_LEDGER.md), [source conflicts](../09-recovery-and-migration/SOURCE_CONFLICT_REGISTER.md), [CT1 reconciliation](../09-recovery-and-migration/CT1_BASELINE_RECONCILIATION.md), [November 4 source addendum](../09-recovery-and-migration/RECOVERY_SOURCE_ADDENDUM_2026-11-04.md) |

Read the [repository README](../../README.md) for the current branch scope. Approval of design direction, exact policy/architecture adoption, passing tests, PR merge, release and deployment are separate states. No documentation link grants permission to access or copy protected CKD records.

The [November 8 HTTP evidence-boundary repair](../06-testing/CT4_HTTP_EVIDENCE_REPAIR_2026-11-08.md) records the synthetic validation and stale-evidence checks added after the inherited implementation review, with test evidence and remaining limitations.
