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


---

## Live Baseline Addendum (2026-12-30)

- **LiteLLM Privacy & Callback Hardening:**
  - `litellm_settings.cache_params.mode: default_off` and `turn_off_message_logging: true`.
  - `router_settings.fallbacks`: `ct-private: []`, `ct-embed: []`, `ct-rerank: []`.
  - Zero `ct-*` routes appear in `content_policy_fallbacks`.
  - `refusal_fallback_callback.py` enforces `model_group` + `ct-` prefix isolation.
  - `local-magnitude-moe` is permanently sunsetted and must not be re-added.
- **Hermes Profile Alignment:**
  - `career-tally` profile: `context_length: 65536`, `compression.threshold: 0.4` (triggers at ~26.2K tokens under `ct-private`'s 32K context window), `auxiliary.{compression,approval}` strictly pinned to local `ct-private` (`LITELLM_KEY_CT_PRIVATE`, zero cloud fallbacks).
  - Non-CT ops profiles (`default`, `arrodes`, `dev-lead`, `dip-dip`, `family-ops`, `infra-lab`, `pmo-office`, `secops`): `auxiliary.{compression,approval}` use non-thinking `og-ergo` (`LITELLM_KEY_OPS`) to avoid reasoning-token truncation (`finish_reason=length`).
