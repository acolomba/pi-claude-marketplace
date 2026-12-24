---
phase: 07-skill-and-command-model
plan: 01
subsystem: skills
tags: [model, run-settings, skills, frontmatter, pi-model-registry]
status: complete
requires:
  - phase: 05-skill-effort-and-tool-limits
    provides: "the run record (createRunRecord), its run settings handlers, and the run effort scenarios"
  - phase: 03-model-switch-hooks
    provides: "canonicalModelName, the Claude model name table"
provides:
  - "resolveClaudeModel, ModelSnapshot, ModelChoice, aliasModel, fullModelId (domain/claude-model.ts)"
  - "resolveRunModel (edge/run-model.ts): the model of a typed start from Pi's registry"
  - "RunSettings.model, kept as written and trimmed (domain/run-settings.ts)"
  - "createOwnModelSwitches and OwnModelSwitches (shared/own-model-switch.ts), one per load, made in index.ts"
  - "the run record's typed start on a model, the switch back at the end of the run, and its async messageStarted, settle(model), and runStarting"
  - "the scripted model's `model` call field and the step `the model calls run on these models:`"
affects: [07-02, 07-03, 07-04, 07-05, 07-06, 07-07]
tech-stack:
  added: []
  patterns:
    - "Every pi.setModel call of the record goes through one guarded helper that holds the target in the mark until a finally"
    - "A close takes the open record before its first await, so a second close finds none"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/claude-model.ts
    - test/domain/claude-model.test.ts
    - extensions/pi-claude-marketplace/edge/run-model.ts
    - test/edge/run-model.test.ts
    - extensions/pi-claude-marketplace/shared/own-model-switch.ts
    - test/shared/own-model-switch.test.ts
    - features/skill/run-model.feature
    - features/slash-command/run-model.feature
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/domain/run-settings.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/lib/scripted-model/script.ts
    - features/lib/scripted-model/extension.ts
    - features/step_definitions/model.steps.ts
key-decisions:
  - "A failed model switch keeps its target, and any level Pi set, in the open record, so the end of the run gives the session's model and level back if Pi took the target before it failed"
  - "The record keeps every model that typed starts of one run switched to, and gives back the model from before the first switch"
  - "The close returns the model it leaves current, and a start that the run start opens uses that model"
  - "The run record's start returns early for settings with no effort and no limit, so a model-only frontmatter changes nothing on the model's start paths"
requirements-completed: []
duration: 62min
completed: 2026-12-19
actuals:
  tokens: 20700
  tasks: 3
  commits: 3
plan_head_before: c5469dc92eab81724e541f0da8a7e16ac998657a
plan_head_after: d820cd67354f4d95b5a938aa27225ad6ebaa7df6
---

# Phase 07 Plan 01: Skill and command model tracer Summary

A typed skill whose frontmatter names a model that Pi can run now runs every model call of its run on that model. The name resolves through Pi's model registry (`haiku`, a full Claude id, or a `provider/id`). At the end of the run the session gets its model back, then its level. A skill that the model reads, and a command that the model runs, keep the session's model.

FMRUN-05 stays open: 07-07 marks it once the other plans of the phase land.

## Performance

- **Duration:** 62 min (2026-12-18T23:31:55Z to 2026-12-19T00:34Z)
- **Tasks:** 3 of 3
- **Files:** 21 changed

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 868ad914 | feat(skills): resolve a typed skill's model from Pi's registry |
| 2 (tracer) | e8f0f77f | feat(skills): run a typed skill's run on the model it names |
| 3 | d820cd67 | feat(skills): keep the session's model when the model starts a skill |

Every commit passed the hook's first-pass `npm run check:commit`.

## Accomplishments

- `domain/claude-model.ts` resolves a frontmatter `model` value against a snapshot of Pi's registry: `none`, a model, or `unavailable` (`unknown` or `no-key`). The candidates are ranked by the session's provider, then an exact mapped id, then the id's ending, then the session's region prefix, then registry order. The agents bridge reads the moved `aliasModel` and `fullModelId`, and its output does not change.
- `edge/run-model.ts` builds the snapshot from `ctx.model` and `ctx.modelRegistry` and returns the model of a typed start. A registry read that throws writes one debug line and gives no model.
- The typed skill alias keeps the resolved model as the target of its pending start. The fork branch passes none.
- The run record reads the session's model and level, switches to the target, then sets the effort clamped against the target. At the end of the run (`agent_settled`, or the close at the next `before_agent_start`) it switches back while the current model is one that it set, then sets the level: the level to restore while the level is still the one the record set, or else the level the user chose.
- One `OwnModelSwitches` mark per load, made in `index.ts`, holds each target while Pi switches. The record's `modelSelected` ignores a switch that the mark holds.
- The scripted model logs the `provider/id` of each call, and the new step compares the models of the last turn's calls.

## TDD and red records

- **Task 1:** I wrote the source before or beside its tests. The only red was "module not found" for the new test files, which is no behavioral red. The resolver's 52 cases and the run-model and alias cases were green at first run.
- **Task 2, "A typed skill with a model runs each model call of its run on that model" (red):** on the tree of Task 1, the step `Then the model calls run on these models:` failed. Calls 1 and 2 ran on `faux/faux-1`, and the expected model was `faux/claude-haiku-5-5`. It passes after Task 2.
- **Task 2, "A typed skill with a model and an effort that the model lacks runs at the nearest lower level of that model and gives the session its level back" (red):** the same step failed. Call 1 ran on `faux/faux-1`, and the expected model was `faux/claude-haiku-5-5`. It passes after Task 2.
- The record's unit cases for the switch were written beside the code, after the two red scenarios.

## Guard mutations

