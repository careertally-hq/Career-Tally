# ADR-002: Unraid + Docker Compose vs. Proxmox VMs + VLANs

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** Host Virtualization, Container Orchestration, and Internal Networking (primary-host)

## Context
primary-host serves as both a home storage/media server and the primary hosting node for Career Tally (`career-api`, `career-web`, PostgreSQL 18 with `pgvector`, Redis), LiteLLM, and Hermes-Agent.

We needed a deployment and isolation model that supports version-controlled infrastructure-as-code, predictable container networking, and rapid iteration—without requiring a full bare-metal OS migration or dedicated managed-switch hardware before shipping Career Tally.

## Decision
Standardize on **Unraid 7.4.1** as the host OS with **Docker Compose** (managed via Compose Manager) as the declarative orchestration layer:

- **Internal Service Isolation:** Group application stacks onto dedicated user-defined Docker bridge networks (such as `career-intelligence-net`) so databases, caches, and internal APIs communicate via container DNS without exposing ports to the LAN.
- **Dedicated LAN Identity (`br0`):** Assign static `br0` IPs strictly to services that require independent LAN-level addressing (such as Hermes-Agent and its WebUI), avoiding unnecessary host-network sprawl.
- **Ingress & Remote Access:** Terminate external/reverse-proxied traffic through SWAG/Nginx Proxy Manager and restrict administrative and remote agent access to an encrypted **Tailscale** mesh VPN.
- **Secrets & Persistence:** Inject runtime credentials via Bitwarden Secrets Manager (`bws`) rather than plaintext `.env` files, and enforce strict volume hygiene (no destructive `docker compose down -v` operations on stateful data).

## Alternatives Considered

- **Proxmox VE with Dedicated VMs and 802.1Q VLANs:**
  - *Rejected for current phase:* Offers stronger kernel-level isolation and mirrors traditional enterprise hypervisor segmentation. However, migrating an active Unraid storage array introduces high downtime risk, adds per-VM OS and RAM overhead, and requires router/switch VLAN re-architecture before core Career Tally milestones are complete.
- **Unraid Community Applications (GUI Templates Only):**
  - *Rejected:* Convenient for single-container apps, but lacks declarative multi-service definitions, version control, and clear dependency management for full-stack applications like Career Tally.

## Consequences & Trade-offs

- **Pros:**
  - High compute density with minimal hypervisor overhead.
  - Portable `docker-compose.yml` definitions that translate directly to enterprise CI/CD and container platforms.
  - Forces hands-on fluency in Docker bridge networking, volume mounts, non-root UID/GID permissions, and reverse proxy routing.
- **Cons / Risks:**
  - Containers share the host Linux kernel, providing weaker isolation than hardware-virtualized VMs.
  - Mixing `br0` containers with user-defined bridge networks introduces routing nuances (e.g., host-to-macvlan communication limits) that require deliberate design to avoid fragile workarounds.
- **Revisit Trigger:**
  - Re-evaluate if hosting untrusted multi-tenant workloads requiring strict kernel isolation, or when adding a second dedicated compute server where Proxmox + VLAN segmentation can be deployed cleanly alongside primary-host.
