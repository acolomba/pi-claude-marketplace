---
phase: 10-shell-environment-and-watch-hooks
plan: "04"
subsystem: hooks
status: awaiting_verification
requirements-completed: []
---

# File and instruction dispatch

Connected watcher lifetime to the merged Phase 9 router. Discarded stale replies and preserved live once hooks. Reported selected instruction files at the first agent run and on successful compaction under D-CPL10-03.

## Verification

Guard fixes and follow-up evidence are in d59a403c. Implementation commit `d8e8904381c51c1c22479a80194a8cb195fd9974` includes the shared changes from the five plans. Focused evidence on Marbles used Node v24.15.0 and exited 0. See 10-REVIEW.md. All seven new adapter scenarios passed with 119 steps. The regression runs passed 123 adapter scenarios and 46 builtin scenarios, including MCP and permission coverage.

See 10-VALIDATION.md for the combined gate. PHEV-05 still needs a maintainer decision.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
