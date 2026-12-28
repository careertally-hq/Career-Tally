"""Tests for resume circuit breaker, provenance guard, CAS locking, and GR-04."""
from __future__ import annotations

import pathlib
import sys
import pytest

SRC_PARENT = str(pathlib.Path(__file__).resolve().parents[1])
if SRC_PARENT not in sys.path:
    sys.path.insert(0, SRC_PARENT)

from src.queue_routes import InMemoryQueueRepository, transition_queue_item
from src.resume_circuit_breaker import (
    CircuitError,
    QueueItem,
    ResumeState,
    SessionContext,
    evaluate_transition,
)


def _session(tenant: str = "default", actor: str = "human_reviewer", auth: bool = True) -> SessionContext:
    return SessionContext(tenant_id=tenant, actor=actor, authenticated=auth)


def _item(**overrides) -> QueueItem:
    base = dict(
        item_id="11111111-1111-4111-8111-111111111111",
        tenant_id="default",
        state=ResumeState.QUEUED_FOR_APPLY,
        revision=1,
        loop_count=0,
        max_loops=3,
        evidence_atom_ids=["atom-001"],
        human_submit_required=True,
    )
    base.update(overrides)
    return QueueItem(**base)


def test_401_on_unauthenticated_session() -> None:
    with pytest.raises(CircuitError) as exc:
        evaluate_transition(_session(auth=False), _item(), ResumeState.APPLY_PREPPED, expected_revision=1)
    assert exc.value.status_code == 401
    assert exc.value.to_payload()["human_submit_required"] is True


def test_409_on_stale_revision_cas() -> None:
    item = _item(revision=2)
    repo = InMemoryQueueRepository(items={item.item_id: item})
    with pytest.raises(CircuitError) as exc:
        transition_queue_item(repo, _session(), item.item_id, ResumeState.APPLY_PREPPED, expected_revision=1)
    assert exc.value.status_code == 409
    assert exc.value.code == "STALE_REVISION"


def test_409_on_duplicate_terminal_state() -> None:
    item = _item(state=ResumeState.SUBMITTED, revision=3)
    with pytest.raises(CircuitError) as exc:
        evaluate_transition(_session(), item, ResumeState.SUBMITTED, expected_revision=3, human_confirmed=True)
    assert exc.value.status_code == 409
    assert exc.value.code == "DUPLICATE_TERMINAL_STATE"


def test_422_on_missing_or_unverified_provenance() -> None:
    item = _item(evidence_atom_ids=[])
    with pytest.raises(CircuitError) as exc:
        evaluate_transition(_session(), item, ResumeState.APPLY_PREPPED, expected_revision=1)
    assert exc.value.status_code == 422
    assert exc.value.code == "PROVENANCE_REQUIRED"

    with pytest.raises(CircuitError) as exc2:
        evaluate_transition(
            _session(),
            _item(),
            ResumeState.APPLY_PREPPED,
            expected_revision=1,
            atom_ids=["atom-ghost"],
            verified_atom_ids={"atom-001"},
        )
    assert exc2.value.status_code == 422
    assert exc2.value.code == "UNVERIFIED_EVIDENCE_ATOM"


def test_422_on_loop_cap_exceeded() -> None:
    item = _item(loop_count=3, max_loops=3)
    with pytest.raises(CircuitError) as exc:
        evaluate_transition(_session(), item, ResumeState.APPLY_PREPPED, expected_revision=1, increment_loop=True)
    assert exc.value.status_code == 422
    assert exc.value.code == "CIRCUIT_BREAKER_OPEN"


def test_gr04_blocks_unattended_submit_and_allows_confirmed_transition() -> None:
    item = _item(state=ResumeState.READY_FOR_HUMAN_SUBMIT, revision=4)
    repo = InMemoryQueueRepository(items={item.item_id: item})

    with pytest.raises(CircuitError) as exc:
        transition_queue_item(
            repo,
            _session(),
            item.item_id,
            ResumeState.SUBMITTED,
            expected_revision=4,
            human_confirmed=False,
        )
    assert exc.value.status_code == 422
    assert exc.value.code == "HUMAN_CONFIRMATION_REQUIRED"

    result = transition_queue_item(
        repo,
        _session(),
        item.item_id,
        ResumeState.SUBMITTED,
        expected_revision=4,
        human_confirmed=True,
    )
    assert result["state"] == "submitted"
    assert result["revision"] == 5
    assert result["human_submit_required"] is True
