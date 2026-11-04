# GitHub configuration audit and owner setup checklist

Version: 1.0 | Observed: 2026-10-31 | Status: VERIFIED observations / PROPOSED settings

Added to this branch on 2026-11-04 from the separately executed October 31 specialist audit. This is a dated observation, not current branch/PR/run counts. Both main heads and private visibility were reverified unchanged on November 4, but new draft PRs and workflows now exist; see the [current checkpoint](../09-recovery-and-migration/EXECUTION_CHECKPOINT_2026-11-04.md). No administration settings were changed or reverified beyond that stated scope.

No repository administration setting was changed. These instructions require explicit owner approval before execution. Preserve private visibility even where GitHub suggests making a repository public to unlock a feature.

## Source baseline

Read-only GitHub repository, branch, pull request, review, release, issue, tree and Actions-run APIs were inspected for both repositories. Git transport verified tag absence. Observations precede this foundation PR.

| Repository | Default branch / starting SHA | Observed state |
| --- | --- | --- |
| [Career-Tally](https://github.com/Nubbz1992/Career-Tally) | main / `0765ac1517dff0e059257612e333c025fe62be4d` | Private, not archived; one branch; two tracked files; no issues, PRs, tags, releases or Actions runs at baseline |
| [Career-Intelligence-Platform](https://github.com/Nubbz1992/Career-Intelligence-Platform) | main / `f707560bf662f05d03607b8441e223ea253ab55c` | Private, not archived; four branches; draft PRs 1, 7 and 10 open; seven other issues open; no tags, releases or Actions runs |

Both repositories enable Issues and Projects. All three merge methods are enabled, auto-merge is disabled, and automatic branch deletion is disabled. Connection metadata reports admin, maintain, push, triage and pull; this is not a full collaborator inventory or authorization to change settings. All inspected branches report `protected:false`.

Rulesets GET returned HTTP 403 citing a private-repository plan restriction (upgrade to Pro). Branch-protection detail GET returned HTTP 403, resource not accessible by integration. Workflow-list and milestone fetch endpoints were rejected by the connector allowlist. Security configuration was omitted from metadata. These failures establish inspection limits, not complete absence of the corresponding controls.

## Manual configuration after approval

Apply to both repositories unless a row specifies otherwise. Record screenshots or sanitized setting receipts and the approving decision; do not claim a setting changed until readback confirms it.

| Control | Exact owner workflow and proposed value | Validation / limitation |
| --- | --- | --- |
| Default branch | Settings → General → Default branch: retain `main` | Read back branch name; no rename needed |
| Rulesets / protection | Verify plan eligibility. Settings → Rules → Rulesets → New branch ruleset; target default branch, require PR, one independent approval, dismiss stale approvals, resolve conversations, block force pushes and deletions | Private plan restriction currently blocks ruleset inspection. Keep private; review eligible plan separately. Do not claim enforcement before enabled/read back |
| Required checks | After CI runs successfully, add the exact resulting required check name to the approved rule | No required check is currently verified. Avoid selecting a nonexistent check or making it required before first successful run |
| PR reviews | Require independent QA and security/privacy review for foundation changes; governance/architecture review when affected | A review by the author is not independent. Agent review records do not fabricate human GitHub approval |
| Merge method | Settings → General → Pull Requests: propose squash as the standard merge method; retain explicit owner merge approval | Auto-merge remains disabled; no merge performed |
| CODEOWNERS | Add verified maintainers only after they accept responsibility for paths | Account access alone does not establish review ownership. No invented team handles |
| Issues / labels | Retain Issues. Propose labels for type (docs, tooling, defect), state (proposed, blocked, review), and risk (privacy, governance, operations) | Audit exact existing labels before creating; preserve historical issue IDs and Slack associations |
| Milestones / Projects | Inspect repository Milestones and Projects UI; propose a foundation-review milestone and next approved increment | Membership/content remain UNKNOWN. Do not duplicate or silently rewrite authoritative PMO Lists |
| Security features | Settings → Advanced Security: inspect secret scanning, push protection, dependency graph, alerts and private-plan availability | Feature state UNKNOWN; owner enables supported controls after approval. Never make public to gain a control |
| Secret scanning | Use a reviewed scanner on history and new diffs; suppress only verified false positives with rationale | Keep raw findings restricted. A passing heuristic is not proof no secret exists |
| Dependency review | Add manifest-specific dependency review after stack selection; inspect licensing, vulnerabilities and transitive changes | No product package manifest at starting head. Do not invent a runtime dependency ecosystem |
| Dependabot | Configure updates for GitHub Actions actually used; add language ecosystems only when manifests exist | Configuration in a PR does not prove repository alerts or updates are enabled |
| Actions permissions | Settings → Actions → General: read-only repository-content token; disable Actions PR approval; restrict to approved actions pinned by commit | Administration state UNKNOWN. Workflow-local least privilege is narrower evidence than repository settings |
| Artifact retention | Settings → Actions → General: propose 14 days for non-sensitive validation artifacts | No private evidence uploads. Confirm repository and workflow retention together |
| Releases / versioning | Create a release only for an accepted increment with commit, scope, checks, known gaps and rollback | No release at baseline. A tag, merge or release does not imply deployment |
| Visibility / access | Settings → General: keep private. Settings → Collaborators: owner reviews least privilege and existing access | Complete collaborator roster and app grants UNKNOWN; no new permissions or installations authorized |
| Deployment | Leave production workflows, credentials and environment changes out of foundation setup | Separate explicit deployment authorization and target readiness required |

## Verification receipt

For each approved setting change record: repository, setting path, prior value, approved target, approver/decision reference, timestamp, actual readback, and reversal steps. If an API remains unavailable, retain a sanitized manual receipt and mark verification method. Never store tokens, recovery codes or private candidate data in the receipt.

Until protection is supported and enabled, enforce the review/merge process operationally and describe it as a human process, not an enforced GitHub rule. Preserve the historical repository and its three draft PRs; their disposition needs owner review.
