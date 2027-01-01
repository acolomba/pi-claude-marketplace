---
phase: 04-compatibility-and-batch-installs
verified: 2026-12-31T14:31:18Z
status: passed
score: 61/61 must-haves verified
covered_files:
  - ".agents/skills/cucumber/rules/world-and-stand-ins.md"
  - ".fallowrc.json"
  - ".planning/phases/04-compatibility-and-batch-installs/04-01-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-01-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-02-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-02-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-03-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-03-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-04-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-04-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-05-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-05-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-06-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-06-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-07-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-07-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-08-PLAN.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-08-SUMMARY.md"
  - ".planning/phases/04-compatibility-and-batch-installs/04-UAT.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "docs/output-catalog.md"
  - "extensions/pi-claude-marketplace/edge/browser/batch.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-list.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-session.ts"
  - "extensions/pi-claude-marketplace/edge/browser/footer-hints.ts"
  - "extensions/pi-claude-marketplace/edge/browser/info-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/install-form.ts"
  - "extensions/pi-claude-marketplace/edge/browser/install-outcome.ts"
  - "extensions/pi-claude-marketplace/edge/browser/message-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/open-pages.ts"
  - "extensions/pi-claude-marketplace/edge/browser/operation.ts"
  - "extensions/pi-claude-marketplace/edge/browser/option-form.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/retry.ts"
  - "extensions/pi-claude-marketplace/edge/browser/selection.ts"
  - "extensions/pi-claude-marketplace/edge/browser/shown-command.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/option-session.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "features/lib/https-git-host/server.ts"
  - "features/lib/plugin-picker.ts"
  - "features/plugin/info.feature"
  - "features/plugin/tui/catalog-text.feature"
  - "features/plugin/tui/fetch.feature"
  - "features/plugin/tui/install-configuration.feature"
  - "features/plugin/tui/install-many.feature"
  - "features/plugin/tui/install-partial.feature"
  - "features/plugin/tui/install-results.feature"
  - "features/plugin/tui/install-scope.feature"
  - "features/plugin/tui/install.feature"
  - "features/plugin/tui/navigation.feature"
  - "features/plugin/tui/operations.feature"
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
  - "features/plugin/tui/reload-now.feature"
  - "features/plugin/tui/retry.feature"
  - "features/plugin/tui/search.feature"
  - "features/plugin/tui/selection.feature"
  - "features/plugin/tui/terminal.feature"
  - "features/step_definitions/git-host.steps.ts"
  - "features/step_definitions/plugin/compatibility.steps.ts"
  - "features/step_definitions/plugin/installation.steps.ts"
  - "features/step_definitions/plugin/operations.steps.ts"
  - "features/step_definitions/plugin/selection.steps.ts"
  - "scripts/tui-browser-cases.mjs"
  - "scripts/tui-browser-evidence.json"
  - "scripts/tui-case-proof.mjs"
  - "scripts/tui-compare.mjs"
  - "scripts/tui-reference.mjs"
  - "scripts/tui-scenarios.mjs"
  - "scripts/tui-verify.mjs"
  - "test/architecture/https-git-host-server.test.ts"
  - "test/architecture/plugin-picker.test.ts"
  - "test/edge/browser/batch.test.ts"
  - "test/edge/browser/browser-list.test.ts"
  - "test/edge/browser/footer-hints.test.ts"
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/install-form.test.ts"
  - "test/edge/browser/install-outcome.test.ts"
  - "test/edge/browser/message-rows.test.ts"
  - "test/edge/browser/open-pages.test.ts"
  - "test/edge/browser/operation.test.ts"
  - "test/edge/browser/option-form.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/retry.test.ts"
  - "test/edge/browser/selection.test.ts"
  - "test/edge/browser/shown-command.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/handlers/plugin/option-session.test.ts"
  - "test/edge/register.test.ts"
  - "test/orchestrators/plugin/info.test.ts"
  - "test/orchestrators/plugin/install-flow-ledger.test.ts"
covered_digest: "v5:sha256:5f253dcfeac0b1ff2805cb39b57d296ad5a7b9b0f74469c12700243ce239303c"
overrides_applied: 0
behavior_unverified: 0
re_verification:
  previous_status: passed
  previous_score: 61/61
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 4: Compatibility and Batch Installs Verification Report

## Combined tree verification at a67548cec

