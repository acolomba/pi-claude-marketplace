---
phase: 07-pending-and-autoapply
plan: "03"
subsystem: browser
tags: [autoapply, settings, keyboard, cucumber]
requires:
  - phase: 07-01
    provides: Typed Autoapply Inherit and full status
provides:
  - Settings summary with the effective Autoapply value and source
  - Four keyboard controls backed by the typed Autoapply handler
  - Pinned matrix and Reload checks with independent Pi file assertions
affects: [07-04, 07-05]
actuals:
  tokens: 482320
  tasks: 3
  commits: 1
  plan_head_before: 71912cb89b155356b74c255b466473242d5f73db
  plan_head_after: d46c028dda5b6f5b4e0dd259cade59806d4a5591
tech-stack:
  added: []
  patterns: [captureTuiPresentations, runThroughGates, autoapply-status]
key-files:
  created:
    - features/plugin/tui/autoapply.feature
  modified:
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - features/plugin/tui/operations.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/search.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
key-decisions:
  - Read all four files again after a save. A write only reports its selected file.
  - Refresh the Settings summary without discarding active controls before the next frame.
requirements-completed: [PBS-03, PBS-04, PBN-03]
coverage:
  - id: D1
    description: Show each file and the effective Autoapply value and source.
    requirement: PBS-03
    verification:
      - kind: integration
        ref: features/plugin/tui/autoapply.feature (AA1 and AA2)
        status: pass
    human_judgment: false
  - id: D2
    description: Read and change the selected cell through the guarded typed operation.
    requirement: PBS-04
    verification:
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts and test/edge/browser/plugin-browser.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/autoapply.feature (saved files)
        status: pass
    human_judgment: false
  - id: D3
    description: Keep Reload reachable from Settings and refuse a second action during installation.
    requirement: PBN-03
    verification:
      - kind: integration
        ref: N3, Z3-settings, W2-busy and W9-reopen in features/plugin/tui/
        status: pass
    human_judgment: false
duration: 33min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 3: Autoapply in Settings

Settings shows which file determines Autoapply. Enter opens a four-cell matrix with User Base selected.

## Accomplishments

- Added the pinned keyboard examples and removed the comparison allowance that hid Autoapply. Pending retains its separate allowance.
- Shared the typed handler and both gates with the browser. Arrows choose a target. Space or Enter cycles Inherit, On and Off. Escape returns to Settings. A save keeps any existing reload request and never starts Apply.
- Preserved the separate Reload action, search navigation and busy state. A regression test presses Down while the summary finishes loading.

## Task Commits

d46c028dd includes the pinned examples, handler and navigation tests together. The plan required the failing scenarios to ship with their implementation. The existing navigation expectations also changed with the first row of Settings.

## Cases and proofs

All paths below are relative to `features/plugin/tui/`. Each case has one example `[]` on the adapter profile. The pin is spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The two matrix cases use a trusted project with a tools directory marketplace offering app 1.0.0, no installed plugins and no pending work. Pi separately checks the contents or absence of each of the four configuration files and both scopes' installation state.

