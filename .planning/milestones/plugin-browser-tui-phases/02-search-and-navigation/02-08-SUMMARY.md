---
phase: 02-search-and-navigation
plan: "08"
subsystem: ui
tags: [tui, browser, evidence, documentation, tui-compare]
requires:
  - phase: 02-search-and-navigation
    provides: "The finished search, filters, pointer, scrolling and Info of 02-01 to 02-07"
provides:
  - "Scenarios, comparison cases and ledger rows for a small terminal (L6) and for a terminal without inverse styling (L5)"
  - "README in two languages, one CHANGELOG entry, and the harness guide for search, scope, filters, the mouse and the page keys"
  - "One full comparison, four Cucumber streams and a complete ledger from one revision"
  - "02-CASES.md with a proof for all 124 inventory rows, a checked source audit, and the rules that a person must judge"
affects: [02-search-and-navigation, plugin-browser, tui-compare]
actuals:
  tokens: 15308
  tasks: 3
  commits: 3
plan_head_before: cf559f9740b99e0ac1906c34df79a2d9d0f5e900
plan_head_after: 3954e5ce34b099c6d5c85b194580ad42ed0098ef
tech-stack:
  added: []
  patterns:
    - "A route that brings its own small terminal resizes itself, and the runner adds no other shrink"
key-files:
  created:
    - .planning/phases/02-search-and-navigation/deferred-items.md
    - .planning/phases/02-search-and-navigation/02-08-SUMMARY.md
  modified:
    - features/plugin/tui/terminal.feature
    - test/edge/browser/plugin-browser.test.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-verify.mjs
    - docs/interactive-tui-harness.md
    - README.md
    - README.es.md
    - CHANGELOG.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "A terminal without inverse styling gets no visible caret, as on the prototype."
  - "The line for dependencies in Info stays a reviewed difference without an end date."
patterns-established:
  - "The full comparison and the four Cucumber streams come from one written revision"
requirements-completed: [PBN-03, PBN-04, PBN-05, PBN-06, PBN-07, PBN-08, PBC-02, PBC-03, PBC-04, PBC-07]
coverage:
  - id: D1
    description: "A terminal below 60 by 20 acts on no input, and the search, its caret and the marked row come back when it grows."
    requirement: PBN-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/terminal.feature (L6)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (TUI-S81, ignores the pointer in a terminal that is too small)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the two prohibitions of PBN-08."
  - id: D2
    description: "Without inverse styling, a marker shows the active field, row or choice."
    requirement: PBN-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/terminal.feature (L5)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the two prohibitions of PBN-08."
  - id: D3
    description: "Pi matches the prototype in every cell of the full comparison, after the reviewed differences."
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all (2,618 cells, 27,769 steps)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every example of the browser scenarios has a failing and a passing run in the ledger."
    verification:
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --audit-cases /var/tmp/pbt/browser-cases.gLBDXM"
        status: pass
    human_judgment: false
  - id: D5
    description: "The documentation tells users how to search, filter and use the mouse and the page keys."
    verification: []
    human_judgment: true
    rationale: "No tool judges whether the text is clear in both languages."
duration: 185min
completed: 2026-12-24
status: complete
---

# Phase 02 Plan 08: Acceptance of search and navigation Summary

**One revision passes the full comparison with the prototype (2,618 cells) and all 180 browser examples with and without faults, and the README explains search, scope, filters and the mouse in two languages. The first clean Cucumber run failed in one scenario because of the test harness.**

No production file changed. The two new scenarios passed in Pi at once, so their fault runs and two changes made by hand are their red proof.

## Frozen revision

`b37949377c83b33334a832ff78e0b65beac77a05`, Node v26.15.1, from 2026-12-23 22:39 to 2026-12-24 01:16 (EST).

## Commands and results

