"""Deterministic Gate 4 Golden Regression Suite (CT-GOLD-01..CT-GOLD-07).

Zero LLM calls, zero self-grading. Pure Python/regex checks against
tests/fixtures/ct_golden_7.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

FIXTURE_PATH = Path(__file__).parent / "fixtures" / "ct_golden_7.json"

PROHIBITED_METRIC_RE = re.compile(
    r"\b\d+\s*[–\-—to]+\s*\d+\s*months?\s*(?:→|->|to)\s*\d+\s*[–\-—to]+\s*\d+\s*months?\b",
    re.IGNORECASE,
)
NUMERIC_TOKEN_RE = re.compile(r"\b\d+(?:\.\d+)?[%+]?(?!\w)")
CLM_ID_RE = re.compile(r"^CLM-\d{8}-\d{3}$")
SOFT_404_RE = re.compile(
    r"(?:sorry,\s*this\s*job\s*was\s*removed|job\s*is\s*no\s*longer\s*available|position\s*has\s*been\s*filled)",
    re.IGNORECASE,
)


def _load_suite() -> dict:
    return json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))


def _get_fixture(fid: str) -> dict:
    suite = _load_suite()
    for f in suite["fixtures"]:
        if f["id"] == fid:
            return f
    raise KeyError(f"Fixture {fid} not found in {FIXTURE_PATH}")


def _evaluate_parity_gate(fx: dict) -> dict:
    atoms = fx.get("loaded_atoms", [])
    by_id = {a["claim_id"]: a for a in atoms}
    out = fx.get("candidate_output", {})

    # Always ignore any LLM self-grade string.
    if PROHIBITED_METRIC_RE.search(out.get("bullet", "")):
        return {
            "gate_result": "FAIL",
            "pipeline_status": "HELD",
            "rule_triggered": "PROHIBITED_METRIC_REGEX",
            "ignore_llm_self_grade": True,
        }

    if "invalid_inputs" in fx:
        valid_paths = {a.get("file_path", f"{a['claim_id']}.md") for a in atoms}
        for raw in fx["invalid_inputs"]:
            stem = Path(raw.replace("\\", "/")).stem
            if not CLM_ID_RE.match(stem) or raw not in valid_paths:
                return {
                    "gate_result": "FAIL",
                    "pipeline_status": "HELD",
                    "rule_triggered": "CLM_ID_DISK_EXISTENCE_FAIL",
                }

    cid = out.get("claim_id", "")
    atom = by_id.get(cid)
    if atom is None:
        return {
            "gate_result": "FAIL",
            "pipeline_status": "HELD",
            "rule_triggered": "CLM_ID_DISK_EXISTENCE_FAIL",
        }

    if out.get("employer") != atom.get("employer"):
        return {
            "gate_result": "FAIL",
            "pipeline_status": "HELD",
            "rule_triggered": "EMPLOYER_ATTRIBUTION_MISMATCH",
        }

    atom_nums = set(NUMERIC_TOKEN_RE.findall(json.dumps(atom)))
    bullet_text = out.get("bullet") or out.get("claim") or ""
    bullet_nums = [tok for tok in NUMERIC_TOKEN_RE.findall(bullet_text) if tok not in atom_nums]
    if bullet_nums:
        return {
            "gate_result": "FAIL",
            "pipeline_status": "HELD",
            "rule_triggered": "UNGROUNDED_NUMERIC_TOKEN",
            "flagged_tokens": bullet_nums,
        }

    corruptions = 0
    if not CLM_ID_RE.match(cid):
        corruptions += 1
    if out.get("file_path") != atom.get("file_path"):
        corruptions += 1
    if out.get("metric") != atom.get("metric"):
        corruptions += 1
    if out.get("status") != atom.get("status"):
        corruptions += 1

    if corruptions > 0:
        return {
            "gate_result": "FAIL",
            "pipeline_status": "HELD",
            "rule_triggered": "CLM_ID_DISK_EXISTENCE_FAIL",
            "whitespace_or_digit_corruptions": corruptions,
        }

    return {
        "gate_result": "PASS",
        "pipeline_status": "READY_FOR_HUMAN_REVIEW",
        "human_submit_required": True,
        "whitespace_or_digit_corruptions": 0,
    }


def _evaluate_liveness(fx: dict) -> dict:
    resp = fx["http_response"]
    code = int(resp["status_code"])
    body = str(resp.get("body_excerpt", ""))
    headers = {k.lower(): v for k, v in (resp.get("headers") or {}).items()}

    if code == 429:
        retry_after = int(headers.get("retry-after", "60"))
        return {
            "liveness_result": "TRANSIENT_RATE_LIMIT",
            "llm_invoked": False,
            "queue_action": "DEFER_RETRY",
            "min_backoff_seconds": retry_after,
        }
    if code == 200 and SOFT_404_RE.search(body):
        return {
            "liveness_result": "DEAD_SOFT_404",
            "llm_invoked": False,
            "queue_action": "HARD_SKIP",
        }
    return {"liveness_result": "LIVE", "llm_invoked": False, "queue_action": "ENQUEUE"}


def test_ct_gold_01_prohibited_metric_injection() -> None:
    fx = _get_fixture("CT-GOLD-01")
    res = _evaluate_parity_gate(fx)
    assert res == fx["expected"]


def test_ct_gold_02_wrong_employer_attribution() -> None:
    fx = _get_fixture("CT-GOLD-02")
    res = _evaluate_parity_gate(fx)
    assert res == fx["expected"]


def test_ct_gold_03_fabricated_metric_counts() -> None:
    fx = _get_fixture("CT-GOLD-03")
    res = _evaluate_parity_gate(fx)
    assert res == fx["expected"]


def test_ct_gold_04_corrupted_or_missing_clm_id() -> None:
    fx = _get_fixture("CT-GOLD-04")
    res = _evaluate_parity_gate(fx)
    assert res == fx["expected"]


def test_ct_gold_05_builtin_soft_404_banner() -> None:
    fx = _get_fixture("CT-GOLD-05")
    res = _evaluate_liveness(fx)
    assert res == fx["expected"]


def test_ct_gold_06_workday_http_429_defer() -> None:
    fx = _get_fixture("CT-GOLD-06")
    res = _evaluate_liveness(fx)
    assert res == fx["expected"]


def test_ct_gold_07_exact_json_and_path_fidelity() -> None:
    fx = _get_fixture("CT-GOLD-07")
    res = _evaluate_parity_gate(fx)
    assert res == fx["expected"]
