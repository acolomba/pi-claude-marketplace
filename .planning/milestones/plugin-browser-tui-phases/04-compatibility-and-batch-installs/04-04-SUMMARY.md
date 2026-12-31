---
phase: 04-compatibility-and-batch-installs
plan: "04"
subsystem: ui
tags: [tui, browser, selection, batch, install, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The install of one remote plugin with fetch, read and install (04-03)"
provides:
  - "A box before each plugin that can be installed, on Browse and in the catalog of a marketplace"
  - "`i install N (H hidden)`, one form for all checked plugins, and one typed install for each of them"
  - "selection.ts, footer-hints.ts and batch.ts"
  - "A comparison without any rule for the boxes"
affects: [plugin-browser, tui-compare, 04-05, 04-06, 04-07]
actuals:
  tokens: 55561
  tasks: 3
  commits: 5
plan_head_before: a5edc28f62d892ac173600417bd5edec22d48232
plan_head_after: 3e1ccb483890cc57571969082c937740f7321c5d
tech-stack:
  added: []
  patterns:
    - "The browser keeps the keys of checked plugins. The members are computed from the lists each time"
    - "A batch calls the operation of one install for each member, one after the other"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/selection.ts
    - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - features/plugin/tui/selection.feature
    - features/plugin/tui/install-many.feature
    - features/step_definitions/plugin/selection.steps.ts
    - test/edge/browser/selection.test.ts
    - test/edge/browser/footer-hints.test.ts
    - test/edge/browser/batch.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/operations.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - scripts/tui-verify.mjs
    - test/edge/register.test.ts
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "One page kind serves several members and one, and one member adds its offer"
  - "BulkInstall.installs holds the typed commands of a batch"
  - "U2-one makes the terminal larger before its form until Pi has the row Selected plugins"
requirements-completed: []
coverage:
  - id: D1
    description: "Only a plugin that can be installed has a box. Space and a click on the box change it, and a check survives a search, a filter, another tab and a refresh."
    requirement: PBL-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/selection.feature (Q1-box, Q2-click, Q3-keep)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/selection.test.ts, test/edge/browser/footer-hints.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "One form installs every checked plugin with its own typed command. A failure stops no other one."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U1-two, U2-one)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/batch.test.ts, test/edge/browser/plugin-browser.test.ts, checked plugins"
        status: pass
    human_judgment: false
  - id: D3
    description: "Lists, boxes and forms match the pin cell by cell without a rule for the boxes."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, 244 cases at two sizes, and 5 cases at 16 sizes and themes"
        status: pass
    human_judgment: false
duration: 86min
completed: 2026-12-25
status: complete
---

# Phase 4 Plan 4: Check and Install Several Plugins Summary

**A box stands before each plugin that can be installed. `Space` checks it, `i` opens one form for all checked plugins, and the browser runs one typed install for each of them.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. Check two plugins and install them, and the deleted rules of task 3 | `0c61f5621` | feat(browser): install several checked plugins with one form |
| 2. Checks that stay, clicks and one checked plugin | `e6536c4cb` | test(browser): keep checks behind searches, filters and tabs |
| 3. Found by the comparison of U1 | `5d366e41e` | fix(browser): start the choices of a batch below the warning |
| 3. Cases, faults and records | `5727ac083` | test(browser): compare the boxes and the form of a batch |
| 3. Found by `npm run test:modules` | `3e1ccb483` | test(browser): expect the box in the row of a registered browser |

## Red results

Logs are under `/var/tmp/pbt`.

| Check | Result |
| --- | --- |
| The five scenarios in Pi before the change | Exit 1, 5 of 5 fail. Q1 has no box, the others get no new screen from `Space`. `red-pi-0404.txt` |
| Only a missing box ends a check | 5 unit tests and U2-one fail |
| The second member does not run | 20 unit tests and U1-two fail |
| A catalog that cannot be read ends a check | 2 unit tests fail |
| A member without a row has no outcome | 5 unit tests fail |
| A failed member stops the run | 10 unit tests fail |
| First full run of the TUI features | Exit 1, 249 of 256. Seven scenarios failed in a reader of the steps, see deviation 2 |
| First comparison of the new cases | U1 failed at the form, one empty row too many. Fixed in `5d366e41e` |
| Every case with its recorded fault | Exit 1: 256 of 256 fail with pi-mcp-adapter and 13 of 13 with the built-in MCP, each at its named step. `browser-cases.eq5Hri` |

## Green results

Production code did not change after the content of `5d366e41e`. Each run below used it.

