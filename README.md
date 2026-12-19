# Career Tally

Career Tally is a proposed evidence-grounded career intelligence product. This repository is the active product-development home, not the canonical storage location for private career evidence.

**Status (verified 2026-11-04):** review-only development on a stacked draft-PR chain. At CT4 head `5470650e50ede355688a0e5d4d45a094b97bd43b`, this branch contains synthetic contract/authorization/service code, a loopback HTTP test transport, and isolated SQL tests. Eight hosted workflows completed successfully at that revision. Main remains at the two-file initialization commit; nothing in this branch is merged or deployed. No production authentication, integrated durable approval ledger, or private CKD connection is established by these tests.

See the [current execution checkpoint](docs/09-recovery-and-migration/EXECUTION_CHECKPOINT_2026-11-04.md) for exact runs, review dependencies and remaining approval gates. Older dated reports retain their original observation scope.

## Intended workflow

Job intake → requirements review → title normalization → Role DNA and boundaries → authorized evidence retrieval → gap classification → evidence debt → recommendation → human approval.

## Repository navigation

- [Agent and evidence rules](AGENTS.md)
- [Documentation index](docs/00-start-here/README.md)
- [Architecture](docs/02-architecture/ARCHITECTURE.md)
- [Requirements](docs/01-product/REQUIREMENTS.md)
- [Recovery status](docs/09-recovery-and-migration/RECOVERY_STATUS.md)
- [Migration ledger](docs/09-recovery-and-migration/MIGRATION_LEDGER.md)
- [Contribution rules](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

The historical foundation is [Career-Intelligence-Platform](https://github.com/Nubbz1992/Career-Intelligence-Platform). Its original main and historical source branches remain preserved; a separate draft PR #11 adds isolated verification work. A successful synthetic test or historical migration rehearsal does not authorize deployment or adoption of canonical governance.

For dependency-free local checks, use Python 3 and Node.js with the built-in test runner from the repository root:

```sh
python scripts/check_docs.py
node --test tests/*.test.mjs
git diff --check
```

Node tests use synthetic fixtures and include temporary loopback listeners. SQL tests require a separately isolated PostgreSQL environment; use the existing workflow definitions and their documented limitations. No private credentials or CKD data are needed for the local checks above.

## Optional Self-Hosted Integrations

CareerTally ships with **Node-RED** (Apache 2.0) as its default OSI-permissive orchestration runtime. If you prefer **n8n** for personal, non-commercial, or internal self-hosted use, see the separate companion overlay at [careertally-hq/Career-Tally-n8n](https://github.com/careertally-hq/Career-Tally-n8n) (governed separately by n8n's Sustainable Use License).

## How CareerTally Learns From You (Evidence & Validation Process Flows)

CareerTally does not hallucinate skills or invent resume metrics. Instead, it builds a **verified, evidence-grounded profile** by ingesting your existing career artifacts, spotting gaps or unquantified claims, and running a structured validation questionnaire before storing ground truth in PostgreSQL 18 (`pgvector`).

### 1. Onboarding, Skill Validation & Continuous Learning Loop

```mermaid
flowchart TD
    A["Career Inputs: Existing Resumes (PDF/DOCX/JSON), LinkedIn Export, Portfolio & Certifications"] --> B["Structured Ingestion & Claim Normalization"]
    B --> C["Gap & Ambiguity Detector (Flags Vague Metrics, Unverified Skills, Missing Scope)"]
    C --> D["Adaptive Validation Questionnaire (Targeted Follow-Up Questions for You)"]
    D --> E["Human-in-the-Loop Confirmation (Real Outcomes, Tools, Dates & Constraints)"]
    E --> F["PostgreSQL 18 + pgvector Evidence Ledger (Versioned & RLS-Isolated)"]
    F --> G["Ongoing Learning Loop (New Projects, Interview Debriefs & Outcome Feedback)"]
    G --> B
```

- **Resume & Artifact Ingestion:** Parses existing resumes, project write-ups, and certification records into atomic, traceable career claims (role, organization, dates, tools, and measurable outcomes).
- **LinkedIn & Public Profile Alignment:** Cross-checks LinkedIn experience timelines, titles, and skill endorsements against your internal evidence ledger so dates, titles, and scope stay consistent across every channel.
- **Adaptive Validation Questionnaire:** Whenever a skill lacks proof or a bullet lacks concrete impact (e.g., missing team size, budget, or before/after metrics), CareerTally generates a focused questionnaire to capture the real facts directly from you—never guessing.
- **Continuous Feedback Learning:** Every interview debrief, recruiter question, and application outcome (`POST /career-tally/feedback`) feeds back into the ledger so future tailoring gets sharper and more accurate over time.

### 2. Job Intake to Print-Audited Application Package

```mermaid
flowchart LR
    J["Job Posting Intake (POST /career-tally/intake)"] --> M["Evidence Retrieval & Skill-Gap Scoring (pgvector + Verified Ledger)"]
    M --> T["Grounded Tailoring (Zero Invented Metrics)"]
    T --> R["Reactive Resume Onyx Layout & Rendering"]
    R --> P["Deterministic Print-Audit Gate (pdf_print_audit.py: 0 Pipes, 1-Page Cover Letter)"]
    P -->|Pass| H["Human Review & Approval"]
    P -->|Fail| T
    H --> S["Application Logged & Feedback Captured"]
    S --> M
```

## Architecture Decision Records (ADRs)

Key design trade-offs—including the Private-First dual-repo boundary, PostgreSQL 18 fail-closed RLS, OSI-permissive core runtime separation, Onyx print-audit gating, and model-agnostic MCP routing—are documented in **[docs/adr/](./docs/adr/README.md)**.

## Acknowledgments & Inspiration

A special shoutout to **[Reactive Resume](https://github.com/AmruthPillai/Reactive-Resume)** (created by Amruth Pillai) and its **Onyx** template design philosophy. Reactive Resume's clean, open-source, structured-JSON approach to ATS-friendly resume architecture directly inspired CareerTally's Onyx layout standards and deterministic print-audit pipeline.
