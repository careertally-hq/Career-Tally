# CT2-C — Security review and acceptance decision
**Date:** 2026-11-01
**Status:** CT2-C review COMPLETE; isolated prototype checks PASS; full production security acceptance CONDITIONAL / NOT IMPLEMENTED.
**Project Lead:** Governance and product-to-CKD architecture direction approved. No approval to access production CKD or deploy.

## Exact tested code and CI receipts
- Tested commit: `6318f58e0b7090140fcaab8c0b052ca403f3f222`.
- [CT2-C distinct DB identity and RLS workflow 41347519393](https://github.com/Nubbz1992/Career-Tally/actions/runs/41347519393): SUCCESS. Steps: identity-bound negative RLS, distinct authenticated database login checks, forged session settings checks, all succeeded.
- [CT2-B original disposable RLS 41347519503](https://github.com/Nubbz1992/Career-Tally/actions/runs/41347519503): SUCCESS.
- [CT2 synthetic security 41347519441](https://github.com/Nubbz1992/Career-Tally/actions/runs/41347519441): SUCCESS.
- [CKD contract 41347519356](https://github.com/Nubbz1992/Career-Tally/actions/runs/41347519356): SUCCESS.
- [Docs 41347519451](https://github.com/Nubbz1992/Career-Tally/actions/runs/41347519451): SUCCESS.

## Security design exercised
Synthetic login principals `ct2_tenant_a` and `ct2_tenant_b` have distinct in-CI-only passwords and NO BYPASSRLS. Private `principal_scope` mapping resolves `session_user` through a fixed-search-path SECURITY DEFINER function; SELECT-only runtime roles are scoped by the resolved tenant/owner pair. Database RLS uses this function, not client-controlled `ct2.tenant_id` and `ct2.owner_id` GUCs. Test checks that `SET ROLE` by an administrative session cannot impersonate a login, that distinct logins see only their own synthetic claim, that cross-owner/cross-tenant results are hidden, and that spoofed GUCs do not grant another user's claim.
No private CKD records, production service, or host DB accessed.

## Scope and limitations
This is an **isolated database security design proof**, not production authentication. CI passwords are known synthetic constants and must never be used in an environment. A compromised connection using a legitimate principal's DB credentials can impersonate that principal; verify connection-pool identity boundaries. A real authenticated API/identity provider, durable session lifecycle, correct login-role management, audit log immutability, safe data access functions, revocation and exact artifact authorization all remain absent.
This proof does not demonstrate isolation under actual ORM/connection pooling, PostgreSQL migrations for real CKD schemas, real permissions, external-facing routes, attacker-controlled SQL, prompt injection or data exports.

## Security review: risk register
| ID | Severity | Finding | Next stage |
| --- | --- | --- | --- |
| SEC-01 | CRITICAL for live data | No production verified identity provider / session issuance | CT3 architecture then CT4 implementation |
| SEC-02 | CRITICAL for live data | No implemented trustworthy CKD DB access adapter; demo mapping is not integrated with actual historical schema | CT3/CT4 |
| SEC-03 | HIGH | DB credentials and connection pooling must not conflate tenant principals; prove session isolation | CT4 security engineering |
| SEC-04 | HIGH | No persistent, independently authenticated artifact approval or revocation freshness | CT4/CT9 |
| SEC-05 | HIGH | No source confidentiality controls on document generation/export or prompt-injection protection | CT6-CT10 |
| SEC-06 | MEDIUM | CI actions and PostgreSQL image use mutable tags; supply-chain pin/digest review required | CT4/CT11 |
| SEC-07 | HIGH | Independent external security reviewer has not rerun tests | CT11 prior to release |

## QA statement
Same ChatGPT assistant performed a separate review perspective over the CI summaries, source design and checklist; **no distinct autonomous security agent or independent human reviewer** was engaged. GitHub Actions independently executed tests, but CI success is not independent security attestation.

## Gate disposition
CT2-A/B/C intended **synthetic security foundation work** is complete and passed its current executable test scope. The security review is complete, but full security closure remains CONDITIONAL because essential production services are not implemented. CT3 contract and detailed architecture can proceed now using approved directional boundaries. Private CKD integration, release, merge and deployment require later explicit authorization. Do not describe CT2 as production-safe or final.