- **"The prompt after a typed skill with a model runs on the session's model":** it passed on the tree of Task 1, because nothing switched yet. Mutation: the close switches no model back (the `switchModel(record.switched.restoreModel)` call removed from `close`). Failing step: `Then the model calls run on these models:`. Call 3 ran on `faux/claude-haiku-5-5`, and the expected model was `faux/faux-1`. The file was put back from a saved copy.
- **"A skill that the model reads runs on the session's model whatever model its frontmatter names":** it passed on the tree of Task 2. Mutation: `started` in `edge/skill-read.ts` routed the model's start through the typed start with the resolved model (`expect` with `resolveRunModel(ctx, settings.model)`, then `messageStarted`). Failing step: `Then the model calls run on these models:`. Call 2 ran on `faux/claude-haiku-5-5`, and the expected model was `faux/faux-1`.
- **"A command that the model runs with run_plugin_command runs on the session's model whatever model its frontmatter names":** it passed on the tree of Task 2. Mutation: the same route at the start site of `edge/command-tool.ts`. Failing step: the same step, call 2 on `faux/claude-haiku-5-5`. Both edge files were put back from saved copies.

## Paths on which the session can stay on the skill's model

1. **A switch back that fails.** At the end of the run, `pi.setModel` can return false (the key went away) or throw. The record writes one debug line and still sets the level, but the session stays on the skill's model. It does not retry.
2. **`session_start` during or after a run.** `sessionStarted` drops the open record and heals only the level. A `/new`, `/resume`, `/fork`, or `/reload` during a run, or a restart after a killed Pi, gives no model back. Pi's session file ends with the skill's `model_change`, so a resumed session restores the skill's model. The crash heal and the other ends belong to 07-02.
3. **No session model at the end.** When `ctx.model` is undefined at `agent_settled`, nothing switches back. Pi always has a model during a run, so I expect this never to happen.
4. **A user who picks the skill's own model during the run.** The record cannot tell that pick from its own switch, so the end of the run switches the session back to the model from before the skill. This is the opposite of staying, and it overrides the user's pick. The model-left state of 07-02 covers it.

A run that the user aborts still ends with `agent_settled`, so it gives the model back.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] A failed switch keeps its target and Pi's level**
- **Found during:** Task 2
- **Issue:** Pi's `setModel` sets `agent.state.model` before it appends the session entry and the level, so it can throw after it took the target. A record that dropped the target on failure would leave the session on the skill's model.
- **Fix:** the target stays in the record after a failed switch, and a level that Pi changed is recorded as the level the record set. The end of the run then switches back and gives the level back. Unit case: "a switch that fails after Pi took the start's model still gives the model and level back".
- **Files:** run-record.ts, run-record.test.ts
- **Commit:** e8f0f77f

**2. [Rule 1 - Bug] A second typed start in one run gave back the first skill's model**
- **Found during:** Task 2
- **Issue:** with one stored target and one model to give back, a second typed start from the first skill's model would have recorded the first skill's model as the one to give back.
- **Fix:** the record keeps the list of models that it switched to and the model from before the first switch. A typed start after a user's pick starts a new list from the picked model.
- **Files:** run-record.ts, run-record.test.ts
- **Commit:** e8f0f77f

**3. [Rule 3 - Blocking] The close returns the model it leaves**
- **Found during:** Task 2
- **Issue:** `runStarting` opens unmatched pending starts after its close. The model from its context is the skill's model when the close switched back.
- **Fix:** `close` returns the current model after it runs, and `runStarting` starts unmatched entries on it.
- **Commit:** e8f0f77f

**4. [Plan shape] Existing tests changed for the new signatures and the early return**
- The record tests await the async `messageStarted`, `settle`, and `runStarting`, and create the record with a mark. The test "a later start with no effort keeps the level the user chose since the record set one" now starts `{ effort: undefined, limits: ["Write"] }`, because Task 3's early return makes empty settings change nothing (commit d820cd67).
- The edge test record's async steps reject instead of throwing, and three NFR-2 titles say "rejects". The `agent_settled` cases read `ctx.model` from a strict mock.
- The skill-alias tests pass an explicit `undefined` target to `record.expect`, because the strict mock counts arguments (commit 868ad914).

## Questionable decisions

- A failed switch still appends an open entry and, at the end of the run, a closed entry, even when nothing changed.
- After switching back, the record always sets the level, even when the level is the same. Pi resets the level at each switch, so the set is needed in general. It costs one extra level change per run.
- A typed start whose target is the session's own model runs as a plain start (R3), so no switch and no level reset happen.
- A typed fork skill with a model does not switch the session. The fork branch passes no target, and forks are a later plan's work.
- A pending typed start that no user message matched, which `runStarting` opens, never switches the model.
- The debug line for a refused switch says "no configured key", because Pi's extension binding returns false only when auth is missing.
- `resolveRunModel` drops an `unavailable` choice silently. 07-04 adds the warning.

## Known Stubs

None. The missing warning for an unavailable model is 07-04's planned work, not a stub.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- `createRunRecord(pi, { env, child, ownSwitches })` now requires the mark, and its port includes `setModel`. `messageStarted`, `settle(model)`, and `runStarting` return promises. `modelSelected(model)` takes the event's model. `expect(text, settings, target?)` takes the typed start's target.
- `index.ts` makes `ownModelSwitches` once per load. 07-03 passes the same object to the hooks bridge.
- The scripted model's `ModelCall` has a `model` field (`provider/id`), and `features/skill/run-model.feature` and `features/slash-command/run-model.feature` exist for later scenarios.
- No test wording depends on the Node version (Node v26.15.1 here).
- The deferred `[1m]` agents fix stays deferred.

## Self-Check: PASSED

- All created files exist on disk.
- Commits 868ad914, e8f0f77f, and d820cd67 are ancestors of HEAD.
