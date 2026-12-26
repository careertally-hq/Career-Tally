# Volume 06: SaaS Admin — Billing & AI Gateways

**Audience:** Platform administrators managing monetization, failover gateways, and edge security.

---

## 1. Dual AI Gateway Failover
| Role | Gateway | Status | Notes |
| --- | --- | --- | --- |
| Primary Target | **OpenGateway** | Pending Phase 0 confirmation | Auto/escalate routing tiers |
| Hot Failover | **OpenRouter** | Active hot failover | Automatic fallback on timeout / 5xx / quota |
| Local-Only Tier | **LiteLLM → LlamaRouter** | Active (`ct-private`, `ct-embed`) | Zero external fallback (`[]`), `no-log: true` |

- Rotate gateway keys regularly via Bitwarden Secrets Manager (`bws`).
- Keep `/security` documentation accurate about OpenGateway's pending Phase 0 confirmation status and OpenRouter's hot-failover role.

## 2. Subscription Tiers & AI Credit Metering
- Offer **monthly** and **annual** subscriptions with predictable included allowances. No weekly billing traps.
- Support optional one-time **AI credit top-up packs** for burst frontier escalations.
- Reserve credits atomically inside `apps/career-api` before dispatching cloud LLM calls; refund on gateway failure (`5xx` / timeout).
- Verify all Stripe webhooks using the endpoint signing secret before mutating tenant entitlements.

## 3. Cloudflare Hybrid Edge & Security Hardening
- Terminate public HTTPS through Cloudflare Hybrid Edge / Tunnel.
- Keep `career-postgres`, `career-redis`, `LiteLLM`, and `Node-RED` strictly off the public internet.
- Apply WAF rate limits to `/v1/billing/webhook`, `/career-tally/intake`, and MCP endpoints.
- Enforce strict security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`).

---

Prev: [Volume 05: Multi-Tenant RLS](./05-saas-admin-multi-tenant-rls.md) | Next: [Volume 07: MCP & Automation](./07-mcp-and-automation-reference.md) | [Docs Hub](../README.md)
