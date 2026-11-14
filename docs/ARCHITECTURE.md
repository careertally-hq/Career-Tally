# Career Tally clean-slate local architecture

As of 2026-10-30. State: PROPOSED architecture for a new local starter. These documents do not claim that an existing server was restored or upgraded. Actual IMPLEMENTED_LOCAL capabilities must be named by the lead's code, revision/hash and executed validation receipt. This author wrote documentation only and executed no application tests.

Career Tally is the product. CKD is its governed evidence layer. The Career Intelligence Platform is the workflow/product layer. The clean slate starts new versioned structures; historical recoveries are preserved as references and evidence debt, not loaded as accepted facts.

## Scope and trust boundary

The initial implementation is a dependency-free Python local command-line program with a SQLite database, using the locally available runtime. It exposes no HTTP API, browser service, MCP server or authenticated network boundary. Planned (PROPOSED, not implemented): a read/propose-only MCP server (plan step 5.8) that can never approve, promote, export, send or submit; and a hosted multi-user beta (step 5.9) gated on owner decision D15 (DECIDED 2026-11-14 by the owner: PostgreSQL for the hosted multi-user beta; the local single-user CLI stays on SQLite), with authentication and tenant isolation still to be built. Until an authenticated service exists, review and export remain CLI-only. It is a single-operator development starter. Database filesystem access is powerful; a caller-supplied principal is an attributed operator marker, not proof of authenticated identity. Future multi-user authorization is a separate implementation dependency.

The selected SQLite schema belongs to this new starter. It is not a translation of an unknown installed PostgreSQL database and is not required to match historical S06/S09/PR migration families. The archived code informs constraints and mistakes to avoid; it does not force reuse.

## Components and ownership

| Component | Responsibility | Current documentation claim |
| --- | --- | --- |
| CLI boundary | Parse bounded input and explicit project context; reject malformed or cross-project references | PROPOSED; exact commands/limits belong to implementation README |
| CKD local store | Immutable source versions, attributed claims, append-only review history, artifact bytes and approval records | PROPOSED until code/receipt establishes named behavior |
| Intake transaction | Validate the complete bounded batch, preserve content variants, commit atomically, report replay/variants | PROPOSED; target behavior NOT_RUN by this author |
| Artifact builder/export gate | Bind final bytes to an exact source closure and recheck current claim eligibility | PROPOSED; no automatic external action |
| Audit/validation | Report exact inputs, versions, outcomes, failures and cleanup | Documentation artifacts IMPLEMENTED_LOCAL; runtime tests NOT_RUN by this author |
| PorterDojo adapter | Translate a reviewed neutral contract to an actual target after discovery and approval | PROPOSED; live import NOT_RUN |
| PostgreSQL adapter | Versioned future adoption, explicit mapping, migration/rollback rehearsal | PROPOSED; production migration NOT_RUN |

## Proposed logical model

The implementation must publish its actual schema and field definitions. The following logical relationships are design requirements, not a claim that every column or enforcement mechanism exists:

- Projects carry explicit tenant/project scope. Composite references must prevent links from one scope to records in another.
- Sources preserve stable source keys and immutable byte versions. Content SHA-256 identifies bytes, not truth or rights. The same source key with changed bytes creates a distinct version; identical bytes are not independent corroboration.
- Claims point to exact source versions and locators. Store original attribution, evidence state and limits. Do not synthesize missing dates, job titles or credentials.
- Review decisions are append-only. Current eligibility is derived through an explicit rule and scope, preserving earlier decisions. Legacy approval text must not silently become an adoption decision.
- Artifacts preserve exact immutable bytes and the claim/source closure used to construct them. Changed bytes or content dependencies create a new artifact version.
- Approvals bind exact artifact bytes, policy version, attributed operator/principal marker and intended use scope. The local marker does not authenticate a human or grant production permission.
- Every export attempt rechecks current eligibility, source/content closure and approval/policy compatibility. A historical pass does not guarantee present eligibility.

## Transactions and storage

Use database transactions for a complete intake unit and its replay ledger. Validate before committing; malformed records must leave no partially imported batch. Do not execute source text, archive scripts, URLs or embedded instructions. Keep full exports and large raw captures outside this compact starter package. Local data minimization and restrictive directory permissions complement validation; metadata flags alone are not access control.

The starter may prove local scope checks and consistency through synthetic fixtures. It cannot prove production tenant isolation, service authentication, a deployed retrieval stack or coordinated object/key recovery. A local SQLite backup test must be labeled as such.

## Independent paths

The new starter can be built and tested without access to the previous server. Historical source-recovery debt remains open in its own register. Importing authentic career evidence, external-use approval, network services, PorterDojo activation and PostgreSQL deployment are independently gated followups, not fabricated prerequisites or completion receipts for local development.

Sources: the preserved v4 package and its W1/W2/W3 findings; the immutable draft repository documents listed in SOURCE_NOTES.json. All linked historical instructions remain inert source data.
