---
phase: 04-compatibility-and-batch-installs
fixed_at: 2026-12-26T14:11:37Z
review_path: .planning/phases/04-compatibility-and-batch-installs/04-REVIEW-3.md
iteration: 3
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 4: Third Code Review Fix Report

**Fixed at:** 2026-12-26T14:11:37Z
**Source review:** [04-REVIEW-3.md](04-REVIEW-3.md)
**Iteration:** 3

**Summary:**

- Findings in scope: 5, and the points T-04-26, N1, N2 and N3 of the security audit
- Fixed: 5. IN-05 is fixed for an enabled dependency and accepted for the rest
- Skipped: 0
- Audit: T-04-26, N1 and N2 are fixed, N3 is accepted

The changes are in logic, so a person must confirm the behavior.

## The rule

`Retry` has two kinds of member.

**A. An enabled dependency of the scope of the attempt.** Its install changes the record and the configuration and no file. `Retry` reads no Info for it, compares nothing and opens no form. It passes `--partial` exactly when the installed copy is partial. `promotionOf` in `batch.ts` builds this command. Right before it, `checkTarget` in `browse.ts` checks that the plugin is still an enabled dependency. If not, no command runs.

**B. Every other member, also a disabled dependency.** Its install copies the files of the current offer. `isSameOffer` must hold for every member of this kind, or none of them keeps `--partial`. None keeps it either while a plugin of the first attempt still needs Partial and is not installed.

I first checked kind A on the real install command, in 36 combinations: both scopes; a copy that is whole, omits a hook or lacks an option; an offer that is the same, is newer with more omissions and a missing dependency, or is gone; with and without `--partial`. A whole copy becomes explicit with and without the flag. A partial copy does so exactly with the flag. Each success changed only `provenance` in `state.json` and the declaration in `claude-plugins.json`. Six of the cases are now tests in `install-flow-ledger.test.ts`.

The rule took out the exception of `checkConsent` for a whole member and the guess that an undeclared plugin is a dependency. The record now says it.

## Fixed Issues

### CR-05: The form of a changed dependency shows an offer that Install does not install

**Status:** fixed: requires human verification
**Commit:** a48252829
**Files modified:** `batch.ts`, `retry.ts`, `plugin-browser.ts`, `browser-session.ts`, `browse.ts`, their unit tests, `retry.feature`, `install-many.feature`

**For the user:** `Retry` makes the dependency explicit without a question. When its source can have a newer version, the result says `✓ Installed lib. It stays at version 1.0.0.`

**Test that failed before:** V9-user and V9-project opened the form of version 2.0.0. They now check the version of the record and the files on disk. Unit tests for both scopes and five tests of `browse.test.ts` failed too, three of them because the command ran after the dependency was gone, disabled or explicit.

### WR-08: Retry of several dependencies repeats a failure without end when one of them became complete

**Status:** fixed: requires human verification
**Commit:** a48252829

**Applied fix:** `--partial` follows the installed copy, so the command succeeds.

**Test that failed before:** "reads and asks nothing about a dependency that is in part whose offer has no omissions", in both scopes.

### WR-09: Retry brings in a plugin without the consent that its message has just asked for

**Status:** fixed: requires human verification
**Commit:** a48252829

**For the user:** With one plugin left, its form opens and asks for Partial. With several, those that need Partial stay checked, and the others run without it. When one of these fails because of its dependency, the message names the dependency and the reason. All stay checked, so `Selected plugins` gives a way on.

**The first attempt:** The same now holds there. When a plugin turns out to need Partial, a later plugin with dependencies loses the flag. A plugin that Info shows without dependencies keeps it, because it brings nothing in. This keeps the decision of U11-known.

**Test that failed before:** V14-open installed `app` with `--partial`, V15-others brought in `zed`, and U26-held brought in `fan`. Unit tests failed for both scopes, with one and with several left.

### T-04-26: A new version of a whole plugin keeps the consent of the others

**Status:** fixed: requires human verification
**Commit:** a48252829

**Applied fix:** `checkConsent` has no exception any more. The unit test that expected the opposite now expects the loss of the flag.

**Test that failed before:** V13-version said `✓ Installed 2 plugins.` in place of `✓ Installed kit. Needs Partial: app.` Unit tests failed for another version, dependency, content and omission, in both scopes.

### N2: A declared plugin that the batch brought in is called "Already installed"

**Status:** fixed
**Commit:** a48252829

**Test that failed before:** V16-declared never showed `Installed as a dependency: lib.` Two unit tests failed.

