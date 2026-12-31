---
phase: 02-search-and-navigation
plan: "02"
subsystem: ui
tags: [tui, browser, search, keyboard, replay]
requires:
  - phase: 02-search-and-navigation
    provides: "The list model with identities, the window arithmetic and the comparison tools of 02-01"
provides:
  - "One search editor with a caret (text-editor.ts)"
  - "Matching, order and empty sentences for every list (browser-list.ts)"
  - "A search field, hints and a scrollbar on Browse, Installed, Marketplaces and a catalog"
  - "Tab and Shift+Tab between the root tabs"
  - "Steps that type text and read the field, the hints and the scrollbar"
  - "A comparison that includes the search field and the list scrollbar"
affects: [02-search-and-navigation, plugin-browser, tui-compare, tui-scenarios]
actuals:
  tokens: 32990
  tasks: 3
  commits: 4
plan_head_before: 451ad966fd62f0e16eff3b5443f7ef4e9db1f65e
plan_head_after: 31a8a20e278d3a8837882c897bf8c7cd54083dc5
tech-stack:
  added: []
  patterns:
    - "handleInput runs in stages: guards, Escape, field, list"
    - "Each list keeps the result of its last query only"
    - "The browser asks browser-list.ts for matches and never matches text itself"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
    - test/edge/browser/text-editor.test.ts
    - features/plugin/tui/search.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
    - extensions/pi-claude-marketplace/edge/browser/viewport.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/browser-list.test.ts
    - test/edge/browser/browser-text.test.ts
    - test/edge/browser/viewport.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker-input.steps.ts
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-compare.mjs
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
key-decisions:
  - "The marketplace search takes quotes as the search command does, and matches the source that the row shows, never the stored one."
  - "The search of a tab goes when its last record goes. A catalog starts each visit without a search."
  - "The rule that drops hints on a narrow row waits until a hint can be too wide."
patterns-established:
  - "A scenario that only Pi can finish names its first Pi-only step in tui-scenarios.mjs"
  - "Scenario text writes curly quotes and dashes as escapes, and pickerText decodes them"
requirements-completed: [PBN-03, PBN-04, PBN-06, PBN-07, PBN-08, PBC-02, PBC-03]
coverage:
  - id: D1
    description: "A search in Browse lists the same plugins in the same order as the search command."
    requirement: PBC-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/search.feature#A quoted search lists the same plugins in the same order as the search command"
        status: pass
      - kind: unit
        ref: "test/edge/browser/browser-list.test.ts (search titles)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every list can be searched, left, cleared and paged to its last row from the keyboard."
    requirement: PBC-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/search.feature (14 scenarios)"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-scenarios.mjs (104 titles)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Pi and the prototype draw the field, the hints and the scrollbar at the same cells."
    requirement: PBN-08
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C1,C3,... (21 folders)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A marketplace search cannot confirm a hidden part of a source."
    requirement: PBC-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/search.feature#A marketplace search matches the name and the source it shows"
        status: pass
    human_judgment: false
duration: 55min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 02: Search in every list Summary

**Typing on Browse, Installed, Marketplaces or a marketplace catalog narrows the list with the matches and the order of `/claude:plugin search`. The field, the hints and the scrollbar stand at the same cells as in the prototype.**

## Scope of the requirements

This plan delivers the search part of the seven requirements. Scope, Filters, the editing keys beyond Backspace and the arrows, and the pointer belong to later plans of this phase.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 and 2, scenarios | `0d12d21d` | test(browser): describe searching every list of the plugin browser |
| 1 and 2, code | `d1205288` | feat(browser): search every list from the keyboard |
| 3 | `0752bb1c` | test(browser): compare the search field and the list scrollbar |
| 2, more unit tests | `31a8a20e` | test(browser): prove the ends of a search at each page size |

## Red results

Folders and logs are in `/var/tmp/pbt`.

| Check | Result before the change |
| --- | --- |
| The 14 scenarios on the prototype | Exit 0, 14 of 14. Log `0202-pin.log`. |
| The 14 scenarios in Pi | Exit 1, 13 failed and 1 passed. Log `0202-red-pi.log`. |
| `tui-compare.mjs --case C1` with the old allowances and the new browser | Exit 1, no step matched. Row 4, column 5 expected a space and had `⌕`. Folder `pi-tui-compare-D7jBiw`. |
| Self-test without the scrollbar repair | 2 failures: a row without its checkbox, a row without its gutter |
| Self-test with the sentence moved to the first content row | 1 failure: the sentence below the search row |

The failing step of each scenario in Pi:

