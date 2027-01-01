---
phase: 03-fetch-messages-and-reload
plan: "04"
subsystem: ui
tags: [tui, browser, operations, late-results, toggle, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "The browser session with its messages, and results in at most two rows that never change the page"
provides:
  - "One record of the running operation, with its row above the hints of every page"
  - "Free movement, search and Info while an operation runs"
  - "A late result that leaves the page, marker, search text and caret of the user alone"
  - "A refusal at every start point while an operation runs: Still installing app. Wait for it to finish."
  - "Space on Installed without a page"
  - "Work, words, workRow and stillRow in operation.ts, renewPages in open-pages.ts, BrowserSession.amend"
  - "Cases W1-move to W7-unread and the fault lost progress"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 28969
  tasks: 3
  commits: 3
plan_head_before: 3e398c51c1bfce6d4727c673550958503377c6f0
plan_head_after: 4fcb5d17943af1eac237eb44d32ac8dde1bbb071
tech-stack:
  added: []
  patterns:
    - "The identity of a page object on the stack decides whether the user stayed where the operation started"
    - "After a refresh every open page gets the current records by scope, marketplace and name, and no page is opened again"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/open-pages.test.ts
    - features/plugin/tui/operations.feature
    - features/step_definitions/plugin/operations.steps.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/browser-session.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/register.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/lib/picker-inspection.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
key-decisions:
  - "The message and the reload flag are stored as soon as the command ends, before the lists are read again. A failed refresh amends that message."
  - "A user who goes deeper and comes back is still at the place of the operation. A user who left the page and opened it again is elsewhere."
  - "Every choice on the form or question of the running operation refuses, Cancel included."
requirements-completed: [PBO-02]
coverage:
  - id: D1
    description: "During a command the user moves, searches and opens Info in the whole browser, and the row above the hints names the command."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (W1-move)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, free use while an operation runs"
        status: pass
    human_judgment: false
  - id: D2
    description: "No second operation and no reload starts while one runs. Each start point says what still runs and reads nothing."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (W2-busy)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, a second operation while one runs (24 rows)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A late result never takes the page, the focus or typed text."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (W3-late, W6-away)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, for a success, an error and a failed refresh"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its prohibition. 03-CASES.md says where to look."
  - id: D4
    description: "Closing lets the command finish. The next browser has its message and the reload notice."
    requirement: PBO-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (W4-closed)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its prohibition. 03-CASES.md says where to look."
  - id: D5
    description: "Space changes a plugin on its list, and a plugin that cannot be read keeps its row and state."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (W5-toggle, W7-unread)"
        status: pass
    human_judgment: false
duration: 1h 40m
completed: 2026-12-24
status: complete
---

# Phase 03 Plan 04: One running operation Summary

While a command runs, the user goes anywhere in the browser. The row above the hints says `Installing app…`, a second action only says what still runs, and the result comes to the place where the user is and to Messages.

## What changed

- `operation.ts` holds the record of the running operation and its two sentences. Only the name in them is cut on a narrow terminal.
- Every key works during an operation. Escape goes back one page, Escape on a tab and Ctrl+C close the browser.
- After the command, the message and the reload flag are stored first. Then the lists are read again, and `renewPages` gives each open page its current records.
- Install, Enable, Disable, Uninstall, their choices, Space, Ctrl+R, the reload notice and `Reload now` refuse while an operation runs. They read nothing.
- Space on Installed draws no page. Its row names the change from the read of Info on.

## Commits

| Commit | Title |
| --- | --- |
| `61f5406a` | feat(browser): stay usable while an operation runs |
| `b874d94f` | feat(browser): say what still runs when an action must wait |
| `4fcb5d17` | test(browser): record the evidence for running operations |

## Red runs before the source change

| Run | Result | Log |
| --- | --- | --- |
| W1, W3, W5, W6, W7 | exit 1, 5 of 5 failed at the step of the new behavior. In W3, Escape closed the browser | `/var/tmp/pbt/0304-redA.log` |
| W2 | exit 1, no row `Still installing app. Wait for it to finish.` | `/var/tmp/pbt/0304-red2.log` |
| W4 | passed before the second change. See Deviations | `/var/tmp/pbt/0304-red2.log` |
| Unit table of the start points | exit 1, 24 failed, 569 passed | `/var/tmp/pbt/u5red.log` |

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| Cucumber, adapter, `features/plugin/tui`, first task | 0 | 202 of 202 (`0304-allB.log`) |
| The same after the second task | 0 | 204 of 204, 4,909 steps (`0304-all2.log`) |
| `test/architecture/plugin-picker.test.ts` | 0 | 114 passed |
| Direct coverage of operation, open-pages, plugin-browser, browser-session, browser-list and browse | 0 | complete |
| `tui-compare.mjs --self-test` | 0 | 39 of 39 |
| `tui-scenarios.mjs` | 0 | 160 of 160 |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 0 | 386 of 386 cells in four parts, 380 of them different. Folders in 03-CASES.md |
| `tui-compare.mjs`, W1 to W7 at every size and theme | 0 | 112 of 112 cells |
| Cucumber with faults | 1, as it must | adapter 204 of 204 and builtin 6 of 6 failed at their named step |
| Cucumber without faults | 0 | adapter 204 of 204, builtin 6 of 6. Reports: `/var/tmp/pbt/browser-cases.qPwIqV` |
| `tui-browser-cases.mjs --test-audit` | 0 | 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | 0 | adapter 204, builtin 6 |
| `npm run test:tui` | 0 | 2 of 2 |
| `npm run test:modules` | 0 | no failure (`0304-modules.log`). The reporter prints failures only, so there is no count |

Logs without a folder are in `/var/tmp/pbt`.

## Races from the research

The numbers are those of the table in 03-RESEARCH.md. "Unit" means `test/edge/browser/plugin-browser.test.ts`.

| Race | Where it is settled |
| --- | --- |
| 1, a result moves a user who is elsewhere | W3-late, W6-away. Unit: "leaves the open page, its field and its marker alone", "does not close the page of another plugin" |
| 2, an Info opened meanwhile is dropped | Unit: "a page that is read meanwhile opens with the new data and the result" |
| 3, keys at the moment of the result | Unit: "an input in the open field right after a result is not lost". Enter still runs nothing on a row that came under the marker unseen |
| 4, a press at the moment of the result | Unit: "a result ends a press, so that no other row takes its release" |
| 5, a failed refresh | Unit: the late result tests run with a failed refresh too |
| 6, old records on open pages | `test/edge/browser/open-pages.test.ts` |
| 7, a query that is cleared under an open field | Unit: the two tests "an open field ... keeps its text" |
| 8, a second operation | W2-busy and the unit table of 24 start points |
| 9, a reload flag lost after closing | W4-closed. Unit: "a result with reload ... counts after the browser closed" |
| 10, a toggle that reads before the check | Unit table, the row of Space on Installed |
| 11, an offer that changed | The older test in `browse.test.ts`, "The offer changed. Check it again." |
| 12, an error that ends on a key | The older `TUI-S61` tests of an error |
| 13, Escape during an operation | Unit: "Ctrl+C on any page and Escape on a tab close the browser" |
| 14, progress and result in one row | Unit: "its name stands above the hints on every page". Progress wins until the end |
| 15, the time of a result after closing | Unit: "a closed browser draws nothing when the time is over", "the time of an earlier success cannot end a later result" |
| 16, an abort when Pi disposes the browser | Open. No operation can be aborted yet. 03-06 adds the abort and owes this |

## Deviations from Plan

1. **[Rule 1 - Bug] The page behind a result was drawn late.** The full Cucumber run failed in "Down during a marketplace refresh preserves the last warning" at 60 by 20, because the old form stayed until Info was read. The browser now draws before that read. Commit `61f5406a`.
2. **[Rule 1 - Bug] Escape during that read.** It goes back and shows the result at once. Before, the row of the ended operation stayed. Commit `61f5406a`.
3. `workRow` and `stillRow` take a width. The plan's signatures had none, and a long name would push the end of the sentence off the row.
4. `renewPages` takes two finders of the browser. A lookup of its own failed the gate `manifest-lookup-drift.test.ts`.
5. W4-closed was green before the second change. The first change already stores the message and the flag before anything else. Its red proof is the fault run.
6. No older scenario needed a correction. The plan expected some in `install.feature` and `install-results.feature`.
7. The route of W3-late uses `lint` where the scenario has `cli`, because the comparison knows fixed names in a list with boxes.
8. W3-late has the fault `submitted paste` and not `lost focus`. Its last rows have no marker on a plugin, so `lost focus` had nothing to remove there. This fault takes the marker out of the search field.
9. The self-test stays at 39. The plan counted on 40. Its limit of 35 is met.
10. Two old Fallow markers in `features/lib/plugin-picker.ts` became stale and are gone.
11. The comparison of every case ran in four parts at the same time, with the case list of the verify command. It ran 386 cells, and 380 of them are different: six cases have 60 by 20 as their default size and ran twice, and K10-refuse makes a second cell at each size.

Two commit attempts for the first task and one for the second failed in the hook (lint, and the gate in item 4). Each was fixed in the source or the test, with no check skipped.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-03-13 to T-03-16 and T-03-34 are mitigated as planned. Races 1 to 10 above name the proof.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The sentences `Installing app…` and `Still installing app. Wait for it to finish.` | A spinner, or Claude Code's words | Small: `operation.ts`, `isWorkRow`, the scenarios and their digests |
| Escape goes back during an operation | It closes, as before | Small |
| A user who left the page and opened it again counts as elsewhere, and one who only went deeper does not | Show both the result page | Medium: a place needs a name instead of an object |
| A refused action reads nothing | Open its form and refuse at its button | Medium: each start point changes |
| A toggle still reads Info first | Start the command at once, because it checks the record itself | Medium: another error text for a plugin that cannot be read |
| Every choice on the form or question of the running operation refuses, `Cancel` included | Let the choices move, and go back on `Cancel` | Small for `Cancel`. The other choices need a copy of what was submitted |
| A toggle is dropped when the browser closes during its read of Info | Let the change finish | Small, but the user then gets a change after closing |
| An open search field takes keys before the notice is drawn | Drop them | Small |
| The strip counts the message before the lists are read again | Store the message after the refresh | Small, but closing in between needs its own path |
| Ctrl+R says nothing during an operation when no reload is due | Say what still runs | Small |
| After Escape from the question of a running removal, the Uninstall form stays open when the result comes | Close it | Small. The command refuses a plugin that is gone |

## For the next plan

- Start an operation with `begin(command, plugin, run)`. `refuses()` is the check at a start point, and it must stand before the first read.
- `words` in `operation.ts` needs the verb of Fetch, and the pattern in `isWorkRow` (`features/lib/plugin-picker.ts`) must learn each new row.
- Wrap the items of a new form or question in `heldItems`, so that they refuse during its operation.
- 03-06 adds progress and an abort to `Work`. The abort must also run in `dispose` (race 16).
- `renewPages` handles each page kind by name. A new kind of page needs its own rule there.
- `session.amend(id, …)` changes a message that `add` returned.
- The comparison routes know the names `app`, `lib`, `lint` and `formatter` in a list with boxes.
- Counts now: 204 adapter and 6 builtin scenarios, 160 on the pin, 210 ledger rows, 39 self-tests.

## Self-Check: PASSED

The files, commits, logs and report folders named above exist.
