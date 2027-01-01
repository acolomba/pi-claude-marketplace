---
phase: 06-marketplace-management
plan: "16"
subsystem: ui
tags: [browser, retry, autoupdate, cancellation]
requires:
  - phase: 06-marketplace-management
    provides: "Typed marketplace results, browser messages and batch retries through 06-15."
provides:
  - "A bulk Autoupdate retry excludes completed scopes and rechecks unfinished declarations."
  - "Messages explain when Retry checks a whole scope or repeats a batch."
  - "Progress tells users what closing the browser does at each stage."
affects: [plugin-browser, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Keep the original history and store retry intent separately. Derive close guidance from ownership and the current cancellation boundary."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - features/plugin/tui/fetch.feature
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/marketplace-autoupdate.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/retry.feature
    - test/edge/browser/market-command.test.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
key-decisions:
  - "D-PBT-12 uses the failed scope and Project-first order to exclude completed scopes from the retry selection."
  - "The work owner, install stage and existing cancellation control determine the close hint."
requirements-completed: [PBM-04, PBM-05, PBO-02, PBO-03, PBO-05, PBO-07]
actuals:
  tokens: 727000
  basis: touched
  tasks: 3
  commits: 4
plan_head_before: 17b22e693fdcf9972a6a5f2281d5214fa367d2b9
plan_head_after: f8b0b51a6571e25f35a658a6cb46464bd1014190
coverage:
  - id: AU7
    description: "Retry preserves a subsequent edit to Project for both directions and both configuration choices."
    requirement: PBM-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/marketplace-autoupdate.feature#Autoupdate Retry skips a successful scope that changed again"
        status: pass
    human_judgment: false
  - id: AU8
    description: "Retry keeps User eligible after two Project failures and skips Project once another Pi settles it."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature#Autoupdate Retry keeps a scope that never started"
        status: pass
    human_judgment: false
  - id: full-batch
    description: "Retry explains when the command will repeat an entire batch."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature#Retry repeats a fetch that failed before it named a plugin"
        status: pass
    human_judgment: false
  - id: W5-closed
    description: "A marketplace change survives close and leaves one result in Messages."
    requirement: PBO-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature#Closing during a marketplace change leaves its result in Messages"
        status: pass
    human_judgment: false
  - id: queued-close
    description: "The browser distinguishes a pending read, a running plugin with queued work and a cancelable fetch."
    requirement: PBO-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature#Closing the browser lets the running plugin finish and starts no other"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature#Info that opened during a fetch shows what the fetch got"
        status: pass
    human_judgment: false
  - id: V11-hooks
    description: "A newly unsupported hook withdraws Partial consent for the batch on Retry."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature#Retry installs nothing in part when one plugin would lose more"
        status: pass
    human_judgment: false
duration: 42min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 16: Autoupdate retries and close guidance Summary

**Retry leaves completed scopes alone. During an operation the browser explains what closing will finish, cancel or skip.**

## Accomplishments

- `589c40fc5` derives the remaining Autoupdate selection from the failed row. The command runs Project before User. A User failure leaves only User eligible even if a later edit reverses Project. History still shows the actual original command and scopes.
- `aa684b946` retains the original direction and configuration when checking fresh declarations. A Project failure keeps the unstarted User scope eligible. Named retries retain their source and declaration checks. Messages explain which scopes Retry checks and warn before repeating a batch without member progress.
- `333c0d4e5` shows the close hint above the progress row. A pending change stops before its first write. Closing cancels an owned fetch and skips queued installs after the current plugin. A running write continues and leaves its result in Messages. Closing a second browser leaves another browser's work alone. No new listener, abort or cancellation path was added.

## TDD and comparison evidence

The worktree holds local evidence in `.gsd/tdd-evidence/06-16/`. The local `combined.mjs` ran the shared prefixes on spike 029 at `a0b0e3cbf` before the live assertions. `pinFinal.log` records nine examples at each of 60×20, 80×24, 100×32 and 120×40. The files named `<width>-<title>-<example>.json` preserve fixture, input and frame evidence. `red1.json`, `red2.json` and `red3.json` passed the GSD RED evidence check with the matching TAP reports.

| Proposed case | First step for Pi only | Evidence and result |
| --- | --- | --- |
| AU7, Autoupdate Retry skips a successful scope that changed again | `the user presses "Enter" in the plugin browser` on Enable or Disable | `pin1.log`, `red1.log`, `tracer-fixed.log`. The pin cannot hold User's lock or change Project externally. All four RED runs changed Project bytes. All four now preserve them and verify both User files. |
| AU8, Autoupdate Retry keeps a scope that never started | `the user presses "Enter" in the plugin browser` on Enable | `pin2.log`, `red2b.log`, `fixed2.log`. The pin cannot simulate repeated Project locks or a second Pi. RED lacked the scope explanation and the unit test found both scopes after settlement. |
| W5-closed, Closing during a marketplace change leaves its result in Messages | `the user starts the marketplace command while its first read is pending` | `pin3.log`, `red3.log`, `green3.log`. Only Pi can hold the write, close and verify persistence. RED lacked the continuation hint at 60×20. |

Additional comparisons for 06-20 use `firstOnlyInPi` at `the user presses "Space" while the read of the plugin is pending` for Space, the equivalent Enter step for Info during fetch, and `the user presses "Enter" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"` for the queued install. The pin cannot hold those reads or the in-flight install. `red3extras.log` shows the missing hints. AU6 now reports User alone on success. The existing failed fetch before member progress remains Pi-only.

## Verification

Node v26.15.1 ran the focused checks in isolated Pi homes.

- `npm run test:cucumber:profile -- --profile adapter --name '^<title>$' features/plugin/tui/<file>.feature` passed the three cases above with 4, 1 and 1 scenarios respectively. The tracer passed twice. `sizes12.log` and `sizePin.log` add 18 passing variants at the other sizes.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed the task pairs for market-outcome and plugin-browser (1,885), retry and market-command (214), operation and plugin-browser (1,819), plus the browse handler (320). See `tracer-fixed.log`, `fixed2.log`, `opsFinal.log` and `features.log`.
- `npm run check:features` passed. `npm run test:coverage:direct -- test/edge/browser/<pair>.test.ts` passed separately for all five pairs with 100% lines, branches and functions (`finalChecks.log`). `npm run test:tui` passed both themes (`builtin.log`).
- `npm run test:cucumber:profile -- --profile adapter --parallel 5 features/plugin/tui/{browse,retry,marketplace-autoupdate,operations,fetch,fetch-many,install-many,update-marketplace}.feature` initially found two failures (`focused.log`). The Space scenario needed the new row. All 12 operations scenarios and 307 steps passed after the update (`opsFinal.log`). The rerun passed all 135 scenarios and 2,998 steps outside the V11 fixture (`focusedNoOptions.log`). A separate run passed V11, bringing the total to 136 scenarios and 3,016 steps. The same eight files with `--profile builtin --parallel 2` passed six scenarios and 139 steps.

## Deviations from Plan

- The executor grouped each task's tests and implementation after RED as the orchestrator requested. The orchestrator owns shared planning and combined checks. Plan 06-20 owns the shared comparison routes and ledger.
- The existing marketplace command already preserved the scoped arguments. A paired test locks that behavior. The new progress line required updates to existing fetch and batch install scenarios and assertions about positions in the browser.
- The commit hooks caught a missing message guard, a complexity regression and type errors in test data. The fixes moved selection logic into the existing helper and narrowed the test inputs.

## Batch Retry fixture

`f8b0b51a6` updates “Retry installs nothing in part when one plugin would lose more” at the orchestrator's request. The old fixture failed on clean `17b22e693` (`baselineOptions.log`). Missing `userConfig` values no longer count as omitted content. Kit now starts with an unsupported ConfigChange hook and gains a CwdChanged hook before Retry. The same 18 steps pass, including both original assertions about the message and empty installation records (`alternateV11.log` and `v11Final.log`).

Use **V11-hooks** in place of V11-option in 06-20. `v11-pin.mjs` replays the shared prefix with both ConfigChange hooks and the lock failure. `v11-pin.log` and `<width>-V11-hooks.json` record 14 frames at each of the four sizes. The Pi-only continuation begins with `the other process releases the state lock of the project scope`. The pin cannot re-read changed hooks on Retry. At 60×20 the message scrolls on both sides of the comparison. The live continuation uses End, Up, Enter to reach Retry. All three smaller sizes passed 60 steps in total with a return to 120×40 to check the full rows (`v11SizesFinal.log`).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-48 uses structured scope progress and rechecks live eligibility. T-06-SC uses the installed dependencies.

## Decisions to revisit

- AU5 still needs independent evidence. The new lock and retry cases do not resolve that question.
- Preserve the distinction between checking every declaration in an unfinished scope and writing only eligible declarations. A more precise retry after a partial write within one scope would require structured progress for each declaration.

## Self-Check: PASSED

All 14 changed files and this summary exist. The four commits through `f8b0b51a6` passed the repository hooks and are ancestors of the branch head. `uat.classify-coverage` accepted all six entries with no errors. The worktree has no edits to shared planning files.
