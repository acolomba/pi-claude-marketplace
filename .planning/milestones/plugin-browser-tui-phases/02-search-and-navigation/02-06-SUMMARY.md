---
phase: 02-search-and-navigation
plan: "06"
subsystem: ui
tags: [tui, browser, pointer, mouse, scrollbar, paging]
requires:
  - phase: 02-search-and-navigation
    provides: "The viewport of 02-01, the editing keys of 02-04 and the controls and Filters page of 02-05"
provides:
  - "handleMouse in the browser and in the overlay of browse.ts"
  - "PointerTracker: one frame's targets, and a press that only a release on the same target runs"
  - "A scrollbar, a wheel and page keys that move the view without a lost cursor"
  - "Eight shared scenarios, comparison cases and ledger rows, and the fault wrong range"
  - "Comparison events that name a pointer target instead of a coordinate"
affects: [02-search-and-navigation, plugin-browser, viewport, tui-compare]
actuals:
  tokens: 38924
  tasks: 3
  commits: 3
plan_head_before: 5ee6f9c5d4c7996eb4c727fcdf1f9e4857982e4e
plan_head_after: aad3ad1245a1fd221b8104ac69537fe2a5f7bfd5
tech-stack:
  added: []
  patterns:
    - "Each frame registers its targets while it draws, and every state change drops them, as it drops the items"
    - "The offset and the cursor are separate. A wheel step moves the offset, and the cursor follows only to stay in view"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/pointer.ts
    - test/edge/browser/pointer.test.ts
    - features/plugin/tui/pointer.feature
    - .planning/phases/02-search-and-navigation/02-06-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/viewport.ts
    - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/viewport.test.ts
    - test/edge/browser/text-editor.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/lib/path-marketplace.ts
    - features/step_definitions/plugin/picker-input.steps.ts
    - features/step_definitions/marketplace/publishing.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "The page keys ship with the pointer, because both move the same offset."
  - "A pointer event of the comparison names its target, and each side finds it in its own last frame."
patterns-established:
  - "A press never acts, except on the scrollbar, which changes the view only"
requirements-completed: [PBN-03, PBN-04, PBN-05, PBN-06, PBN-07, PBC-07]
coverage:
  - id: D1
    description: "A click marks a plugin and a second click opens it. Tabs, titles, menus, choices, boxes, the field and the buttons take clicks."
    requirement: PBN-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/pointer.feature (P1, P5, P6, P7)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (TUI-S83)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A press that is taken back never uninstalls. The files of both scopes keep their bytes, and a plain click then does uninstall."
    requirement: PBN-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/pointer.feature (P2)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/pointer.test.ts, test/edge/browser/plugin-browser.test.ts (TUI-S81)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Long lists and texts move by wheel, scrollbar and page keys, and each end is reached."
    requirement: PBN-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/pointer.feature (P9, P15, P18)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/viewport.test.ts (offsetAt, pageMove)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A click on the field that moves no caret keeps the chain of cuts."
    requirement: PBN-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/pointer.feature (P6)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/text-editor.test.ts (TUI-S96)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A wheel step, an arrow cell and a thumb drag read as many plugins in a long list as in a short one."
    requirement: PBC-07
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBC-07)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Pointer and paging frames match the prototype cell by cell."
    requirement: PBN-06
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C10,F9,... (45 folders, 812 steps)"
        status: pass
    human_judgment: false
duration: 84min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 06: Pointer, scrollbar and page keys Summary

**A user can click everything that a key can reach, take a press back by moving away, and move through a long list or text by wheel, scrollbar and page keys.**

Pi sends mouse events only in its fullscreen mode. In the other mode the terminal keeps the mouse, so every target also has a key. A unit test lists each target with its keys.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 and 2, scenarios | `96d817a4` | test(browser): describe the pointer, the wheel and the page keys |
| 1 and 2, code | `e981100e` | feat(browser): take clicks, the wheel, the scrollbar and page keys |
| 3 | `aad3ad12` | test(browser): prove the pointer and paging against the prototype |

## Red results

Folders and logs are in `/var/tmp/pbt`. The run in Pi came before any production code.

| Check | Result |
| --- | --- |
| The eight scenarios on the prototype | Exit 0, 8 of 8. Log `0206-pin.log`. |
| The eight scenarios in Pi before any change | Exit 1, 8 of 8 failed. Log `0206-red-pi.log`. |
| `pointer.test.ts` and `viewport.test.ts` before their code | Failed: no module `pointer.ts`, and no export `offsetAt`. Log `0206-red-unit1.log`. |
| The eight scenarios with their faults | Exit 1, 8 of 8 failed with an AssertionError. Folder `browser-selected.55Ci7j`. |
| All 169 adapter scenarios of the browser with their faults | Exit 1, 169 of 169 failed. Each one fails at the step that its case names. Folder `browser-cases.mJhHnm`. The 2 builtin scenarios failed too. |

What Pi showed before the change:

| ID | What Pi showed |
| --- | --- |
| P1, P5, P6, P7 | The first click changed nothing in 20 seconds |
| P2 | More cells than the button Uninstall were highlighted after a press and Right |
| P9 | The scrollbar changed nothing |
| P15 | PgDn gave 2–15 of 40 and not 15–28 of 40 |
| P18 | The wheel changed nothing |

