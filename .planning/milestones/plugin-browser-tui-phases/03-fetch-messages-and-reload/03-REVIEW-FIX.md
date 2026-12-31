---
phase: 03-fetch-messages-and-reload
fixed_at: 2026-12-25T13:59:18Z
review_path: .planning/phases/03-fetch-messages-and-reload/03-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 3: Code Review Fix Report

**Fixed at:** 2026-12-25T13:59:18Z
**Source review:** [03-REVIEW.md](03-REVIEW.md)
**Iteration:** 1

**Summary:**

- Findings in scope: 7
- Fixed: 7
- Skipped: 0

All seven findings were right. For each one I wrote a test first and saw it fail. All fixes change logic, so a person must confirm the behavior.

Each commit that adds a case also changes `tui-scenarios.mjs`, `tui-compare.mjs`, `tui-browser-cases.mjs` and `tui-browser-evidence.json`. The lists of files below leave these four out.

## Fixed Issues

### CR-01: Install on the page of a plugin whose marketplace is gone throws out of `handleInput`

**Status:** fixed: requires human verification
**Commit:** 9ced47a4
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `operations.feature`

**Applied fix:** The offer of a plugin is looked up in the scope of the install and then in User. The typed command finds it in the same order. Retry of an install uses the same lookup.

**Other lookups:** A script outside the repository sent random keys to a browser whose lists change at random during operations. The old code threw this assertion three times. The new code threw nothing in about 30,000 runs, and nothing in another 1,723 runs after IN-02. No run found a second place that throws.

**Test that failed before:** "PBO-02: Install works on a page whose marketplace left its scope meanwhile". In the new scenario W8-gone the old code ended Pi with an uncaught `AssertionError`.

### WR-01: A result leaves the plugin page when the user reached it through a message

**Status:** fixed: requires human verification
**Commit:** d66d08a5
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `messages.feature`

**Applied fix:** In Messages a result closes only what lies above the page of the plugin. The pages between the message and the plugin stay. After a failure the marker stands on the action that failed. The prototype keeps the pages too.

**Test that failed before:** the unit tests under "a change of a plugin that a message led to over its marketplace", for success and failure. The new scenario G13-market showed the list of messages in place of the page of the plugin.

### WR-02: A late result moves the marker of a user who moved it on the same page

**Status:** fixed: requires human verification
**Commit:** cc94db3e
**Files modified:** `operation.ts`, `plugin-browser.ts`, their unit tests, `fetch.feature`, `operations.steps.ts`

**Applied fix:** An operation remembers where the marker was when it started. If the marker is somewhere else at the end, it stays on its action or message. If the user did not move it, the result places it as before.

**Test that failed before:** the unit tests under "the marker of a user who stays where the operation started". In the new scenario X13-mark the marker went from Info back to Fetch.

### WR-03: The guard against a second operation belongs to one browser, not to the session

**Status:** fixed: requires human verification
**Commit:** d7c228dc
**Files modified:** `browser-session.ts`, `operation.ts`, `plugin-browser.ts`, `plugin-browser.test.ts`, `operations.feature`, `operations.steps.ts`

**It can happen:** In a real Pi a second browser opens during a turn of the model while the first command still runs. It showed no operation.

**Applied fix:** The running operation belongs to the session, together with the browser that is open. A second browser names the operation, refuses another one and Reload now, and shows the result with the lists read again. The operation also ends when its command throws.

**Cancel:** Closing the first browser cancels its fetch. So the second browser says `Canceling…` and has no `Cancel`.

**Test that failed before:** the unit tests under "a browser that opens while the operation of an earlier one runs", and the new scenario W9-reopen.

### IN-01: A failed change of a plugin that no configuration declares offers no Retry

**Status:** fixed: requires human verification
**Commits:** 73b96ac5, f0888060 (an older test)
**Files modified:** `retry.ts`, `retry.test.ts`, `browse.test.ts`, `retry.feature`

**Applied fix:** Disable and Uninstall of such a plugin offer Retry when they used Base, as its page does. The same actions work on its page. Enable, and any change with `--local`, still offer none.

**Older test:** "a removal whose preview is out of date says to review it again" removes a plugin that nothing declares. Its result now ends with `See Messages.`, as it does for a declared plugin. The test expects this and checks that Retry is there.

**Test that failed before:** two new rows of `retry.test.ts`. In the new scenario Y8-dependency the result had no `See Messages.`

### IN-02: An open message does not show the line that a failed refresh adds

