# ADR-0001: Private-First Dual-Repository Boundary

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

A career intelligence engine handles highly sensitive personal data: real resumes, compensation targets, employer histories, private notes, and API credentials. Mixing live personal data with a public self-hostable codebase creates unacceptable accidental-leakage risk.

## Decision

CareerTally enforces a strict **Private-First dual-repository architecture**:

1. **Private Data & Operations Repository (private):** Stores real career evidence, personal overrides, and secret key inventories (zero secret values).
2. **Public Core Repository (`careertally-hq/Career-Tally`):** Contains strictly sanitized SQL migrations, synthetic test fixtures, deterministic validators, orchestration flows, and self-hosting guides. Every commit is gated by automated secret, PII, and private-IP scanners.

## Consequences

- Contributors and self-hosters can clone and boot the full stack in under 10 minutes with synthetic data and zero personal artifacts.
- Maintainers can evolve private workflows and personal evidence without ever risking PII exposure in public git history.
