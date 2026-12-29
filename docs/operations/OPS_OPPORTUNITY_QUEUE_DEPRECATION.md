# `ops.opportunity_queue` Deprecation Plan & Baseline Benchmarks (2026-12-28)

> **DO NOT DROP `ops.opportunity_queue` YET.** This document is a draft plan only pending explicit operator sign-off after migrating remaining code references.

---

## 1. Active Reference Audit (2026-12-28)
- `public.career_tally_queue`: **`51` active rows** (RLS forced; primary queue source).
- `ops.opportunity_queue`: **`0` rows** (RLS forced; read-frozen).
- **PorterDojo scripts:**
  - `/mnt/user/AI/Scripts`: `0` references
  - `/mnt/user/AI/Config/hermes/scripts`: `0` references
  - `/mnt/user/appdata/nodered/flows.json`: **`0` SQL references** (line `376` is a harmless JS fallback literal `source: data.source || 'opportunity_queue'`, no DB access)
- **Repository (`C:\Tools\Career-Tally`):**
  - `apps/career-api/src/handlers.mjs`: **`14` references** (lines `492, 496, 538, 545, 574, 873, 1031, 1349, 1358, 1414, 1445, 1524, 1601, 1666`).

### Why References Were NOT Blindly Replaced (Schema / FK Compatibility)
`ops.opportunity_queue` and `public.career_tally_queue` have **different schemas and foreign keys**:
- `ops.opportunity_queue` carries `company_name`, `role_title`, `audit_summary`, `prepped_at`, `submitted_at`, and is joined by `ops.packet_dispatch` (`handlers.mjs:1666`).
- `public.career_tally_queue` stores normalized FKs to `job_posting` (`employer_name`, `advertised_title`) without `audit_summary` / `prepped_at` / `submitted_at`.
- Replacing table names directly would break `POST /v1/queue/import`, `GET /v1/dispatches`, and existing RLS unit tests. Keep `ops.opportunity_queue` read-frozen in Postgres until either (a) rows are backfilled into `ops.opportunity_queue` as the unified v2 queue or (b) `handlers.mjs` is refactored with an explicit schema adapter + FK migration.

## 2. Rollback-Safe Archival SQL (Draft — Do NOT Execute Yet)
Execute only after: (a) all `14` `handlers.mjs` + `1` Node-RED references are migrated cleanly, (b) a verified `pg_dump` backup is taken, and (c) explicit operator approval.

```sql
BEGIN;

-- 1. Verify table is still empty before archiving
DO $$
DECLARE
  cnt integer;
BEGIN
  SELECT count(*) INTO cnt FROM ops.opportunity_queue;
  IF cnt > 0 THEN
    RAISE EXCEPTION 'ABORT: ops.opportunity_queue has % rows', cnt;
  END IF;
END $$;

-- 2. Move to archive schema instead of immediate DROP
CREATE SCHEMA IF NOT EXISTS archive;
ALTER TABLE ops.opportunity_queue SET SCHEMA archive;
ALTER TABLE archive.opportunity_queue RENAME TO opportunity_queue_deprecated_2027;

COMMIT;

-- Rollback if ever needed:
-- ALTER TABLE archive.opportunity_queue_deprecated_2027 RENAME TO opportunity_queue;
-- ALTER TABLE archive.opportunity_queue SET SCHEMA ops;
```

---

## 3. PorterDojo Baseline Benchmarks (2026-12-28, `n=20`)

### Container RSS Memory & CPU (`docker stats --no-stream`)
| Container | CPU % | Mem Usage | Mem % |
| --- | ---: | --- | ---: |
| `career-api` | `0.00%` | **`41.31 MiB`** / `62.67 GiB` | `0.06%` |
| `career-web` | `0.00%` | **`12.53 MiB`** / `62.67 GiB` | `0.02%` |
| `career-postgres` | `0.40%` | `170.4 MiB` / `62.67 GiB` | `0.27%` |
| `career-redis` | `0.36%` | `17.44 MiB` / `768 MiB` | `2.27%` |
| `NodeRed` | `0.00%` | `124 MiB` / `62.67 GiB` | `0.19%` |
| `litellm` | `3.22%` | `887.4 MiB` / `62.67 GiB` | `1.38%` |
| `hermes-agent` | `5.83%` | `1.43 GiB` / `62.67 GiB` | `2.28%` |

### Endpoint Latency
| Endpoint | Codes | p50 | p95 | Min / Max |
| --- | --- | ---: | ---: | --- |
| `GET /healthz` | `[200]` | `0.79 ms` | **`4.05 ms`** | `0.69 / 4.05 ms` |
| `GET /v1/system/sync-status` *(incl. LiteLLM + NodeRed probes)* | `[200]` | `27.21 ms` | **`30.47 ms`** | `25.21 / 30.47 ms` |
| `POST /v1/queue/{missing}/transition` (`GR-04` `403` block) | `[403]` | `0.45 ms` | **`1.17 ms`** | `0.41 / 1.17 ms` |
| `POST /v1/queue/{missing}/transition` (`404` lookup) | `[404]` | `1.79 ms` | **`2.72 ms`** | `1.52 / 2.72 ms` |

### Rust / Axum Recommendation
**NO rewrite warranted.** `career-api` idles at **`41.31 MiB` RSS**, enforces `GR-04` in **`1.17 ms` p95**, and handles DB lookups in **`2.72 ms` p95**. The only endpoint above `5 ms` (`sync-status`, `30.47 ms` p95) is bound by downstream HTTP probes to `litellm` and `NodeRed`. Revisit Rust only if a future CPU-bound PDF/Onyx compiler worker or high-concurrency public multi-tenant MCP gateway demonstrates sustained bottlenecks.
