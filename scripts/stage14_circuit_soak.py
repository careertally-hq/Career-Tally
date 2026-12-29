#!/usr/bin/env python3
"""
Stage 14 Synthetic Circuit & GR-04 Soak Test for Career Tally.
Verifies live career-api (:3055) auth (401), UUID/schema validation (400),
GR-04 auto-submit block (422), and non-existent row lookup (404) without
mutating any real queue rows.

Usage (on PorterDojo or over LAN):
  python3 scripts/stage14_circuit_soak.py \
    --base-url http://127.0.0.1:3055 \
    --token-file /mnt/cache/appdata/career/secrets/career_api_token
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from typing import Any, Callable, Optional


@dataclass
class CheckResult:
    name: str
    expected_status: int
    actual_status: int
    passed: bool
    note: str = ""


def read_token_silent(token_file: Optional[str]) -> str:
    if token_file and os.path.exists(token_file):
        with open(token_file, "r", encoding="utf-8") as f:
            return f.read().strip()
    env_tok = os.environ.get("CAREER_API_TOKEN", "").strip()
    if env_tok:
        return env_tok
    raise RuntimeError("No API token found via --token-file or CAREER_API_TOKEN.")


def http_json(
    method: str,
    url: str,
    payload: Optional[dict[str, Any]] = None,
    token: Optional[str] = None,
    timeout: int = 10,
) -> tuple[int, dict[str, Any]]:
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "CareerTally-Stage14-Soak/1.1",
    }
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            body = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            body = {"raw_len": len(raw)}
        return e.code, body


def main() -> int:
    parser = argparse.ArgumentParser(description="Stage 14 live career-api GR-04 & contract soak test.")
    parser.add_argument("--base-url", default=os.environ.get("CAREER_API_URL", "http://127.0.0.1:3055"))
    parser.add_argument("--token-file", default="/mnt/cache/appdata/career/secrets/career_api_token")
    parser.add_argument(
        "--queue-id",
        default=str(uuid.uuid4()),
        help="Random non-existent UUID for safe read/validation probes.",
    )
    args = parser.parse_args()

    try:
        uuid.UUID(args.queue_id)
    except ValueError:
        print("ABORT: --queue-id must be a valid UUID", file=sys.stderr)
        return 2

    base = args.base_url.rstrip("/")
    token = read_token_silent(args.token_file)
    transition_url = f"{base}/v1/queue/{args.queue_id}/transition"
    bad_id_url = f"{base}/v1/queue/synthetic:stage14_invalid_id/transition"
    results: list[CheckResult] = []

    def record(
        name: str,
        expected: int,
        status: int,
        body: dict[str, Any],
        extra: Optional[Callable[[dict[str, Any]], bool]] = None,
    ) -> None:
        ok = (status == expected) and (extra(body) if extra else True)
        note = str(body.get("code") or body.get("error") or body.get("detail") or "")[:60]
        results.append(CheckResult(name, expected, status, ok, note))

    def has_gr04(b: dict[str, Any]) -> bool:
        return b.get("human_submit_required") is True

    # 0. Pre-flight sync-status & GR-04 invariant
    st, body = http_json("GET", f"{base}/v1/system/sync-status", token=token)
    record("preflight_sync_status", 200, st, body, has_gr04)

    # 1. 401 — Invalid bearer token
    st, body = http_json(
        "POST",
        transition_url,
        payload={"to_state": "queued_for_apply", "actor": "stage14_soak"},
        token="invalid-soak-token",
    )
    record("auth_invalid_token_401", 401, st, body)

    # 2. 400 — Non-UUID queue ID rejected cleanly
    st, body = http_json(
        "POST",
        bad_id_url,
        payload={"to_state": "queued_for_apply", "actor": "stage14_soak"},
        token=token,
    )
    record("invalid_queue_id_400", 400, st, body, has_gr04)

    # 3. 403 — GR-04 human_submit_required=false must be rejected
    st, body = http_json(
        "POST",
        transition_url,
        payload={
            "to_state": "submitted",
            "actor": "stage14_soak",
            "human_submit_required": False,
        },
        token=token,
    )
    record("gr04_auto_submit_block_403", 403, st, body, has_gr04)

    # 4. 400 — Missing actor rejected
    st, body = http_json(
        "POST",
        transition_url,
        payload={"to_state": "queued_for_apply", "human_submit_required": True},
        token=token,
    )
    record("missing_actor_400", 400, st, body, has_gr04)

    # 5. 400 — Invalid state rejected
    st, body = http_json(
        "POST",
        transition_url,
        payload={"to_state": "invalid_stage14_state", "actor": "stage14_soak"},
        token=token,
    )
    record("invalid_state_400", 400, st, body, has_gr04)

    # 6. 404 — Non-existent valid UUID returns 404 without mutating rows
    st, body = http_json(
        "POST",
        transition_url,
        payload={"to_state": "queued_for_apply", "actor": "stage14_soak"},
        token=token,
    )
    record("missing_uuid_lookup_404", 404, st, body, has_gr04)

    print(f"\nStage 14 Live Soak Results (queue_id={args.queue_id})")
    print("-" * 78)
    failed = 0
    for r in results:
        flag = "PASS" if r.passed else "FAIL"
        if not r.passed:
            failed += 1
        print(f"[{flag}] {r.name:<30} expected={r.expected_status} actual={r.actual_status} {r.note}")
    print("-" * 78)
    print(f"SUMMARY: {len(results) - failed}/{len(results)} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
