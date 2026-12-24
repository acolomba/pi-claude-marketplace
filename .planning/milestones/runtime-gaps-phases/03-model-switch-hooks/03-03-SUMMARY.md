---
phase: 03-model-switch-hooks
plan: 03
subsystem: hooks
tags: [hooks, PostModelSwitch, additionalContext, systemMessage, before_agent_start, cucumber]

requires:
  - phase: 03-model-switch-hooks
    provides: "modelSelectHandlerFor and the model_select registration; the switch and prompt steps (03-02)"
provides:
  - "The model-switch slot of the hooks runtime: beginModelSwitch, peekModelSwitchSlot, takeModelSwitchSlot; a bridge load empties it (D-RG3-05)"
  - "before_agent_start waits at most MODEL_SWITCH_WAIT_MS (5 s) for the last switch's hooks and puts `PostModelSwitch hook additional context: ...` first in the hidden message"
  - "showOutcomeNotices in dispatch.ts, and PostModelSwitch arms in the notice builders (systemMessage, exit 2 stderr, failures; JSON block and continue false ignored)"
  - "Harness: two extra models, a setup switch that waits for N runs, and a setup switch that waits for a named waiting hook to start"
affects: [03-04, 03-05]

actuals:
  tokens: 16104
  tasks: 2
  commits: 2
plan_head_before: a73a0144944b948575ec9f6b75608996790177b9
plan_head_after: b106237123f89505abf1fbf7940a5d7edf135372

tech-stack:
  added: []
  patterns:
    - "A hook run that outlives its Pi handler goes in a runtime slot that the next run start reads, with a bounded wait through settlesWithin; the slot object is the identity check, so a later switch keeps its own slot"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - features/hook/model-switch.feature
    - features/step_definitions/model.steps.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/model-switch.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/dispatch.test.ts

key-decisions:
  - "The model-switch slot holds a promise of the context values (`Promise<readonly string[]>`); model-switch.ts turns the outcomes into values and catches every failure, so the slot run never rejects (T-03-13)"
  - "A run start takes the slot only when it still holds the run it waited for; when a newer switch replaced it during the wait, the run gets no part and the newer run stays for the next run start"
  - "A PostModelSwitch exit 2 shows its stderr through hookErrorText, as SessionStart does; a JSON block decision and continue false give one debug line each and no notice"

patterns-established:
  - "Unit cases of a bounded wait inside a registered handler use t.mock.timers, so no case sleeps in real time"

requirements-completed: [HEVT-03]

coverage:
  - id: D1
    description: "The context of the last switch's hooks reaches the next request once, first in the hidden message"
    requirement: "HEVT-03"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#The PostModelSwitch hook context reaches the next request once"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#Plain output of a PostModelSwitch hook reaches the next request"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A top-level additionalContext of a PostModelSwitch hook is not sent"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A long PostModelSwitch hook context is saved to a file"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG3-05: before_agent_start sends the model-switch context first and takes the slot"
        status: pass
    human_judgment: false
  - id: D2
    description: "The last switch wins, a late older result is dropped, a reload empties the slot, and no prompt waits more than 5 seconds"
    requirement: "HEVT-03"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#After two model switches only the last target sends its hook context"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A late result of an older model switch is dropped"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A prompt waits at most 5 seconds for the PostModelSwitch hooks and the next request carries the late text"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A reload empties the PostModelSwitch hook context of an earlier switch"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG3-05: a run start waits 5 seconds for the model-switch hooks and leaves their run to the next one"
        status: pass
    human_judgment: false
  - id: D3
    description: "systemMessage, exit 2, and failures show to the user only; continue false and a JSON block change nothing"
    requirement: "HEVT-03"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch systemMessage is shown to the user and not sent to the model"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch hook that exits with code 2 shows its stderr to the user only"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A failing PostModelSwitch hook shows a failure notice"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch hook that answers continue false stops nothing"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch hook that answers decision block blocks nothing"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#showOutcomeNotices (HEVT-03 / D-RG3-05)"
        status: pass
    human_judgment: false

duration: 47min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 3: PostModelSwitch Context and Notices Summary

**The text of the last model switch's PostModelSwitch hooks now reaches the next model request once, first in the hidden hook-context message, after a wait of at most 5 seconds; the user sees what the hooks say and how they failed, and the model sees none of it.**

## Performance

- **Duration:** about 47 min
- **Started:** 2026-12-15T15:51:28Z
- **Completed:** 2026-12-15T16:38:37Z
- **Tasks:** 2
- **Files modified:** 12 (0 created, 12 modified)

## Accomplishments

