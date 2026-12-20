# CT2-B PostgreSQL test receipt and CT3 handoff — 2026-11-01

## Tested baseline
- Product PR #5, branch security/ct2-synthetic-authorization.
- Original RLS workflow run 41342774229 FAIL at combined SQL step. Detailed stderr not read; diagnosis of SQL 1/0 conditional assertions was inferred, not proven.
- SQL test assertions revised to explicit PL/pgSQL RAISE EXCEPTION on unexpected privileges at commit e9fe48adcc960fcd65c1469171d9dc367ce3da5f.
- [RLS run 41342843679](https://github.com/Nubbz1992/Career-Tally/actions/runs/41342843679) SUCCESS on that commit.
- [Synthetic contract 41342843621](https://github.com/Nubbz1992/Career-Tally/actions/runs/41342843621) SUCCESS.
- [CT2 synthetic authorization 41342843610](https://github.com/Nubbz1992/Career-Tally/actions/runs/41342843610) SUCCESS.
- [Documentation quality 41342843608](https://github.com/Nubbz1992/Career-Tally/actions/runs/41342843608) SUCCESS.

## Mechanisms tested
Disposable PostgreSQL 17.5, synthetic claims and unprivileged NOLOGIN NOBYPASSRLS runtime roles, SELECT-only grant, ENABLE+FORCE RLS, filtered single-owner read, cross-tenant/owner invisibility, no-scope deny, absent write privileges and BYPASSRLS, transaction-local setting reset. The complete script executed successfully, but the CI summary alone does not expose each assertion's output.

## Critical caveat
current_setting('ct2.tenant_id',true) and ct2.owner_id are controlled in the test by SQL session settings. A malicious session may spoof custom settings. Therefore this test **does not prove an identity-bound tenant barrier**. No actual authentication, trusted claim retrieval, DB-backed owner approval, audited revocation, secure pool reset, independent security review or CKD integration.

## Gate
CT2-B SQL RLS mechanism: PASS for this synthetic test scope. CT2-C independent security acceptance: BLOCKED pending real enforcement design + testing. CT3 specification initiated as proposal in CT3_ARCHITECTURE_RATIFICATION_DRAFT.md. Project Lead approved governance/product-to-CKD direction only; exact implementation and operational authorization pending. Overall CT2 CONDITIONAL. No merges, deployments, real CKD data, self-hosted runtime or Slack changes.