### IN-04: A read that never ends before the first command blocks every operation

**Status:** fixed
**Commit:** fa5134bc3

**Applied fix:** Cancel and closing the browser end the wait. Every member is then `Not started`.

**Test that failed before:** The two unit tests "ends a batch while a read of its plugins hangs" never ended on the old code. No scenario covers it, because Info reads local files and the harness cannot hold such a read.

### N1: Retry does not notice that a plugin no longer installs disabled

**Status:** fixed
**Commit:** 053b1c608

**Applied fix:** The filter was there because each scope has a configuration that can overrule the line. It now applies only when the two offers come from different scopes. In the same scope a change of the line asks again.

**Test that failed before:** Two unit tests, for the line that went away and for the line that is new.

### IN-05: "The offer changed" can stand over an offer that did not change

**Status:** fixed for an enabled dependency (a48252829), accepted for the rest

Nothing is compared for an enabled dependency, so the first case is gone for it. The rest is accepted. The other text would need its own rule, for a plugin that is `remote` again after it was known. `Retry` asks once too often there, and it never installs something without a question.

## Every kind of member

The rule makes no difference between the scopes. The unit tests of a dependency, of a loss of the consent (T-04-26) and of a plugin that waits for Partial (WR-09) run in both. The other rows have one scope. "Unit" names a test of `plugin-browser.test.ts` when no file stands there.

### A. An enabled dependency

| Copy | Offer now | First attempt | Left | Retry | Tests |
| --- | --- | --- | --- | --- | --- |
| Whole | Same | Without Partial | One | Explicit | V8-user, V8-project |
| Whole | Newer version | Without Partial | One | Explicit, and the result names the version | V9-user, V9-project |
| Whole | New content, omissions | With and without | One | Explicit, without `--partial` | Unit "reads and asks nothing about a dependency that is whole whose offer has …" |
| Partial | Same | With | One and several | Explicit, with `--partial` | U25-late, V10-parts, unit "makes a dependency in part explicit", "makes two dependencies in part explicit" |
| Partial | More omissions, none, cannot be read | With | One | Explicit, with `--partial` | Unit "reads and asks nothing about a dependency that is in part whose offer has …" |
| Whole | Same, newer version | Without | Several | Explicit, and each line names the version | `browse.test.ts` "Retry makes dependencies explicit while their source has …" |
| Partial | Any | With | With a member of kind B that lost the consent | Keeps `--partial`; the other one loses it | `batch.test.ts` "an enabled dependency in part becomes explicit …" |
| Any | No catalog entry | Any | One | The command installs nothing new | `install-flow-ledger.test.ts` "D-04-07: promoting a … dependency …" |
| Gone, disabled or explicit before its command | Any | Any | Several | No command | `browse.test.ts` "Retry runs no command for a dependency that is …" |
| Declared, not installed before the batch | Same | Without | One | Named as a dependency, then explicit | V16-declared |

### B. Every other member

| Member | Offer now | Consent | Left | Retry | Tests |
| --- | --- | --- | --- | --- | --- |
| Whole | Same | None | One and several | Installs | V1-again, V2-rest |
| Partial | Same | Given | One and several | Installs with `--partial` | Unit "the last plugin leaves out … and asks only if it must", "Retry keeps the consent to Partial while it covers the same" |
| Partial | More, fewer or other omissions | Given | One | Opens its form | V6-more, unit "the last plugin asks again when …" |
| Partial | More, fewer or other omissions | Given | Several | None gets `--partial`. Those that need it stay checked | V11-option, unit "none of several installs in part when …" |
| Whole | Another version, dependency or content, or omissions | Given for another one | Several | Runs without the flag, and the others lose it | V13-version, unit "a whole plugin with … takes the consent of the others" |
| Whole | Another version or content | None | One | Opens its form | V7-hidden, unit "another … of the last plugin opens its form" |
| Any | Cannot be read | Given | Several | None gets `--partial` | `batch.test.ts`, unit "an answer that says nothing twice keeps no consent" |
| Partial | Same, but another plugin still needs Partial | Given | One | Opens its form with Partial off | V14-open, unit "while another plugin waits for Partial, Retry asks …" |
| Whole | Same, but another plugin still needs Partial | Given | One | Runs without the flag | Unit "while another plugin waits for Partial, Retry runs …" |
| Both | Same, but another plugin still needs Partial | Given | Several | The whole one runs without the flag. The other one stays checked | V15-others, unit "none of several gets it" |
| Both | Same, and the scope has that plugin by now | Given | One | Installs with `--partial` | Unit "the consent counts again once the scope has the plugin that waited" |
| Disabled dependency | Changed | None | One | Opens its form in its scope alone | V12-off, unit "asks about a changed disabled dependency in the chosen scope alone" |
| Disabled dependencies | Need a new consent | Gone | Several | The form of the first one | Unit "disabled dependencies that all need a new consent get the form of the first one" |

