---
phase: 02-shared-workflow-directories
plan: 09
subsystem: plugin-lifecycle
tags: [workflows, scopes, enable, ownership, refusal, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "otherScopeWorkflowClaims, workflowHolderOf, WorkflowTargetOccupiedError, and InstallLedgerOptions.readWorkflowClaims (02-07); publish without replacing (02-08); the enable row's reason arm (02-06)"
provides:
  - "workflowKeepFor(cwd, scope, names, relate?, readClaims?): the recorded names whose files a scope must leave alone"
  - "previousWorkflowNames in the install ledger's workflows phase leaves out the names the other scope claims"
  - "the step that restarts Pi in the home folder with the default agent folder; usePiAtHome returns its session report"
  - "the step that compares the whole text of one saved workflow file of the project"
affects: [02-10, 02-11, 02-12, 02-13, 02-15, 02-16]

actuals:
  tokens: 7180
  tasks: 2
  commits: 2
plan_head_before: 2e8be4be8c133bde9ae35379f24522e61dc1f251
plan_head_after: 762646faae1c1d37c11d1bd2a196755c295eaf8f

tech-stack:
  added: []
  patterns:
    - "A recorded workflow name is a scope's own only after the names the other scope claims are taken out"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - test/orchestrators/workflow-claims.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - features/workflow/shared-folder-ownership.feature
    - features/step_definitions/scope-state.steps.ts
    - features/step_definitions/workflow/storage.steps.ts
    - features/support/world.ts

key-decisions:
  - "An enable leaves a recorded workflow name out of its previous names when the other scope claims it, so the commit refuses the name as occupied instead of moving the file aside (D-SI-02, WISO-03)"
  - "When the folders or the other scope's claims cannot be read, workflowKeepFor keeps every name, so a contested file is never moved"

patterns-established:
  - "A scenario that must compare a workflow file after a When states the file's whole text, because no Given may follow a When"

requirements-completed: [WISO-03]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, re-enabling a user plugin whose workflow name the project placed meanwhile fails with {workflow name taken} and names the project scope; the project's file and the user's disabled record stay as they were"
    requirement: WISO-03
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A re-enable cannot take a workflow the project placed meanwhile"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts (the WISO-03 cases)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts (the WISO-03 case)"
        status: pass
    human_judgment: false
  - id: D2
    description: "With distinct folders the other scope's claims are never read, and an enable replaces the plugin's own file"
    requirement: WISO-03
    verification:
      - kind: unit
        ref: "test/orchestrators/workflow-claims.test.ts (the workflowKeepFor cases)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts (the WISO-06 case)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A re-enable of a workflow that no other scope claims still places it"
    requirement: WISO-03
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A re-enable of a workflow no other scope claims still succeeds"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/lifecycle.feature"
        status: pass
    human_judgment: false

duration: 36min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 09: Refuse a re-enable whose workflow the other scope placed Summary

**Enabling a disabled plugin no longer moves aside a workflow that the other scope placed meanwhile. The whole enable fails with `{workflow name taken}`, and the row names the workflow and the scope that holds it.**

## Performance

- **Duration:** 36min, including one full run of `npm run check` (about 20 minutes, on a machine that another session also used)
- **Started:** 2026-12-19T08:03:52Z
- **Completed:** 2026-12-19T08:40:04Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- `workflowKeepFor` answers the recorded names that the other scope claims. It answers none for distinct folders, without reading the other scope, and every name when a read fails.
- The install ledger takes those names out of the plugin's previous names. The commit then finds the name occupied and refuses it.
- The enable row needed no production change. The arm of 02-06 gives it the reason.

## Task Commits

1. **Task 1: the keep set, the filter, and the refused re-enable (tracer)** - `f0de10b6` (fix; RED and GREEN in one commit)
2. **Task 2: the enable row and the controls** - `762646fa` (test)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

Adapter profile, with the feature file of `762646fa` and the extension files of `2e8be4be`, in a scratch worktree that is now removed.

| Scenario | Result with the old code |
|---|---|
| A re-enable cannot take a workflow the project placed meanwhile | Fails at `Then the command reports these results:` after the enable. Expected `error` and `A plugin operation has failed.`; got `warning` and `A plugin operation needs attention.`, because the enable succeeded |
| A re-enable of a workflow no other scope claims still succeeds | Passes. It is the control |

The two WISO-03 cases in `install-outcome.test.ts` fail when the filter is taken out: the first with `Missing expected rejection.`, the second on the contested file, which the commit had moved away.

**What the scenario does not show alone.** The marketplace is a local folder, so the user's enable would save the same text that the project's install saved. The file-text step therefore cannot tell one from the other; the failed row does. The unit cases use different bytes for the two files.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `export async function workflowKeepFor` (== 1) | PASS (1) |
| Task 1: `workflowKeepFor` in `install-outcome.ts` (>= 1) | PASS (2) |
| Task 1: `default agent folder` in `scope-state.steps.ts` (>= 2) | PASS (4) |
| Task 1: the re-enable scenario title (== 1) | PASS (1) |
| Task 2: `WorkflowTargetOccupiedError` in `enable-disable.test.ts` (>= 1) | PASS (2) |
| Task 2: the control scenario title (== 1) | PASS (1) |

Both verify commands exited 0. Direct coverage is 100% for `workflow-claims.ts`, `install-outcome.ts`, and `enable-disable.ts`. The Task 2 run of the `shared-folder-ownership` and `lifecycle` features passed 21 scenarios.

## Full gate

`npm run check` ran once on HEAD `762646faae1c1d37c11d1bd2a196755c295eaf8f` with a clean tree, on Node v26.15.1. Exit code **0**. Cucumber: adapter 2732 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None.

## Decisions Made

- **The project's file is compared by its whole text, not by remembered bytes.** `npm run check:features` rejects a `Given` after a `When`, and the project's install comes after the first restart. A new step, `the saved workflow file {string} of the project holds this text:`, runs after the project's install and again after the refused enable.
- **The project's record is compared by its plugin, version, and enabled state**, for the same reason. The user's config and record are compared by their bytes.
- **The newer version is published before the first restart.** The plan puts it after the restart, where that `Given` is not allowed. The first scope to install the newer version is still the project.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A step module outside the plan's list changed**
- **Found during:** Task 1
- **Issue:** No existing step compares a saved workflow's content after a `When`.
- **Fix:** Added the step above to `features/step_definitions/workflow/storage.steps.ts`.
- **Commit:** f0de10b6

**Total deviations:** 1 auto-fixed. **Impact:** none on behavior. The scenario order also differs, as the decisions above say.

## Issues Encountered

None.

## Known limits

The claims are read without the other scope's lock, as the plan accepts. A project install that lands after the read meets the publish of 02-08, which cannot replace a file.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-22 is mitigated: a name the other scope claims is never a previous name, so its file does not move, and unit cases compare the bytes. T-02-23 is accepted as planned: unreadable claims keep every name. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-10. Its scenarios also publish a newer version after a restart, so they meet the same `Given` order rule. A scenario can start its second Pi with `Given pi runs in the home folder with the default agent folder` when it needs a `Given` after it. WISO-03 stays open in REQUIREMENTS.md until 02-16, which also declares it, finishes.

## Self-Check: PASSED

- FOUND: the nine modified files in `2e8be4be..762646fa`
- FOUND: f0de10b6 and 762646fa (ancestors of HEAD)
- All six acceptance criteria hold.