**Status:** fixed: requires human verification
**Commit:** 161daeb8
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`

**Applied fix:** The page of a message takes its text and its actions from the session each time it is drawn. If the message is gone, the page keeps the last text.

**Test that failed before:** "PBO-04: an open message shows what a failed refresh adds to it". There is no scenario, because the terminal harness cannot open the page between the end of a command and the end of a refresh that fails.

### IN-03: A fetch of several plugins that fails before it names its sources offers no Retry

**Status:** fixed: requires human verification
**Commit:** d3878802
**Files modified:** `browser-session.ts`, `operation.ts`, `plugin-browser.ts`, `retry.ts`, their unit tests, `retry.feature`

**Failures that come first:** A scope whose installation record cannot be read or belongs to another release, and scope folders that became one folder. The check before the command refuses them, or the first read of the command throws. A catalog that cannot be read is not one of them: the fetch then names its sources, and the list can be empty.

**Applied fix:** A message without named sources repeats the whole selection while its marketplace or scope still has something to fetch. When a Retry fails this early, what was left before it stays. A fetch in which only catalogs failed still has no Retry.

**Test that failed before:** "PBO-05: Retry repeats a fetch that failed before it named a source". In the new scenario Y9-refused the message had no `Retry`.

## Verification

All checks ran in the main working tree of branch `features/tui`, at commit f0888060. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `plugin-browser.ts`, `browser-session.ts`, `operation.ts` and `retry.ts` | exit 0 for each pair, 100% |
| `npm run test:modules` | exit 0. A passing run prints no count. The run before f0888060 passed 22,889 of 22,890 tests, and the one failure was the older test under IN-01 |
| `tui-scenarios.mjs` | exit 0, 173 of 173 |
| `tui-compare.mjs --self-test` | exit 0, 44 of 44 |
| Cucumber adapter, `operations`, `messages`, `retry`, `fetch`, `fetch-many` and `reload-now` | exit 0, 49 of 49 scenarios, 1,067 steps |
| `tui-compare.mjs --case`, the 49 cases of these features at the default size and 60 by 20 | exit 0, 98 of 98 cells, 1,644 steps |
| The same for the six new cases at the other sizes and themes | exit 0, 90 of 90 cells, 1,113 steps |
| `tui-browser-cases.mjs --audit-cases` | exit 0. The ledger has 230 adapter rows and 6 builtin rows |

`npm run check` and `tui-compare.mjs --all` did not run on these commits. The full evidence in `03-CASES.md` is older than these fixes.

New totals: 173 shared scenarios on the prototype, 230 scenarios of the adapter profile, 218 comparison cases, 3,498 cells and 236 ledger rows. `operations.steps.ts` has two new steps at its end, so no older line moved.

## Decisions to revisit

- Closing a browser cancels its fetch, so a second browser says `Canceling…` without `Cancel`. The alternative is a fetch that goes on after closing. It would need a rule for who can stop it.
- A result goes to the browser that is open, also when another one started the operation. The alternative is only a message there. The user would then have to look for it.
- Retry of an undeclared dependency works for Base only. A failed change with `--local` has no Retry, because the page never starts one.
- A fetch that failed early repeats its whole selection. The alternative is to store the list of plugins before the command starts. That list could differ from what the command finds.
- All six new scenarios run only in Pi. Their comparison routes show the nearest screens, as [03-CASES.md](03-CASES.md) says for each.

## Findings of the security audit

A security audit of this phase gave these two findings after the review. They are not in 03-REVIEW.md, and the counts at the top leave them out.

### SA-01: A crafted name can start the second row of a result with a mark of the browser

**Threat:** T-03-06
**Status:** fixed: requires human verification
**Commit:** 43387eca
**Files modified:** `notice-rows.ts`, `plugin-browser.ts`, their unit tests, `catalog-text.feature`, `tui-case-proof.mjs`

**Applied fix:** Each row of a result after the first one gets the quote `│ ` when it starts like one of our marks. The row `⊘ Cannot read <marketplace>` had the same gap. Its later rows are now quoted too, and they stand two columns to the right, below the text of the first row.

**The two extra columns:** They can cut up to three characters that fitted before, but only in a quoted row that was full. The cut shows `…`, and Messages has the whole text. The alternative wraps the text again. That can need a third row, which then starts with `See Messages.` and cuts more.

**Test that failed before:** four rows "TUI-S61: quotes a second row that starts like …" and "TUI-S61: quotes a catalog name on the second row of its error". In the new scenario C11-forged the second row was `❯Install-again-to-repair-all-of-tools: lock held.`

### SA-02: Escape in a lower browser forgets the operation that an upper browser started

**Status:** fixed: requires human verification
**Commit:** d213092b
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `operations.feature`, `operations.steps.ts`, `features/lib/plugin-picker.ts`

**It can happen:** Pi keeps open dialogs in a stack. When the first of two browse commands is slow, its browser opens above the other one. The new scenario does this in a real Pi.

**Applied fix:** Escape ends the operation of the session only when its command is over.

**Other places:** Three more places change the operation of the session, and all are right. `begin` sets it only after the check that nothing runs. Its end clears only its own operation. `dispose` has the same check as Escape now.

**Test that failed before:** "PBO-02: Escape over an older result does not allow another installation" counted two installations in place of one, and "… Reload now" closed the browser for a reload. In the new scenario W10-below the row `Installing lib…` was gone after Escape.

### Checks

All checks ran in the main working tree of branch `features/tui`, at commit d213092b. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `plugin-browser.ts` and `notice-rows.ts` | exit 0 for each pair, 100% |
| `npm run test:modules` and `npm run test:unpaired` | exit 0 and exit 0 |
| `npm run typecheck` and `npm run lint` | exit 0 and exit 0 |
| `tui-scenarios.mjs` | exit 0, 173 of 173 |
| `tui-compare.mjs --self-test` | exit 0, 44 of 44 |
| Cucumber adapter, `operations` and `catalog-text` | exit 0, 31 of 31 scenarios, 722 steps |
| `tui-compare.mjs --case`, C11-forged and W10-below at every size and theme | exit 0, 32 of 32 cells, 276 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |

`npm run check` and `tui-compare.mjs --all` did not run on these commits.

New totals: 173 shared scenarios on the prototype, 232 scenarios of the adapter profile, 220 comparison cases, 3,530 cells and 238 ledger rows (232 adapter and 6 builtin). `operations.steps.ts` changed only after line 107, so the line of no older assertion moved.

### Decisions to revisit

- A quoted row is cut and not wrapped again. See SA-01.
- Two more decisions stood here, about the result and the fetch of a browser that closes above another one. VG-02 below changed both.

## Findings after the security audit

VG-01 is the gap of the phase verification. VG-02 is the last open decision of SA-02, and the orchestrator asked for its fix. They are not in 03-REVIEW.md, and the counts at the top leave them out.

### VG-01: Info that is open during a fetch keeps the text from before it

**Origin:** [03-VERIFICATION.md](03-VERIFICATION.md), "The gap"
**Status:** fixed: requires human verification
**Commit:** 277a987a
**Files modified:** `open-pages.ts`, `plugin-browser.ts`, their unit tests, `fetch.feature`, `operations.steps.ts`, `tui-case-proof.mjs`

**Applied fix:** When an operation ends and the user stands elsewhere, the browser reads the plugin of the open pages again. This read runs in the background and uses no network. The page and the Info of that plugin then change together. Info no longer keeps finished text. It builds its lines from what was read last.

**When the new text does not come:** A failed read keeps the whole old page. A read that ends after a later operation, or after closing, changes nothing.

**The same problem elsewhere:** Info of a marketplace also kept its old text. It now follows the new lists. The page after an `Install` that turned out to be impossible, and the texts of errors, stay as they were.

**Forms:** No form changes under the user. A form cannot open while an operation runs, so a result finds one open only where its own operation started. There the old rules hold: `The offer changed. Check it again.`, and a removal checks its preview.

**Test that failed before:** 11 of the 13 tests under "pages that are open when an operation ends". The other two guard the rules for a user who goes on and for a closed browser. In the new scenario X14-info the open Info still said `Status: remote` and `Compatibility unknown until the source is fetched.`

### VG-02: Closing a browser cancels the fetch of the browser below it

**Origin:** the last item of "Decisions to revisit" after SA-02
**Status:** fixed: requires human verification
**Commit:** d9d86f5a
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `fetch.feature`, `operations.feature`

**Applied fix:** A browser remembers the operation that it started. When it closes, it ends only that one. The nearest open browser below then gets the results of the session.

**Also fixed by this:** Closing the upper browser dropped the guard of a toggle that the lower one was still reading. And the result of an operation that the closed browser had started went to Messages only. The lower browser now shows it and has the new lists. The end of W10-below changed for this reason.

**Unchanged:** `Cancel` in the row of any open browser stops the fetch of the session. A browser that opens after its predecessor closed still says `Canceling…` without `Cancel`.

**Test that failed before:** 5 of the 7 tests under "browsers above one another". The other two guard `Cancel` in the upper browser and the fetch that the closed browser started itself. In the new scenario X15-below the lower browser said `Canceling…` after Ctrl+C in the upper one.

### Checks of these two

All checks ran in the main working tree of branch `features/tui`, at commit d9d86f5a. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `plugin-browser.ts` and `open-pages.ts` | exit 0 for each pair, 100% |
| `npm run test:modules` and `npm run test:unpaired` | exit 0 and exit 0 |
| `npm run typecheck`, `npm run lint` and `npm run fallow` | exit 0 for each |
| `tui-scenarios.mjs` | exit 0, 173 of 173 |
| `tui-compare.mjs --self-test` | exit 0, 44 of 44 |
| Cucumber adapter, `fetch`, `fetch-many`, `messages`, `operations` and `retry` | exit 0, 47 of 47 scenarios |
| `tui-compare.mjs --case`, X14-info, X15-below and W10-below at every size and theme | exit 0, 48 of 48 cells, 358 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |

`npm run check` and `tui-compare.mjs --all` did not run on these commits. The full evidence in `03-CASES.md` is older than both.

New totals: 173 shared scenarios on the prototype, 234 scenarios of the adapter profile, 222 comparison cases, 3,562 cells and 240 ledger rows (234 adapter and 6 builtin).

### Decisions to revisit after these two

- `✓ Fetched ghp.` shows at once, and the open Info follows when its read has ended. The alternative holds the result back until then.
- A failed read keeps the old Info and says nothing. The alternative is a note on the page.
- `Cancel` in an upper browser can stop the fetch of the lower one, because its row names that fetch.

---

_Fixed: 2026-12-25T16:52:26Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
