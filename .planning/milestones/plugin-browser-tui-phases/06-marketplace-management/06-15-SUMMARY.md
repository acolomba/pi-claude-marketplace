---
phase: 06-marketplace-management
plan: "15"
subsystem: ui
tags: [browser, reinstall, omissions, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "Installed plugin forms, marketplace refresh results and saved-data warnings through 06-14."
provides:
  - "Single Reinstall checks the replacement against the offer the user saw."
  - "A new loss reopens the form with Keep data intact, including on Retry."
  - "Messages identify the affected plugins and the kinds of content omitted during successful operations."
affects: [plugin-browser, reinstall, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Use the Update preflight with the browser's ShownOffer. Read successful omissions from typed operation rows."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/notice-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reinstall.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
    - features/plugin/tui/bulk.feature
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/messages.feature
    - features/plugin/tui/reinstall.feature
    - features/plugin/tui/retry.feature
    - features/plugin/tui/update-marketplace.feature
    - test/edge/browser/batch.test.ts
    - test/edge/browser/bulk-outcome.test.ts
    - test/edge/browser/change-outcome.test.ts
    - test/edge/browser/info-rows.test.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/browser/notice-rows.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/handlers/plugin/reinstall.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
key-decisions:
  - "D-PBT-10 protects single Reinstall. Bulk confirmation still covers its last remaining plugin."
  - "Use the operation's reason codes in Messages. The form can show names when inspection identifies individual parts."
requirements-completed: [PBL-03, PBL-07, PBM-04, PBO-01, PBO-05]
actuals:
  tokens: 833852
  basis: touched
  tasks: 3
  commits: 3
plan_head_before: af2da61721166edf9d7a74e8baf5ea668184bef5
plan_head_after: ac260a1e67c9c77d15faf2cd6134000b0bac969e
coverage:
  - id: reinstall-preflight
    description: "The handler refuses a new loss before changing the record, installed skill or saved data."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/reinstall.test.ts#refuses a reinstall that omits an undisclosed component before it replaces files or deletes data"
        status: pass
    human_judgment: false
  - id: R34-offer
    description: "The user can cancel or approve a new offer after opening the form or choosing Retry."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature#Reinstall asks again when the offered plugin loses another component"
        status: pass
    human_judgment: false
  - id: M6-auto-omissions
    description: "A successful automatic update warns about lost content and shows every reported kind without offering Retry."
    requirement: PBM-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update-marketplace.feature#A successful automatic update warns about every omitted component"
        status: pass
    human_judgment: false
  - id: batch-omissions
    description: "A successful batch with omissions warns even when both plugins installed."
    requirement: PBL-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature#A batch that only lacks Partial keeps its form"
        status: pass
    human_judgment: false
  - id: notice-omissions
    description: "A narrow notice warns when the plugin name could hide the omissions."
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "test/edge/browser/notice-rows.test.ts#keeps the warning when the plugin name pushes omissions past the last row"
        status: pass
    human_judgment: false
duration: 33min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 15: Reinstall consent and omission warnings Summary

**A single Reinstall now stops before a new loss. Successful operations show what Pi left out and keep the result in Messages.**

## Accomplishments

- `6f52ddf44` passes the browser's optional offer through the handler and per-plugin options to the existing materialization check. A missing inspection authorizes no loss. The same losses or fewer can proceed. The typed command keeps its existing repair behavior.
- `c4e34c17d` distinguishes a changed offer from a disabled skip. It refreshes the versions and named omissions and preserves Keep data. The user can press Escape without changing files. Retry of a single command retains the previous disclosure or requires a new confirmation before deleting data. Bulk consent still applies when only one member remains.
- `ac260a1e6` puts omission warnings before long lists of versions in marketplace and bulk outcomes. A single result lists the omitted kinds and warns before a long name when its notes would be cut. Batch installs include dependency omissions. Options without values remain separate. The mixed-result test checks that a real failure still offers Retry.

## Reference and RED evidence for 06-20

The proposed IDs below use the archived spike `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Evidence lives under `.gsd/tdd-evidence/06-15/` in this worktree. Each of `red1.json`, `red2.json` and `red3.json` contains its focused command and the corresponding `unitN.tap` output. All three returned `RED_EVIDENCE_OK`. The first test saw `alpha v1.0.0 (reinstalled) {lsp}` where it expected a skip. The passing test also checks the saved data, installed skill, state bytes and zero transport calls.

### R34-offer — Reinstall asks again when the offered plugin loses another component

In `reinstall.feature`, open Browse with the project app installed at 1.0.0. Press `Right Enter Down Down Enter Space`. The pin shows Keep data checked. Set `firstOnlyInPi` to `the marketplace "tools" offers these plugins:` after opening the picker. The pin cannot replace a live hook fixture or model the state lock (`first2.txt`, `pin2.txt`). The unit test read no outcome for a changed offer. Pi initially installed 2.0.0 on `End Enter` (`liveRed2.txt`). Pi now shows ConfigChange and both versions. Escape leaves both scopes unchanged. After the lock failure, Retry detects CwdChanged on 3.0.0 too. Explicit confirmation keeps the notes file. See `live2b.txt` (33 steps).

### M6-auto-omissions — A successful automatic update warns about every omitted component

In `update-marketplace.feature`, install app and lib at 1.0.0 in User, enable autoupdate and offer app 2.0.0 with an output style, ConfigChange and CwdChanged. At 240 columns press `Right Right Enter Down`. The pin marks Update marketplace. Set `firstOnlyInPi` to `the user presses "Enter" in the plugin browser` because the pin cannot run the cascade or report it (`first3b.txt`, `pin3.txt`). Pi and the unit test initially put the loss after the version list (`liveRed3.txt`). The new notice begins with the warning. Messages names app@tools [user], unsupported component and unsupported hooks. It shows lib unchanged, reload due and no Retry (`live3.txt`, 20 steps).

### Existing cases

The pre-change pin passed the five single and bulk controls (`pinControls.txt`) and the installation control (`pinBatch.txt`). In `A batch that only lacks Partial keeps its form`, the pin and Pi both reported ordinary success after both installs omitted output styles. See `liveRedBatch.txt`, `unitRedBatch.txt`, `unitGreenBatch.txt` and `liveBatch.txt` (18 steps). The new notice starts with a warning. This older case uses a Map model toggle and three Up presses to return from Install to Partial in this worktree. When integrating automatic mapping, adjust the toggle and the distance. Neither new case uses Map model.

The six observed differences are in `pinChanges6.txt`. The temporary `pin-final.mjs` applies the exact earlier expectations for each title to the archived renderer and combines the earlier 06-13 and 06-14 boundaries. All 290 shared cases passed (`pinFinalCombined.txt`). The changes for D-PBT-10 are as follows.

- `The form of a reinstall opens on Keep data and says what happens without it` adds versions and ConfigChange on the partial form.
- `Reinstall names both versions and what it left out` identifies unsupported hooks directly.
- `Update plugins of a marketplace opens on Configurations`, `Reinstall plugins leaves disabled plugins alone and names them` and `The message of several plugins lists each one` put the warning first.
- `A batch that only lacks Partial keeps its form` gains a warning. The other changed batch, retry and automatic-update controls already depend on Pi.

## Verification

Node v26.15.1 used isolated Pi homes. All final runs passed without skipped tests.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` with the handler and flow tests passed twice (226 each, `owner1b.txt` and `tracer.txt`). The four form and handler pairs passed 2,259 tests (`owner2b.txt`). The eight browser and browse pairs passed 2,640 tests (`ownerFinal.txt`).
- `npm run test:coverage:direct -- <paired-test>` passed separately for all ten source pairs, requiring 100% lines, functions and branches (`direct1fixed.txt`, `direct2.txt`, `direct3final.txt`, `directNotes.txt`). `npm run check:features` and `npm run test:tui` passed, including both themes.
- `npm run test:cucumber:profile -- --profile adapter --name '^<title>$' features/plugin/tui/<file>.feature` passed both new cases individually. Local variants checked each shared prefix at 60×20, 80×24 and 100×32 and the matching live behavior (`sizePin.txt`, `sizesFixed.txt`, `marketPinFinal.txt`, `marketSizesFinal.txt`). At 60 columns the marketplace route selects Update before narrowing because the long local path can add an Info action.
- The same Cucumber command with `--parallel 5 features/plugin/tui/{install-partial,update,bulk,reinstall,update-marketplace,retry,messages,browse}.feature` passed 134 adapter scenarios and 2,839 steps (`focusedAdapter.txt`). After adding batch and narrow warnings, `--parallel 3 features/plugin/tui/{install-many,retry}.feature` passed 65 scenarios and 1,412 steps (`focusBatch.txt`). A focused omission rerun passed 17 scenarios and 333 steps (`finalConsent.txt`). The builtin profile with all nine files passed 13 scenarios and 285 steps (`focusedBuiltin.txt`).
- `features/plugin/{update,reinstall,apply}.feature` passed 128 adapter scenarios and six builtin scenarios. `features/plugin/update-{dependencies,rollback}.feature` passed 32 adapter scenarios and the rollback feature passed six builtin scenarios (`typedAdapter.txt`, `typedBuiltin.txt`, `typedMore.txt`, `typedMoreBuiltin.txt`).

## Deviations from Plan

[Rule 1] The first commit hook on the final task found five duplicated lines. Sharing `partialNotes` removed the duplicate. Fallow audit passed over all 26 changed files. The affected browse pair passed direct coverage again. The focused install, update and reinstall scenarios passed 31 adapter scenarios (582 steps) and six builtin scenarios (134 steps) (`focusedNotes.txt` and `focusedNotesBuiltin.txt`).

[Rule 2] The browser also needed the existing omission row renderer and change classifier. The batch install and narrow notice paths could still hide a warning, so the fix covers those paths and their paired tests. Each task groups its tests with its implementation after observing RED. The orchestrator owns shared planning files and combined-tree checks including `test:modules`. Plan 06-20 owns shared routes, exceptions and the ledger.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-47 uses the actual replacement before any swap or cleanup. T-06-SC uses the installed toolchain without dependency changes.

## Decisions to revisit

- The completed operation supplies omitted kinds only. Inspection identifies hook events and server names before consent. Reading the marketplace again after an operation could describe another version. To show individual names in Messages, carry them from materialization through the typed notification and resolution layers and test every consumer.
- The bulk choice covers a final remaining plugin. Changing to per-plugin consent would require new forms and changes to the retry policy and its scenarios.

## Self-Check: PASSED

All 26 changed files and this summary exist. The three implementation commits are ancestors of `ac260a1e6` and passed the repository hooks. `uat.classify-coverage` accepted all five entries with no errors. The working branch has no changes to shared planning files.
