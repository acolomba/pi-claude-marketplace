---
phase: 02-shared-workflow-directories
plan: 06
subsystem: plugin-lifecycle
tags: [workflows, scopes, enable, apply, autoapply, dependencies, refusal, symlinks, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "assertWorkflowFolderFree, WorkflowPlacementRefusedError, and workflowDirsRelation (02-04); the restart step at home with PI_CODING_AGENT_DIR unset (02-05)"
provides:
  - "the folder check in previewInstall, so a planned install refuses before any dependency installs or moves"
  - "enable, apply, and dependency rows that read WorkflowPlacementRefusedError.reason"
  - "apply's install and enable rows that carry the refusal as their cause"
  - "usePiWithAgentDirVariableUnset(where: \"home\" | \"project\")"
  - "steps that link this project's .pi/workflows folder to the user's workflow folder or to a missing folder"
affects: [02-07, 02-08, 02-09, 02-10, 02-11, 02-13, 02-15, 02-16]

actuals:
  tokens: 14535
  tasks: 3
  commits: 3
plan_head_before: f20bf68c2c6ee8f1e4a655f5d144b90c38842aba
plan_head_after: 56b23427158fff331bddceb3485450bcc10af5ff

tech-stack:
  added: []
  patterns:
    - "A failure row of a WorkflowPlacementRefusedError shows the error's reason and, as its cause, the error's message with the way out"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - features/workflow/shared-folder.feature
    - features/step_definitions/workflow/storage.steps.ts
    - features/step_definitions/scope-state.steps.ts
    - features/support/world.ts
    - test/persistence/workflow-dirs.test.ts

key-decisions:
  - "The enable row reads the refusal's reason in narrowEnableFailure of enable-disable.messaging.ts, because an enable's ledger failure never reaches the two classifiers of enable-disable.ts"
  - "apply's refused install and enable rows carry the refusal as their cause, as the direct rows do"

patterns-established:
  - "Every classifier of a refused workflow placement narrows on WorkflowPlacementRefusedError and returns its reason"

requirements-completed: [WISO-01]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, re-enabling a project plugin with workflows fails with {workflow folder shared}, names the way out, changes no file, and leaves the plugin disabled, by command and through apply"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#Re-enabling a project plugin at home is refused"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#Re-enabling a plugin with a project config at home is refused when the config is applied"
        status: pass
    human_judgment: false
  - id: D2
    description: "apply, and a load with autoapply on, refuse the workflow plugin at home and install the other declared plugin"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#Applying a project config at home refuses the workflow plugin and installs the others"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A load with autoapply on refuses the workflow plugin at home"
        status: pass
    human_judgment: false
  - id: D3
    description: "An install whose dependency has a workflow refuses before another dependency installs or moves"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project install at home whose dependency has a workflow is refused before another dependency moves"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-planning.test.ts#WISO-01: an install refuses a dependency whose workflow folder is shared before it installs or moves any other plugin"
        status: pass
    human_judgment: false
  - id: D4
    description: "Folder identity decides: linked folders count as shared, a dangling link refuses with the uncertain wording, and a plugin without workflows still installs at home"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project install is refused when the project's workflow folder links to the user workflow folder"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A dangling workflow folder link refuses the install"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project install of a plugin without workflows still installs at home"
        status: pass
      - kind: unit
        ref: "test/persistence/workflow-dirs.test.ts"
        status: pass
    human_judgment: false

duration: 62min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 06: Refuse enable, apply, and autoapply in the user's workflow folder Summary

**With Pi at home and `PI_CODING_AGENT_DIR` unset, `enable`, `apply`, and a load with autoapply on now refuse a project plugin with workflows with `{workflow folder shared}` and the way out. An install whose dependency has workflows refuses before any other dependency installs or moves.**

## Performance

- **Duration:** 62min, including two full runs of `npm run check`
- **Started:** 2026-12-19T05:01:05Z
- **Completed:** 2026-12-19T06:02:11Z
- **Tasks:** 3
- **Files modified:** 17

## Accomplishments

- The enable row reads the refusal's reason. 02-04 already made the enable fail before it wrote anything; the row had the cause but no reason.
- `previewInstall` checks the folder. Before this plan, an install that had to move one dependency moved it, and installed what the new version needed, before it refused another dependency for its workflows.
- The rows of `apply` read `{workflow folder shared}` where they read `{unreadable}`, and they show the way out.
- Scenarios and unit cases prove that identity decides: a linked working folder, a linked `.pi`, a linked `.pi/workflows`, and a dangling link.

## Task Commits

1. **Task 1: the re-enable refusal (tracer)** - `a1c8a4a7` (feat; RED and GREEN in one commit)
2. **Task 2: the cascade preview, apply, and autoapply** - `efbcaaf8` (feat; RED and GREEN in one commit)
3. **Task 3: controls, links, and the dangling link** - `56b23427` (test)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

All runs use the adapter profile and the scenarios of `features/workflow/shared-folder.feature`.

| Scenario | Extension code | Result |
|---|---|---|
| Re-enabling a project plugin at home is refused | at `f20bf68c` | Exit 1. Fails at `Then the results list these marketplaces and plugins:`. The row had no reason; expected `workflow folder shared` |
| Applying a project config at home refuses the workflow plugin and installs the others | at `a1c8a4a7` | Exit 1. Fails at the same step. The row read `unreadable` with no cause; expected `workflow folder shared` and the cause |
| A load with autoapply on refuses the workflow plugin at home | at `a1c8a4a7` | Exit 1. Same step and same difference |
| Re-enabling a plugin with a project config at home is refused when the config is applied | at `a1c8a4a7` | Exit 1. Same step. The reason was right and the cause was missing |
| A project install at home whose dependency has a workflow is refused before another dependency moves | at `a1c8a4a7` | Exit 1. Fails at `Then the command reports these results:`. `needs reload` was `true`, because the other dependency had moved; expected `false` |
| A project install is refused when the project's workflow folder links to the user workflow folder | at `7a30101c`, before 02-04 | Exit 1. Fails at `Then the results list these marketplaces and plugins:`, see below |
| A dangling workflow folder link refuses the install | at `7a30101c`, before 02-04 | Exit 1. Same step, see below |

The two link scenarios did not install the workflow before 02-04 either. The existing refusal of symbolic links (NFR-10) stopped the install with no reason and with the cause `workflows saved directory contains symlink workflows -> ...`. These scenarios therefore prove the new reason and wording, not that a link once let a workflow through. They ran in a scratch worktree with the extension files of `7a30101c`, which is now removed.

Control that passes before and after: `A project install of a plugin without workflows still installs at home`.

Before the Task 2 change, the planning unit test reported `aaa@mp v1.0.0 (installed)` and `lib@mp v1.2.0 → v2.0.0 (updated)` beside the refused dependency. The `previewInstall` tests failed with `Missing expected rejection`, and the classifier test answered `unreadable`.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `WorkflowPlacementRefusedError` in `enable-disable.ts` (>= 1) | **NOT MET (0)**, by design: see deviation 1 |
| Task 1: the re-enable scenario title (== 1) | PASS (1) |
| Task 2: `assertWorkflowFolderFree` in `install-outcome.ts` (>= 3) | PASS (3) |
| Task 2: `WorkflowPlacementRefusedError` in `apply-outcomes.ts` (>= 1) | PASS (3) |
| Task 2: the autoapply scenario title (== 1) | PASS (1) |
| Task 3: the control scenario title (== 1) | PASS (1) |
| Task 3: the dangling link scenario title (== 1) | PASS (1) |
| Task 3: `dangling` or `does not exist` in `workflow-dirs.test.ts` (>= 1) | PASS (3) |
| Task 3: `symlink` in `workflow-dirs.test.ts` (>= 3) | PASS (4) |

All three verify commands exited 0. Direct coverage is 100% for `enable-disable.ts`, `enable-disable.messaging.ts`, `install-outcome.ts`, `install-cascade.messaging.ts`, `apply-outcomes.ts`, `apply.ts`, and `workflow-dirs.ts`.

## Full gate

`npm run check` ran twice on HEAD `56b23427158fff331bddceb3485450bcc10af5ff` with a clean tree, on Node v26.15.1.

- First run: exit code **1**. One of 2724 adapter scenarios failed, `Reloading in a one-shot run in json mode is refused, because the next run loads the changes` (`features/plugin/reload.feature:33`). Its one-shot Pi did not exit within its 25-second limit. The load average after the run was 33 on 28 cores, with other sessions at work. The run stopped there, before the builtin profile and direct coverage.
- The scenario then passed three times out of three by itself.
- Second run: exit code **0**. Cucumber: adapter 2724 scenarios passed, builtin 249 passed.

The cause of the timeout is not proven. Machine load is the likely one, and this plan changes nothing on that scenario's path. The commit that adds this SUMMARY changes only planning files.

## Fallow markers

None.

## Decisions Made

- The enable arm is in `narrowEnableFailure`. See deviation 1.
- apply's refused rows carry the refusal as their cause. See deviation 2.
- `classifyReadPassThrow` has no new arm. The apply scenarios reach `classifyOrchestratorThrow` only.
- `test/orchestrators/workflow-claims.test.ts` is unchanged. The case from 02-04, `allows a user workflow and does not ask how the folders relate`, uses a strict mock with no expectation, so any question about the folders fails it. A "shared" answer that is never read would add nothing.
- The step that starts Pi in the project folder with the variable unset is in `scope-state.steps.ts`, beside the step for the home folder. The link steps are in `storage.steps.ts`.

## Deviations from Plan

### Changed approach

**1. [Rule 1 - Bug in the plan] The enable arm is in another file than the plan names**
- **Found during:** Task 1
- **Issue:** The plan puts the arm in `classifyTransactionThrow` and `standaloneTransactionThrowReasons` of `enable-disable.ts`. An enable's ledger failure never reaches them: the enable branch catches it and returns `enable-failed`, and the row reads `enableFailureReasons` in `enable-disable.messaging.ts`. Arms in the two named functions would never run for this refusal.
- **Fix:** The arm is in `narrowEnableFailure`, which serves the command's row and the result that `apply` reads. The two named functions are unchanged.
- **Effect:** The plan's first acceptance criterion, its artifact entry for `enable-disable.ts`, and its key link through `classifyTransactionThrow` do not hold as written. The interface note in `02-09-PLAN.md` (line 84) makes the same assumption and should read `narrowEnableFailure`.
- **Commit:** a1c8a4a7

### Auto-fixed Issues

**2. [Rule 2 - Missing critical functionality] apply's rows left out the way past the refusal**
- **Found during:** Task 2
- **Issue:** `installFailureCause` and `enableFailureFields` attach a cause only for the failures they list, so `apply` and autoapply would show the reason without the sentence that says what to do. CONTEXT puts the way out in the refusal row.
- **Fix:** Both now include `WorkflowPlacementRefusedError`. The change to `apply.ts` is outside the plan's file list.
- **Files modified:** apply-outcomes.ts, apply.ts, and their tests
- **Commit:** efbcaaf8

**3. [Rule 2 - Missing critical functionality] A refused dependency's row had no reason**
- **Found during:** Task 2
- **Issue:** `memberReasons` in `install-cascade.messaging.ts` gave an empty reason for the refusal, so the row read `⊘ flow@mp (failed)`.
- **Fix:** It reads the refusal's reason. The file is outside the plan's file list.
- **Files modified:** install-cascade.messaging.ts and its test
- **Commit:** efbcaaf8

Two scenarios beyond the plan cover deviations 2 and 3, because AGENTS.md asks for a scenario for each behavior a user can see.

**Total deviations:** 3 (1 changed approach, 2 missing critical). **Impact:** messages of later errors that derive from `WorkflowPlacementRefusedError` also show as a cause on apply's rows, without redaction, so they must stay free of absolute paths.

## Issues Encountered

The first full check failed on a timeout. See "Full gate".

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-12 is mitigated by the folder checks in the ledger and the preview, with the apply and autoapply scenarios as proof. T-02-13 is mitigated by `instanceof` arms only. T-02-14 is mitigated by the folder relation, with the link scenarios and the unit cases as proof; a linked `.pi` and a linked working folder have unit cases and no scenario. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-07. Plan 02-09 should read the enable classifier as `narrowEnableFailure`. WISO-01 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: the 17 modified files in `f20bf68c..56b23427`
- FOUND: a1c8a4a7, efbcaaf8, and 56b23427 (ancestors of HEAD)
- Eight of nine acceptance criteria hold; the ninth is deviation 1.
