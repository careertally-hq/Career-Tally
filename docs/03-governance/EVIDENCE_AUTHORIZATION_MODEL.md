# Evidence authorization model — PROPOSED

**Principals:** candidate owner; authorized reviewer; product service; governance administrator. These are logical capabilities, not deployed roles.

Policy questions for every operation: who is requesting, whose evidence, for what purpose, which resource, which evidence classification, is explicit permission in effect, which policy revision applies?

| Operation | Default | Authorization boundary |
| --- | --- | --- |
| Read source claim metadata | Deny | Explicit purpose-bound, object-level grant |
| Read underlying private artifact | Deny | Separate restricted permission |
| Match job requirements | Deny | Authorized view plus authorized snapshot |
| Generate draft | Deny | Approved/suitable claims and traceable manifest |
| Approve artifact | Deny | Human reviewer permitted for specific output |
| Change canonical evidence | Deny | Separate immutable correction and governance workflow |
| Publish/send application | Deny | Explicit candidate approval |

All access events should record minimal actor identifier, purpose, policy revision, outcome, claim/snapshot reference and timestamp without leaking claim text. Cross-tenant access must fail closed. Revocation must prevent future reuse even when an old snapshot exists. No permissions are configured by this document.
