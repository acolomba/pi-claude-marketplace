---
phase: 07-skill-and-command-model
plan: 02
subsystem: skills
tags: [model, run-settings, skills, commands, session-heal, pi-model-registry]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-01: the run record's typed start on a model, the switch back at the end of the run, the own-switch mark, and resolveRunModel"
  - phase: 05-skill-effort-and-tool-limits
    provides: "the run record, its claude-run-settings session entry, and the level heal at session_start"
provides:
  - "the run record's model-left state: a model switch that the mark does not hold, after a typed start switched the model, keeps the user's pick at the end of the run"
  - "the model to restore is the model the session had when the record opened, kept across later typed starts"
  - "the optional restoreModel and model of the open claude-run-settings entry, and the model heal of sessionStarted(branch, model, lookup)"
  - "the typed start of a typed /<plugin>:<command> with a model (edge/command-invocation.ts)"
  - "the typed start of a pending start that runStarting opens"
  - "the restart kind continue-after-crash-keeping-model and its step; the steps `pi's model is {string}`, the two-pick mid-run step, and the rewriter Given; features/lib/input-rewriter.ts"
affects: [07-03, 07-04, 07-05, 07-07]
tech-stack:
  added: []
  patterns:
    - "Every open run settings entry goes through one builder, which adds the two models while a typed start's switch holds and the user picked no model since"
    - "A pending start starts through one helper that returns the model the session is on after it, so starts that runStarting opens chain their models"
key-files:
  created:
    - features/lib/input-rewriter.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - test/orchestrators/run-settings/run-record.test.ts
    - test/orchestrators/run-settings/run-entry.test.ts
    - test/edge/run-settings.test.ts
    - test/edge/command-invocation.test.ts
    - features/support/world.ts
    - features/step_definitions/session.steps.ts
    - features/step_definitions/model.steps.ts
    - features/skill/run-model.feature
    - features/slash-command/run-model.feature
key-decisions:
  - "A model switch that the own-switch mark does not hold, during a run whose typed start switched the model, is the user's pick, also when it picks the skill's model back; the end of the run then switches no model and gives the level back by the Phase 5 rule"
  - "The model to restore is the model the session had when the run's record opened, so a later typed start after a user's pick returns to the model from before the run"
  - "An open entry written after a user's pick names no model, so a crash heal keeps the pick"
  - "The crash heal switches only when the entry's model is still the session's model and Pi's registry holds the model to restore with a key; it reads the level before the switch and sets it after"
  - "A pending typed start that runStarting opens switches the model at before_agent_start; Pi applies that switch to the run's first request (assumption A2 holds)"
requirements-completed: []
duration: 47min
completed: 2026-12-19
actuals:
  tokens: 21200
  tasks: 3
  commits: 3
plan_head_before: c5be34452aed8c3ecff16c4654e0a2649d659a27
plan_head_after: 9d35d06379330ad8de90cd06a4b673567438e99e
---

# Phase 07 Plan 02: Skill and command model return Summary

Every end of a run with a model now gives the session its model back, and the user's own pick stays. A Pi killed during the run heals the model, then the level, at the next `session_start`. A typed command with a model, and a typed skill whose line another extension rewrote, run on their model.

FMRUN-05 stays open: 07-07 marks it once the other plans of the phase land.

## Performance

- **Duration:** 47 min (2026-12-19T00:56:43Z to 2026-12-19T01:44Z)
- **Tasks:** 3 of 3
- **Files:** 14 changed (1 created)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 117f0082 | feat(skills): keep the model a user picks during a skill's run |
| 2 | e71e126a | feat(skills): give a session its model back after a killed run |
| 3 | 9d35d063 | feat(skills): run a typed command and a rewritten skill on their model |

Each commit passed the hook's first-pass `npm run check:commit`. The first try of the Task 2 commit failed in the hook on a fallow `private-type-leak` (the `RunRecord` signature named the private `ModelRef`); the signature now spells the object type out, and the second try passed. No commit was amended.

## Accomplishments

- **Model-left state.** `modelSelected` marks the record as left for a switch that the mark does not hold while a typed start's switch holds. The close then switches no model. A later typed start clears the mark.
- **Kept model to restore.** The record keeps the model it found when it opened (`opened`), from whichever start opened it, and every typed start of the run gives back that model.
- **Entry models.** `run-entry.ts` accepts optional `restoreModel` and `model`, each `{ provider, id }` with `additionalProperties: false`. One builder, `openEntry`, adds them to every open entry while the switch holds and the user picked no model. The typed start's first entry comes before the switch.
- **Crash heal.** `sessionStarted(branch, model, lookup)` is async. It reads the level, switches back through the guarded switch when the last entry is open, names both models, and its `model` is the session's model. Then it sets the level (the level to restore while the level is still the one the run set, else the level it read) and appends the closed entry. A model to restore that the lookup does not find writes one debug line and heals only the level.
- **Edge heal.** The `session_start` handler awaits the heal in its try/catch. Its lookup is `keyedModel`: `ctx.modelRegistry.find`, then `hasConfiguredAuth`.
- **Typed command.** `edge/command-invocation.ts` resolves `resolveRunModel(ctx, settings?.model)` for a command that does not fork and passes the target to `record.expect`. The fork's inline end passes none.
- **Typed start of `runStarting`.** An unmatched pending start with a target runs the typed start. Each later unmatched start reads the model that the one before it left.
- **Harness.** The restart kind `continue-after-crash-keeping-model` and its step, the Then `pi's model is {string}`, the When `the user prompts {string} and switches the model to {string}, then to {string}, once the running tool has created {string}`, and `features/lib/input-rewriter.ts` with the Given that loads it after the extension.

