---
phase: 04-compatibility-and-batch-installs
fixed_at: 2026-12-26T15:39:44Z
review_path: .planning/phases/04-compatibility-and-batch-installs/04-REVIEW-4.md
iteration: 4
findings_in_scope: 3
fixed: 2
skipped: 1
status: partial
---

# Phase 4: Fourth Code Review Fix Report

**Fixed at:** 2026-12-26T15:39:44Z
**Source review:** [04-REVIEW-4.md](04-REVIEW-4.md)
**Iteration:** 4

**Summary:**

- Findings in scope: 3, and the gaps A, B, C, N4, N5 and N6 of the security audit. Gaps A and B are WR-10
- Fixed: WR-10 and IN-06
- Skipped: IN-07, which is accepted
- Audit: A, B, C, N4 and N5 are fixed. N6 and N3 are accepted

The changes are in logic, so a person must confirm the behavior.

## The rule

The rule of [04-REVIEW-FIX-3.md](04-REVIEW-FIX-3.md) stays. Three things change.

**The first attempt.** After one plugin turned out to need Partial, a later one keeps the flag only when it brings nothing in. `bringsNothingIn` in `batch.ts` is true only for a row that is `available` or `partially-available`, that has all parts of the plugin, and that names no dependency. Every other row is unknown, so its plugin loses the flag.

**An enabled dependency.** It still becomes explicit without a question, and its flag follows its copy. But its offer now counts for the consent of the others. A command for another plugin can still update it.

**The choice of the user.** The flag of a command that makes a dependency explicit comes from the installed copy. So the session now also keeps what the user chose. When the dependency is gone, `ownInstall` in `batch.ts` takes that choice, and the form asks.

## Fixed Issues

### WR-10, gaps A and B: Info names no dependencies of a plugin that installs in part

**Status:** fixed: requires human verification
**Commits:** a5512cff4, 334c87904
**Files modified:** `info.ts`, `batch.ts`, their unit tests, `browse.test.ts`, `info.feature`, `install-many.feature`, `retry.feature`, the scripts of the comparison, `docs/output-catalog.md`

**For the user:** The typed `info` and the page **Info** show the line `dependencies:` for a plugin that installs in part, as for a whole one. An unavailable plugin still shows none. A batch and `Retry` no longer bring a plugin in with `--partial` that has no consent.

**No decision against it:** I searched the planning files, the documents and the tests. No decision leaves the line out. D-PL3-06 is about the status of a dependent, which is another matter.

**Other users of these rows:** The JSON output takes the line from the same row, and its schema already allows it. The two tools for the model do not read Info. No picture of the catalog shows such a row with dependencies, so I added one sentence to its text. The form of an install shows no line for dependencies, for any plugin.

**Tests that failed before:** U26-part installed `kit` and brought `fan` in. V17-needs said `✓ Installed 2 plugins.` The new scenario of `info.feature` had no `plugin dependencies`. Two tests of `info.test.ts` failed, for a folder and for a downloaded repository. `browse.test.ts` failed in both scopes; it now reads the rows of the real Info. Two rows of `batch.test.ts` failed.

### Gap C: An enabled dependency with a changed offer leaves the consent of the others

**Status:** fixed: requires human verification
**Commit:** 7eaf75eb9
**Files modified:** `batch.ts`, `browser-session.ts`, `plugin-browser.ts`, their unit tests, `browse.test.ts`, `retry.feature`, the scripts of the comparison

**For the user:** The dependency becomes explicit without a question. The other plugins that need Partial ask again when the offer of the dependency changed or cannot be read.

**Test that failed before:** V18-newer said `✓ Installed 2 plugins.` in place of `✓ Installed lib. Needs Partial: kit.` In both scopes the unit tests failed for a new version, an offer that cannot be read, a plugin that was `remote`, and a change after another failure.

### IN-06: Cancel during the first reads loses the consent

**Status:** fixed: requires human verification
**Commit:** c3e44e5d5
**Files modified:** `plugin-browser.ts` and its unit test

**For the user:** `Retry` after an early Ctrl+X no longer asks for Partial again. A stopped batch waits up to two seconds for the reads, as it does for the lists. No command starts after Cancel.

**Test that failed before:** "Retry keeps the consent of a batch that Cancel stopped while it read". The two tests of a read that never ends now expect the end after two seconds.

