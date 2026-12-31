# Career Tally API Contract

**Sole Write Path:** `apps/career-api`
**Authentication:** Fail-closed Bearer token (`Authorization: Bearer <token>`), except `GET /healthz`.
**Tenant Isolation:** Every authenticated query runs inside `withTenantTx` with `app.current_tenant_id` enforced by `FORCE ROW LEVEL SECURITY` (`ops.require_tenant_id()`).
**Human Gate (GR-04):** Mutations attempting `human_submit_required: false` return HTTP `422`.

---

## 1. System & Telemetry

### `GET /healthz`
- Public liveness/readiness probe (`GET`-only; other methods return `405`).
- Returns status for `postgres`, `pgvector` version, `redis`, `human_submit_required: true`, and active migration level (`0008`).

### `GET /v1/system/sync-status`
- Bearer-authenticated live telemetry endpoint powering the `career-web` **AI & Docker Sync Status** banner/drawer.
- Reports:
  - `postgres`: status, `pgvector` version, active migration level (`0008`), tenant counts (`applications`, `career_artifact`, `opportunity_queue`, `legacy_queue` fallback when `opportunity_queue` is empty, `synthetic_artifacts`, `search_profile`, `search_watchlist`).
  - `redis`: status and active intake lock count (`lock:intake:*`).
  - `litellm`: reachability for `ct-private` and `ct-embed`.
  - `nodered`: webhook health probe for queue/prepare endpoints.
  - `hermes`: last `8 AM` search runner and `2 AM` apply runner timestamps (plus `cron_source`: `hermes_jobs_json` when optional read-only `HERMES_CRON_JOBS_FILE` is mounted, `postgres_queue` from `ops.opportunity_queue` / `public.career_tally_queue` fallback, or `none`).

---

## 2. Search Preferences (`migrations/0008_search_preferences.sql`)

> **Schema Freeze Note (2026-12-28):** Core CKD tables (`claim`, `experience`, `job_posting`) live in `public`; no separate `ckd` schema is created by migrations `0001`–`0008` (`ckd` schema intentionally retired). Active queue rows reside in `public.career_tally_queue` (`51` live rows, RLS forced); `ops.opportunity_queue` (`0` rows, RLS forced) is kept read-frozen until post-beta cleanup (`2027-01-12`).

Backends: `app.search_profile` (with `CHECK (human_submit_required = TRUE)`) and `app.search_watchlist` (`UNIQUE (tenant_id, company_key)`). Both enforce `ENABLE` + `FORCE ROW LEVEL SECURITY`.

| Method | Path | Purpose | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/v1/search-preferences` | Return tenant search profile (synthesizes defaults if unset) and watchlist rows | `200`, `401` |
| `PUT` | `/v1/search-preferences` | Validate and upsert `app.search_profile`; publishes Redis event `career:search_prefs:updated` | `200`, `401`, `422` |
| `POST` | `/v1/search-preferences/watchlist` | Validate and upsert company entry in `app.search_watchlist` | `200`/`201`, `401`, `422` |
| `DELETE` | `/v1/search-preferences/watchlist/:companyKey` | Delete tenant-owned watchlist entry by slug (cross-tenant returns `404`) | `200`, `401`, `404` |
| `POST` | `/v1/search-preferences/preview-queries` | Return dry-run search query preview derived from current preferences and watchlist | `200`, `401`, `422` |

### Key Validation Rules (`422 Unprocessable Entity`)
- `human_submit_required` must be `true`.
- `work_mode` must be valid; `hybrid` or `onsite` requires `home_city` or `home_postal_code`.
- `target_titles` must be non-empty.
- `enabled_portals` must be a subset of `ALLOWED_PORTALS`.
- Numeric bounds enforced on commute minutes, search radius, minimum fit score, and non-negative nullable salary floors.

---

## 2a. Queue Transition Guards (`POST /v1/queue/:id/transition`)

Backwards-compatible with Node-RED (`{ to_state, actor, note, human_confirmed }`). Also accepts optional circuit-breaker fields (`CT-04`):
- `human_submit_required: false` or `auto_submit: true` → HTTP `422` (`GR04_VIOLATION`, `human_submit_required: true`).
- `loop_count` (integer `0..3`) outside bounds → HTTP `422` (`LOOP_CAP_EXCEEDED`).
- `evidence_atom_ids` empty → HTTP `422` (`PROVENANCE_REQUIRED`).
- `evidence_atom_ids` containing IDs absent from `verified_atom_ids` → HTTP `422` (`UNVERIFIED_EVIDENCE_ATOM`).
- `to_state: "submitted"` without `human_confirmed: true` → HTTP `403` (`HUMAN_CONFIRMATION_REQUIRED`).

LLM Stage A/B/C JSON validation is provided by `apps/career-api/src/llm_response_guard.py` (`STAGE_REQUIRED_FIELDS`, fence stripping, capped exponential retries failing closed to `needs_review`).

---

## 3. Sandbox & Security Routes (Public Beta / Marketing Site)

> Note: `/demo` and `/security` are public marketing/beta-site routes served separately from the Bearer-gated `career-web` operator SPA (`apps/career-web/src/App.jsx`).

### `/demo`
- Locked strictly to the synthetic **Jordan Vance** sandbox workspace.
- Contains zero real PII, resumes, or external credentials.

### `/security`
- Documents the fail-closed RLS model, GR-04 Human Gate, secret hygiene (`scripts/secret_guard.py`), and AI gateway posture:
  - **Local-only:** `ct-private` & `ct-embed` via `LiteLLM -> LlamaRouter` (`no-log: true`, zero external fallbacks).
  - **Cloud gateway:** `OpenGateway` (target primary, **pending Phase 0 confirmation**) with `OpenRouter` as **hot failover**.

---

## 4. Orchestration & Queue Webhooks
- `POST /career-tally/intake` (HTTP `202` async split)
- `POST /career-tally/prepare` (HTTP `202` async split; requires `human_submit_required: true`)
- `POST /career-tally/submission-check` (deterministic GR-04 pre-filter)
- `GET /career-tally/queue`
- `POST /career-tally/select-apply` (wires `action === 'queue'` to immediate `prepare`)
- `POST /career-tally/feedback`

---

See also: [Blueprint & Full-Deploy Roadmap](./architecture/BLUEPRINT_AND_ROADMAP.md) | [7-Volume Manual Suite](./README.md)


---

## Live Baseline Addendum (2026-12-30) — `Obscura v0.3.0` CDP & SSRF Contract

- **`POST /v1/jobs/preview-url`:**
  - Enforces SSRF host blocking: private, loopback, link-local, and internal hostnames return **`422 SSRF_BLOCKED`** with `human_submit_required: true`.
  - When `OBSCURA_TOKEN_FILE` (or `OBSCURA_CDP_TOKEN`) is configured (`feat/obscura-cdp-auth-adapter`, commit `cccb880`), `career-api` authenticates via `Authorization: Bearer <token>` and falls back from HTTP `/fetch` to the read-only CDP WebSocket adapter (`obscura-cdp.mjs`) for `Obscura v0.3.0` compatibility.
  - Fails closed to caller-supplied `jd_text` if the browser target is unreachable, auth-denied, or gated by CAPTCHA/2FA (never bypasses anti-bot or login walls).
