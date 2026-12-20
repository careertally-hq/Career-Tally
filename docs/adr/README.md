# Architecture Decision Records (ADRs)

This directory documents the core architectural, infrastructure, and governance decisions behind **CareerTally** so contributors and self-hosters understand *why* the system is structured the way it is.

## Core Architecture ADRs

| ADR | Title | Status | Date |
| :--- | :--- | :--- | :--- |
| [ADR-0001](./0001-private-first-dual-repo-boundary.md) | Private-First Dual-Repository Boundary | Accepted | 2026-12-19 |
| [ADR-0002](./0002-postgresql-18-pgvector-and-fail-closed-rls.md) | PostgreSQL 18 (`pgvector`) & Fail-Closed Multi-Tenant RLS | Accepted | 2026-12-19 |
| [ADR-0003](./0003-osi-core-nodered-and-separate-n8n-companion.md) | OSI-Permissive Core (Node-RED) & Separate n8n Companion | Accepted | 2026-12-19 |
| [ADR-0004](./0004-reactive-resume-onyx-template-and-print-audit-gate.md) | Reactive Resume Onyx Inspiration & Deterministic Print-Audit Gate | Accepted | 2026-12-19 |
| [ADR-0005](./0005-model-agnostic-ai-and-streamable-mcp-proxy.md) | Model-Agnostic AI Routing & Streamable HTTP MCP Proxy | Accepted | 2026-12-19 |

## Multi-Node Infrastructure & Governance ADRs

| ID | Title | Status | Scope | Key Trade-off |
| :--- | :--- | :--- | :--- | :--- |
| [ADR-001](./ADR-001-hybrid-multi-node-llm-routing.md) | Hybrid Multi-Node LLM Routing via LiteLLM | Accepted | AI Infrastructure & Inference | Cost control, privacy, and gateway observability vs. multi-hop routing and local VRAM management overhead. |
| [ADR-002](./ADR-002-unraid-docker-compose-vs-proxmox.md) | Unraid + Docker Compose vs. Proxmox VMs + VLANs | Accepted | Host Virtualization & Networking | High compute density and declarative portability vs. shared host kernel and `br0`/bridge routing nuances. |
| [ADR-003](./ADR-003-bitwarden-secrets-manager.md) | Bitwarden Secrets Manager (`bws`) vs. 1Password / `.env` | Accepted | Secrets & Credential Injection | Centralized rotation and zero plaintext `.env` sprawl vs. external API dependency on fresh container starts. |
| [ADR-004](./ADR-004-career-tally-data-layer.md) | Career Tally Data Layer (PostgreSQL 18 + `pgvector` + RLS + Redis) | Accepted | Persistence, Search & Security | Unified ACID transactions and DB-enforced isolation vs. index tuning and disciplined RLS session handling. |
| [ADR-005](./ADR-005-remote-agent-access-hermes-omher.md) | Remote Agent Access (Hermes-Agent + Omher.app over Tailscale/SSH) | Accepted (Tech Debt Logged) | Orchestration & Transport Security | Single source of truth (no split-brain state) and zero public ports vs. SSH/ACP bridge and TTY edge cases. |
| [ADR-006](./ADR-006-multi-agent-governance-model.md) | Multi-Agent Governance Model (Human Gates + Security Ops Veto) | Accepted | Agent Governance & PMO Oversight | Strong blast-radius protection and auditability vs. deliberate friction on routine changes. |

## Maintenance Rules

- **Immutable History:** Never overwrite an accepted ADR when architecture changes. Create a new ADR and update the previous record's status to `Superseded by ADR-XXX`.
- **Tech Debt Tracking:** Temporary workarounds or bridge scripts must be explicitly flagged in the relevant ADR's *Consequences & Trade-offs* section until retired.
- **Status Legend:** `Accepted` (active standard) | `Accepted (Tech Debt Logged)` (active with known cleanup items) | `Superseded` (replaced by a newer ADR) | `Deprecated` (retired without replacement).