- `runtime.ts` holds one model-switch slot: `beginModelSwitch(run)` replaces it, `peekModelSwitchSlot()` reads it, and `takeModelSwitchSlot(slot)` empties it only while it holds that same slot. `preparePendingContextForRegistration` empties it with the context buffers (D-CF5-13, D-RG3-05).
- `model-switch.ts` puts each dispatched switch's run in the slot. The run resolves to the hooks' non-empty `additionalContext` values in routing order (`contextValues`, now exported from `dispatch.ts`), or to none after any failure, with the existing debug line.
- `event-router.ts`: a run that no rewake started waits for the slot's run through `settlesWithin(run, MODEL_SWITCH_WAIT_MS)`. A run that settles gives the part `PostModelSwitch hook additional context: ...`, which goes before the prompt-context parts. A run that has not settled stays for the next run start, with a debug line. A registration that went stale during the wait returns nothing and drains nothing. `hookContextPart` accepts `"PostModelSwitch"`.
- `dispatch.ts`: `NoticeEvent` and `FailureNoticeEvent` gain `PostModelSwitch`. `showsSystemMessages` and `showsFailures` answer true for it. `blockNotices` shows only an exit-2 block, as the hook error that SessionStart uses, and gives a JSON block decision one debug line. The new export `showOutcomeNotices` folds the outcomes and shows `hookNotices` through `showHookNotices`.
- `model-switch.ts` shows the notices of each switch when its run settles, labeled `PostModelSwitch:<canonical name>`, or `PostModelSwitch` when the target has none, and logs one debug line for `continue: false`.
- 13 new scenarios in `features/hook/model-switch.feature`. The canonical-name scenario now prompts after the switch and compares the model's call. The run table stays as it was.

## Task Commits

1. **Task 1: send PostModelSwitch context with the next request** - `4eddf2b2` (feat)
2. **Task 2: show PostModelSwitch messages and failures to the user** - `b1062371` (feat)

## Scenarios seen red

- Task 1, before the source change: `13 scenarios (4 passed, 9 failed)`. The eight new scenarios and the changed canonical-name scenario failed. Each delivery scenario failed on `Then the model receives these calls:`, with the row `PostModelSwitch hook additional context: ...` missing. The saved-output scenario failed on `Then the model receives these saved hook outputs:`, with no saved output. The canonical-name scenario failed on its run table, because the turn now covers the prompt. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task1-before.txt`.
- The reload scenario first failed on `context tokens` (`1870` against `0`), because the switch after a prompt reads the estimated usage of that prompt. I gave its scripted reply `context tokens` 1000 and pinned the row to 1000. Then I ran it red again, and it failed on the model's calls, with the `ctx-haiku` part missing. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task1-reload-before.txt`.
- Task 1, after the change: `13 scenarios (13 passed)`. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task1-after.txt`.
- Task 2, before the source change: `5 scenarios (2 passed, 3 failed)`. The systemMessage, exit-2, and failure scenarios each failed on `Then the hooks show the user these messages:`, with no notice. The two no-effect scenarios passed, as the plan expects. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-before.txt`.
- Task 2 unit cases, before the source change: `dispatch.test.ts` failed to load (no export `showOutcomeNotices`), and three `model-switch.test.ts` cases failed on the missing notice and debug line. Logs: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-dispatch-unit-before.txt` and `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-unit-before.txt`.
- Task 2, after the change: `5 scenarios (5 passed)`. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-after.txt`.

## Guard mutations

- **Reload (Task 1):** in `runtime.ts`, the slot lived on `globalThis` (`mutSlot`) and `preparePendingContextForRegistration` no longer emptied it. "A reload empties the PostModelSwitch hook context of an earlier switch" failed on its first prompt after the reload, which received `PostModelSwitch hook additional context: ctx-opus`. Restored with `cmp`. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task1-reload-mutation.txt`.
- **continue false (Task 2):** in `dispatch.ts`, the PostModelSwitch arm of `blockNotices` also showed `hookStoppedText(label, stopReason)` for a folded `stop`, as the UserPromptSubmit path does. "A PostModelSwitch hook that answers continue false stops nothing" failed on `Then the hooks show the user no messages`, with `PostModelSwitch:claude-opus-4-6 hook stopped continuation: halt`. Restored. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-stop-mutation.txt`.
- **decision block (Task 2):** in `dispatch.ts`, `modelSwitchBlockNotices` showed every block as the exit-2 hook error. "A PostModelSwitch hook that answers decision block blocks nothing" failed with `PostModelSwitch:claude-opus-4-6 hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/blocker.sh]: no`. Restored. Log: `/tmp/claude-1000/s/146450685420/scratchpad/03-03-red/task2-block-mutation.txt`.

## Verification

