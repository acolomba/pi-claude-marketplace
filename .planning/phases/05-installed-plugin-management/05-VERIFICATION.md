---
phase: 05-installed-plugin-management
verified: 2026-12-27T17:53:09Z
status: human_needed
score: 58/61 must-haves verified
covered_files:
  - ".planning/phases/05-installed-plugin-management/05-01-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-01-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-02-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-02-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-03-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-03-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-04-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-04-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-05-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-05-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-06-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-06-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-07-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-07-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-08-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-08-SUMMARY.md"
  - ".planning/phases/05-installed-plugin-management/05-09-PLAN.md"
  - ".planning/phases/05-installed-plugin-management/05-09-SUMMARY.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "extensions/pi-claude-marketplace/edge/browser/batch.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-session.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-text.ts"
  - "extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts"
  - "extensions/pi-claude-marketplace/edge/browser/change-outcome.ts"
  - "extensions/pi-claude-marketplace/edge/browser/info-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/install-outcome.ts"
  - "extensions/pi-claude-marketplace/edge/browser/open-pages.ts"
  - "extensions/pi-claude-marketplace/edge/browser/operation.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/removal-text.ts"
  - "extensions/pi-claude-marketplace/edge/browser/retry.ts"
  - "extensions/pi-claude-marketplace/edge/browser/shown-command.ts"
  - "extensions/pi-claude-marketplace/edge/browser/update-form.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts"
  - "extensions/pi-claude-marketplace/edge/register.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/omitted-parts.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts"
  - "features/lib/picker-inspection.ts"
  - "features/lib/plugin-picker.ts"
  - "features/plugin/tui/browse.feature"
  - "features/plugin/tui/bulk.feature"
  - "features/plugin/tui/fetch-many.feature"
  - "features/plugin/tui/fetch.feature"
  - "features/plugin/tui/filters.feature"
  - "features/plugin/tui/install-many.feature"
  - "features/plugin/tui/install-partial.feature"
  - "features/plugin/tui/install-results.feature"
  - "features/plugin/tui/install-scope.feature"
  - "features/plugin/tui/install.feature"
  - "features/plugin/tui/installed.feature"
  - "features/plugin/tui/messages.feature"
  - "features/plugin/tui/navigation.feature"
  - "features/plugin/tui/operations.feature"
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
  - "features/plugin/tui/prune.feature"
  - "features/plugin/tui/reinstall.feature"
  - "features/plugin/tui/reload-now.feature"
  - "features/plugin/tui/retry.feature"
  - "features/plugin/tui/search.feature"
  - "features/plugin/tui/selection.feature"
  - "features/plugin/tui/uninstall.feature"
  - "features/plugin/tui/update.feature"
  - "features/step_definitions/plugin/picker.steps.ts"
  - "features/step_definitions/plugin/uninstall.steps.ts"
  - "features/step_definitions/plugin/update.steps.ts"
  - "scripts/tui-browser-cases.mjs"
  - "scripts/tui-browser-evidence.json"
  - "scripts/tui-case-proof.mjs"
  - "scripts/tui-compare.mjs"
  - "scripts/tui-reference.mjs"
  - "scripts/tui-scenarios.mjs"
  - "scripts/tui-unshipped.mjs"
  - "scripts/tui-verify.mjs"
  - "test/architecture/plugin-picker.test.ts"
  - "test/edge/browser/batch.test.ts"
  - "test/edge/browser/browser-text.test.ts"
  - "test/edge/browser/bulk-outcome.test.ts"
  - "test/edge/browser/change-outcome.test.ts"
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/open-pages.test.ts"
  - "test/edge/browser/operation.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/removal-text.test.ts"
  - "test/edge/browser/retry.test.ts"
  - "test/edge/browser/shown-command.test.ts"
  - "test/edge/browser/update-form.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/handlers/plugin/uninstall.test.ts"
  - "test/edge/handlers/plugin/update.test.ts"
  - "test/orchestrators/plugin/dependency-index.test.ts"
  - "test/orchestrators/plugin/dependency-move.test.ts"
  - "test/orchestrators/plugin/omitted-parts.test.ts"
  - "test/orchestrators/plugin/removal-preview.test.ts"
  - "test/orchestrators/plugin/uninstall.test.ts"
  - "test/orchestrators/plugin/update-flow.test.ts"
  - "test/orchestrators/plugin/update-preflight.test.ts"
