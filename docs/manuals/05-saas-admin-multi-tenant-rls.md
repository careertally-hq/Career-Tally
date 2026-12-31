# Volume 05: SaaS Admin — Multi-Tenant RLS & Recovery

**Audience:** Platform administrators operating multi-tenant Career Tally deployments.

---

## 1. Row-Level Security (RLS) Contract
- Every tenant-scoped table under `app.*` and `ops.*` enforces both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
- Policies compare `tenant_id` against `ops.require_tenant_id()`, which raises SQLSTATE `42501` if `app.current_tenant_id` is unset.
- `apps/career-api` executes every authenticated request inside `withTenantTx`, setting `app.current_tenant_id` locally for that transaction only.
- Database app role (`career_tally_app` / `careertally_app`) must **always** remain `NOBYPASSRLS`.

## 2. Migration Governance (`AUTO_MIGRATE`)
Migrations reside sequentially in `migrations/`:
- `0001_extensions_and_functions.sql` through `0007_reconcile_drizzle_and_dispatch.sql`
- `0008_search_preferences.sql` (`app.search_profile`, `app.search_watchlist`, GR-04 check constraint, RLS policies)

Guidelines:
- Keep migrations idempotent and wrapped in `BEGIN; ... COMMIT;`.
- Run `AUTO_MIGRATE=false` in strict production environments where schema changes require change control; run `apps/career-api/src/migrate.mjs` explicitly during deploy windows.
- Always verify RLS test suites against a real PostgreSQL instance by setting `TEST_DATABASE_URL`.

## 3. Backups & Disaster Recovery
- Schedule automated `pg_dump --format=custom` backups with retention checks and offsite encryption.
- Back up Redis ACL config and Bitwarden secret mappings separately (never store secrets inside DB backup buckets).
- Run periodic restore drills into an isolated staging database and verify:
  1. Active migration level (`0008`).
  2. `pgvector` extension version.
  3. All RLS policies enabled and forced.
  4. Cross-tenant isolation test passes (`42501` when unset, `404`/empty on cross-tenant read).

---

Prev: [Volume 04: AI & Node-RED](./04-unraid-operator-ai-and-nodered.md) | Next: [Volume 06: Billing & Gateways](./06-saas-admin-billing-and-gateways.md) | [Docs Hub](../README.md)


---

## Live Baseline Addendum (2026-12-30) — LiteLLM `ct-*` Isolation Cross-Link

In addition to PostgreSQL row-level security (`bypassrls = false`), private Career Tally inference is enforced at the LiteLLM proxy layer: `ct-private`, `ct-embed`, and `ct-rerank` are locked to `fallbacks: []` with zero `ct-*` entries in `content_policy_fallbacks`, `cache_params.mode: default_off`, `turn_off_message_logging: true`, and `refusal_fallback_callback.py` prefix guards. See [04-unraid-operator-ai-and-nodered.md](./04-unraid-operator-ai-and-nodered.md) for the full routing contract.
