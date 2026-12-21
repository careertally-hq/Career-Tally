# ADR-006: Multi-Agent Governance Model (Human Gates + Security Ops Veto)

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** Agent Orchestration, Risk Management, and PMO Oversight (Career Tally & Infrastructure)

## Context
As our agent ecosystem expanded across specialized profiles (`arrodes`, `pmo-office`, `dev-lead`, `secops`, `career-tally`, `infra-lab`, `family-ops`), the primary risk shifted from "can the agent do the task?" to "what happens if an autonomous agent makes a silent, destructive, or non-compliant change?"

Unattended automation (such as auto-applying to jobs, running destructive Docker commands, or pushing unverified schema changes) creates unacceptable reputational, data-loss, and security risks. Furthermore, this architecture is explicitly designed to mirror enterprise Project Management Office (PMO) and DevSecOps governance.

## Decision
Implement a **tiered, human-in-the-loop governance model** with explicit role boundaries and non-bypassable gates:

- **Human Stakeholder Gate (PMP Authority):** High-impact actions—including production deployments, external job submissions (permanently sunsetting unattended auto-apply), destructive volume operations (`docker compose down -v`), and credential rotations—require explicit human approval.
- **Security Ops Veto (`secops`):** Security review holds veto authority over schema migrations (RLS verification), network/proxy exposure, secret-handling changes (`bws`), and public/private repository boundary checks. No deployment proceeds if SecOps flags an unresolved finding.
- **PMO Shared Decision Log:** Architectural changes, sprint scopes, and permanent sunsets are recorded in versioned Markdown logs (`WORKLOG.md`, `INDEX.md`, and `docs/adr/`) so every agent and human operator works from the same baseline.
- **Read-First & Safe-Root Guardrails:** Agents must read current baseline context before mutating state and are restricted to scoped write paths (`HERMES_WRITE_SAFE_ROOT`) with zero tolerance for logging secrets or PII.

## Alternatives Considered

- **Full Autonomous Execution (Zero Gates):**
  - *Rejected:* Maximizes speed on paper, but a single hallucinated command or unvetted external action can corrupt stateful databases, leak credentials, or damage professional reputation.
- **Single General-Purpose Agent (No Role Separation):**
  - *Rejected:* Simpler to prompt, but removes the "separation of duties" check where a dedicated security or QA persona challenges the builder's assumptions before merge or deploy.

## Consequences & Trade-offs

- **Pros:**
  - Prevents catastrophic infrastructure or career-pipeline mistakes.
  - Creates an auditable, interview-ready governance story grounded in real PMP and DevSecOps practices.
  - Forces clear documentation of *why* systems exist, directly countering "band-aid sprawl."
- **Cons / Risks:**
  - Adds deliberate friction and latency to routine changes.
  - Requires discipline to keep shared decision logs updated so agents do not operate on stale context.
- **Revisit Trigger:**
  - Re-evaluate individual gate thresholds as automated test coverage (RLS suites, CI checks, dry-run validators) matures, shifting low-risk repetitive checks from manual gates to automated verification while keeping human gates on all destructive and external-facing actions.
