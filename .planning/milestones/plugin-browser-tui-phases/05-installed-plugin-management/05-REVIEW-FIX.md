---
phase: 05-installed-plugin-management
fixed_at: 2026-12-27T15:33:03Z
review_path: .planning/phases/05-installed-plugin-management/05-REVIEW.md, .planning/phases/05-installed-plugin-management/05-REVIEW-2.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Source reviews:** [05-REVIEW.md](05-REVIEW.md) and [05-REVIEW-2.md](05-REVIEW-2.md). The base is `999924fd5`. All checks ran in the working tree of `features/tui`, not in a separate worktree.

All ten findings were right, and all ten are fixed. "Red" is the result of the new tests on the code before the fix, and "green" the result after it. The logic of each fix still needs a look by a person.

## The rule of consent

**What the command takes as shown (`shownOffer`) is exactly what the user could read before choosing, in the form or in the Info that it leads to.**

One function now says both. `shownOffer` in `edge/browser/info-rows.ts` gives the row whose omissions Info names. `updateRows` draws from that row, and `plugin-browser.ts` passes the same row to the command. The two came apart before because Info had conditions of its own about the version.

| Way in which the two could differ | Answer | Proof |
| --- | --- | --- |
| The offer has no version | Info names what it leaves out | U41-none, `info-rows.test.ts` |
| The offer has the installed version | The same | U41-same, `info-rows.test.ts` |
| An offer that needs no Partial (`available`, `remote`, `unavailable`) | The command gets no row, so each lost part counts as new. `unavailable` was passed before | `info-rows.test.ts`, and `plugin-browser.test.ts` "the command gets no offer when Info shows no omission of it" |
| A disabled plugin | Its page reads no offer. The form does, and its Info names the parts | U42-off, U38-disabled |
| A partially installed plugin that is up to date | Info does not repeat its omissions when the rows above have the same lines. If one line differs, it shows them all | `info-rows.test.ts` |
| A reason without a name | Info shows `⊘` and the reason. The check compares by the same reason | `info-rows.test.ts`, U38-grown |
| An option without a value | Info names the option, and the check compares the reason alone. **Another option without a value asks no new question.** No content is lost | Known limit, in 05-CASES.md |
| A hook entry that Pi reads leniently and that has no reason | Info does not show it, but the check has its key. It can only matter for an entry that is supported in both versions | Read in the code |
| A reason that a named hook or server hides in Info | The name is shown and compared | `omitted-parts.test.ts` |
| A second handler under an event and a matcher that Info named | **Not noticed** | Known limit, in 05-CASES.md |
| A part of MCP | Name and feature on both sides | U38-moved, in both MCP profiles |
| Parts that nobody could read | No row, so the command refuses and the form reads again | U38-unknown |
| Names that the browser cleans before it shows them | The check compares the raw names. At worst it asks again | Read in the code |
| The page shows the installed row and the form shows the offer | Consent starts at the form only, and its Info has the same facts as the form | `plugin-browser.test.ts` |
| The install form | It does not share this code. It compares the whole row of `info`, which is stricter | `batch.test.ts` |
| An update of several plugins | Partial agrees to whatever stays out. The form says so, and the result names it | By decision |
| Retry of one plugin | It takes the offer that the first form showed. A newer offer with more omissions refuses and opens a form | Y34-changed, Y36-needs |

## Findings

### CR-11: Partial drops parts that Info never showed, when the offer has no version or the installed one

**Status:** fixed: requires human verification. **Commit:** `9c6f7ec36`

- Red: 4 tests of `info-rows.test.ts` and 1 of `plugin-browser.test.ts` failed. In the reproductions Info named no omission, and the update still ended with `✓ Updated app. Omitted: unsupported hooks.`
- Green: both files pass, and so do U41-same and U41-none.
- The unit cases that held the fault in place now expect the omissions.

### WR-11: After a Retry of the last plugin, the form points to an Info that names nothing

**Status:** fixed: requires human verification. **Commit:** `1d773d259`

After both refusals the form reads the offer again, and Info opens with it. When the read fails, the form drops the older offer. I went through every end of `moveAgain`: a success and an error leave the form, a failed first read runs without a form, and a reinstall never needs Partial.

