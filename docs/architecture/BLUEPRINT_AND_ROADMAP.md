# Career Tally Blueprint & Full-Deploy Roadmap

**Status:** Canonical Architecture Blueprint (Public Engine — Sanitized)
**Last Updated:** 2026-12-25
**Target External Beta Exit:** Sprint 2 / Jan 12, 2027

---

## 1. Non-Negotiable System Invariants

- **Single Write Path:** `apps/career-api` is the sole write path to PostgreSQL. Direct database writes from UI clients, MCP tools, or orchestration nodes are prohibited.
- **Fail-Closed Tenant Isolation:** `ENABLE` + `FORCE ROW LEVEL SECURITY` on all `app.*` and `ops.*` tables using `ops.require_tenant_id()`. Missing tenant context fails closed (`42501`).
- **GR-04 Human Gate:** Every prepared packet enforces `human_submit_required: true` and passes the 3-Check Human Gate (evidence grounding, Onyx print-audit bounds, explicit human confirmation). API mutations attempting to bypass GR-04 return HTTP `422`.
- **Evidence Provenance ("No Source, No Print"):** Every resume bullet, cover-letter claim, or metric must trace to a verified Evidence Atom in the tenant vault.
- **Permanent Sunsets:** `n8n` (live operator stack), `ChromaDB` (replaced by `pgvector`), and unattended auto-apply are permanently retired.
- **Public/Private Boundary:** Public engine code lives in `careertally-hq/Career-Tally` (zero PII, zero personal resumes/applications, zero plaintext secrets, zero private LAN IPs). Personal data stays strictly inside `career-postgres` and private offline storage.

---

## 2. SaaS Packaging & Pricing Architecture

Career Tally uses transparent **monthly and annual subscription tiers** paired with **metered AI credit packs/top-ups**. Weekly billing traps and surprise overage loops are explicitly excluded.

| Tier | Billing Cadence | Target User | Core Capabilities |
| --- | --- | --- | --- |
| **Sandbox / Demo** | Free | Evaluation | Locked Jordan Vance synthetic workspace (`/demo`), read-only tour |
| **Self-Hosted Engine** | AGPL-3.0 (Free) | Individual operators | Full Docker Compose stack, local-only `ct-private` / `ct-embed`, Node-RED, MCP |
| **Starter SaaS** | Monthly / Annual | Active job seekers | Managed isolated tenant (RLS), Search Preferences, Queue, Onyx PDF export, base AI credit grant |
| **Pro SaaS** | Monthly / Annual | High-velocity / executive | Higher credit allowance, priority failover routing, dual-gate audit history, interview prep packs |
| **Top-Up Credits** | One-time pack | Any paid tier | Non-expiring AI credit balance consumed only on frontier model escalations |

### Stripe Billing Hooks
- `POST /v1/billing/webhook` (signature-verified Stripe webhook) updates tenant entitlement state and appends immutable credit ledger events.
- Credit metering runs strictly server-side inside `apps/career-api` before dispatching frontier gateway calls.
- Local-only `ct-private` / `ct-embed` inference never draws down paid frontier credits.

---

## 3. Edge Networking & Dual AI Gateway Architecture

```mermaid
flowchart LR
  User["User / Browser / MCP Client"] --> CF["Cloudflare Hybrid Edge / Tunnel"]
  CF --> Web["career-web (nginx-unprivileged :8080)"]
  Web --> API["career-api (Node 22, Sole Write Path)"]
  API --> PG["career-postgres (PG18 + pgvector + RLS)"]
  API --> RD["career-redis (ACLs, Locks, Rate Limits)"]
  API --> LL["LiteLLM Proxy"]
  LL --> Local["Local-Only: ct-private & ct-embed (LlamaRouter)"]
  LL --> OG["Primary Cloud Gateway: OpenGateway (Pending Phase 0)"]
  LL -. Hot Failover .-> OR["Hot Failover: OpenRouter"]
```

- **Edge:** Cloudflare Hybrid Edge / Tunnel provides TLS termination, WAF rules, rate limiting, and zero-trust ingress without exposing internal database or Redis ports.
- **Dual Cloud AI Gateway:**
  - **Primary Target:** `OpenGateway` (pending Phase 0 confirmation & contract verification).
  - **Hot Failover:** `OpenRouter` (live-ready fallback when primary health or quota degrades).
