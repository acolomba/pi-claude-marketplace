---
phase: 06-marketplace-management
plan: "14"
subsystem: ui
tags: [browser, selection, keyboard, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "Browser forms and the shared editor through 06-11."
provides:
  - "Space removes the marked plugin and reconciles the review and install form."
  - "Ctrl+A goes to line start during editing and opens Actions from either list."
affects: [plugin-browser, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Use the selection key and the form action ID to keep focus stable."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/selection.feature
    - features/plugin/tui/text-editing.feature
key-decisions:
  - "D-PBT-15 gives the editor Ctrl+A while it has focus. The Actions pointer target stays active."
  - "A changed batch loses Partial consent and keeps Map model and the other form choices."
requirements-completed: [PBL-04, PBL-05, PBN-04, PBN-07, PBM-02]
actuals:
  tokens: 935909
  basis: touched
  tasks: 3
  commits: 3
plan_head_before: 926f2d0bccc37c922f7cd9ca0c28f5f5c8574c0b
plan_head_after: f14deaa63f2548d5f16c0099f2310c3f8283f926
coverage:
  - id: U5-uncheck
    description: "Only the two remaining offers install, including the one hidden by search."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature#Space removes a plugin from Selected plugins"
        status: pass
    human_judgment: false
  - id: U5-empty
    description: "Removing the last offer returns to the filtered list without an install action."
    requirement: PBN-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/selection.feature#Removing the last selected plugin leaves no install action"
        status: pass
    human_judgment: false
  - id: E-ctrl-a
    description: "Ctrl+A edits text until Down returns to results. Clicking Actions still opens it."
    requirement: PBN-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/text-editing.feature#Ctrl+A moves to the start before Actions can open"
        status: pass
    human_judgment: false
duration: 27min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 14: Editing selections and search text Summary

**Space changes the install set from Selected plugins. Ctrl+A moves the caret to the start while a field is active.**

## Accomplishments

- `7c0ebce7d` removes the focused marketplace and plugin pair. The next surviving item takes focus, or the previous item when the last row goes. The hint names Space and Enter.
- `cceff5613` clears Partial consent, restores the Selected plugins row by ID when another scope becomes available and tests the one-offer and empty cases. The existing offer read runs on return. An empty review and form close together.
- `f14deaa63` lets the editor handle Ctrl+A. The pointer opens Actions even while editing. Down then Ctrl+A opens it by keyboard. Ctrl+B, Ctrl+F, paste and Source retain their existing routing.

## Reference and RED evidence for 06-20

The IDs below are proposals for the shared ledger. The pinned spike at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` ran first. D-PBT-15 authorizes each divergence. The local replay used `.gsd/tdd-evidence/06-14/pin.mjs` with the 06-11 exclusions. Temporary evidence lives under that directory in the worktree. Each `firstN.txt` records the first pin mismatch. Each `unitN.tap` and `assessedN.json` records a failing unit assertion with `RED_EVIDENCE_OK`.

### U5-uncheck — Space removes a plugin from Selected plugins

In `install-many.feature`, check app, kit and lint, type `/` then `i`, and press `Down i Up Up Space Down Enter Down`. The list starts with one hidden check. The proposed `firstOnlyInPi` boundary is `the user presses "Space" in the plugin browser`. The pin ignored Space. Before the fix Pi still marked `kit@tools` at `1–3 of 3` and timed out waiting for a change. The unit case also saw kit instead of lint. Pi now marks lint at `1–2 of 2`. Map model remains checked. The user record lists only app and lint. See `red1.txt`, `green1.txt` and `tracer1.txt` (24 steps each successful run).

The existing `U5-list` route keeps its original input and detail assertions. The pin shows `Enter select` on Selected plugins. Pi shows `Space deselect · Enter details` after the same navigation prefix. The local harness checks the original hint on the pin. Limit the shared exception to this review page.

### U5-empty — Removing the last selected plugin leaves no install action

In `selection.feature`, search for app with project tools and user extras, then press `Down Space Down Space i Up Up Up Space Down Down Enter`. The proposed `firstOnlyInPi` boundary is `the user presses "Space" in the plugin browser`. The pin kept both copies. After task 1, Pi removed tools and showed extras 2.0.0, but Escape left `[x] Partial` and marked Map model. The unit case caught that shifted marker. The fix leaves Partial unchecked and marks Selected plugins (1). Enter and Space return to the same search. Enter opens details, with no installation or write. See `liveRed2.txt` and `greenFinal2.txt` (27 steps).

### E-ctrl-a — Ctrl+A moves to the start before Actions can open

In `text-editing.feature`, open Installed and type `int`. The proposed `firstOnlyInPi` boundary is `the user presses "Ctrl+A" in the search field`. The pin and Pi lost the field to Actions. The unit case found no field after inserting a prefix. Pi now shows `|int` and then `l|int`. Both Installed and Marketplaces preserve their queries on return from Actions. The route also covers wide Source text and the Filters field. See `liveRed3.txt` and `green3.txt` (50 steps).

## Verification

Node v26.15.1 ran in isolated Pi homes. All final commands exited 0. The three implementation commits passed their hooks. The verified tree ends at `f14deaa63`.

- `npm run test:cucumber:profile -- --profile adapter --parallel 1 --name '^<title>$' features/plugin/tui/<file>.feature` passed each title above. Use `Ctrl[+]A` in the regex. The first scenario passed twice.
- `npm run test:cucumber:profile -- --profile adapter --parallel 3 features/plugin/tui/{browse,selection,install-many,text-editing,filters,add-marketplace}.feature` passed 91 scenarios and 1,949 steps (`focusedFinal.txt`).
- `npm run test:cucumber:profile -- --profile builtin --parallel 2 features/plugin/tui/{install-many,selection}.feature` passed 6 scenarios and 144 steps (`builtinFinal.txt`).
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/browser/plugin-browser.test.ts` with selection, footer-hints or text-editor respectively passed 1,815, 1,827 and 2,031 tests without skips. See `owner1.txt`, `owner2.txt` and `owner3final.txt`.
- `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` reached 100% lines, functions and branches for the only changed source pair. `npm run check:features` passed. See `direct.txt` and `features.txt`.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" .gsd/tdd-evidence/06-14/pin.mjs` passed 283 replay cases (`pinAll.txt`). Additional local variants compared the shared prefixes at 60×20, 80×24 and 100×32, then checked all three Pi routes at those sizes using focused row assertions where the layouts wrap. Nine live runs passed 309 steps. See `pinSizes.txt`, `otherPin.txt`, `sizesFinal.txt` and `otherFinal.txt`.

## Deviations from Plan

The existing selection helpers, editor and form refresh already cover stable identity, line start and single-offer reads. The review hint belongs to PluginBrowser. No changes were needed in selection.ts, text-editor.ts or footer-hints.ts. Per executor coordination, each commit groups its tests with the implementation after observing RED. The initial sandboxed Node run could not start a test process. The isolated rerun supplied the actual target failure.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Decisions to revisit

Plan 06-20 owns the shared replay boundaries, the U5-list hint difference and the proof ledger. The orchestrator owns combined checks and shared planning state. Other interaction choices remain open for live review.

## Self-Check: PASSED

The summary exists, all three task commits are ancestors of HEAD and the coverage classifier accepted all three deliverables. The change adds no stub or skipped test.
