# Future PostgreSQL adoption method

As of 2026-10-30. State: PROPOSED. PostgreSQL migration/deployment: NOT_RUN. The new SQLite starter is an independent local implementation; no prior PR schema must be reused merely because it exists.

## Choose the target deliberately

Compare three alternatives: keep the local single-operator SQLite store for the current journey; create a fresh isolated PostgreSQL schema derived from the starter's actual contract; or adopt an existing target after explicit lineage reconciliation. Select using concurrency, authenticated actor/resource needs, backup/recovery requirements, operations cost and the user journey. Do not imply PostgreSQL is necessary to finish the local starter.

## Versioned method

1. Freeze the actual starter schema/commands and record code hashes, database schema version, source/claim/artifact identities and passing local test fixtures. Prepare a field-by-field mapping; preserve unknowns and all content versions.
2. For a new PostgreSQL rehearsal, pin the chosen engine image/version and author new versioned migrations under review. Keep the owner/migrator separate from runtime identities; do not grant broad table rights as a shortcut. No application or model should obtain an owner credential.
3. For an existing target, first establish nonsecret server identity, schema-only export, migration IDs/checksums and grants. Classify it as empty, tracked-compatible or drifted. Never apply an initial CREATE chain over an unknown existing database. This existing-target evidence is conditional, not a blocker for a new isolated rehearsal.
4. Preserve composite project/source references, immutable source/artifact versions and append-only review history. Map hash encodings, timestamps, null semantics and transaction boundaries explicitly. Test nullable version keys rather than assuming uniqueness treats unknown versions as equal.
5. Design trusted authentication/resource resolution before multi-user exposure. Decide whether database row policies supplement command-level predicates, which roles own/bypass them, and how source hydration/retrieval caches are scoped. A row-policy definition or user-supplied tenant field alone is not isolation proof.
6. Rehearse a bounded synthetic import and repeat replay, source variants, batch rollback, scope violations, forged approval actors, revocation/export concurrency and direct-write negatives. Inspect actual results; a prepared test remains NOT_RUN.
7. Restore the rehearsal into a separate database and compare schema/migration IDs, rows and source/artifact hashes. Include referenced object bytes, access state and key availability if that chosen architecture uses them. A database-only restore cannot qualify missing object/key dependencies.
8. Prepare exact cutover and rollback: frozen source snapshot, validated migration/payload hashes, writer pause/resume, pre/post checks, backup identity, abort thresholds and named operator/approval. Live writes require further scoped approval. Preserve the old local store and do not overwrite historical packages.

## Acceptance and limitations

Pass requires recorded exact-revision behavior on the selected target, not compatibility by inference. Resolve locale/timezone, JSON serialization, constraints and transaction race differences with fixtures. A passing synthetic rehearsal qualifies only that rehearsal. It does not establish deployed application authentication, live RAG/API/MCP or production recovery.

Historical references: the v4 captured draft crosswalk, role boundaries and server handoff are useful cautions, with immutable links in SOURCE_NOTES.json. Their instructions are not current execution authorization, their G0–G4 meanings remain unknown, and their migrations need not define this new starter.