covered_digest: "v5:sha256:da5069b34e58a0c56f6f38c74d0d45c1c515439bf57e7a70f70993639c403962"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 24
  total: 24
  not_honored: []
human_verification:
  - test: "H1. When one configuration file overrides the other, is it enough that the page names the override only when the two disagree?"
    expected: "Yes, or a decision that the row says more"
    why_human: "P1, A1, plan truth 05-01/6 (first half)"
  - test: "H2. When the browser cannot tell which plugins need a plugin, can a user tell that apart from nothing needing it?"
    expected: "Yes, in Info and in the Uninstall question"
    why_human: "P2, P5"
  - test: "H3. Is it acceptable that a scope whose records cannot be read offers no change of its plugins (the browser does not open, or keeps its old lists)?"
    expected: "Yes"
    why_human: "A2, plan truth 05-01/6 (second half); reason: insufficient_spec"
  - test: "H4. Does the Uninstall question say plainly what goes, who still needs it and what happens to saved data, and promise nothing that Pi does not do?"
    expected: "Yes"
    why_human: "Q1, P4, E4"
  - test: "H5. Is it right that a removal is refused only when it would take a plugin that the question did not name, and not when a new dependent appeared?"
    expected: "Yes"
    why_human: "P3, A4"
  - test: "H6. Is it acceptable that only the debug log knows when the saved data of a removed or pruned plugin cannot be deleted?"
    expected: "Yes"
    why_human: "A3, A5, plan truths 05-02/7 and 05-07/7; reason: insufficient_spec"
  - test: "H7. Does the Update form make clear that the offered version is not a promise of the version that will be installed?"
    expected: "Yes"
    why_human: "P6"
  - test: "H8. Are the limits of the check that asks again before an update leaves something out acceptable?"
    expected: "Yes"
    why_human: "Q2, P7, P8, P9, P18"
  - test: "H9. Is the typed update command unchanged, so that it never declines an update because of what a form showed?"
    expected: "Yes"
    why_human: "P13"
  - test: "H10. Does Info ever say something untrue about the installation, or announce content that an update does not bring?"
    expected: "No"
    why_human: "P10, P11"
  - test: "H11. May the page of a disabled plugin say `Installed components: Skills` when nothing of it is staged?"
    expected: "Yes, or a change of wording"
    why_human: "Q13"
  - test: "H12. Is `Some options are not set; see Info.` enough when a server that needs the option stays out?"
    expected: "Yes"
    why_human: "Q14"
  - test: "H13. Is it enough that Reinstall warns in one sentence and then deletes the saved data with no question, also on Retry?"
    expected: "Yes, or add a question"
    why_human: "Q3, Q7, Q11, P14"
  - test: "H14. Does the Reinstall form say enough about what will be left out, with reason words only and no way to Info?"
    expected: "Yes"
    why_human: "Q4, E3"
  - test: "H15. In a real terminal, can one key press, a held key or a key repeat ever open and start a bulk reinstall?"
    expected: "No"
    why_human: "P17"
  - test: "H16. Are the group names of a bulk result clear, and are three names and `and N more` enough?"
    expected: "Yes"
    why_human: "Q5, Q6"
  - test: "H17. After a bulk operation that stopped or ended in an error, can a user tell what changed, what did not start and what is not known?"
    expected: "Yes"
    why_human: "Q15, P12, P15"
  - test: "H18. Do Disable and Enable name the other plugins that they affect well enough?"
    expected: "Yes"
    why_human: "E1"
  - test: "H19. Does each form change only what it says it changes?"
    expected: "Yes"
    why_human: "E2"
  - test: "H20. Can a Prune dry run be mistaken for a removal, and is it fine that the real prune looks again?"
    expected: "No mistake possible; the second look is fine"
    why_human: "Q8, Q9, P16, A6"
  - test: "H21. Is it clear that Retry after several plugins runs only the rest?"
    expected: "Yes"
    why_human: "Q10, P19"
  - test: "H22. Do the two `ENOTDIR` lines below the repair sentence of a half-done update help the user?"
    expected: "Yes, or remove them"
    why_human: "Q12"
  - test: "H23. Do the README files and the changelog say plainly enough what cannot be stopped or undone, and to wait for a result before a reload or quit?"
    expected: "Yes"
    why_human: "Q16, P20"
