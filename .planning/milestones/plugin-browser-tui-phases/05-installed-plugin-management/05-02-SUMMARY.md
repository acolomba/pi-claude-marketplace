---
phase: 05-installed-plugin-management
plan: "02"
subsystem: ui
tags: [tui, browser, uninstall, prune, dependencies, retry, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "`readDependents`, `changeOutcome`, the seed of the pin, and 05-CASES.md (plan 05-01)"
provides:
  - "The form of Uninstall has `Keep data` and `Prune unused dependencies`"
  - "The question names the unused dependencies that go and the plugins that still need the plugin, and says what `apply` does"
  - "The command refuses under the scope lock when more would go than the question named, and the browser asks again"
  - "The result names what was pruned, who still needs the plugin, and data that stays"
  - "Retry of a removal asks again with the first choices"
affects: [plugin-browser, uninstall, tui-compare, 05]
actuals:
  tokens: 58863
  tasks: 3
  commits: 3
plan_head_before: 37d0a3a613a2767ae30d1b9942262844618f4b33
plan_head_after: 659d86a6cb9b4cc448c3f09c7b63724b03a7e2d3
tech-stack:
  added: []
  patterns:
    - "A question that needs fresh facts reads them first (`ask`), and a failed read leaves a question that nobody can confirm"
    - "What the question said travels with the selection, and the command compares it under the lock"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/removal-text.ts
    - test/edge/browser/removal-text.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - features/plugin/tui/uninstall.feature
    - features/plugin/tui/retry.feature
    - features/step_definitions/plugin/uninstall.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The question says what the next `/claude:plugin apply` does. It does not repeat the promise of the pin that a load disables plugins, because that is false in Pi"
  - "Only one more plugin that goes refuses a removal. Fewer plugins, or another plugin that needs the removed one, do not"
  - "A question that the command would refuse has no `Uninstall`"
requirements-completed: []
coverage:
  - id: D1
    description: "The form of Uninstall has Keep data, off, and Prune, on. Both are absent while the other configuration still declares the plugin. The question starts on Cancel."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature (N30-options, M4-cancel)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case N30-options and its 15 other folders"
        status: pass
    human_judgment: false
  - id: D2
    description: "Saved data follows the choice on disk, also for the unused dependencies."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature (N33-delete, N33-keep)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The question names the unused dependencies that go and every plugin that still needs the plugin, and the result names them again."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature (N31-names, R11-dependent, N36-reload)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case N31-names and its 15 other folders"
        status: pass
    human_judgment: false
  - id: D4
    description: "A removal that would take more than the question named changes nothing and asks again. One that takes fewer goes on."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature (N34-more, N34-fewer, M4-retain, M4-delete)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/uninstall.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A dependency that another plugin needs, and a plugin whose dependents nobody can read, have a question with the reason and without Uninstall."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature (N35-needed, N37-unreadable)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Retry of a removal asks again from fresh facts, with Cancel selected and with the first choices."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y33-again, Y4-remove)"
        status: pass
    human_judgment: false
  - id: D7
    description: "A removal never takes a plugin or data that its question did not name, and a failed read never looks like a plugin that nothing needs."
    requirement: PBL-08
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "These are prohibitions of the plan. Tests cover the known ways to break them, and a person judges the sentences as a whole."
completed: 2026-12-26
status: complete
---

# Phase 5 Plan 2: Uninstall with Keep Data, Prune and Dependents Summary

**The question before a removal names every plugin that goes and every plugin that still needs it. The command holds the browser to that list under the scope lock. Saved data stays or goes as the user chose.**

## Commits

| Commit | Title |
| --- | --- |
| `616132235` | feat(browser): choose what Uninstall keeps |
| `d63ceeea6` | feat(browser): name what an uninstall takes and who needs it |
| `659d86a6c` | docs(browser): record the proofs of an uninstall |

## Red before the change

| What | Result |
| --- | --- |
| The form, `uninstall.feature` with 18 scenarios | 15 failed, at "the plugin browser shows these rows" and at the first key press on the new rows. `npm run test:cucumber:profile -- --profile adapter features/plugin/tui/uninstall.feature --parallel 4`, exit 1. `/var/tmp/pbt/0502/red1.log` |
| Faults of the form | 22 of 22 failed at their step. The clean runs passed |
| Faults of the question, the result and Retry | 25 of 25 failed at their step with an assertion. The clean runs passed. `/var/tmp/pbt/0502/t2` |

