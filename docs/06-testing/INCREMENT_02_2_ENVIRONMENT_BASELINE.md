# Increment 02.2 environment baseline — 2026-11-01

Current execution: connected GitHub read/write actions; no authenticated local checkout in this session. Historical exact source head f56512c0b834019f6d6395cf1ab27f087a66ad7b. Test harness and migrator read: database/tests/schema.test.mjs, package.json, scripts/migrate.py, migration 0002. Package specifies @electric-sql/pglite 0.3.14. The migrator generates SQL and invokes psql only with explicit --apply and --expected-database.

This workstream develops dependency-free **product contract** tests on a review-only GitHub branch; historical SQL tests require isolated execution in a suitable workspace. No production DB, Unraid, private CKD evidence or personal source records were connected for test execution.

Node/Python/native PostgreSQL versions and actual historical PGlite reproduction are NOT VERIFIED in this GitHub-only execution environment.
