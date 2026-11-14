# Career Tally — clean-slate local foundation 0.1.0

New local structure created on 2026-10-30 at the owner's direction. Existing servers and historical schemas are reference inputs; they are not prerequisites or automatically adopted architecture.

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

Initialization is repeatable only for a database owned by this exact application/schema. Repeating project creation reports a duplicate instead of overwriting. Source import replays are idempotent. Demo values are synthetic caller-selected identifiers; they do not identify a real tenant or PorterDojo project.

Run the delivered tests as described in validation/README.md. Do not substitute real career data for synthetic fixtures.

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