### N4: The form of a dependency that is gone has Partial on without a choice of the user

**Status:** fixed: requires human verification
**Commit:** 7eaf75eb9

**Test that failed before:** "a dependency in part that is gone opens its form without Partial", in both scopes. A second test keeps Partial on when the user had checked it.

### N5: The result does not say that the explicit copy lacks parts

**Status:** fixed
**Commit:** 7eaf75eb9

**For the user:** The result says `✓ Installed fan. It stays partially installed at version 1.0.0.` Without a version it says `It stays partially installed.`

**Test that failed before:** U25-late, and two tests of `browse.test.ts`.

## Every kind of member

These tables replace those of 04-REVIEW-FIX-3.md. "Unit" names a test of `plugin-browser.test.ts` when no file stands there.

### A. An enabled dependency

| Copy | Offer now | First attempt | Left | Retry | Tests |
| --- | --- | --- | --- | --- | --- |
| Whole | Same | Without Partial | One | Explicit | V8-user, V8-project |
| Whole | Newer version | Without Partial | One | Explicit, and the result names the version | V9-user, V9-project |
| Whole | New content, omissions | With and without | One | Explicit, without `--partial` | Unit "reads and asks nothing about a dependency that is whole whose offer has …" |
| Partial | Same | With | One and several | Explicit, with `--partial`, and the result says that it stays partially installed | U25-late, V10-parts, unit "makes a dependency in part explicit", "makes two dependencies in part explicit" |
| Partial | More omissions, none, cannot be read | With | One | Explicit, with `--partial` | Unit "reads and asks nothing about a dependency that is in part whose offer has …" |
| Whole | Same, newer version | Without | Several | Explicit, and each line names the version | `browse.test.ts` "Retry makes dependencies explicit while their source has …" |
| Partial | Same | With | With a member of kind B whose offer is the same | Explicit, with `--partial`. The other one keeps it too | Unit "offers the same in part keeps the consent of the others" |
| Whole | Same | With | With a member of kind B whose offer is the same | Explicit, without `--partial`. The other one keeps it | Unit "offers the same keeps the consent of the others" |
| Any | Changed, or cannot be read | With | With a member of kind B | Explicit, and the flag follows the copy. The other one loses it | V18-newer, unit "got a new version with omissions takes …", "cannot be read takes …" |
| Partial, `remote` before the first attempt | Leaves something out | With | With a member of kind B | Explicit, with `--partial`. The other one loses it | Unit "was remote and omits parts takes …" |
| Partial | Same | With | With a member of kind B that lost the consent for another reason | Keeps `--partial`; the other one loses it | `batch.test.ts` "keeps its own Partial while a plugin waits for a consent …" |
| Gone after an attempt to make it explicit | Any | With and without | One | Its form opens. Partial is on only when the user had checked it | Unit "a dependency in part that is gone opens its form …" |
| Gone after an attempt to make it explicit | Any | Without | Several | None gets `--partial` | Unit "none of several dependencies in part that are gone gets Partial" |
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
| Partial | Same version, new dependency | Given | One and several | One: opens its form. Several: none gets `--partial` | V17-needs |
| Partial | Same, after a Cancel during the first reads | Given | One and several | Installs with `--partial` when the reads ended within two seconds | Unit "Retry keeps the consent of a batch that Cancel stopped while it read" |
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
| Needs Partial, with dependencies | Yes | `Needs Partial`, no command | U26-part, `batch.test.ts`, `browse.test.ts` with the real Info in both scopes |
| Needs Partial, but its row does not have all parts | Yes | `Needs Partial`, no command | `batch.test.ts` |
| `remote` with the flag, which only `Retry` can give | Yes | Runs without the flag | `batch.test.ts` |
| Nobody could read it | Yes | `Needs Partial`, no command | `batch.test.ts` |
| Whole or needs Partial, read whole, no dependencies | Yes | Keeps the consent | `batch.test.ts`, `browse.test.ts` with the real Info in both scopes; U11-known has the other order |

## Accepted

- **IN-07:** A marketplace folder that never answers still blocks every operation after Cancel, because the browser then reads the lists of the same folder without a limit. The fix of IN-04 covers only the reads of Info.
- **N6:** Another Pi can remove the dependency between the last check and the lock. Then the command installs the present offer. Other commands have the same short gap.
- **N3:** A change between the last read of the lists and the press is not noticed.
- **T-04-21:** `04-CASES.md` has the text that the audit proposed.
- **T-04-25:** An enabled dependency is an exception. A different source of its marketplace does not stop it, because only its record and its declaration change.

