---
phase: 05-installed-plugin-management
verified: 2026-12-31T14:31:18Z
status: passed
score: 61/61 must-haves verified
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
  - ".planning/phases/05-installed-plugin-management/05-UAT.md"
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
  - "extensions/pi-claude-marketplace/edge/browser/option-form.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/removal-text.ts"
  - "extensions/pi-claude-marketplace/edge/browser/retry.ts"
  - "extensions/pi-claude-marketplace/edge/browser/shown-command.ts"
  - "extensions/pi-claude-marketplace/edge/browser/update-form.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts"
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
  - "scripts/tui-verify.mjs"
  - "test/architecture/plugin-picker.test.ts"
  - "test/edge/browser/batch.test.ts"
  - "test/edge/browser/browser-text.test.ts"
  - "test/edge/browser/bulk-outcome.test.ts"
  - "test/edge/browser/change-outcome.test.ts"
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/open-pages.test.ts"
  - "test/edge/browser/operation.test.ts"
  - "test/edge/browser/option-form.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/removal-text.test.ts"
  - "test/edge/browser/retry.test.ts"
  - "test/edge/browser/shown-command.test.ts"
  - "test/edge/browser/update-form.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/handlers/plugin/option-session.test.ts"
  - "test/edge/handlers/plugin/uninstall.test.ts"
  - "test/edge/handlers/plugin/update.test.ts"
  - "test/orchestrators/plugin/dependency-index.test.ts"
  - "test/orchestrators/plugin/dependency-move.test.ts"
  - "test/orchestrators/plugin/omitted-parts.test.ts"
  - "test/orchestrators/plugin/removal-preview.test.ts"
  - "test/orchestrators/plugin/uninstall.test.ts"
  - "test/orchestrators/plugin/update-flow.test.ts"
  - "test/orchestrators/plugin/update-preflight.test.ts"
covered_digest: "v5:sha256:d6a424ed670f7265e41f0e780789f9cadd6be8395e47868d4ab4c2b8f6f30a05"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 24
  total: 24
  not_honored: []
re_verification:
  previous_status: passed
  previous_score: 61/61
  gaps_closed:
    - "05-01/6: accepted by the maintainer (05-UAT.md tests 1 and 3)"
    - "05-02/7: accepted by the maintainer (05-UAT.md test 6)"
    - "05-07/7: accepted by the maintainer (05-UAT.md test 6)"
  gaps_remaining: []
  regressions: []
---

# Phase 5: Installed Plugin Management Verification Report

## Combined tree verification at a67548cec

**61/61 verified.** PBL-06 through PBL-09 remain satisfied. [05-UAT.md](05-UAT.md) records 25 accepted items including three evidence limits. D-PBT-09 through D-PBT-13 supersede the earlier Retry, omission, model, cleanup and dependent rules where they differ.

- `browse.ts` derives `changeOutcome`, `updateOutcome` and `reinstallOutcome` from typed rows. `info-rows.ts` retains option reasons. Explicit Enable can prompt for unset options. Space, Update and Reinstall bypass the dialog under D-PBT-17.
- `plugin-browser.ts` reopens the Reinstall form for destructive Retry and compares the offer. `retry.ts` filters remaining work by scope and eligibility. R34-offer and D09-R/B exercise consent and cleanup results.
- Uninstall uses `removalQuestion` and a fresh preview (DC1). P34-changed exercises Prune membership at write time. The plan's title check for `bulk.feature` still differs from the actual title, “Plugin TUI bulk”. The scenarios run in the combined suite. Q1-box now has the full 20 transitions in `tui-compare.mjs`.

Both named checks passed in `test/edge/browser/plugin-browser.test.ts`.

- Retry checks the first reinstall offer and waits for approval of any new loss
- PBL-09: a failed prune keeps its own preview on Retry

I ran each test separately with Node v26.15.1 using `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' <file>`. Each exited 0. No shell probe was declared.

[08-VALIDATION.md](../08-import-reset-and-command-help/08-VALIDATION.md) and [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) record the final checks at `039c81c76`. The diff outside planning Markdown is empty and there are no untracked build inputs. I checked the revision and logs in `/var/tmp/pbt/pbt-08-full-tIPhMJ`. The combined gate and behavioral suite exited 0 with 5,070 adapter and 384 builtin scenarios. The recorded comparison matched 128,076 transitions in 10,904 folders. I reused those runs.

