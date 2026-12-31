---
phase: 02-search-and-navigation
plan: "03"
subsystem: testing
tags: [tui, browser, search, comparison, evidence]
requires:
  - phase: 02-search-and-navigation
    provides: "Search in every list and a comparator that knows the field, from 02-02"
provides:
  - "14 comparison cases for search, each at four sizes and in three appearances"
  - "14 ledger rows, each with a failing and a passing run"
  - "Faults that bring back a hidden row, move the caret and draw a field on an empty tab"
  - "One description rule for every comparison case, fed by the fixture"
  - "The search tables of 02-CASES.md"
affects: [02-search-and-navigation, tui-compare, tui-case-proof]
actuals:
  tokens: 9154
  tasks: 2
  commits: 2
plan_head_before: 0a2cb73fed1361ce70309831e2b9ee8e82f90489
plan_head_after: 3b18a2d051a5807d6f93abbbaa7f20a707f40eed
tech-stack:
  added: []
  patterns:
    - "A comparison route is a list of key sequences and typed texts"
    - "A fault skips the control rows, because the row step does not read them"
key-files:
  created:
    - .planning/phases/02-search-and-navigation/02-03-SUMMARY.md
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - test/edge/browser/plugin-browser.test.ts
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "The comparison case of the long catalog has eight installable and 32 unavailable plugins, so that Browse fits on both sides."
  - "The empty tab is proved by a fault that draws a search field on it."
patterns-established:
  - "An unavailable plugin in a comparison fixture has the reason source missing, and Pi gets no files for it"
requirements-completed: [PBN-03, PBN-04, PBN-08, PBC-02, PBC-03]
coverage:
  - id: D1
    description: "Pi and the prototype draw every compared search frame alike, cell by cell."
    requirement: PBN-08
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C1,C3,... (78 folders, 980 steps)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each search scenario fails at its result when that result is altered, and passes otherwise."
    requirement: PBC-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/search.feature with TUI_CASE_FAULTS=1 and 0"
        status: pass
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
    human_judgment: false
  - id: D3
    description: "One wrong description or caret cell fails the comparison."
    requirement: PBN-08
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --self-test (21 tests)"
        status: pass
    human_judgment: false
duration: 40min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 03: Proof of search against the prototype Summary

**All 14 search routes match the pinned prototype cell by cell at four sizes, in dark, light and without color, and each search scenario now has a recorded failing and passing run.**

## Scope of the requirements

This plan adds evidence only. No production file changed. Scope, Filters, the other editing keys and the pointer belong to later plans of this phase.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 | `5add2d2a` | test(browser): compare a ranked search with the prototype |
| 2 | `3b18a2d0` | test(browser): prove every search case against the prototype |

## Red results

Folders and logs are in `/var/tmp/pbt`.

| Check | Result |
| --- | --- |
| The 14 scenarios with their faults | Exit 1, 14 of 14 failed, each with an AssertionError at its result step. Folder `browser-selected.A3bYeE`, `red-adapter.ndjson`. |
| All 141 adapter scenarios of the browser with their faults | Exit 1, 141 of 141 failed at the faulted step. Folder `browser-red-all.5KTEuY`. |
| Comparison of P8 with 40 installable plugins | Exit 1. The first frame differed at row 28, column 117, because Pi has one more plugin row in Browse. Folder `pi-tui-compare-fPZ3bA`. |
| Two older scenarios with the fault `lost row` as it was | Exit 0. They passed, so the fault proved nothing. Log `0203-oldfault.log`. |

The failure of each scenario is in the table "Fault runs" of [02-CASES.md](02-CASES.md). "An empty tab has no search field" had no red proof before. With a field drawn on the tab, its step fails and shows that field.

## Green results

All of these ran on the final tree.

| Check | Result |
| --- | --- |
| Comparison of Task 1 | Exit 0, 14 folders, 136 of 136 steps, `pi-tui-compare-Fd4QnP` |
| Comparison of Task 2 | Exit 0, 78 folders, 980 of 980 steps, `pi-tui-compare-1DzJA3` |
| `tui-compare.mjs --self-test` | Exit 0, 21 of 21 |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 141 adapter and 2 builtin rows |
| `tui-scenarios.mjs` | Exit 0, 104 of 104 |
| The 14 scenarios without faults | Exit 0, 337 steps |
| `npm run test:modules` | Exit 0. The quiet reporter prints no count when all pass. |

The full comparison (`--all`) and `npm run check` were not run here.

## Deviations from Plan

**1. [Rule 1 - Plan] P8 has 32 unavailable plugins in the comparison**

- **Found during:** Task 2
- **Issue:** the plan compares the long list in a catalog, but the route starts on Browse, which lists the same 40 plugins. There Pi has one more row, because the Scope row does not exist yet.
- **Fix:** only `lib-01` to `lib-07` and `lib-40` can be installed. The others have no files, so both programs leave them out of Browse and list them in the catalog. The rule for the empty checkbox columns knows these rows. The Cucumber scenario keeps 40 available plugins.
- **Commit:** `3b18a2d0`

**2. [Rule 1 - Bug] The fault `lost row` emptied the search field**

- **Found during:** Task 2
- **Issue:** since the field shipped, it is the first row of a list. The row step does not read it, so two older scenarios passed with this fault, although the ledger says that they fail.
- **Fix:** the fault skips the control rows. All 141 faults were then run once.
- **Commit:** `3b18a2d0`

**3. [Rule 2 - Missing] A third new fault, `unexpected field`**

- **Issue:** the plan names two new faults. Neither can alter the step that checks that a tab has no field.
- **Fix:** the fault draws a field on the empty tab. S6 and S24 use it.
- **Commit:** `3b18a2d0`

**4. [Rule 2 - Missing] One assertion in `plugin-browser.test.ts`**

- **Issue:** no test proved the second half of row S9, that `/` inside a field is text.
- **Fix:** the test of `TUI-S34` types a second `/`.
- **Commit:** `3b18a2d0`

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| Fixture names fit the checkbox rule of the comparator (`formatter`, `lint`, `app`, `lib`) | A rule for any plugin name | A case with another name needs a wider rule first |
| Long lists are compared in a catalog until the root tabs have their Scope row | Teach the comparator to add the missing row to the frame of the pin | When Scope ships, a long Browse list needs its own case |
| P8 has 32 unavailable plugins in the comparison and none in its scenario | Leave P8 out of the comparison until Scope ships | When Scope ships, the fixture can offer all 40, and its gutter rule can go |
| No comparison case types a quote on Marketplaces, where Pi takes quotes as the search command does and the prototype takes them as text | Add a case with an explained mismatch | The difference is only in 02-CASES.md, so nothing fails if Pi changes this |
| Older ledger rows keep an assertion line that has moved from 352 to 353 | Record all rows again | The full replay before handoff changes these rows |

## Notes for the next plan

- A new route is a list, such as `["X", typed("li"), "Enter", ignored("Tab")]`. A step that changes nothing must be `ignored`, or the comparison reports a stale frame.
- A resize inside a route needs an entry in `droppedResizes` in `scripts/tui-compare.mjs`.
- The fault `wrong caret` expects characters of one column. A case with wide text needs more.
- `ignored query` brings back the last offer of `tools` that is not on the screen.
- A new row above a list can empty a fault again. Run all faults once after such a change.
- TUI-S87, which drops hints on a narrow row, is still not written and not proved.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every listed file, commit and report folder exists.
