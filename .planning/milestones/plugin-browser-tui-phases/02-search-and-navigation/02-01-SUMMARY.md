---
phase: 02-search-and-navigation
plan: "01"
subsystem: ui
tags: [tui, browser, navigation, performance, replay]
requires:
  - phase: 01-persistent-browser-and-first-install
    provides: "The persistent browser, the pinned replay tools and the evidence ledger"
provides:
  - "A list model with identities, built once per view (browser-list.ts)"
  - "Window, thumb and range arithmetic for lists and pages (viewport.ts)"
  - "Text helpers for the browser (browser-text.ts)"
  - "Comparison tools that pass while the Scope, Filters and search controls stay hidden"
  - "Steps for a list of a chosen length, a key that changes nothing and the marked row"
  - "02-CASES.md, the case list of this phase"
affects: [02-search-and-navigation, plugin-browser, tui-compare, tui-scenarios]
actuals:
  tokens: 21760
  tasks: 3
  commits: 3
plan_head_before: 90878459a8084ed319eff750ad8277d442179170
plan_head_after: f984d016cff2a0a3488b4015b7234638bb400dad
tech-stack:
  added: []
  patterns:
    - "Focus is the identity of a record; the index is only its last known place"
    - "Only the visible rows are formatted"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
    - extensions/pi-claude-marketplace/edge/browser/viewport.ts
    - test/edge/browser/browser-list.test.ts
    - test/edge/browser/browser-text.test.ts
    - test/edge/browser/viewport.test.ts
    - features/plugin/tui/view-state.feature
    - features/step_definitions/plugin/picker-input.steps.ts
    - .planning/phases/02-search-and-navigation/02-CASES.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/lib/path-marketplace.ts
    - features/step_definitions/marketplace/publishing.steps.ts
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
key-decisions:
  - "The titles that only Pi can run are a named list, and each name must exist."
  - "Allowances for hidden controls end at Phase 3, and the plan that ships a control deletes its allowance."
  - "A new case takes the ID of the first inventory row that it proves."
patterns-established:
  - "List entries carry an ID made of scope, marketplace and name"
  - "A numbered marketplace gives a scenario a list of a chosen length"
requirements-completed: [PBN-04, PBN-06, PBC-07]
coverage:
  - id: D1
    description: "The comparison and the shared scenarios pass while search, Scope and Filters stay hidden."
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case K2,C1,C3,E1,E3,I1,... (14 folders)"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-scenarios.mjs"
        status: pass
      - kind: unit
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
    human_judgment: false
  - id: D2
    description: "Focus follows scope, marketplace and name, and an install moves it to the plugin that took the place."
    requirement: PBN-04
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBN-04 titles)"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/view-state.feature#An install keeps the list on the plugin that took its place"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case N13 (four cells)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Down on the last plugin changes nothing."
    requirement: PBN-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/view-state.feature#Moving down stops at the last plugin"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case N19 (five cells)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Down, PgDn and End read as much text at 2,000 plugins as at 100."
    requirement: PBC-07
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBC-07 titles)"
        status: pass
    human_judgment: false
duration: 35min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 01: Focus by identity and visible-row formatting Summary

**The browser keeps focus on a plugin by scope, marketplace and name, and formats only the rows on the screen. One Down and its frame in a list of 10,000 plugins went from 53.83 ms to 0.40 ms.**

## Scope of the three requirements

This plan delivers the parts of the requirements that need no new control. PBN-04 is proved for focus after an install, Back and refresh. PBN-06 is proved for the bottom end of a list. PBC-07 is proved for keys. Search, filters, the pointer and the top edge of a list belong to the later plans of this phase.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 | `ed1f30b2` | test(browser): match the prototype again with search still hidden |
| 2 | `8ec036ea` | feat(browser): keep focus on the item and format only visible rows |
| 3 | `f984d016` | test(browser): prove focus after an install and at the last plugin |

## Red results

Folders and logs are in `/var/tmp/pbt`.

