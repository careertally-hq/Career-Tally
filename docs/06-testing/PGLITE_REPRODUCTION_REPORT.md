# Historical PGlite reproduction — NOT RUN

Source head: f56512c0b834019f6d6395cf1ab27f087a66ad7b (historical draft PR #10). Test package names @electric-sql/pglite 0.3.14, schema.test.mjs. The script emits SQL using scripts/migrate.py and replaces CREATE EXTENSION IF NOT EXISTS pgcrypto; in embedded tests. The historic claim of 45 successful scenarios is not independently reproduced here.

Required isolated procedure: check out exact SHA, inspect npm lockfile and install scripts, run npm ci and npm test without live database connectivity. Capture environment, counts and failures. The absence of a secure local checkout means no SQL PASS claim.
