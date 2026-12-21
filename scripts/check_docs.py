#!/usr/bin/env python3
"""Dependency-free documentation quality gate; no network or private data access."""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = [
    "README.md", "AGENTS.md", "SECURITY.md", "CONTRIBUTING.md",
    "docs/01-product/REQUIREMENTS.md",
    "docs/02-architecture/ARCHITECTURE.md",
    "docs/03-governance/CKD_INTEGRATION_CONTRACT.md",
    "docs/03-governance/EVIDENCE_AUTHORIZATION_MODEL.md",
    "docs/06-testing/EVIDENCE_GROUNDING_TEST_MATRIX.md",
    "docs/08-decisions/ADR-003-ckd-interface-boundary.md",
]
problems = []
for rel in REQUIRED:
    if not (ROOT / rel).is_file():
        problems.append(f"missing required: {rel}")
for path in sorted(ROOT.rglob("*.md")):
    if any(part in {".git", "node_modules", "dist"} for part in path.parts):
        continue
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        problems.append(f"empty document: {path.relative_to(ROOT)}")
    for target in re.findall(r"(?<!!)\[[^\]]+\]\(([^)]+)\)", text):
        if target.startswith(("http://", "https://", "mailto:", "#")):
            continue
        relative = target.split("#", 1)[0].split("?", 1)[0]
        if relative and not (path.parent / relative).exists():
            problems.append(f"broken local link: {path.relative_to(ROOT)} => {target}")
    if "\x00" in text:
        problems.append(f"embedded NUL: {path.relative_to(ROOT)}")
for problem in problems:
    print("FAIL:", problem, file=sys.stderr)
if problems:
    sys.exit(1)
print("PASS: required documents present; nonempty Markdown; local relative link targets exist")
