# Volume 07: MCP & Automation Reference

**Audience:** Developers, AI agent integrators, and release engineers.

---

## 1. Streamable HTTP MCP Proxy
- **Primary Endpoint:** `POST /mcp` (Streamable HTTP)
- **Legacy Endpoint:** `GET /sse`
- **Authentication:** Per-tester Bearer token (`mcp-config.example.json`), rate-limited daily via Redis.
- All tool mutations route through `apps/career-api` and respect `human_submit_required: true`.

## 2. Search Preferences Endpoints (`/v1/search-preferences*`)
All 5 endpoints require Bearer auth and execute inside `withTenantTx`:
- `GET /v1/search-preferences` — Fetch active profile (or default synthesis) + watchlist.
- `PUT /v1/search-preferences` — Validate (`422` on GR-04/bounds violations), upsert `app.search_profile`, publish `career:search_prefs:updated` on Redis.
- `POST /v1/search-preferences/watchlist` — Upsert company entry in `app.search_watchlist`.
- `DELETE /v1/search-preferences/watchlist/:companyKey` — Delete tenant-owned entry by slug (`404` on cross-tenant/missing).
- `POST /v1/search-preferences/preview-queries` — Generate dry-run search queries without executing external requests.

See [API Contract](../API_CONTRACT.md) for full schemas and status codes.

## 3. Private Material Sync Script
Use `scripts/sync_private_materials.mjs` to ingest offline resumes, cover letters, and recent applications strictly through `career-api` (zero direct DB bypass):
```bash
node scripts/sync_private_materials.mjs --source-dir ./path/to/export --dry-run
```
Remove `--dry-run` once the preview looks clean and `CAREER_API_URL` + `CAREER_API_TOKEN` are set.

## 4. Demo Captures & Docs Freshness CI
- `scripts/capture-demos.ts` seeds `sessionStorage.setItem('career_tally_token', process.env.CAREER_TALLY_DEMO_TOKEN)` via `page.addInitScript` and captures core Obsidian Telemetry views (including **Search Preferences** and **AI & Docker Sync Status**).
- `scripts/run-4stage-doc-update.ps1` bundles git diff, demo manifest, impacted docs, and 7-volume manual checks for release reviews.
- `.github/workflows/docs-freshness.yml` and `python scripts/secret_guard.py` gate documentation and secret hygiene in CI.

## 5. Community & Hermes-Agent Discord Bridge (`Career-Tally-HQ`)
- **Blueprint & AutoMod Rules:** [discord/README.md](../../discord/README.md) (`DISCORD_INVITE_URL`, placeholder `https://discord.gg/career-tally-hq`)
- **Bridge Spec & Allowlisted Commands:** [discord/hermes_integration.md](../../discord/hermes_integration.md) (`/sync-status`, `/queue-digest`, `/packet-draft`, `/doc-lookup`) — zero secrets, `GR-04: human_submit_required: true`.
- **Sanitized Config Template:** [discord/hermes-discord.example.json](../../discord/hermes-discord.example.json)

---

Prev: [Volume 06: Billing & Gateways](./06-saas-admin-billing-and-gateways.md) | [Docs Hub](../README.md)


---

## Live Baseline Addendum (2026-12-30)

- **Hermes Scheduled Pipelines:**
  - `8 AM` discovery/audit: `career_tally_search_audit_8am.py`
  - `2 AM` apply prep (GR-04 gated, zero unattended submit): `career_tally_apply_runner_2am.py`
  - `hermes-webui` operates read-only for Career Tally observability.
- **URL Validation (`career_tally_common.py` — `query_searxng()`):**
  - Strictly validates `urlparse(raw_url)` requires `scheme in ("http", "https")` and non-empty `netloc`; rejects relative redirect paths (e.g., `/go/v1/...`) and hostless malformed URLs (`http:///go/v1/...`).
  - Logs query errors explicitly instead of silently swallowing exceptions.
- **Skills Inventory:** `6` symlinked Career Tally skills + `3` curated OMH skills active in the `career-tally` Hermes profile.