**61/61 verified.** PBL-01 and PBL-03 through PBL-05 remain satisfied. The 19 decisions in [04-UAT.md](04-UAT.md) stand where later rulings did not amend them.

- `plugin-browser.ts` uses `installInfo` above fixed controls and `refuseInstall` before dispatch. `install-form.ts` defaults Partial to false. D-PBT-11 replaces manual model selection with the declared model (H3-model).
- `hiddenCount` counts the members used for installation. D-PBT-15 permits Space to deselect in Selected plugins (U5-uncheck and U5-empty). Typed status and reasons feed `installOutcome`. After refreshing lists, `uncheckedBy` and `unfinishedBy` separate completed work from the targets of `remainingInstalls`.
- Under D-PBT-17, selected batches bypass the options dialog. After a detail install, `configureAfter` checks scope, source and navigation. `option-session.ts` checks for an unset required option without a default.

Both named checks passed in `test/edge/browser/plugin-browser.test.ts`.

- PBL-05: a checked one that needs Partial after its download asks in its form
- PBL-03: Retry keeps the consent of a batch that Cancel stopped while it read

I ran each test separately with Node v26.15.1 using `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' <file>`. Each exited 0. No shell probe was declared.

[08-VALIDATION.md](../08-import-reset-and-command-help/08-VALIDATION.md) and [08-CASES.md](../08-import-reset-and-command-help/08-CASES.md) record the final checks at `039c81c76`. The diff outside planning Markdown is empty and there are no untracked build inputs. I checked the revision and logs in `/var/tmp/pbt/pbt-08-full-tIPhMJ`. The combined gate and behavioral suite exited 0 with 5,070 adapter and 384 builtin scenarios. The recorded comparison matched 128,076 transitions in 10,904 folders. I reused those runs.

The artifact and link checks still need relative imports and handler callbacks traced by hand. Commit `912413654` retired `scripts/tui-unshipped.mjs` and removed the temporary exclusions from both comparison drivers. This is the only previous fingerprint path removed. No unresolved debt markers, orphaned requirements, regressions or outstanding human checks surfaced.

### Advisory (New Scope, Unevidenced)

None.

## Phase record

The following evidence, line numbers and run sizes refer to the original phase revisions.

**Phase Goal:** Users can decide what to install from the compatibility details and retry only unfinished selections.
**Verified:** 2026-12-26, code at `ce78b1570`, HEAD `46e3bbe43`, phase base `306ba4b0a`
**Status:** passed
**Re-verification:** Yes. The pending runs are done, and the maintainer has answered every point that needs a person.

## Result

The phase reached its goal. All five success criteria and all 56 plan truths are verified. I found no gap, and no item waits for a person.

The commits after `ce78b1570`, up to `46e3bbe43`, change only files under `.planning/`. `git diff --name-only ce78b1570 HEAD -- . ':!.planning'` lists nothing, and the working tree has no change outside `.planning/`. The code, tests, scenarios and tools are those of `ce78b1570`.

### The runs that were pending

I read the logs. I did not run these suites again.

| Run | What the logs show |
| --- | ------------------ |
| Full evidence, `/var/tmp/pbt/04-final.out` | Names revision `ce78b1570`, every step `rc=0` (the two runs with faults `rc=1`, as intended), ledger unchanged, `FINAL PASSED` |
| Reference probe, shared scenarios, comparison self-test, `test:tui` | 3 of 3, 202 of 202, 41 of 41, 2 of 2 |
| Comparison, six parts | All 4,714 expected folders matched with their expected number of steps (57,361). None missing, extra or twice |
| Cucumber without faults | Adapter 306 of 306 scenarios, 7,402 steps. Built-in 19 of 19, 421 steps |
| Cucumber with faults | Adapter 306 of 306 and built-in 19 of 19 fail. Both audit logs record the assertion failures and the green runs, recorded and replayed |
| Case audit self-test, ledger | 6 of 6; 325 rows |
| V5-journey (`features/plugin/tui/reload-now.feature:195`) | Passed in `green-adapter`, failed in `red-adapter`, in `/var/tmp/pbt/browser-cases.XsFDUu` |
| Full project check, `/var/tmp/pbt/check-04-full.out` | Revision `ce78b1570`. Static, unpaired, integration, direct coverage, adapter 3,803 of 3,803 and built-in 291 of 291 scenarios; `CHECK PASSED` |

