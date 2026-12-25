---
phase: 07-skill-and-command-model
plan: 03
subsystem: hooks
tags: [model, hooks, post-model-switch, run-settings, skills]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-01: createOwnModelSwitches, made once per load in index.ts and given to the run record; 07-02: the crash heal through the record's guarded switch"
  - phase: 03-model-switch-hooks
    provides: "modelSelectHandlerFor, the PostModelSwitch slot, and the resume check"
provides:
  - "the ownModelSwitches option of RegisterHooksBridgeOptions, which index.ts fills with the run record's mark"
  - "the skip of an own switch in modelSelectHandlerFor, after the generation check and before the slot is emptied"
  - "the step `the user prompts {string}, switches the model to {string} once the running tool has created {string}, and waits for {int} hook run(s)`"
affects: [07-04, 07-05, 07-07]
tech-stack:
  added: []
  patterns:
    - "The bridge asks the load's one own-switch mark at the model_select event; it holds no mark of its own"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/model-switch.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/index.test.ts
    - features/step_definitions/model.steps.ts
    - features/hook/model-switch.feature
key-decisions:
  - "The bridge skips a model_select only while the mark holds that event's provider and id, so a user's switch to any other model runs its hooks with Claude Code's fields"
  - "An own switch returns before the switch slot is emptied, so the hook run of a user's earlier switch still reaches the next request"
requirements-completed: []
duration: 25min
completed: 2026-12-19
actuals:
  tokens: 4000
  tasks: 2
  commits: 2
plan_head_before: 24560bcf9d5466a1f0e4122f8c03313490440afd
plan_head_after: 1e4f941fc5d66e5a8adf7c3798ef6262cd6cc504
---

# Phase 07 Plan 03: Own model switches run no PostModelSwitch hook Summary

The switch to a typed skill's model, the switch back at the end of its run, and the crash heal now run no `PostModelSwitch` hook, as in Claude Code. A model switch that the user makes during such a run still runs the hooks, with the skill's model as `from_model`.

FMRUN-05 stays open: 07-07 marks it once the other plans of the phase land.

## Performance

- **Duration:** 25 min (2026-12-19T02:06:06Z to 2026-12-19T02:31Z)
- **Tasks:** 2 of 2
- **Files:** 8 changed (none created)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 0d8e2042 | feat(hooks): run no PostModelSwitch hook for the extension's switches |
| 2 | 1e4f941f | test(hooks): run the hooks of a user's model switch in a skill's run |

Both commits passed the hook's first-pass `npm run check:commit`. The first two tries of the Task 1 commit failed in the hook: `Promise.withResolvers` is not in the project's `lib` (typecheck and lint), and then gitlint refused a 73-character title. Nothing was committed on those tries, and no commit was amended.

## Accomplishments

- **The skip.** `ModelSwitchOptions` has the optional `ownSwitches`. `modelSelectHandlerFor` returns, after the generation check and before `startModelSwitchHooks`, when `ownSwitches.isOwn(event.model)` holds. So an own switch neither starts a hook run nor empties the slot of a user's earlier switch. `SwitchSurroundings` is now the required form of `clock` and `env` only.
- **The option.** `RegisterHooksBridgeOptions.ownModelSwitches` passes the mark to the `model_select` handler. A registration without it skips nothing, so the other bridge tests and the resume check keep their behavior.
- **The wiring.** `index.ts` passes the `ownModelSwitches` object that 07-01 made and gave the run record. `test/index.test.ts` drives the real heal: the heal's `pi.setModel` is pending while the test calls the bridge's `model_select` listener, as Pi does, and a switch context that allows one `mode` read fails the test when the bridge does not skip.
- **Harness.** A When step prompts, switches the model once the running tool made its marker, and waits for the switch's hook runs before the marker goes.

## Pi facts read from the source (1.9.1)

- `AgentSession.setModel` sets the model, appends `model_change`, sets the level, then awaits `_emitModelSelect`, which awaits the extension runner's `emit`. So the record's mark holds the target while the bridge's handler runs. `_emitModelSelect` emits nothing for an equal model.
- `ctx.model` is a getter over the session's live model (`runner.js`, `get model()`).

## The resume lane after a heal that switched the model back

The run settings' early `session_start` handler registers before the hooks bridge, and Pi awaits its handlers in order. So the heal finishes before the bridge's `session_start` handler runs. Then:

