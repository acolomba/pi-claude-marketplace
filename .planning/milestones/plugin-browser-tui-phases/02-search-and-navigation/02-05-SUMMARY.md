---
phase: 02-search-and-navigation
plan: "05"
subsystem: ui
tags: [tui, browser, scope, filters, empty-states, checklist]
requires:
  - phase: 02-search-and-navigation
    provides: "The list model of 02-01, the marketplace search of 02-02 and the editing keys of 02-04"
provides:
  - "A Scope control on Browse, Installed and Marketplaces, with its own choice for each tab"
  - "A Filters page for statuses and marketplaces, and its count on Browse"
  - "Empty sentences that name the search, the filters or the scope that emptied the list"
  - "controls(): one list that both the drawing and the key handling use"
  - "Eleven shared scenarios, comparison cases and ledger rows, and the faults ignored scope and wrong count"
affects: [02-search-and-navigation, plugin-browser, browser-list, tui-compare]
actuals:
  tokens: 38000
  tasks: 3
  commits: 4
plan_head_before: 57e6eaaa26ba46b76d682ad6a5c463abae087c00
plan_head_after: bf82a2897890f0ffa50c8014023b29bf075a055a
tech-stack:
  added: []
  patterns:
    - "A filter row carries the filters that using it gives. The page only stores that value, so no action reads text from the screen"
    - "keepLast keeps one result and compares every argument, so the filtered offers survive while the user types"
key-files:
  created:
    - features/plugin/tui/filters.feature
    - .planning/phases/02-search-and-navigation/02-05-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/browser-list.test.ts
    - test/edge/browser/browser-text.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/register.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker-input.steps.ts
    - features/plugin/tui/browse.feature
    - features/plugin/tui/install-scope.feature
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "After a scope or filter change the marker stays on its plugin, else it goes to the row in that place. A list that a filter emptied gives the marker back."
  - "The marketplaces of Filters are in the order of their names, as in every other list of Pi."
patterns-established:
  - "A visible control owns its key before the search field gets it"
requirements-completed: [PBN-03, PBN-04, PBN-05, PBN-08, PBC-03]
coverage:
  - id: D1
    description: "Each root tab shows one scope or both, and an installation hides an offer only inside the shown scopes."
    requirement: PBN-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/filters.feature (F1, N12, F21)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/browser-list.test.ts (PBN-05)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Filters chooses the statuses and marketplaces of Browse, and its count shows what differs."
    requirement: PBC-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/filters.feature (F8, F9, F12, F15, F20)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/browser-list.test.ts (PBC-03, TUI-S101)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A filter that hid everything gives back the choices, the search and the marked plugin. A new browser starts fresh."
    requirement: PBN-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/filters.feature (F19, N20)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Controls, field, list and hints fit at 60 by 20, and a control wraps whole."
    requirement: PBN-08
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C1,C3,... (73 folders, 865 steps)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBN-08)"
        status: pass
    human_judgment: false
  - id: D5
    description: "An empty list never hides that a filter, a scope or a search caused it."
    requirement: PBC-03
    verification:
      - kind: unit
        ref: "test/edge/browser/browser-list.test.ts (TUI-S27, 20 cases)"
        status: pass
    human_judgment: true
    rationale: "The plan marks this prohibition for judgment."
  - id: D6
    description: "A scope or a filter never changes a record or runs an action in another scope than the row names."
    requirement: PBN-05
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (keys in one burst with Ctrl+S and Ctrl+F)"
        status: pass
    human_judgment: true
    rationale: "The plan marks this prohibition for judgment."
duration: 70min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 05: Scope, Filters and empty lists Summary

**Every root tab can show one scope or both, Browse can show any mix of statuses and marketplaces, and an empty list names what emptied it and the key that helps.**

## Scope of the requirements