The artifact and link checks still need relative imports and handler callbacks traced by hand. Commit `912413654` retired `scripts/tui-unshipped.mjs` and removed the temporary exclusions from both comparison drivers. This is the only previous fingerprint path removed. No unresolved debt markers, orphaned requirements, regressions or outstanding human checks surfaced.

## Phase record

The following evidence, line numbers and run sizes refer to the original phase revisions.

**Phase Goal:** Users can maintain installed plugins without changing unrelated records or losing
required dependencies.
**Verified:** 2026-12-27T20:55:28Z, on `80f3e4cfb` (the last commit that changes files outside `.planning` is
`5308406d4`)
**Status:** passed
**Re-verification:** Yes, after the user acceptance and one change of wording

## Result

The phase goal is achieved. No gap, no regression, and no open human point. All four success criteria
of the ROADMAP hold, and all 61 must-haves are verified. Three of them are non-inferable
(`backstop`) truths that the maintainer accepted in [05-UAT.md](05-UAT.md).

## Changes since the previous report

The previous report was made on `c1f6d3d44`. Since then:

| Change | Checked | Finding |
| --- | --- | --- |
| `f05ca7e0e`: the page says `Components:` in every state (D-PBT-08) | `info-rows.ts` `componentSummary` now takes only the info row and has one label. Its one caller is `plugin-browser.ts` `details`. The page keeps `Status` as its own row. The `Info` view uses the same component rows in both of its modes | Complete. No `Installed components` is left in `extensions`, `test`, `features`, `docs`, the README files or the changelog |
| Tests and scenarios of that label | I compared every removed and added line of `test/` and `features/plugin/tui/` | The only differences are the label and the unit tests that expected another label for each state |
| `scripts/tui-reference.mjs` `nameComponents` | Read | Rewrites the one row of the pin from the fixture's components, not from product code, and cuts it at the same width. The string it still holds is the pin's old label |
| `47302d262`, `262898f84`: proof tools | Read; compared the ledger with that of `c1f6d3d44` | 413 rows before and after. The text of 86 rows and the moved step lines of 8 rows differ |
| `21366e632`: README and changelog sentences | Compared with the code | Correct, see below |

The new sentences:

- "An update asks again when Pi leaves out a part that neither the form nor its Info named":
  `declineUnshownOmissions` runs `omitsMore` against the row that `shownOffer` returns, and with no
  such row every omission declines.
- "This check does not cover the plugins that it depends on. The result names the parts that they
  lose": the comment and code at `update-preflight.ts` `declineUnshownOmissions` compare one plugin.
  A moved dependency gets its row from `updatedRowFromOutcome`, which is `partially-installed` with
  the lost kinds as reasons, and `browse.ts` `describeMember` prints them after `Omitted:`.
- "After an unexpected error, Retry runs the operation again for all of these plugins, and a
  reinstall without Keep data deletes their data again": `browse.ts` leaves `bulk` unset when
  `hasThrown`, and `retry.ts` `retrySelection` then returns the whole selection.
- The Spanish text in `README.es.md` states the same facts. The changelog sentence agrees.

## The runs on the final code

The orchestrator ran these. I ran no Cucumber, comparison, lint, Pi or full suite. I read the logs
and the reports under `/var/tmp/pbt`.

| Run | What I read | Result |
| --- | --- | --- |
| Comparison of every folder, seven parts, on `f05ca7e0e` | The seven `matrix.json` files | 6,090 folders, all different, all `passed`. 77,133 transitions planned and 77,133 matched |
| Cucumber with faults, on `f05ca7e0e` | `evid6/red-*.log` | adapter 392 of 392 and builtin 21 of 21 fail |
| Cucumber without faults | `evid6/green-*.log` | adapter 392 of 392, builtin 21 of 21 |
| Pin scenarios, self-test, probe, `test:tui`, test audit | `evid6/*.log` | 236, 38, 3, 2 and 6 tests, no failure |
| Ledger audit | `05-CASES.md` "Final evidence"; its logs are empty | Recorded as 392 and 21 |
| Every part of `npm run check`, on `5308406d4` | `check-0603/*.log` | Static checks all passed, unpaired and integration show no failure, direct coverage merged, adapter 3,904 of 3,904 and builtin 293 of 293 scenarios |

No file outside `.planning` changed after `5308406d4`.

## Goal achievement

### Success criteria