**The scenarios N31, N34 to N37 and Y33 have no red run against the old code.** I wrote the code of the question before them. Only the fault runs show that they can fail. For N36-reload, the fault changes the result of the removal and not the load.

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100% |
| `plugin/tui/uninstall.feature` and `plugin/uninstall.feature` | 0 | 45 scenarios passed, 24 of them in the browser |
| `retry.feature` | 0 | 30 scenarios passed |
| `navigation.feature`, together with the three above | 0 | 84 scenarios passed, before Y33-again was added |
| `tui-scenarios.mjs` on the pin | 0 | 207 passed |
| `tui-compare.mjs --self-test` | 0 | 39 passed |
| N30-options and N31-names in all 16 folders | 0 in four parts | 32 of 32 matched |
| Comparison of all cases at the default size and at 60x20 | 0 in four parts | 618 names asked, 620 of 620 folders matched |
| `--test-audit` and `--audit-cases` | 0 | adapter 321, builtin 19, ledger 340 rows |
| No `will be disabled on the next load` in the browser and its features | 0 | none |
| ESLint of the changed files, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean |
| `npm run test:modules` | 0 | passed |

No run was repeated because of load. `npm run check` and `npm run check:merge` were not run here. The comparison folders of this plan are deleted. Their logs are `/var/tmp/pbt/shard-mx-{0,1,2,3}.log` and `/var/tmp/pbt/shard-full-{0,1,2,3}.log`.

## Deviations from Plan

1. **The commits do not follow the tasks one to one.** Retry already kept both choices in the first commit, because Y4-remove compares the question after Retry. The routes, faults and ledger rows of the third task, and Y33-again, are in the second commit, because the audit needs each scenario mapped. The third commit holds the records.
2. **The function is `removalQuestion(expectation, dependents)` and not `removalLines`.** It returns the lines and whether the command can run. A check of the plan's artifact that looks for the text `removalLines` will not find it.
3. **The browser reads again before each question.** `Working…` stands there for a moment, and Escape goes back.
4. **A configuration that cannot be read gives the same question as a broken catalog**, without a name. Info then also says that it cannot tell who needs the plugin.
5. **A plugin that is gone from its scope keeps its old end.** The question has `Uninstall`, and the command says that it is gone.
6. **`Data kept.` was worded in the first commit**, for the pin too, because N33-keep could not match without it.
7. **The self-test has one test less.** It checked the special keys that the old comparison pressed in the form. The form now has every row of the pin, so those keys are gone.
8. **[Rule 1] The step that reads the kept file now fails with an assertion** when the file is missing. It failed with `ENOENT` before, which the ledger does not count as a proof.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The question says what `/claude:plugin apply` does | Keep the sentence of the pin, which is false in Pi | Small: one text, the seed of the pin and the scenarios |
| ` (unused dependency)` behind the names | A list of its own | Small |
| No `Uninstall` in a question that the command would refuse | An ordinary refusal after it | Small: `canRun` |
| The fresh question opens at once after a refusal | The page with the notice, as before | Small: `keepsForm` and `show` |
| Dependents that changed since the question do not refuse | Refuse for any change | Medium: the expectation needs the dependents too |
| One list for enabled and disabled plugins that need it, with ` (disabled)` behind a name | Two lists | Small |
| The result names only the enabled ones, as the row of the command does | All of them | Small, but the row of the typed command has no disabled ones |
| `Pruned:` and `Still needed by` replace the typed words, such as `required by top@tools` | Show the typed words | Small: `removalNotes` in `browse.ts` |
| One more read before each question | Use the facts of the page | Small, but the question could then be old when it opens |

## Known Stubs

None.

## Weak proofs

- When the data folder of a removed plugin cannot be deleted, only the debug log knows. The result never says that data was deleted, only when it was kept.
- `lib stays installed.` after a refusal under the lock has unit tests alone, because the question refuses first.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D7 waits for a person.
