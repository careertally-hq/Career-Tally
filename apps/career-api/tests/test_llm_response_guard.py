"""Unit tests for CT-03 LLM response guard, fence stripping, and retry budget."""
from __future__ import annotations

import pathlib
import sys

import pytest

SRC_DIR = pathlib.Path(__file__).resolve().parents[1] / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from llm_response_guard import (  # noqa: E402
    LLMGuardError,
    STAGE_REQUIRED_FIELDS,
    call_with_retry_budget,
    guard_stage_output,
    parse_validated_json,
    strip_code_fences,
)


def test_strip_code_fences_handles_json_and_plain() -> None:
    assert strip_code_fences('```json\n{"a": 1}\n```') == '{"a": 1}'
    assert strip_code_fences('```\n{"b": 2}\n```') == '{"b": 2}'
    assert strip_code_fences('  {"c": 3}  ') == '{"c": 3}'


def test_parse_validated_json_rejects_empty_malformed_and_missing_fields() -> None:
    with pytest.raises(LLMGuardError) as exc_empty:
        parse_validated_json(None, ("summary",))
    assert exc_empty.value.code == "EMPTY_LLM_RESPONSE"

    with pytest.raises(LLMGuardError) as exc_bad:
        parse_validated_json("{not valid json", ("summary",))
    assert exc_bad.value.code == "MALFORMED_JSON"

    with pytest.raises(LLMGuardError) as exc_arr:
        parse_validated_json('["not", "an", "object"]')
    assert exc_arr.value.code == "INVALID_JSON_SHAPE"

    with pytest.raises(LLMGuardError) as exc_missing:
        parse_validated_json('```json\n{"summary": "ok"}\n```', ("summary", "evidence_atom_ids"))
    assert exc_missing.value.code == "MISSING_REQUIRED_FIELDS"


def test_call_with_retry_budget_recovers_on_second_attempt() -> None:
    responses = iter(["", '```json\n{"stage": "A", "ok": true}\n```'])
    sleeps: list[float] = []

    res = call_with_retry_budget(
        lambda: next(responses),
        required_fields=("stage", "ok"),
        max_retries=2,
        base_delay_s=0.1,
        sleep_fn=sleeps.append,
    )
    assert res.ok is True
    assert res.attempts == 2
    assert res.data == {"stage": "A", "ok": True}
    assert res.human_submit_required is True
    assert sleeps == [0.1]


def test_call_with_retry_budget_fails_closed_to_needs_review() -> None:
    sleeps: list[float] = []

    def always_timeout() -> str:
        raise TimeoutError("upstream timeout")

    res = call_with_retry_budget(
        always_timeout,
        required_fields=("stage",),
        max_retries=2,
        base_delay_s=0.2,
        sleep_fn=sleeps.append,
    )
    assert res.ok is False
    assert res.attempts == 3
    assert res.error_code == "UPSTREAM_ERROR"
    assert res.fallback_state == "needs_review"
    assert res.human_submit_required is True
    assert sleeps == [0.2, 0.4]


def test_guard_stage_output_enforces_stage_contracts() -> None:
    assert set(STAGE_REQUIRED_FIELDS) == {"A", "B", "C"}
    ok = guard_stage_output(
        "B",
        lambda: '```json\n{"bullets": ["Shipped API"], "evidence_atom_ids": ["atom:1"]}\n```',
        max_retries=1,
        sleep_fn=lambda _: None,
    )
    assert ok.ok is True
    assert ok.data == {"bullets": ["Shipped API"], "evidence_atom_ids": ["atom:1"]}

    bad = guard_stage_output(
        "C",
        lambda: '{"verdict": "pass"}',
        max_retries=1,
        base_delay_s=0.0,
    )
    assert bad.ok is False
    assert bad.error_code == "MISSING_REQUIRED_FIELDS"
    assert bad.fallback_state == "needs_review"
    assert bad.human_submit_required is True

    with pytest.raises(ValueError):
        guard_stage_output("Z", lambda: "{}")
