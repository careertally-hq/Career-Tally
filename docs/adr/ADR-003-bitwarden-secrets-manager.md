# ADR-003: Bitwarden Secrets Manager (`bws`) vs. 1Password / Plaintext `.env` Files

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** Secrets Management & Credential Injection (primary-host, workstation, Career Tally)

## Context
Our multi-node stack manages API keys, database credentials, Redis ACLs, and gateway tokens across multiple Docker Compose stacks and local development workstations. Maintaining public (`Career-Tally`) and private (`Career-Tally-Private`) repositories requires strict separation between configuration structure and live secrets.

We needed a secrets workflow that:
1. **Eliminates plaintext sprawl:** Stops static `.env` files containing live credentials from sitting unencrypted on host filesystems or leaking into backups and Git commits.
2. **Supports headless automation:** Injects secrets programmatically into Docker Compose deployments, PowerShell scripts, and Linux shell workflows via CLI.
3. **Enforces least privilege:** Scopes credentials by project and machine account rather than exposing an entire personal password vault to a server or container.

## Decision
Standardize on **Bitwarden Secrets Manager (`bws`)** as the central secrets store and runtime injection layer:

- **Project-Scoped Access:** Group secrets by workload (e.g., Career Tally, LiteLLM, infrastructure) and issue dedicated machine-account access tokens with minimum required read permissions.
- **Runtime Injection:** Retrieve secrets dynamically at container startup or script execution via the `bws` CLI rather than persisting long-lived plaintext `.env` files on disk.
- **Rotation Discipline:** Treat the `bws` access token itself as a Tier-0 secret—excluded from backups, never logged in terminal history or sync docs, and rotated immediately on any suspected exposure.

## Alternatives Considered

- **1Password (CLI / Connect):**
  - *Rejected:* Strong developer ergonomics and vault UX, but Bitwarden Secrets Manager provides a purpose-built machine-account and project-scoping model aligned with open-source tooling and lower overhead for solo infrastructure management.
- **Self-Hosted HashiCorp Vault / OpenBao:**
  - *Rejected:* Industry standard for large enterprises, but introduces unseal mechanics, HA storage maintenance, and operational complexity that violate our goal of avoiding unnecessary moving parts on a single-operator host.
- **Local `.env` Files (Git-ignored):**
  - *Rejected:* Zero setup friction, but creates drift across primary-host and workstation, complicates key rotation across dozens of services, and increases the blast radius of accidental backups or misconfigured mounts.

## Consequences & Trade-offs

- **Pros:**
  - Single source of truth for credential rotation across all nodes and Compose stacks.
  - Clean separation between personal passwords and machine/infrastructure secrets.
  - Mirrors enterprise secrets-injection patterns without running a heavy self-hosted vault cluster.
- **Cons / Risks:**
  - Introduces an external API dependency during container startup or redeployment (if internet access is down, fresh secret pulls fail).
  - Centralizes risk in the machine-account access token, requiring strict host-level permissions and backup exclusions.
- **Revisit Trigger:**
  - Re-evaluate if offline-first container restarts become a strict requirement (warranting a local caching agent or self-hosted OpenBao instance).