- Red: 3 unit tests failed. The scenario showed `Installed and offered: 1.0.0` instead of `Update available: 1.0.0 → 3.0.0`.
- Green: `plugin-browser.test.ts` and Y36-needs pass.

### WR-01: An update that an error ends hides the plugins that it already updated

**Status:** fixed: requires human verification. **Commit:** `371510721`

The events of the run name what moved: `Command failed unexpectedly. Already updated: app@tools. Reload Pi to use what changed.` The reload is due. The loop of a Retry says the same in the line of its plugin. A prune cannot end like this: it changes all under one lock, puts everything back after an error, and catches what comes later. The typed commands did not change.

- Red: 6 unit tests failed. The scenario showed `Command failed unexpectedly. See Messages.` and no reload.
- Green: `browse.test.ts` and B10-thrown pass.

### WR-02: A reinstall that an error ends asks for a reload that the browser does not offer

**Status:** fixed: requires human verification. **Commit:** `371510721`, together with WR-01, because both change the same function.

A reinstall has no events. So the reload is due after each such error, and the text says `Some plugins may be reinstalled already.`

- Red: 1 unit test failed, and the scenario had no reload notice.
- Green: `browse.test.ts` and B10-again pass.

### WR-12: A bulk result says that content was left out when only an option has no value

**Status:** fixed: requires human verification. **Commit:** `870d01ee7`

`lostParts` decides for update and reinstall, for the group and for the line in Messages. An option without a value stands in the line as `(options not set)`.

- Red: 3 unit tests failed. The scenario showed `✓ Reinstalled 1 plugin. Content left out: opt.`
- Green: `bulk-outcome.test.ts` and B11-option pass.

### WR-13: Info of a disabled plugin says that its installation is supported

**Status:** fixed: requires human verification. **Commit:** `9a077eb4f`

Only `installed`, `upgradable` and `partially-upgradable` give the sentence about the present installation. Every other status says `The offered version leaves out:`.

- Red: 4 unit tests failed. The scenario showed `The current installation is supported.` for a disabled plugin.
- Green: `info-rows.test.ts` and U42-off pass.

### WR-14: Enable of a partially installed plugin succeeds and reads as an error

**Status:** fixed: requires human verification. **Commit:** `9e7e70472`

`partially-installed` is a success of Enable: `Enabled app. Omitted: unsupported hooks.` The entries of Disable and Uninstall were right.

- Red: 2 unit tests failed. The scenario showed the raw row of the command with `⊘`.
- Green: `browse.test.ts` and E37-part pass.

### IN-11: A question with only Cancel still says how to choose

**Status:** fixed. **Commit:** `75103844c`

- Red: 2 unit tests failed. The scenario showed `Tab/←→ choose · Enter select · Esc back`.
- Green: `plugin-browser.test.ts` and N38-one pass.
- The driver of the scenarios knew a question by that hint. It now also knows one by its first word. My first version of that line was too wide, and the hook refused it with 5 failed tests of `plugin-picker.test.ts`.

### IN-12: A marketplace that is gone gives the raw text of the command

**Status:** fixed: requires human verification. **Commit:** `8ea044f50`

- Red: 2 unit tests failed. The scenario showed `A marketplace operation has failed.` and the raw row.
- Green: `browse.test.ts` and U43-gone pass: `Update failed for app: marketplace not added.`

### WR-03: Two comments forbid what `finishPreflight` now does

**Status:** fixed. **Commit:** `c6a254c98`

`finishPreflight` takes the constraint as a parameter, so the record of a disabled plugin gets the verdict's own disclosure and the rule of the comments holds. The behavior is the same, so there is no red test. The tests of `update-preflight.ts` pass unchanged.

## Further defects, found and fixed

- An update of several plugins that threw before any plugin moved read as a success: `Already up to date.` It is an error now (`371510721`).
- The page of a plugin said `unsupported content` when only an option had no value. It now says `Some options are not set; see Info.` or `The update has options that are not set; see Info.` (`9a077eb4f`).
- The command got the offer of an unavailable plugin as shown, though Info names no omission of it (`9c6f7ec36`).

## An existing case that changed

