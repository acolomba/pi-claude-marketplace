---
phase: 04-compatibility-and-batch-installs
fixed_at: 2026-12-26T12:59:56Z
review_path: .planning/phases/04-compatibility-and-batch-installs/04-REVIEW-2.md
iteration: 2
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 4: Second Code Review Fix Report

**Fixed at:** 2026-12-26T12:59:56Z
**Source review:** [04-REVIEW-2.md](04-REVIEW-2.md)
**Iteration:** 2

**Summary:**

- Findings in scope: 5
- Fixed: 5
- Skipped: 0

All five findings were right. CR-04, WR-05, WR-06 and WR-07 had one cause, so one commit fixes them. The changes are in logic, so a person must confirm the behavior.

## The one rule

`Retry` compared a version of a list, a status of a list and some omissions, each in another function. A list shows the installed version of a plugin that came in as a dependency, so the plugin looked changed. A list also has no version for a plugin that declares none.

Now a batch reads Info of each plugin once, before its first command, and the message keeps the answer. `Retry` reads Info again. `isSameOffer` in `retry.ts` compares the two for one plugin and for several. Info reads an offer without regard to what is installed, and it names every omission that the form shows. An offer that nobody could read is never the same. `checkConsent` in `batch.ts` uses this rule for the consent of a batch.

This took out seven functions of `batch.ts` and `info-rows.ts`, and the type `SeenOffer`.

## Fixed Issues

### CR-04: Retry of a dependency that came in before a stop goes to the other scope

**Status:** fixed: requires human verification
**Commit:** c7ff4add9
**Files modified:** `batch.ts`, `retry.ts`, `plugin-browser.ts`, `browser-session.ts`, their unit tests, `retry.feature`, `install-many.feature`

**Applied fix:** A dependency that did not change installs without a question. When it changed, its form has only the scope that has it. The page of a dependency still offers an install into the other scope, and a new test covers this for both scopes.

**Test that failed before:** The scenario "Retry asks nothing about a dependency that did not change" (V8-user, V8-project), with the marketplace in User and no version. For User the form had `Scope: Project (this repository)`, and for Project it had `Scope: User (all projects)`. Six unit tests failed too, three for each scope. V9-scope has a dependency with new content. The old code installed it without a question.

**A remote plugin:** The finding also holds for one. In U21-joined `lib` is remote, and `Retry` now makes it explicit without a question. The scenario expected the question before, so two of its steps went away.

### WR-05: Retry drops the consent to Partial for two or more dependencies and leaves no next step

**Status:** fixed: requires human verification
**Commit:** c7ff4add9

**Applied fix:** The consent stays while the omissions are the same. `See Selected plugins.` stands only while every named plugin is still checked. When a consent is gone and no plugin can run, `Retry` opens the form of the first dependency.

**Test that failed before:** V10-parts said `⊘ Needs Partial: kit, lib. See Selected plugins.` in place of `✓ Installed 2 plugins in Project scope.`

### WR-06: Retry says "Needs Partial" for a plugin that it just installed

**Status:** fixed: requires human verification
**Commit:** c7ff4add9

**Applied fix:** The read after a run now also covers a plugin that needs Partial. The message names it as installed and keeps the line that it needs Partial. For T-04-26, `Retry` drops `--partial` for every plugin when the omissions of one changed or cannot be compared. So no plugin can bring in another one that lost its consent.

**Test that failed before:** U25-late, a first attempt, gave no word that `fan` is installed. A unit test has the case of the review, where `Retry` ran `install app@tools --partial` and brought in the changed `lib`.

### WR-07: Retry does not notice that Partial now leaves more options without a value

**Status:** fixed: requires human verification
**Commit:** c7ff4add9

**Applied fix:** The comparison has the notes of Info, which name each option without a value.

**Test that failed before:** V11-option said `✓ Installed 2 plugins.` after `kit` got a second option without a value. Unit tests have the change from one name to two, from two to one and to another name, for the last plugin and for several.

### IN-03: `memberEntries` has two doc comments

**Status:** fixed
**Commit:** 0c5de8074

**Applied fix:** One comment is left. No test can show a comment.

## Every end of a member

I went through every way in which a member can end. The scope makes no difference to the text, except that a result names the scope where it is not clear. `Retry` always acts in the scope and the configuration of the first attempt. The unit tests run dependencies and changed offers in both scopes.