## Verification

All checks ran in the main working tree of branch `features/tui`. No separate worktree was used. The unit tests, the coverage, Cucumber and the comparison of screens ran at 41fa10823. The run on the pin, the self-test, `test:tui` and the two audits ran at 7eaf75eb9. The commit between them changes one unit test and nothing else.

| Check | Result |
| --- | --- |
| Direct coverage of `batch.ts`, `browser-session.ts`, `plugin-browser.ts`, `browse.ts` and `info.ts` | exit 0 for each, 100% |
| `npm run test:modules` | exit 1 at 7eaf75eb9, for the order of two reads (see below). exit 0 at 41fa10823 |
| `browse.test.ts` by hand, alone on each commit after the first one, and three more times at the end | exit 0 |
| `tui-scenarios.mjs` | exit 0, 202 of 202 |
| `tui-compare.mjs --self-test` | exit 0, 41 of 41 |
| `npm run test:tui` | exit 0 |
| Cucumber adapter, `install`, `install-many`, `install-partial`, `install-scope`, `install-results`, `selection`, `retry`, `messages`, `reload-now` and `info` | exit 0, 142 of 142 scenarios, 2,952 steps |
| The same features under the built-in MCP | exit 0, 15 of 15 scenarios, 326 steps |
| Cucumber adapter, the 38 other features that name the typed `info` | exit 0, 947 of 947 scenarios, 12,040 steps |
| The same features under the built-in MCP | exit 0, 34 of 34 scenarios, 415 steps |
| `tui-compare.mjs --case`, the 125 cases of the nine browser features at the default size and 60 by 20 | exit 0, 250 of 250 cells, 3,887 steps |
| The same for U25-late, U26-part, V17-needs and V18-newer at the other sizes and themes | exit 0, 56 of 56 cells, 762 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | exit 0 and exit 0 |
| The four new or changed browser scenarios and the one of `info.feature` against the code of 5d89d1292 | each one fails, for the reason above |

`npm run check` and the full evidence did not run on these commits.

New totals: 202 shared scenarios on the prototype, 306 scenarios of the adapter profile, 294 comparison cases, 4,714 cells and 325 ledger rows (306 adapter and 19 builtin). New are U26-part, V17-needs and V18-newer. U25-late changed. No step file, no fault and no rule of the comparison changed. The comparison of the new cases ends before the point where only Pi goes on, and no frame of them shows a line for dependencies. So the reviewed difference for that line hides nothing here.

**Two mistakes of mine:**

- The commit of gap C and N4 failed in its hook, and the next commit had already begun. So 7eaf75eb9 holds gap C, N4 and N5, and its message names only N5. All its content was checked together. I did not rewrite the history.
- A test of 7eaf75eb9 expected the two reads of `Retry` in a fixed order. They run side by side, so the first run of `npm run test:modules` failed there. 41fa10823 corrects the test. The product was right.

## Decisions to revisit

- The typed `info` changed for a plugin that installs in part. The alternative keeps its text and counts every such plugin as unknown. Then gap B stays open.
- The row of an **installed** partial plugin was not touched. The alternative is the same line there.
- The form of an install names no dependencies, for any plugin. The alternative is the line of the page Info in the form too.
- `Retry` of several plugins now reads Info for an enabled dependency too, also when nobody needs Partial. The alternative reads it only when another plugin has the flag.
- A dependency that is gone after an attempt to make it explicit always asks. The alternative compares it with the first offer and installs without a question when nothing changed.
- When that dependency is gone and its marketplace has another source by then, `Retry` runs no command and says `The marketplace changed. Check the offer again.` The alternative opens the form.
- When only the dependency that was made explicit had a changed offer and one other plugin is left later, nothing compares that dependency any more. That is the accepted limit T-04-21.
- After a loss of the flag all plugins that need Partial ask, also those whose offer is the same. This stays as before.
- `It stays partially installed at version …` stands also when the source has nothing newer. The alternative is one read of Info after the install.
- A stopped batch waits two seconds at most, and then loses the consent of all its plugins, also of those that it could read. The alternative keeps each offer as soon as it is read.

---

_Fixed: 2026-12-26T15:39:44Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 4_
