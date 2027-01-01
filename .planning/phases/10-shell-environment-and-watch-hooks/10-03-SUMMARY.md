---
phase: 10-shell-environment-and-watch-hooks
plan: "03"
subsystem: hooks
status: awaiting_verification
requirements-completed: []
---

# Shell environments

Shared the contained session file across eligible SessionStart and FileChanged invocations. Both process lanes use the resolved interpreter. PowerShell omits inherited and generated file variables. Native shell calls receive no injection under D-CPL10-02.

## Verification

Guard fixes and follow-up evidence are in d59a403c. Implementation commit `d8e8904381c51c1c22479a80194a8cb195fd9974` includes the shared changes from the five plans. Focused evidence on Marbles used Node v24.15.0 and exited 0. The original 488 owner tests passed. The shell selection pair passed again after adding a Windows fallback case. Both spawn lanes reached full direct coverage. The PowerShell scenario passed using a Unix pwsh fixture. The five Windows-only scenarios skipped on Linux.

See 10-VALIDATION.md for the combined gate. PHEV-05 still needs a maintainer decision.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
