---
phase: 02-search-and-navigation
fixed_at: 2026-12-24T08:30:53Z
review_path: .planning/phases/02-search-and-navigation/02-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 2: Code Review Fix Report

**Fixed at:** 2026-12-24T08:30:53Z
**Source review:** [02-REVIEW.md](02-REVIEW.md)
**Iteration:** 1

**Summary:**

- Findings in scope: 5
- Fixed: 5
- Skipped: 0

The missing test for TUI-S100 is added too. For each finding I wrote the test first and saw it fail. All five fixes change logic, so a person must confirm the behavior.

## Fixed Issues

### WR-01: The first input on a new Result page is ignored

**Status:** fixed: requires human verification
**Commit:** 7562024e
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `install-results.feature`, `tui-browser-cases.mjs`, `tui-browser-evidence.json`

**Applied fix:** `render()` now records the width of the frame at its end. A long result opens its own page inside `render()` and drops the frame before it, so the old order left the new page without a frame. `feedback()` is the only path in `render()` that drops a frame. A terminal that is too small also leaves the old width, but it blocks keys and the pointer first.

**Test that failed before:** three unit tests titled "TUI-S18: takes a page key / a turn of the wheel / a click on its title at once". Case R13-overflow now also presses PgDn as the first key on the Result page. Without the fix that step runs into its time limit.

### WR-02: Page keys skip plugins when rows have different heights

**Status:** fixed: requires human verification
**Commit:** ab6929ca
**Files modified:** `plugin-browser.ts`, `viewport.ts`, their two unit test files, `path-marketplace.ts`, `publishing.steps.ts`, `pointer.feature`, `tui-scenarios.mjs`, `tui-compare.mjs`, `tui-browser-cases.mjs`, `tui-browser-evidence.json`, `02-CASES.md`

**Applied fix:** The next page starts after the last entry shown, and the page before ends at the first one. The work of a key depends on the page and not on the length of the list. A text page moves by its rows as before.

A script outside the repository compared the old and the new rule for lists of equal heights: 500,702 moves, no difference. It also paged through 20,000 random lists of mixed heights in both directions. It found no gap and no view that stood still. A second script paged through Filters 1,116 times with different sizes and choices, also without a gap.

**Test that failed before:** 11 of the 20 unit tests in `viewport.test.ts` titled "TUI-S18: PgDn / PgUp from the first / last row of a page shows …", when they ran against the old rule, and two in `plugin-browser.test.ts` titled "TUI-S18: PgDn / PgUp leaves out no plugin of a mixed list". The new scenario "Page keys leave out no plugin where only some have a description" (P15-mixed) read 22–28 in place of 15–24.

### WR-03: The first click after a notice of two rows is lost

**Status:** fixed: requires human verification
**Commit:** fad3d8a7
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `picker-input.steps.ts`, `pointer.feature`, `tui-scenarios.mjs`, `tui-compare.mjs`, `tui-browser-cases.mjs`, `tui-browser-evidence.json`, `02-CASES.md`

**Applied fix:** The press still clears the notice, as in the prototype. Its rows stay empty until the press ends, so the press and the release see the same rows. An action that sets its own notice keeps it.

No case of the comparison clicked while a notice was visible. The new case P7-notice does this with a notice of one row, and both sides show the same frames. With a notice of two rows, the frame after a press differs from the prototype. That is a new reviewed difference.

**Test that failed before:** five unit tests under "a click while a notice of two rows shows", and the new scenario "A click works while an install notice of two rows shows" (P7-notice), where the marker stayed on Info.

### IN-01: A page key directly after a key that changes the list can jump to the last entry

