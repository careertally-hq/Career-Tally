# Recovery source addendum — 2026-11-04

Version 0.1. This additive record reconciles the October 31 specialist audit with the later PR stack inspected at `5470650e50ede355688a0e5d4d45a094b97bd43b` (CT4). It preserves earlier reports as dated observations. It does not change canonical governance, import protected evidence, revoke a later decision, or approve a merge.

## Revision and authority boundaries

The November 4 repository inspection found the product's PR 1–7 stack and historical PR 11, beyond the October 31 baseline. This stack includes synthetic implementation and later test receipts. Statements in the October 31 audit that no product implementation was adopted, or that September SQL tests were not rerun, describe that earlier audit only. The [CT1 reconciliation](CT1_BASELINE_RECONCILIATION.md) records later isolated database reproduction, and [CT4 HTTP/ledger receipt](../06-testing/CT4_HTTP_LEDGER_TEST_RECEIPT.md) describes later transport and SQL work with explicit remaining gaps. This addendum does not rerun or independently certify those tests.

Preserve the [November 1 Project Lead decision](../03-governance/PROJECT_LEAD_DESIGN_APPROVAL_2026-11-01.md): it records approved governance/product-to-CKD design direction, with exact-version decisions still gated. The [CT3 decision register](../04-api-contracts/CT3_DECISION_REGISTER_AND_CT4_ENTRY.md) distinguishes that direction from unratified implementation choices. Older source-approval uncertainty below does not invalidate this later scoped decision; it identifies source-specific provenance still needing reconciliation.

## Additional sources inspected by the October 31 audit

The earlier specialist report captured the following source evidence. Dates in this table identify source versions and the October 31 observation, not a fresh November 4 read. Full local locators remain in the restricted audit; no private source contents are reproduced here.

