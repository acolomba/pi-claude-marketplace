---
phase: 02-shared-workflow-directories
plan: 08
subsystem: plugin-lifecycle
tags: [workflows, scopes, refusal, hard-link, rollback, race, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "workflowDirsRelation, assertWorkflowFolderFree, and WorkflowPlacementRefusedError (02-04); otherScopeWorkflowClaims, WorkflowTargetOccupiedError, and CommitWorkflowsOptions.holderOf (02-07)"
provides:
  - "WorkflowClaimsUnreadableError { scope }, a WorkflowPlacementRefusedError with the reason unreadable"
  - "assertWorkflowFolderFree refuses a user placement into a shared folder while the project's records cannot be read"
  - "publishWithoutReplace(from, to, link?) and unpublishLinked(from, to) in bridges/workflows/publish.ts"
  - "commitPreparedWorkflows takes the publish function as its last, defaulted parameter"
  - "the step that makes a scope's installation record invalid JSON"
affects: [02-09, 02-10, 02-11, 02-13, 02-14, 02-15, 02-16]

actuals:
  tokens: 20708
  tasks: 2
  commits: 3
plan_head_before: 41142c24fed7c03253e1257459687e6968d200ae
plan_head_after: 4cf524192451177ff17dea2d33c7e4bd7249f554

tech-stack:
  added: []
  patterns:
    - "A file that must not replace another is published with link(2), and taken back by unlink after a device and inode check"

key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/workflows/publish.ts
    - test/bridges/workflows/publish.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - features/workflow/shared-folder-ownership.feature
    - features/step_definitions/plugin/installation.steps.ts

key-decisions:
  - "A target that another file took after it was linked is named in the error text but left out of onPlaced, because callers remove by name what onPlaced reports"
  - "The rollback puts a displaced previous workflow back with the same publish function, so the restore cannot replace a file either"

patterns-established:
  - "A test that makes a workflow commit fail denies link, not rename"

requirements-completed: [WISO-02]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, a user install of a plugin with workflows fails with {unreadable} while the project's state.json cannot be read, and places no file and no record"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user install is refused while the project scope's records cannot be read"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A user update in the same state is refused, and the workflow file and the recorded version stay as they were"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user update is refused while the project scope's records cannot be read"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "With distinct folders the other scope's records are never read"
    requirement: WISO-02
    verification:
      - kind: unit
        ref: "test/orchestrators/workflow-claims.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A workflow is published by hard link, or by a check and a rename where hard links do not work, and an entry already at the name refuses it with the holder"
    requirement: WISO-02
    verification:
      - kind: unit
        ref: "test/bridges/workflows/publish.test.ts"
        status: pass
      - kind: unit
        ref: "test/bridges/workflows/stage.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A failed commit removes a linked target only while it is the same file as its staged copy; a file that took the name stays and is named in the error"
    requirement: WISO-02
    verification:
      - kind: unit
        ref: "test/bridges/workflows/stage.test.ts"
        status: pass
    human_judgment: false

duration: 70min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 08: Refuse on unreadable records, and publish without replacing Summary

**A user install or update into a shared workflow folder now fails with `{unreadable}` while the project's `state.json` cannot be read. A workflow is now placed with a hard link, so it cannot replace a file that appeared at its name.**

## Performance

- **Duration:** 70min, including two full runs of `npm run check`
- **Started:** 2026-12-19T06:50:13Z
- **Completed:** 2026-12-19T08:01:05Z
- **Tasks:** 2
- **Files modified:** 19 (2 created)

## Accomplishments

- `WorkflowClaimsUnreadableError` names the scope whose records cannot be read. Its message holds no path.
- `assertWorkflowFolderFree` reads the project's claims for a user placement, only when the two folders are not distinct and the plugin has workflows.
- `publishWithoutReplace` links the staged file to its target. On EPERM, ENOTSUP, EOPNOTSUPP, ENOSYS, or EMLINK it looks for an entry and then renames.
- `unpublishLinked` compares device and inode before it removes a target.
- A name that is taken between the check and the placement gives the same `WorkflowTargetOccupiedError`, with its holder, as a name that was taken before.

## Task Commits

1. **Task 1: refuse while the project's records cannot be read (tracer)** - `e058318f` (fix; RED and GREEN in one commit)
2. **Task 2: publish without replacing, and an identity-checked rollback** - `8d0d1d31` (fix; RED and GREEN in one commit)
3. **Task 2, test repair found by the full check** - `4cf52419` (test)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

**Task 1.** Adapter profile, `features/workflow/shared-folder-ownership.feature`, with the extension files of `41142c24`: 6 scenarios (4 passed, 2 failed), 112 steps (102 passed, 8 skipped, 2 failed).

| Scenario | Red step |
|---|---|
| A user install is refused while the project scope's records cannot be read | `Then the command reports these results:`. The install succeeded with a warning |
| A user update is refused while the project scope's records cannot be read | The same step. The update succeeded |

**Task 2.** No scenario, as the plan says. `publish.test.ts` failed with `ERR_MODULE_NOT_FOUND` before the module existed. `stage.test.ts`, with the `stage.ts` of `e058318f`, had 38 tests with 6 failed, and those were the six new cases. That `stage.ts` takes no publish function, so the commit ignored the failure each case injects. The red run proves that the new behavior was absent. It does not reproduce a race between two processes; the multi-process test of 02-14 is for that.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `class WorkflowClaimsUnreadableError` in `errors.ts` (== 1) | PASS (1) |
| Task 1: `WorkflowClaimsUnreadableError` in `workflow-claims.ts` (>= 1) | PASS (3) |
| Task 1: `is not valid json` in `installation.steps.ts` (== 1) | PASS (1) |
| Task 1: the update scenario title (== 1) | PASS (1) |
| Task 2: `publish.ts` exists (== 1) | PASS (1) |
| Task 2: `publishWithoutReplace` in `stage.ts` (>= 2) | PASS (4) |
| Task 2: `unpublishLinked` in `stage.ts` (>= 1) | PASS (3) |
| Task 2: `EEXIST` in `stage.test.ts` (>= 1) | PASS (1) |

Both verify commands exited 0. Direct coverage is 100% for `errors.ts`, `workflow-claims.ts`, `install-outcome.ts`, `publish.ts`, and `stage.ts`. The Task 2 run of the `shared-folder-ownership`, `storage`, `collisions`, and `lifecycle` features passed 25 scenarios.

## Full gate

`npm run check` ran twice, on Node v26.15.1 and with a clean tree each time.

| HEAD | Exit code | Result |
|---|---|---|
| `8d0d1d31` | **1** | Three unit tests failed in the direct coverage step. They are not flaky: the install file failed again in three of three runs alone. See deviation 2 |
| `4cf524192451177ff17dea2d33c7e4bd7249f554` | **0** | Cucumber: adapter 2730 scenarios passed, builtin 249 passed |

The commit that adds this SUMMARY changes only planning files.

## Fallow markers

None.

## Decisions Made

- **A replaced target is not in `onPlaced`.** The plan asks for it to be "left in place and reported as still placed". The commit leaves it and names it in the error text, but does not give the name to `onPlaced`. The install undo unlinks every name that `onPlaced` reports, and the update records them. So the reported name would make the caller delete the other process's file, which the plan forbids. A target that still holds this commit's own file, and could not be removed, is in `onPlaced` as before.
- **The restore does not replace either.** A displaced previous workflow goes back with `publishWithoutReplace`. When another file took its name meanwhile, the previous workflow stays in staging, and the error says where the only copy is. Only a target that still holds this commit's own file is replaced by rename.
- **`publish` is a defaulted parameter of `commitPreparedWorkflows`**, as elsewhere in this code. The tests use it to make a placement fail or to race it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] The restore of a displaced workflow could replace another file**
- **Found during:** Task 2
- **Issue:** The plan covers the placement and its reversal. The restore of the previous workflow still used a plain rename, so it would have replaced a file that took the name in between.
- **Fix:** The restore uses the publish function, as described above, with one unit case.
- **Commit:** 8d0d1d31

