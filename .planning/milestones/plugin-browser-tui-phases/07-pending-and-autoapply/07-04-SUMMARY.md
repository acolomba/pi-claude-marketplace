---
phase: 07-pending-and-autoapply
plan: "04"
subsystem: browser
tags: [autoapply, pointer, settings, recovery, cucumber]
requires:
  - phase: 07-03
    provides: Keyboard controls and guarded typed settings
provides:
  - Pointer controls for each Autoapply cell
  - Scoped Autoapply messages and a retry check against saved settings
  - Recovery after delayed saves and failed reads
affects: [07-05]
actuals:
  tokens: 479418
  tasks: 3
  commits: 3
  plan_head_before: 4bf10d299400be42090e9812e0554134241ce498
  plan_head_after: 5c26696ea1dddc7783be132e7482ffb61a098eda
tech-stack:
  added: []
  patterns: [rowOf, captureTuiPresentations, BrowserSession]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/autoapply.feature
    - features/step_definitions/plugin/operations.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Recheck the original file and the message before repeating an absolute change.
  - Read the current Settings view again when a different view started the save.
requirements-completed: [PBS-03, PBS-04, PBN-03]
coverage:
  - id: D1
    description: Change the clicked cell and ignore canceled clicks.
    requirement: PBN-03
    verification:
      - kind: integration
        ref: features/plugin/tui/autoapply.feature (AA3 and AA4)
        status: pass
    human_judgment: false
  - id: D2
    description: Show the effective setting and retain a scoped command for each result.
    requirement: PBS-03
    verification:
      - kind: integration
        ref: features/plugin/tui/autoapply.feature (AA5 through AA7)
        status: pass
      - kind: unit
        ref: test/edge/browser/browser-session.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Protect writes, check retries and recover from delayed saves and read failures.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/tui/autoapply.feature (AA8 through AA10)
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts and test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
duration: 28min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 4: Autoapply input and recovery

Settings uses the selected scope and layer for clicks, keyboard edits and retries. The next Pi load reads the effective setting.

## Accomplishments

- Added distinct nine-column targets for all four settings. The gutter and heading have no action. Existing pointer tracking cancels a release on another control or after resize.
- Kept the saved setting, effective value and scoped Messages entry distinct. A later request retires older retries for the same file, even after its message is dismissed.
- Checked the setting again before Retry. A delayed save updates the current Settings view without navigating. A read failure leaves the matrix unavailable. Messages keep the saved command and safe reason.

## Cases and proofs

All titles below belong to `features/plugin/tui/autoapply.feature`. The adapter profile runs each case. No example selects builtin. Except for AA3 each has one example. The shared reference is spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

| Case | Scenario and example | Input and effect | Proof |
| --- | --- | --- | --- |
| AA3-ub, AA3-ul, AA3-pb, AA3-pl | Autoapply changes only the clicked cell, User Base, User Local, Project Base, Project Local | Start empty. Left, Enter, move away, click the cell, Space, move away, click again and Escape. On, Off and Inherit affect only the intended file. | Pin and Pi compare focus, own value and winner. Pi checks the four files and no request. Step 4 removes a row. |
| AA4 | Autoapply ignores a canceled or misplaced click | Left, Enter, click the gutter and heading, release on a different cell and resize between press and release. | Pin and Pi preserve the rows. Pi checks both scopes and no request. Step 12 removes a row. |
| AA5 | Autoapply ignores Project until Pi trusts it | Left, Enter, Down, Right, Space. In an untrusted project the file says On and default Off wins. | The pin uses the same trust decision. Pi checks all four files. Step 4 removes a row. |
| AA6 | Autoapply reports a shadowed save in Messages | Both Local values start On. Left, Enter, Right, Space sets User Local Off. Project Local stays On. Space clears User Local. | The pin compares the override. Only Pi shows the typed Inherit command under D-PBT-03. Step 7 removes a message row. |
| AA7 | An Autoapply edit waits until the next load | Project Local On leaves a pending app untouched. Reload installs it and activates its skill. | Pi owns reconciliation and the registry probe. Step 8 removes the effective setting. |
| AA8-invalid, AA8-lock, AA8-generation, AA8-roots | Autoapply preserves the files after a refusal for a malformed sibling, a locked target, a changed generation or shared roots | Change the files, lock or roots after entry. Check the refusal and both scopes. Unlock and retry Project Local. | Only Pi owns the filesystem and gates. Steps 7, 14, 10 and 7 remove the diagnostic or result row. |
| AA9 | Autoapply keeps a late save out of another page | Hold the save, press Space again and switch tabs. Settings shows the new winner and Messages has one result. | Pi pauses a real read. Owner tests finish the earlier read last after reopening or changing tabs. Step 11 removes a row. |
| AA10 | Autoapply recovers after a failed refresh | Break another file after the write and repair it. Reentry shows the saved value. | Pi checks the file and the absence of Retry. Step 11 removes a row. |

