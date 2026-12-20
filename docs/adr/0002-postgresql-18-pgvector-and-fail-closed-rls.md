# ADR-0002: PostgreSQL 18 (pgvector) & Fail-Closed Multi-Tenant RLS

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

CareerTally must act as a durable, auditable system of record for verified career evidence, semantic similarity matching, and multi-tester beta isolation without relying on application-layer filtering alone.

## Decision

1. Use **PostgreSQL 18** with the **`pgvector`** extension (`pgvector/pgvector:pg18`) and mount persistent data at `/var/lib/postgresql` per PostgreSQL 18+ container conventions.
2. Enforce **fail-closed Row-Level Security (RLS)** keyed on `app.current_tester_id` (`FORCE ROW LEVEL SECURITY`) across tenant-scoped tables (`job_posting`, `opportunity`, `career_artifact`, `application_attempt`, `career_tally_watchlist`, `career_tally_queue`, `beta_feedback`).
3. Preserve immutable history via database triggers so evidence updates and questionnaire validations never silently erase prior verified claims.

## Consequences

- Queries without an active `tester_id` session context return zero rows by default (fail-closed).
- Semantic search (`pgvector`) and relational integrity live in a single self-hostable database container.
