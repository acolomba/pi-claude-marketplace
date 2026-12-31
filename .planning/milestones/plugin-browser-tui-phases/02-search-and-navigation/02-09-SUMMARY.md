---
phase: 02-search-and-navigation
plan: "09"
subsystem: ui
tags: [tui, browser, info, mcp, search, tui-compare]
requires:
  - phase: 02-search-and-navigation
    provides: "Info of 02-07, the search of 02-02, and the evidence rules of 02-08"
provides:
  - "Runtime lines in Info and in the install form: the state of an MCP server, its unset variables and the credentials that it never gets"
  - "A table that gives every field of the typed info command its place in Info, or a reason"
  - "A list that cuts the sentence of a long search to the free rows, so the hints stay on the screen"
  - "Cases D9-variables, D9-state and S20-long, with four ledger rows"
affects: [02-search-and-navigation, plugin-browser, tui-compare]
actuals:
  tokens: 16414
  tasks: 3
  commits: 3
plan_head_before: 3fdb11094ac536ca5bfe1a2487b294c61e828259
plan_head_after: cc01048b831a0b3a8f1d71b7eded6b819447cf8e
tech-stack:
  added: []
  patterns:
    - "A Record over a closed set of states in a unit test, so a new state does not compile until someone decides what Info says"
key-files:
  created:
    - .planning/phases/02-search-and-navigation/02-09-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/info-rows.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - features/plugin/tui/plugin-info.feature
    - features/plugin/tui/search.feature
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "Info gives each MCP server one Runtime line for each fact: its state, its unset variables, the credentials that it never gets."
  - "A healthy server gets no line. A server that the plugin's row gives no state gets none either."
  - "The sentence of a long search is cut without a mark, as on the prototype."
requirements-completed: [PBC-04, PBN-08]
coverage:
  - id: D1
    description: "Info and the install form name the unset variables of a server and the credentials that it never gets."
    requirement: PBC-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (D9-variables, both profiles)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/info-rows.test.ts (PBC-04, T-02-21)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the two prohibitions of PBC-04."
  - id: D2
    description: "Info of an installed plugin names the state of each server that is not ready."
    requirement: PBC-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (D9-state, builtin profile)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/info-rows.test.ts (one case for each of the twelve states)"
        status: pass
    human_judgment: false
  - id: D3
    description: "02-CASES.md accounts for every field of the typed info command."
    requirement: PBC-04
    verification:
      - kind: other
        ref: "The field check of task 2: 25 of 25 fields have a row"
        status: pass
    human_judgment: true
    rationale: "The check counts the rows. A person must judge the reasons in them."
  - id: D4
    description: "At 60 by 20 a search of any length leaves the field and the hints on the screen."
    requirement: PBN-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/search.feature (S20-long)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBN-08, five lists)"
        status: pass
    human_judgment: false
duration: 55min
completed: 2026-12-24
status: complete
---

# Phase 02 Plan 09: Missing server facts in Info Summary

**Info and the install form now say what an MCP server lacks, in the words of `/claude:plugin info`, and a search of any length leaves the hints on a small screen.**

## What changed

- `info-rows.ts`: `runtimeRows` writes one `Runtime: MCP server: <name> · <fact>` line for each state, list of unset variables and list of withheld credentials. `serverName` is shared with the lines about left-out servers.
- `plugin-browser.ts`: `list` counts its free rows before it handles an empty list, and draws only that many rows of the sentence.
- 02-CASES.md has the table "Facts of the typed command". No printed fact was left without a place or a reason, so the table needed no further line in Info.
- The comparison has one new rule, `nameCompanion`. In Info it replaces the row `MCP implementation: builtin` with `Requires mcp`.

## Commits

- `9ce86c46` feat(browser): show what an MCP server lacks in Info
- `27051767` docs(browser): account for every fact of the info command
- `cc01048b` fix(browser): keep the hints on the screen during a long search

## Red runs before the source change

| Case | Command | Result |
| --- | --- | --- |
| D9-variables | Cucumber, adapter and builtin | Failed at step 8. The rows lack `variables not set: PI_CM_UNSET_TOKEN` and `credentials it never gets: ANTHROPIC_API_KEY`, and match in all else |
| D9-state | Cucumber, builtin | Failed at step 9. The rows lack `not loaded` and `variables not set: PI_CM_UNSET_PORT`, and match in all else |
| `info-rows.test.ts` | `node --test` | 18 of 49 failed: ten states, the facts, the places and the hostile names |
| S20-long | Cucumber, adapter | Failed at step 7, the paste, after the time limit. The sentence filled the screen to its last row |
| `plugin-browser.test.ts` | `node --test` | Browse, Installed, Marketplaces and a catalog failed with `26 !== 20`. Filters passed, as the plan says |

