---
phase: 03-model-switch-hooks
plan: 02
subsystem: hooks
tags: [hooks, PostModelSwitch, model_select, matcher, canonical-model-name, cucumber]

requires:
  - phase: 03-model-switch-hooks
    provides: "PostModelSwitch admitted with the model-name rule, translatePostModelSwitch, CHILD_EVENT_POLICY suppress (03-01)"
provides:
  - "canonicalModelName: Claude Code 2.1.346's canonical name fold of a model id (D-RG3-01)"
  - "modelSelectHandlerFor: the model_select handler that starts the PostModelSwitch bucket of an RPC switch and returns"
  - "matcherFiresOnCommandName exported from domain/components/hooks/matcher.ts"
  - "The 16th pi.on site: model_select, gated by dispatchesInCurrentSession(\"PostModelSwitch\")"
  - "Harness: extra scripted models (extraModelsPath, PiProfile.models), world.switchModel / world.cycleModel, switch and cycle steps, runPromptTurn and waitForLogLines"
affects: [03-03, 03-04, 03-05]

actuals:
  tokens: 22000
  tasks: 2
  commits: 2
plan_head_before: e5e493bb13f65fb71ddb9ac37b06b10b03171cbe
plan_head_after: 5908dcd6fb352bf23669ef2e82b964292f5c4b66

tech-stack:
  added: []
  patterns:
    - "A Pi handler that Pi awaits inside its own operation starts the hook bucket without awaiting it, with a try/catch and a .catch that debug-log (NFR-2)"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - test/domain/components/hooks/claude-model-names.test.ts
    - test/bridges/hooks/model-switch.test.ts
    - features/hook/model-switch.feature
    - features/lib/scripted-model/rpc-turn.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - features/lib/scripted-model/extension.ts
    - features/lib/turn-records.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - features/step_definitions/session.steps.ts
    - features/step_definitions/hook/async.steps.ts
    - test/bridges/hooks/event-router.test.ts
    - test/architecture/hooks-lifecycle.test.ts
    - test/domain/components/hooks/matcher.test.ts

key-decisions:
  - "The model_select registration sits after agent_settled and before the STOP-07 input subscription, so the registration order is the 15 sites of before with model_select 15th"
  - "The RPC prompt turn moved to a new harness file, features/lib/scripted-model/rpc-turn.ts, not to turn-records.ts, because it reads modelCallsOf from script.ts, which imports turn-records.ts"
  - "The fold table is a list of entries with a kind (versioned, bare, legacy); CLAUDE_MODEL_NAMES stays module-private and the fold reads it"

patterns-established:
  - "A switch step reads where its turn starts (log lengths and record count) before it acts, then keeps the switch as the last model turn, so the runs steps state its hook runs"

requirements-completed: [HEVT-01, HEVT-02]

coverage:
  - id: D1
    description: "An RPC switch runs the PostModelSwitch hooks with source sdk, the previous and new model, and the context tokens"
    requirement: "HEVT-01"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A model switch runs the PostModelSwitch hook with the switch in its input"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#Cycling the model in RPC mode runs the PostModelSwitch hook with source sdk"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#HEVT-01: an RPC switch starts the bucket with source sdk and the switch in its input"
        status: pass
    human_judgment: false
  - id: D2
    description: "A matcher is tested against the canonical model name; a model with no name runs every hook"
    requirement: "HEVT-02"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A switch to a model with no Claude Code name runs every PostModelSwitch hook"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch matcher compares the canonical model name and not the model id"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/claude-model-names.test.ts (289 observed ids)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A pi-subagents child runs no PostModelSwitch hook"
    requirement: "HEVT-01"
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A model switch in a pi-subagents background child runs no PostModelSwitch hook"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#child routes PostModelSwitch by the twelve-event policy"
        status: pass
    human_judgment: false
  - id: D4
    description: "The handler returns before the hooks finish, and no error leaves it"
    requirement: "HEVT-01"
    verification:
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#HEVT-01: the handler returns before a hook run settles"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#NFR-2: a rejected hook run is logged and leaves the handler"
        status: pass
    human_judgment: false

duration: 46min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 2: PostModelSwitch Dispatch Summary

**A model switch in RPC mode now runs the PostModelSwitch hooks with source `sdk`, and each matcher is tested against Claude Code 2.1.346's canonical name of the target model, which the fold derives for all 289 observed ids.**

## Performance

