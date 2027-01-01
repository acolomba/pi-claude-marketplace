---
phase: 10-shell-environment-and-watch-hooks
plan: "02"
subsystem: hooks
status: awaiting_verification
requirements-completed: []
---

# Session file watcher

Used Node directory watches with an initial metadata snapshot, bounded 30 ms settlement and an idle one-second check for silent ancestor moves. Only exact local file paths qualify.

## Verification

Guard fixes and follow-up evidence are in d59a403c. Implementation commit `d8e8904381c51c1c22479a80194a8cb195fd9974` includes the shared changes from the five plans. Focused evidence on Marbles used Node v24.15.0 and exited 0. All 13 watcher tests passed with 100% direct coverage. Linux trials observed atomic replacement and ancestor movement. Sustained writes no longer postpone delivery.

See 10-VALIDATION.md for the combined gate. PHEV-05 still needs a maintainer decision.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
