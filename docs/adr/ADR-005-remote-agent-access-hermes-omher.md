# ADR-005: Remote Agent Access (Hermes-Agent + Omher.app over Tailscale/SSH)

- **Status:** Accepted (Active Tech Debt Logged)
- **Date:** 2026-12-16
- **Scope:** Remote Orchestration, Thin-Client Architecture, and Transport Security (primary-host, workstation)

## Context
Our multi-agent workflows run centrally on primary-host (Unraid) inside Docker, while interactive development, prompt orchestration, and desktop work happen primarily on workstation (Windows 11 Pro). Earlier experiments running local agent gateways on both machines risked **split-brain state**—divergent memory, conflicting tool execution, and duplicated session logs.

We needed a remote access pattern that:
1. **Enforces a single orchestrator:** Keeps all persistent agent state, memory, and tool execution on primary-host.
2. **Provides a native desktop experience:** Allows fast, low-friction interaction from Windows without living exclusively in a browser tab.
3. **Avoids public port exposure:** Keeps agent control planes completely off the public internet.

## Decision
Operate **Hermes-Agent** as the sole centralized orchestrator on primary-host (assigned a dedicated `br0` LAN IP, separated from its WebUI container), and configure **Omher.app** on workstation strictly as a **stateless thin client and SSH ACP listener**:

- **Zero Local Orchestration:** Disable local Hermes gateway services on Windows workstations so workstation never competes for state or memory writes.
- **Encrypted Transport:** Route all remote access and SSH ACP sessions over **Tailscale** (and local LAN when on-site), never exposing SSH or agent ports through public router port-forwarding.
- **Offline Failsafe:** Allow client-side fallback to cloud routing with queued memory sync only when primary-host is unreachable, reconciling back to the central host upon reconnection.

## Alternatives Considered

- **Dual Local + Server Gateways (Active-Active):**
  - *Rejected:* Creates split-brain memory conflicts, doubles secret and config drift, and complicates audit logging.
- **WebUI-Only Access via Reverse Proxy (SWAG):**
  - *Rejected as sole interface:* Useful for mobile or quick checks, but lacks the native desktop ergonomics, terminal integration, and multi-profile workflow of Omher.app.
- **Direct Public Port Forwarding:**
  - *Rejected:* Unacceptable security surface for an agent capable of executing shell commands and managing infrastructure.

## Consequences & Trade-offs

- **Pros:**
  - Eliminates split-brain state by anchoring memory, logs, and execution to one host.
  - Keeps the entire agent control plane private behind Tailscale.
- **Cons / Risks (Tracked Tech Debt):**
  - Bridging Windows SSH/ACP clients into a containerized `br0` target introduces handshake, TTY escape-code, and container-vs-host SSH routing edge cases.
  - Any interim wrapper scripts, custom symlinks, or bridge workarounds must be logged explicitly as **Tech Debt** and retired once native container SSH/ACP handshakes are verified clean.
- **Revisit Trigger:**
  - Re-evaluate if SSH bridge maintenance repeatedly interrupts daily workflows, at which point we will standardize on a native API/WebSocket client or dedicated WebUI over Tailscale.