| Scenario | Failing step |
| --- | --- |
| A quoted search, Each tab, A marketplace catalog, A slash, A search without a match, Uninstalling the last plugin, An empty search field, Escape clears, A resize, A question mark | The first typing step, because the screen did not change in 20 seconds |
| A marketplace search | `the search field keeps "Search marketplaces…"` |
| Typing and Enter | The rows after `lint` and two Enters. Pi had opened `app`. |
| A long catalog | `the scrollbar shows …` |
| An empty tab | Passed, as the plan expected. Its red proof is the fault run of the next plan. |

## Green results

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` with the 14 titles | Exit 0, 14 of 14 |
| `tui-scenarios.mjs` | Exit 0, 104 of 104 |
| Cucumber `^(A quoted search\|Typing and Enter)` | Exit 0, 2 scenarios, 37 steps |
| Cucumber `features/plugin/tui`, adapter profile | Exit 0, 141 scenarios, 3,449 steps. Log `0202-v2.log`. |
| Comparison of the 21 cells of Task 3 | Exit 0, 21 folders, every planned step matched, `pi-tui-compare-yICojM` |
| `tui-compare.mjs --self-test` | Exit 0, 18 of 18 |
| `plugin-picker.test.ts` | Exit 0, 77 of 77 |
| Direct coverage of text-editor, browser-list, plugin-browser, viewport, browser-text and browse | Exit 0 for each, 100% |
| `npm run check:static` | Exit 0, all seven checks |

The full comparison (`--all`), the builtin profile and `npm run check` were not run here. The two ledger audits were not run either. They stop with `unmapped` until the next plan maps the 14 titles.

## Deviations from Plan

**1. [Process] The production code was drafted before the red run in Pi**

- **Found during:** Task 1
- **Issue:** the plan asks for the red run first. I wrote the browser code before it.
- **Fix:** I put the production files of the last commit back, ran the 14 scenarios against them, saved the failing steps, and then restored the new code. The red results above are from that run.

**2. [Process] Tasks 1 and 2 share their commits**

- **Issue:** the same functions of `plugin-browser.ts` and `browser-list.ts` serve both tasks, so the code of Task 1 alone never existed as a tested state. The tracer gate therefore ran on the code of both tasks. It passed.
- **Fix:** the split is by kind: the scenarios and their drivers first, then the code with its unit tests.
- **Commits:** `0d12d21d`, `d1205288`

**3. [Rule 1 - Plan] "Typing and Enter" types `lint`, not `app`**

- **Issue:** `app` is the first plugin of the list without any search, so the scenario would pass in a browser that ignores the typed letters.
- **Fix:** it types `lint` and two Enters. The unit test keeps `app` and puts another plugin before it.
- **Commit:** `0d12d21d`

**4. [Rule 1 - Plan] The rule that drops hints on a narrow row (TUI-S87) is not written**

- **Issue:** the widest first row takes 61 cells of the 67 that the rule allows at 70 columns, and 53 of 57 at 60. No state of today can reach the rule, so its code could not be tested.
- **Fix:** none. A unit test pins the hints at 100 and at 60 columns.

**5. [Rule 2 - Missing] Two files outside the task lists**

- **Issue:** the empty sentence and the field must keep the spaces of the typed text, and `clean` removes them at both ends.
- **Fix:** `browser-text.ts` has `plain`, the part of `clean` without the trim, with a test.
- **Commit:** `d1205288`

**6. [Rule 2 - Missing] One more step text**

- **Issue:** two scenarios type text that must change nothing.
- **Fix:** `the user types … in the plugin browser, which changes nothing`, beside the key step of 02-01.
- **Commit:** `0d12d21d`

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| The marketplace search takes quotes as the search command does, and a phrase must lie inside the name or inside the source, not across both | Take quotes for text, as the prototype does | A comparison case that types quotes on Marketplaces will differ from the prototype and needs a recorded decision |
| The hint-dropping rule TUI-S87 waits | Write it now without a reachable state | The plan that adds a wider hint, such as `i install N`, must write the rule and its test |
| The echoed search keeps its outer spaces | Trim it, as catalog text is trimmed | None known |
| Each list keeps the result of its last query only | Keep one result per query | Going back to an earlier word filters the list again |
| The search of a tab is cleared when a refresh leaves the tab without a record | Keep it hidden and show it again | A user who removes and adds the only record types the word again |

## Notes for the next plan

- The marketplace match is the private `isMarketMatch` in `browser-list.ts`. The Filters checklist needs the same question, so export it from there.
- `SearchEditor.handle` answers false for a key that no text field owns. New editing keys go there.
- `fieldHint` and `escapeHint` in `plugin-browser.ts` hold the hint rows of a field.
- An empty Browse without a search keeps an empty first hint row until Filters exists.
- Scope and Filters keep their allowances in `scripts/tui-compare.mjs`. The filtered branch of `stageNoOffers` now needs the search row above the sentence.
- `firstOnlyInPi` in `scripts/tui-scenarios.mjs` maps a title to its first Pi-only step.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every listed file, commit and report folder exists.
