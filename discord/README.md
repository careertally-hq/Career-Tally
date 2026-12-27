# Career-Tally-HQ Discord Architecture

This directory contains the sanitized, reproducible blueprint for the **Career-Tally-HQ** Discord community server and its read/gate-safe **Hermes-Agent** bridge.

- **Invite (Placeholder until vanity/permanent invite is provisioned):** `https://discord.gg/career-tally-hq` (configurable via `DISCORD_INVITE_URL`)
- **Non-Negotiable Policy (`GR-04`):** `human_submit_required: true`. Discord commands and bots **never** auto-apply or submit job applications externally.

---

## Contents
- [roles.json](./roles.json) & [ROLES_GUIDE.md](./ROLES_GUIDE.md) — Role hierarchy, least-privilege permissions, and channel access matrix.
- [channels.json](./channels.json) & [CHANNEL_GUIDE.md](./CHANNEL_GUIDE.md) — Categories, text/forum channels, and restricted operator rooms.
- [setup_guide.md](./setup_guide.md) — Step-by-step Discord provisioning checklist (verification level, AutoMod leak filters, forum tags, pinning rules).
- [hermes_integration.md](./hermes_integration.md) & [hermes-discord.example.json](./hermes-discord.example.json) — Zero-leak Hermes-Agent Discord bridge spec and sanitized config template.

## Onboarding Flow
1. New members land in `#welcome` and review `#rules-and-gr04`.
2. After completing Discord's email/rules verification gate, members receive the default **`Job Seeker`** role.
3. Members opt into **`Self-Hoster`**, **`ATS & Resume Reviewer`**, or request **`Beta Tester`** access via pinned onboarding prompts.
4. Maintainers verify bot permissions so **`Hermes Agent`** is scoped strictly to telemetry and Agent Ops channels.

## Zero-Leak & Moderation Rules
- **No PII or Real Resumes:** Redact full names, phone numbers, home addresses, and private employer URLs before posting in community forums.
- **No Secrets or LAN IPs:** AutoMod blocks `sk-*` keys, Bearer tokens, Discord webhook URLs, `bws` tokens, private keys, and private LAN/Tailscale IP ranges.
- **Evidence-First Feedback:** Resume critiques follow **"No Source, No Print"** — suggest sharper framing of verified facts, never fabricated metrics.
- **Human Gate Only:** Requests to bypass `GR-04` or automate unattended submissions are disallowed.

## Related Docs
- [Repository README](../README.md)
- [Documentation Hub](../docs/README.md)
- [Volume 01: End-User Quickstart](../docs/manuals/01-end-user-quickstart.md)
- [Volume 07: MCP & Automation Reference](../docs/manuals/07-mcp-and-automation-reference.md)
