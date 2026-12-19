# ADR-0005: Model-Agnostic AI Routing & Streamable HTTP MCP Proxy

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

Self-hosters run vastly different AI stacks—local models via Ollama or LM Studio, multi-provider gateways via LiteLLM, or frontier APIs (Gemini, Claude, OpenAI). Hardcoding a single AI vendor locks out users and complicates privacy-first deployments.

## Decision

1. Route all LLM calls through OpenAI-compatible environment variables (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`).
2. Expose CareerTally's evidence, intake, and verification tools through an authenticated **Streamable HTTP MCP Proxy** (`mcp-proxy/`, `/mcp` + legacy `/sse`) backed by per-tester Bearer tokens and Redis daily rate limits.
3. Ship drop-in AI onboarding packs (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `skills/career-tally/SKILL.md`) so any MCP-capable assistant can connect immediately.

## Consequences

- Users can swap between local and cloud models with a one-line `.env` change.
- AI assistants interact with CareerTally through a governed, rate-limited tool boundary rather than raw database credentials.
