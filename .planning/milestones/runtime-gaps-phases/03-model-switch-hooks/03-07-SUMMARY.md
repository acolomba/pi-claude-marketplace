---
phase: 03-model-switch-hooks
plan: 07
subsystem: hooks
tags: [hooks, PostModelSwitch, model_select, session_start, resume, cucumber]

requires:
  - phase: 03-model-switch-hooks
    provides: "`modelSelectHandlerFor`, the model-switch slot `beginModelSwitch`, and the switch notices (03-02, 03-03)"
provides:
  - "A terminal switch runs the PostModelSwitch hooks: `set` reads `command` and `cycle` reads `picker`; RPC stays `sdk`; `restore` runs nothing"
  - "`model-resume.ts` with `resumedModelSwitch`, the resume check of research Pattern 4"
  - "`resumeModelSwitchFor` in `model-switch.ts`, which the `session_start` callback calls after the SessionStart dispatch of a resumed session"
  - "Cucumber harness: a terminal Pi beside the profile Pi for `/model` and Ctrl+P, a settings default model, and a `continue-session-keeping-model` restart"
affects: [03-08, 03-09]

actuals:
  tokens: 14400
  tasks: 2
  commits: 2
plan_head_before: a858cd9b937458c0c39e9de8a53684221575d5dc
plan_head_after: e917e939ceb1cd565a289275f7e4f0e7a205e658

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
    - test/bridges/hooks/model-resume.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - test/bridges/hooks/model-switch.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/bridges/hooks/event-router.test.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - features/hook/model-switch.feature

key-decisions:
  - "A switch and a resume share one run start, `startSwitchRun`, which reads the PostModelSwitch bucket before it builds the event, so a session with no such hook reads no settings, branch, or scoped model"
  - "The resume check counts a settings default only when the registry knows it and has configured auth for it, as Pi's own startup does"
  - "The resume run starts inside the SessionStart block of `session_start`, after `await sessionStartHandler`, only for Claude source `resume`, and only where the PostModelSwitch policy dispatches in the current session (never in a pi-subagents child)"

patterns-established: []

requirements-completed: [HEVT-01]

coverage:
  - id: D1
    description: "In the terminal, `/model` runs the PostModelSwitch hook with source command and Ctrl+P runs it with source picker; RPC stays sdk; a restored model runs nothing"
    requirement: "HEVT-01"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#Switching the model in the terminal runs the PostModelSwitch hook with source command and cycling runs it with source picker"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#D-RG3-04"
        status: pass
    human_judgment: false
  - id: D2
    description: "A continued session whose restored model differs from the fresh-start model runs the PostModelSwitch hook with source resume, from the fresh model, after the SessionStart hook"
    requirement: "HEVT-01"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#Continuing a saved session on another model runs the PostModelSwitch hook with source resume after the SessionStart hook"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-resume.test.ts#D-RG3-04"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG3-04"
        status: pass
    human_judgment: false
  - id: D3
    description: "The resume run never delays the session start, and a throwing read is logged and stays in the handler (NFR-2)"
    requirement: "HEVT-01"
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#NFR-2: a resume check whose context throws is logged and the session start returns"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#NFR-2: a failure while reading a stale context is logged and leaves the resume check"
        status: pass
    human_judgment: false

duration: 56min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 7: Terminal and resume sources of the PostModelSwitch hooks Summary

**A model switch in the terminal now runs the PostModelSwitch hooks: `/model` with source `command` and Ctrl+P with source `picker`. A continued session whose restored model is not the one a fresh start uses runs them with source `resume`, after its SessionStart hooks, and the session start never waits for them.**

## Performance

- **Duration:** about 56 min
- **Started:** 2026-12-15T19:58Z
- **Completed:** 2026-12-15T20:54Z
- **Tasks:** 2
- **Files modified:** 9 (2 created, 7 modified)

## Accomplishments