1. The heal's own switch emits `model_select`, which the bridge now skips (the unit case in `test/index.test.ts` proves it). Before this plan it ran the hooks with source `sdk` or `command`.
2. For a `resume` start, the bridge runs `resumeModelSwitchFor` after the SessionStart hooks. It reads the branch at that moment, so the last `model_change` is the heal's switch back, and `ctx.model` is the healed model. The two agree, so the check goes on.
3. It compares the healed model (the session's model from before the skill) with the model that a fresh start uses (the scoped models, else the settings default with a key). A `resume` hook runs only when those differ, with `from_model` the fresh model and `to_model` the healed model.

So after a heal, the resume lane acts as it would for a session that never ran the skill. It never names the skill's model, and the heal itself adds no run. What Claude Code does on a resume after a crash in a skill's turn is on the "Not verified" list of `07-UPSTREAM-PROBE.md`, so no scenario pins it, and I changed nothing in the resume lane. Nothing here looks wrong against D-RG7-05.

## TDD and red records

- **Task 1, "A typed skill with a model runs no PostModelSwitch hook for its switch or for the return" (red):** on the tree of 07-02 (HEAD 24560bcf), the step `Then no model call holds a user message containing "PostModelSwitch hook additional context"` failed. Call 2 held the user message `PostModelSwitch hook additional context: ctx-switch`. It passes after Task 1.
- The unit cases of Task 1 were written beside the code, after the red scenario. I checked the event-router case and the index case against a mutation each: without the option passed in `event-router.ts`, the event-router case fails; without `ownModelSwitches` in the `index.ts` call, the index case fails ("The following calls were unexpected"). Both files were put back from saved copies.
- **Task 2, "A model switch by the user during the run of a skill with a model still runs the PostModelSwitch hooks":** a guard on the tree of Task 1, as the plan says. See below.

## Guard mutations

Each mutation was applied, run with the one anchored scenario, and reverted from a saved copy (checked with `cmp` or `git diff --quiet`).

- **The plan's mutation passes the guard.** In `shared/own-model-switch.ts`, `isOwn` answers yes for every model while the mark holds one. The scenario still passed, because the mark holds nothing when the user switches: the record's guarded switch ends the mark in a `finally`, and Pi runs the user's RPC `set_model` outside it. The three new unit cases (another provider and id, the same provider and another id, another provider and the same id) fail under this mutation.
- **Mutation that fails the guard:** the same `isOwn`, and `end` no longer clears the mark, so the mark acts as a flag that stays set. Failing step: `When the user prompts "/skill:demo-review", switches the model to "claude-opus-5-5" once the running tool has created "tool-running", and waits for 1 hook run`, with `1 hook runs did not finish after the model switch` (the wait for 1 hook run timed out).
- **The single row:** with Task 1's skip turned off in `modelSelectHandlerFor`, the step `Then the hooks record these runs:` fails with a second row from `faux-1` to `claude-haiku-5-5`, the skill's own start switch.

## Paths on which the session can stay on the skill's model

This plan adds no new path. It changes only which switches run hooks. The paths of 07-01 and 07-02 stay as they were: a switch back that fails, a heal whose model cannot run or whose switch fails, a crash between a second typed start's entry and its switch, and no session model at the end.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Plan's guard mutation passes] The plan's mutation of the Task 2 guard does not make it fail**
- **Found during:** Task 2
- **Issue:** the mark holds nothing at the user's switch, so "the mark answers yes for every model while it holds one" cannot hide it.
- **Fix:** recorded the plan's mutation as passing, and the mutation that fails the guard (the same answer from a mark that is never cleared). The unit cases catch the plan's mutation.
- **Files:** none changed beyond the plan's
- **Commit:** 1e4f941f

**2. [Rule 1 - Shape] The option type takes undefined, and the guard scenario states its context tokens**
- `ModelSwitchOptions.ownSwitches` is `OwnModelSwitches | undefined`, so `event-router.ts` passes `opts.ownModelSwitches` as it is under `exactOptionalPropertyTypes`, with no branch.
- The plan's hooks table names only `from model`, `to model`, and `source`. The runs step compares every column, so the table states them all. The tool step reports `context tokens` 1500, so the `context tokens` cell does not depend on the length of the sandbox's skill path.
- The Task 1 scenario installs with `which did not fail`, as `features/skill/run-model.feature` does, because install still names `model` as a dropped field until 07-07.
- The feature description of `features/hook/model-switch.feature` gained one sentence about the extension's own switches.

**3. [Rule 3 - Blocking] `Promise.withResolvers` is not available to the type check**
- The project's `lib` is ES2022, so the index test holds the pending `setModel` answer in a plain `new Promise`.

## Questionable decisions

- The skip compares only the provider and id that the mark holds at the event. A user switch to the exact model of an own switch, made while Pi runs that own switch, would be skipped. Pi serializes `setModel` calls on one session, so I expect this cannot happen.
- An own switch keeps the slot of a user's earlier switch. That earlier switch's context then reaches the next request after the skill's start, which may be a run on the skill's model. Claude Code's order there was not probed.
- The index test calls the bridge's listener by hand while `setModel` is pending, in place of Pi's emit. It proves the wiring, and the two scenarios prove the behavior in a real Pi.
- No scenario pins the heal's skip; a unit case does, because a resume after a crash is on the "Not verified" list.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- `registerHooksBridge(pi, { ..., ownModelSwitches })` takes the mark. Any new switch of the extension must go through the run record's `switchModel`, or hold the target in the same mark, to run no hook.
- The step `the user prompts {string}, switches the model to {string} once the running tool has created {string}, and waits for {int} hook run(s)` exists for later scenarios.
- A hook runs table with a `context tokens` column needs a scripted `context tokens` on the step before the switch, or the count depends on the sandbox path.
- No test wording depends on the Node version (Node v26.15.1 here).

## Self-Check: PASSED

- Commits 0d8e2042 and 1e4f941f are ancestors of HEAD.
- All eight modified files exist.
