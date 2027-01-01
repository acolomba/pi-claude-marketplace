# Review disposition

| Finding | Resolution | Evidence |
| --- | --- | --- |
| CR-01 | Local marketplace declarations replace entire base entries. | config-merge tests cover matching and changed URLs, autoupdate, unknown fields and plugin inheritance. |
| CR-02 | Authenticated malformed responses need a sanitized error without any original parse text. | hosted-catalog tests exercise both fetch paths. |
| CR-03 | Prepare a safe plan first. Save literal credentials under the user lock after the target scope accepts the read pass. | import/headers checks absence before save. The execute suite covers held locks. |
| CR-04 | Reject unsupported URL forms with headers while planning individual entries. | import/marketplaces checks the diagnostic without the value. |
| CR-05 | Skip seeding full mirrors from sparse marketplace trees. | clone-cache regression failed before the guard. |
| CR-06 | Carry validated source options into a reconstructed config. | earlier-state covers alternate paths and the credential marker. |
| CR-07 | Return the unknown variant for malformed options at the parser boundary. | domain/source exercises traversal. |
| WR-01 | Compare the matched record with the target declaration including its options. | The same comparison guards reconciliation and reuse. |
| WR-02 | Refuse conflicting credential sets for one scope and URL before writing. | import/headers covers conflicting declarations. |

## Maintainer review

The maintainer approved keeping declaration identity, scope isolation and helper execution. D-CPL18-03 adds the marketplace URL and known name to helper launches and permits credentials on same-origin archives. The archive tests cover header precedence, trust changes, origin checks and redirects.

The maintainer approved the existing authenticated error handling, inline owner fallback, conflicting credential refusal, reset recovery and sparse checkout behavior. D-CPL18-05 supersedes the earlier proposal to inherit autoupdate.
