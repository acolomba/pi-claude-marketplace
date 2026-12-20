---
phase: 02-shared-workflow-directories
plan: 13
subsystem: plugin-lifecycle
tags: [workflows, scopes, apply, reconcile, reset, notifications, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "workflowKeepFor and the keep option of the workflows bridge (02-11), the workflowKept members of the three removal outcomes (02-12)"
provides:
  - "{workflow kept} on apply's uninstalled, disabled, and marketplace remove rows"
  - "PluginOutcomeBase.workflowKept?: true on the reconcile outcomes"
  - "EarlierStateView plugins carry workflows, and workflowNames names enabled records only"
  - "SweepResult swept arm: keptWorkflows: ReadonlySet<string>"
  - "A reset keeps each workflow the other scope's enabled record claims"
affects: [02-14, 02-16]

actuals:
  tokens: 19665
  tasks: 2
  commits: 2
plan_head_before: aab960efc936d552f1ed271446a5e599b5c05b14
plan_head_after: 14cbc0891667defc4ec43b6a544ccd31df9cb1ea

tech-stack:
  added: []
  patterns:
    - "Reset reads the other scope's claims with its own tolerant reader, because loadState refuses a state of another generation"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - features/workflow/shared-folder-ownership.feature
    - docs/output-catalog.md
    - test/architecture/soft-dep-marker-policy.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/reconcile/reconcile.messaging.test.ts
    - test/orchestrators/reset/legacy/earlier-state.test.ts
    - test/orchestrators/reset/reset.messaging.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/sweep-removals.test.ts
    - test/orchestrators/reset/sweep.test.ts

key-decisions:
  - "Apply's (uninstalled) row shows its reasons, so that {workflow kept} is visible there (D-SI-02, WISO-04)"
  - "A reset keeps each workflow name an enabled record of the other scope claims, and every name when that scope's state.json cannot be read (D-SI-02, WISO-04)"

patterns-established: []

requirements-completed: [WISO-04]

coverage:
  - id: D1
    description: "An apply that uninstalls a plugin keeps a workflow the other scope claims and says {workflow kept} on the row"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Applying a project config that drops a plugin keeps a workflow the user also claims"
        status: pass
    human_judgment: false
  - id: D2
    description: "Apply's disable, dependency disable, and clean and partial marketplace remove rows say {workflow kept} only for the plugin that kept a file"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/reconcile/apply.test.ts and notify.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A reset of either scope leaves the file and the record of the other scope as they were, and the rebuild is refused"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Resetting the project scope keeps a workflow the user also claims"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Resetting the user scope keeps a workflow the project also claims"
        status: pass
    human_judgment: false
  - id: D4
    description: "A reset reads the claims of an earlier generation, ignores disabled records, and keeps every name when the other scope's state.json cannot be read"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false

duration: 41min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 13: Keep the other scope's workflow in apply and reset Summary

**`apply` now says `{workflow kept}` on the row of a plugin whose workflow file stayed, and `reset` no longer deletes a workflow file that the other scope also claims.**

## Performance

- **Duration:** 41min, including one full run of `npm run check`
- **Started:** 2026-12-19T11:13:59Z
- **Completed:** 2026-12-19T11:55:02Z
- **Tasks:** 2
- **Files modified:** 20

## Accomplishments

- Apply's uninstall, disable, dependency disable, and marketplace remove rows end with `{workflow kept}` when the step left a file in place. A marketplace remove marks only the plugins that kept a file.
- A reset asks which names the other scope claims before it removes a workflow. It keeps those names, and it keeps every name when the other scope's `state.json` cannot be read.
- The rebuild after such a reset is refused. A project reset reports `{workflow folder shared}`, and a user reset reports `{workflow name taken}`.
- A reset removes only the files of enabled records, because a disabled record has no file.
- An `(uninstalled)` row of a reset carries `{workflow kept}`, after `{data kept}` under `--keep-data`.

## Task Commits

1. **Task 1: apply's rows (tracer)** - `3290465c` (fix)
2. **Task 2: reset** - `14cbc089` (fix)

Task 1's verify command passed on the tree that was committed. It did not run again between the commit and Task 2. Task 2's verify command and the full gate ran the same scenarios again.

## Failing without the change

Each scenario ran under the adapter profile before the code of its task changed.

| Scenario | Result with the old code |
|---|---|
| Applying a project config that drops a plugin keeps a workflow the user also claims | Fails at `Then the results list these marketplaces and plugins:`. The reasons cell was empty, and `workflow kept` was expected |
| Resetting the project scope keeps a workflow the user also claims | Fails at `Then the saved workflow files of the project are unchanged`. The folder was empty |
| Resetting the user scope keeps a workflow the project also claims | Fails at `Then the command reports these results:`. The reset reported 2 successes and no failure, because it removed the project's file and wrote its own |

In the user scenario, the file step passes on the old code too. Both scopes install the same plugin, so the rebuilt file has the same bytes. The result step, the row, and the project record prove that scenario.

The unit cases were also red before the code:

- Task 1: 18 new WISO-04 cases in `notify.test.ts` and `apply.test.ts`, 18 failed. Each failure was the missing token.
- Task 2: 31 of 166 cases in the four reset test files failed. 8 of them are new WISO-04 cases. The others are older cases whose expected view or sweep result has a new member.

Two Task 2 cases were not red first. "A sweep whose scope roots became one folder refuses before it compares the workflow folders" guards an order that already held. The user-scope sweep case was added after the code, for the second direction of the claims read.

Two scenario tables were corrected while they were being written. The pending row of the apply scenario left out the `version` column, and the reset scenarios expected `needs reload` to be true. The second one is explained under "Known limits".

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `workflowKept` in `apply-outcomes.ts` (>= 1) | PASS (1) |
| Task 1: `withWorkflowKept` in `notify.ts` (>= 2) | PASS (2) |
| Task 1: the apply scenario title (== 1) | PASS (1) |
| Task 2: `readonly workflows` in `earlier-state.ts` (>= 2) | **NOT MET by count (1)** |
| Task 2: `workflowKeepFor` in `sweep.ts` (>= 1) | PASS (2) |
| Task 2: the user reset scenario title (== 1) | PASS (1) |

The fourth criterion expected the new member beside the one in the private `Read` wrapper. The wrapper only carried the workflow names past the plugin, so the new member made it needless, and it was removed. What the criterion stands for holds: each plugin of the view carries its `workflows`, and the tests compare the whole view.

Direct coverage is 100% for the seven source files that the commands name, and for the two `*.messaging.ts` files.

## Full gate

`npm run check` ran once on HEAD `14cbc0891667defc4ec43b6a544ccd31df9cb1ea` with a clean tree, on Node v26.15.1, from 11:35:08Z to 11:52:56Z. Exit code **0**. Cucumber: adapter 2745 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None.

## Decisions Made

- **Apply's `(uninstalled)` row now shows its reasons.** Its row policy hid them, so the token reached the outcome and not the user. No decision ID asked for the hiding, and no other uninstalled row of apply has a reason.
- **Reset shares apply's row policies.** Its only difference was that same policy, so its copy was removed.
- **A dependency disable also carries the token.** The plan names apply's disable, and this step disables a plugin through the same code.
- **A disabled record's row in a reset never says `{workflow kept}`.** It had no file that could stay.
- **The claims are read just before the first removal, under the scope's lock.** A sweep that refuses or stops earlier does not read them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Apply's row policy hid the token**
- **Found during:** Task 1
- **Issue:** `RECONCILE_APPLIED_CONTEXT` had `contentReasons: false` for `(uninstalled)`, so the row dropped every reason.
- **Fix:** The policy now shows them, and reset's duplicate override is gone. The three tests that pin the two policies changed with it, and so did the sentence in `docs/output-catalog.md` that described the difference.
- **Files modified:** `reconcile.messaging.ts`, `reset.messaging.ts`, `docs/output-catalog.md`, `soft-dep-marker-policy.test.ts`, and the two messaging tests. None of them is in the plan's file list.
- **Commit:** 3290465c

**2. [Rule 2 - Missing critical] The dependency disable dropped the flag**
- **Found during:** Task 1
- **Issue:** The plan did not name `applyDependencyDisables`, which also keeps files.
- **Fix:** It carries `workflowKept`, with a test.
- **Commit:** 3290465c

**Total deviations:** 2 auto-fixed. **Impact:** both were needed for the plan's own truths about apply's rows.

## Issues Encountered

None.

## Known limits

- A reset whose rebuild fails does not ask for a `/reload`, although it removed the plugin's other files. A failed row never asks for one. This was so before this plan, and the two reset scenarios record it.
- `removeFormerWorkflows` now gets the names of enabled records only, because it takes the same list. Its own code did not change.
- `docs/output-catalog.md` does not yet say that apply's rows carry `{workflow kept}`. 02-16 owns the documentation.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-31 is mitigated: the sweep keeps the names the other scope claims, reads them with the tolerant reader, keeps every name on a failed read, and removes only the names of enabled records. T-02-32 is mitigated: apply's removal rows name the kept file. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-14, the race tests between two Pi processes. WISO-04 stays open in REQUIREMENTS.md until the sibling plans that also declare it finish.

## Self-Check: PASSED

- FOUND: the 20 modified files in `aab960ef..14cbc089`
- FOUND: 3290465c and 14cbc089 (ancestors of HEAD)
- Five of the six acceptance criteria hold. The sixth is not met by count, as the table above explains.
