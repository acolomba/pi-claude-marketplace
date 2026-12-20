---
phase: 02-shared-workflow-directories
plan: 03
subsystem: testing
tags: [cucumber, harness, workflows, sandbox]

requires:
  - phase: 02-shared-workflow-directories
    provides: "D-SI-02 decision row (02-01)"
provides:
  - "RpcSandbox.agentDirVariable?: \"unset\", kept by resolveRpcSandbox and honored by rpcChildEnvironment"
  - "world method usePiWithAgentDirVariableUnset(where: \"home\")"
  - "Given pi runs in the home folder with the environment variable \"PI_CODING_AGENT_DIR\" unset"
  - "features/workflow/shared-folder.feature with its first scenario"
affects: [02-04, 02-05, 02-06, 02-11, 02-12, 02-13, 02-15, 02-16]

actuals:
  tokens: 3123
  tasks: 1
  commits: 1
plan_head_before: 282acdfc3351be5caf545284a0437e937a6938b1
plan_head_after: 465a561b80440a117922bdc2a99b780a74bc313d

tech-stack:
  added: []
  patterns:
    - "A sandbox flag leaves a variable out of the Pi child's allowlist environment, and resolveRpcSandbox copies the flag to the checked sandbox"

key-files:
  created:
    - features/workflow/shared-folder.feature
  modified:
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/scope-state.steps.ts
    - test/architecture/pi-rpc-sandbox.test.ts

key-decisions:
  - "The Given quotes the variable name, with the environment variable \"PI_CODING_AGENT_DIR\" unset, because check:features refuses upper-case step text outside quotes"
  - "The two home steps share the private helper assertHomeScopeRoots, because fallow dupes fails on the repeated assertions"

patterns-established: []

requirements-completed: [WISO-01]

coverage:
  - id: D1
    description: "With Pi at home and PI_CODING_AGENT_DIR unset, a user install saves its workflow in the saved workflows directory of the home project"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A user install at home saves its workflow in the saved workflows directory of the home project"
        status: pass
    human_judgment: false
  - id: D2
    description: "The Pi child's environment leaves PI_CODING_AGENT_DIR out when the flag is set, keeps HOME at the sandbox home, and sets the variable otherwise"
    requirement: WISO-01
    verification:
      - kind: unit
        ref: "test/architecture/pi-rpc-sandbox.test.ts#WISO-01: leaves PI_CODING_AGENT_DIR out and keeps HOME at the sandbox home when the variable is unset"
        status: pass
      - kind: unit
        ref: "test/architecture/pi-rpc-sandbox.test.ts#sets PI_CODING_AGENT_DIR to the sandbox agent folder when the variable is not unset"
        status: pass
    human_judgment: false
  - id: D3
    description: "The home scenarios that keep the variable pass unchanged"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/plugin/scope-roots.feature"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-18
status: complete
---

# Phase 2 Plan 03: Pi at home with PI_CODING_AGENT_DIR unset Summary

**The cucumber harness can start Pi in the sandbox home with `PI_CODING_AGENT_DIR` left out of its environment. The first scenario on it shows a user install's workflow landing in `<home>/.pi/workflows/saved`, the folder both scopes share there.**

## Performance

- **Duration:** 25 min, most of it the full `npm run check`
- **Started:** 2026-12-19T03:21:03Z
- **Completed:** 2026-12-19T03:46:29Z
- **Tasks:** 1
- **Files modified:** 5 (1 created)

## Accomplishments

- `RpcSandbox.agentDirVariable?: "unset"`: `resolveRpcSandbox` copies it to the sandbox it returns, and `rpcChildEnvironment` then sets no `PI_CODING_AGENT_DIR`. Every location check stays, and `HOME` stays the checked sandbox home.
- `usePiWithAgentDirVariableUnset(where)` in the world, with `"home"` as its one value. 02-15 and 02-16 extend it.
- The new Given in `scope-state.steps.ts`, and the feature `Workflow shared folder` with one scenario.
- Two new cases in `test/architecture/pi-rpc-sandbox.test.ts`.
- No production code changed.

## Task Commits

