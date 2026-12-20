# ADR-0004: Reactive Resume Onyx Inspiration & Deterministic Print-Audit Gate

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

LLM-generated resumes and cover letters frequently suffer from formatting regressions: broken Markdown tables, stray pipe (`|`) characters, unreplaced placeholder tokens, and cover letters spilling onto a second page.

## Decision

1. Adopt the clean, single-column ATS-friendly **Onyx** template philosophy and structured JSON resume concepts inspired by **[Reactive Resume](https://github.com/AmruthPillai/Reactive-Resume)** (by Amruth Pillai).
2. Gate every generated document through a deterministic Python print-audit validator (`pdf_print_audit.py`) that rejects pipe artifacts, placeholder tokens, and multi-page cover letters before a package can advance to submission.

## Consequences

- Visual typography and layout remain crisp, predictable, and recruiter-friendly.
- Formatting defects are caught automatically in CI and at runtime before a human ever reviews or submits an application.
