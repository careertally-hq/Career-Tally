# CT1 — baseline and source reconciliation checkpoint

**Execution date:** 2026-11-01
**Status:** CONDITIONAL — CT1 source inventory complete for known branches/PRs; authoritative governance adoption and historical recovery gaps remain unresolved. CT2 may begin read-only design/security review, but must not connect production CKD evidence.

## Live PR status

| Repository | PR | Base | Head SHA | GitHub state |
| --- | --- | --- | --- | --- |
| Career-Tally | 1 | main | bca395da72957fbfc9a4d2b868ca8aee9651f160 | open, draft, mergeable |
| Career-Tally | 2 | docs/recovery-reconciliation-2026-11-01 | b5362d993fea0a1fd603c908a698b7fe18993f5f | open, draft, mergeable |
| Career-Tally | 3 | governance/increment-02-contracts | ed326277457de6a0a9ee8fe6a49066ea78b8e042 | open, draft, mergeable |
| Career-Tally | 4 | audit/increment-02-1-acceptance | 7b8cf09696cb2527ee358717a6bb66abcc4854e4 | open, draft, mergeable at checkpoint |
| Career-Intelligence-Platform | 10 | main | f56512c0b834019f6d6395cf1ab27f087a66ad7b | open, draft, mergeable |
| Career-Intelligence-Platform | 11 | rebaseline/product-governance-db-2026-09-18 | ba97ca586933db0ff51ec0ade9948a3d84eaee08 | open, draft, mergeable |

## Reproduced test receipts (GitHub)
- Product docs quality 41315636935 SUCCESS; synthetic contract 41315636964 SUCCESS (PR #4 tested SHA 7b8cf0...).
- Historical PGlite run 41320190255 SUCCESS, historical native PostgreSQL run 41320190165 SUCCESS (PR #11 tested SHA ba97ca...). These are isolated CI results, **not** production integration or security acceptance.
- Earlier native PostgreSQL failure was corrected in test workflow; see historical PR #11 receipts.

## Source authority
- Career-Tally main: only original Git scaffolding at baseline; app not implemented.
- Historical CKD main: evidence-first ADR-001 and public/private separation ADR-002 historically accepted. GitHub branch visibility does not inherit ADR acceptance as permission.
- Historical PR #10: September rebaseline, schema migrations, governance and application history; **DRAFT / UNMERGED**, not canonical by merge.
- Historical PR #11: isolated verification workflows, testing evidence; **DRAFT / UNMERGED**.
- Product PR #2 ADR-003 and integration contract: **PROPOSED**. PR #4 synthetic validator only demonstrates sample validation rules, not authenticated object authorization.
- Current owner-approved source/decision register may override historic branches but has not been fully retrieved.

## Decision and conflict register
- CT1-D01 (HIGH): Determine whether proposed September historical governance supersedes historical accepted ADRs; do not promote draft PR #10 to adopted policy automatically. OWNER GOVERNANCE DECISION.
- CT1-D02 (HIGH): Define product-to-CKD boundary and approve ADR-003 with per-object authorization and evidence lineage. ARCHITECTURE/GOVERNANCE DECISION.
- CT1-D03 (HIGH): Production authentication, tenant isolation, revocation and private-evidence source access are not demonstrated by SQL or synthetic booleans. CT2 IMPLEMENTATION / SECURITY.
- CT1-D04 (MEDIUM): Historical ADR-002 public/private design vs current product repo PRIVATE; preserve private, any visibility change separately approved.
- CT1-D05 (MEDIUM): Archive exports, inaccessible Notion evidence, historical branch full audit, self-hosted runtime runtime and Slack PMO List readbacks remain incomplete; do not infer recovery.
- CT1-D06 (MEDIUM): Existing PR stack has owner merge approval outstanding. PR #1→#2→#3→#4 and historical #10→#11. Do not merge without sign-off.

## Migration disposition
- Reuse historical migrations as candidate technical source; all five verified in disposable CI. Do not duplicate or copy into product until data ownership decided.
- Reuse sample contract tests as synthetic guardrails, not a live CKD policy gateway.
- Private templates, production records, historic archive remain unmigrated, excluded until explicit approval.
- Compose example and old stack proposals are not operational state.

## CT1 role separation and QA
PMO-02: repository baseline; DOC-01: source index and disposition; GOV-01: policy gaps; ENG-01: contract boundary; QA-02: independent *review perspective by same assistant*, not an independent human or separate agent. No subagents executed. Only live GitHub metadata and CI conclusions verified in this stage; no new database tests run.

## CT1 acceptance decision
PASS: known PR branch dependency and current GitHub state; recorded tests and boundaries; proposed migration disposition.
BLOCKED: final policy authority, complete historical recovery and full independent security assessment.
**Overall CT1: CONDITIONAL.** CT2 may proceed with synthetic threat modeling and contract hardening; private CKD integration and owner-policy promotion blocked.

## Protected operations
No main branch merges, historical migration writes, server actions, private CKD record access, Slack publication or permission changes.
