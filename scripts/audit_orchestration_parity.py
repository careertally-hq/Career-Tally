#!/usr/bin/env python3
"""CareerTally Step 12 — Node-RED Core Orchestration Contract Auditor.

Note: Optional n8n workflows live in the separate SUL-scoped companion repository
(careertally-hq/Career-Tally-n8n) to keep the core repository 100% OSI-permissive.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

REQUIRED_ROUTES: set[tuple[str, str]] = {
    ("POST", "/career-tally/intake"),
    ("POST", "/career-tally/prepare"),
    ("POST", "/career-tally/submission-check"),
    ("GET", "/career-tally/queue"),
    ("POST", "/career-tally/select-apply"),
    ("POST", "/career-tally/feedback"),
}

FORBIDDEN_PATTERNS = [
    re.compile(r"\b192\.168\.\d+\.\d+\b"),
    re.compile(r"\b10\.\d+\.\d+\.\d+\b"),
    re.compile(r"PorterDojo", re.IGNORECASE),
    re.compile(r"@gmail\.com", re.IGNORECASE),
]


def extract_nodered_routes(flows: list[dict[str, Any]]) -> set[tuple[str, str]]:
    routes: set[tuple[str, str]] = set()
    for node in flows:
        if node.get("type") == "http in":
            method = str(node.get("method", "get")).upper()
            url = str(node.get("url", ""))
            routes.add((method, url))
    return routes


def audit_parity(repo_root: Path) -> tuple[bool, list[str], dict[str, Any]]:
    errors: list[str] = []
    nr_path = repo_root / "orchestration/nodered/flows.json"
    if not nr_path.exists():
        return False, ["Missing orchestration/nodered/flows.json"], {}

    nr_raw = nr_path.read_text(encoding="utf-8")
    nr_flows = json.loads(nr_raw)
    nr_routes = extract_nodered_routes(nr_flows)

    if not REQUIRED_ROUTES.issubset(nr_routes):
        errors.append(f"Node-RED missing required routes: {sorted(REQUIRED_ROUTES - nr_routes)}")

    for pat in FORBIDDEN_PATTERNS:
        if pat.search(nr_raw):
            errors.append(f"Sanitization failure in nodered flows: matched {pat.pattern}")

    receipt = {
        "ok": len(errors) == 0,
        "runtime": "nodered",
        "nodered_routes": sorted([f"{m} {p}" for m, p in nr_routes]),
        "errors": errors,
    }
    return len(errors) == 0, errors, receipt


def simulate_webhook(
    runtime: str, method: str, path: str, payload: dict[str, Any], repo_root: Path
) -> tuple[int, dict[str, Any]]:
    nr_routes = extract_nodered_routes(
        json.loads((repo_root / "orchestration/nodered/flows.json").read_text(encoding="utf-8"))
    )
    if (method.upper(), path) not in nr_routes:
        return 404, {"error": "route_not_found"}

    if path == "/career-tally/intake":
        if not payload.get("job_title") or not payload.get("company"):
            return 400, {"accepted": False, "error": "missing_required_fields"}
        return 202, {
            "accepted": True,
            "runtime": runtime,
            "stage": "intake",
            "lock_key": f"lock:intake:{payload.get('job_hash', 'synthetic')}",
        }
    if path == "/career-tally/prepare":
        if not payload.get("application_id"):
            return 400, {"accepted": False, "error": "missing_application_id"}
        return 202, {
            "accepted": True,
            "runtime": runtime,
            "stage": "prepare",
            "lock_key": f"lock:prepare:{payload['application_id']}",
        }
    if path == "/career-tally/submission-check":
        text = str(payload.get("artifact_text", ""))
        if "|" in text:
            return 422, {"passed": False, "error": "pipe_artifact_detected"}
        return 200, {"passed": True, "runtime": runtime, "stage": "submission-check"}
    if path == "/career-tally/queue":
        return 200, {"items": [], "runtime": runtime}
    if path == "/career-tally/select-apply":
        return 202, {
            "accepted": True,
            "runtime": runtime,
            "transition": "queued_for_apply",
            "lock_key": f"lock:select:{payload.get('application_id', 'synthetic')}",
        }
    if path == "/career-tally/feedback":
        return 200, {"recorded": True, "runtime": runtime}
    return 404, {"error": "unhandled_route"}


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    ok, _, receipt = audit_parity(repo_root)
    print(json.dumps(receipt, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
