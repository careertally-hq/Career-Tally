# ADR-001: Hybrid Multi-Node LLM Routing via LiteLLM vs. Single Cloud Subscription

- **Status:** Accepted
- **Date:** 2026-12-16
- **Scope:** AI Infrastructure (primary-host, workstation, secondary-node, Cloud Providers)

## Context
Our multi-agent ecosystem (Hermes-Agent, Career Tally pipelines, and coding assistants) requires reliable LLM inference across varied workloads: routine triage, security verification, document parsing, and complex architectural reasoning.

We needed an inference strategy that balances four constraints:
1. **Cost control:** Avoid burning frontier cloud tokens on repetitive or low-complexity tasks.
2. **Data privacy:** Keep sensitive career records, resumes, and internal system configurations off third-party clouds whenever local models are sufficient.
3. **Hardware utilization:** Leverage existing local GPU compute (RTX 5080 on workstation and secondary compute on secondary-node) without degrading desktop or gaming performance.
4. **Enterprise skill alignment:** Practice production AI gateway patterns—model routing, fallback, token budgeting, and observability—rather than relying on a single consumer wrapper.

## Decision
Deploy **LiteLLM** as a centralized AI gateway on primary-host (backed by PostgreSQL 18, Redis, and telemetry via Langfuse/Arize Phoenix) to unify local and cloud inference behind a single OpenAI-compatible API:

- **Local Tier (workstation & secondary-node):** Run quantized open-weight models (e.g., Qwen, Gemma, NousCoder, Foundation-Sec) via LM Studio and LlamaRouter, protected by `ResourceGuard` to throttle or yield VRAM when interactive desktop workloads take priority.
- **Cloud Tier (OpenGateway, OpenRouter, NVIDIA NIM):** Route high-complexity reasoning, long-context synthesis, and heavy coding tasks to frontier models (Claude Sonnet/Opus, Gemini Pro/Flash, OpenAI GPT series).
- **Failsafe Routing:** Configure automatic cloud fallback when local nodes are offline or under heavy desktop load.

## Alternatives Considered

- **Single Flat-Rate Cloud Subscription (e.g., $200/month Claude Code):**
  - *Rejected:* Dramatically simpler to operate, but introduces single-vendor lock-in, sends all private data to one external provider, leaves local GPU hardware idle, and bypasses hands-on experience with multi-model routing, cost telemetry, and gateway governance.
- **Local-Only Inference:**
  - *Rejected:* Maximizes privacy and eliminates marginal API spend, but 16 GB VRAM on workstation limits reasoning quality and context capacity on complex multi-file coding and architectural analysis.

## Consequences & Trade-offs

- **Pros:**
  - Matches model cost and capability to task complexity.
  - Provides centralized observability, spend tracking, and standardized API endpoints for all downstream agents.
  - Preserves local data sovereignty for sensitive workflows.
- **Cons / Risks:**
  - Increases operational surface area: gateway configs, local router health, and VRAM contention must be maintained.
  - Debugging latency or timeouts requires tracing across multiple hops (client -> LiteLLM -> local/cloud provider).
- **Revisit Trigger:**
  - Re-evaluate if local inference maintenance routinely blocks project delivery, or if a single cloud vendor offers enterprise zero-retention routing at a lower total cost of ownership than maintaining local nodes.
