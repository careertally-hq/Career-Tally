# CareerTally — Universal AI Agent Guide (`AGENTS.md`)

CareerTally is a self-hosted, evidence-grounded job search and application preparation platform backed by PostgreSQL 18, Redis 7, dual-runtime workflow orchestration (Node-RED or n8n), and an authenticated Streamable HTTP MCP proxy.

## Core Architecture
- **Database (`career-postgres`):** PostgreSQL 18 schema (migrations `0001`–`0006` + `0007`) with `tester_id` multi-tenant Row-Level Security (`RLS`), immutable `preserve_history` triggers, and Stage 14a queue tables (`career_tally_watchlist`, `career_tally_queue`, `career_tally_queue_event`).
- **Cache & Locks (`career-redis`):** Redis 7 backing distributed stage locks (`lock:intake:<hash>`, `lock:prepare:<hash>`, `lock:select:<hash>`) and per-tester MCP daily rate limits.
- **Dual-Runtime Orchestration (`--profile nodered` or `--profile n8n`):** 1:1 webhook parity across:
  - `POST /career-tally/intake` (HTTP `202` async split)
  - `POST /career-tally/prepare` (HTTP `202` async split)
  - `POST /career-tally/submission-check` (deterministic pre-filter)
  - `GET /career-tally/queue`
  - `POST /career-tally/select-apply`
  - `POST /career-tally/feedback`
- **MCP Proxy (`mcp-proxy/`):** Streamable HTTP (`/mcp`) and legacy `/sse` endpoints on `http://127.0.0.1:8787` with per-tester Bearer token authentication (`mcp-config.example.json`).

## Non-Negotiable Guardrails
1. **Evidence-Only Claims:** Every resume bullet, metric, or cover-letter claim must trace to verified user evidence. Never fabricate experience, titles, dates, or metrics.
2. **Human-in-the-Loop Submission:** Always enforce `human_submit_required: true`. Never auto-submit job applications without explicit human approval.
3. **Reactive Resume Onyx Print-Audit Gate:** Resumes and cover letters must pass `scripts/pdf_print_audit.py` with zero pipe (`|`) artifacts, strict 1-page cover letter bounds, and valid `packages/contracts/onyx-resume.schema.json` structure.
4. **Sanitization & Secrets Hygiene:** Never commit `.env` files, API keys, private LAN IPs, or personal PII into this repository. Use `.env.example` placeholders and synthetic fixtures only.

## Quickstart (< 10 Minutes)
- **macOS / Linux / Unraid:** `./scripts/bootstrap.sh --mode public --runtime nodered --ai gemini`
- **Windows 11 / WSL2:** `pwsh -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Mode public -Runtime nodered -Ai antigravity`
- See `docs/hosting/` for OS-specific setup and `skills/career-tally/SKILL.md` for portable agent workflows.