- `model-switch.ts`: `TERMINAL_SOURCES` maps Pi's `set` to `command` and `cycle` to `picker`. In RPC mode every switch is `sdk`, and `restore` runs nothing (D-RG3-04). The old "no Claude source for mode" debug line is gone.
- `model-switch.ts`: `startSwitchRun` is the shared run start: bucket check, event build, canonical matcher filter, `beginModelSwitch`, notices, and a catch that logs and leaves no context. `resumeModelSwitchFor(pi, runtime, generation, executor)` checks the generation, then starts the run in its own `try`/`catch`. It builds the event from `resumedModelSwitch` with `source: "resume"`, `from_model` the fresh model, `to_model` and `requested_model` the restored model, and `context_tokens` from `getContextUsage()`.
- `model-resume.ts`: `resumedModelSwitch(view)` follows research Pattern 4. It reads the branch selection (the last `model_change`, else the last assistant message's provider and model), checks it equals `ctx.model`, and computes the fresh model. With scoped models, that is the scoped model that the settings name, else the first scoped model. Without them, it is the settings default, when the registry knows it and has auth for it. It keeps no state, because Pi reloads every extension at a session switch.
- `event-router.ts`: the `session_start` callback calls the resume check right after `await sessionStartHandler(...)`, for Claude source `resume` only, and only when `dispatchesInCurrentSession("PostModelSwitch")`.
- Harness: a terminal Pi beside the profile Pi (`/model` typed, Ctrl+P pressed), `nameDefaultModelBeforeStart` (writes `defaultProvider`/`defaultModel` into the sandbox agent settings; the release removes them), and the `continue-session-keeping-model` restart, which skips the forced `set_model faux-1`.
- Two scenarios in `features/hook/model-switch.feature`, one per task.

## Task Commits

1. **Task 1: Terminal switches read command and picker** - `8178b552` (feat)
2. **Task 2: Continuing a session on another model runs the hooks with source resume after SessionStart** - `e917e939` (feat)

## Verification

- Task 1 `<verify>` chain: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/03-07-verify-task1.txt`, 33 scenarios of `model-switch.feature` and `prompt-and-stop.feature`). Also run: `event-router.test.ts` and `test/index.test.ts` (366 pass).
- Task 2 `<verify>` chain: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/03-07-verify-task2.txt`). It ran 368 unit tests of the three modules, direct coverage of the three pairs (100%), the grep checks (`resumedModelSwitch` 1, `resumeModelSwitchFor` 1 in `model-switch.ts` and 2 in `event-router.ts`, `keepSessionModel` 3), `check:features`, the title grep (1), and 56 scenarios of `model-switch.feature` and `session.feature`, all passed. The anchored resume run printed `1 scenario (1 passed)` (`03-07-green-task2.txt`). After the type-only fix of deviation 1, direct coverage of `model-resume` and `model-switch` passed again.
- Also run: `test/index.test.ts` with the three modules (425 pass). `npm run check:commit`, which includes `check:static`, passed in the pre-commit hook on both commits.
- Plan-level: the whole `features/hook` directory under the adapter profile ran once at the end: 397 scenarios, 397 passed, rc 0 (`/tmp/claude-1000/s/146450685420/scratchpad/03-07-features-hook.txt`). That includes `session.feature`, whose SessionStart context scenarios still pass.
- Red runs:
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-07-red-task1.txt`: 1 scenario failed at `When the user types "/model claude-opus-4-6" in pi's terminal and waits for 1 hook run` with `1 hook runs did not finish after the model switch`.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-07-red-task2.txt`: 1 scenario failed at the restart step with `2 hook runs did not finish after the model switch`. For this run the resume call in `event-router.ts` was replaced by a no-op, with the harness in place. The file was then copied back and the scenario passed.
- Pi 1.9.1 restored `claude-opus-4-6` on `--continue` (the SessionStart row reads `model claude-opus-4-6`), and Ctrl+P cycled to `faux-1`. Nothing here needed a stop.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow `private-type-leak` on `ResumeView`**
- **Found during:** Task 2, first commit attempt (the hook's `fallow` step failed; nothing was committed)
- **Issue:** `ResumeView.branch` named a private `BranchEntry` alias.
- **Fix:** I inlined the type as `ReturnType<ExtensionContext["sessionManager"]["getBranch"]>` and used `ResumeView["branch"][number]` in the helpers. There is no new export.
- **Commit:** `e917e939`

**2. [Rule 3 - Blocking] The resume scenario needs a saved session with an extra model and a settings default**
- **Found during:** Task 2
- **Issue:** No step started the profile Pi with both an extra model and a saved session, and no step named a default model in the settings.
- **Fix:** I added the Given steps `pi runs with the scripted model and the extra model {string} and saves its session` and `the user's pi settings name {string} as the default model` in `model.steps.ts`, both in planned files.
- **Commit:** `e917e939`

**Total deviations:** 2. **Impact:** none beyond the plan's behavior.

## Questionable decisions

1. **A `--model` flag equal to the saved selection still runs a resume.** The plan's truth list says no run starts for that gap case. Research Pattern 4 (line 342) says "the check cannot tell", and nothing in Pi's extension API exposes the `--model` flag. With that flag, the current model equals the branch selection, so the check fires when the settings default differs. I did not read `process.argv` to tell the cases apart. The unit suite covers only a `--model` that differs from the selection (no run). 03-09 should name this in `docs/hooks-compatibility.md`. The other option is an argv heuristic.
2. **The settings default needs configured auth.** Pi's startup skips a default with no auth. Without that check, a resume could name a fresh model that Pi would never start on.
3. **The terminal scenario uses two When/Then pairs, one per action**, as the cucumber rules ask, and not one table with two rows.
4. **An extension's `pi.setModel` in the terminal reads `command`**, because Pi gives it the same `set` source as `/model` (T-03-22, accepted). 03-09's compatibility doc should name it.
5. **Virtual-model branch details are not modeled.** Pi's `getBranchSelection` also handles virtual models. The check compares provider and id only.
6. **`context_tokens` on resume is `getContextUsage()`.** The scenario pins `1870`, Pi's estimate for the scripted session. It is deterministic for the script, but a Pi change to the estimator would move it.
7. **The resume restart waits for hook runs and not for a fixed time.** It waits until the runs log has gained the given count (2: SessionStart and PostModelSwitch). It checks only `extension_error` records, not the dialog methods that `session.steps.ts` also rejects. That helper is not exported, so I kept the check small.
8. **`startSwitchRun` takes a builder function**, so the resume path reads the settings, the branch, and the scoped models only once a PostModelSwitch hook is routed. A unit case proves a throwing `getSettings` is never called with an empty bucket.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `model-resume.ts` and `model-resume.test.ts` exist, and `git diff --name-only a858cd9b..e917e939` lists all 9 files.
- Commits `8178b552` and `e917e939` are ancestors of HEAD.