P2 failed on the look of the buttons and not on a click, so I checked it again later. With only the `handleMouse` line of `browse.ts` removed, it fails at the same assertion (`0206-red-p2.log`). The likely cause is the text selection of Pi, which takes a drag that no handler takes. I did not trace that in Pi.

With its fault, P2 fails at the first step that compares the files of both scopes.

## Green results

| Check | Result |
| --- | --- |
| Cucumber, `^A click focuses` | Exit 0, 1 scenario, 21 steps |
| Cucumber, `pointer.feature` | Exit 0, 8 scenarios. Log `0206-pi2.log`. |
| Cucumber, all of `features/plugin/tui` | Exit 0, 169 scenarios, 4,177 steps. Log `0206-tui-all.log`. |
| The same with the fault import loaded and the faults off | Exit 0, 169 adapter and 2 builtin scenarios. Folder `browser-cases.mJhHnm`. |
| Comparison of Task 3 | Exit 0, 45 folders, 812 of 812 steps, `pi-tui-compare-QTP9Vf` |
| `tui-compare.mjs --self-test` | Exit 0, 27 of 27 |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 169 adapter rows and 2 builtin rows |
| `tui-scenarios.mjs` | Exit 0, 132 of 132 |
| Direct coverage of pointer, viewport, plugin-browser, text-editor and browse | Exit 0 for each, 100% |
| `npm run check:static` | Exit 0 on the tree of `aad3ad12` |
| `npm run test:modules` | Exit 0 on the tree of `aad3ad12` |

`--all` and `npm run check` were not run here.

## Deviations from Plan

**1. [Process] The code of Tasks 1 and 2 shares one commit**

- **Issue:** I wrote the click and the other targets together, so the tracer gate did not run on the click alone before the rest was written.
- **Effect:** the scenarios have their own commit, and the code has one.

**2. [Process] Most unit tests of the browser came after the code**

- **Issue:** the tests of `pointer.ts` and `viewport.ts` failed first. The new tests of `plugin-browser.ts`, of `moveToEnd` in `text-editor.ts` and of the hook in `browse.ts` were written after their code and were never seen to fail without it.
- **Check:** I broke 20 single rules of the code, one at a time. The tests caught 17. The other three were the wheel in a small terminal, the cursor after a jump upwards, and a tab that keeps the pages above it. Each got a test, and the tests then caught all three.

**3. T-02-10 is tested in two parts**

- **Issue:** the plan asks for a unit test that swaps the plugin under the pointer between press and release. In the browser this cannot happen: only an operation starts a refresh, and the browser ignores a press while an operation runs.
- **Effect:** `pointer.test.ts` tests that a target with another part does not run. `plugin-browser.test.ts` tests that a press during an operation never runs the control that stands there afterwards.

**4. [Rule 3 - Blocking] Two files that the plan does not list**

- **Issue:** the scenario for a long Info needs a description of many numbered words.
- **Fix:** `numberedWords` in `features/lib/path-marketplace.ts`, and one step in `publishing.steps.ts`.
- **Commit:** `96d817a4`

**5. P2 turns the wheel up in the comparison and not down**

- **Issue:** at 60 by 20 the removal question does not fit, so a wheel step down scrolls it.
- **Effect:** a step up changes nothing at any size, and it takes the press back in the same way. The Cucumber scenario is not changed.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| The page keys are delivered here with the pointer | A change of their own | None now. Both use the offset of `viewport.ts` |
| A pointer event of the comparison names a target, and each side finds it in its own last frame | One shared coordinate for both sides | Each route needs its cells for all six sizes. The present form does not show a target that stands in another cell by itself, but the frame comparison before it does |
| A page key or a wheel step before the first frame of a new page does nothing | Keep it and use it after the frame | A small queue in `plugin-browser.ts` |
| The search of the Filters checklist stays when the last marketplace goes | Clear it | One line, but no path reaches it today: no operation can run once no marketplace is left, so no refresh brings one back |
| 116 older ledger rows keep an assertion line that has moved by one or more. Nothing else in them differs from the full run of today | Copy `candidate.json` from `browser-cases.mJhHnm` | None. The full replay before handoff changes these rows |
| P9 and P15 are compared in a marketplace catalog and not in Browse | Compare Browse too | Possible when Bootstrap ships and both sides have the same number of rows at 60 columns |

## Notes for the next plan

- Register a new control in the frame that draws it. A label needs no target. Give the control a key too, and add it to the table of the test titled `TUI-S83`.
- `dropFrame` drops the items and the targets and cancels a press. Call it on every state change that can move a row.
- Call `this.pointer.press(…)`, not a method of a destructured `pointer`. fallow does not see the use of the method otherwise and reports it as unused.
- In a comparison route, `click("text")` is a press and a release. The text must stand once on the screen of each side, also at 60 by 20. `bar("thumb")` names a part of the scrollbar, and `tabTo` a neighbor tab.
- A route must not start with a press, because six resize steps follow the first event at 60 columns.
- Ctrl+S between two cuts does not end the chain of cuts in Pi. This was so before.
- F17 is proved in Pi only. No row of the pointer inventory is open.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-10 is covered by the two parts of deviation 3. T-02-11 is covered by case P2, which compares the files of both scopes after each kind of cancel, and by the tests titled `TUI-S81` and `TUI-S88`. T-02-12 is covered by the older test for a raw report on a narrow page. No package was installed.

## Self-Check: PASSED

The three commits are ancestors of HEAD, and every file listed above exists.
