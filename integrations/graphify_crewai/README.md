# Career Tally — Graphify + CrewAI isolated pilot

**Status:** code added to review branch; NOT DEPLOYED, NOT CONNECTED TO CKD, NOT APPROVED. The product's existing Python/SQLite clean-slate prototype is preserved. This integration does not touch the historical Node/PostgreSQL development chain.

Graphify (`graphifyy`) builds **code-only** dependency graphs without semantic model calls; generated `graphify-out/` files remain local and must not be committed. Never use technical graph relationships to assert career evidence. No Graphify Cloud, auto-hooks, third-party index uploads, skill activation or database indexing is enabled.

CrewAI coordinates Role DNA, evidence/gap mapping, resume and cover-letter drafting, and skeptical QA using **SYNTHETIC_TEST_ONLY** inputs exclusively. A separate architecture-review command can supply bounded Graphify technical context to a CrewAI reviewer. All input is untrusted; all output is PRIVATE_REVIEW_ONLY and cannot count as verified, approved or dispatchable evidence. No real CKD retrieval, memory activation, live import, external application, publication, approval, or server deployment.

## Test and dry-run (no dependencies)

From `integrations/graphify_crewai`:

```sh
python -m unittest discover -s tests -v
python runner.py review fixtures/synthetic_case.json
python runner.py graph /path/to/local/Career-Tally
```

Without `--execute`, the commands validate/plan only. `graph` requires an actual local Git worktree root.

## Optional synthetic-only execution

These commands are not executed by this PR; they require a separate operator decision and tested machine. Use isolated Python 3.11–3.13, an up-to-date verified environment and a locally available Ollama model. CrewAI's Python `ollama/` adapter uses `litellm` as a library—not an existing LiteLLM proxy. **Do not use the compromised PorterDojo LiteLLM instance.** Verify dependency integrity and telemetry before using private content (real content remains prohibited in this pilot).

```sh
uv tool install graphifyy
python runner.py graph /path/to/local/Career-Tally --execute

python -m pip install -r requirements-optional.txt
export CREWAI_ENABLE_LOCAL_PILOT=1
export OLLAMA_MODEL='<installed-local-model-id>'
export OLLAMA_BASE_URL='http://127.0.0.1:11434'
python runner.py review fixtures/synthetic_case.json --execute
python runner.py architecture /path/to/local/Career-Tally 'validate_case' --execute
```

PowerShell: use `$env:VARIABLE = 'value'` instead of `export`. Graphify CLI writes graph files locally; prevent accidental commits. The local loopback restriction intentionally blocks an Unraid network endpoint until networking and authentication are separately reviewed.

## Owner approval and remaining acceptance gates

- Graphify CLI and actual graph generation **NOT RUN** on the owner's machine.
- CrewAI/Ollama inference, Unraid connectivity, supply-chain validation and human evaluation **NOT RUN**.
- `synthetic=true` is a pilot fixture flag, not proof the submitted text contains no personal details. Use fictional fixtures only.
- Before real integration: authenticate principals; enforce CKD read-only selection and per-claim provenance/visibility; maintain version lineage; add deterministic output controls, human approval/dispatch gates, audit retention, secret scans and rollback checks.
- No merge, source-of-truth mutation, private import, external contact or deployment is authorized here.

Docs: https://docs.graphify.com/open-source/cli-quickstart , https://docs.graphify.com/open-source/configuration/cli , https://docs.crewai.com/en/concepts/llms , https://docs.crewai.com/en/installation .
