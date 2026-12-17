#!/usr/bin/env python3
"""Step 14 auditor for cross-OS hosting guides and bootstrap scripts."""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List

REQUIRED_FILES = (
    "docs/hosting/MACOS.md",
    "docs/hosting/LINUX_UNRAID.md",
    "docs/hosting/WINDOWS_WSL2.md",
    "scripts/bootstrap.sh",
    "scripts/bootstrap.sh.sha256",
    "scripts/bootstrap.ps1",
    "scripts/bootstrap.bat",
)

PRIVATE_IP_RE = re.compile(
    r"\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
    r"172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})\b"
)
FORBIDDEN_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9_-]{16,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bbws\.[A-Za-z0-9._-]{16,}\b"),
    re.compile(r"(?i)\b(?:porterdojo|gimal1992|dillon\s+porter)\b"),
]


def verify_sha256(root: Path) -> List[str]:
    errors: List[str] = []
    sh_path = root / "scripts/bootstrap.sh"
    sha_path = root / "scripts/bootstrap.sh.sha256"
    if not sh_path.is_file() or not sha_path.is_file():
        return ["Missing scripts/bootstrap.sh or scripts/bootstrap.sh.sha256"]

    raw_bytes = sh_path.read_bytes()
    if b"\r\n" in raw_bytes:
        errors.append("scripts/bootstrap.sh contains CRLF line endings (must be LF)")

    actual = hashlib.sha256(raw_bytes).hexdigest()
    sha_line = sha_path.read_text(encoding="utf-8").strip()
    parts = sha_line.split()
    if len(parts) != 2 or parts[1] != "bootstrap.sh":
        errors.append(f"scripts/bootstrap.sh.sha256 malformed: {sha_line!r}")
    elif parts[0].lower() != actual.lower():
        errors.append(f"SHA-256 mismatch: expected {parts[0]}, actual {actual}")
    return errors


def audit_step14(root: Path) -> Dict[str, object]:
    errors: List[str] = []
    checks: Dict[str, str] = {}

    for rel in REQUIRED_FILES:
        path = root / rel
        if not path.is_file():
            errors.append(f"Missing required Step 14 file: {rel}")
            continue
        text = path.read_text(encoding="utf-8")
        if PRIVATE_IP_RE.search(text):
            errors.append(f"{rel}: contains hardcoded private LAN IP")
        for pat in FORBIDDEN_PATTERNS:
            if pat.search(text):
                errors.append(f"{rel}: matched forbidden pattern {pat.pattern}")

    errors.extend(verify_sha256(root))

    if os.name != "nt" and shutil.which("bash"):
        syntax = subprocess.run(["bash", "-n", str(root / "scripts/bootstrap.sh")], capture_output=True, text=True)
        checks["bash_syntax"] = "PASS" if syntax.returncode == 0 else syntax.stderr.strip()
        if syntax.returncode != 0:
            errors.append(f"bash -n failed: {syntax.stderr.strip()}")
        for rt in ("nodered", "n8n"):
            dry = subprocess.run(
                ["bash", str(root / "scripts/bootstrap.sh"), "--dry-run", "--runtime", rt],
                capture_output=True,
                text=True,
            )
            checks[f"bash_dry_run_{rt}"] = "PASS" if dry.returncode == 0 else dry.stderr.strip()
            if dry.returncode != 0:
                errors.append(f"bootstrap.sh --dry-run ({rt}) failed: {dry.stderr.strip()}")
    else:
        checks["bash_syntax"] = "SKIPPED_NO_BASH"

    return {
        "status": "PASS" if not errors else "FAIL",
        "checked_files": len(REQUIRED_FILES),
        "checks": checks,
        "error_count": len(errors),
        "errors": errors,
    }


def main() -> int:
    result = audit_step14(Path.cwd())
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