| Command | Exit | Result |
| --- | --- | --- |
| `node scripts/tui-reference.mjs --probe` | 0 | 3 of 3 |
| `node scripts/tui-scenarios.mjs` | 0 | 140 of 140 |
| `node scripts/tui-compare.mjs --self-test` | 0 | 31 of 31 |
| `npm run test:tui` | 0 | 2 of 2 |
| `node scripts/tui-compare.mjs --all` | 0 | 2,618 cells planned and matched, 0 missing, 0 failed. 27,769 of 27,769 steps in 164 cases. 5,948 s |
| Cucumber, faults, adapter | 1, as wanted | 177 of 177 fail, each with an assertion at its named step |
| Cucumber, clean, adapter, first run | **1** | **176 of 177. See below** |
| Cucumber, faults and clean, second set | 1, 0, 1, 0, as wanted | adapter 177 of 177 fail and pass, builtin 3 of 3 fail and pass |
| `--record-cases` | 0 | 180 rows, 115 changed, each only in the line number |
| `--audit-cases` with the four streams | 0 | adapter 177 and builtin 3 |
| `--test-audit` | 0 | 6 of 6 |
| `--audit-cases` | 0 | adapter 177 and builtin 3 |
| `npm run test:modules` before each commit | 0 | |
| `pre-commit` on the documentation | 0 | mdformat and markdownlint ran and passed |

Reports in `/var/tmp/pbt`: comparison `pi-tui-compare-OwtjrE`, Cucumber `browser-cases.gLBDXM`, the failed first set `browser-cases.3Hvwnv`, the check of its cause `cold`.

I did not run `npm run check`. The orchestrator runs it on the finished tree.

## The failed Cucumber run

"Noninteractive browse rejects arguments before opening the browser" failed because Pi in print mode did not end within 25 seconds. The harness gives such a Pi a compile cache that is empty at the start of each run. When this command is the first in its worker, Pi compiles the whole extension in the step. I ran the scenario alone, and all eight first commands took 21.8 to 22.7 seconds, against about 2 seconds later.

The code is on `main` since #332. A change would have ended the freeze, and the file is outside this plan, so I recorded it in [deferred-items.md](deferred-items.md) and ran all four streams again. The failure can come back in any run, also in `npm run check` and in CI.

## Deviations from Plan

**1. [Rule 1 - Plan] Two wrong expectations in the new scenarios**

- **Found during:** Task 1
- **Issue:** at 60 columns Scope and Filters share one row, and Home in the install form marks Configuration, because Scope is fixed there. The prototype showed both.
- **Fix:** the scenario text. Commit `1b86405a`.

**2. The plan's numbers were estimates**

- The comparison has 164 cases and 2,618 cells, not 163 and about 2,600. It took 99 minutes, not two hours.

**3. The Cucumber streams ran twice**

- See the section above. Both results are in 02-CASES.md.

**4. Rows of the source audit that were not true**

- TUI-S87 is not covered. Phase 4 must write it.
- TUI-S46, S79, S105 and S118 are covered only for what exists now.
- One part of TUI-S100 has no committed test: when a resize makes the source of a marketplace fit, `Info` goes and `Browse plugins` gets the marker. I saw it work in a run by hand. I found this after the freeze, so I added no test.
- T-02-10 has two tests in place of the one that the plan names.

**5. The CHANGELOG entry has no pull request number**

- No pull request exists yet. Add the number when it does.

## Decisions to revisit

These are the open choices of the whole phase.

