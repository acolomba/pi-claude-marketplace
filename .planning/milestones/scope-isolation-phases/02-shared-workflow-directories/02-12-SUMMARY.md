---
phase: 02-shared-workflow-directories
plan: 12
subsystem: plugin-lifecycle
tags: [workflows, scopes, uninstall, prune, disable, marketplace-remove, notifications, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "the workflow kept reason (02-01), UnstageOutcome.keptWorkflows (02-11)"
provides:
  - "{workflow kept} on the uninstalled, pruned, disabled, and marketplace remove rows"
  - "UninstallPluginOutcome uninstalled arm: workflowKept?: true"
  - "EnableDisablePluginOutcome disabled arm: workflowKept?: true"
  - "RemoveMarketplaceOutcome removed and partial arms: workflowKept?: readonly string[] (plugin names)"
affects: [02-13, 02-16]

actuals:
  tokens: 13487
  tasks: 3
  commits: 3
plan_head_before: 5aa98836a6c6ffa71250d29f79aa93bc500bb68d
plan_head_after: 884588f447756327b79fd6ca8b8fb81aa234d437

tech-stack:
  added: []
  patterns:
    - "A removal row takes its last reason from the cascade outcome's keptWorkflows, and an outcome member is absent when nothing was kept (NREG-01)"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - test/orchestrators/plugin/uninstall.messaging.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - features/workflow/shared-folder-ownership.feature

key-decisions:
  - "A removal that leaves a workflow file in place says {workflow kept} last on its row, and the token changes no severity (D-SI-02, WISO-04)"
  - "An orchestrated disable returns workflowKept although it hides the lingering command, because a reload does not change a kept file (D-SI-02, WLIF-06)"

patterns-established: []

requirements-completed: [WISO-04]

coverage:
  - id: D1
    description: "An uninstall in either scope that keeps a workflow the other scope claims reports (uninstalled) {workflow kept} at info severity"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A project uninstall keeps a workflow the user also claims"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user uninstall keeps a workflow the project also claims"
        status: pass
    human_judgment: false
  - id: D2
    description: "A pruned dependency whose workflow was kept carries the token after its other reasons"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/uninstall.messaging.test.ts and uninstall.test.ts (the WISO-04 prune cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A disable that keeps a workflow reports (disabled) {workflow kept}, after stale workflow command when both apply"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Disabling a user plugin keeps a workflow the project also claims"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A marketplace remove shows the token on the row of each plugin whose workflow was kept, in a clean and in a partial remove"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Removing a marketplace keeps a workflow the other scope also claims"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/remove.test.ts (the WISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A removal that keeps files because the other scope's records cannot be read also says so, and a failed row never does"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/uninstall.test.ts and enable-disable.test.ts (the WISO-04 unreadable and failure cases)"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 12: Say on the row that a workflow was kept Summary

**The uninstall, prune, disable, and marketplace remove rows now say `{workflow kept}` when the removal left a workflow file in place.**

## Performance

- **Duration:** 50min, including one full run of `npm run check`
- **Started:** 2026-12-19T10:23:23Z
- **Completed:** 2026-12-19T11:13:00Z
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- The token comes last on the row, after `data kept` and `stale workflow command`. Alone it leaves the row at info severity.
- It appears in both cases in which a file stays: the other scope claims the file, or the other scope's records cannot be read.
- A failed row never carries it, and a removal that kept nothing renders as before.
- The three orchestrated outcomes carry the fact for `apply` and reset. The uninstall and the disable return `workflowKept: true`. The marketplace remove returns the names of the plugins.

## Task Commits

1. **Task 1: the uninstall and pruned rows (tracer)** - `f411a319` (fix)
2. **Task 2: the disable row** - `060a12e2` (fix)
3. **Task 3: the marketplace remove rows** - `884588f4` (fix)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

Each scenario ran under the adapter profile before the code of its task changed.

| Scenario | Result with the old code |
|---|---|
| A project uninstall keeps a workflow the user also claims | Fails at `Then the results list these marketplaces and plugins:`. The reasons cell was empty, and `workflow kept` was expected |
| A user uninstall keeps a workflow the project also claims | Fails at the same step for the same reason |
| Disabling a user plugin keeps a workflow the project also claims | Fails at the same step for the same reason |
| Removing a marketplace keeps a workflow the other scope also claims | Fails at the same step for the same reason |

The first red run of the marketplace scenario also failed because its table left out the `id` and `scope` columns. The table was corrected, and the scenario ran red again on the missing token alone.

**The new unit cases were not run against the old code.** They were written after the code of their task, so the red evidence of this plan is the four scenarios.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `workflow kept` in `uninstall.messaging.ts` (>= 1) | PASS (1) |
| Task 1: `workflowKept` in `uninstall.ts` (>= 2) | PASS (10) |
| Task 1: `workflow kept` in `features/workflow/*.feature` (>= 2) | PASS (2 at Task 1) |
| Task 2: `workflowKept` in `enable-disable.ts` (>= 2) | PASS (5) |
| Task 2: the disable scenario title (== 1) | PASS (1) |
| Task 3: `workflowKept` in `marketplace/remove.ts` (>= 2) | PASS (27) |
| Task 3: the marketplace remove scenario title (== 1) | PASS (1) |

The verify commands exited 0: 220 unit tests and 16 scenarios for Task 1, 216 and 30 for Task 2, 62 and 18 for Task 3. For Task 3, `lifecycle.feature` ran only in the full gate. Direct coverage is 100% for the five source files that the commands name.

## Full gate

`npm run check` ran once on HEAD `884588f447756327b79fd6ca8b8fb81aa234d437` with a clean tree, on Node v26.15.1, from 10:52:41Z to 11:11:42Z. Exit code **0**. Cucumber: adapter 2742 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None.

## Decisions Made

- **`workflowKept` is a required argument of the two row composers.** Every caller must state it, so a new caller cannot forget the token.
- **The disable outcome forwards the kept workflow but still hides the lingering command.** A reload clears the command. It does not change the kept file.
- **One function builds the uninstalled row of a marketplace remove.** The clean and the partial remove had two copies of it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A comment outside the plan's file list was wrong**
- **Found during:** Task 1
- **Issue:** The comment on `workflow kept` in `shared/notify-reasons.ts` named only the case in which the other scope claims the file.
- **Fix:** The comment now also names the case in which the claims cannot be read. No code changed there.
- **Commit:** f411a319

**2. [Process] The unit cases followed the code**
- **Found during:** Tasks 1 to 3
- **Issue:** The scenarios were red first. The unit cases were not, as "Failing without the change" says.

**Total deviations:** 2. **Impact:** none on behavior.

## Issues Encountered

None.

## Known limits

- `docs/output-catalog.md` (lines 109, 195, and 210) says that a file was kept because the other scope also claims it. It does not name the case in which the claims cannot be read. 02-16 owns the documentation.
- `apply` and reset do not show the token yet. 02-13 reads the new outcome members.
- A pruned dependency's row does not say `{stale workflow command}` when its workflow file was deleted. It did not before this plan either, and the plan does not cover it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-29 is mitigated: each of the four rows names the kept file. T-02-30 is accepted: the token names no path and no data of the other scope. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-13, which reads the three outcome members. WISO-04 stays open in REQUIREMENTS.md until the sibling plans that also declare it finish.

## Self-Check: PASSED

- FOUND: the 11 modified files in `5aa98836..884588f4`
- FOUND: f411a319, 060a12e2, and 884588f4 (ancestors of HEAD)
- All seven acceptance criteria hold.
