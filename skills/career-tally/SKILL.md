---
name: career-tally
description: End-to-end evidence-grounded job intake, gap audit, Onyx resume/cover-letter preparation, and submission-check workflow for CareerTally via MCP or webhooks.
---

# CareerTally Portable Agent Skill

Use this skill when operating a local or beta CareerTally stack (`--profile nodered` or `--profile n8n`) via the Streamable HTTP MCP proxy (`/mcp`) or direct webhooks.

## Workflow Stages
1. **Job Intake (`career_tally_intake` / `POST /career-tally/intake`):** Submit a job URL or job description text. Expect HTTP `202 Accepted` with a correlation/lock ID (`lock:intake:<hash>`).
2. **Queue Review (`career_tally_status` / `GET /career-tally/queue`):** Inspect audited roles and gap scores. Never auto-advance without user selection.
3. **Human Queue Promotion (`POST /career-tally/select-apply`):** Promote only user-approved roles to `queued_for_apply`.
4. **Packet Preparation (`career_tally_prepare` / `POST /career-tally/prepare`):** Generate evidence-grounded Onyx resume JSON and 1-page cover letter Markdown with `human_submit_required: true`.
5. **Deterministic Print & Submission Check (`career_tally_check` / `POST /career-tally/submission-check`):** Run `scripts/pdf_print_audit.py` to block pipe (`|`) artifacts, overflow, or missing evidence citations.
6. **Beta Feedback (`career_tally_feedback` / `POST /career-tally/feedback`):** Log structured tester feedback scoped by `tester_id`.

## Hard Safety Rules
- Never fabricate claims or bypass `human_submit_required: true`.
- Never expose Bearer tokens, API keys, or private LAN IPs in logs or commits.
