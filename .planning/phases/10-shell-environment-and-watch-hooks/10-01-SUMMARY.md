---
phase: 10-shell-environment-and-watch-hooks
plan: "01"
subsystem: hooks
status: awaiting_verification
requirements-completed: []
---

# File hook contracts

Added FileChanged and InstructionsLoaded to hook admission, matching, payloads, handler dispatch and the closed event sets. Kept the Phase 9 permission and interrupt paths.

## Verification

Guard fixes and follow-up evidence are in d59a403c. Implementation commit `d8e8904381c51c1c22479a80194a8cb195fd9974` includes the shared changes from the five plans. Focused evidence on Marbles used Node v24.15.0 and exited 0. The contract owner passed 653 focused tests and direct coverage for 13 pairs. The two instruction scenarios and four file scenarios passed on the adapter profile.

See 10-VALIDATION.md for the combined gate. PHEV-05 still needs a maintainer decision.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