- **Duration:** about 46 min
- **Started:** 2026-12-15T14:36:08Z
- **Completed:** 2026-12-15T15:22:00Z
- **Tasks:** 2
- **Files modified:** 19 (6 created, 13 modified)

## Accomplishments

- `canonicalModelName` in `domain/components/hooks/claude-model-names.ts` folds a model id to Claude Code's canonical name, or to none. The 28-name table, its order, and the refusal rules of each kind follow the research fold. The two Claude 4.0 names are found whole at the end of the id first.
- `modelSelectHandlerFor` in `bridges/hooks/model-switch.ts` checks the generation, skips a restored model, runs only in RPC mode (source `sdk`), and debug-logs a switch in any other mode. It starts `collectBucketOutcomes` without awaiting it. A `try/catch` and a `.catch` debug-log every failure (NFR-2, T-03-05, T-03-06).
- `event-router.ts` registers `model_select` through `bindWithMode`, only when `dispatchesInCurrentSession("PostModelSwitch")` holds (T-03-08). The registration comment says 16 sites and 14 Pi event names.
- `matcherFiresOnCommandName` moved unchanged to `domain/components/hooks/matcher.ts`. `dispatch.ts` and `model-switch.ts` import it.
- `platform/pi-api.ts` re-exports `ModelSelectEvent`.
- Harness: the scripted model registers `faux-1` and then each id of `<harness>/extra-models.json`. The world has the profile option `models` and the methods `switchModel` and `cycleModel`. New steps start a Pi with an extra model (also as a pi-subagents child), switch or cycle and wait for N hook runs, and switch and then prompt.

## Task Commits

1. **Task 1: run PostModelSwitch hooks on an RPC model switch** - `07c2dbcb` (feat)
2. **Task 2: pin the model name fold to every observed id** - `5908dcd6` (test)

## Scenarios seen red

`features/hook/model-switch.feature` was written and run before the source change: `5 scenarios (1 passed, 4 failed)`. Each of the first four failed with `AssertionError: N hook runs did not finish after the model switch`, because no run was recorded. The log is `/tmp/claude-1000/s/146450685420/scratchpad/03-02-red/model-switch-before.txt`.

The child scenario passes without the change, as expected. Its guard was proved by mutation after the change: I removed the `dispatchesInCurrentSession("PostModelSwitch")` check from the `model_select` registration and ran the scenario anchored by name. It failed (`1 scenario (1 failed)`): the run table held a `PostModelSwitch` run beside the `PreToolUse` run. I then restored the file from the copy I saved before the mutation, and the check is in the committed source. Logs: `/tmp/claude-1000/s/146450685420/scratchpad/03-02-red/child-guard-mutation.txt` and `guard-mutation.diff` in the same directory.

## Verification

- Task 1 `<verify>`: all passed.
  - Unit tests: `claude-model-names` (10 before Task 2), `matcher` (69), `model-switch` (14), `event-router` (304), `dispatch` (304), `hooks-lifecycle` (6). All passed.
  - Direct coverage (`npm run test:coverage:direct -- <test>`) for `claude-model-names`, `model-switch`, `event-router`, `dispatch`, and `matcher`: all exit 0.
  - Every grep: `canonicalModelName` export 1, `model_select` in `event-router.ts`, `matcherFiresOnCommandName` export 1 in `matcher.ts` and 0 definitions in `dispatch.ts`, `ModelSelectEvent` in `pi-api.ts`, `Register exactly 16 pi.on call sites`, 4 `registrations.length, 16)`, 2 `registrations.length, 32)`, 0 `registrations.length, 15)`, 1 `registeredHandler(registrations, "model_select")`, `slice(0, 16)`, `extraModelsPath`, `switchModel`, `matcherFiresOnCommandName` in `matcher.test.ts`.
  - `npm run check:features`: exit 0. Each scenario title appears exactly once.
  - The five anchored runs each printed `1 scenario (1 passed)`.
  - `npm run test:cucumber:profile -- --profile adapter` over `model-switch`, `additional-context`, `session`, `async`, and `plugin/subagent-child`: `104 scenarios (104 passed)`.
- Task 2 `<verify>`: `claude-model-names` 300 of 300 and `model-switch` 14 of 14 passed. Direct coverage exit 0. The test file holds `289` and the three named ids.
- Plan `<verification>`: `npm run check:static` exit 0. `features/hook/model-switch.feature`: `5 scenarios (5 passed)`.
- The commit hook ran `npm run check:commit` on both commits, and it passed.

