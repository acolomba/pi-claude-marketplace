---
phase: 06-legacy-fence
plan: 07
subsystem: workflows, reset
tags: [workflows, reset, d-loc-01, rst-05, rmv-06, rmv-07, rmv-08]
status: complete

requires: []
provides:
  - a workflows bridge that touches only the scope's own saved-workflow directory
  - a locations bundle without the former saved-workflow directory
  - orchestrators/reset/legacy/former-workflows.ts, which composes the former directory and checks each leaf (NFR-10)
  - the engine's project key at orchestrators/reset/legacy/workflow-project-key.ts
affects: [06-17]

actuals:
  tokens: 145000
  tasks: 3
  commits: 2  # code commits, measured before this SUMMARY's own docs commit
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: bbbeb8b8bb8ca61b9cb49dde9ab4033370c1b48b

tech-stack:
  added: []
  patterns:
    - "Legacy path knowledge lives in reset/legacy/: the module that removes a former file composes its path and runs the NFR-10 checks itself"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
    - extensions/pi-claude-marketplace/bridges/workflows/unstage.ts
    - extensions/pi-claude-marketplace/persistence/locations.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key.ts (moved from domain/)
    - test/bridges/workflows/stage.test.ts
    - test/bridges/workflows/unstage.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/reset/legacy/former-workflows.test.ts
    - test/orchestrators/reset/legacy/workflow-project-key.test.ts (moved from test/domain/)
    - test/orchestrators/reset/sweep.test.ts
    - test/persistence/locations.test.ts
    - docs/workflows-compatibility.md

decisions:
  - "removeFormerWorkflows reads the workflow home when it runs, not when the bundle was built; it returns at once for a user scope"
  - "The former directory's key is computed from the parent of locations.scopeRoot, which is the cwd that locationsFor joined `.pi` onto"

metrics:
  duration: 95min
  completed: 2026-12-07
---

# Phase 6 Plan 07: Former workflows directory is reset-only Summary

The workflows bridge no longer reads or removes the former saved-workflow directory under the engine's home; `reset` composes that path itself in `orchestrators/reset/legacy/former-workflows.ts` with `assertSafeName` and `assertPathInside`, and the engine's project key moved from `domain/` into `reset/legacy/`.

## Base

Worked on `e676c948` (it contains the plan commit); no merge was needed.

## Starting values

Measured at `e676c948` before the first task. Every value matched the plan's `bb0b112d` value:

| Gate | HEAD value | Measured |
| --- | --- | --- |
| bridge sources naming `formerWorkflowArtifactPath` / `removeFormerPreviousTargets` | 4 | 4 |
| four Task 1 tests naming `formerWorkflowsSavedDir` | 7 | 7 |
| doc sentence "Uninstall and disable remove a recorded name" | 1 | 1 |
| `extensions` (outside `reset/legacy`) naming the four D-LOC-01 names | 20 | 20 |
| `test` (outside `test/orchestrators/reset`) naming them | 27 | 27 |
| `domain/workflow-project-key.ts` + its test tracked | 2 | 2 |
| `reset/legacy/workflow-project-key.ts` + its test tracked | 0 | 0 |
| `assertPathInside` in `former-workflows.ts` | 0 | 0 |

End values: 0, 0, 0, 0, 0, 0, 2, 3.

## Tasks

| Task | Name | Commit |
| --- | --- | --- |
| 1 | The workflows bridge leaves the former directory alone | 1b2faefd |
| 2 | Reset composes the former path, and the project key moves into reset/legacy | bbbeb8b8 |
| 3 | The reset scenarios and the whole tree pass | no commit (verification only) |

## Deleted tests

Deleted:

- `test/bridges/workflows/stage.test.ts`: "D-LOC-01: a project re-stage places the envelope in the project and removes the earlier copy under the workflow home"
- `test/bridges/workflows/stage.test.ts`: "D-LOC-01: a project re-stage reports an earlier copy it cannot remove as a leak"
- `test/bridges/workflows/unstage.test.ts`: "D-LOC-01: removes a project name from the former saved directory under the workflow home too"
- `test/bridges/workflows/unstage.test.ts`: "removes the current envelope and still raises a refusal on the former path"
- `test/bridges/workflows/unstage.test.ts`: "reports a name whose former copy cannot be unlinked as failed alone"
- `test/persistence/locations.test.ts`: "D-LOC-01 gives the user scope no former saved directory"
- `test/persistence/locations.test.ts`: "composes a former workflow artifact path of a project from a safe generated name"

