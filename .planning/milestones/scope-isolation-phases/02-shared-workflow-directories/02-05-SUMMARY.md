---
phase: 02-shared-workflow-directories
plan: 05
subsystem: plugin-update
tags: [workflows, scopes, update, reinstall, refusal, state-lock, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "assertWorkflowFolderFree, WorkflowPlacementRefusedError, and workflowDirsRelation (02-04); the Given that starts Pi at home with PI_CODING_AGENT_DIR unset (02-03)"
provides:
  - "the folder check in assertNamesFree of update-swap.ts, which update, reinstall, dependency moves, and apply's catalog moves share"
  - "the folder check repeated under the state lock, first in markUpdateInProgress"
  - "ThreePhaseArgsBase.relateWorkflowDirs?"
  - "update and reinstall rows that carry the reason and the cause of a WorkflowPlacementRefusedError"
  - "the step `the user restarts pi in the home folder with the environment variable \"PI_CODING_AGENT_DIR\" unset`"
affects: [02-06, 02-07, 02-08, 02-09, 02-10, 02-11, 02-15, 02-16]

actuals:
  tokens: 9126
  tasks: 2
  commits: 2
plan_head_before: 6781bd1fa9fbd46964c2288d325d66fdebce7868
plan_head_after: 2466e87dd74f80e83d061e99cf445417bafc2079

tech-stack:
  added: []
  patterns:
    - "A check that can go stale while the swap stages runs again as the first statement under the state lock, before the intent mark"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-record.ts
    - features/workflow/shared-folder.feature
    - features/step_definitions/scope-state.steps.ts
    - features/support/world.ts

key-decisions:
  - "The update and reinstall rows carry a refused workflow placement as their cause, so the user sees the way out and not only the reason"

patterns-established:
  - "assertCandidateWorkflowFolderFree in update-swap.ts is the one caller of assertWorkflowFolderFree there, for the first check and for the one under the lock"

requirements-completed: [WISO-01]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, a project update to a version with workflows fails with {workflow folder shared}, names the way out, and changes no file of the project scope"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project update at home is refused while the workflow folders are one"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#WISO-01: the swap of a project update whose new version has a workflow is refused while the workflow folders are shared, and writes nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts#WISO-01: a cascade project update into the user's workflow folder fails as workflow folder shared with the refusal as its cause"
        status: pass
    human_judgment: false
  - id: D2
    description: "A project update to a version without workflows still lands, and neither it nor a user update asks how the folders relate"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project update at home of a plugin without workflows still updates"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#WISO-01: a project update to a version without workflows lands and does not ask how the workflow folders relate"
        status: pass
    human_judgment: false
  - id: D3
    description: "Folders that become one after the first check refuse the swap under the state lock, before the intent mark, and a retry lands"
    requirement: WISO-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#WISO-01: a project update refuses when the workflow folders become shared after its first check, before its intent mark, and its retry lands"
        status: pass
    human_judgment: false
  - id: D4
    description: "A project reinstall at home of a plugin with workflows fails with the same reason and cause, and changes nothing"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project reinstall at home is refused"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/reinstall-record.test.ts#WISO-01: a refused workflow folder carries its own reason and the refusal as its cause"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-18
status: complete
---

# Phase 2 Plan 05: Refuse a project update and reinstall in the user's workflow folder Summary

**With Pi at home and `PI_CODING_AGENT_DIR` unset, `update` and `reinstall` of a project plugin with workflows now fail with `{workflow folder shared}` and change nothing. The swap they share checks the folder before it stages, and again under the state lock before it marks the record.**

## Performance

- **Duration:** 40min, including the full `npm run check`
- **Started:** 2026-12-19T04:18:42Z
- **Completed:** 2026-12-19T04:58:49Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- `assertNamesFree` checks the folder after the cross-plugin name check. The swap runs it before any staging, and `assertUpdateNamesFree` runs it before a dependency moves. Update, reinstall, and apply's catalog moves all reach it.
- `markUpdateInProgress` repeats the check as its first statement under the state lock. A refusal there goes through the existing abort path: the staging is removed, the lock is released, and the record keeps its bytes.
- Update and reinstall rows read the reason from `WorkflowPlacementRefusedError.reason`, so the errors that 02-07 and 02-08 add need no new arm in these two classifiers.
- A project update to a version without workflows, and any user-scope update, never probes the folders.

## Task Commits

1. **Task 1: refuse the project update at home** - `85bce724` (feat; RED and GREEN in one commit)
2. **Task 2: recheck under the lock, and the reinstall row** - `2466e87d` (feat; RED and GREEN in one commit)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

All runs use the adapter profile. "Put back" means that the changed extension files held their earlier content during the run.

| Scenario in `features/workflow/shared-folder.feature` | Extension code | Result |
|---|---|---|
| A project update at home is refused while the workflow folders are one | put back to `6781bd1f` | Exit 1. Fails at `Then the command reports these results:`. The update succeeded: `cascade, warning, true, A plugin operation needs attention.`; expected `cascade, error, false, A plugin operation has failed.` |
| A project reinstall at home is refused | put back to `6781bd1f` | Exit 1. Fails at `Then the command reports these results:` with the same difference. The reinstall succeeded |
| A project reinstall at home is refused | at `85bce724`, after Task 1 | Exit 1. Fails at `Then the results list these marketplaces and plugins:`. The row read `unreadable` with no cause; expected `workflow folder shared` and the cause |

After the change, the feature file passes: 5 scenarios, 82 steps.

Controls that pass before and after: `A project update at home of a plugin without workflows still updates`, and the two scenarios from 02-04.

The unit test of the check under the lock failed before Task 2's change with `Missing expected rejection`, and the reinstall record test failed with no `reasons` and no `cause`.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `assertWorkflowFolderFree` in `update-swap.ts` (>= 2) | PASS (2) |
| Task 1: `relateWorkflowDirs` in `update-swap.ts` (>= 2) | PASS (5) |
| Task 1: `WorkflowPlacementRefusedError` in `update-flow.ts` (>= 1) | PASS (3) |
| Task 1: the update scenario title (== 1) | PASS (1) |
| Task 2: `WorkflowPlacementRefusedError` in `reinstall-record.ts` (>= 1) | PASS (4) |
| Task 2: `assertWorkflowFolderFree` in `update-swap.ts` (>= 3) | PASS (3), see below |
| Task 2: the reinstall scenario title (== 1) | PASS (1) |

The plan counts the import, the gate, and the recheck for the `>= 3` criterion. Here the gate and the recheck both call one private helper, so the three lines are the import, the helper's call, and the doc comment of `markUpdateInProgress`. The unit test proves the recheck; the count does not.

Both verify commands exited 0: 670 unit tests for Task 1 and 405 for Task 2, 100% direct coverage for `update-swap.ts`, `update-flow.ts`, and `reinstall-record.ts`, and the feature file.

## Full gate

`npm run check` exit code **0** on HEAD `2466e87dd74f80e83d061e99cf445417bafc2079`, with a clean tree, on Node v26.15.1. Cucumber: adapter 2716 scenarios passed, builtin 249 passed. The commit that adds this SUMMARY changes only planning files.

## Fallow markers

None.

## Decisions Made

- The failure rows carry the refusal as their cause. See deviation 1.
- One private helper, `assertCandidateWorkflowFolderFree`, builds the arguments for both checks, so they cannot differ.
- `assertUpdateNamesFree` spells out its `Pick` type. Fallow refuses an exported signature that names the private `NamesFreeArgs` type.
- The restart step records what the new session reports, as the existing restart step does. Both update scenarios therefore state the `will update` row that the load prints.
- The commit types are `feat(update)` and `feat(reinstall)`, as `.agents/skills/committing/SKILL.md` allows no phase or plan number in a message.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] The reason alone would leave out the way past the refusal**
- **Found during:** Tasks 1 and 2
- **Issue:** The plan adds the typed reason. `cascadeFailureOutcome` in `update-flow.ts` and `isRenderedCause` in `reinstall-record.ts` attach a cause only for the error classes they list. A cascade update and a reinstall would show `{workflow folder shared}` without the sentence that says what to do.
- **Fix:** Both lists now include `WorkflowPlacementRefusedError`. Its message names no absolute path, and the scenarios check that the result holds none.
- **Files modified:** update-flow.ts, reinstall-record.ts, and their tests
- **Commits:** 85bce724, 2466e87d

**Total deviations:** 1 auto-fixed (1 missing critical). **Impact:** errors that 02-07 and 02-08 derive from `WorkflowPlacementRefusedError` will also show their message as a cause on these rows, so their messages must stay free of absolute paths.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-10 is mitigated by the check under the state lock, and T-02-11 by the `instanceof` arm in each classifier, with the tests listed above. A link that another process makes after the check under the lock and before the workflow commit is not caught. The plan does not name this remaining window, and no test covers it. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-06. The enable and apply rows do not read the new reason yet, and `previewInstall` does not check the folder yet. WISO-01 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: the nine modified files in `6781bd1f..2466e87d`
- FOUND: 85bce724 and 2466e87d (ancestors of HEAD)
- All seven acceptance criteria hold.
