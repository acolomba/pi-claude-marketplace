---
phase: 07-hook-process-answers-and-notices
plan: "01"
subsystem: hooks
tags: [hooks, async, shell, notifications]
requires: []
provides:
  - Hook output validation and first-line asynchronous handoff
  - Command deadlines, shell selection and credential filtering
  - Severity on hook notices
affects: [08, 09, 10, 12, 13]
requirements-completed: [PHIO-07, PHIO-09, PHRN-07, PHRN-08, PENF-03]
completed: 2026-12-31
---

# Hook process, answers and notices

## Delivered

- PHRN-08 and PENF-03. Shared command launch selects the requested interpreter, preserves exec arguments, applies the shell prefix and filters inherited credentials. Windows behavior has paired tests and five native cases queued under item 156.
- PHIO-07. Synchronous answers have schema and event checks. JSON lines containing a hook answer count as a failure. Async text fields are independent. A first async line transfers the existing process and its streams to the registry.
- PHRN-07. Timeouts discard late output. A ten-second post-exit drain bounds inherited pipes. SessionEnd respects the shared budget and releases the session even if the child ignores termination.
- PHIO-09. Hook notices retain severity across the terminal and structured channels. The Stop cap is configurable. A completed child cannot continue. An observed block warns the user with its reason and still contributes to the debug count.

The ledger closed 20 open rows and removed the resolved limits on 12 others. No row still names the five requirements. D-CPL7-01 through D-CPL7-05 record the decisions. The maintainer approved filtering the Pi login variable and matching upstream PowerShell policy.

## Commits and corrections

Each commit passed its applicable hooks. No hook was bypassed.

- 06fe16d24 implements the four tasks and resolves the review findings.
- ab08d642a preserved the debug count under D-RG4-04. D-CPL7-07 adds a warning for each block that cannot take effect.
- 2921c6781 checks the terminal error prefix and reports SessionStart errors explicitly in two scenarios.
- 2b60f6373 adapts the compiler cache fix from cc806850b. Two different one-shot JSON scenarios timed out on cold compilation. Both passed in separate workers after they used the cache that the shared Pi warmed. Their timeouts remain unchanged.
- 9d8a8c0d2 matches the upstream PowerShell hook policy. The Unix scenario now selects its argument recorder even on a machine with PowerShell installed.
- 1dfe09986 lets a first-line async hook finish and deliver late results under D-CPL7-06. The focused scenario failed before the change and passed all 13 steps after it. The commit hook passed.
- 6b2709845 warns when a SubagentStop block arrives after the child finished. The scenario failed before the change and passed all 16 steps afterward. Both test files passed all 329 tests and the commit hook passed.

## Verification

The final clean implementation was 6b270984549a7722f424294a263aa02f7e8153b4 on Node v26.15.1, Linux, 2026-12-31 UTC.

| Command | Exit | Scope |
| --- | --- | --- |
| TEST_CONCURRENCY=12 npm run check:merge | 0 | Static checks, unpaired tests, integration and all 574 direct coverage records, in 1,296 seconds under the 2,400-second limit |
| npm run test:cucumber | 0 | Adapter seed 760452, 4,531 passed and five Windows skips. Builtin seed 983631, 359 passed. |

The full profiles include the focused hook cases. Before the full runs, the ten review cases passed together with 154 steps. No dependency changed. The installed CLI established the async timeout unit and registration. Follow-up probes showed that the command survives the deadline and the end of a turn. D-CPL7-06 lets the hook finish and deliver late answers. See 07-RESEARCH.md.

## Threat Flags

The planned surfaces are child process launch, inherited credentials, hook replies, notices and the lifetime of background processes. PowerShell hooks request a process-level execution policy bypass by default. The user can opt out under D-CPL7-05. The test harness reuses the existing compiler cache for hashed repository and peer sources. No new production network or disk boundary was added. See 07-SECURITY.md.
