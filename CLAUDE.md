# CareerTally — Claude Code & Claude Desktop Guide (`CLAUDE.md`)

Follow `AGENTS.md` for full architecture and guardrails. This file summarizes Claude-specific onboarding.

## 10-Minute Setup
1. Verify and run the bootstrap script for your OS:
   - macOS / Linux: `(cd scripts && sha256sum -c bootstrap.sh.sha256) && ./scripts/bootstrap.sh --runtime nodered --ai claude`
   - Windows (PowerShell 7): `pwsh -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -Runtime nodered -Ai claude`
2. Connect Claude via MCP using `mcp-config.example.json` (Streamable HTTP `/mcp` at `http://127.0.0.1:8787/mcp` with your `Authorization: Bearer <token>` header).
3. Load `skills/career-tally/SKILL.md` when running intake, gap audits, resume tailoring, or submission checks.

## Operating Rules for Claude
- Never fabricate career evidence; ground every claim in verified database or user-provided records.
- Always preserve `human_submit_required: true` on all apply packets and queue transitions.
- Validate all Onyx resume JSON and cover letter outputs against `scripts/pdf_print_audit.py` (zero pipe characters, 1-page cover letter limit).
- Keep all edits sanitized: zero hardcoded private LAN IPs, zero real tokens, LF line endings for shell/SQL/YAML files.
