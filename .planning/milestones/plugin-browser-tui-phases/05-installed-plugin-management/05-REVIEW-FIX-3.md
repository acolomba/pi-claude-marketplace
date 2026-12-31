---
phase: 05-installed-plugin-management
fixed_at: 2026-12-27T17:44:24Z
review_path: .planning/phases/05-installed-plugin-management/05-REVIEW-4.md
iteration: 3
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report 3

**Source review:** [05-REVIEW-4.md](05-REVIEW-4.md). The base is `b2a528d89`. All checks ran in the working tree of `features/tui`, not in a separate worktree.

All three findings were right, and all three are fixed. "Red" is the result of the new tests on the code of `b2a528d89`. The logic of each fix still needs a look by a person.

## Fixed Issues

### WR-31: A description with the text of an omission removes that omission from the list in Info

**Status:** fixed: requires human verification. **Commit:** `f13de79e7`, by the coordinator. Scenario and case: `2acb23d1f`.

`updateRows` compares an omission only with the rows that say what the installation lacks, and never with the description.

- Red: 1 test of `info-rows.test.ts`, and in Pi U47-words, whose Info named the hook and not the server.

### WR-32: After a refused update, the page of an installed or disabled plugin has no offer, and its notice points to an Info that names nothing

**Status:** fixed: requires human verification. **Commit:** `f13de79e7`, by the coordinator. Scenario and case: `2acb23d1f`.

After a refusal, `inspectOpen` reads the offer for each status, and not only for those that say that a newer version exists.

- Red: 4 tests of `plugin-browser.test.ts`, and in Pi U48-left, whose Info never got the row of the hook.

I read this commit again and found no error in it. When another plugin's page is open at the refusal, that page reads its offer too. The read uses no network and changes no claim.

### IN-31: Install and Enable still show raw text when the catalog lost the plugin or cannot be read

**Status:** fixed: requires human verification. **Commit:** `10ad55aa4`. Case: `2acb23d1f`.

| Action | What changed meanwhile | What the browser says now |
| --- | --- | --- |
| Install | The catalog lost the plugin | `Install failed for app: not in manifest.` |
| Install | The catalog is broken | `Install failed for app: unparseable.` |
| Install | The folder of the marketplace is gone | `Install failed for app: source missing.` |
| Enable | The catalog lost the plugin | `Enable failed for app: Plugin "app" not found in marketplace "tools".` |

Install has the fix that the review proposes. Its wording is that of a plugin in an installation of several, `app@tools: not in manifest.` The row of Enable has no reason, so its first cause takes that place, without its last period. The other causes stay in Messages. A Disable without a reason keeps its text, because an existing test asks for that. The typed commands did not change.

- Red: 3 tests of `browse.test.ts`, and in Pi R16-lost. Two more tests hold the text of a row that has neither a reason nor a cause. They were green before.

## Correction of the second report

[05-REVIEW-FIX-2.md](05-REVIEW-FIX-2.md) says under WR-22: "When the user leaves the form during its read, the page behind it reads the new offer itself." That was true only for a plugin whose status says that a newer version exists. The page of an `installed` or `disabled` plugin read the plugin again without its offer. It is true for each status since `f13de79e7`.

## Decisions to revisit

| Decision | Alternative | Cost |
| --- | --- | --- |
| Enable shows the sentence of its command, and Install the reason `not in manifest` | One sentence for both | The browser would have to read the text of a cause, or the typed Enable would need a reason in its row |
| Info that opens at once after a refusal gets the new rows a moment later | Hold the notice until the offer is read | The notice would come later for each refusal |

## New points for a person

None.

## Weak proofs

- Enable, a broken catalog and a missing marketplace folder have unit tests and the reproductions of the review, and no scenario.
- U48-left shows Escape while the command runs. Escape during the read after it has unit tests alone, also for a disabled plugin.
- The comparison with the prototype covers only the nearest screens of the three cases. The prototype cannot reach their ends.

## Checks

| Check | Result |
| --- | --- |
| Direct coverage of `info-rows.ts`, `plugin-browser.ts` and `browse.ts` | Exit code 0 for each, at the limit of 100 % |
| `npm run test:modules`, `tui-reference.mjs --probe` and `plugin-picker.test.ts` | Exit code 0 |
| `tui-scenarios.mjs` | 236 of 236 |
| `tui-compare.mjs --self-test` | 38 of 38 |
| `npm run test:tui` | 2 of 2 |
| Cucumber, adapter | All 392 scenarios of the browser passed |
| Cucumber, builtin | 21 of 21 |
| The three new cases with their faults | Each fails at the named step, U47-words in both profiles |
| The cases of `update.feature`, `installed.feature` and `install-results.feature` at the default size and 60x20 | 120 of 120 folders, 1,494 steps |
| `--test-audit` and `--audit-cases` | 6 of 6, and adapter 392, builtin 21 |
| Features of the typed commands against `c58db3405` | No difference |

All of them ran on `2acb23d1f`, the last commit that changes code or tests.

`npm run check`, `check:merge`, the full comparison and the four full streams did not run here.

## New totals

| | Before | Now |
| --- | --- | --- |
| Cases | 377 | 380 |
| Folders of `--all` | 6,042 | 6,090 |
| Transitions of `--all` | 76,615 | 77,133 |
| Scenarios on the prototype | 236 | 236 |
| Proofs, adapter | 389 | 392 |
| Proofs, builtin | 20 | 21 |
| Rows of the ledger | 409 | 413 |

The folders and transitions of `--all` are counted from the case list, not from a run.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
