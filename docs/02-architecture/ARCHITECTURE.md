# Architecture — working baseline (2026-11-01)

## Verified current state

Career-Tally main contained only .gitignore and .gitattributes at inspection (tree 0765ac1517dff0e059257612e333c025fe62be4d). No application or service implementation was found in that snapshot.

The separate Career-Intelligence-Platform main tree f707560bf662f05d03607b8441e223ea253ab55c contains historical docs, ADRs, private templates and an example Docker Compose file. Its architecture document describes **planned**, not demonstrated, PostgreSQL, FastAPI, Next.js/React, background worker, Docker/Unraid and optional local LLM integration.

## Proposed boundaries — pending architecture approval

1. Product repository: UI, workflow engine, requirements, tests, integration adapters and generated output policies; never canonical private evidence.
2. Private CKD evidence system: immutable claim provenance, correction/approval history, confidentiality and claim authorization.
3. Infrastructure: deployable settings, secured services, backups and monitoring in a governed deployment boundary.

Target interfaces must include authorization, provenance, claim readiness, audit trail and reject-on-missing-evidence behavior. LLM text generation cannot create or approve new source facts.

## Open decisions

ADR-001 in the historical repository marks evidence-first architecture Accepted. ADR-002 marks public/private separation Accepted; its public-source recommendation must be reconciled with the currently **private** product repository before any visibility change. Stack selection, identity model, tenancy, evidence API, and deployment topology are undecided here. This document authorizes no architecture migration or deployment.