1. **Task 1: a Pi at home with PI_CODING_AGENT_DIR unset** - `465a561b` (test; RED and GREEN in one commit)

## Failing without the change

Scenario: `A user install at home saves its workflow in the saved workflows directory of the home project` (`features/workflow/shared-folder.feature`), adapter profile. The step, the world method, and the sandbox field were in place, and `rpcChildEnvironment` still set the variable.

- Exit code 1; 1 scenario failed; 11 of its 12 steps passed.
- Failing step: `Then the saved workflows directory of the project holds these files:`. The folder held no file, and the table expected `demo:hello.json`.
- After `rpcChildEnvironment` honored the flag, the plan's verify command exited 0: 9 scenarios and 114 steps passed across `shared-folder.feature` and `scope-roots.feature`.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| `agentDirVariable` in `pi-rpc.ts` (>= 2) | PASS (6) |
| `agentDirVariable` in `pi-rpc-sandbox.test.ts` (>= 1) | PASS (2) |
| `usePiWithAgentDirVariableUnset` in `world.ts` (>= 1) | PASS (4) |
| `PI_CODING_AGENT_DIR unset` in `scope-state.steps.ts` (>= 1) | PASS (1, in the file overview; the step text has the quoted form) |
| the scenario title (== 1) | PASS (1) |
| `Given pi runs in the home folder with PI_CODING_AGENT_DIR unset` in the features (>= 1) | **FAIL (0)**: the step has the quoted form, which occurs once; see Deviations |

## Full gate

`npm run check` exit code **0** on HEAD `465a561b80440a117922bdc2a99b780a74bc313d`, with a clean tree, on Node v26.15.1. Cucumber: adapter 2712 scenarios passed, builtin 249 passed. The SUMMARY commit changes only planning files.

## Fallow markers

None.

## Decisions Made

- The Given reads `pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset`. It follows the existing steps `the environment variable "X" set to "1"`.
- The two home steps call one private helper, `assertHomeScopeRoots`, for their two assertions.
- A terminal or one-shot Pi that a scenario starts later takes the world's `sandbox`, which never carries the flag, so that Pi still gets the variable. No planned scenario needs it. A comment on the getter says so.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The planned step text fails the feature gate**
- **Found during:** Task 1
- **Issue:** The plan's step `pi runs in the home folder with PI_CODING_AGENT_DIR unset` has upper-case text outside quotes. With that text, `check:features` reports `step text is not lower case outside quoted values`.
- **Fix:** The variable name is quoted. One acceptance grep therefore finds nothing.
- **Follow-up:** The later plans of this phase name the unquoted text. They must use the quoted step, and the restart When steps that 02-05 and 02-15 add need the same quoting.
- **Files modified:** features/workflow/shared-folder.feature, features/step_definitions/scope-state.steps.ts
- **Commit:** 465a561b

**2. [Rule 3 - Blocking] Duplicate assertions in the two home steps**
- **Found during:** Task 1, when the first commit attempt failed in the hook
- **Issue:** `fallow dupes` reported the two step bodies as a clone.
- **Fix:** The private helper `assertHomeScopeRoots`. The existing step `pi runs in the home folder with the default agent folder` calls it too and checks the same two things.
- **Files modified:** features/step_definitions/scope-state.steps.ts
- **Commit:** 465a561b

**Total deviations:** 2 auto-fixed (2 blocking). **Impact:** the step wording differs from the plan; the behavior does not.

## Issues Encountered

- The plan's flagged assumption says that the Given catches a Pi that derives another agent folder. It does not: `scopeRoot` returns the folder the harness recorded, not one that Pi reports. The scenario's last step is the check on what Pi did, and it covers the workflow folder only.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-09 is mitigated: `HOME` stays the resolved sandbox home, the realpath checks are unchanged, and the pi-rpc-sandbox test pins the environment. After the scenario runs, the real `~/.pi` had no `workflows/saved` folder, and a search three levels deep found no entry changed that day. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-04, which builds its refusal scenarios on the new Given. WISO-01 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: features/workflow/shared-folder.feature
- FOUND: 465a561b (ancestor of HEAD)
- Five of the six acceptance criteria hold; the sixth is deviation 1.