| End | The result says | Its check | Retry, one plugin left | Retry, several left |
| --- | --- | --- | --- | --- |
| Installed | `Installed app.` | Ends | Leaves it out | Leaves it out |
| Already installed | `Already installed: app.` | Ends when the batch installed another one. Otherwise it stays, because the other scope can still take the plugin | Leaves it out | Leaves it out |
| Came in as a dependency | `Installed as a dependency: app.` When its own install failed or needs Partial, its line in the message says that too | Ends | Makes it explicit. When the offer changed or needs a new consent, it opens its form in this scope | Makes each one explicit. When none can run, it opens the form of the first dependency |
| Needs Partial, not installed | `Needs Partial: app.` | Stays | Not offered. The form asks for the consent | Not offered |
| Unavailable | `Unavailable: app.` | Ends | Not offered | Not offered |
| Failed, not installed | `Failed: app.`, with the reason in the message | Stays | Repeats it. When the offer changed, it opens the form in this scope | Repeats it, without Partial when the consent is gone |
| Not started, not installed | `Not started: app.` | Stays | As for a failure | As for a failure |

This review found two more contradictions. Both are fixed in c7ff4add9:

- A plugin whose own install failed, and that a later one brought in, was only called `Failed`. It is now named as a dependency, and the message keeps the reason. A single install that fails for a dependency ends with `It is installed as a dependency.` Three unit tests failed before.
- `Retry` of several kept Partial when one plugin left out nothing any more, or when nobody had read it before. Two unit tests failed before.

A known limit stays (T-04-21). A dependency that is not checked can lose parts that no form shows before the install. The same holds for a checked remote plugin whose omissions nobody knows at the first attempt (U25). The result names the loss.

## Verification

All checks ran in the main working tree of branch `features/tui`. No separate worktree was used.

| Check | Result |
| --- | --- |
| Direct coverage of `batch.ts`, `browser-session.ts`, `info-rows.ts`, `plugin-browser.ts` and `retry.ts` | exit 0, 100% |
| `npm run test:modules` | exit 0. Its reporter prints no count when all pass |
| `tui-scenarios.mjs` | exit 0, 202 of 202 |
| `tui-compare.mjs --self-test` | exit 0, 41 of 41 |
| `npm run test:tui` | exit 0, 2 of 2 |
| Cucumber adapter, `install`, `install-many`, `install-partial`, `install-scope`, `install-results`, `selection`, `retry`, `messages` and `reload-now` | exit 0, 115 of 115 scenarios, 2,571 steps |
| The same features under the built-in MCP | exit 0, 15 of 15 scenarios, 326 steps |
| `tui-compare.mjs --case`, the 115 cases of these features at the default size and 60 by 20 | exit 0, 230 of 230 cells, 3,589 steps |
| The same for the six new cases at the other sizes and themes | exit 0, 84 of 84 cells, 1,066 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |
| The new scenarios against the code of 2c6728c4f | each one fails, for the reason above |
| `plugin-browser.test.ts` against the code of 2c6728c4f | 27 tests fail |

The terminal checks ran at c7ff4add9. The later commit 767838d39 changes only `browse.test.ts`. At c7ff4add9 eight tests of that file failed, because their Info stub refused the read that a batch now makes. They now name the reads. The hook of that commit does not run this file, and `npm run test:modules` found it.

`npm run check` and the full evidence did not run on these commits.

New totals: 202 shared scenarios on the prototype, 296 scenarios of the adapter profile, 284 comparison cases, 4,554 cells and 315 ledger rows (296 adapter and 19 builtin). The six new cases are U25-late, V8-user, V8-project, V9-scope, V10-parts and V11-option. No step file changed. `tui-case-proof.mjs` has one new fault, `false success`. No rule of the comparison changed.

## Decisions to revisit

- `Retry` drops Partial for the whole batch when the omissions of one plugin changed or cannot be compared. The alternative is to drop it only for this plugin. Then another one with `--partial` could bring it in with the new omissions (T-04-26). The cost is that the user must give the consent again for plugins that did not change.
- A batch reads Info of each plugin before the first command, also without Partial. This costs one local read for each plugin. The alternative is to read only with Partial. Then a plugin without a version has nothing to compare.
- For the last plugin any change of Info asks again, also a new description. The alternative is a list of fields that count. A field that a later release adds could then be missed.
- For several plugins a change that touches no omission installs without a question, because several plugins have no form for one offer. The alternative is to open the form of each changed plugin.
- When several are left and none can run, `Retry` opens the form of the first dependency only. The message still offers `Retry` for the others. The alternative is one form for all dependencies, which needs a new page.
- While `Retry` of several plugins reads, the page says `Working…`. Esc stops it before any command, and there is no Cancel row. The alternative is a row with progress, as in a first attempt.

---

_Fixed: 2026-12-26T12:59:56Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