- AA1, `autoapply.feature`, “Autoapply shows the winning file after each change”. Left, Enter, Space, Down, Right, Enter, Space, Space, Escape. From default Off, User Base turns On. Project Local takes precedence with On and then Off. Inherit removes its key and User Base wins again. Proof 17 removes a row.
- AA2, `autoapply.feature`, “Autoapply keeps the winning file under an override”. Starting with Project Local Off, Left, Enter, Space saves User Base On and explains why Project Local still wins. Proof 9 removes a row.
- Z3-settings, `reload-now.feature`, “Settings offers Reload now when nothing has changed”. Left, Ctrl+R and typing app leave the selection on Autoapply. Right, Shift+Tab and Down select Reload now. Pi verifies Enter reloads, closes once and activates the skill. The pin can only close. Proof 10 removes a row.
- N3, `search.feature`, “An empty search field passes the tab keys to the tabs”. The pin checks Right, Left, Tab and Shift+Tab from empty search fields, then caret and Tab input with text. After Escape and Left Tab, Shift+Tab twice reaches Autoapply and Messages. Proof 9 removes focus.
- W2-busy, `operations.feature`, “A second action during an installation only says what still runs”. Right to Settings, Down and Enter preserve installation progress and refuse Reload. Proof 18 removes progress.
- W9-reopen, `operations.feature`, “A browser that opens during an installation says what still runs”. Left to Settings, Down and Enter refuse Reload and keep the eventual result. Proof 20 removes the result. Both busy examples require Pi to hold a real installation open.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`. The code under test is d46c028dd. Logs are under `/var/tmp/pbt/aa-03/`. Commands below exited 0 except for the explicit negative checks.

- `node scripts/tui-scenarios.mjs '^Autoapply (shows the winning|keeps the winning)'` and `node scripts/tui-scenarios.mjs '^Settings offers Reload now|^An empty search field passes'` passed two shared scenarios each before the Pi changes (`pin`, `pin3`). Both passed again on d46c028dd (`final-pin`).
- `npm run test:cucumber:profile -- --profile adapter --name "^Autoapply (shows the winning|keeps the winning)" features/plugin/tui/autoapply.feature` first exited 1 on both Settings row assertions. Pi focused Reload now and omitted Autoapply and its effective summary (`red`). TUI-S116 reproduced the missing row in the owner test (`.gsd/tdd-evidence/07-03/red.json`). The Pi rerun passed both examples and 46 steps (`cucumber`).
- `npm run test:cucumber:profile -- --profile adapter --name "^Settings offers Reload now|^An empty search field passes|^A second action during|^A browser that opens during" features/plugin/tui/reload-now.feature features/plugin/tui/search.feature features/plugin/tui/operations.feature` passed four scenarios and 137 steps. The busy tests initially lost Down during a redraw. The owner test failed before the fix (`down-red`) and passed afterward (`cucumber2`).
- `npm run test:cucumber:profile -- --profile adapter --parallel 4 features/plugin/tui/{autoapply,browse,reload-now,search,operations}.feature` passed 42 scenarios and 1,010 steps (`cucumber2`, `final-pi`). None of the selected features requires a separate builtin run.
- `TUI_CASE_FAULTS=1` with `scripts/tui-case-proof.mjs` on all six exact titles exited 1 with six expected assertion failures (`fault`, `red-adapter.ndjson`).
- `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/{plugin-browser,browser-session,open-pages,retry}.test.ts test/edge/register.test.ts` passed all six pairs at 100% direct coverage (`pre3`). Type checking, six case audit tests and all 40 checks in `node scripts/tui-compare.mjs --self-test` passed (`types2`).
- `node scripts/tui-compare.mjs --case AA1,AA2,Z3-settings,AA1-60x20-dark-color,AA2-60x20-light-color,Z3-settings-80x24-dark-color` matched 62 frames at full and compact sizes (`final-compare`, `/var/tmp/pbt/pi-tui-compare-Vz31sj`). No divergence remains.
- The Fallow audit found no new issues (`pre5`). The commit hook passed `npm run check:commit` (`commit3`). The orchestrator owns the combined wave and phase checks.

## Deviations from Plan

- [Rule 2] Added a typed Autoapply history entry in `browser-session.ts` to preserve the pin's Messages count. Excluded this entry from generic plugin retry in `retry.ts` and its test. Added the page to the union in `open-pages.ts`. These changes keep browser actions type safe without changing the plugin dispatcher.
- [Rule 1] Completing the summary read used to clear the active controls until Pi rendered again. Updating just the summary keeps Down available during a held installation.
- [Rule 3] The commit checks caught complexity thresholds in keyboard input, hints, the title and the fixture reader, plus a private type in the browser callback. Extracted focused helpers and typed the handler result with the exported settings interface.

The isolated worktree had no CodeGraph index. A caller search covered the edited functions. Plan 07-04 owns pointer controls and delayed changes across a reopened browser. Plan 07-02 owns typed command help and completion.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 18 changed files and this summary exist. The worktree contains the recorded code commit. The coverage classifier accepted all three deliverables without errors.
