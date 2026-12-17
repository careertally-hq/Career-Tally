#!/usr/bin/env python3
"""CareerTally Step 10 — Onyx Resume & Cover Letter Print-Audit Gate.

Validates:
1. Onyx resume JSON contract conformance (template_id, required fields, no pipes).
2. Zero pipe ('|') artifacts in resume or cover-letter text.
3. Zero unresolved placeholder tokens ([TBD], [Insert, {{, }}, TODO:).
4. Cover letter strict 1-page bound (<= 1 PDF page or <= 420 words / <= 45 lines).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

PLACEHOLDER_PATTERNS = [
    re.compile(r"\[TBD\]", re.IGNORECASE),
    re.compile(r"\[Insert\b", re.IGNORECASE),
    re.compile(r"\{\{.*?\}\}"),
    re.compile(r"\bTODO:", re.IGNORECASE),
]

MAX_COVER_LETTER_WORDS = 420
MAX_COVER_LETTER_LINES = 45


def _collect_strings(obj: Any) -> list[str]:
    if isinstance(obj, str):
        return [obj]
    if isinstance(obj, list):
        out: list[str] = []
        for item in obj:
            out.extend(_collect_strings(item))
        return out
    if isinstance(obj, dict):
        out = []
        for val in obj.values():
            out.extend(_collect_strings(val))
        return out
    return []


def check_text_hygiene(label: str, text: str) -> list[str]:
    errors: list[str] = []
    if not text.strip():
        errors.append(f"{label}: content is empty.")
        return errors
    if "|" in text:
        errors.append(f"{label}: pipe character ('|') detected; use bullet or em-dash separators instead.")
    for pat in PLACEHOLDER_PATTERNS:
        if pat.search(text):
            errors.append(f"{label}: unresolved placeholder token matching '{pat.pattern}' detected.")
    return errors


def audit_onyx_resume_json(path: Path) -> list[str]:
    errors: list[str] = []
    data = json.loads(path.read_text(encoding="utf-8"))

    for key in ("schema_version", "template", "layout", "basics", "work", "skills"):
        if key not in data:
            errors.append(f"resume: missing required top-level key '{key}'.")

    template = data.get("template", {})
    if template.get("engine") != "reactive-resume":
        errors.append("resume.template.engine must be 'reactive-resume'.")
    if template.get("template_id") not in ("onyx", "onyx-custom"):
        errors.append("resume.template.template_id must be 'onyx' or 'onyx-custom'.")

    layout = data.get("layout", {})
    if layout.get("strict_no_pipes") is not True:
        errors.append("resume.layout.strict_no_pipes must be true.")
    if layout.get("page_size") not in ("letter", "a4"):
        errors.append("resume.layout.page_size must be 'letter' or 'a4'.")

    all_text = "\n".join(_collect_strings(data))
    errors.extend(check_text_hygiene("resume", all_text))
    return errors


def audit_cover_letter(path: Path) -> list[str]:
    errors: list[str] = []
    if path.suffix.lower() == ".pdf":
        try:
            from pypdf import PdfReader  # type: ignore
        except ImportError:
            return ["cover_letter: pypdf is required to inspect PDF binaries."]
        reader = PdfReader(str(path))
        if len(reader.pages) > 1:
            errors.append(f"cover_letter: PDF has {len(reader.pages)} pages; strict 1-page limit exceeded.")
        text = "\n".join((p.extract_text() or "") for p in reader.pages)
    else:
        text = path.read_text(encoding="utf-8")
        words = len(text.split())
        lines = len([ln for ln in text.splitlines() if ln.strip()])
        if words > MAX_COVER_LETTER_WORDS:
            errors.append(f"cover_letter: {words} words exceeds strict 1-page limit ({MAX_COVER_LETTER_WORDS}).")
        if lines > MAX_COVER_LETTER_LINES:
            errors.append(f"cover_letter: {lines} non-empty lines exceeds strict 1-page limit ({MAX_COVER_LETTER_LINES}).")

    errors.extend(check_text_hygiene("cover_letter", text))
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="CareerTally Step 10 Onyx Print-Audit Gate")
    parser.add_argument("--resume", type=Path, required=True, help="Path to Onyx resume JSON")
    parser.add_argument("--cover-letter", type=Path, required=True, help="Path to cover letter (.md, .txt, or .pdf)")
    parser.add_argument("--report", type=Path, default=None, help="Optional JSON audit receipt output path")
    args = parser.parse_args()

    errors: list[str] = []
    errors.extend(audit_onyx_resume_json(args.resume))
    errors.extend(audit_cover_letter(args.cover_letter))

    receipt = {
        "status": "PASS" if not errors else "FAIL",
        "resume": str(args.resume),
        "cover_letter": str(args.cover_letter),
        "error_count": len(errors),
        "errors": errors,
    }

    if args.report:
        args.report.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")

    print(json.dumps(receipt, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())