- Task 1 `<verify>` chain, as written in the plan: exit 0. It ran the unit cases, direct coverage of the four pairs, the grep checks, `check:features`, the eight anchored scenarios, and `features/hook/{model-switch,additional-context,prompt-and-stop,async}.feature` under the adapter profile (`69 scenarios (69 passed)`).
- Task 2 `<verify>` chain, as written: exit 0. It ran the unit cases (`dispatch`, `model-switch`, `settle`), direct coverage of two pairs, the grep checks, `check:features`, the five anchored scenarios, and `features/hook/{model-switch,messages,failures,session}.feature` (`75 scenarios (75 passed)`).
- Rule 13, after each task: `test/index.test.ts`, every test under `test/bridges/hooks/`, `test/architecture/hooks-*.test.ts`, and the tests of the other modules that import the changed ones. Task 1: 3164 pass. Task 2: 3173 pass.
- Plan `<verification>`: `npm run check:static` passes on the combined tree. The unit cases and the model-switch feature ran inside the two chains.
- Both task commits ran the pre-commit hook, and `npm run check:commit` passed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `contextValues` exported from `dispatch.ts` in Task 1**
- **Found during:** Task 1
- **Issue:** The Task 1 file list leaves out `dispatch.ts`. But the slot run needs the hooks' context values in routing order, and the private `contextValues` in `dispatch.ts` computes exactly that.
- **Fix:** I exported `contextValues` (its comment became a doc comment) and did not copy it, because a copy would fail `fallow dupes`. `model-switch.ts` imports it.
- **Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts`
- **Commit:** `4eddf2b2`

**2. [Rule 1 - Bug] `FailureNoticeEvent` written out in full**
- **Found during:** Task 2
- **Issue:** `FailureNoticeEvent = NoticeEvent | "Stop"` made fallow report a private type leak.
- **Fix:** I wrote the union out in full. The type is unchanged.
- **Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts`
- **Commit:** `b1062371`

**3. Harness: two new setup steps and one profile step in `features/step_definitions/model.steps.ts`**
- These are "pi runs with the scripted model and the extra models {string} and {string}", "the user has switched the model to {string} and waited for {int} hook run(s)", and "the user has switched the model to {string} and the hook {string} has started". `waitForSwitchRuns` came out of `keepSwitchTurn` for reuse. The file is in the Task 1 file list. I list the steps here because the plan does not name them.

## Questionable decisions

1. **The unit cases of the 5-second wait use `t.mock.timers`, not a wait parameter.** `createBeforeAgentStartHandler` is private, and its only way in is the bridge registration. A test-only `modelSwitchWaitMs` option on `RegisterHooksBridgeOptions` would add a test seam to the production API. The cases tick 4,999 ms and then 1 ms, so none of them sleeps in real time. Only the one scenario waits the real 5 seconds. The prompt asked for "a small wait through the parameter". This meets the same goal by another route.
2. **A switch during the wait.** When a newer switch replaces the slot while a run start waits, that run start gets no part and does not wait again. The newer run stays for the next run start. "Last switch wins" holds, but I did not verify how Claude Code handles a switch that lands during its wait.
3. **`recordRunStart` now runs after the wait.** Before, it ran when the handler was entered. Pi awaits `before_agent_start` before the agent loop starts, so nothing reads the run mark in between. Still, the order of the two moved.
4. **The slot run never rejects, by contract.** `event-router.ts` does not guard against a rejecting run. `model-switch.ts`, the only producer, catches every failure, including a throw while showing notices. A future producer that passes a rejecting run would make `before_agent_start` throw. The `HooksRuntime` doc comment of `beginModelSwitch` does not say that the run must not reject.
5. **Failure notices use the bridge's existing grammar** (`PostModelSwitch:<name> hook error: [<command>]: <stderr>` for exit 2, and `... hook error: Failed with non-blocking status code: <stderr>`). I did not verify Claude Code's own interactive wording for these two notices, as the plan said to record.
6. **Debug line wording:** `dispatch: N PostModelSwitch block decision(s) ignored` and `PostModelSwitch: N continue false answer(s) ignored`. Each counts the answers of one run, so it is one line per run, not one per hook.
7. **The stale-generation rule for notices depends on `collectBucketOutcomes`,** which returns no outcomes when the generation changed during the run. `model-switch.ts` has no generation check of its own. A unit case covers this.
8. **The reload scenario pins `context tokens` to 1000** through its scripted reply. Otherwise the second switch reports the faux provider's estimate, which depends on the length of the prompt, including the absolute project path.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 12 modified files exist, and `git diff --stat a73a0144..b1062371` lists them.
- Commits `4eddf2b2` and `b1062371` are ancestors of HEAD.
