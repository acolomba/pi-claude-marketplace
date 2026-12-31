---
phase: 04-compatibility-and-batch-installs
fixed_at: 2026-12-26T11:37:42Z
review_path: .planning/phases/04-compatibility-and-batch-installs/04-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-12-26T11:37:42Z
**Source review:** [04-REVIEW.md](04-REVIEW.md)
**Iteration:** 1

**Summary:**

- Findings in scope: 9
- Fixed: 9
- Skipped: 0

All nine findings were right. The proposal for IN-01 covered only the rarer half of its case. For each finding I wrote a test first and saw it fail. All fixes change logic, so a person must confirm the behavior.

Each commit that adds a case also changes `tui-scenarios.mjs`, `tui-compare.mjs`, `tui-browser-cases.mjs` and `tui-browser-evidence.json`. The lists of files below leave these four out.

## Fixed Issues

### CR-01: A dependency from another marketplace makes later members of the batch fail, also one that is installed

**Status:** fixed: requires human verification
**Commit:** f01c6b4ff
**Files modified:** `batch.ts`, `plugin-browser.ts`, `batch.test.ts`, `install-many.feature`, `tui-case-proof.mjs`

**Applied fix:** After each command of the batch, also after one that failed, the check of the next plugin accepts a marketplace that is new in the target scope. It still compares the source, so another source is refused as before.

**Test that failed before:** 4 of 5 unit cases. In the new scenario U19-brought the result was `Installed app … Failed: kit, lib` in place of `✓ Installed 3 plugins in Project scope.` The scenario also shows that the checked dependency `lib` becomes explicit.

### CR-02: Keys that arrive before the next frame install a batch into the scope that the user just left

**Status:** fixed: requires human verification
**Commit:** 7299b0395
**Files modified:** `plugin-browser.ts`, `plugin-browser.test.ts`, `install-many.feature`, `selection.steps.ts`

**Applied fix:** A change of the scope builds the rows of the page at once. The next key of the same burst then acts on the new choice, and no key is lost. The form of a fetch had the same gap and has the same fix.

**The other handlers:** Configuration, Partial and Map model change the open form itself, so a later key already saw the new choice. `Selected plugins` and every other page that opens drop the old rows. The form of one plugin reads its offer again after a change of the scope. It takes no `Enter` until the new offer is on the screen, because the user has not seen it. This is on purpose.

**Test that failed before:** 3 of 4 unit tests, with `scope: "user"` in place of `project`. The new scenario U20-quick installed into User.

### CR-03: After Cancel, a member that came in as a dependency is reported as not started

**Status:** fixed: requires human verification
**Commit:** aff641f4e
**Files modified:** `batch.ts`, `plugin-browser.ts`, their unit tests, `install-many.feature`, `tui-case-proof.mjs`

**Applied fix:** After a stop the browser reads the lists once more, also when it is closed. A plugin that is installed by then is named in `Installed as a dependency: <names>.`, and its check ends. `Retry` can make it explicit.

**The extra read:** It has a limit of two seconds, and a read that fails counts as no answer. The message then says `Not started`, as before. A closed browser still gets its message.

**Test that failed before:** three unit tests said `Not started: kit, lib.` The new scenario U21-joined failed in the same way.

### WR-01: The form of several plugins offers and starts in a scope whose marketplace does not have a member

**Status:** fixed: requires human verification
**Commit:** 57578330d
**Files modified:** `batch.ts`, `batch.test.ts`, `install-many.feature`

**Applied fix:** The form offers the scopes that every checked plugin permits. When no scope fits all, the old rule holds, and the result names each plugin that did not fit. `04-CASES.md` has the difference from the prototype.

**Test that failed before:** three unit tests. In the new scenario U22-lacks the form offered both scopes.

**A changed test:** The case "User when User holds only one of them" of "TUI-S78" expected the old rule. It now expects Project, because User already has one of the plugins.

### WR-02: "Selected plugins" can show another offer than the one that the batch installs

**Status:** fixed: requires human verification
**Commit:** 6b305105f
**Files modified:** `plugin-browser.ts`, `retry.ts`, `plugin-browser.test.ts`, `install-many.feature`

**Applied fix:** The list keeps its form, not a copy of the offers. Its rows and the pages behind them come from the scope that the form has at that moment.

**Test that failed before:** the row said `○ app@tools` in place of `⊖ app@tools`, in a unit test and in the new scenario U23-scoped.

### WR-03: Retry keeps the consent to Partial when the omissions changed

**Status:** fixed: requires human verification
**Commits:** b1b38b145, 3cd89cc57 (the row during the read)
**Files modified:** `batch.ts`, `info-rows.ts`, `plugin-browser.ts`, their unit tests, `retry.feature`

**Applied fix:** Before the first command of a batch, the browser reads what Partial leaves out of each plugin that gets `--partial`. `Retry` reads it again. The last plugin that is left opens its form when the two differ or when one of them could not be read. One of several runs without `--partial`, ends as `Needs Partial` and stays checked. When nothing changed, `Retry` asks nothing.

