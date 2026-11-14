# Career Tally — clean-slate local foundation 0.1.0

New local structure created on 2026-10-30 at the owner's direction. Existing servers and historical schemas are reference inputs; they are not prerequisites or automatically adopted architecture.

Repository home (owner decision D11, 2026-11-13): a branch in the private `Nubbz1992/Career-Tally` repository. The earlier Node and PostgreSQL lineages there and in Career-Intelligence-Platform are frozen reference inputs, not merged into this tree.

The working starter uses Python's standard library and SQLite. No dependencies need installation for the documented commands. Validation receipts identify the versions actually tested. `pyproject.toml` describes the source project; commands below run the source directly without a package install.

## Run locally

In PowerShell, change to this project directory, then run:

```powershell
$env:PYTHONPATH = (Join-Path (Get-Location) 'src')
$demoDb = Join-Path $env:LOCALAPPDATA 'CareerTallyRecovery\clean_slate_demo_v0_1.sqlite'
python -m career_tally --db $demoDb init
python -m career_tally --db $demoDb project SYNTHETIC-TENANT SYNTHETIC-PROJECT 'Synthetic demonstration'
python -m career_tally --db $demoDb import-sources SYNTHETIC-TENANT SYNTHETIC-PROJECT fixtures/synthetic_sources.jsonl
python -m career_tally --db $demoDb sources SYNTHETIC-TENANT SYNTHETIC-PROJECT
```

A database created by v0.1 (schema `ct-local/1.0.0`, no migration ledger) must be upgraded before use. The upgrade refuses to run without a new backup path, verifies the backup first, then applies each pending migration atomically with its `schema_migrations` ledger row:

```sh
python -m career_tally --db <db> schema-status
python -m career_tally --db <db> upgrade --backup <new-backup-path>
```

Initialization is repeatable only for a database owned by this exact application/schema. Repeating project creation reports a duplicate instead of overwriting. Source import replays are idempotent. Demo values are synthetic caller-selected identifiers; they do not identify a real tenant or PorterDojo project.

Run the delivered tests as described in validation/README.md. Do not substitute real career data for synthetic fixtures.

On Linux/macOS or in CI, run the script form (it binds `core` itself; `python -m unittest discover` errors on all 30 tests):

```sh
python tests/test_foundation.py --project-root . --output-dir "$RUNNER_TEMP/ct"
```

Declared `requires-python >=3.11`. Executed receipts exist for Python 3.14.7 (Windows, Oct 30, 2026) and 3.13.5 (Linux box, Nov 13, 2026). 3.11 has no receipt until CI runs it.

## Implemented local scope

- Owned database/migration hash checks; explicit project scopes and foreign keys.
- Bounded streaming source JSONL import with raw-line provenance, input hashes, immutable versions, nullable source metadata, atomic rollback and replay.
- Attributed candidate claims; append-only private-draft review decisions.
- Immutable private Markdown artifacts, exact-byte/source/review/policy snapshots, private-copy review and current-eligibility checks.
- Local SQLite backup and validation hooks. Actual executed tests and limitations are in validation/.

All outputs remain **PRIVATE_REVIEW_ONLY**, external-use ineligible and outside canonical CKD. `review-claim` only permits a private draft. `review-artifact` records a local private-copy review, not authenticated approval. `private-export` returns guarded text and a local audit event; downstream copies and external dispatch have no authorization guarantee in this starter.

## Planned followups

Authenticated services, user interface, PostgreSQL adoption, production tenant authorization/RLS, semantic evidence verification, grounded retrieval, native PorterDojo integration, encrypted object/key recovery and live deployment remain proposed. No existing environment is required to start the local build.

See docs/ARCHITECTURE.md, docs/IMPLEMENTATION_STATUS.md, contracts/LOCAL_SOURCE_FORMAT.md and intake/README.md. Recovery debt stays separate in the surrounding evidence packet. No recovered career rows, account conversations, active memories or installed skills are imported here.