| Check | Result |
| --- | --- |
| Direct coverage of the 12 modules | Exit 0 for each, 100% |
| `tui-scenarios.mjs` | Exit 0, 187 of 187 on the pin |
| `features/plugin/tui`, adapter profile | Exit 0, 256 scenarios |
| `features/plugin/tui`, builtin profile | Exit 0, 13 scenarios |
| `tui-compare.mjs --self-test`, and the search for the deleted rules | Exit 0, 41 of 41, and no hit |
| Comparison of all 244 cases at the first size and at 60x20 | Exit 0 in four runs, 488 cells. `pi-tui-compare-{3D8nKd,iRtm6I,vDGqZe,1coe9e}` |
| G13-market with one more step, after that run | Exit 0 at both sizes, `pi-tui-compare-8yIHEE` |
| Comparison of the five new cases in 16 folders each | Exit 0 in four runs, 80 cells. `pi-tui-compare-{0VPIVE,CxvJK4,32hWZo,Z0vwbz}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 256, builtin 13 |
| `npm run test:tui` | Exit 0, 2 of 2, after deviation 5 |
| `npm run fallow` | Exit 0 |
| `npm run test:modules` | Exit 0 on the content of `3e1ccb483`. On `5727ac083` it failed with one of 29604, see deviation 8 |
| Hook of each commit, with `check:commit` | Passed |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **The rules of the comparison went away with the first commit and not in task 3.** Without the entry `selection` in the list of controls, the comparison stops with an error, so one commit has both.
2. **[Rule 3 - Blocking] `operations.steps.ts` changed.** Three of its steps compared the raw row of the screen, which now has a box. They use `showsRow` of `plugin-picker.ts`. Seven scenarios failed without it. Six ledger rows have a new line number.
3. **`catalog-text.feature` changed**, outside the list of the plan. With the box, the pin cuts the names of two rows at another place.
4. **[Rule 1 - Bug] An empty row in the form of checked plugins**, found by the comparison. In `5d366e41e`, with a unit test.
5. **[Rule 1 - Bug] `npm run test:tui` failed on the base commit too.** `tui-verify.mjs` did not expect `Partial` and `Map model`, which the form got in 04-02. It expects both rows now.
6. **Three routes are shorter or larger than their scenarios.** Q1 ends before the page of the marketplace, which the pin packs at 60x20 until Phase 5. Q3 ends before `Disable plugin`, and its marker goes to the first row before the filter (PBC-03). U2 makes the terminal 90x28 before its form, in every folder, because the row `Selected plugins (1)` of the pin takes a row of Info at 60x20. **So no folder compares the form for one checked plugin at a small size until 04-05.** The new key `everywhere` of an event does this.
7. **The totals differ from the plan.** 244 cases, 256 and 13 scenarios and 269 ledger rows, because the starting point was higher.
8. **`register.test.ts` changed**, outside the list of the plan. It reads a raw row of Browse, and no focused run had it. No assertion got weaker: the row now has its box.

## Known Stubs

None. A form that loses members while it is open follows them only in part. 04-05 owns that: it does not read the offer when one member is left, and it does not close when none is left.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-13: a unit test has a plugin with the name `[x] app`. T-04-14: Q3 and the form show the counts, and nothing installs before the last row. T-04-15: `batch.test.ts` has a run that waits for each install. T-04-16: each member runs the check of its source directly before its command. T-04-17: a key without a row is no member, and every refresh renews the set. T-04-SC: no package was installed.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| The scenarios do not show a box that is not checked | Write it into 384 lines | An edit of 21 feature files and no code |
| The group `Failed: ….`, and at most three names in each group | The prototype has no such group and names all | `batchText` and its table |
| The marker goes to the next plugin that stayed | Keep the number of the row | `successorOf` |
| A remote member of several downloads inside its typed install, without Cancel | A download of its own | `runBatch` gets the three calls of 04-03. 04-07 adds Cancel |
| One checked plugin has the sentences of a single install | The prototype's `Needs Partial: ghp.` | One branch in the browser |
| A check with an unread catalog does not count | Count it | `membersOf` and the hidden count |
| One checked plugin gets the scopes of its own page | The pin always offers both | `batchScopes` |
| A plugin counts as hidden when no row of the list has a box for it | The pin counts any row of the plugin | `hiddenCount` |
| The members on the page of a marketplace are chosen by its name, as in the pin | By its scope too | `membersOf` |
| The scope also stands in the sentence of a failed install of one checked plugin | Only in a success | One condition |
| A batch has no `See Messages.` | The pointer without a Retry | One condition. 04-07 adds Retry |

## Self-Check: PASSED

All files of the lists above exist. The five commits are ancestors of `HEAD`, and `git rev-list` counts five before this summary. The report folders of the tables exist.