H8-options ("Partial leaves an option without a value unset") expected `Installed without its unsupported content; see Info.` on the page of a plugin that lacks only the value of an option. That sentence is false, and the result on the same screen says `Some options are not set.` The scenario now expects `Some options are not set; see Info.` The focused feature run found it, after the fix was committed. It has a new fault run and a new row in the ledger (`495bcd3bf`). The scenario runs in Pi only, so its comparison with the prototype did not change.

## The consent path once more

I went through it as a user on the final code: a single update without Partial, a failed one while the scope was locked, Retry after a newer offer, Info, a second failure, and Retry after a third offer. Then an update of both plugins without and with Partial, each failed first and repeated after the offer moved. Every form and every Info showed the newest offer and the refusal that it was about. I found no further defect.

A Retry after a bulk update with Partial takes whatever the newest offer leaves out, without a question. That follows the decision about bulk consent. The result names it.

## Decisions to revisit

| Decision | Alternative | Cost |
| --- | --- | --- |
| Info repeats the omissions of a partially installed plugin only when they differ from the rows above | Always repeat them | A small change in `updateRows`, and the same lines twice for each such plugin |
| Another option without a value asks no new question | Compare the names of the options | A change in `omitted-parts.ts` and its tests. More questions for something that loses no content |
| An error in a bulk update names what moved, and says nothing about the rest | Name the rest as `Not started` | The events do not say whether the plugin at the error changed, so the sentence could be false |
| After an error in a reinstall the reload is always due | Read the records before and after | One more read of both scopes, and a reinstall of the same version leaves no trace there |
| Enable names no dependency that came back without some parts | The row of the command says it | A change in `enable-disable.ts` and in the output of the typed command, which had to stay |
| WR-01 and WR-02 share one commit | Two commits | Both change the same function |

## New points for a person

These are questions 13 to 15 in "Prohibitions that a person must judge" of [05-CASES.md](05-CASES.md):

- May the page of a disabled plugin say `Installed components: Skills`? The prototype says the same.
- Is `Some options are not set; see Info.` enough when a server that needs the option stays out?
- Does `Command failed unexpectedly. Already updated: …` say plainly that the rest is not known?

## Weak proofs

- These ends have unit tests alone: an error in the middle of a Retry of several plugins, a catalog that nobody can read when the command of one plugin runs, and a failed read after a refusal.
- WR-03 has no red run, because the behavior is the same.
- The comparison with the prototype covers only the nearest screens of the ten new cases. The prototype cannot reach their ends.
- Two rows of the consent table rest on reading the code alone. The table says which.

## Checks

The ten new scenarios failed in Pi on the code of `999924fd5`, each at the row that its finding names, and they pass now. Their ten faults fail at the named step.

| Check | Result |
| --- | --- |
| Direct coverage of the seven changed source files | Exit code 0 for each, at the limit of 100 % |
| `npm run test:modules` | Exit code 0 |
| `tui-scenarios.mjs` | 236 of 236 |
| `tui-compare.mjs --self-test` | 38 of 38 |
| `npm run test:tui` | 2 of 2 |
| Cucumber, adapter | All 383 scenarios passed. That is every browser feature, not only those that the task names |
| Cucumber, builtin | 20 of 20 |
| All 371 cases at the default size and 60x20 | 738 of 738 folders, 10,789 steps |
| `--test-audit` and `--audit-cases` | 6 of 6, and adapter 383, builtin 20 |
| Features of the typed commands against `c58db3405` | No difference |

The comparison, the features outside the list of the task and `install-partial.feature` ran on `495bcd3bf`. The other checks ran on its parent `1a2b387b9`. The two differ in one expected line of that feature and in its row of the ledger. There the feature run had one failure, H8-options, which passes now.

`npm run check`, `check:merge`, the full comparison and the four full streams did not run here.

## New totals

| | Before | Now |
| --- | --- | --- |
| Cases | 361 | 371 |
| Folders of `--all` | 5,786 | 5,946 |
| Transitions of `--all` | 73,831 | 75,691 |
| Scenarios on the prototype | 236 | 236 |
| Proofs, adapter | 373 | 383 |
| Proofs, builtin | 20 | 20 |
| Rows of the ledger | 393 | 403 |

The folders and transitions of `--all` are counted from the case list, not from a run.