---

# Phase 5: Installed Plugin Management Verification Report

**Phase Goal:** Users can maintain installed plugins without changing unrelated records or losing
required dependencies.
**Verified:** 2026-12-27T17:53:09Z, on `c1f6d3d44` (the last commit that changes code or tests is
`2acb23d1f`)
**Status:** human_needed
**Re-verification:** No, initial verification

## Result

I found no gap. All four success criteria of the ROADMAP hold in the code, and unit tests that I ran
exercise their behavior. After the runs below, 58 of 61 must-haves are verified. When I finished,
there were 55, and the other six were:

- 3 non-inferable (`backstop`) truths, which I leave to a person (`insufficient_spec`): 05-01/6,
  05-02/7 and 05-07/7.
- 3 truths of plan 05-09 that waited for the runs below: 05-09/1, 05-09/3 and 05-09/4. They passed.

23 questions need a person. They merge all 20 rows and 4 further rules of the prohibitions in
`05-CASES.md`, its 16 questions and its 6 flagged assumptions.

## The runs after the verification

The orchestrator ran these after the verifier had finished, and completed this table and the lines
that waited for it. The verifier ran no Cucumber, comparison, lint, Pi or full suite.

| Run | Proves | Result |
| --- | --- | --- |
| Full evidence run (comparison of every folder, Cucumber with and without faults in both profiles, ledger) | 05-09/3, 05-09/4, and V30-journey (05-09/1) | PASSED. Details in "Final evidence" of `05-CASES.md` |
| Full project check of the final tree | The repository gates, and the scenarios of every truth below | PASSED on `262898f84` |

## Goal achievement

### Success criteria

| # | Criterion | Status | Evidence in the code and tests |
| --- | --- | --- | --- |
| 1 | Space and the detail action change the intended record. Installed shows the effective state, any overriding layer and the effects on dependencies | VERIFIED | `browse.ts` `pluginLayer` returns `override` when Local differs from Base, and `plugin-browser.ts` shows `(Local overrides Base)`. Space runs the typed command with the deciding layer. `removal-preview.ts` `readDependents` and `change-outcome.ts` name dependents and causes. `browse.test.ts` 279/279. Scenarios in `installed.feature` compare the config bytes and records |
| 2 | Update and Reinstall honor plugin, marketplace or scopes, configuration and options; version changes, partial upgrades, disabled records and skips are shown; Reinstall offers Keep data, warns, and names kept data | VERIFIED | The forms cover every option of the typed commands in `flag-catalog.ts` (`--partial`, `--map-model`, `--keep-data`, `--local`). `omitted-parts.ts` and `update-preflight.ts` refuse a loss that the form did not show. `bulk-outcome.ts` groups every plugin by cause. `update.feature`, `reinstall.feature`, `bulk.feature`; unit tests below |
| 3 | Uninstall previews the consequences with Cancel focused, Prune checked and Keep data; confirming preserves what is required; a retry previews again | VERIFIED | `removal-text.ts` has `removalDefaults {keepData: false, prune: true}`; the question starts on item 0, `Cancel`. `uninstall.ts` `decideRemoval` refuses under the lock when the prune would take an unnamed plugin. `askAgain` reads fresh facts. `uninstall.test.ts` 178/178, `uninstall.feature` |
| 4 | A scoped Prune dry run identifies eligible orphans; execution removes only those still eligible and protects explicit roots and dependencies of disabled plugins | VERIFIED | `dependency-orphans.ts` `pruneOrphans` takes only `dependency` provenance that nothing holds, disabled holders included. The browser runs the typed `prune`, which selects under its lock. `prune.test.ts` 40/40, `prune.feature` P31, P33, P34 |

### Plan truths