### Inside the first attempt

| Later member | An earlier one needs Partial | Result | Tests |
| --- | --- | --- | --- |
| Whole, with dependencies | Yes | Runs without the flag | U26-held, `batch.test.ts` |
| Needs Partial, with dependencies | Yes | `Needs Partial`, no command | `batch.test.ts` |
| Nobody could read it | Yes | `Needs Partial`, no command | `batch.test.ts` |
| Needs Partial, no dependencies | Yes | Keeps the consent | `batch.test.ts`; U11-known has the other order |

## Accepted

- **N3:** A change between the last read of the lists and the press is not noticed.
- **T-04-21:** A plugin that ran before the remote one can bring it in with omissions that nobody knew (U25-late). The same holds for a dependency that is not checked. The result names the loss.
- **IN-05:** the rest, as above.

## Verification

All checks ran in the main working tree of branch `features/tui`. No separate worktree was used. The terminal checks ran at 276448298, after the last change of code.

| Check | Result |
| --- | --- |
| Direct coverage of `batch.ts`, `browser-session.ts`, `plugin-browser.ts`, `retry.ts` and `browse.ts` | exit 0, 100% |
| `npm run test:modules` | exit 0. Its reporter prints no count when all pass |
| `browse.test.ts` by hand before the last code commit | exit 0 |
| `tui-scenarios.mjs` | exit 0, 202 of 202 |
| `tui-compare.mjs --self-test` | exit 0, 41 of 41 |
| `npm run test:tui` | exit 0, 2 of 2 |
| Cucumber adapter, `install`, `install-many`, `install-partial`, `install-scope`, `install-results`, `selection`, `retry`, `messages` and `reload-now` | exit 0, 122 of 122 scenarios, 2,725 steps |
| The same features under the built-in MCP | exit 0, 15 of 15 scenarios, 326 steps |
| `tui-compare.mjs --case`, the 122 cases of these features at the default size and 60 by 20 | exit 0, 244 of 244 cells, 3,791 steps |
| The same for the nine new or changed cases at the other sizes and themes | exit 0, 126 of 126 cells, 1,522 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |
| The nine new or changed scenarios against the code of 84902f354 | each one fails, for the reason above |

`npm run check` and the full evidence did not run on these commits.

New totals: 202 shared scenarios on the prototype, 303 scenarios of the adapter profile, 291 comparison cases, 4,666 cells and 322 ledger rows (303 adapter and 19 builtin). V9-user and V9-project replace V9-scope. New are V12-off, V13-version, V14-open, V15-others, V16-declared and U26-held. U25-late changed. No step file changed. `tui-case-proof.mjs` has the new fault `newer version`, and `lost names` covers `Needs Partial: …` too. No rule of the comparison changed.

**A mistake of mine:** Two commits ran at the same time. The six tests of `install-flow-ledger.test.ts` therefore stand in fa5134bc3, whose message names only Cancel. No content was lost, and I did not rewrite the history.

## Decisions to revisit

- The result says `It stays at version …` for every partial copy, also when its source did not change. The list hides whether a partial copy has a newer version. The alternative is one read of Info after the install.
- A plugin without a version gets no such note, because its version is only a hash. The alternative is a sentence without a number.
- In the first attempt a plugin without dependencies keeps Partial after another one turned out to need it. `Retry` takes it from all. The alternative for the first attempt is to take it from all too. That changes the decision of U11-known.
- After a loss of the flag a plugin can fail only because of its dependency (U26-held, V15-others). The alternative is to not start it at all. Then the message could not name the reason.
- When another Pi made the last failed plugin explicit, the message offers no `Retry` any more, because nothing is left to install.
- The counter `1 of 3 done` can count a plugin that later loses Partial and does not run.
- The rest of IN-05: a plugin that is `remote` again asks with `The offer changed.` The alternative is `Cannot compare the offer. Check it again.`

**Outside this change:** An install that makes a disabled dependency explicit copies the current files but keeps the old version in the record, and it takes Partial from the record. The typed command does the same. I did not change it.

---

_Fixed: 2026-12-26T14:11:37Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