| # | Criterion | Status | Evidence in the code and tests |
| --- | --- | --- | --- |
| 1 | Space and the detail action change the intended record. Installed shows the effective state, any overriding layer and the effects on dependencies | VERIFIED | `browse.ts` `pluginLayer` returns `override` when Local differs from Base, and `plugin-browser.ts` shows `(Local overrides Base)`. Space runs the typed command with the deciding layer. `removal-preview.ts` `readDependents` and `change-outcome.ts` name dependents and causes. Scenarios in `installed.feature` compare the config bytes and records |
| 2 | Update and Reinstall honor plugin, marketplace or scopes, configuration and options; version changes, partial upgrades, disabled records and skips are shown; Reinstall offers Keep data, warns, and names kept data | VERIFIED | The forms cover every option of the typed commands in `flag-catalog.ts`. `omitted-parts.ts` and `update-preflight.ts` refuse a loss that the form did not show. `bulk-outcome.ts` groups every plugin by cause. `update.feature`, `reinstall.feature`, `bulk.feature` |
| 3 | Uninstall previews the consequences with Cancel focused, Prune checked and Keep data; confirming preserves what is required; a retry previews again | VERIFIED | `removal-text.ts` `removalDefaults {keepData: false, prune: true}`; the question starts on `Cancel`. `uninstall.ts` `decideRemoval` refuses under the lock when the prune would take an unnamed plugin. `askAgain` reads fresh facts. `uninstall.feature` |
| 4 | A scoped Prune dry run identifies eligible orphans; execution removes only those still eligible and protects explicit roots and dependencies of disabled plugins | VERIFIED | `dependency-orphans.ts` `pruneOrphans` takes only `dependency` provenance that nothing holds, disabled holders included. The browser runs the typed `prune`, which selects under its lock. `prune.feature` P31, P33, P34 |

### Plan truths

| Plan | Truths | Status |
| --- | --- | --- |
| 05-01 | 1 to 5 | VERIFIED |
| 05-01 | 6 (equal declarations show no override; unreadable records offer no change) | VERIFIED. `browse.test.ts` has the pairs of values; the maintainer accepted the behavior (UAT 1, 3) |
| 05-02 | 1 to 6 | VERIFIED. The refusal under the lock has `uninstall.test.ts` `PBL-08: a removal whose question named ...` |
| 05-02 | 7 (data folder that cannot be deleted) | VERIFIED. `uninstall.test.ts` shows that the directory stays and a retry converges; accepted (UAT 6) |
| 05-03 | 1 to 6 | VERIFIED |
| 05-04 | 1 to 6 | VERIFIED. `update-preflight.test.ts` `PBL-07: declines to leave out a part for ...` |
| 05-05 | 1 to 6 | VERIFIED |
| 05-06 | 1 to 6 | VERIFIED |
| 05-07 | 1 to 6 | VERIFIED |
| 05-07 | 7 (data folder that cannot be deleted after a prune) | VERIFIED, accepted (UAT 6) |
| 05-08 | 1 to 7 | VERIFIED. `browse.test.ts` `PBO-05: a new attempt starts no other command once Pi reloaded or began another session`. The end of Pi has no test |
| 05-09 | 1 (four operations, one Reload now) | VERIFIED. The V30-journey scenario is in the passing adapter run |
| 05-09 | 2 (no tool hides a control of this phase) | VERIFIED. `tui-unshipped.mjs` has no `plugin updates` or `removal options` |
| 05-09 | 3 (every comparison case matches on one tree) | VERIFIED: 6,090 of 6,090. The plan says 5,786, and the reviews added cases |
| 05-09 | 4 (every case fails with its fault and passes without) | VERIFIED: 392 and 21 |
| 05-09 | 5 (a proof for each of 56 inventory rows) | VERIFIED. 56 rows in `05-CASES.md`; the ledger has 413 rows |
| 05-09 | 6 (README files and changelog) | VERIFIED. The same facts in all three; no promise of undo or stop |

### Artifacts and key links

As in the previous report: all artifacts exist, have content and are used. `removal-text.ts` exports
`removalQuestion`, not `removalLines`, and the title of `bulk.feature` is `Plugin TUI bulk`; both are
recorded deviations. The key links are wired by relative imports, which `verify.key-links` does not
find.

### Behavioral spot checks

