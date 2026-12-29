"""Deterministic LLM response validation, fence stripping, and retry budget guard (CT-03).

Treats all upstream LiteLLM / OpenGateway / OpenRouter responses as untrusted I/O:
- Strips Markdown code fences deterministically.
- Rejects null/empty content, malformed JSON, non-object JSON, and missing/null required fields.
- Applies capped exponential backoff retries and fails closed to `needs_review` on exhaustion.
- Always preserves `human_submit_required=True` (GR-04).
"""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass
from typing import Any, Callable, Iterable

_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*\r?\n?(.*?)\r?\n?```\s*$", re.DOTALL | re.IGNORECASE)

# Canonical Stage A/B/C required JSON fields for CT-03 callers.
STAGE_REQUIRED_FIELDS: dict[str, tuple[str, ...]] = {
    "A": ("role_summary", "requirements", "fit_signals"),
    "B": ("bullets", "evidence_atom_ids"),
    "C": ("verdict", "issues", "human_submit_required"),
}


class LLMGuardError(Exception):
    """Raised when an LLM response fails deterministic validation."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class LLMGuardResult:
    ok: bool
    data: dict[str, Any] | None = None
    attempts: int = 0
    error_code: str | None = None
    error_message: str | None = None
    fallback_state: str | None = None
    human_submit_required: bool = True


def strip_code_fences(raw: str) -> str:
    """Deterministically strip outer Markdown ``` or ```json fences."""
    cleaned = raw.strip()
    match = _FENCE_RE.match(cleaned)
    return match.group(1).strip() if match else cleaned


def parse_validated_json(
    raw: str | None,
    required_fields: Iterable[str] = (),
) -> dict[str, Any]:
    """Parse and validate a JSON object from an untrusted LLM string response."""
    if raw is None or not isinstance(raw, str) or not raw.strip():
        raise LLMGuardError("EMPTY_LLM_RESPONSE", "LLM returned null or empty content.")

    cleaned = strip_code_fences(raw)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise LLMGuardError("MALFORMED_JSON", f"Invalid JSON from LLM: {exc.msg}") from exc

    if not isinstance(parsed, dict):
        raise LLMGuardError("INVALID_JSON_SHAPE", "Expected a top-level JSON object from LLM.")

    missing = [f for f in required_fields if f not in parsed or parsed[f] is None]
    if missing:
        raise LLMGuardError(
            "MISSING_REQUIRED_FIELDS",
            f"LLM JSON missing required field(s): {', '.join(missing)}.",
        )
    return parsed


def call_with_retry_budget(
    call_fn: Callable[[], str | None],
    *,
    required_fields: Iterable[str] = (),
    max_retries: int = 2,
    base_delay_s: float = 0.25,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> LLMGuardResult:
    """Execute an LLM call with capped retries and fail closed to `needs_review`."""
    fields = tuple(required_fields)
    last_code = "LLM_CALL_FAILED"
    last_msg = "Unknown failure"

    for attempt in range(1, max_retries + 2):
        try:
            raw = call_fn()
            data = parse_validated_json(raw, required_fields=fields)
            return LLMGuardResult(ok=True, data=data, attempts=attempt, human_submit_required=True)
        except LLMGuardError as exc:
            last_code, last_msg = exc.code, exc.message
        except Exception as exc:  # treat all upstream HTTP/timeout errors as untrusted I/O
            last_code, last_msg = "UPSTREAM_ERROR", str(exc)[:200]

        if attempt <= max_retries and base_delay_s > 0:
            sleep_fn(base_delay_s * (2 ** (attempt - 1)))

    return LLMGuardResult(
        ok=False,
        data=None,
        attempts=max_retries + 1,
        error_code=last_code,
        error_message=last_msg,
        fallback_state="needs_review",
        human_submit_required=True,
    )


def guard_stage_output(
    stage: str,
    call_fn: Callable[[], str | None],
    *,
    max_retries: int = 2,
    base_delay_s: float = 0.25,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> LLMGuardResult:
    """Validate an untrusted Stage A/B/C LLM response with fail-closed `needs_review` fallback."""
    key = stage.strip().upper()
    if key not in STAGE_REQUIRED_FIELDS:
        raise ValueError(f"Unsupported stage '{stage}'. Expected one of: {', '.join(sorted(STAGE_REQUIRED_FIELDS))}.")
    return call_with_retry_budget(
        call_fn,
        required_fields=STAGE_REQUIRED_FIELDS[key],
        max_retries=max_retries,
        base_delay_s=base_delay_s,
        sleep_fn=sleep_fn,
    )
