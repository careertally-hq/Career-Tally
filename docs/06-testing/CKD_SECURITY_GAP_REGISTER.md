# CKD security gap register — 2026-11-01

| ID | Severity | Finding | Evidence | Next verification |
| --- | --- | --- | --- | --- |
| SEC-01 | High | Authenticated command service not implemented in historical PR #10 | PR author scope statement | Define and test identity and least-privilege |
| SEC-02 | High | Tenant isolation not demonstrated | PR scope explicitly deferred | Native PostgreSQL row-level/access tests |
| SEC-03 | High | Private evidence authorization at retrieval not demonstrated | Only proposal-level integration contracts | Denied-access tests with synthetic tenants |
| SEC-04 | Medium | Native pgcrypto behavior unverified | PGlite harness substitution | Staging extension, privilege checks |
| SEC-05 | Medium | Historical SQL secrets and sensitive-content scan incomplete | Full diff not exhaustively reviewed | Locally run secret scanner; manually triage findings |
| SEC-06 | Medium | Dependency pinning and workflow risk | Documentation workflow uses actions/checkout@v4 | Review immutable SHA pin and supply chain |
| SEC-07 | High | Production restore/recovery behavior unverified | No live or disposable restore test | Snapshot and restore rehearsal |

Severity denotes potential impact if exposed as a production capability, not proof of an exploitable flaw.