"Final evidence" in `04-CASES.md` agrees with these logs. I did not repeat its search of the reports for credentials and home paths.

## Goal achievement

### Success criteria

Paths are below `extensions/pi-claude-marketplace/edge/browser/` unless a longer path stands there.

| # | Criterion | Status | Evidence |
| - | --------- | ------ | -------- |
| 1 | A single install, also of one checked plugin, shows version and compatibility for the scope. Scrolling keeps the warning and controls. A blocked inspection explains itself | VERIFIED | `plugin-browser.ts:3109` (`form`) draws Info in the room above the trust warning and the choices, and `:3100` (`installInfo`) scrolls only Info. `:1521` opens the form of one checked plugin and reads its offer. `:1368` (`showSupport`) puts Info in the place of the form |
| 2 | Partial names the omissions and needs consent. Agents use their declared model automatically under D-PBT-11. Three kinds of trouble end differently | VERIFIED | `plugin-browser.ts:2037` (`refuseInstall`) runs no command without consent. `:2072` (`installRemote`) never passes `--partial` after a download. `install-outcome.ts:24` reads status and reasons, never text. `install-form.ts` starts Partial off. The form does not name what a needed plugin loses; the maintainer accepted this (point 1) |
| 3 | The selection survives paging, filters and tabs. `i` counts hidden selections. Inspecting a batch keeps its options | VERIFIED | `selection.ts:36` (`membersOf`) and `:54` (`hiddenCount`). `plugin-browser.ts:3660` (`boxHint`) takes count and install from the same members. `features/plugin/tui/selection.feature:158` is the scenario of TUI-S87 |
| 4 | The result accounts for every selection. Installed and unavailable ones leave it. Retry does not reinstall successes | VERIFIED | `batch.ts:368` (`runBatch`) gives each member an end, `:477` (`uncheckedBy`), `:491` (`unfinishedBy`), `:539` (`batchText`). `retry.ts:185` (`remainingInstalls`). `handlers/plugin/browse.ts:654` (`checkTarget`) refuses an installed record unless it came in as a dependency |
| 5 | TUI-S87 has its scenario, and the allowances for `Install` and the companion rows are gone | VERIFIED | `omitOffer` and `revealCompanion` are no longer in `scripts/tui-compare.mjs`. `scripts/tui-unshipped.mjs` names no control of this phase. The rule `nameCompanion` (PBC-04) stays; it is a lasting decided difference |

### Plan truths

All 56 are verified (04-01: 5, 04-02: 9, 04-03: 6, 04-04: 10, 04-05: 5, 04-06: 8, 04-07: 7, 04-08: 6).

| Truth that waited | Now |
| ----------------- | --- |
| 04-01: comparison, shared scenarios and self-tests pass on this tree | VERIFIED by the comparison, scenario and self-test logs |
| 04-08: the journey from two checked plugins to two working skills | VERIFIED by V5-journey |
| 04-08: all shared cases match cell by cell on one frozen tree | VERIFIED, 4,714 folders. The number 3,994 in the plan was its estimate; the review fixes added cases |
| 04-08: every case fails with its fault and passes without it, in both profiles | VERIFIED by the four streams and the audit |

### Artifacts and key links

All 18 artifacts of the eight plans exist and have content. All 16 key links are wired. `verify.key-links` reports 15 of them as not found, because it looks for the full path and the code imports by relative path; I checked those by their imports and calls.

### Behavioral spot checks

Run by me on the code of `ce78b1570`, one file at a time, in an isolated home: `batch` 155, `selection` 38, `retry` 109, `install-form` 21, `install-outcome` 14 and `footer-hints` 48 tests pass; named tests of `plugin-browser.test.ts` (24 and 75) and of `browse.test.ts` (37) pass.

### Requirements coverage

| Requirement | Plans | Status | Evidence |
| ----------- | ----- | ------ | -------- |
| PBL-01 | 04-01, 04-02, 04-03, 04-08 | SATISFIED | Criterion 1 |
| PBL-03 | 04-01, 04-02, 04-03, 04-06, 04-08 | SATISFIED | Criterion 2 |
| PBL-04 | 04-04, 04-05, 04-08 | SATISFIED | Criterion 3 |
| PBL-05 | 04-04 to 04-08 | SATISFIED | Criterion 4 |