The three scenarios passed on the pin before they ran in Pi.

Fault runs for the ledger, all red with the fault and green without: `/var/tmp/pbt/browser-selected.cJd7OU` (D9-variables in both profiles, D9-state) and `/var/tmp/pbt/browser-selected.nEnfZn` (S20-long). The candidate added four rows and changed no older row.

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| `tui-scenarios.mjs '^Info (names the\|shows which\|marks a)'` | 0 | 6 of 6 |
| `tui-scenarios.mjs` | 0 | 145 of 145 |
| Cucumber, `plugin-info.feature` | 0, 0 | adapter 7 of 7, builtin 3 of 3 |
| Cucumber, `search.feature` | 0 | adapter 15 of 15 |
| `test:coverage:direct`, `info-rows.test.ts` and `plugin-browser.test.ts` | 0, 0 | Complete |
| `tui-compare.mjs --case`, 9 cells | 0 | 9 matched. `/var/tmp/pbt/pi-tui-compare-35bYq5` |
| `tui-compare.mjs --case`, 53 cases | 0 | 848 of 848 cells, 10,219 steps, none unmatched. 27 minutes. `/var/tmp/pbt/pi-tui-compare-1Bdkh2` |
| `tui-compare.mjs --self-test` | 0 | 34 of 34 |
| `--audit-cases` | 0 | adapter 181, builtin 5 |
| Field check of task 2 | 0 | 25 fields, none missing |
| `npm run test:modules` | 0 | |
| `npm run lint`, `typecheck`, `fallow` | 0, 0, 0 | |

After the long comparison only `scripts/tui-case-proof.mjs` changed, which the comparison does not load.

I did not run `npm run check` or `tui-compare.mjs --all`. The orchestrator runs both.

## Deviations from Plan

**1. The unit test of Filters checks the hints and the range, and not the sentence**

- **Found during:** Task 3
- **Issue:** at 60 by 20 a sentence that does not fit below the choices is out of view, and no key brings it into view. A probe showed the same rows on the pin, apart from the tab strip.
- **Fix:** no change of the source, as the plan says. 02-CASES.md records it, and it is in the list below.

**2. [Rule 3 - Blocking] The fault `lost hints` is in the table of row faults**

- **Found during:** Task 3
- **Issue:** as a new case of `alterRows` it raised the cyclomatic complexity to 21, and fallow allows 20. The commit hook refused the commit.
- **Fix:** the fault stands beside `missing fact` in the table, which is now `rowFaults`. I ran the red and the green runs of all three new cases again, and the candidate was equal to the ledger. Reports: `/var/tmp/pbt/browser-selected.bNEL2C`. Commit `cc01048b`.

Otherwise none. The code of the trial tree was read and checked piece by piece. I shortened the arrow function in `leftOut`, changed three comments and wrote the unit tests and the self-test.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-20: the typed row holds names only, and `info-rows.ts` reads no environment. T-02-21: the unit test with that ID puts an escape sequence, a line end and a bidi mark into both names. T-02-22: a self-test of `nameCompanion`. T-02-23: S20-long and its unit tests.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| `credentials it never gets: <names>` | `credentials withheld: <names>`, closer to the typed command | The text in one function, two scenarios and the fixtures of the pin |
| The Runtime lines are in the install form too, as on the pin | Info only | One line of code and one scenario. The short form scrolls less often |
| Info names the kinds of components, not each skill, command, agent and workflow | List every name, as the typed command does | New lines, a rule for the comparison, and longer pages |
| No scenario for the state of an installed server with pi-mcp-adapter | Let the harness answer the question that the adapter asks at its start | A harness step, and one more ledger row |
| `Requires mcp` in place of the pin's `MCP implementation: builtin` has no end date | A new pin that names the companion | A new pin repeats all evidence |
| The sentence of a long search is cut without a mark, as on the pin | An ellipsis at the cut | One line, and a reviewed difference |
| The new cases have IDs with a suffix, such as `D9-state` | New rows in the control inventory | An edit of 02-RESEARCH.md and of the case lists |
| In Filters a very long sentence stays out of view, as on the pin | Cut it to the free rows, as in the lists | A few lines, a scenario and a reviewed difference |
| `status unknown` has a line, although the user may have nothing to do | Treat it as healthy | One entry of a set and one row of a unit test |

## Self-Check: PASSED

- All files in `key-files` exist, and the three commits are in the history of `features/tui`.
- `git diff 3fdb1109` of the ledger has four new rows and no changed row. The trailing comma of the former last row moved.
- STATE.md, ROADMAP.md, REQUIREMENTS.md, 02-VERIFICATION.md, 02-VALIDATION.md, 02-SECURITY.md and the "Final evidence" sections are unchanged.
