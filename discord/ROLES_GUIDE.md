# Career-Tally-HQ Roles Guide

Machine-readable source: [roles.json](./roles.json).

| Role | Color | Hoisted | Primary Responsibility | Restricted Access |
| --- | --- | --- | --- | --- |
| **Core Maintainer** | `#22D3EE` | Yes | Governance, releases, security escalation | Full server admin (2FA required) |
| **Operator** | `#0EA5E9` | Yes | Infrastructure moderation, queue oversight | `#hermes-commands`, `#queue-approvals`, audit log |
| **Hermes Agent** | `#14B8A6` | Yes | Automated telemetry digests & gated slash commands | **Bot-only:** `#sync-status-digests`, `#hermes-commands`, `#queue-approvals` |
| **Beta Tester** | `#A78BFA` | Yes | Early web UI & SaaS beta feedback | `#beta-feedback` priority threads |
| **Self-Hoster** | `#34D399` | No | Docker, Unraid, `pgvector`, Redis ACL & secrets support | Community forums |
| **ATS & Resume Reviewer** | `#FBBF24` | No | Peer critique on sanitized resumes & targeting | Community forums (no PII allowed) |
| **Job Seeker** | `#94A3B8` | No | Default verified member role | Welcome, Community Forums, read-only Telemetry |

## Least-Privilege Principles
- **Require 2FA** for `Core Maintainer` and `Operator`.
- **`Hermes Agent` never holds `ADMINISTRATOR`**, `MANAGE_WEBHOOKS`, `MANAGE_ROLES`, or `MENTION_EVERYONE`.
- **No Auto-Submit Authority:** No role or bot permission authorizes unattended external job submissions (`GR-04: human_submit_required: true`).
