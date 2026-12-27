# CareerTally

**Self-hosted, evidence-grounded career intelligence.** Validate missing metrics, beat generic AI resume slop, and compile print-audited Onyx resumes and cover letters from your own PostgreSQL 18 ledger.

[![Release](https://img.shields.io/badge/release-v1.0.1--beta-0F766E?style=flat-square)](https://github.com/careertally-hq/Career-Tally/releases/tag/v1.0.1-beta)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-1D4ED8?style=flat-square)](./LICENSE)
[![PostgreSQL 18 + pgvector](https://img.shields.io/badge/PostgreSQL-18%20%2B%20pgvector-336791?style=flat-square)](./docs/adr/0002-postgresql-18-pgvector-and-fail-closed-rls.md)
[![Runtime: Node-RED (Apache-2.0)](https://img.shields.io/badge/orchestration-Node--RED%20(Apache--2.0)-8F0000?style=flat-square)](./docs/adr/0003-osi-core-nodered-and-separate-n8n-companion.md)
[![Telemetry: None](https://img.shields.io/badge/telemetry-none-0F172A?style=flat-square)](#why-self-host-careertally)

> **Here from a candidate's resume or cover letter?**
> CareerTally does not invent skills or experience. It helps candidates organize real, human-verified career evidence into clean, scannable documents employers can trust. If you'd like to share quick readability feedback (no coding background needed), visit **[Employer & Reviewer Feedback](https://github.com/careertally-hq/Career-Tally/discussions)** or see **[SUPPORT.md](./SUPPORT.md)**.

---

## Who Is This For?

- **Job Seekers & Career Builders:** Stop rewriting resumes from scratch and stop settling for generic AI prose. Turn unquantified roles into verified impact — jump to **[Example Snapshots](#example-snapshots-100-synthetic)** and **[How CareerTally Learns From You](#how-careertally-learns-from-you)**.
- **Self-Hosters & Developers:** Privacy-first Docker Compose stack (`PostgreSQL 18 + pgvector`, fail-closed RLS, `Redis`, `Node-RED`, model-agnostic `MCP Proxy`), zero telemetry, and clean AGPL-3.0 licensing — jump to **[5-Minute Self-Hosting Quickstart](#5-minute-self-hosting-quickstart)**.
- **Hiring Managers, Recruiters & Career Professionals:** See how CareerTally verifies real candidate proof and share employer-side readability feedback — jump to **[Shaped by Real Hiring-Room Feedback](#shaped-by-real-hiring-room-feedback)** or **[SUPPORT.md](./SUPPORT.md)**.

---

## Example Snapshots (100% Synthetic)

Every example below uses synthetic fixture data (zero real candidate PII) to show how CareerTally transforms missing details into employer-ready documents.

### 1. Solving "Missing Pieces of the Puzzle" Without Hallucinating
![Before, Adaptive Gap Q&A, and Print-Audited Onyx Output](docs/assets/examples/01-gap-validation.svg)

### 2. Print-Audited Onyx Resume & Matched Cover Letter
![Synthetic 1-Page Onyx Resume Snapshot](docs/assets/examples/02-onyx-resume-sample.svg)

![Synthetic 1-Page Onyx Cover Letter Snapshot](docs/assets/examples/03-onyx-cover-letter-sample.svg)

### 3. Self-Hosted Clean-Clone Stack Boot (55 Seconds)
![Self-Hosted Docker Compose Quickstart Snapshot](docs/assets/examples/04-docker-quickstart.svg)

---

## Product Demos (Docker UI)

Automated dark-mode Playwright captures (`1440×900`, `git_sha: 99470a3`) verified by SHA-256 in [`docs/assets/demos/manifest.json`](docs/assets/demos/manifest.json).

> **Non-Negotiable Invariants:** **"No Source, No Print"** and **Human Gate Active** (`HTTP 422` server-side enforcement; CareerTally never auto-submits applications). Unauthenticated captures render the fail-closed Bearer access token gate with zero workspace data exposed.

| Route | Screenshot | Walkthrough |
| :--- | :--- | :--- |
| `/` (Dashboard) | [`dashboard.png`](docs/assets/demos/dashboard.png) | [`docker-ui-walkthrough.webm`](docs/assets/demos/docker-ui-walkthrough.webm) |
| `/applications` | [`applications.png`](docs/assets/demos/applications.png) | — |
| `/ingest` | [`ingest.png`](docs/assets/demos/ingest.png) | — |
| `/resumes` | [`resumes.png`](docs/assets/demos/resumes.png) | — |
| `/audits` | [`audits.png`](docs/assets/demos/audits.png) | — |

Re-capture locally against a running Docker UI (`DEMO_BASE_URL` defaults to `http://127.0.0.1:8080`):

```powershell
npx tsx scripts/capture-demos.ts
```

---

## Why CareerTally (and Why Self-Host It)

Most resume tools treat a flat document as the database and prompt an LLM to rewrite bullets for speed. When a candidate doesn't have neat metrics memorized, those tools either invent numbers that collapse in an interview or generate generic filler employers spot immediately.

CareerTally works upstream as a **relational career ledger**:

- **Zero Hallucinations:** Every skill, scope claim, and bullet traces back to verified evidence stored in your own PostgreSQL 18 (`pgvector`) database—never invented LLM fluff.
- **Adaptive Gap Validation:** When a target job requires proof you haven't quantified yet, CareerTally asks focused questions to surface real scope, cadence, and outcomes before compiling a single line.
- **Own Your Career Data:** Resumes, project histories, interview debriefs, and feedback stay on your own server with fail-closed Row-Level Security (RLS). No vendor cloud lock-in, no SaaS paywalls, and **zero telemetry**.
- **Deterministic Onyx Print-Audit Gate:** Automated checks enforce single-page bounds, zero pipe characters, and zero placeholder tokens before an employer ever sees your PDF.
- **Model-Agnostic MCP Proxy:** Bring your own local model (Ollama / LM Studio) or cloud LLM over the built-in streamable MCP proxy.
- **Database-First Architecture:** GitHub surfaces `PLpgSQL` as a primary language because CareerTally enforces evidence integrity, history preservation, and fail-closed RLS directly inside PostgreSQL 18 rather than trusting ephemeral chat prompts.

---

## 5-Minute Self-Hosting Quickstart

Runs cleanly on **Linux, macOS, and Windows (Docker Desktop / WSL2)** with Docker Compose.

```bash
git clone https://github.com/careertally-hq/Career-Tally.git
cd Career-Tally
cp .env.example .env
docker compose --profile nodered up -d
```

- **Default OSI Runtime:** `Node-RED` (Apache-2.0) + `PostgreSQL 18 (pgvector)` + `Redis` + `MCP Proxy`.
- **Optional n8n Companion Overlay:** If you prefer n8n for personal, non-commercial, or internal self-hosted automation, use the cleanly separated companion repository at **[careertally-hq/Career-Tally-n8n](https://github.com/careertally-hq/Career-Tally-n8n)** (governed separately by n8n's Sustainable Use License).
- **Platform Hosting Guides & Bootstrap:** See `docs/` and `scripts/bootstrap.sh` for OS-specific instructions and SHA-256 verification.

---

## How CareerTally Learns From You

CareerTally builds a compounding, evidence-grounded profile over time—so every project, validation answer, and interview debrief makes future tailoring sharper.

### 1. Onboarding, Skill Validation & Continuous Learning Loop

```mermaid
flowchart LR
    A[Existing Resumes & Project Artifacts] --> B[Atomic Evidence Parser]
    L[LinkedIn & Public Profile Timeline] --> B
    B --> C{Unquantified Claim or Skill Gap?}
    C -- Yes --> D[Adaptive Validation Questionnaire]
    D --> E[Candidate Confirms Real Scope & Proof]
    E --> F[(PostgreSQL 18 + pgvector Career Ledger)]
    C -- No --> F
    F --> G[Tailored Onyx Resume & Cover Letter]
    G --> H[Interview Debriefs & Employer Feedback]
    H --> F
```

- **Resume & Artifact Ingestion:** Parses existing resumes, project write-ups, and certification records into atomic, traceable career claims (role, organization, dates, tools, and measurable outcomes).
- **LinkedIn & Public Profile Alignment:** Cross-checks LinkedIn experience timelines, titles, and skills against your internal evidence ledger so dates and scope stay consistent everywhere.
- **Adaptive Validation Questionnaire:** Whenever a skill lacks proof or a bullet lacks concrete impact (such as team size, scale, or before/after outcomes), CareerTally generates focused questions to capture real facts directly from you—never guessing.
- **Continuous Feedback Learning:** Every interview debrief, recruiter question, and application outcome (`POST /career-tally/feedback`) feeds back into the ledger so future tailoring gets sharper over time.

### 2. Job Intake to Print-Audited Application Package

```mermaid
flowchart LR
    J[Job Description Intake] --> R[Requirements & Role DNA Analysis]
    R --> E[Authorized Evidence Retrieval from PG18]
    E --> G[Gap Classification & Evidence Debt]
    G --> Q[Human Approval & Gap Q&A]
    Q --> O[Onyx Resume & Cover Letter Compilation]
    O --> P{Deterministic Print Audit Pass?}
    P -- Fail --> O
    P -- Pass --> S[Ready-to-Send Employer Package]
```

---

## Shaped by Real Hiring-Room Feedback

CareerTally's Onyx resume and cover-letter layouts were refined using anonymized readability feedback from hiring managers, recruiters, and industry professionals—built so employers can scan real impact in seconds without guessing what is AI-generated.

Want to help make CareerTally even easier for hiring teams to read? Share a quick note in **[GitHub Discussions](https://github.com/careertally-hq/Career-Tally/discussions)** or see **[SUPPORT.md](./SUPPORT.md)** for private feedback options.

---

## Architecture, ADRs & Local Verification

Key design trade-offs—including the Private-First dual-repo boundary, PostgreSQL 18 fail-closed RLS, OSI core vs. n8n companion separation, Onyx print-audit gating, and model-agnostic MCP routing—are documented in **[docs/adr/](./docs/adr/)**.

### Repository Navigation
- [Architecture Decision Records (`docs/adr/`)](./docs/adr/)
- [Support & Employer Feedback (`SUPPORT.md`)](./SUPPORT.md)
- [Trademark & Attribution Policy (`TRADEMARKS.md`)](./TRADEMARKS.md)
- [Security Policy (`SECURITY.md`)](./SECURITY.md)
- [License (`LICENSE` — GNU AGPL-3.0)](./LICENSE)

### Local Verification Checks
Run the built-in test and audit suites from the repository root (no private credentials or personal career data required):

```bash
python -m unittest discover -s tests -p "test_step1*.py" -v
git diff --check
```

---

## Licensing & Source Protection

- **Core Platform (`Career-Tally`):** Licensed under the **[GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE)**—an OSI-approved open-source license that keeps CareerTally free forever for individuals and self-hosters while ensuring any modified network/SaaS deployment shares its improvements back under AGPL-3.0.
- **Trademarks & Commercial Licensing:** The CareerTally name and logos are governed by [TRADEMARKS.md](./TRADEMARKS.md). Organizations interested in closed-source commercial or white-label licensing can reach out via [SUPPORT.md](./SUPPORT.md).
- **Optional n8n Overlay:** Maintained separately at [careertally-hq/Career-Tally-n8n](https://github.com/careertally-hq/Career-Tally-n8n) under n8n's Sustainable Use License so the core repository stays 100% OSI open-source.

---

## Community & Discord (`Career-Tally-HQ`)

Join the sanitized **Career-Tally-HQ** community for peer resume tear-downs (strictly PII-scrubbed), ATS targeting, interview prep, self-hosting help, and beta feedback:
- **Discord Invite (placeholder until vanity/permanent invite is live; configurable via `DISCORD_INVITE_URL`):** `https://discord.gg/career-tally-hq`
- **Server Blueprint, Roles & AutoMod Guide:** [`discord/README.md`](./discord/README.md) ([`roles.json`](./discord/roles.json), [`channels.json`](./discord/channels.json), [`setup_guide.md`](./discord/setup_guide.md))
- **Hermes-Agent Bridge Spec:** [`discord/hermes_integration.md`](./discord/hermes_integration.md) (read/draft-only, `GR-04: human_submit_required: true`, zero raw secrets)

---

## Acknowledgments & Inspiration

A warm thank-you to **[Reactive Resume](https://github.com/reactive-resume/reactive-resume)** (created by Amruth Pillai) and its **Onyx** template design philosophy. Reactive Resume sets the gold standard for privacy-first, open-source visual resume editing and portable structured schemas—and directly inspired CareerTally's Onyx layout standards and deterministic print-audit pipeline. CareerTally is built to complement visual resume editors by focusing upstream on the relational career ledger, adaptive gap validation, and employer readability loop.
