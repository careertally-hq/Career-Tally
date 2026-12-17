# CT3 — Architecture decision register and CT4 entry gate

**Date:** 2026-11-01. **Disposition:** DRAFT FOR PROJECT LEAD RATIFICATION. Architectural direction is approved; specific implementation decisions below are recommendations only.

## Verified baseline
PR #6 SHA 82b9750ffdd942df64561e19fe3a51af50130f57 passed all six workflows: CT3 contract 41348748133, CT2-C identity 41348748166, CT2-B RLS 41348748162, CT2 synthetic security 41348748067, synthetic CKD contracts 41348748042, documentation quality 41348748058. These checks do **not** validate real authentication, real candidate evidence, production privacy, or any deployed API.

## Proposed implementation decisions (unratified)
| Decision | Proposed v0.3 choice | Rationale | Approval gate |
| --- | --- | --- | --- |
| CT3-D01 Runtime | Node.js LTS service with ESM modules for synthetic MVP | Existing executable tests use Node; avoid new stack without need | Project Lead |
| CT3-D02 API | REST JSON over HTTPS with explicit /v1 paths, default deny | Purpose-bound object access, testable error semantics | Project Lead |
| CT3-D03 Identity | Server-verified identity abstraction; initial synthetic adapter only, no real user auth claim | Avoid committing to a provider without environment/tenant requirements | Provider decision before private data |
| CT3-D04 Persistence | Disposable PostgreSQL for synthetic integration; no production CKD database connection | Reuse verified 17.5 CI strategy | Project Lead before live data |
| CT3-D05 Tenancy | Trusted identity-bound DB role or separately verified DB-mediated scope; RLS defense in depth | Prevent caller GUC spoofing; evaluate pooling at CT4 | Architecture + security acceptance |
| CT3-D06 Evidence | CKD adapter read-only, immutable source refs, orthogonal review states, provenance | Matches historical SQL and governance constraints | Exact schema mapping pending |
| CT3-D07 Artifact approvals | Server-computed exact bytes/manifest/snapshot SHA-256 and durable owner approval ledger | Prevent approval transfer between revisions | CT4/CT9 test acceptance |
| CT3-D08 Workflow | Job intake → requirement review → Role DNA → evidence matrix → gaps/Evidence Debt → recommendation → human-approved artifact | Implements agreed CKD product direction | Already approved as direction |
| CT3-D09 Logging | Minimal security/audit metadata, redact private evidence and credentials | Reduce sensitive data exposure | Security acceptance |
| CT3-D10 Deployment | No deployment selection; GitHub Actions synthetic-only CI | Avoid unapproved self-hosted runtime work | Separate explicit operational approval |

## CT4 executable minimum slice (authorized synthetic development only)
1. Create an isolated draft feature branch stacked on PR #6.
2. Implement a non-networked service handler or test-only API facade; derive principal from a fixture-backed trusted session registry rather than request body.
3. Implement synthetic claim retrieval by tenant+owner; enforce default-deny on unknown principal/claim and cross-tenant request.
4. Introduce immutable draft artifact bytes and a SHA-256 digest computed from actual serialized bytes (not accepted from request) and minimal claim manifest.
5. Write node:test regression cases for authentication boundary spoofing, same/cross tenant, revoked claim, altered artifact bytes and missing approval.
6. Run GitHub Actions; retain results and no private data.
7. Avoid claiming external API/authentication, production-ready RLS, recruiter safety or final security acceptance.

## Non-negotiable CT4 entry and exit
Entry: architecture direction approved; this exact-version implementation register pending ratification; synthetic prototype work may proceed as reversible exploratory development only.
Exit: tested working service boundary and API shape; requirements-to-test trace; authenticated external service, real CKD integration and deployment remain gated. No stacked PR merges or production evidence migration without additional approval.

## Outstanding Project Lead decisions
Ratify specific CT3-D01/D02 runtime/API for MVP, choose identity provider later, approve synthetic PostgreSQL persistence approach, settle exact governance-policy version and historical schema mapping. No unreviewed choice is described as approved by this record.