## Pi facts read from the source (1.9.1)

- `AgentSession.bindExtensions` binds the actions (so `pi.setModel` works), then awaits `emit(session_start)`, then the resources. The heal is done before the first prompt.
- `buildSessionContext` restores the model of the session's last `model_change` when it has a key (`sdk.js`), so a crash during a typed skill resumes on the skill's model.
- `setModel` sets the model, appends `model_change`, sets the level from `_getThinkingLevelForModelSwitch`, then emits `model_select`. The extension action returns false only when the provider has no key.
- `_emitModelSelect` emits nothing when the new model equals the old one. So a user's pick of the model the session is already on is not seen (see "Questionable decisions").

## TDD and red records

- **Task 1, "A user who picks another model and then the skill's model during the run of the skill keeps the skill's model after the run" (red, added):** on the tree of 07-01, the step `Then pi's model is "faux/claude-haiku-5-5"` failed: the model was `faux/faux-1`. It passes after Task 1. This scenario replaces the plan's red (see Deviations).
- **Task 1, "A second typed skill with a model during the run of the first gives the session the model from before the first":** the plan expected it red. It passed on the tree of 07-01, because 07-01 already keeps the first model to restore. It is a guard (mutation below).
- **Task 2, "A skill's model does not outlive a pi process killed during the run of the skill" (red):** before the change, the step `Then pi's model is "faux/faux-1"` failed: the model was `faux/claude-haiku-5-5`. It passes after Task 2. The restart sends no model after the start (`keepSessionModel`).
- **Task 3, "A typed command with a model runs each model call of its run on that model" (red):** on the sources of HEAD e71e126a, the step `Then the model calls run on these models:` failed: calls 1 and 2 ran on `faux/faux-1`.
- **Task 3, "A typed skill whose line another extension rewrites still runs its model calls on the skill's model" (red):** on the same sources, the same step failed: call 1 ran on `faux/faux-1`. It passes after Task 3 with call 1 on `faux/claude-haiku-5-5`. **Assumption A2 holds:** Pi applies a switch made in `before_agent_start` to the run's first request.
- In Task 3, I drafted the source edits before the scenarios ran. I proved red by putting the two source files back to HEAD from git, running both scenarios, and restoring my copies.
- The unit cases were written next to the code, after each red scenario.

## Guard mutations

Each mutation was applied to the task's code, run with one anchored scenario, and reverted from a saved copy (checked with `cmp`).