Retitled:

- `stage.test.ts`: "a user re-stage has no earlier directory to clean" became "a user re-stage places the envelope in the user's saved directory with no leak". The plan suggested "a user re-stage replaces the previous envelope", but the case plants no previous envelope; it asserts no leak and the one envelope in the user's saved directory, so the title names that.
- `locations.test.ts`: "roots every user workflows path under PI_CODING_AGENT_DIR when it is set, and the former project one" became "roots every user workflows path under PI_CODING_AGENT_DIR when it is set" (its `formerProjectSavedDir` value removed).

Changed in place:

- `locations.test.ts`: the bundle key list drops `formerWorkflowsSavedDir` and `formerWorkflowArtifactPath`; "D-LOC-01 keeps every project-scope workflows path inside the project" drops its `formerWorkflowsSavedDir` value.

PI-14 cases, both converted (neither file held a case that proved the same refusal at the current path):

- `test/orchestrators/marketplace/shared.test.ts`: "PI-14: cascadeUnstagePlugin drops the removed envelopes and surfaces a refusal on the former path" became "PI-14: cascadeUnstagePlugin drops the removed envelopes and surfaces a refusal on a linked envelope". The record lists `sample:linked` (a symbolic link at its envelope path, to a file outside the saved directory) and then `sample:greet` (a real envelope). It asserts the refusal names the link, `dropped.workflows` is `["sample:greet"]`, the envelope is gone, and the link's target keeps its bytes.
- `test/orchestrators/plugin/install-outcome.test.ts`: "PI-14: a workflows undo that meets a symlink on the former path rethrows the containment refusal unwrapped" became "... on the envelope path ...". The workflows phase's `do` now replaces the placed envelope (at `locations.workflowArtifactPath("empty:delta")`) with a symbolic link. The refusal names that path; the saved directory still holds `empty:delta.json` (the refused link), where the old case asserted an empty directory because the current envelope was removed before the former path refused.

Added:

- `test/orchestrators/reset/legacy/former-workflows.test.ts`: "RST-05: with PI_CODING_AGENT_DIR unset, removes the envelope from the former directory under the home". See the judgement calls.

## Moved

- `extensions/pi-claude-marketplace/domain/workflow-project-key.ts` -> `extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key.ts`
- `test/domain/workflow-project-key.test.ts` -> `test/orchestrators/reset/legacy/workflow-project-key.test.ts`

## For the fence

Test files outside `test/orchestrators/reset/legacy/` that import the moved key module:

- `test/orchestrators/reset/sweep.test.ts`

No production file outside `orchestrators/reset/legacy/` imports it, and no file outside `reset/legacy/` names `formerWorkflowsSavedDir`, `formerWorkflowArtifactPath`, or `removeFormerPreviousTargets` (the two helper names are private functions of `former-workflows.ts`). `features/lib/former-saved-workflows.ts` keeps its own `engineProjectKey`.

## Orphans

- `unlink` import of `bridges/workflows/stage.ts` (only `removeFormerPreviousTargets` used it).
- The `undefined` arm of `unlinkIfPresent` and the `removedCurrent` flag in `bridges/workflows/unstage.ts`.
- `workflowProjectKey` import of `persistence/locations.ts`.

`npx fallow dead-code` reports nothing after each task.

## Stragglers

None.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The first Task 1 commit failed the hook on a clone group**

