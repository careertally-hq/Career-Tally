# Career Tally Documentation Hub

Welcome to the canonical documentation hub for **Career Tally** (public engine, AGPL-3.0).

## Blueprint & API Contract
- **[Blueprint & Full-Deploy Roadmap](./architecture/BLUEPRINT_AND_ROADMAP.md)** — SaaS tiers, Cloudflare Hybrid Edge, dual AI gateway routing (`OpenGateway` target primary pending Phase 0 / `OpenRouter` hot failover), `IF -> THEN -> THIS` prompt system, and post-beta UI/UX roadmap.
- **[API Contract](./API_CONTRACT.md)** — Complete endpoint reference including `/healthz`, `/v1/system/sync-status`, `/v1/search-preferences*`, `/demo`, and `/security`.

## 7-Volume Manual Suite
1. [Volume 01: End-User Quickstart](./manuals/01-end-user-quickstart.md) — Onboarding, Evidence Vault, Search Preferences, 3-Check Human Gate.
2. [Volume 02: Applications & Prepared Packets](./manuals/02-end-user-applications-and-packets.md) — Queue, Select-Apply, Onyx PDF resumes, cover letters, interview prep.
3. [Volume 03: Unraid Operator Deployment](./manuals/03-unraid-operator-deployment.md) — Docker Compose, PostgreSQL 18 + `pgvector`, Redis ACLs, `bws` secrets.
4. [Volume 04: Unraid Operator AI & Node-RED](./manuals/04-unraid-operator-ai-and-nodered.md) — LiteLLM, LlamaRouter, ResourceGuard, Hermes-Agent 8 AM / 2 AM runners, Node-RED.
5. [Volume 05: SaaS Admin Multi-Tenant RLS](./manuals/05-saas-admin-multi-tenant-rls.md) — RLS policies, tenant isolation, `AUTO_MIGRATE`, backups/recovery.
6. [Volume 06: SaaS Admin Billing & Gateways](./manuals/06-saas-admin-billing-and-gateways.md) — OpenGateway/OpenRouter failover, credit metering, Cloudflare Edge.
7. [Volume 07: MCP & Automation Reference](./manuals/07-mcp-and-automation-reference.md) — Streamable HTTP `/mcp`, `/v1/search-preferences*`, `capture-demos.ts`, CI gates.

## Additional References
- **[Community & Discord (`Career-Tally-HQ`)](../discord/README.md)** — Server blueprint, roles/channels JSON, AutoMod rules, and zero-leak Hermes-Agent bridge spec. Invite placeholder (`DISCORD_INVITE_URL`): `https://discord.gg/career-tally-hq`
- [Historical Start-Here Index](./00-start-here/README.md)
- [Hosting Guides](./hosting/LINUX_UNRAID.md) | [macOS](./hosting/MACOS.md) | [Windows / WSL2](./hosting/WINDOWS_WSL2.md)
- [Architecture Decision Records](./adr/README.md)