| ID | Identifier / version / location | Approval and evidence classification | Validation, scope, supersession and open conflict |
| --- | --- | --- | --- |
| A-D01 | [CKD Grounding and Correction Framework](https://drive.google.com/file/d/1qiTg5LLb2qgt_p7HQz3gVlXZ9onybhtn/view), v1.0, 2026-09-18 | Header declares APPROVED FOR DESIGN / SERVER TRANSFER | Readable text/key sections inspected October 31. Independent approval event not authenticated by that audit. Proposed schema/enums require mapping. No blanket supersession, production grant or exact-policy adoption inferred |
| A-D02 | [CKD Documentation Rebaseline](https://drive.google.com/file/d/1a1Fp1i8wEgm4itgG2YpA1BVLBvcDGsRq/view), CKD-RB-2026-09-18 v1.0 | PROPOSED / review pending | References historical `f56512c0b834019f6d6395cf1ab27f087a66ad7b`; core sections read, not every annex. Later PR 11 tests improve execution evidence, not policy approval |
| A-D03 | [Career Tally Increment 01 Inventory and Integration Plan](https://drive.google.com/file/d/1BYjMTHLPUQPG8NmB9WWn1XFIg2AVXVpx/view), 2026-10-03 | HISTORICAL design/inventory preparation | Text inspected; FastAPI/Next.js/PostgreSQL are planned here, not automatic adoption. Compare with later CT3/CT4 decisions rather than replacing them |
| A-S01 | CKD_Core_Workflow_Spec_v1.md; v1, header date unspecified; restricted local CKD collection | HISTORICAL design; source asserts approved direction | Full Markdown read. Four-screen grouping and relevance rationale do not remove the requested nine-step workflow. No approved source supersession found in that audit |
| A-S02 | Career_Tally_Clean_Slate_v0_1; 0.1.0 / ct-local/1.0.0, 2026-10-30; restricted local prototype | VERIFIED source existence at audit; separate Python/SQLite lineage | README/trust/workflow inspected; owner direction asserted in source. No code migration authorized by inventory; local actor strings are not trusted identity |
| A-S03 | CHAT_EXPORT_2026-10-30_v45, CHX045 closure/receipt; restricted recovery collection | HISTORICAL recovery receipt | Latest accessible checkpoint located by the October 31 audit, not a November 4 recency claim. Available-source closure retains debt and does not promote career claims or canonical policy |
| A-S04 | CURRENT_NONSECRET_EVIDENCE_PACKET_2026-10-30_v5 source-request register; restricted collection | HISTORICAL bounded search evidence | Missing original containment archives and dataset; unresolved original-rendering lineage. No global irrecoverability or equivalence-by-filename claim |
| A-S05 | DESKTOP_INTAKE_REVIEW_2026-10-31_v6 checkpoint/receipt; restricted collection | In-progress local stage; HISTORICAL test result | Receipt reports 20/21 pass and minimum-window action-visibility failure. Not rerun; no current release verdict or automatic supersession of the product stack |
| A-U01 | CKD Application Workflow and Prompt Routing v1; 2026-10-02 as referenced by A-D03 and local October 17 source register | UNKNOWN standalone bytes | Exact standalone document was not fetched. Its referenced title/date cannot establish exact routing, scope or approval |

Drive metadata indicated October 17 modification for A-D01–03; internal document dates remain separate. Provider byte checksums were unavailable. These access-controlled links do not authorize redistribution.

## Local byte identities retained in the restricted audit

These SHA-256 values identify the specific metadata/design files inspected October 31. They do not authenticate embedded claims or current runtime behavior.

| Source file | SHA-256 |
| --- | --- |
| A-S01 core workflow | `4a061f285d69ce143afed1c18585369df19c9e3e32a3a03286d5c956f236283a` |
| A-S02 README | `c039ab084f811a12b03740cc6e7a86a62348c0c8f9728feccc2bc8944afecd38` |
| A-S02 trust/authority | `7c592e7395424c20c58eb285efb4a3ea1181b2fa3b671a2fd5704a06b6ed146a` |
| A-S02 workflow | `c97d6aadce90ffa5925c3972b1041f2d1e5d4a353aa800f48a2a97efa93b018e` |
| A-S03 closure matrix | `cad0cc255129b3ca47c91d62204b6500c180f359de2a0de13700df1210a71185` |
| A-S03 receipt | `944110d166a262f20c5cabda441fd7c03ff5c462860ac16edb6bf660d06ff0e7` |
| A-S04 source-request register | `7dd91c975997e59e845a4a98aece8600960829013bba3ec42d72f15c06098d30` |
| A-S05 checkpoint | `fe1cba37df30002f422487318ea4cff2102fb4ff9bd5a3e38a96010fca708297` |
| A-S05 desktop receipt | `3adad57cbf4fde77e60012e180ac22a105e044b9129976788ac40a4de0c219a9` |

CHX045 reports 694/749 expected attachment byte representations available, 55 missing/version-uncertain, and 69 empty thought records with no recoverable text. Its final 415 reviewed occurrences were dispositioned while broader claims/shared effects remained unverified. These are inspected report contents, not replayed validation; the units overlap and must not be summed. This narrows an earlier “latest recovery ZIP unverified” gap to a specific inspected checkpoint without declaring full recovery complete.

## Earlier Slack readback evidence

On October 31, the specialist directly read the Stouter workspace connection, four named channels and three Lists. The channel names were career-tally-pmo (`C0CDXFZ48JY`), career-tally-development (`C0CDS5PJDM4`), career-tally-qa (`C0CDTUMLUFL`) and career-tally-revision-updates (`C0CDVMXEF09`). They were public within the workspace and unarchived at that observation.

| Register / source | October 31 observation | What remains unknown |
| --- | --- | --- |
| [Product Backlog](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CDNTG56ER) | Five draft-intake/proposed records; all rows returned | Current contents, exact association with later PRs, accepted product backlog authority |
| [RAID Register](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CDCQXRE0P) | Two open baseline/governance dependencies; all rows returned | Current disposition; no silent closure authorized |
| [Decision Register](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CENHMF6TS) | CT-DEC-001 marked Approved for navigation and source-backed draft intake only | No installation, automation, GitHub import, sprint, owner or date commitments established by that record |
| [PMO Command Center](https://stoutertech.slack.com/docs/T0CDT3KV5EG/F0CDS556U6A) and [draft operations runbook](https://stoutertech.slack.com/docs/T0CDT3KV5EG/F0CENH3F48Y) | Readable navigation/governance sources, reviewed October 31 | Original baseline authority and channel-tab attachments remained unresolved |

The [November 1 PMO report](../07-operations/STOUTER_PMO_RECONCILIATION_REPORT.md) correctly describes its own session as not verifying List contents. The earlier readback supplies a dated observation; it does not establish current synchronization. No Slack writes were performed by the October 31 specialist. GitHub app installation, granted scopes, subscriptions and channel posting rights were not verified. Re-read exact Lists and mappings before any separately approved write; do not send security or private-evidence details to these workspace-public channels.

## Additive migration and decision dispositions

| ID | Proposed treatment | Acceptance / gate |
| --- | --- | --- |
| ADD-01 | Include A-D01–03 in the source-specific governance crosswalk | Identify exact policy text, approval scope and conflicts; preserve November 1 direction approval while resolving exact-version adoption |
| ADD-02 | Retain local prototype/desktop source as separate reuse candidates | Compare exact code/review revisions against CT3/CT4; no bulk copying or inferred stack replacement |
| ADD-03 | Keep recovery archives and private templates outside product Git | Metadata-only reporting; protected evidence migration requires explicit approval |
| ADD-04 | Recover A-U01 standalone routing source | Inspect bytes/version and reconcile routing before adopting undocumented rules |
| ADD-05 | Use earlier Slack readbacks as audit provenance | Fresh readback and verified PR-to-record mappings before any approved synchronization; merged must not imply accepted/deployed |
| ADD-06 | Preserve full primary workflow in detailed requirements | Job Intake → Requirement Review → Title Normalization → Role DNA → Evidence Retrieval → Gap Classification → Evidence Debt → Recommendation → Human Approval. Shorter summaries must not silently drop Title Normalization or review gates |

No original source is declared deprecated or superseded by this addendum. No private evidence, historical code or canonical-policy changes are included. Current operational acceptance, production authentication, live CKD access, restore and deployment remain governed by the later exact-scope checkpoints and separate approval gates.