**2. [Rule 1 - Bug] Three tests outside the plan's files relied on the rename**
- **Found during:** the first full check, after the Task 2 commit
- **Issue:** Two cases in `install-flow-ledger.test.ts` and one in `reinstall-flow.test.ts` made the workflow commit fail by denying `rename`. With a hard link the commit succeeded. The plan's verify command and the commit hook do not run these files.
- **Fix:** They deny `link`, and in the install cases `unlink` too. No production code changed. Because the coverage step stops at the first failure, all module tests ran once after the repair, with exit code 0. The other three `rename` mocks in the orchestrator tests that mention workflows concern skills and marketplace checkouts, so they still test what they say.
- **Commit:** 4cf52419

**3. [Rule 3 - Blocking] The bridge roster needed the new module**
- **Found during:** Task 2, at the commit hook
- **Issue:** `test/architecture/no-probe-in-workflows-bridge.test.ts` lists every module of the workflows bridge.
- **Fix:** Added `publish.ts` with its reason.
- **Commit:** 8d0d1d31

Comments in `types.ts`, `errors-bridges.ts`, and `update-swap.ts` that described the commit as a rename were also corrected.

### Differences from what the plan says

**4. `onPlaced` leaves out a replaced target.** See the first decision. The words of the plan's fourth truth hold for the error text only.

**Total deviations:** 3 auto-fixed, 1 difference from the plan's wording. **Impact:** a verifier that reads the fourth truth literally must look at the error text, not at `onPlaced`.

## Known limits

- Where the file system has no hard links, a file that appears between the check and the rename is still replaced. The plan accepts this.
- There the reversal has no identity check either, because no staged name is left to compare with. It moves whatever is at the target back into staging, and the cleanup then deletes it.
- `unpublishLinked` compares and then unlinks. A file that takes the name between those two steps would be removed.
- When a later install phase fails, the undo still removes this commit's workflows by name, with no identity check.

## Issues Encountered

None beyond the deviations.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-18 is accepted as planned. T-02-19 is mitigated: link fails instead of replacing, and unit cases cover every fallback code and a dangling link. T-02-20 is mitigated for linked targets, with a case for a file that took the name; the limits above name what is left. T-02-21 is mitigated: a unit case compares the message for both scopes and finds no path. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-09. 02-10 must still give an update row `{workflow name taken}`, as 02-07 reported. WISO-02 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: both created files and the 17 modified files in `41142c24..4cf52419`
- FOUND: e058318f, 8d0d1d31, and 4cf52419 (ancestors of HEAD)
- All eight acceptance criteria hold.