`test/edge/browser/info-rows.test.ts` 88 of 88 and `test/edge/browser/plugin-browser.test.ts` 1442 of
1442 pass, with no skip or todo. They test the only two source files that changed. The other unit test
files of the phase passed for the previous report, and neither they nor their sources changed.

### Requirements coverage

| Requirement | Plans | Status |
| --- | --- | --- |
| PBL-06 | 05-01 | SATISFIED |
| PBL-07 | 05-03 to 05-06, 05-07, 05-08 | SATISFIED |
| PBL-08 | 05-02, 05-08 | SATISFIED |
| PBL-09 | 05-07, 05-08 | SATISFIED |

### Anti-patterns

No new one. The changes add no debt marker, skipped test or lint suppression.

### Advisory (New Scope, Unevidenced)

None.

### Test quality audit

| Point | Finding |
| --- | --- |
| Disabled tests on requirements | 0 |
| Assertion level | Value and behavior: scenarios read records, config bytes and data files |
| Circular expectations | Partial provenance in the comparison: sentences that only Pi has reach the prototype through its seed (`tui-reference.mjs`), so the comparison does not judge those words. The scenarios state them, and the maintainer judged them |
| Weak proofs | Several cases have no red run, and some ends have unit tests alone. `05-CASES.md` "Weak proofs" lists them |

## Human points, as answered

The previous report left 23 points. The maintainer answered them on 2026-12-27 together with two more
points. All 25 tests of `05-UAT.md` pass, with none pending, skipped or blocked. UAT tests 1 to 23
are H1 to H23 in the same order. The maintainer read a short form of the points and did not try the
browser by hand for them, so points about a real terminal or a first-time reader rest on that
judgement and not on a trial.

| Point | Subject | UAT test | Answer |
| --- | --- | --- | --- |
| H1 | Override named only when Local and Base disagree | 1 | Accepted |
| H2 | Unknown dependents told apart from none | 2 | Accepted |
| H3 | Unreadable records offer no change | 3 | Accepted |
| H4 | Words of the Uninstall question | 4 | Accepted |
| H5 | Refusal only for an unnamed plugin | 5 | Accepted |
| H6 | Only the debug log knows of saved data that cannot be deleted | 6 | Accepted |
| H7 | The offered version is no promise | 7 | Accepted |
| H8 | Limits of the check before an update leaves something out | 8 | Accepted, with T-05-14 (`05-SECURITY.md`) |
| H9 | The typed update is unchanged | 9 | Accepted |
| H10 | Info says nothing untrue | 10 | Accepted |
| H11 | `Installed components:` on a disabled plugin | 11 | Changed to `Components:` in every state; made in `f05ca7e0e` and checked above |
| H12 | `Some options are not set; see Info.` | 12 | Accepted |
| H13 | Reinstall deletes data after one sentence, also on Retry | 13 | Accepted |
| H14 | The Reinstall form names reasons only | 14 | Accepted |
| H15 | No key press or repeat starts a bulk reinstall | 15 | Accepted |
| H16 | Group names of a bulk result | 16 | Accepted |
| H17 | What a user learns after a stop or an error | 17 | Accepted |
| H18 | Disable and Enable name the affected plugins | 18 | Accepted |
| H19 | Each form changes only what it says | 19 | Accepted |
| H20 | A Prune dry run and the second look of the real one | 20 | Accepted |
| H21 | Retry runs only the rest | 21 | Accepted |
| H22 | The two `ENOTDIR` lines | 22 | Accepted |
| H23 | The documents say what cannot be stopped or undone | 23 | Accepted, with the corrections of `21366e632` |

UAT tests 24 (names with zero-width characters, T-05-08) and 25 (local reports hold the checkout path)
also pass. `05-SECURITY.md` is `verified` with `threats_open: 0`, and `05-VALIDATION.md` is `verified`
with `nyquist_compliant: true`.

## Notes that block nothing

- `05-REVIEW-FIX-3.md` marks its three fixes as needing a person to look at their logic. Their unit
  tests pass.
- `05-REVIEW-FIX-2.md` records one narrow case that stays: when an update is refused, the lists cannot
  be read again and the page opens at the same moment, the page can show the refused offer. The next
  update compares again.
- The stop of a Retry after a reload relies on Pi refusing a stale command context. The unit test
  imitates that refusal.
- Phase 6 completed the short Q1-box route under its sixth success criterion.

## Gaps

None.

---

_Verified: 2026-12-27T20:55:28Z_
_Verifier: Claude (gsd-verifier)_
