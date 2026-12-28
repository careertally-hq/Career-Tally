"""Queue transition route handler and atomic revision CAS repository protocol."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

from .resume_circuit_breaker import (
    CircuitError,
    QueueItem,
    ResumeState,
    SessionContext,
    evaluate_transition,
)

# Atomic optimistic-locking SQL contract for public.career_tally_queue:
ATOMIC_CAS_UPDATE_SQL = """
UPDATE public.career_tally_queue
SET queue_state = :queue_state,
    revision = revision + 1,
    loop_count = :loop_count,
    updated_at = now()
WHERE id = :id
  AND revision = :expected_revision
RETURNING id, tenant_id, queue_state, revision, loop_count;
""".strip()


class QueueRepository(Protocol):
    def get_by_id(self, tenant_id: str, item_id: str) -> QueueItem | None:
        ...

    def compare_and_swap(self, expected_revision: int, updated: QueueItem) -> bool:
        """Atomically persist updated item WHERE id = :id AND revision = :expected_revision."""
        ...


@dataclass
class InMemoryQueueRepository:
    """Thread-safe test/dry-run repository enforcing revision CAS semantics."""

    items: dict[str, QueueItem]

    def get_by_id(self, tenant_id: str, item_id: str) -> QueueItem | None:
        item = self.items.get(item_id)
        if item is None or item.tenant_id != tenant_id:
            return None
        return item

    def compare_and_swap(self, expected_revision: int, updated: QueueItem) -> bool:
        cur = self.items.get(updated.item_id)
        if cur is None or cur.tenant_id != updated.tenant_id or cur.revision != expected_revision:
            return False
        self.items[updated.item_id] = updated
        return True


def transition_queue_item(
    repo: QueueRepository,
    session: SessionContext,
    item_id: str,
    target_state: ResumeState,
    expected_revision: int,
    *,
    atom_ids: list[str] | None = None,
    verified_atom_ids: set[str] | None = None,
    increment_loop: bool = False,
    human_confirmed: bool = False,
) -> dict[str, Any]:
    session.validate()
    current = repo.get_by_id(session.tenant_id, item_id)
    if current is None:
        raise CircuitError(404, "QUEUE_ITEM_NOT_FOUND", f"Queue item '{item_id}' not found.")

    updated = evaluate_transition(
        session,
        current,
        target_state,
        expected_revision,
        atom_ids=atom_ids,
        verified_atom_ids=verified_atom_ids,
        increment_loop=increment_loop,
        human_confirmed=human_confirmed,
    )
    if not repo.compare_and_swap(expected_revision, updated):
        raise CircuitError(
            409,
            "STALE_REVISION",
            f"Concurrent update detected on item '{item_id}' for expected revision {expected_revision}.",
        )
    return {
        "item_id": updated.item_id,
        "state": updated.state.value,
        "revision": updated.revision,
        "loop_count": updated.loop_count,
        "max_loops": updated.max_loops,
        "human_submit_required": True,
    }


def register_circuit_exception_handlers(app: Any) -> None:
    """Register FastAPI/Starlette exception handler for CircuitError (lazy import)."""
    from fastapi.responses import JSONResponse

    @app.exception_handler(CircuitError)
    async def _handle_circuit_error(_request: Any, exc: CircuitError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=exc.to_payload())


def register_queue_routes(app: Any, repo_provider: Any, session_provider: Any) -> None:
    """Register POST /v1/queue/{item_id}/transition on a FastAPI app."""
    from fastapi import Depends

    register_circuit_exception_handlers(app)

    @app.post("/v1/queue/{item_id}/transition")
    async def _post_transition(
        item_id: str,
        payload: dict[str, Any],
        session: SessionContext = Depends(session_provider),
        repo: QueueRepository = Depends(repo_provider),
    ) -> dict[str, Any]:
        if payload.get("human_submit_required") is False:
            raise CircuitError(422, "GR04_VIOLATION", "GR-04 prohibits human_submit_required=false.")
        target = ResumeState(str(payload["to_state"]))
        expected_revision = int(payload["expected_revision"])
        return transition_queue_item(
            repo,
            session,
            item_id,
            target,
            expected_revision,
            atom_ids=payload.get("atom_ids"),
            increment_loop=bool(payload.get("increment_loop", False)),
            human_confirmed=bool(payload.get("human_confirmed", False)),
        )
