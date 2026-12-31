# Volume 03: Unraid / Docker Operator Deployment

**Audience:** Self-hosters and Unraid/Linux operators running the Career Tally Compose stack.

---

## 1. Core Stack Components
| Service | Image / Runtime | Responsibility |
| --- | --- | --- |
| `career-postgres` | `pgvector/pgvector:pg18` | PostgreSQL 18 + `pgvector`, RLS-enforced tenant data (`0001`–`0008`) |
| `career-redis` | `redis:7` | ACL-enforced cache, distributed locks (`lock:intake:<hash>`), rate limits |
| `career-api` | `node:22-alpine` (`USER 10000:10000`) | Sole write path to PostgreSQL, Bearer auth, `/healthz`, `/v1/*` |
| `career-web` | `nginxinc/nginx-unprivileged` (`USER 101:101`) | Obsidian Telemetry SPA, proxies `/healthz`, `/v1/`, `/api/` to `career-api:8000` |
| `nodered` | Node-RED (profile `nodered`) | Webhook orchestration (`/career-tally/*`) |

> **Retired Services:** Do **not** deploy `n8n` or `ChromaDB` on live operator stacks. Both are permanently sunsetted in favor of Node-RED and `pgvector`.

## 2. Secrets Management (`bws` / `*_FILE`)
- Never commit `.env` files, API keys, or plaintext passwords into `/boot` or Git.
- Inject runtime secrets via Bitwarden Secrets Manager (`bws run`) or read-only Docker secret mounts using `*_FILE` env vars:
  - `CAREER_APP_DB_PASSWORD_FILE`
  - `REDIS_PASSWORD_FILE`
  - `CAREER_API_TOKEN_FILE` (or `CAREER_API_TOKENS_FILE` for multi-tenant Bearer tokens)
- Verify `python scripts/secret_guard.py` returns `EXPOSURES=0` before every release.

## 3. PostgreSQL 18 & Redis ACLs
- Mount PG18 data volume at `/var/lib/postgresql` per Compose defaults.
- Run database role `career_tally_app` with `NOBYPASSRLS` (inheriting `careertally_app`).
- Set `maintenance_work_mem = 256MB` for smooth `pgvector` HNSW indexing.
- Enforce Redis ACLs via a mounted `users.acl` file; disable anonymous default access.

## 4. Health & Sync Verification
- `GET /healthz` checks PostgreSQL, `pgvector` version, and Redis connectivity.
- `GET /v1/system/sync-status` (Bearer-authenticated) reports live telemetry across DB migration level, tenant counts, Redis lock count, LiteLLM, Node-RED, and Hermes-Agent runner timestamps.

---

Prev: [Volume 02: Applications & Packets](./02-end-user-applications-and-packets.md) | Next: [Volume 04: AI & Node-RED](./04-unraid-operator-ai-and-nodered.md) | [Docs Hub](../README.md)


---

## Live Baseline Addendum (2026-12-30)

- **Core Service Ports (Operator Reference):**
  - `career-api`: port `3055` (`GR-04` `human_submit_required: true` enforced on all state transitions).
  - `career-web` (`nginx-unprivileged`): port `3051` (proxies `/healthz`, `/v1/`, `/api/`).
  - `searxng`: port `8586` (validated JSON search endpoint).
  - `Obscura v0.3.0` CDP: loopback-only host bind (`127.0.0.1:9222`), internal Docker network reachability with Bearer CDP auth (`OBSCURA_TOKEN_FILE`, `0600` UID/GID `10000:10000`).
- **SSRF Protection:** `POST /v1/jobs/preview-url` rejects private/loopback/internal targets with `422 SSRF_BLOCKED`.