**Test that failed before:** 6 unit tests. In the new scenario V6-more `Retry` ran `install app@tools --scope project --partial` and left out a second hook that no page had named.

**The second commit:** The final checks found that the row said `Installing 2 plugins…   Cancel ^X` during the new read. No other operation has a row of this form, and the harness read the screen too early in U8-partial and U11-known. The row now says `Installing app@tools: 0 of 2 done   Cancel ^X` from the start. The harness did not change.

### WR-04: The first attempt sends `--partial` for a plugin that its source does not show

**Status:** fixed: requires human verification
**Commit:** 92b028745
**Files modified:** `batch.ts`, `batch.test.ts`, `install-many.feature`

**Applied fix:** A plugin that its source does not show gets no `--partial`, as a remote one gets none.

**Test that failed before:** a new unit test. In the new scenario U24-nofit the message showed `--partial` for the plugin that User does not have.

### IN-01: An explicit install by another Pi can be reported as "needs Partial"

**Status:** fixed: requires human verification
**Commit:** 68f6096b5
**Files modified:** `browse.ts`, `browse.test.ts`

**The proposal:** It keeps the result of a `skipped` row. That row comes only when the other Pi wrote the other configuration file. In the usual case both write the same file, and the command then answers with the same `failed` row as for a dependency that needs Partial.

**Applied fix:** After such a row the browser reads the record again. Only a record that is still a dependency needs Partial. If the record cannot be read, the result of the command stays.

**Test that failed before:** three unit cases said `alpha needs Partial.` There is no scenario, because the terminal harness cannot change a record between the check and the command.

### IN-02: A change that only the hidden part of a source shows does not count as a new source

**Status:** fixed: requires human verification
**Commit:** acc4259e2
**Files modified:** `batch.ts`, `browser-session.ts`, `plugin-browser.ts`, `browse.ts`, their unit tests and four more test files with a marketplace fixture, `retry.feature`, `tui-case-proof.mjs`

**Applied fix:** Each marketplace has a SHA-256 hash of its whole source, and only this hash is compared. It replaces the table that kept the source itself. The screen keeps the masked text. Nothing shows or logs the hash or the source.

**Test that failed before:** a new test of the browse command. In the new scenario V7-hidden `Retry` installed from the changed source without a question. Both tests also check that neither value gets out.

## Verification

All checks ran in the main working tree of branch `features/tui`, at commit 3cd89cc57. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `batch.ts`, `browser-session.ts`, `info-rows.ts`, `plugin-browser.ts`, `retry.ts` and `browse.ts` | exit 0 for each pair, 100% |
| `npm run test:modules` | exit 0 |
| `tui-scenarios.mjs` | exit 0, 202 of 202 |
| `tui-compare.mjs --self-test` | exit 0, 41 of 41 |
| `npm run test:tui` | exit 0, 2 of 2 |
| Cucumber adapter, `install`, `install-many`, `install-partial`, `install-scope`, `install-results`, `selection`, `retry`, `messages` and `reload-now` | exit 0, 109 of 109 scenarios, 2,448 steps |
| The same features under the built-in MCP | exit 0, 15 of 15 scenarios, 326 steps |
| `tui-compare.mjs --case`, the 105 cases of these features at the default size and 60 by 20 | exit 0, 210 of 210 cells, 3,303 steps |
| The same for the eight new cases at the other sizes and themes | exit 0, 112 of 112 cells, 1,440 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0. The ledger has 290 adapter rows and 19 builtin rows |

`npm run check` and the full evidence did not run on these commits. The full evidence in `04-CASES.md` is older than these fixes.

New totals: 202 shared scenarios on the prototype, 290 scenarios of the adapter profile, 278 comparison cases, 4,458 cells and 309 ledger rows (290 adapter and 19 builtin). `selection.steps.ts` has a new import and one new step at its end. The ledger is up to date with the line numbers.

## Decisions to revisit

- A checked plugin that is already installed in User now takes User away as a scope for the whole batch. The alternative is to offer User and to skip that plugin with a word. That needs a new kind of result.
- When no scope fits every checked plugin, both scopes stay, and the result names what failed. The alternative is to mark in `Selected plugins` what the scope does not have.
- The read after a stop waits two seconds at most. On a very slow disk the result then says `Not started` for a dependency that is installed. A longer limit delays the result.
- A stopped batch that only brought a dependency keeps `⊘` and `Retry`. The alternative is `✓` without `Retry`, and the user must then find another way to make the plugin explicit.
- A dependency that was remote before the first attempt asks again on `Retry`, because its version and status are new.
- With Partial, a batch reads Info of each affected plugin before the first command. This costs one local read for each plugin. The alternative is to compare only status and version, which was WR-03.

---

_Fixed: 2026-12-26T11:37:42Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
