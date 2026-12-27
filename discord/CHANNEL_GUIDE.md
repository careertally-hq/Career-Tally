# Career-Tally-HQ Channel Guide

Machine-readable source: [channels.json](./channels.json).

## 1. Welcome & Rules (Public Read-Only)
- **`#welcome`** — Server map, docs hub pointers, and role onboarding.
- **`#rules-and-gr04`** — Zero-leak policy, no-PII requirement, **"No Source, No Print"**, and **`GR-04` (`human_submit_required: true`)**.
- **`#announcements`** — Beta milestones and roadmap notices.
- **`#releases`** — Tagged GitHub releases and migration notes.

## 2. Community Forums (`Job Seeker`+)
- **`forum: resume-tear-downs`** — Anonymized resume critiques only. First post must confirm PII was scrubbed.
- **`forum: ats-and-targeting`** — Search Preferences, ATS portals, and keyword calibration.
- **`forum: interview-prep`** — STAR stories, debriefs, and evidence-grounded talking points.
- **`forum: self-host-troubleshooting`** — Docker Compose, Unraid, PG18/`pgvector`, Redis ACLs, Node-RED, and MCP support.

## 3. Product & Telemetry
- **`#beta-feedback`** — Write-enabled for `Beta Tester`, `Operator`, and `Core Maintainer`.
- **`#feature-requests`** — Structured enhancement proposals respecting `GR-04`.
- **`#sync-status-digests`** — **Read-only** for members; **`Hermes Agent`** posts redacted summary digests from `GET /v1/system/sync-status` (zero raw secrets or LAN IPs).

## 4. Agent Ops (Restricted: `Core Maintainer`, `Operator`, `Hermes Agent`)
- **`#hermes-commands`** — Allowlisted read/draft slash commands (`/sync-status`, `/queue-digest`, `/packet-draft`, `/doc-lookup`).
- **`#queue-approvals`** — Explicit **3-Check Human Gate** notifications. Operators approve draft readiness here; final employer portal submission always stays human-executed.