No requirement of Phase 4 is without a plan.

### Anti-patterns

No `TBD`, `FIXME`, `TODO` or `HACK` marker stands in a changed file under `extensions/`, `test/`, `features/` or `scripts/`.

## Human judgment

[04-UAT.md](04-UAT.md) records 19 tests, each with the result `pass`. Tests 1 to 14 are my 14 points, under the same numbers. Tests 15 to 17 are the three rules that none of those points asked. Tests 18 and 19 are two details that the short form had left out of tests 3 and 4: the moment in which another Pi removes a needed plugin (N6), and a plugin folder that cannot be read.

The file says that the orchestrator asked in two rounds, and that the maintainer accepted the 14 together and then answered yes to the other five together. This rests on that record. I did not see the exchange.

The alternatives that were offered for the 14 points are kept here.

| Test | Subject | Alternative that was not taken |
| ---- | ------- | ------------------------------ |
| 1 | Partial also covers needed plugins | List their losses first, or stop and ask |
| 2 | Retry and a needed plugin whose marketplace moved | Stop and say that the marketplace changed |
| 3, 18 | A change between Enter and install | Compare again right before each plugin |
| 4, 19 | Stop and ask when consent cannot be shown to cover | Install at once, as the prototype does |
| 5 | Truthful messages, and the slow-disk case | Wait longer before the result |
| 6 | A count of hidden checked plugins | Name them at once |
| 7 | Installed plugins stay after a failure or Cancel | All or nothing |
| 8 | "The offer changed" when nothing changed | Another sentence, or another read |
| 9 | A folder that never answers blocks after Cancel | Give up after a few seconds |
| 10 | Old version number on a switched-off needed plugin | Record the new version |
| 11 | First `info --fetch` without the needed plugins | Fix in this phase |
| 12 | A plugin state added later | Add a check |
| 13 | Rare situations with small tests only | Extend the test harness |
| 14 | No trial by hand | One short session |

## Prohibitions of judgment tier

All 13 rules now have a recorded answer, so none is flagged. "Holds" is my reading of the code and tests. The last column names the answer of the maintainer.

| Prohibition | My reading | Tests in `04-UAT.md` |
| ----------- | ---------- | -------------------- |
| PBL-01: never report an install that the typed row does not report | Holds | 5 |
| PBL-01: never call a plugin compatible while its content is unknown | Holds (`info-rows.ts:193`, `features/plugin/tui/install.feature:394`) | 15 |
| PBL-03: never install without a part that was not named before or in the result | Holds; needed plugins are named only in the result | 1, 3 |
| PBL-03: never check Partial by itself or carry it to another plugin | Holds after `ce95269a8` | 4 |
| PBL-03: never count consent from before the omissions were on screen | Holds | 4 |
| PBL-03: never use one plugin's consent for one whose content nobody knew | Holds for checked plugins; limit for needed ones | 1, 4 |
| PBL-04: never install a hidden checked plugin without a count before the key | Holds | 6 |
| PBL-05: no install path beside the typed command | Holds (`handlers/plugin/browse.ts`) | 16 |
| PBL-05: never install a plugin that `Selected plugins` does not list | Holds | 6 |
| PBL-05: never drop a plugin from a result without a word | Holds | 5 |
| PBL-05: never say canceled for an installed plugin, never stop an install halfway | Holds, except the slow-disk case | 5, 7 |
| PBL-05 and PBO-05: Retry never repeats an installed plugin or widens scope, configuration or consent | Holds, with the limits of tests 1 and 2 (case V3-other, `retry.test.ts`) | 17 |
| PBL-05: the documents never promise an undo | Holds | 7 |

## Notes that block nothing

- **Differences of the last report:** the stale sentences in `04-CASES.md` and `04-SECURITY.md` are corrected, and `04-SECURITY.md` now says that N6 and the unreadable folder were accepted in a second question.
- **Test 13:** the maintainer saw the group of rare situations and one example, not the whole list. The list is in `04-UAT.md`.
- **Test 14:** no person has tried the new flow by hand, and no such step is planned.
- **`04-VALIDATION.md`:** closed. Its "Green" rows refer to "Final evidence", which is the run on `ce78b1570`.
- **`04-SECURITY.md`:** `threats_open: 0`.

## Gaps

None.

---

_Verifier: Claude (gsd-verifier)_
