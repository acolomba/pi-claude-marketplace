---
phase: "10"
slug: shell-environment-and-watch-hooks
status: reviewed
asvs_level: 1
created: "2027-01-01"
---

# Phase 10 security review

## Accepted risks

| ID | Severity | Reason |
| --- | --- | --- |
| T-10-SC | Low | Plans 01 through 04 use existing dependencies and Node APIs. Package manifests and lockfiles are unchanged. The existing dependency risk remains under the repository's normal review process. |

## Findings

The GSD security auditor identified two open threats at d8e89043. After the launch guards and documentation corrections, the second review closed both. The review covers the implemented plans only. ConfigChange remains outside this verdict.

| Threat | Evidence |
| --- | --- |
| T-10-01 | The event vocabulary, partition and handler type table admit the declared events. Translators construct only their own fields. |
| T-10-02 | The instruction translator reports the path, memory type and reason from structured Pi metadata. It never parses instruction text. |
| T-10-03 | The watcher rejects UNC paths and stops at links. It reads metadata and watches parent directories. |
| T-10-04 | The watcher deduplicates paths, bounds settlement to 30 ms and closes timers and handles on retirement. Idle rechecks recover after ancestor moves. |
| T-10-05 | Shell selection precedes environment preparation in both lanes. The environment strips inherited names, including Windows case variants. |
| T-10-06 | The session ID comes from Pi. The hook environment checks path containment from the scope root before creating the shared directory. |
| T-10-07 | The file event guard rechecks the session, target, owner and trust. The router checks after transcript preparation, both command lanes check before spawning and HTTP checks after policy reads. MCP keeps its existing owner and approval checks. |
| T-10-08 | The wire protocol and file event bridge send synchronous exit 2 stderr to the user only. Explicit asyncRewake commands follow D-BG-201 and D-BG-202. Their stderr can reach the model. Both policies are stated in the hook guide and ledger. |
| T-10-09 | Per-path tokens and live handler declarations reject retired answers. The router closes watchers on shutdown and registration changes. |

No additional threat flags were reported in the five plan summaries.
