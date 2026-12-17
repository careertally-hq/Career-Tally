# Architecture Decision Records (ADRs)

This directory documents the core architectural, infrastructure, and governance decisions behind **Career Tally** and its supporting multi-node AI environment. Each record captures the problem context, rejected alternatives, accepted trade-offs, and explicit revisit triggers.

## Decision Log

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
