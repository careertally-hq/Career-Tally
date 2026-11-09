# CT4 HTTP evidence-boundary repair

Date: 2026-11-08. Status: IMPLEMENTED and locally TESTED synthetic repair on a review branch. Base: `b3b183659c0bb6b61cfd8857e6695b758abde2d7` (draft PR 9). No merge, production use, exact-policy ratification or canonical governance amendment is implied.

## Problem and changed behavior

Independent OMX code-review and architecture lanes identified a second, weaker validation path in `packages/service/ct4-http.mjs`. It accepted draft claims with missing source references, incomplete review metadata or policy fields even though `validateClaimView` rejected them. Empty fixture principal/claim scope could also compare equal. These are defects in the synthetic contract; no deployed exposure was established.

The HTTP handler now reuses the existing claim validator, requires nonblank trusted fixture identity and claim scope, and checks the claim ID against the requested fixture key. Valid success fixtures now carry the full existing contract instead of omitting required review/provenance fields. Invalid claims cannot create a draft or proceed to approval.

The repair also addresses part of the previously disclosed policy-revocation gap: the draft manifest includes a digest of the observed claim snapshot, and approval/write-read paths recheck current scope, eligibility and snapshot identity. Changed or revoked evidence produces `409 EVIDENCE_CHANGED`; an observed invalidation stays latched for that in-memory draft. A changed evidence version produces a distinct draft hash and needs fresh synthetic approval. Existing draft hash values change because the manifest now binds evidence state; no production stored artifacts are migrated.

## Actual local validation

| Check | Result |
| --- | --- |
| First 17 new regression cases against unchanged handler | 16 FAIL, 1 PASS; reproduced the missing negative coverage before repair |
| Focused HTTP evidence, handler and temporary loopback tests after initial repair | 27/27 PASS |
| Complete Node suite after additional invalidation/version/scope cases | 101/101 PASS; zero failures/skips |
| `python scripts/check_docs.py` | PASS |
| `node --check packages/service/ct4-http.mjs` | PASS |
| `git diff --check` | PASS |
| OMX configured code-review quality gates | Empty gate list; no custom approval inferred |

The full-suite command is `node --test tests/*.test.mjs`. The existing isolated transport workflow now explicitly includes `tests/ct4-http-evidence.test.mjs`, so the new regressions are included in hosted validation. Hosted outcomes and independent final review belong to the PR for its exact commit; they are not preclaimed here.

## Limits and remaining work

This remains a fixture-authenticated, in-memory prototype. It does not implement production authentication, durable approvals/revocations, cross-process synchronization, canonical policy or a live CKD adapter. Mutation that is changed and reverted between requests cannot be detected by snapshot checks; restart loses the in-memory invalidation latch. A durable revision/revocation source remains a separate architecture and acceptance requirement. `JSON.stringify` binds this fixture's representation; it is not a cross-language canonical serialization standard.

The review also raised a historical migration compatibility question: existing legacy approved claims may lack the source-linked evidence/profile required by later insert/update triggers. This remains a static concern requiring a disposable legacy-upgrade fixture and native SQL reproduction. Historical migration bytes were preserved; no SQL or live database was changed by this repair.

A separate bounded history screen inspected 103 unique product blobs and 190 historical blobs reachable from fetched refs. It found eight literal credential-assignment locations in disposable PostgreSQL workflows and a historical Compose example; no matched values were copied into reports. No provider-token/private-key patterns matched. This is a regex/path triage, not a complete secrets or personal-data audit, and it excludes unreachable objects, unfetched refs, Git messages, external stores and archive contents.

## Rollback and approval gates

This change is stacked on draft PR 9; keep the existing PR chain intact. Before merge, closing this repair PR leaves its base untouched. After a separately approved merge, prepare a reviewed revert; do not rewrite history. Reviewers must evaluate the exact repair independently before a merge recommendation. Merge, production, integrations, protected evidence and canonical-policy actions still need explicit owner approval.
