# Volume 02: Applications, Queue & Prepared Packets

**Audience:** End users managing job discovery through interview preparation.

---

## 1. Intake & Opportunity Queue
- Paste job URLs or structured postings on **Jobs → Ingest** (`POST /career-tally/intake`).
- Intake deduplicates postings using a distributed Redis lock (`lock:intake:<hash>`) and writes opportunities to the tenant-scoped queue (`app.opportunity_queue`).
- Review fit score, location constraints, and source metadata directly inside the Jobs board (Kanban or Table view).

## 2. Select-Apply & Immediate Preparation
- Promoting a queued job (`action === 'queue'`) records an immutable queue event and triggers the immediate-prepare webhook (`POST /career-tally/prepare`) with `human_submit_required: true`.
- Preparation drafts a tailored resume JSON, a 1-page cover letter, and an audit checklist grounded in your Evidence Vault.

## 3. Onyx PDF Resumes & Print Audit
- Export resumes using the **Reactive Resume Onyx** schema (`packages/contracts/onyx-resume.schema.json`).
- Run the deterministic print audit (`scripts/pdf_print_audit.py`) to guarantee:
  - Zero pipe (`|`) character artifacts.
  - Proper margins, font embedding, and pagination.
  - Cover letters strictly bounded to **1 page**.

## 4. Dual-Gate Review & Interview Prep
- Every cover letter and packet receives orthogonal **Recruiter Gate** and **Hiring Manager Gate** scores.
- Inspect flagged phrasing inside **Documents → Audits**, refine if needed, and carry verified talking points into your interviews.
- Log outcomes on **Toolkit → Feedback** to calibrate future fit thresholds.

---

Prev: [Volume 01: Quickstart](./01-end-user-quickstart.md) | Next: [Volume 03: Unraid Operator Deployment](./03-unraid-operator-deployment.md) | [Docs Hub](../README.md)