| Plan | Truths | Status |
| --- | --- | --- |
| 05-01 | 1 to 5 | VERIFIED |
| 05-01 | 6 (equal declarations show no override; unreadable records offer no change) | ? UNCERTAIN, `insufficient_spec` (H1, H3). `browse.test.ts` has the pairs of values |
| 05-02 | 1 to 6 | VERIFIED. The refusal under the lock has `uninstall.test.ts` `PBL-08: a removal whose question named ...` |
| 05-02 | 7 (data folder that cannot be deleted) | ? UNCERTAIN, `insufficient_spec` (H6). `uninstall.test.ts` shows that the directory stays and a retry converges |
| 05-03 | 1 to 6 | VERIFIED |
| 05-04 | 1 to 6 | VERIFIED. `update-preflight.test.ts` `PBL-07: declines to leave out a part for ...` |
| 05-05 | 1 to 6 | VERIFIED |
| 05-06 | 1 to 6 | VERIFIED. Truth 2 reading: when nothing moved, the result line omits the `Not started` and `Failed` names; the message names each plugin (H17) |
| 05-07 | 1 to 6 | VERIFIED |
| 05-07 | 7 (data folder that cannot be deleted after a prune) | ? UNCERTAIN, `insufficient_spec` (H6) |
| 05-08 | 1 to 7 | VERIFIED. The stop after a reload or new session has `browse.test.ts` `PBO-05: a new attempt starts no other command once Pi reloaded or began another session` (ran, passed). The end of Pi has no test |
| 05-09 | 1 (four operations, one Reload now) | VERIFIED by the V30-journey scenario in the final run |
| 05-09 | 2 (no tool hides a control of this phase) | VERIFIED. `tui-unshipped.mjs` has no `plugin updates` or `removal options`, and the shortened routes were extended in `tui-browser-cases.mjs`. Their match is part of the comparison |
| 05-09 | 3 (every comparison case matches on one tree) | VERIFIED: 6,090 of 6,090 folders. The plan says 5,786, and the reviews added cases |
| 05-09 | 4 (every case fails with its fault and passes without) | VERIFIED: 392 and 21, with and without faults |
| 05-09 | 5 (a proof for each of 56 inventory rows) | VERIFIED. 56 rows in `05-CASES.md`; the ledger has 413 rows |
| 05-09 | 6 (README files and changelog) | VERIFIED. The same facts in `README.md`, `README.es.md` and `CHANGELOG.md`; no promise of undo or stop |

### Artifacts and key links

All artifacts exist, have content and are used. Two report a missing text pattern, and both are
recorded deviations, not gaps: `removal-text.ts` exports `removalQuestion`, not `removalLines`, and
the title of `bulk.feature` is `Plugin TUI bulk`.

`verify.key-links` reports nearly every link as not found, because it looks for full paths and the
code imports by relative path. I checked them with the import lines: all are wired. Two go through
data and not through an import (`update-flow.ts` progress events to `operation.ts`, and
`bulk-outcome.ts` `unfinished` to `retry.ts`). Plan 05-08 names `Message.confirmed`; the code uses
`Message.shownOffer`, which its summary records.

Data flow: the forms and the questions take their facts from a fresh `info` command and
`readDependents`, and the results come from the rows of the typed commands. None is static.

### Behavioral spot checks

One file at a time, with an isolated `HOME` and `TMPDIR=/var/tmp/pbt`. No failure, skip or todo.

| Test files | Result |
| --- | --- |
| `test/edge/browser/`: batch 160, browser-text 21, bulk-outcome 88, change-outcome 64, info-rows 88, open-pages 20, operation 37, plugin-browser 1442, removal-text 19, retry 155, shown-command 32, update-form 14 | PASS |
| `test/edge/`: register 356, handlers/plugin/browse 279, update 36, uninstall 50 | PASS |
| `test/orchestrators/plugin/`: dependency-index 54, dependency-move 37, omitted-parts 35, removal-preview 16, uninstall 178, update-preflight 110, update-flow 311 | PASS |
| `test/orchestrators/plugin/`: prune, enable-disable, reinstall-flow (459 together) | PASS |

Probe execution: the phase declares no probe scripts.

### Requirements coverage

