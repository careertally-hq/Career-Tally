#!/usr/bin/env python3
"""Idempotent pgvector backfill for app.career_artifact_embedding_sidecar.

Default mode is --dry-run (strictly read-only; zero DB writes, zero PII logged).
Writes ONLY to app.career_artifact_embedding_sidecar using
ON CONFLICT (artifact_id, model_name) DO NOTHING.
Never modifies app.career_artifact or ops.opportunity_queue.

Usage:
  # Read-only dry-run (default)
  python scripts/backfill_artifact_embeddings.py --dry-run

  # Apply via SSH psql (requires explicit owner approval: APPROVE BACKFILL)
  python scripts/backfill_artifact_embeddings.py --apply --batch-size 16
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from typing import Any

MODEL_NAME = "nomic-embed-text-v1.5"
EXPECTED_DIMS = 768
DEFAULT_SSH_HOST = "porterdojo"
DEFAULT_PG_CONTAINER = "career-postgres"
DEFAULT_PG_USER = "postgres"
DEFAULT_PG_DB = "career_tally"
DEFAULT_EMBED_URL = os.getenv("CT_EMBED_URL", "http://127.0.0.1:1235/v1/embeddings")
DEFAULT_LITELLM_MODEL = os.getenv("CT_EMBED_MODEL", MODEL_NAME)


def _psql_query(ssh_host: str, container: str, user: str, db: str, sql: str) -> str:
    cmd = [
        "ssh",
        "-o",
        "BatchMode=yes",
        ssh_host,
        f"docker exec -i {container} psql -U {user} -d {db} -v ON_ERROR_STOP=1 -t -A",
    ]
    proc = subprocess.run(cmd, input=sql, text=True, capture_output=True, encoding="utf-8")
    if proc.returncode != 0:
        raise RuntimeError(f"psql failed (exit {proc.returncode}): {proc.stderr.strip()}")
    return proc.stdout


def _fetch_pending(
    ssh_host: str, container: str, user: str, db: str, include_text: bool
) -> list[dict[str, Any]]:
    if include_text:
        sql = f"""
        SELECT json_build_object(
          'artifact_id', a.artifact_id,
          'tenant_id', a.tenant_id,
          'is_synthetic', a.is_synthetic,
          'text', a.claim_snapshot::text
        )::text
        FROM app.career_artifact a
        WHERE NOT EXISTS (
          SELECT 1 FROM app.career_artifact_embedding_sidecar s
          WHERE s.artifact_id = a.artifact_id AND s.model_name = '{MODEL_NAME}'
        )
        ORDER BY a.created_at, a.artifact_id;
        """
    else:
        sql = f"""
        SELECT json_build_object(
          'artifact_id', a.artifact_id,
          'tenant_id', a.tenant_id,
          'is_synthetic', a.is_synthetic,
          'char_len', octet_length(a.claim_snapshot::text)
        )::text
        FROM app.career_artifact a
        WHERE NOT EXISTS (
          SELECT 1 FROM app.career_artifact_embedding_sidecar s
          WHERE s.artifact_id = a.artifact_id AND s.model_name = '{MODEL_NAME}'
        )
        ORDER BY a.created_at, a.artifact_id;
        """
    out = _psql_query(ssh_host, container, user, db, sql)
    rows: list[dict[str, Any]] = []
    for line in out.splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


def _embed_batch(embed_url: str, model: str, texts: list[str], api_key: str) -> list[list[float]]:
    headers = {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "X-LiteLLM-No-Log": "true",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    payload = json.dumps({"model": model, "input": texts}).encode("utf-8")
    req = urllib.request.Request(embed_url, data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Embedding HTTP {exc.code}: {body}") from exc

    items = sorted(data["data"], key=lambda x: x["index"])
    vectors = [item["embedding"] for item in items]
    for vec in vectors:
        if len(vec) != EXPECTED_DIMS:
            raise ValueError(f"Expected {EXPECTED_DIMS} dims, got {len(vec)}")
    return vectors


def _sql_literal(val: str) -> str:
    return "'" + val.replace("'", "''") + "'"


def main() -> int:
    parser = argparse.ArgumentParser(description="Backfill app.career_artifact_embedding_sidecar")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Read-only plan (default)")
    mode.add_argument("--apply", action="store_true", help="Insert embeddings into sidecar table")
    parser.add_argument("--batch-size", type=int, default=16, help="Batch size (default: 16)")
    parser.add_argument("--ssh-host", default=DEFAULT_SSH_HOST)
    parser.add_argument("--pg-container", default=DEFAULT_PG_CONTAINER)
    parser.add_argument("--pg-user", default=DEFAULT_PG_USER)
    parser.add_argument("--pg-db", default=DEFAULT_PG_DB)
    parser.add_argument("--embed-url", default=DEFAULT_EMBED_URL)
    parser.add_argument("--model", default=DEFAULT_LITELLM_MODEL)
    args = parser.parse_args()

    is_apply = bool(args.apply)
    api_key = os.getenv("LITELLM_KEY_CT_PRIVATE", "")

    summary_sql = f"""
    SELECT 'ARTIFACT_TOTAL=' || count(*) FROM app.career_artifact;
    SELECT 'SIDECAR_EMBEDDED=' || count(*) FROM app.career_artifact_embedding_sidecar WHERE model_name = '{MODEL_NAME}';
    """
    summary_raw = _psql_query(args.ssh_host, args.pg_container, args.pg_user, args.pg_db, summary_sql)
    for line in summary_raw.splitlines():
        if line.strip():
            print(line.strip())

    rows = _fetch_pending(
        args.ssh_host, args.pg_container, args.pg_user, args.pg_db, include_text=is_apply
    )
    remaining = len(rows)
    print(f"REMAINING={remaining}")
    print(f"MODEL_NAME={MODEL_NAME} DIMS={EXPECTED_DIMS} BATCH_SIZE={args.batch_size}")

    if not is_apply:
        total_chars = sum(int(r.get("char_len", 0)) for r in rows)
        est_tokens = (total_chars + 3) // 4
        tenants = len({r["tenant_id"] for r in rows})
        est_batches = (remaining + args.batch_size - 1) // args.batch_size if remaining else 0
        # Based on measured ~0.95s cold / ~0.15s warm per item locally.
        est_seconds = round(est_batches * 1.2 + remaining * 0.15, 1) if remaining else 0.0
        print(f"TENANTS={tenants} TOTAL_CHARS={total_chars} EST_TOKENS={est_tokens}")
        print(f"EST_BATCHES={est_batches} EST_RUNTIME_SEC={est_seconds}")
        print("MODE=DRY_RUN (zero DB writes, zero PII read or logged)")
        return 0

    if remaining == 0:
        print("MODE=APPLY NO_OP (already fully backfilled)")
        return 0

    t0 = time.monotonic()
    inserted_batches = 0
    for i in range(0, remaining, args.batch_size):
        batch = rows[i : i + args.batch_size]
        texts = [str(r["text"]) for r in batch]
        vectors = _embed_batch(args.embed_url, args.model, texts, api_key)

        stmts = ["BEGIN;"]
        for row, text, vec in zip(batch, texts, vectors):
            sha = hashlib.sha256(text.encode("utf-8")).hexdigest()
            vec_str = "[" + ",".join(f"{float(v):.8f}" for v in vec) + "]"
            is_syn = "true" if row.get("is_synthetic") else "false"
            stmts.append(
                f"SELECT set_config('app.current_tenant_id', {_sql_literal(str(row['tenant_id']))}, true);"
            )
            stmts.append(
                "INSERT INTO app.career_artifact_embedding_sidecar "
                "(artifact_id, tenant_id, model_name, model_dims, embedding, source_sha256, is_synthetic) "
                f"VALUES ({_sql_literal(str(row['artifact_id']))}::uuid, "
                f"{_sql_literal(str(row['tenant_id']))}, "
                f"{_sql_literal(MODEL_NAME)}, {EXPECTED_DIMS}, "
                f"{_sql_literal(vec_str)}::vector(768), "
                f"{_sql_literal(sha)}, {is_syn}) "
                "ON CONFLICT (artifact_id, model_name) DO NOTHING;"
            )
        stmts.append("COMMIT;")
        _psql_query(args.ssh_host, args.pg_container, args.pg_user, args.pg_db, "\n".join(stmts))
        inserted_batches += 1
        print(f"BATCH_OK {inserted_batches} rows={len(batch)}")

    elapsed = round(time.monotonic() - t0, 2)
    print(f"MODE=APPLY DONE batches={inserted_batches} processed={remaining} elapsed_sec={elapsed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
