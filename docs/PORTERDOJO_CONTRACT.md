# PorterDojo neutral intake contract

As of 2026-10-30. State: PROPOSED adapter contract; native dry run, committed import and memory/skill activation NOT_RUN. A neutral local preview can be prepared without an installed PorterDojo target. Target-specific mapping and writes require verified current facts.

## Classes stay separate

| Content class | Default preparation/use |
| --- | --- |
| Reference documentation | Attributed inert retrieval/reference data; source permissions still apply |
| Historical career staging | Quarantined, external-use ineligible; not automatically imported as accepted evidence |
| Proposed memories | Small source-bound suggestions with review/supersession conditions; not installed facts |
| Proposed skills | Dormant reviewed instructions distinct from retrieved documents; activation requires host-specific qualification |
| Test artifacts | Clearly synthetic, scoped and excluded from real career evidence |

## Neutral record requirements

Publish a versioned machine-readable schema alongside the actual payload. Each record needs a stable logical identity, distinct content version, exact content hash, source IDs/locators/hashes where available, observed/as-of dates, content type, privacy, authority/review state, relationships, supersession and explicit eligibility. Preserve null for unknown target fields. Hash byte identity separately from record/version metadata. Repeated payloads should be idempotent; changed bytes under one identity must remain a separate version.

Keep tenant/project/namespace, importer product/version/schema, operation/endpoint, authentication/resource resolution, size limits, native dry-run behavior, commit/rollback receipts and installed memory/skill catalog null until established from current authorized target evidence. A local Codex project ID and a repository manifest are not those facts.

## Preparation sequence

1. Generate an exact local payload preview from fixed source bytes and classify records before any adapter run. Include a local diff against the prior prepared package; do not call it an installed-item diff.
2. Validate schema, required locators, hashes, known authority labels, nullable unknowns, size bounds, replay and interrupted-run behavior. Reject a record requesting canonical promotion or skill activation through metadata.
3. Discover the chosen target contract through authorized read-only access, or request only a nonsecret documented packet. Inspect actual catalog IDs/versions/hashes before deciding additions, revisions, supersessions or conflicts.
4. Produce a conditional adapter mapping from neutral fields to the verified target schema. Separate missing required target fields from intentionally absent optional data. Do not invent APIs or fill unknown identities from historical sources.
5. Run a supported native dry run only when available and authorized. Preserve its actual result/receipt. If the target has no documented dry run, mark it NOT_RUN and prepare a reversible staging proposal; do not fabricate a preview response.
6. Before any write or activation, present the exact target, payload hash/diff, permissions, actual test results and rollback. Obtain final scoped approval for that action. Uploading a private review ZIP does not authorize intake commit.

## Rollback and audit

Deleting an owned local preview ledger undoes only that local preview. Target rollback must use verified target behavior and preserve pre-import IDs/versions, any created records and activation state. Never delete existing target memories or shared documents based only on a planned supersession. Record attempted, committed, rejected and uncertain outcomes separately; no success receipt without actual confirmation.

The historical PorterDojo repository formats captured in v4 can inform a future adapter. They do not establish the currently installed importer/catalog or activate their old skills. This local starter has no network auth or trusted principal resolver; that boundary must exist before remote multi-user intake.