The keyboard part of all five requirements is complete. The clicks of F3, F8 and F11, and the checklist search that a click on a tab keeps (F17), belong to 02-06.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 and 2, scenarios | `c1dd4dd9` | test(browser): describe the Scope and Filters controls |
| 1 and 2, code | `15618f20` | feat(browser): choose scopes, statuses and marketplaces |
| 1, test repair | `8b07a4b3` | test(browser): expect the Scope row in the handler tests |
| 3 | `bf82a289` | test(browser): prove Scope and Filters against the prototype |

## Red results

Folders and logs are in `/var/tmp/pbt`. The run in Pi came before any production code.

| Check | Result |
| --- | --- |
| The eleven scenarios on the prototype | Exit 0, 11 of 11. Log `0205-pin.log`. A first run failed N20, see "Deviations". |
| The eleven scenarios in Pi before any change | Exit 1, 11 of 11 failed. Log `0205-red-pi.log`. |
| The eleven new and the two changed scenarios with their faults | Exit 1, 13 of 13 failed with an AssertionError. Folder `browser-selected.8hwn9u`. |
| All 161 adapter scenarios of the browser with their faults | Exit 1, 161 of 161 failed. Each one fails at the step that its case names, with an AssertionError. Folder `browser-cases.FdfktV`. |

What Pi showed before the change:

| ID | Failing step | What Pi showed |
| --- | --- | --- |
| F1 | The controls of Browse | No row of controls |
| F20 | The sentence of Browse | `No plugins to install. See Installed.` |
| N12, F21, N20 | The first Ctrl+S | No change in 20 seconds |
| F8, F9, F12, F15, F19, N17 | The first Ctrl+F | No change in 20 seconds |

## Green results

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | Exit 0, 124 of 124, and 11 of 11 with the pattern of Task 1 |
| Cucumber, the three scope scenarios of Task 1 | Exit 0, 3 scenarios. Log `0205-t1pi.log`. |
| Cucumber, all of `features/plugin/tui` | Exit 0, 161 scenarios, 3,902 steps. Log `0205-g3.log`. |
| Comparison of Task 3 | Exit 0, 73 folders, 865 of 865 steps, `pi-tui-compare-IIsaiB` |
| Comparison of all 148 cases at 60 by 20 | Exit 0, 148 folders, 2,193 of 2,193 steps, `pi-tui-compare-bKez3c` |
| `tui-compare.mjs --self-test` | Exit 0, 25 of 25 |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 161 adapter rows and 2 builtin rows |
| Direct coverage of browser-list, browser-text and plugin-browser | Exit 0 for each, 100% |
| `npm run check:static` | Exit 0 on `bf82a289`. An earlier run failed once, because fallow found an export that nothing used. |
| `npm run test:tui` | Exit 0, 2 of 2 |
| `npm run test:modules` | Exit 0 on `bf82a289`. The first run failed 13 tests, see deviation 7. |

`--all`, the builtin profile and `npm run check` were not run here.

## Deviations from Plan

**1. [Process] The code of Tasks 1 and 2 shares one commit**

- **Issue:** I wrote Scope and Filters together, so the tracer gate ran on both at once and not on Scope alone. All eleven scenarios passed in Pi before the older ones ran.
- **Effect:** the scenarios have their own commit, and the code has one.

**2. [Process] The unit tests came after the code**

- **Issue:** only the Cucumber scenarios were red before the change. The new unit tests of `browser-list.ts` and `plugin-browser.ts` were never seen to fail without it.
- **Effect:** their red proof is missing. The faults prove the scenarios, not the unit tests.

**3. [Rule 1 - Bug] N20 failed on the prototype at first**

- **Issue:** the scenario unchecked the last marketplace. The prototype lists marketplaces in the order of their records and Pi by name, so the last one differs.
- **Fix:** the scenario uses Clear marketplace selection.
- **Commit:** `c1dd4dd9`

**4. [Rule 3 - Blocking] Two files that the plan does not list**

- **Issue:** `browser-list.ts` needs the capital letter that `plugin-browser.ts` made in a private function.
- **Fix:** `caption` moved to `browser-text.ts`, with a test in its pair.
- **Commit:** `15618f20`