- **"A second typed skill with a model during the run of the first gives the session the model from before the first":** mutation: each typed start sets `record.switched = { restoreModel: current, models: [target] }`. Failing step: `Then pi's model is "faux/faux-1"`. The model was `faux/claude-haiku-5-5`.
- **"A model that the user picks during the run of a skill with a model stays after the run":** mutation: the close switches back whenever the record switched (`if (record.switched !== undefined)`). Failing step: `Then pi's model is "faux/claude-opus-5-5"`. The model was `faux/faux-1`.
- **"A level that the user chooses during the run of a skill with a model stays after the run on the session's model":** mutation: the close always sets `record.restore`. Failing step: `Then pi's thinking level is "low"`. The level was `medium`.
- **"The model comes back after the user stops the run of a skill with a model with Escape":** mutation in `edge/run-settings.ts`: the `agent_settled` handler returns when `event.aborted`. Failing step: `Then pi's model is "faux/faux-1"`. The model was `faux/claude-haiku-5-5`.
- **"A skill's model does not outlive a run that fails":** mutation in `edge/run-settings.ts`: the `agent_settled` handler returns when the branch's last entry is an assistant message with `stopReason: "error"`. Failing step: `Then pi's model is "faux/faux-1"`. The model was `faux/claude-haiku-5-5`.

## Behaviors with no scenario

- **A `/new` during a run.** A new session starts on Pi's startup model, so a scenario cannot tell the return apart. The unit case "a run that a new session aborts gives the session's model back at its end, and the new session heals nothing" is the only proof.

## Paths on which the session can stay on the skill's model

1. **A switch back that fails** (open from 07-01). At the end of the run, `pi.setModel` returns false (the key went away) or throws. The record writes one debug line, sets the level, and does not retry.
2. **A crash heal whose model to restore cannot run.** Pi's registry no longer holds the model, or holds it with no key. The heal writes one debug line and heals only the level (T-07-09, by design).
3. **A crash heal whose switch fails.** `setModel` rejects at `session_start`. One debug line, and the level heal still runs (unit case "a heal whose switch Pi rejects still heals the level").
4. **A crash between a second typed start's entry and its switch (new).** The second start appends an entry that names its own target before it switches. If Pi dies after that append and before the switch, the session is still on the first skill's model, the entry names the second, and the heal switches nothing. The window is one awaited `setModel`.
5. **No session model at the end** (from 07-01). `ctx.model` is undefined at `agent_settled`. Pi always has a model during a run.
6. **An earlier release reads an entry with the new fields** (T-07-10, accepted). Its schema rejects the entry, so it heals nothing.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Plan red already green] The plan's Task 1 red scenario was a guard on the tree of 07-01**
- **Found during:** Task 1
- **Issue:** 07-01 already keeps the model from before the first switch across a second typed start (its deviation 2), so "A second typed skill ..." passed before Task 1.
- **Fix:** kept it as a guard with a mutation. I added a red scenario for Task 1's own change, a pick away and back to the skill's model. A pick of the model that Pi already holds cannot be seen (Pi emits no `model_select`), so the step makes two picks. It needed the new When step with two switches.
- **Files:** features/skill/run-model.feature, features/step_definitions/model.steps.ts
- **Commit:** 117f0082

**2. [Rule 2 - Missing critical functionality] An entry after a user's pick names no model**
- **Found during:** Task 2
- **Issue:** with the models on every open entry, a crash after the user picked away from the skill's model and back would heal the model back, against the prohibition "Never switch the model back after the user picked another model during the run".
- **Fix:** `modelSelected` appends an open entry without the models when it marks the record as left. Unit case "a pick after a typed start appends an open entry that names no model".
- **Files:** run-record.ts, run-record.test.ts
- **Commit:** e71e126a

**3. [Rule 1 - Shape] The record's code differs from the plan's words**
- The record keeps `switched: { restoreModel, models }` from 07-01 (newest model first) and adds `opened` and `modelLeft`. The plan's single "record's `model`" is the newest switched model. The close switches back while the current model is any model the run switched to, as 07-01 does.
- The heal sets the level after a switch even when the level is not the one the run set, because Pi resets the level at every switch. It sets the level it read first.
- `runStarting` chains the models of the unmatched starts through `startPending`, which returns the model after each start. A no-await-in-loop disable names the reason (D-RG5-01).

**4. [Plan shape] Existing tests changed for the new behavior and signatures**
- "a typed start after the user picked a model in the run gives back the picked model" became "... gives back the model from before the run" (the plan's rule).
- The typed start tests expect the entry models. The `sessionStarted` tests pass the model and a lookup that may not be called. The edge test's `session_start` cases await, and the NFR-2 one says "rejects".
- The command-invocation `record.expect` expectations pass an explicit `undefined` target, because the strict mock counts arguments.

## Questionable decisions

- A model the user picks before any typed start of the run is lost when a later typed start of the same run switches: the end of the run returns to the model the record opened on. The plan's rule ("whatever start opened it") says so. 07-01 returned to the picked model.
- A user's pick of the model the session is already on is not seen: Pi 1.9.1 emits no `model_select` for it (`_emitModelSelect`). So "pick the skill's model while on it" still ends with a switch back. Only a pick away and back counts. This is a Pi limit; nothing is asked of Pi (D-RG-02).
- The heal's debug line is "model heal skipped: no model to restore with a key". It does not tell a missing model from a missing key.
- The open entry names only the newest model the run switched to. The heal compares it with the session's model, so path 4 above stays.
- The schema accepts an entry with only one of the two models. Such an entry heals the level only.
- The fork's inline end of a typed command passes no target in this plan (07-05 adds it).
- In this tree the heal's switch still runs the `PostModelSwitch` hooks; 07-03 removes that.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- `sessionStarted(branch, model, lookup)` is async, and `lookup` takes `{ provider, id }` and returns a model only when it has a key.
- `typedStart` returns the model that the session is on after it, and the private `startPending` runs any pending start.
- The open entry's models come from `openEntry`. Any new open entry must go through it.
- 07-03: the heal's switch, the typed start, and the switch back all go through `switchModel`, which holds the target in the mark. The hooks bridge can skip them by the same mark.
- 07-05: the fork's inline end of a typed command calls `inline()` with no target. Pass the resolved model there for R9.
- No test wording depends on the Node version (Node v26.15.1 here).

## Self-Check: PASSED

- features/lib/input-rewriter.ts exists.
- Commits 117f0082, e71e126a, and 9d35d063 are ancestors of HEAD.
