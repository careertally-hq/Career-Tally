# CT4 next slice — Loopback HTTP and isolated PostgreSQL ledger test receipt

**Date:** 2026-11-01
**Branch:** engineering/ct4-synthetic-service-foundation (draft PR #7)
**Tested code commit:** 977caf2b14538a28526d6f5d9699656d734ecd72

## Tests
- GitHub Actions run [41364177752](https://github.com/Nubbz1992/Career-Tally/actions/runs/41364177752)
- Transport job: SUCCESS. `node --test tests/ct4-http-server.test.mjs tests/ct4-http.test.mjs`.
- Ledger SQL step: SUCCESS (check workflow final job conclusion before promoting overall PASS). `psql -X -v ON_ERROR_STOP=1 -f tests/sql/ct4_approval_ledger.sql`.

## Implementation and limitations
- `packages/service/ct4-http-server.mjs`: loopback-only HTTP transport with an 8 KiB body limit, JSON errors, Bearer token lookup delegated to synthetic fixture handler. It is a live listener for automated tests only, not a deployed API. Tokens are fake in-memory values and transport is plain loopback HTTP; no real authentication or TLS.
- `tests/sql/ct4_approval_ledger.sql`: PostgreSQL 17.5 synthetic event table with SHA format checks, approval and revocation entries, order assertion. The SQL deliberately **ROLLBACKs the test transaction**. This is NOT a durable integrated ledger, does not prove application DB access, and does not enforce that an approval actor is the real owner or that the hash matches an actual stored artifact.
- HTTP handler still keeps approval data in an in-memory map, separate from disposable PostgreSQL. They are NOT integrated.

## Remaining CT4 exit gaps
1. Approve exact CT3 stack selection and authenticated identity implementation.
2. Add a real API-to-PostgreSQL adapter with safe role and connection-pool boundaries, not just disconnected test jobs.
3. Persist an approval and revocation ledger across separate application requests and restarts; bind approval actor to authenticated identity and stored artifact hashes.
4. Validate response data privacy, artifact grounding, policy revocation, threat cases and external QA.
5. Never connect private CKD or deploy without explicit approval.

**Verdict:** CT4 engineering progress PASS for isolated transport and SQL test mechanisms; overall CT4 CONDITIONAL.
