---
phase: 02-shared-workflow-directories
plan: 07
subsystem: plugin-lifecycle
tags: [workflows, scopes, install, ownership, partial, refusal, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "the reason workflow name taken (02-01); workflowDirsRelation and WorkflowPlacementRefusedError (02-04); the restart step at home with PI_CODING_AGENT_DIR unset (02-05)"
provides:
  - "WorkflowTargetOccupiedError { workflow, holder }, a WorkflowPlacementRefusedError with the reason workflow name taken, and WorkflowHolder"
  - "otherScopeWorkflowClaims(cwd, scope, load?) and the WorkflowClaims union"
  - "workflowHolderOf(workflow, { cwd, scope, state, relate?, readClaims? })"
  - "CommitWorkflowsOptions.holderOf and InstallLedgerOptions.readWorkflowClaims"
  - "steps that save a workflow file by hand and compare the project's saved workflow files"
affects: [02-08, 02-09, 02-10, 02-11, 02-13, 02-15, 02-16]

actuals:
  tokens: 15788
  tasks: 2
  commits: 2
plan_head_before: 05cd30aeff2734e03a2070a25819c33badba6fd1
plan_head_after: 4ced1b53dec490bc2e22644ef20d07c12935c64e

tech-stack:
  added: []
  patterns:
    - "A bridge that must report who holds a name asks an injected lookup; it reads no record itself"

key-files:
  created:
    - features/workflow/shared-folder-ownership.feature
  modified:
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
    - extensions/pi-claude-marketplace/bridges/workflows/types.ts
    - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - features/step_definitions/workflow/storage.steps.ts
    - features/support/world.ts

key-decisions:
  - "workflowHolderOf checks this scope's own records first and asks for the other scope's claims only when the two folders are not distinct"
  - "An unreadable other scope answers the holder unknown here; refusing the placement for it is left to 02-08"

patterns-established:
  - "A scope's workflow claims are the names of its enabled records only"

requirements-completed: [WISO-02]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, a user install cannot take a workflow name the project placed; the row names the workflow and the project scope, and the project's file and record are unchanged"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user install cannot take a workflow name the project placed"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The same install with --partial is refused whole"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature (the --partial scenario)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A file that no enabled record claims refuses the install and keeps its bytes"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature (the hand-saved file scenario)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The other scope's claims are read with no lock and no write; a missing record is no claims and a failed read does not throw"
    requirement: WISO-02
    verification:
      - kind: unit
        ref: "test/orchestrators/workflow-claims.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A project install at home of a workflow the user placed is refused by the folder rule"
    requirement: WISO-02
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A project install cannot take a workflow name the user placed"
        status: pass
    human_judgment: false

duration: 43min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 07: Name who holds a taken workflow name Summary

**An install whose workflow name is taken now fails with `{workflow name taken}`. The row names the workflow and the scope that installed it, or says that this extension did not install the file.**

## Performance

- **Duration:** 43min, including one full run of `npm run check`
- **Started:** 2026-12-19T06:04:54Z
- **Completed:** 2026-12-19T06:47:47Z
- **Tasks:** 2
- **Files modified:** 17 (1 created)

## Accomplishments

- `WorkflowTargetOccupiedError` carries the workflow and its holder in place of a path. It derives from `WorkflowPlacementRefusedError`, so the install row reads its reason with no new arm.
- `otherScopeWorkflowClaims` reads the names that the other scope's enabled records claim. It takes no lock and writes nothing.
- The install's workflows commit asks `workflowHolderOf` who holds the first occupied name. The plugin's own record is left out.
- Four scenarios cover the shared folder: the project's name, the same with `--partial`, a file saved by hand, and the opposite direction.

An occupied name was already refused before this plan, and no file was replaced. This plan adds the reason and the holder.

## Task Commits

1. **Task 1: the typed refusal, the claims, and the holder (tracer)** - `1be93b04` (feat; RED and GREEN in one commit)
2. **Task 2: the install row and the control scenario** - `4ced1b53` (test)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

Adapter profile, `features/workflow/shared-folder-ownership.feature` as committed in `4ced1b53`, with the extension files of `05cd30ae`, in a scratch worktree that is now removed: exit 1, 4 scenarios (1 passed, 3 failed), 77 steps (63 passed, 11 skipped, 3 failed).

| Scenario | Result with the old code |
|---|---|
| A user install cannot take a workflow name the project placed | Fails at `Then the results list these marketplaces and plugins:` |
| The `--partial` scenario | Fails at the same step |
| The hand-saved file scenario | Fails at the same step |
| A project install cannot take a workflow name the user placed | Passes. It is the control: the folder rule of 02-04 already refused it |

In the three failures the row had no reason, and its cause was `Cannot replace workflow target with non-previous content at demo:hello.json`. Expected: the reason `workflow name taken` and the new sentence. An earlier run, before any production edit, failed the same way. Its expected tables also lacked the `version` column, which was added later; the run above has the final tables.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `targetPath` in the class (== 0) | PASS (0) |
| Task 1: `readonly holder` in the class (== 1) | PASS (1) |
| Task 1: `holderOf` in `types.ts` (>= 1) | PASS (1) |
| Task 1: `export async function otherScopeWorkflowClaims` (== 1) | PASS (1) |
| Task 1: `workflowHolderOf` in `install-outcome.ts` (>= 1) | PASS (2) |
| Task 1: test files with `replace workflow target` (== 0) | PASS (0) |
| Task 1: the tracer scenario title (== 1) | PASS (1) |
| Task 2: `WorkflowTargetOccupiedError` in `install.messaging.test.ts` (>= 1) | PASS (2) |
| Task 2: the control scenario title (== 1) | PASS (1) |

Both verify commands exited 0. Direct coverage is 100% for `errors-bridges.ts`, `workflow-claims.ts`, `bridges/workflows/stage.ts`, `install-outcome.ts`, and `install.messaging.ts`.

## Full gate

`npm run check` ran once on HEAD `4ced1b53dec490bc2e22644ef20d07c12935c64e` with a clean tree, on Node v26.15.1. Exit code **0**. Cucumber: adapter 2728 scenarios passed, builtin 249 passed. No failure and no rerun. The commit that adds this SUMMARY changes only planning files.

## Fallow markers

None. `otherScopeWorkflowClaims` was not reported as unused: `workflowHolderOf` uses it as its default in the same file, and `install-outcome.ts` names its type. The fallback in the plan was not needed.

## Decisions Made

- `workflowHolderOf` looks at this scope's own records first. If another plugin of the same scope claims the name, it answers that scope and reads nothing else.
- It asks for the other scope's claims only when the two folders are shared or uncertain. With distinct folders the other scope's file cannot be there, so the holder is `unknown`.
- Unreadable claims, a relation that cannot be read, and a lookup that throws all answer `unknown`. The text then reads `is a file this extension did not install`, which can be wrong when the other scope's record is unreadable. 02-08 adds the refusal for that case.
- The bridge's `holderOf` is optional. The update swap passes none, so its refusal always says `unknown`. 02-10 owns the update.
- The scenarios compare the project's saved workflow files and the record bytes, not the whole `.pi` tree, because a refused install may create its staging folder there.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The scenario world needed a field**
- **Found during:** Task 1
- **Issue:** The step that compares the saved workflow files must keep their bytes between steps, and `features/support/world.ts` is not in the plan's file list.
- **Fix:** Added `rememberedSavedWorkflows`.
- **Commit:** 1be93b04

### Differences from what the plan predicts

**2. The old install row showed no absolute path.** The row cut the path to `demo:hello.json` already. The error's own message did hold the full path, and it no longer does.

**3. An update does not read `{workflow name taken}` for an occupied name.** The update's workflows commit fails in its third phase, so the row reads `{rollback partial}` and the new sentence stands under `[workflows]`. The arm that 02-05 added in `update-flow.ts` is not reached on that path. The tests keep `rollback partial`. `02-10-PLAN.md` requires `{workflow name taken}` for an update whose new name the project placed meanwhile, so 02-10 must refuse before that phase or change that row.

**Total deviations:** 1 auto-fixed, 2 differences reported. **Impact:** the third needs attention in 02-10.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-15 is mitigated: the refusal covers the whole install, with the `--partial` scenario as proof. T-02-16 is mitigated: the message holds the workflow name and the scope only, and unit cases compare the full text. T-02-17 is mitigated: the claims read works while the other scope's lock is held, writes nothing, and never throws, with unit cases for each. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-08, which can build the refusal for unreadable claims on `otherScopeWorkflowClaims`. WISO-02 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: the created feature file and the 16 modified files in `05cd30ae..4ced1b53`
- FOUND: 1be93b04 and 4ced1b53 (ancestors of HEAD)
- All nine acceptance criteria hold.