| Requirement | Plans | Status |
| --- | --- | --- |
| PBL-06 | 05-01 | SATISFIED, with H1 to H3 open |
| PBL-07 | 05-03 to 05-06, 05-07, 05-08 | SATISFIED, with the questions on update, reinstall, bulk and Retry open |
| PBL-08 | 05-02, 05-08 | SATISFIED, with H4 to H6 open |
| PBL-09 | 05-07, 05-08 | SATISFIED, with H6 and H20 open |

No requirement of Phase 5 is left without a plan.

### Decision coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (24 of 24).

### Anti-patterns

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` in the changed areas, no skipped or focused test, and no
import of the spike prototype from the extension. The one added lint suppression
(`no-await-in-loop` in `browse.ts`) has its reason.

### Test quality audit

| Point | Finding |
| --- | --- |
| Disabled tests on requirements | 0 |
| Assertion level | Value and behavior: scenarios read records, config bytes and data files |
| Circular expectations | Partial provenance in the comparison: sentences that only Pi has reach the prototype through its seed (`tui-reference.mjs`), so the comparison does not judge those words. The scenarios state them, and a person judges them |
| Weak proofs | Several cases have no red run, and some ends have unit tests alone. `05-CASES.md` "Weak proofs" lists them. U32-unknown counts host requests only, not git commands without a request |

## Human verification required

Ids: `P1` to `P20` are the rows of the table in "Prohibitions that a person must judge" of
`05-CASES.md`, in order. `E1` to `E4` are the four rules below that table. `Q1` to `Q16` are its
questions. `A1` to `A6` are the "Flagged assumptions", in order. All prohibitions are of judgment
tier, so none counts as passed without a person.
In the column "Tested", a scenario is one that exists; its run is part of the final runs.

| # | Question | Tested | Still unknown | Covers |
| --- | --- | --- | --- | --- |
| H1 | When Local and Base disagree, the page says `(Local overrides Base)`. When both say the same, it shows no override. Is that enough? | Unit tests for each pair of values; a scenario refuses a change in Base under a Local that decides, and both files keep their bytes | Whether a user wants to see that two files declare the plugin | P1, A1, 05-01/6 |
| H2 | When a catalog or config cannot be read, can a user tell "we cannot know who needs this plugin" from "nothing needs it"? | Info says so, Disable changes nothing, and the Uninstall question offers only Cancel | Whether the words are clear | P2, P5 |
| H3 | A scope whose records cannot be read offers no change of its plugins: the browser does not open, or keeps its old lists. Is that acceptable? | No scenario for this as a whole | Whether that is what a user should get | A2, 05-01/6 |
| H4 | Read the Uninstall question. Does it say plainly what goes (also unused dependencies), who still needs the plugin, and what happens to saved data? Does it promise only what Pi does? | Scenarios compare its full text and check the data files afterwards | Whether a first-time reader understands it | Q1, P4, E4 |
| H5 | A removal is refused when it would delete a plugin that the question did not name. A plugin that started to need the removed one after the question does not stop it; the result names it. Is that right? | Refusal under the lock in unit tests and a scenario with a second session | Whether the late dependent should also stop it | P3, A4 |
| H6 | If the saved data of a removed or pruned plugin cannot be deleted, only the debug log says so. The result never claims a deletion. Is that enough? | Uninstall keeps the folder and a retry finishes. No browser check after a prune | Whether the user must be told | A3, A5, 05-02/7, 05-07/7 |
| H7 | The Update form names the offered version. Is it clear that the update can install another one? | Every version sentence has a unit test; the result uses the versions of the command | How a user reads the sentence | P6 |
| H8 | An update asks again when it would leave out something that the form did not show. It compares parts as Info names them: a second hook under an already named event and matcher, or one more unset option, asks nothing; losses in dependencies are named only afterwards; a part the form could not read never counts as shown. Are these limits acceptable? | Scenarios on the disk for a moved, grown and unreadable offer, and for Retry of one plugin | The limits themselves. After a bulk update with Partial, a Retry keeps that consent, also for one plugin | Q2, P7, P8, P9, P18 |
| H9 | Does the typed `/claude:plugin update` behave as before, with no refusal because of what a form showed? | Only the browser passes `shownOffer`; unit tests with and without it; no feature of a typed command changed in this phase | A person's confirmation of the rule | P13 |
| H10 | Does Info ever say something untrue about what is installed, or announce content that an update does not bring? | `info-rows.test.ts` with each status and version, and scenarios U41 to U47 | States that nobody built a case for | P10, P11 |
| H11 | A disabled plugin has nothing staged, but its page says `Installed components: Skills`, as the prototype does. May it? | The text is stated in scenarios | Whether it misleads | Q13 |
| H12 | A plugin lacks an option value, and a server that needs it stays out. The page says `Some options are not set; see Info.` Is that enough? | A scenario states the text | Whether a user notices the missing server | Q14 |
| H13 | Reinstall deletes the plugin's saved data unless `Keep data` is checked. It says so in one sentence (in the bulk form "the plugins' saved data") and asks nothing more, also when Retry repeats it. Is that enough? | Scenarios read the files with the box on and off and after a failure; a double Enter only checks the box | Whether users lose data by habit | Q3, Q7, Q11, P14 |
| H14 | The Reinstall form names left-out content only as reasons such as `unsupported hooks`, and has no Info. The offer can also change before the run. Is that enough? | Scenarios for the form line and the result | Whether a user can decide from it | Q4, E3 |
| H15 | In a real terminal, can one key press, a held key or key repeat start a bulk reinstall? | `plugin-browser.test.ts` `D-RG17-17: the key that opens the form for ... cannot start it` (passed) | Real terminals and key repeat | P17 |
| H16 | A bulk result groups plugins as `Needs Partial`, `Content left out`, `Disabled, not installed` and others, with three names and `and N more`; Messages has all. Are the names clear and is this enough? | Unit tests and scenarios state the texts | How a user reads them | Q5, Q6 |
| H17 | After a bulk operation stops or fails, can a user tell what changed and what was not reached? An error says `Command failed unexpectedly. Already updated: ...` and says nothing about the rest. When nothing moved, only the message (not the first line) names the plugins that did not start | Scenarios B6 and B10 check the disk; unit tests for every end | Whether "the rest is unknown" comes across | Q15, P12, P15 |
| H18 | Do Disable and Enable name the other plugins that they affect well enough? The 05-01 summary reports that a dependency that was already on still shows `Skipped ... (already enabled)` | Scenarios for a blocked Disable and an Enable that brings dependencies back | Whether the words are clear | E1 |
| H19 | Does each form change only what it says? | Scenarios for one marketplace and for Local only read the records that had to stay | Combinations without a case | E2 |
| H20 | With `Dry run` on, the form still says that saved data is deleted, and the result says `Would prune`. Can this be read as a removal? The real prune looks again and can remove other plugins than the list. Is that fine? | Scenarios for a dry run (no change), for kept roots, and for a changed list | How a user reads it | Q8, Q9, P16, A6 |
| H21 | Is it clear that Retry after several plugins runs only those that failed or did not start? | Scenarios and unit tests check which commands run | Whether the label says so | Q10, P19 |
| H22 | A half-done update shows a repair sentence and then two raw `ENOTDIR` lines. Do the lines help? | Scenario X33-half | Whether to keep them | Q12 |
| H23 | Do the README files and changelog say plainly what cannot be stopped or undone, and to wait for a result before a reload or quit? | I read them: no undo or stop is promised | Whether a user understands; the Spanish text needs a reader of Spanish | Q16, P20 |

## Notes that block nothing

- `05-VALIDATION.md` is still `draft` with `nyquist_compliant: false`, its scenario rows are open, and
  it names 13 questions where `05-CASES.md` now has 16.
- `05-REVIEW-FIX-3.md` marks its three fixes as needing a person to look at their logic. Their unit
  tests pass.
- `05-REVIEW-FIX-2.md` records one narrow case that stays: when an update is refused, the lists cannot
  be read again and the page opens at the same moment, the page can show the refused offer. The next
  update compares again.
- The stop of a Retry after a reload relies on Pi refusing a stale command context. The unit test
  imitates that refusal. Pi's runner does throw from those getters.
- Q1-box stays a short comparison route until Phase 6 (its success criterion 6).

## Gaps

None found, also after the final runs.

---

_Verified: 2026-12-27T17:53:09Z_
_Verifier: Claude (gsd-verifier)_
