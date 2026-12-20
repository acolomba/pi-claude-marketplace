---
phase: 02-shared-workflow-directories
plan: 10
subsystem: plugin-lifecycle
tags: [workflows, scopes, update, reinstall, ownership, refusal, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "the folder gate of the update swap (02-05), otherScopeWorkflowClaims and workflowHolderOf (02-07), publish without replacing (02-08), the home restarts and the saved-text step (02-09)"
provides:
  - "assertSoleWorkflowClaimant(input, relate?, readClaims?): refuses an operation over recorded names the other scope claims too"
  - "ThreePhaseArgsBase.readWorkflowClaims, read by the folder gate, both sole-claimant checks, and the holder lookup of the update's workflows commit"
  - "notifyPhaseFailure(error, reason, failures): the swap chooses the reason of a phase-3 row and lists only the failures an undo did not repair"
affects: [02-11, 02-12, 02-13, 02-15, 02-16]

actuals:
  tokens: 16969
  tasks: 2
  commits: 2
plan_head_before: f66685ca758ea41c6cf5d7c10f44327bdbb43a1c
plan_head_after: 09ad06b1256a12e644fbfb0d2f88acce3e7624cd

tech-stack:
  added: []
  patterns:
    - "A refusal that carries no CleanupLeakError wrapper means that the workflows commit restored everything it had moved"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-record.ts
    - test/orchestrators/workflow-claims.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/plugin/reinstall-record.test.ts
    - features/workflow/shared-folder-ownership.feature

key-decisions:
  - "An update or a reinstall is refused whole while the other scope claims a workflow of the installed record too, before staging and again under the state lock before the intent mark (D-SI-02, WISO-04)"
  - "A phase-3 row reads {workflow name taken} only when the refusal is the one failure and its undo restored everything; it keeps {rollback partial} otherwise"
  - "That row keeps the reinstall hint in its cause, because the other bridges may already hold the new version"

patterns-established:
  - "A test that needs an undo to fail writes a file at the displaced target from inside the injected claims reader, which the commit calls between the move and the undo"

requirements-completed: [WISO-04]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, a user update of a workflow both scopes claim fails with {workflow name taken} and names the project scope; the shared file and both records keep their bytes"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#An update of a workflow both scopes claim is refused"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A user reinstall of a workflow both scopes claim fails the same way and changes nothing"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A reinstall of a workflow both scopes claim is refused"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/reinstall-record.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "An update whose new workflow name the project placed meanwhile fails with {workflow name taken}, names the project scope, and puts the old workflow back; a failed undo keeps {rollback partial}"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user update cannot take a new workflow name the project placed"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts (the D-SI-02 cases for a taken new name)"
        status: pass
    human_judgment: false
  - id: D4
    description: "An update of a workflow only this scope claims still replaces its file in the shared folder"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#An update of a workflow only this scope claims still updates in the shared folder"
        status: pass
    human_judgment: false

duration: 47min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 10: Refuse an update or reinstall of a workflow both scopes claim Summary

**An update or a reinstall no longer replaces a workflow file that the other scope also claims. The whole command fails with `{workflow name taken}`, and the row names the workflow and the scope that holds it.**

## Performance

- **Duration:** 47min, including one full run of `npm run check` (about 20 minutes)
- **Started:** 2026-12-19T08:42:07Z
- **Completed:** 2026-12-19T09:29:00Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments

- `assertSoleWorkflowClaimant` refuses when the other scope claims a workflow of the record that is being replaced. It reads nothing for a record that claims no names, and it does not read the other scope while the folders are distinct.
- The update swap runs that check before it stages anything, and again under the state lock before it marks the record. A disabled record claims no names.
- The workflows commit of an update asks which scope holds a taken new name, as an install does.
- A phase-3 row reads `{workflow name taken}` when the commit put everything back. Entry 152 of `.planning/WINDOWS.md` recorded the wrong reason. It is now marked fixed, through `gsd-tools windows fixed 152`.

## Task Commits

1. **Task 1: refuse an update or reinstall of a doubly claimed workflow (tracer)** - `61d2e125` (fix; RED and GREEN in one commit)
2. **Task 2: name the holder of a taken new name, and correct the row's reason** - `09ad06b1` (fix; RED and GREEN in one commit)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

Adapter profile. For Task 1, the two changed extension files were set back to `f66685ca` while the new scenarios ran, and then restored. For Task 2, the new scenario ran before any extension file changed.

| Scenario | Result with the old code |
|---|---|
| An update of a workflow both scopes claim is refused | Fails at `Then the command reports these results:` after the update. Expected `error`; got `warning` and `A plugin operation needs attention.`, because the update succeeded |
| A reinstall of a workflow both scopes claim is refused | Fails at the same step for the same reason: the reinstall succeeded |
| An update of a workflow only this scope claims still updates in the shared folder | Passes. It is the control |
| A user update cannot take a new workflow name the project placed | Fails at the result row. Got `rollback partial`, `workflow "demo:bye" is a file this extension did not install`, and a `workflows` rollback child |

In both refusal scenarios, the published workflow text changes after the two installs. So the unchanged file text also proves that the user scope did not write there.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `export async function assertSoleWorkflowClaimant` (== 1) | PASS (1) |
| Task 1: `assertSoleWorkflowClaimant` in `update-swap.ts` (>= 2) | PASS (2) |
| Task 1: `readWorkflowClaims` in `update-swap.ts` (>= 2) | PASS (7) |
| Task 1: the reinstall scenario title (== 1) | PASS (1) |
| Task 2: `workflowHolderOf` in `update-swap.ts` (>= 1) | PASS (2) |
| Task 2: the new-name scenario title (== 1) | PASS (1) |

Both verify commands exited 0. Task 2 ran a wider set than its verify command names: every test under `test/orchestrators/{plugin,marketplace,reconcile}` (6320 passed). Direct coverage is 100% for `workflow-claims.ts`, `update-swap.ts`, `update-flow.ts`, `reinstall-record.ts`, and `reinstall-flow.ts`. The `shared-folder-ownership` and `lifecycle` features passed 25 scenarios.

## Full gate

`npm run check` ran once on HEAD `09ad06b1256a12e644fbfb0d2f88acce3e7624cd` with a clean tree, on Node v26.15.1. Exit code **0**. Cucumber: adapter 2736 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None.

## Decisions Made

- **When a taken new name reads `{workflow name taken}`.** The swap gives this reason only when the refusal is the single failure and the commit's undo left nothing behind. The undo wraps the refusal in a `CleanupLeakError` when it leaves something. Three unit cases prove the arms: everything restored, a failed undo, and a refusal together with a failed record save. The last two keep `{rollback partial}` and its children.
- **The row keeps the cause `Plugin "..." failed during physical replace. Run /claude:plugin reinstall ... to repair it.` before the refusal.** The undo covers workflows only, as "Known limits" says, so the hint still tells the truth. The row shows no `[workflows] (rollback failed)` child, because that undo did not fail.
- **`marketplace update` and `apply` rows now carry that cause too.** Before, a phase-3 row of these commands showed no cause, so the new reason alone would not say which workflow is taken, or by whom.
- **An update is refused also when the new version drops the shared workflow.** The swap would move the file away in that case. Only the record's names decide.
- **The newer version is published before the restart**, because `check:features` allows no `Given` after a `When`. The scenarios therefore also assert the `will update` rows that the load prints.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A production file outside the plan's list changed**
- **Found during:** Task 2
- **Issue:** The callback that reports a phase-3 failure now also passes the reason, and reinstall has its own copy of that callback.
- **Fix:** One line in `extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts`. The plan already allowed the changes in `update-flow.ts` and `reinstall-record.ts`.
- **Commit:** 09ad06b1

**2. [Rule 3 - Blocking] Existing tests that stated the old behavior changed**
- **Found during:** Tasks 1 and 2
- **Issue:** A WISO-01 case stated that an update to a version with no workflows never asks how the folders relate. It must ask now, because the old record can claim names. Another WISO-01 case counted two reads of the folders, and there are three now. Six cases expected `{rollback partial}` for a taken name that the commit had restored.
- **Fix:** The first case now proves that such an update lands while the folders are shared. The second expects three reads. Five of the six expect the new reason. The sixth, the rendered-row case for `{rollback partial}`, now fails its commit with a folder that refuses writes.
- **Commits:** 61d2e125, 09ad06b1

**Total deviations:** 2 auto-fixed. **Impact:** none beyond the planned behavior.

## Issues Encountered

None.

## Known limits

- **A taken new name is found late.** The refusal of Task 2 comes after the skills, commands, agents, hooks, and MCP servers of the new version are in place, and the swap does not undo those. The record keeps its old version and its `update-in-progress` mark. The swap handled every phase-3 failure this way before this plan. A refusal of a taken new name before the mark would change nothing at all, but the plan asks for the third-phase row, so this is only recorded here. The refusal of a doubly claimed name (Task 1) does come before any change.
- The claims are read without the other scope's lock, as the plan accepts. A claim that appears after the second check meets the publish of 02-08, which cannot replace a file.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-24 is mitigated: both checks refuse before any file moves, and the scenarios and unit cases compare the bytes of the file and the records. T-02-25 is mitigated: the row names the holder. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-11. WISO-04 stays open in REQUIREMENTS.md until the sibling plans that also declare it finish.

## Self-Check: PASSED

- FOUND: the ten modified files in `f66685ca..09ad06b1`
- FOUND: 61d2e125 and 09ad06b1 (ancestors of HEAD)
- All six acceptance criteria hold.