**5. [Rule 1 - Bug] A long Filters page opened below its heading**

- **Issue:** at 60 by 20 with 21 marketplaces, the first frame started at Installed and hid the heading Status. No shared scenario has that many marketplaces. A unit test found it.
- **Fix:** the list starts at its first row while the marker is on the first box.
- **Commit:** `15618f20`

**6. F9 has no resize in the comparison**

- **Issue:** the scenario resizes to 60 by 20 at its end.
- **Effect:** the comparison leaves that key out, because its matrix already has F9 at 60 and 61 columns.

**7. [Rule 3 - Blocking] Thirteen handler tests expected the screen without controls**

- **Found during:** the last `test:modules` run, after the code commit.
- **Issue:** twelve tests of `browse.test.ts` compare the whole list, and one test of `register.test.ts` reads a fixed row. The commit hook runs only the pairs of the staged files, so `15618f20` went in with these tests red.
- **Fix:** the expected lists now contain the row of controls, and the fixed row is one lower. No assertion is weaker.
- **Files modified:** `test/edge/handlers/plugin/browse.test.ts`, `test/edge/register.test.ts`, which the plan does not list.
- **Commit:** `8b07a4b3`

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| After a scope change that hides the marked plugin, the marker goes to the row in its place. After a filter that hid everything, it returns to its plugin. | The prototype marks the first row in both cases | A few lines in `focus` and `chooseScope`, and two scenarios |
| On the prototype, one plugin entry per marketplace record for F12 only | Do it for every scenario | Each older scenario with a marketplace in both scopes needs a new check on the prototype |
| The marketplaces of Filters are in the order of their names | The order of their records, as in the prototype | One sort in `marketRows`. No compared frame shows the difference |
| Escape that clears a search of Filters keeps the marker on its row (TUI-S46) | Move it to the first status unless a marketplace has it, as in the prototype | One condition in `escape` |
| Up from the first status goes to the field, also when the page is scrolled | Show the heading first, as in the prototype | One condition in `isAtTop` |
| P8 keeps 8 offered and 32 unavailable plugins, and no case compares a long Browse list | Offer all 40 | At 60 and 61 columns the prototype gives `Bootstrap ^B` its own row, so Pi shows one more plugin. This can change when Bootstrap ships |
| Older ledger rows keep an assertion line that has moved by one | Record all rows again | The full replay before handoff changes these rows |

## Notes for the next plan

- Run `npm run test:modules` before you commit a change to the rows of a root tab. The handler tests compare whole screens, and the commit hook does not run them.
- `controls()` in `plugin-browser.ts` gives each visible control its label, key and callback, and `controlRows()` places them. The pointer can add its targets there. The label of Scope holds three options, and each needs its own target (F3).
- `checklistQuery` lives as long as the browser. After a click on a tab, Filters opens with that search again (F17). Nothing resets it when the last marketplace goes.
- A filter row has `use`. A row without `use` is a heading, a sentence or a bulk row that changes nothing, and a click on it must do nothing.
- `focus(index, delta)` returns early on an empty list. That keeps the id for the return of the plugin, so do not clear `pos.id` there.
- `heightOf` is the only place that knows the height of a row. Only the sentence of a checklist search can take more than one or two.
- When Bootstrap ships, delete its rule in `stageLocal`, and then give P8 its 40 offers back.
- In a comparison fixture, `partial`, `remote` and `reasons: ["source missing"]` make a plugin of that status on both sides.
- TUI-S87 is still not written. The widest new hint has 57 cells and stands only at 70 columns or more.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-08 is covered by a unit test with names that copy a heading, a box and a bulk row, a control sequence and a name of 80 letters. T-02-09 is covered by the unit tests that send Ctrl+S or Ctrl+F with Enter or Space before a frame. T-02-19 is covered by the checklist searches `HIDDEN` and `srv example`, which find nothing.

## Self-Check: PASSED

The four commits are ancestors of HEAD, and every file listed above exists.
