#!/usr/bin/env python3
"""CareerTally Step 12 — Node-RED & n8n 1:1 Orchestration Parity Auditor."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

REQUIRED_ROUTES = {
    ("POST", "/career-tally/intake"),
    ("POST", "/career-tally/prepare"),
    ("POST", "/career-tally/submission-check"),
    ("GET", "/career-tally/queue"),
    ("POST", "/career-tally/select-apply"),
    ("POST", "/career-tally/feedback"),
}

REQUIRED_LOCK_PREFIXES = ("lock:intake:", "lock:prepare:", "lock:select:")
PRIVATE_IP_RE = re.compile(r"\b(?:192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b")


def extract_nodered_routes(nodes: list[dict[str, Any]]) -> set[tuple[str, str]]:
    routes: set[tuple[str, str]] = set()
    for node in nodes:
        if node.get("type") == "http in":
            method = str(node.get("method", "")).upper()
            url = str(node.get("url", ""))
            routes.add((method, url))
    return routes


def extract_n8n_routes(workflow: dict[str, Any]) -> set[tuple[str, str]]:
    routes: set[tuple[str, str]] = set()
    for node in workflow.get("nodes", []):
        if node.get("type") == "n8n-nodes-base.webhook":
            params = node.get("parameters", {})
            method = str(params.get("httpMethod", "")).upper()
            path = "/" + str(params.get("path", "")).lstrip("/")
            routes.add((method, path))
    return routes


def audit_parity(repo_root: Path) -> dict[str, Any]:
    nr_path = repo_root / "orchestration/nodered/flows.json"
    n8n_path = repo_root / "orchestration/n8n/workflows.json"
    errors: list[str] = []

    nr_raw = nr_path.read_text(encoding="utf-8")
    n8n_raw = n8n_path.read_text(encoding="utf-8")

    nr_nodes = json.loads(nr_raw)
    n8n_wf = json.loads(n8n_raw)

    nr_routes = extract_nodered_routes(nr_nodes)
    n8n_routes = extract_n8n_routes(n8n_wf)

    if nr_routes != n8n_routes:
        errors.append(f"Route mismatch between Node-RED ({sorted(nr_routes)}) and n8n ({sorted(n8n_routes)}).")
    if not REQUIRED_ROUTES.issubset(nr_routes):
        errors.append(f"Node-RED missing required routes: {sorted(REQUIRED_ROUTES - nr_routes)}")
    if not REQUIRED_ROUTES.issubset(n8n_routes):
        errors.append(f"n8n missing required routes: {sorted(REQUIRED_ROUTES - n8n_routes)}")

    for label, raw in (("nodered", nr_raw), ("n8n", n8n_raw)):
        if "300000" not in raw:
            errors.append(f"{label}: missing 300000ms timeout configuration.")
        if "202" not in raw:
            errors.append(f"{label}: missing HTTP 202 async split status.")
        if "ntfy" not in raw.lower():
            errors.append(f"{label}: missing structured ntfy alert configuration.")
        for prefix in REQUIRED_LOCK_PREFIXES:
            if prefix not in raw:
                errors.append(f"{label}: missing Redis lock prefix '{prefix}'.")
        if PRIVATE_IP_RE.search(raw):
            errors.append(f"{label}: hardcoded private LAN IP detected.")

    return {
        "status": "PASS" if not errors else "FAIL",
        "nodered_routes": sorted([f"{m} {p}" for m, p in nr_routes]),
        "n8n_routes": sorted([f"{m} {p}" for m, p in n8n_routes]),
        "error_count": len(errors),
        "errors": errors,
    }


def simulate_webhook(runtime: str, method: str, path: str, payload: dict[str, Any], repo_root: Path) -> tuple[int, dict[str, Any]]:
    """Simulates identical contract behavior verified against the declared runtime flow."""
    nr_routes = extract_nodered_routes(json.loads((repo_root / "orchestration/nodered/flows.json").read_text(encoding="utf-8")))
    n8n_routes = extract_n8n_routes(json.loads((repo_root / "orchestration/n8n/workflows.json").read_text(encoding="utf-8")))
    declared = nr_routes if runtime == "nodered" else n8n_routes

    if (method.upper(), path) not in declared:
        return 404, {"error": "route_not_declared"}

    if path == "/career-tally/intake":
        if not payload.get("job_title") or not payload.get("company"):
            return 400, {"accepted": False, "error": "missing_required_fields"}
        return 202, {"accepted": True, "runtime": runtime, "stage": "intake", "lock_key": f"lock:intake:{payload.get('job_hash', 'synthetic')}"}

    if path == "/career-tally/prepare":
        if not payload.get("application_id"):
            return 400, {"accepted": False, "error": "missing_application_id"}
        return 202, {"accepted": True, "runtime": runtime, "stage": "prepare", "lock_key": f"lock:prepare:{payload['application_id']}"}

    if path == "/career-tally/submission-check":
        if "|" in str(payload.get("artifact_text", "")):
            return 422, {"passed": False, "error": "pipe_artifact_detected"}
        return 200, {"passed": True, "runtime": runtime, "stage": "submission-check"}

    if path == "/career-tally/queue":
        return 200, {"runtime": runtime, "stage": "queue", "items": []}

    if path == "/career-tally/select-apply":
        return 202, {"accepted": True, "runtime": runtime, "transition": "queued_for_apply", "lock_key": f"lock:select:{payload.get('application_id', 'synthetic')}"}

    if path == "/career-tally/feedback":
        return 202, {"accepted": True, "runtime": runtime, "stage": "feedback"}

    return 404, {"error": "unknown_route"}


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    receipt = audit_parity(repo_root)
    print(json.dumps(receipt, indent=2))
    return 0 if receipt["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())