# Contributing

1. Open an issue with scope, sources, acceptance criteria and protected-operation boundary.
2. Work on a focused branch from the latest validated base. Preserve historical sources and provenance.
3. Include tests where implementation exists; show command and result. Never describe missing tests as passing.
4. Include privacy screening, changed-file inventory, rollback instructions and approval needs in PR description.
5. Seek independent QA/security/governance review; do not self-approve protected changes.
6. Never merge, deploy, change visibility, add Slack/GitHub apps or import real CKD data without explicit user approval.

Local documentation and synthetic tests are available: `python scripts/check_docs.py` and `node --test tests/*.test.mjs`. Node tests include temporary loopback listeners and require no private evidence or credentials. SQL acceptance remains a separately isolated environment. See [the current checkpoint](docs/09-recovery-and-migration/EXECUTION_CHECKPOINT_2026-11-04.md) for tested revisions, hosted results and limitations. Exact production architecture and operational adoption remain separate approval gates.