| Check | Result before the change |
| --- | --- |
| `tui-compare.mjs --case K2-80x24-dark-color` | Exit 1, no step matched. Row 2, column 45 expected `P` and had a space. Folder `pi-tui-compare-kKLDzy`. |
| `tui-scenarios.mjs` | Exit 1 at the guard that expected Phase 1. Log `0201-red-scen.log`. |
| New unit tests on the old browser code | 5 failures: PBC-07 for Down, PgDn and End, a taller terminal, and Enter right after the tab key. At 2,000 plugins the old code read 2,000 descriptions and 8,010 names for one key. At 100 it read 100 and 410. Log `0201-red-unit.log`. |
| N13 with fault `wrong neighbor` | Fails at step 9: `lib-05` has the marker in place of `lib-04`. |
| N19 with fault `lost focus` | Fails at step 8: no row has the marker. |

The PBN-04 tests with equal plugin names passed on the old code too. A changed list model whose ID was the name alone made all four fail, and the change was then undone. N13 and N19 were not run on the old browser code. Their red result is the fault run, whose reports are in `browser-selected.ESFsBp`.

## Green results

Every command ran on the final code.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | Exit 0, 90 of 90 |
| `tui-scenarios.mjs` with the two new titles | Exit 0, 2 of 2 |
| Cucumber `^Returning from Info` | Exit 0, 1 scenario, 23 steps |
| Cucumber `view-state.feature` | Exit 0, 2 scenarios, 32 steps |
| Comparison of 14 cases | Exit 0, 14 folders matched, `pi-tui-compare-FwcuEr` |
| Comparison of N13 and N19 | Exit 0, 9 folders matched, `pi-tui-compare-zLRY5W` |
| `tui-compare.mjs --self-test` | Exit 0, 15 of 15 |
| `plugin-picker.test.ts` | Exit 0, 64 of 64 |
| Direct coverage of the four browser pairs | Exit 0 for each |
| `npm run check:static` | Exit 0, all seven checks |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 127 adapter and 2 builtin rows |

The full comparison (`--all`), the full Cucumber suite and `npm run check` were not run here. The orchestrator runs `npm run check`.

## Cost of one Down and its frame

Median at 100 by 32, from `0201-scale-before.txt` and `0201-scale-after.txt`.

| Plugins | Before | After | Descriptions read, before | After |
| --- | --- | --- | --- | --- |
| 100 | 0.87 ms | 0.67 ms | 100 | 12 |
| 1,000 | 3.32 ms | 0.37 ms | 1,000 | 12 |
| 10,000 | 53.83 ms | 0.40 ms | 10,000 | 12 |

## Deviations from Plan

**1. [Rule 2 - Missing] The comparison cases take their key bytes from `pickerKeys`**

- **Found during:** Task 1
- **Issue:** the plan asks for one definition of each key name, and `scripts/tui-browser-cases.mjs` held another. The task did not list that file.
- **Fix:** the named keys come from `pickerKeys`. The generated cases were byte-identical before and after.
- **Commit:** `ed1f30b2`

**2. [Rule 3 - Blocking] Two fallow markers in `features/lib/plugin-picker.ts`**

- **Found during:** Task 1
- **Issue:** `pickerKeys` and `isControlRow` are used outside their module only by tests and scripts, so fallow reported unused exports.
- **Fix:** one reasoned `unused-export` marker on each, a kind that CONVENTIONS.md accepts.
- **Commit:** `ed1f30b2`

**3. [Rule 1 - Bug] Enter right after a tab key opens the first row of the new tab**

- **Found during:** Task 2
- **Issue:** the old browser needed a frame between the two keys.
- **Fix:** the list no longer depends on the last frame, and a unit test covers it.
- **Commit:** `8ec036ea`

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| The 26 titles that only Pi can run are a named list, and each name must exist | A title expression and a count | A renamed or new Pi-only scenario needs an edit to the list |
| Allowances for hidden controls end at Phase 3 and are deleted when the control ships | A switch for each control | Each plan that ships a control must delete its allowance, or the comparison hides a real difference until Phase 3 |
| A new case takes the ID of the first inventory row that it proves | Continue the letters of the first phase | A case that proves several rows shows only one of them in its ID, so 02-CASES.md must map the rest |
| `pickerKeys` and `isControlRow` are exported with fallow markers | A separate module for the shared keys | When a module under `features/` imports either one, fallow reports its marker as stale and it must go |
| Enter right after a tab key acts on the first row of the new tab | Wait for a frame first | None known |

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every listed file, commit and report folder exists.
