# CareerTally — Gemini CLI & Antigravity IDE Guide (`GEMINI.md`)

Follow `AGENTS.md` for full architecture and guardrails. This file summarizes Gemini and Antigravity onboarding.

## 10-Minute Setup
1. Bootstrap the local stack with either orchestrator profile (`nodered` or `n8n`):
   - macOS / Linux: `./scripts/bootstrap.sh --mode public --runtime nodered --ai gemini`
   - Windows (PowerShell 7): `pwsh -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Mode public -Runtime nodered -Ai antigravity`
2. Configure your model-agnostic LLM endpoint in `.env` (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`) and connect MCP using `mcp-config.example.json`.
3. Follow `skills/career-tally/SKILL.md` for end-to-end job intake (`POST /career-tally/intake`), packet preparation (`POST /career-tally/prepare`), and deterministic QA (`POST /career-tally/submission-check`).

## Operating Rules for Gemini / Antigravity
- Ground all resume and cover-letter statements strictly in verified evidence.
- Enforce `human_submit_required: true` on every prepared application packet.
- Run `scripts/pdf_print_audit.py` before approving any Reactive Resume Onyx export (zero pipe artifacts, 1-page cover letter bounds).
- Keep repository changes 100% sanitized (synthetic fixtures only, zero secrets or private LAN IPs).