**Status:** fixed: requires human verification
**Commit:** c6f72c10
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`

**Applied fix:** When the entries of a list change, the last frame no longer counts. A page key, a wheel step or a click then waits for the next frame, as on a new page.

The tests found a second effect of the same cause. A wheel step over a list that had just become shorter stopped with an assertion error. That is fixed too.

**Test that failed before:** "TUI-S18: a page key does nothing before the longer list has a frame" after the end of a search and after a change of scope, and "the wheel does nothing before the shorter list has a frame". There is no scenario, because the terminal harness cannot promise that Pi draws no frame between two inputs.

### IN-02: A control key in the search field does not end a chain of cuts

**Status:** fixed: requires human verification
**Commit:** 1ea1ea97
**Files modified:** `text-editor.ts`, `plugin-browser.ts`, `plugin-browser.test.ts`, `text-editing.feature`, `tui-compare.mjs`, `tui-browser-cases.mjs`, `tui-browser-evidence.json`, `02-CASES.md`

**Applied fix:** A control key ends the chain of cuts and forgets the restored text before it runs. The prototype does the same.

**Test that failed before:** "TUI-S92: ends a chain of cuts" for input 1 and "TUI-S94: leaves a restored cut as it is" for input 2. Case T6 now has input 1 on both sides. Without the fix it read `one two| three` in place of `one | three`.

## Added Test

### TUI-S100: Browse plugins takes the marker when the source fits again

**Commit:** 101e6fec
**Files modified:** `plugin-browser.test.ts`, `02-CASES.md`

The behavior already worked. The test failed when I kept `Info` for a moment, and again when I left the marker where it was. Both changes are gone.

## Verification

All checks ran in this checkout on branch `features/tui`, at commit 101e6fec. No separate worktree was used.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | exit 0, 142 of 142 |
| `tui-compare.mjs --self-test` | exit 0, 31 of 31 |
| `tui-compare.mjs --case`, every case that pages, points, resizes, cuts text or shows a result, at 120 by 40 and 60 by 20 in dark | exit 0, 300 of 300 cells, 3,704 of 3,704 steps. Report `/var/tmp/pbt/pi-tui-compare-5Ueivw` |
| The same for P1, P2, P5 to P9, P7-notice, P15, P15-mixed, P18, R13-overflow, N19 and T6 at every size and theme | exit 0, 224 of 224 cells, 3,676 of 3,676 steps. Report `/var/tmp/pbt/pi-tui-compare-IDbQiG` |
| Cucumber adapter, `features/plugin/tui` | exit 0, 179 of 179 scenarios, 4,405 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0. The ledger has 179 adapter rows and 3 builtin rows |
| Direct coverage of `plugin-browser.ts`, `viewport.ts` and `text-editor.ts` | exit 0 for each pair, 100% |
| `npm run check:static` | exit 0 |
| `npm run test:modules` | exit 0 before each code commit |

`npm run check` and `tui-compare.mjs --all` did not run on these commits. The full evidence in `02-CASES.md` is older than these fixes.

## Decisions to revisit

- While a pointer press is open, Pi keeps the rows of a cleared notice empty. The prototype moves the page at once and loses the click.
- With mixed row heights, Pi and the prototype show different pages after a page key.
- After a change of the list, Pi ignores page keys, the wheel and clicks until the next frame. It does not queue them.
- WR-01 and IN-02 extended the scenarios of R13-overflow and T6. Only WR-02 and WR-03 have new scenarios.
- The comparison rule for the unused checkbox columns now also accepts a description row that has the scrollbar at its end, and it covers `lib-05` to `lib-07` and `lib-40` in case P15-mixed only. Phase 4 removes the rule.

## Findings on the server facts

A later review of what Info says about MCP servers gave these three findings. They are not in 02-REVIEW.md.

### SF-01: Info is stale after an action from Browse or Installed

**Status:** fixed: requires human verification
**Commits:** ed315a96 (code and unit tests), c687cd2b (scenario and case D9-disable)
**Files modified:** `plugin-browser.ts`, `info-rows.ts` (one comment), `plugin-browser.test.ts`, `browse.test.ts`, `plugin-info.feature`, the `tui-*` scripts, `tui-browser-evidence.json`, `02-CASES.md`

**Applied fix:** `reconcile` reads Info again on every path. Before, it did so only on a page from a marketplace catalog. After an install the marker is still on Info. After every other action it is where the page had it before.

If that read fails, Info shows the reason, the result of the action stays below it, and Escape goes back to the list. No blank page stays.

**Red:** the unit tests titled "PBC-04: Info shows what the typed command reads after Disable / Enable / Install" kept `needs authentication` after Disable and had no `not loaded` after Enable and Install. The two tests titled "keeps the result of an action when the next read stops / reports a failure" showed the old page. In Cucumber, the scenario "Disabling a plugin takes the state of its server out of Info (BLT-05)" failed at its step 13 with one extra row, `Runtime: MCP server: web · not loaded`. The comparison case D9-disable failed at its tenth transition, on that row.

**Green:** all of them pass. Eight older unit tests listed the calls of the browser and now list the added `info` call. The helper of `browse.test.ts` now waits for the read as well as the action.

### SF-02: The server of a plugin with a colon in its name has the wrong name

**Status:** fixed: requires human verification
**Commit:** 3260de90
**Files modified:** `info-rows.ts`, `info-rows.test.ts`

**Applied fix:** both uses cut the known prefix `plugin:<plugin name>:`.

**Red:** the new row for plugin `a:b` read `b:api` and `b:live:1`. **Green:** it reads `api` and `live:1`. The rows for a server name with a colon did not change.

### SF-03: The scenario runner gives every installed server the state of `api`

**Status:** fixed: requires human verification
**Commit:** c687cd2b
**Files modified:** `tui-scenarios.mjs`

**Applied fix:** `writtenServer` gives the state line with the name of the server, and only when its address reads an unset variable.

**Red:** the new scenario has a server named `web`, and the prototype said `api · not loaded`. A changed copy of the D9-state scenario, with the unset variable in a header, also failed because of a `not loaded` line that Pi does not give. **Green:** both pass. The changed copy is not committed.

### Checks

All checks ran in this checkout on branch `features/tui`, at commit c687cd2b. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `plugin-browser.ts`, `info-rows.ts` and `browse.ts` | exit 0 for each pair, 100% |
| `npm run test:modules` | exit 0, 22,256 of 22,256 |
| `npm run check:static` | exit 0, 7 of 7 checks |
| `tui-scenarios.mjs` | exit 0, 146 of 146 |
| `tui-compare.mjs --self-test` | exit 0, 34 of 34 |
| Cucumber adapter, `features/plugin/tui` | exit 0, 181 of 181 scenarios, 4,437 steps |
| Cucumber builtin, `features/plugin/tui` | exit 0, 6 of 6 scenarios, 113 steps |
| `tui-compare.mjs --case`, 85 cases with an action, a refusal or Info after an action, at every size and theme | exit 0, 1,376 of 1,376 cells, 14,603 of 14,603 steps. Report `/var/tmp/pbt/pi-tui-compare-YOPvds` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |

`npm run check` and `tui-compare.mjs --all` did not run on these commits.

New totals: 146 shared scenarios on the prototype, 170 comparison cases, 187 ledger rows (181 adapter and 6 builtin).

### Decisions to revisit

- The exception for `installs disabled` stays in `shownReasons`, because it is not dead. For a plugin installed in one scope, the install form for the other scope reads an offer, and that offer can have this reason. The exception hides a true fact there, so a follow-up could remove it.
- The prototype keeps server facts as text and has no server state. The fixture code in `tui-reference.mjs` gives a plugin the lines of its offer when it becomes disabled. The comparison therefore proves the page and its rows, and the scenario in Pi proves that the state goes away.
- Each action from a list now runs one more offline `info`. Between the action and that read, the page shows `Working…` for one frame or more.
- After an action whose next read fails, Info opens with the reason and Escape goes to the list. The plugin page with its actions does not come back by itself.

---

_Fixed: 2026-12-24T08:30:53Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