- **Found during:** Task 1 commit
- **Issue:** with its `undefined` arm gone, `unlinkIfPresent` in `bridges/workflows/unstage.ts` became token-identical to the one in `bridges/commands/unstage.ts` (fallow `dup:e8aa9d8f`, 19 lines). `npx fallow dupes` without `--fail-on-issues` had exited 0 before the commit.
- **Fix:** the workflows helper now uses `unlink(target).then(() => true, onRejected)`, which keeps the same behavior (true when removed, false on ENOENT, any other error rethrown). A shared helper was the other option, but the boundary rules forbid one bridge importing another, and `shared/fs-utils.ts` routes destructive work through its removal port, so adding a bare `unlink` helper there would cut across that design and add two files outside this plan.
- **Files modified:** `extensions/pi-claude-marketplace/bridges/workflows/unstage.ts`
- **Commit:** 1b2faefd (the failed attempt made no commit)

## Judgement calls

- `finishCommit` in `stage.ts` stays, as the plan says, though its body is now one `cleanupStaging` call.
- The former-workflows test helper composes the expected directory from the hermetic agent directory, because `createHermeticEnvironment` sets `PI_CODING_AGENT_DIR`. So every helper-based case already proves the plan's "under `PI_CODING_AGENT_DIR`, a project's former directory is `<agent dir>/workflows/projects/<key>/saved`". The added case covers the other rule the deleted locations cases carried: with the variable unset, the directory is `<home>/.pi/workflows/projects/<key>/saved`.
- The `sweep.test.ts` RST-05 case calls `createHermeticEnvironment` directly (instead of its `createScope` helper) to get the agent directory for the expected path.
- `test/bridges/workflows/unstage.test.ts` keeps "removes a user name from the user saved directory alone" unchanged; the plan did not list it.
- The key module's doc sentence now says the key cannot climb out of the workflow home and that `former-workflows.ts` still checks each leaf with `assertPathInside`.

## Verification

- Task 1 verify: the four owner tests pass (246 cases); direct coverage of `stage.ts` and `unstage.ts` passes at 100%; `typecheck`, `lint`, and `fallow dead-code` pass.
- Task 2 verify: the reset tests, the moved key test, `sweep.test.ts`, and `locations.test.ts` pass (105 cases); direct coverage of `former-workflows.ts`, `workflow-project-key.ts`, and `locations.ts` passes at 100%; `typecheck`, `lint`, `fallow dead-code`, `fallow dupes --fail-on-issues`, and `test:corresponding` pass.
- Both commit hooks (`check:commit`) passed.
- `features/plugin/reset-upgrade.feature`: adapter profile 3 scenarios, 53 steps passed; builtin profile 1 scenario, 24 steps passed (the profile tags skip the others). No scenario was added or changed.
- `npm run check`: `check:static` (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features) and `test:unpaired` passed. `test:integration` failed only on `test/integration/subagent-hook-ownership.test.ts` "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's" (`set_model did not finish within 30000 ms`), at a load average of 56 to 99 on 28 cores while sibling executors ran their checks. The other 226 integration cases passed. The case failed twice more alone under that load, then passed alone once the load dropped to about 35. The test touches no workflows or locations code. The remaining stages ran by hand:
  - `test:cucumber`: 2569 of 2571 scenarios passed. The two that failed were `features/plugin/state-generation.feature:168` (Pi printed its "No models available" warning where the scenario expects the reload line) and `features/hook/async.feature:508` (`the hook wake logged no start within 19890 ms`). Run alone, `async.feature:508` passed under both profiles. `state-generation.feature:168` failed once more under adapter, paired with the async scenario at a load average of about 55. It then passed on the base sources (my commits' source files restored temporarily, then put back), and passed twice alone on HEAD. I read both as load failures, not as caused by this change.
  - `test:coverage:direct:all`: passed (402 records merged).
- No whole `npm run check` re-run was done after the by-hand stages, per the shared rule of at most one full re-run for a load failure; nothing was changed after the run.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-06-08 (mitigate): the composition moved with its checks. `formerWorkflowArtifactPath` in `former-workflows.ts` runs `assertSafeName` on each recorded name and `assertPathInside` from the workflow home on each leaf before `rm`. The cases "NFR-10: refuses a symbolic link at a name and keeps the link and its target" and "NFR-10: refuses an unsafe name before it reaches the filesystem" pass unchanged, including the pinned message `formerWorkflowArtifactPath workflow name ".." must not be "." or "..".`

## Self-Check: PASSED

The created and moved files exist, and commits 1b2faefd and bbbeb8b8 are ancestors of HEAD.
