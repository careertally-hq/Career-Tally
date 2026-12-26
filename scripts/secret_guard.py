#!/usr/bin/env python3
"""Redacted regex secret guard for Career-Tally and Google Drive sync hub.
Never prints secret values—reports only file path, line number, and rule name.
"""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path

PATTERNS = [
    ("BWS_ACCESS_TOKEN_LITERAL", re.compile(r"\b0\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9+/=_-]{20,}")),
    ("OPENAI_OR_SK_KEY", re.compile(r"\bsk-(?:proj-|or-v1-|live-|ant-)?[A-Za-z0-9_-]{24,}\b")),
    ("GITHUB_TOKEN", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b")),
    ("GITHUB_FINE_GRAINED_TOKEN", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{40,}\b")),
    ("AWS_ACCESS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("PRIVATE_KEY_HEADER", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----")),
]

SKIP_DIRS = {".git", "node_modules", "dist", ".vite", "__pycache__", ".cache"}
SKIP_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".zip", ".pdf", ".gguf", ".safetensors", ".gdoc"}


def scan_path(root: Path) -> list[tuple[str, int, str]]:
    hits: list[tuple[str, int, str]] = []
    if not root.exists():
        return hits
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fname in filenames:
            fpath = Path(dirpath) / fname
            if fpath.suffix.lower() in SKIP_EXTS:
                continue
            try:
                if fpath.stat().st_size > 2_000_000:
                    continue
                text = fpath.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            for idx, line in enumerate(text.splitlines(), 1):
                for rule_name, rx in PATTERNS:
                    if rx.search(line):
                        if "tests" in fpath.parts and re.search(r"(?:fake|dummy|placeholder|example|test[-_]|0000|1234)", line, re.I):
                            continue
                        hits.append((str(fpath), idx, rule_name))
    return hits


def main(argv: list[str]) -> int:
    roots = [Path(a) for a in argv] if argv else [
        Path(r"C:\Tools\Career-Tally"),
        Path(r"G:\My Drive\00_AI_Gemini-AntiGravity"),
    ]
    total_hits = 0
    for root in roots:
        hits = scan_path(root)
        total_hits += len(hits)
        print(f"SCAN_ROOT={root} EXPOSURES={len(hits)}")
        for path, line_no, rule in hits[:50]:
            print(f"  HIT {path}:{line_no} [{rule}]")
    return 1 if total_hits else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