- **Strict Local-Only Privacy Tier:**
  - `ct-private` (reasoning/extraction) and `ct-embed` (`768`-dim embeddings) route strictly through `LiteLLM -> LlamaRouter` with `no-log: true` and empty fallback lists (`[]`). Private tenant evidence never crosses into external cloud providers without explicit tenant opt-in.

---

## 4. Prompt, Evidence & Quality Engine

### Modular `IF -> THEN -> THIS` Prompt System
- Prompts are versioned, rule-tagged templates following an explicit `IF -> THEN -> THIS` structure (condition, routing rule, output constraint).
- Stored and audited inside the Prompt Library (`/prompts`) with deterministic regression fixtures.

### Atom Injection Caps
- **Local Tier (`ct-private`):** `K <= 4` Evidence Atoms per generation request to preserve context clarity and low VRAM latency.
- **Frontier Tier (Cloud Gateway):** `K <= 6` Evidence Atoms per generation request to bound token cost and prevent hallucination dilution.

### Dual-Gate Scoring & Promotion Gates
- **Recruiter Gate:** Scans for role alignment, clarity, keyword coverage, and zero pipe (`|`) or layout artifacts.
- **Hiring Manager Gate:** Validates technical depth, outcome evidence, and "No Source, No Print" provenance.
- **Arize Phoenix Promotion Gates:** Prompt or model routing updates require passing offline evaluation traces and zero regression on synthetic GR-04/hallucination benchmarks before promoting to production.

---

## 5. Full-Deploy Roadmap

> **Important:** The **Lovable-generated frontend** (`apps/career-web` v4 Obsidian Telemetry top-nav shell) is explicitly a **Beta Starting Point**, not the final consumer production UI.

### Phase 0 — Gateway & Security Confirmation (Current)
- Consolidate `feat/search-preferences`, `feat/v4-lovable-top-nav`, and `feat/docs-automation-demos` into `feat/release-consolidation`.
- Complete `OpenGateway` Phase 0 verification while keeping `OpenRouter` as hot failover.
- Enforce `scripts/secret_guard.py` (`EXPOSURES=0`) and automated docs-freshness CI.

### Phase 1 — Live Stack Integration & Sync (Internal Alpha)
- Wire `career-api` live sync telemetry (`GET /v1/system/sync-status`) into `career-web`.
- Enable Node-RED immediate-prepare webhook chain on `action === 'queue'`.
- Verify durable Redis locks (`lock:intake:<hash>`) and idempotent private-material ingestion via `--dry-run`.

### Phase 2 — Post-Beta UI/UX Production Track (Dedicated)
- Evolve the Lovable Beta Starting Point into a production-grade web application:
  - Replace remaining mock views with live `career-api` queries and optimistic mutations.
  - Full WCAG 2.1 AA accessibility audit (keyboard navigation, ARIA landmarks, contrast, focus traps).
  - Responsive mobile/tablet layout hardening and error/empty/loading state polish.
  - Custom domain, TLS hardening, CSP headers, and HSTS enforcement via Cloudflare Edge.

### Phase 3 — External Beta Exit (Sprint 2 / Jan 12, 2027)
- Multi-tenant SaaS onboarding flow, Stripe monthly/annual + credit top-up billing verification.
- Backup/restore drill (PostgreSQL 18 + `pgvector`), RLS cross-tenant red-team suite (`TEST_DATABASE_URL`).
- 7-Volume Manual Suite signed off alongside automated Playwright demo captures.

---

## Related Documentation
- [Documentation Hub](../README.md)
- [API Contract](../API_CONTRACT.md)
- [Manual 01: End-User Quickstart](../manuals/01-end-user-quickstart.md)
- [Manual 05: Multi-Tenant RLS](../manuals/05-saas-admin-multi-tenant-rls.md)
- [Manual 06: Billing & Gateways](../manuals/06-saas-admin-billing-and-gateways.md)


---

## Live Baseline Addendum (2026-12-30)

- **Evidence Atom Injection Cap:** `K<=4` (local) / `K<=6` (frontier). `12` seeded Evidence Atoms are active in the private Obsidian vault Evidence index (`ckd_evidence_pointers.md` reconciled).
- **Model & Privacy Governance:**
  - `local-magnitude-moe` is **permanently sunsetted** (removed from LiteLLM routing, configs, and host tasks).
  - Career Tally private routes (`ct-private`, `ct-embed`, `ct-rerank`) are locked to `fallbacks: []` with zero cloud fallbacks.
- **Open/Held Gate:** **PR `#41` (CT-02 reversible archive migration)** remains held for human **GR-04** review.
