# Volume 04: Unraid Operator — AI Routing & Node-RED

**Audience:** Operators managing local GPU inference, LiteLLM, Hermes-Agent runners, and Node-RED flows.

---

## 1. Local-Only AI Routing (`LiteLLM -> LlamaRouter`)
- Configure `ct-private` (reasoning/extraction) and `ct-embed` (`768`-dim embeddings) in LiteLLM pointing to your local `LlamaRouter` endpoint.
- Enforce `no-log: true` and empty fallback lists (`ct-private: []`) so private tenant evidence never leaks to cloud providers.
- On shared gaming/workstation GPUs, coordinate VRAM availability through `ResourceGuard` before firing heavy batch preparation jobs.

## 2. Hermes-Agent Scheduled Runners
- **8:00 AM Search Runner:** Reads tenant `app.search_profile` and `app.search_watchlist` via `career-api`, executes dry-run/filtered job discovery, and submits candidate URLs to `POST /career-tally/intake`.
- **2:00 AM Apply Prep Runner:** Picks approved queued opportunities and triggers packet preparation (`human_submit_required: true`). Never submits applications unattended.
- Runner execution timestamps are surfaced via `GET /v1/system/sync-status` on `career-web`.

## 3. Node-RED Orchestration (`orchestration/nodered/flows.json`)
Key webhook endpoints:
- `POST /career-tally/intake` (HTTP `202` async intake)
- `POST /career-tally/prepare` (HTTP `202` async packet preparation)
- `POST /career-tally/submission-check` (deterministic GR-04 pre-filter)
- `GET /career-tally/queue`
- `POST /career-tally/select-apply` (wires `action === 'queue'` straight to `POST http://127.0.0.1:1880/career-tally/prepare` with `msg.requestTimeout = 300000` and `human_submit_required: true`)
- `POST /career-tally/feedback`

### Durable Persistence Rule
- Replace volatile in-memory `flow.get('jobs_store')` and `flow.get('intake_locks')` with durable `career-api` calls backed by `career-postgres` and Redis locks (`lock:intake:<hash>`).

---

Prev: [Volume 03: Deployment](./03-unraid-operator-deployment.md) | Next: [Volume 05: Multi-Tenant RLS](./05-saas-admin-multi-tenant-rls.md) | [Docs Hub](../README.md)
