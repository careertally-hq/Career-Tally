"""Deterministic resume-loop circuit breaker, provenance guard, and GR-04 handoff.

Enforces:
- Authenticated SessionContext (401 on missing/blank tenant or actor).
- Atomic optimistic-locking transitions (409 on stale revision or duplicate terminal state).
- Strict Evidence Atom provenance and loop cap max_loops=3 (422).
- GR-04 human-in-the-loop gate (human_submit_required=True always).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Iterable


class ResumeState(str, Enum):
    AUDITED = "audited"
    QUEUED_FOR_APPLY = "queued_for_apply"
    APPLY_PREPPED = "apply_prepped"
    NEEDS_REVIEW = "needs_review"
    READY_FOR_HUMAN_SUBMIT = "ready_for_human_submit"
    SUBMITTED = "submitted"
    SKIPPED = "skipped"


TERMINAL_STATES = frozenset({ResumeState.SUBMITTED, ResumeState.SKIPPED})


class CircuitError(Exception):
    """Typed HTTP-mapped guard exception for queue and resume transitions."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.human_submit_required = True

    def to_payload(self) -> dict[str, object]:
        return {
            "error": self.code,
            "message": self.message,
            "human_submit_required": True,
        }


@dataclass(frozen=True)
class SessionContext:
    tenant_id: str
    actor: str
    authenticated: bool = True

    def validate(self) -> None:
        if not self.authenticated or not self.tenant_id.strip() or not self.actor.strip():
            raise CircuitError(401, "UNAUTHENTICATED", "Valid authenticated tenant_id and actor are required.")


@dataclass
class QueueItem:
    item_id: str
    tenant_id: str
    state: ResumeState
    revision: int = 0
    loop_count: int = 0
    max_loops: int = 3
    evidence_atom_ids: list[str] = field(default_factory=list)
    human_submit_required: bool = True


def validate_provenance(atom_ids: Iterable[str], verified_atom_ids: set[str] | None = None) -> list[str]:
    cleaned = [str(a).strip() for a in atom_ids if str(a).strip()]
    if not cleaned:
        raise CircuitError(422, "PROVENANCE_REQUIRED", "No Source, No Print: at least one verified evidence atom ID is required.")
    if verified_atom_ids is not None:
        missing = [a for a in cleaned if a not in verified_atom_ids]
        if missing:
            raise CircuitError(
                422,
                "UNVERIFIED_EVIDENCE_ATOM",
                f"Evidence atom(s) not verified in tenant vault: {', '.join(missing)}.",
            )
    return cleaned


def evaluate_transition(
    session: SessionContext,
    item: QueueItem,
    target_state: ResumeState,
    expected_revision: int,
    *,
    atom_ids: Iterable[str] | None = None,
    verified_atom_ids: set[str] | None = None,
    increment_loop: bool = False,
    human_confirmed: bool = False,
) -> QueueItem:
    """Validate and compute the next QueueItem state without mutating the original."""
    session.validate()

    if item.tenant_id != session.tenant_id:
        raise CircuitError(401, "TENANT_MISMATCH", "Session tenant does not match queue item tenant.")

    if not item.human_submit_required:
        raise CircuitError(422, "GR04_VIOLATION", "GR-04 requires human_submit_required=True on all queue items.")

    if item.revision != expected_revision:
        raise CircuitError(
            409,
            "STALE_REVISION",
            f"Revision conflict: expected {expected_revision}, current is {item.revision}.",
        )

    if item.state in TERMINAL_STATES and target_state == item.state:
        raise CircuitError(
            409,
            "DUPLICATE_TERMINAL_STATE",
            f"Item {item.item_id} is already in terminal state '{item.state.value}'.",
        )

    next_loops = item.loop_count + (1 if increment_loop else 0)
    if next_loops > item.max_loops:
        raise CircuitError(
            422,
            "CIRCUIT_BREAKER_OPEN",
            f"Loop cap exceeded ({next_loops} > {item.max_loops}); park item in '{ResumeState.NEEDS_REVIEW.value}'.",
        )

    next_atoms = list(item.evidence_atom_ids)
    if atom_ids is not None or target_state in (ResumeState.APPLY_PREPPED, ResumeState.READY_FOR_HUMAN_SUBMIT):
        candidate_atoms = atom_ids if atom_ids is not None else item.evidence_atom_ids
        next_atoms = validate_provenance(candidate_atoms, verified_atom_ids=verified_atom_ids)

    if target_state == ResumeState.SUBMITTED and not human_confirmed:
        raise CircuitError(
            422,
            "HUMAN_CONFIRMATION_REQUIRED",
            "GR-04 requires explicit human_confirmed=True before marking an item as submitted.",
        )

    return QueueItem(
        item_id=item.item_id,
        tenant_id=item.tenant_id,
        state=target_state,
        revision=item.revision + 1,
        loop_count=next_loops,
        max_loops=item.max_loops,
        evidence_atom_ids=next_atoms,
        human_submit_required=True,
    )