## Task Commits

- b56e23343 adds click targets, shared routes and the Pi scenarios.
- e8d72bdad retires older retries for the same file.
- 5c26696ea checks the settings and original request before Retry and refreshes the active view after a delayed save.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`. Local evidence is under `/var/tmp/pbt/aa-04/`. The final code is 5c26696ea. Each command exited 0 except the explicit red runs.

- Before changing Pi, `node scripts/tui-scenarios.mjs '^Autoapply (changes only|ignores a canceled|ignores Project|reports)'` passed all seven shared examples (`pin`). The first real failure in each AA3 case was the click step. All cells still said Inherit (`red1`, `red1pl`, exit 1). Project Local needed Right then Left to move focus before that click. The tracer ran twice with five shared examples and five Pi examples, 82 Pi steps (`tracer`, `tracer-repeat`).
- AA5 through AA7 passed 40 steps in Pi (`session`). Before the recovery change, the malformed sibling diagnostic appeared several times, the locked file offered no Retry and the delayed save showed no close explanation (`pre3`, `red3`, exit 1). The three owner failures are in `.gsd/tdd-evidence/07-04/red{1,2,3}.json`. A separate test reproduced a superseded retry that ran after the newer save completed (`extraRed`, exit 1).
- `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/browser/browser-session.test.ts test/edge/handlers/plugin/browse.test.ts test/edge/browser/operation.test.ts` passed at 100% on all four pairs (`coverage`). The 26 focused tests passed as well. `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/{state-generation-gate,scope-roots-gate}.test.ts test/orchestrators/reconcile/{config-setting,autoapply-setting}.test.ts` passed 196 tests including D-06 lock ownership and probe failures (`verify`).
- `node scripts/tui-compare.mjs --case AA3-ub,AA3-ul,AA3-pb,AA3-pl,AA4,AA5,AA6,AA3-pl-60x20-dark-color,AA3-ub-80x24-light-color,AA3-ul-100x32-dark-no-color` matched 121 frames across ten runs, including the default 120×40 size (`verify`, `/var/tmp/pbt/pi-tui-compare-XTqTWb/`). No divergence remains. The comparison self-test passed 40 tests. The browser case audit self-test passed six.
- `npm run test:cucumber:profile -- --profile adapter --parallel 4 features/plugin/tui/{browse,pointer,operations,messages}.feature` passed 43 scenarios and 1,145 steps (`nearby`). The shared picker serves the other browser paths too. The orchestrator owns the remaining browser scenarios, combined checks and full phase gate.
- `npm run test:cucumber:profile -- --profile adapter --parallel 4 features/plugin/tui/autoapply.feature --import scripts/tui-case-proof.mjs` passed 16 scenarios and 280 steps. With `TUI_CASE_FAULTS=1` it exited 1 with 16 independent assertion failures (`finalAA`, `green-adapter.ndjson`, `red-adapter.ndjson`). No selected case requires the builtin profile.
- After the final lint fixes, `npm run test:cucumber:profile -- --profile adapter --parallel 4 --name '^Autoapply (preserves the files|keeps a late|recovers after)' features/plugin/tui/autoapply.feature` passed six scenarios and 96 steps (`finalRecovery`).
- Each code commit passed the project hooks including `npm run check:commit` (`commit1`, `commit2`, `commit3c`).

## Deviations from Plan

- [Rule 2] The shared scenarios needed pointer coordinates and a delayed read in `features/lib/plugin-picker.ts` and `features/step_definitions/plugin/operations.steps.ts`. The reference driver and comparison routes in `scripts/tui-reference.mjs` and `scripts/tui-compare.mjs` use the same fixture and trust decision. The pinned source stayed unchanged.
- [Rule 2] `operation.ts` and its paired test distinguish Saving from Configuring. This lets the existing progress row explain what continues after close.
- [Rule 1] The new check for a retired Retry prevents a write when another save has already superseded the request during a read. The hook flagged an optional property comparison and test spacing. When the browser has closed, the result stays in Messages and the callback returns before checking the view. The shared-roots fault now removes the recovery variable because the refusal phrase can wrap between rows.
- The worktree has no CodeGraph index. Caller searches covered the edited functions. Owner tests and implementation shipped together so that each commit passed the required checks.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 15 changed files and this summary exist. Git confirms all three code commits. The coverage classifier accepted all three deliverables with no errors.
