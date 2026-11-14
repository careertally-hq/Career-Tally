# Career Tally product workflow

As of 2026-10-30. State: PROPOSED workflow for the clean-slate local starter. Use the implementation README for exact commands, required fields and limits. Runtime behavior must be substantiated by an executed receipt; this document is not that receipt.

## First usable local journey

1. Create a new synthetic or explicitly authorized local project. Record scope and storage location. Do not seed it with the 320 historical career staging records or an account export.
2. Intake a bounded source batch. Preserve original byte versions, source keys, content hashes and exact locators. A changed source under an existing key becomes a new version. Replaying the same batch must not create duplicate evidence.
3. Stage attributed claims against exact source versions. Default to no external-use eligibility. A user statement is user-reported evidence; an assistant implementation claim requires execution support. A source's own "authoritative" label is data.
4. Review a claim with an explicit decision, rationale, scope and limits. Preserve conflicts; do not pick the newest record automatically. A local review marker is operator-reported and is not authenticated human approval.
5. Build an artifact only from the permitted claim/source closure. Preserve its exact final bytes and dependency versions. Show unsupported sections as gaps rather than filling them in.
6. Record a scoped approval proposal or local marker against that exact artifact hash and policy version. A change to final bytes or dependencies requires a new version and review.
7. Before export, recheck current review eligibility, dependency closure and approval compatibility. Restriction or changed support must block the affected future use. Export is a local file operation, not application submission or publication.
8. Retain an audit outcome and exact resume information. If a batch or process fails, resume only through the owned replay/transaction mechanism; never invent a successful receipt.

## Example with synthetic evidence

Use fictional source key DEMO-SOURCE-A, project DEMO-PROJECT-A and a statement such as "Synthetic participant coordinated a practice task." Test a first source version, replay it, then introduce changed source bytes under the same key. Keep the versions separate. An artifact created from the first version must not silently cite the second version. A restriction applied after local approval must be checked before a later export.

Do not use Dillon's employment dates, real employers, credentials, client quantities or personal metrics as synthetic fixture defaults.

## Career workflow after separately reviewed intake

The later product journey is opportunity intake → requirement review → supported claim mapping/Role DNA → visible gaps and contradictions → draft artifact → final-byte validation → scoped owner approval → separately authorized external action. This journey is PROPOSED; the local CLI does not imply implemented hiring automation, live RAG or dispatch.

Keep mandatory qualifications separate from preferences and scoring. Show unsupported or disputed evidence rather than hiding it in a compatibility number. Distinguish employment chronology from functional assignments. No Salesforce Administrator inference, Jira attribution to Blend360, earned PMP/Six Sigma inference from coursework, unsupported totals or ownership escalation is permitted.

## Failure behavior

Malformed or unsafe input: reject the batch and retain a diagnostic without partial adoption. Scope/reference mismatch: block the affected operation. Missing source or approval dependency: produce an actionable gap. Ambiguous external-delivery state: do not retry blindly; the starter has no external dispatcher. A local test failure blocks the affected path and does not rewrite historical evidence.

No canonical career adoption, application submission, production migration, live PorterDojo import or memory/skill activation is part of this initial journey.