| From | Choice | Alternative | Later cost |
| --- | --- | --- | --- |
| 02-08 | No caret is drawn without inverse styling, as on the prototype | A visible caret character | One branch and one reviewed difference |
| 02-08 | Without inverse styling, the full tab strip does not show the open tab, as on the prototype | A marker on the open tab | One branch and one reviewed difference |
| 02-08 | The harness limit for a first print-mode command stays | Warm the compile cache of each run | A small change in `features/support/world.ts` |
| 02-07 | The install form shows a missing companion. `Requires` and dependencies stay in Info | Show all of them in both | A few lines, and the short form scrolls more often |
| 02-07 | The comparison of unset options stops before Info | A rule that rewrites the prototype's sentence | One rule and one self-test |
| 02-07 | Info shows reasons for every status | Only for an unavailable plugin | One condition |
| 02-07 | A hook that nobody checked gets no line | A line that says its support is unknown | One line and a new sentence |
| 02-07 | The state of a server and the names of its variables stay out of Info | Show them as the typed command does | New lines and a decision |
| 02-07 | `Install` on a remote plugin is hidden until Phase 4 | Offer it now | The form must say that an install fetches the plugin |
| 02-06 | A pointer event of the comparison names a target, and each side finds it | One coordinate for both sides | Cells for all six sizes in each route |
| 02-06 | A page key or a wheel step before the first frame of a page does nothing | Use it after the frame | A small queue |
| 02-06 | The search of the Filters checklist stays when the last marketplace goes | Clear it | One line. No path reaches it today |
| 02-06 | P9 and P15 are compared in a catalog | Compare Browse too | Possible when Bootstrap ships |
| 02-05 | After a scope change the marker goes to the row in its place. After a filter that hid everything it returns to its plugin | The first row, as on the prototype | A few lines and two scenarios |
| 02-05 | Filters lists marketplaces by name | The order of their records, as on the prototype | One sort |
| 02-05 | Escape that clears a search of Filters keeps the marker on its row | Move it to the first status, as on the prototype | One condition |
| 02-05 | Up from the first status goes to the field, also on a scrolled page | Show the heading first, as on the prototype | One condition |
| 02-05 | One plugin entry for each marketplace record on the prototype, for F12 only | Do it for every scenario | New checks on the prototype |
| 02-05 | P8 offers 8 plugins and 32 unavailable ones, and no case compares a long Browse list | Offer all 40 | Possible when Bootstrap ships |
| 02-04 | Shift is removed from every key name, so Ctrl+Shift+W cuts | Only from arrows, Home, End and the delete keys | One condition and a few rows of the key table |
| 02-04 | Ctrl+A, Ctrl+B and Ctrl+F are compared in a catalog only | The root tabs, with an explained mismatch | A case for each control that takes a key |
| 02-04 | A refused paste ends a chain of cuts, as on the prototype | Let it change nothing | One condition |
| 02-02 | The marketplace search takes quotes as the search command does | Quotes are text, as on the prototype | A case with quotes will differ. No frame shows it now |
| 02-02 | The rule of TUI-S87 waits for a hint that is too wide | Write it without a state that reaches it | Phase 4 must write the rule and its test |
| 02-02 | Each list keeps the result of its last search only | One result for each search | An earlier word filters the list again |
| 02-02 | The search of a tab is cleared when the tab loses its last record | Keep it hidden | None known |
| 02-01 | The titles that only Pi can run are a named list | A title expression and a count | An edit for each renamed scenario |
| 02-01 | A new case takes the ID of the first inventory row that it proves | More letters | 02-CASES.md maps the rest |
| 02-04 | Ctrl+W counts whole characters, so a space with a combining mark is part of the path | The prototype's pattern, which can split that pair | None known |
| 02-03 | Fixture names fit the checkbox rule of the comparator | A rule for any plugin name | A case with another name needs a wider rule first |
| 02-03 | No comparison case types a quote on Marketplaces | A case with an explained mismatch | Nothing fails if Pi changes this |
| 02-02 | The echoed search keeps its outer spaces | Trim it, as catalog text is trimmed | None known |
| 02-01 | Enter right after a tab key acts on the first row of the new tab | Wait for a frame first | None known |
| 02-01 | `pickerKeys` and `isControlRow` are exported with fallow markers | A separate module for the shared keys | A marker must go when a module under `features/` imports the name |

Two older points are closed. The new ledger has the current line numbers, and the comparison rules for scope, filters and search are gone.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-15 is covered by one written revision, a new reports folder without a name filter, and the audit against the four streams. T-02-16 is covered by L6, which sends text, Enter and a click on a hidden option and compares the files of both scopes, and by the unit tests titled `TUI-S81`. No package was installed.

## Self-Check: PASSED

The commits `1b86405a`, `b3794937` and `3954e5ce` are ancestors of HEAD, and every file listed above exists.
