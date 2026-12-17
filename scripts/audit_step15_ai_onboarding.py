#!/usr/bin/env python3
"""Step 15 auditor for Direct AI Plug-and-Play Onboarding Pack."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Dict, List

REQUIRED_FILES = (
    "AGENTS.md",
    "CLAUDE.md",
    "GEMINI.md",
    ".cursorrules",
    "skills/career-tally/SKILL.md",
    "mcp-config.example.json",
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


def scan_text(label: str, text: str) -> List[str]:
    errors: List[str] = []
    if PRIVATE_IP_RE.search(text):
        errors.append(f"{label}: contains hardcoded private LAN IP")
    for pat in FORBIDDEN_PATTERNS:
        if pat.search(text):
            errors.append(f"{label}: matched forbidden pattern {pat.pattern}")
    return errors


def validate_skill_frontmatter(skill_text: str) -> List[str]:
    errors: List[str] = []
    if not skill_text.startswith("---\n"):
        return ["skills/career-tally/SKILL.md: missing YAML frontmatter header"]
    parts = skill_text.split("---\n", 2)
    if len(parts) < 3:
        return ["skills/career-tally/SKILL.md: unterminated YAML frontmatter"]
    fm = parts[1]
    if "name: career-tally" not in fm:
        errors.append("skills/career-tally/SKILL.md: missing 'name: career-tally' in frontmatter")
    if "description:" not in fm:
        errors.append("skills/career-tally/SKILL.md: missing 'description:' in frontmatter")
    return errors


def validate_mcp_config(raw_json: str) -> List[str]:
    errors: List[str] = []
    try:
        data = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        return [f"mcp-config.example.json: invalid JSON ({exc})"]

    server = data.get("mcpServers", {}).get("career-tally")
    if not isinstance(server, dict):
        return ["mcp-config.example.json: missing mcpServers.career-tally object"]
    if not str(server.get("url", "")).endswith("/mcp"):
        errors.append("mcp-config.example.json: url must end with /mcp")
    if not str(server.get("legacySseUrl", "")).endswith("/sse"):
        errors.append("mcp-config.example.json: legacySseUrl must end with /sse")
    auth = str(server.get("headers", {}).get("Authorization", ""))
    if not auth.startswith("Bearer "):
        errors.append("mcp-config.example.json: Authorization header must use Bearer token placeholder")
    tools = server.get("tools", [])
    expected_tools = {
        "career_tally_intake",
        "career_tally_prepare",
        "career_tally_check",
        "career_tally_status",
        "career_tally_feedback",
    }
    missing = sorted(expected_tools - set(tools))
    if missing:
        errors.append(f"mcp-config.example.json: missing MCP tools: {', '.join(missing)}")
    return errors


def audit_step15(root: Path) -> Dict[str, object]:
    errors: List[str] = []
    contents: Dict[str, str] = {}

    for rel in REQUIRED_FILES:
        path = root / rel
        if not path.is_file():
            errors.append(f"Missing required Step 15 file: {rel}")
            continue
        text = path.read_text(encoding="utf-8")
        contents[rel] = text
        errors.extend(scan_text(rel, text))

    if "skills/career-tally/SKILL.md" in contents:
        errors.extend(validate_skill_frontmatter(contents["skills/career-tally/SKILL.md"]))

    if "mcp-config.example.json" in contents:
        errors.extend(validate_mcp_config(contents["mcp-config.example.json"]))

    for doc in ("AGENTS.md", "CLAUDE.md", "GEMINI.md", ".cursorrules"):
        if doc in contents:
            if "human_submit_required: true" not in contents[doc]:
                errors.append(f"{doc}: must enforce 'human_submit_required: true'")
            if "Onyx" not in contents[doc]:
                errors.append(f"{doc}: must reference Reactive Resume Onyx print-audit rules")

    return {
        "status": "PASS" if not errors else "FAIL",
        "checked_files": len(REQUIRED_FILES),
        "error_count": len(errors),
        "errors": errors,
    }


def main() -> int:
    result = audit_step15(Path.cwd())
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
