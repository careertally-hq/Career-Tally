# ADR-0003: OSI-Permissive Core (Node-RED) & Separate n8n Companion

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

Users self-hosting workflow automation often prefer either **Node-RED** (Apache 2.0, OSI-approved open source) or **n8n** (Sustainable Use License / fair-code, which restricts commercial hosting and resale). Bundling n8n directly inside the core repository blurs the licensing boundary for downstream adopters.

## Decision

1. Keep `careertally-hq/Career-Tally` **100% OSI-permissive**, shipping **Node-RED** (`--profile nodered`) as the default orchestration runtime.
2. Maintain optional **n8n** Compose overlays and workflow JSON in a dedicated companion repository (`careertally-hq/Career-Tally-n8n`) with an explicit license notice clarifying that n8n is governed separately by n8n GmbH's Sustainable Use License for personal, non-commercial, or internal self-hosted use only.

## Consequences

- The core repository remains unambiguously OSI-licensed and safe for broad community adoption.
- Self-hosters who prefer n8n still have a clean, drop-in overlay without license confusion.