## Fold rows

The fold names all 289 appendix ids as the appendix states. No row disagreed with the fold, so no row needed a report. Before the test was written, a scratch script read the 289 ids straight from the appendix and compared them with the fold: 289 rows, 289 distinct, 0 mismatches.

## Decisions Made

- `model_select` is registered after `agent_settled` and before the STOP-07 `input` subscription. The lifecycle test and two registration lists in `event-router.test.ts` pin that order.
- The `PostModelSwitch` arm of the policy loop builds its RPC context with `Object.assign(Object.create(context), ...)`. A spread of the fixture reads its `modelRegistry` getter, and that getter throws by design.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The RPC prompt turn lives in a new harness file**
- **Found during:** Task 1
- **Issue:** The plan moves the body of `When the user prompts {string}` into `features/lib/turn-records.ts`. That body reads `modelCallsOf` from `scripted-model/script.ts`, which imports `turn-records.ts`, so the move would make an import cycle.
- **Fix:** `readTurnStart` and `runPromptTurn` live in `features/lib/scripted-model/rpc-turn.ts`. The hook-run wait, `waitForLogLines`, lives in `turn-records.ts` as planned. It takes a predicate, so it does not import `hook-recorder.ts` (which also imports `turn-records.ts`). `async.steps.ts` passes its runs-and-end-lines predicate, and the switch steps pass a runs-only predicate.
- **Files modified:** `features/lib/scripted-model/rpc-turn.ts`, `features/lib/turn-records.ts`, `features/step_definitions/session.steps.ts`, `features/step_definitions/hook/async.steps.ts`, `features/step_definitions/model.steps.ts`
- **Committed in:** `07c2dbcb`

**2. [Rule 3 - Blocking] Two registration lists the plan did not name**
- **Found during:** Task 1
- **Issue:** `event-router.test.ts` has two more full registration lists ("reload resets lifecycle state ..." and "registerHooksBridge degrades corrupt scope state ..."). They failed once `model_select` was registered.
- **Fix:** I added `model_select` to both, in its registration position.
- **Files modified:** `test/bridges/hooks/event-router.test.ts`
- **Committed in:** `07c2dbcb`

**3. [Rule 3 - Blocking] One more fold behavior case for direct coverage**
- **Found during:** Task 1
- **Issue:** With only the behavior cases of the plan, direct coverage of `claude-model-names.ts` missed the branch that returns a Claude 4.0 name written out whole (20 of 21 branches). The Task 1 commit hook needs full coverage of its staged pair.
- **Fix:** I added the case `claude-sonnet-4-0` → `claude-sonnet-4-0`.
- **Files modified:** `test/domain/components/hooks/claude-model-names.test.ts`
- **Committed in:** `07c2dbcb`

---

**Total deviations:** 3 auto-fixed (3 blocking).
**Impact on plan:** No scope change. The behavior is as planned.

## Issues Encountered

- The first `event-router.test.ts` run hung after two failures and did not finish in 8 minutes. I stopped my own process and ran the file again with `--test-timeout=30000`. That run showed four failures: the two lists above, and the policy loop's spread of the context fixture. After the fixes, the file passes 304 of 304 in about 14 seconds, with no hang.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- A step waits until the hook runs log has as many lines as the step names, then keeps the turn. In the canonical-name scenario, it waits for one run. If a wrong hook also ran a moment later, the step could miss its line, so the scenario could pass when it should fail. The unit test of the same case checks every hook against the matcher, and it would fail. A stronger wait has no signal to wait for: the hooks of a switch report no end.
- A switch in TUI, print, or json mode runs no hook and only writes a debug line. This follows the plan and the decision that RPC is the only mode whose source matches a Claude Code source (`sdk`). A user who switches models in Pi's terminal UI gets no PostModelSwitch run yet.
- The "switch and wait" steps record the switch as a model turn with the prompt `set_model` or `cycle_model` and the disposition `handled`, the way the session-end steps record `switch_session`. No prompt was sent.

## Next Phase Readiness

- 03-03 can read the outcomes of `collectBucketOutcomes` in `startModelSwitchHooks`, which now drops them.
- `canonicalModelName` and the 28-name table are ready for 03-05.

## Self-Check: PASSED

- All six created files exist, and both commits (`07c2dbcb`, `5908dcd6`) are ancestors of HEAD.
