---
phase: 07-skill-and-command-model
plan: 05
subsystem: skills
tags: [model, fork, pi-subagents, skills, commands, run-settings]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-01: resolveClaudeModel and resolveRunModel; 07-02: the typed command's target; 07-03: the own-switch mark; 07-04: the D-RG7-03 warning of resolveRunModel and the subject of each typed start"
  - phase: 06-forked-skills
    provides: "the fork runner (createForkRunner, ForkStart, childDefinition), runTypedFork and its inline callback, the launch stand-in"
provides:
  - "ModelRef (provider, id), exported from domain/claude-model.ts"
  - "the optional model of ForkStart; childDefinition names it as `<provider>/<id>` over the agent's own model, in both lanes"
  - "the model resolved once per start at the four fork start points: the typed skill, the typed command, the model's skill read, and run_plugin_command"
  - "the target of a typed fork's inline end: the same resolved model, through record.expect"
  - "the model of each background launch in the launch stand-in's log"
  - "the steps `pi runs with the scripted model, the extra model {string}, and these companions:`, `pi runs with the scripted model, the extra model {string}, and a stand-in for pi-subagents' launches`, and `the stand-in received one background launch on the model {string}`"
affects: [07-06, 07-07]
tech-stack:
  added: []
  patterns:
    - "Each start resolves its model once, before the fork branch, and passes the same value to the fork start and to the inline end"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/claude-model.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - test/orchestrators/fork/run-fork.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/command-invocation.test.ts
    - test/edge/skill-read.test.ts
    - test/edge/command-tool.test.ts
    - features/lib/subagent-launch-stand-in.ts
    - features/step_definitions/companion.steps.ts
    - features/step_definitions/skill/fork.steps.ts
    - features/skill/run-model.feature
    - features/slash-command/run-model.feature
key-decisions:
  - "A fork's child definition names the start's resolved model as `<provider>/<id>`, over the plugin agent's own model, in the waiting and the background lane (D-RG7-06)"
  - "A typed start resolves its model once, before the fork branch; a typed fork that ends in the session starts on the same model through record.expect (R9, R12)"
  - "A fork that the model starts resolves the model once with the subject of the fork's inline notice and never switches the session's model; its inline end starts the settings on the session's model (R7, R9)"
  - "The private ModelKey interface of domain/claude-model.ts became the exported ModelRef, so the module holds one interface of that shape"
requirements-completed: []
duration: 48min
completed: 2026-12-19
actuals:
  tokens: 17000
  tasks: 2
  commits: 2
plan_head_before: 0f88ab835c02b30485cb3fc67f0ff52f2a0edab0
plan_head_after: a9a609f93669368d44dc8b3281414632daded3e5
---

# Phase 07 Plan 05: A fork runs on the skill's model Summary

A skill or command that forks now runs its child on the model its frontmatter names, at all four start points: a typed skill, a typed command, the model's read of a skill, and `run_plugin_command`. The child's runtime agent definition names the model as `<provider>/<id>`, in both lanes, and the session keeps its own model while the child runs. A typed fork that ends in the session runs there on the model and gives the session its model back. A fork that the model starts never moves the session's model.

FMRUN-05 stays open: 07-07 marks it once the other plans of the phase land.

## Performance

- **Duration:** 48 min (2026-12-19T03:53:39Z to 2026-12-19T04:41Z)
- **Tasks:** 2 of 2
- **Files:** 16 changed (none created)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 1c946ebf | feat(skills): run a typed fork's child on the skill's model |
| 2 | a9a609f9 | feat(skills): run a model-started fork's child on the skill's model |

Both commits passed the hook's first-pass `npm run check:commit`. Each stages shared test support (`features/step_definitions/`, `features/lib/`), so the hook ran every pair. No commit was amended.

## Accomplishments

- **ModelRef.** `domain/claude-model.ts` exports `ModelRef` (`readonly provider`, `readonly id`), and `resolveClaudeModel<M extends ModelRef>` names it. Its first importer is `run-fork.ts`, in the same commit.
- **The fork's model.** `ForkStart` has the optional `model: ModelRef | undefined`. `childDefinition(definition, start, thinking, withEntry)` sets `model: "<provider>/<id>"` over the definition's own when the start has one, for the waiting and the background lane. With no model, the plugin agent's own `model` stays, or none.
- **Typed starts.** `edge/skill-aliases.ts` and `edge/command-invocation.ts` call `resolveRunModel` once, before the fork branch. The fork start carries the result, and the inline callback that `runTypedFork` runs at an `inline` or `refused` end is `() => inline(model)`, so `record.expect` gets the same target. A value that cannot run warns once (07-04's warning) and gives the fork no model.
- **Starts by the model.** `edge/skill-read.ts` (`forkedRead`) and `edge/command-tool.ts` (`forked`) build the fork's subject once and resolve the model with it before `forks.run`. The inline end runs as before: `record.start(settings, ctx.model)`, with no target, because the record port of these two handlers is `Pick<RunRecord, "start">`. A read or a call that does not fork never reaches the resolve.
- **Harness.** The launch stand-in keeps the model of each registered definition by agent name and writes it with each spawn it logs (none when the definition names no model). Three new steps (see `provides`).

## What the child runs on (pi-subagents 0.89.2, read from the source)

Read from `node_modules/.cache/optional-peers/node_modules/pi-subagents/bundle/` (`chunk-SWGB2P5J.js`, `chunk-LWH7IGI3.js`, `chunk-76WVWEFE.js`):

- `registerRuntimeAgent` copies the definition's `model` string into the agent config as it is.
- At a launch, `mergeRuntimeAgents` applies `applyRuntimeAgentSettings` to the runtime agents: `applySubagentDefaultModel` gives an agent that has **no** `model` the `subagents.defaultModel` of the project or user settings; an agent with a `model` keeps it. `agentOverrides` keyed by the agent's name apply too, but a fork's agent name carries its request id (`<claude name>-fork-<8 hex>`), so a user cannot name it ahead of time.
- The child's model is `resolveEffectiveSubagentModel(params.model, agent.model, parentModel, availableModels, ...)`. The fork sends no `model` param, so the agent's `model` decides. A `<provider>/<id>` that the registry lists with a key resolves to itself. An agent with no model, and no default, inherits the parent's current model (`${provider}/${id}`).
- A model that pi-subagents cannot find among the available models: with the source `inherited` (no explicit param), `resolveSubagentModelOverride` returns the raw value, and the launch goes on with it. This extension never sends such a value: the edge sends only a model that Pi's registry holds with a key (T-07-18).

So the real behavior for 07-07 to document: when the skill's `model` cannot run, the fork's definition names no model of the skill's, and the child runs on the plugin agent's own `model` if the fork's `agent` names a plugin agent that sets one, else on pi-subagents' `subagents.defaultModel` if the user set one, else on the session's model. The warning's header still says "runs on this session's model" (see "Questionable decisions").

## Once per start (R12)

- Typed skill and typed command: one `resolveRunModel(` call each (grep count 1), before the fork branch, so a fork that falls back inline does not resolve or warn again. A unit case per handler pins the registry reads with `.times(1)`.
- Skill read and `run_plugin_command`: one call each (grep count 1), only in the fork path. The unit cases "a read of a skill that does not fork with a model pi does not have reads no registry and warns nothing" and the `run_plugin_command` twin use a strict context that fails on any registry read.
- A typed fork whose model cannot run and that ends inline reports two notices: the model warning and the fork's inline notice. Each is one notice; the unit cases pin both entries.

## TDD and red records

- **Task 1, "A typed skill that forks with a model runs its child on that model and keeps the session's model" (red):** with the new Given only, on the sources of HEAD 0f88ab83, the step `Then the model calls run on these models:` failed: call 1 ran on `faux/faux-1`, and the expected model was `faux/claude-haiku-5-5`.
- **Task 1, "A typed skill with a model that forks without pi-subagents runs in the session on that model and gives the session its model back" (red):** the same step failed the same way (call 1 on `faux/faux-1`).
- **Task 1, "A typed command that forks with a model runs its child on that model and keeps the session's model" (red):** the same step failed the same way (call 1 on `faux/faux-1`).
- **Task 2, "The model's read of a skill that forks with a model runs its child on that model and keeps the session's model" (red):** on the tree of Task 1 (the Task 2 sources and harness put back to HEAD 1c946ebf), `Then the model calls run on these models:` failed: call 2, the child's, ran on `faux/faux-1`, and the expected model was `faux/claude-haiku-5-5`.
- **Task 2, "The model's run_plugin_command call for a command that forks with a model pi does not have runs its child on the session's model and warns once" (red):** on the same tree, `Then the turn reports this warning diagnostic:` failed: the turn reported `[]`.
- **Task 2, "A typed skill that forks in the background with a model launches its child on that model":** on the same tree, its Given and Then were undefined (`1 undefined`, 2 undefined steps). With the harness on the sources of Task 1 it passed at once, because Task 1 already gives the background lane the model. It is a guard (mutation below).
- In Task 2, I drafted the source edits before the scenarios ran. I proved red by putting the two edge files and the two harness files back to HEAD from git, running the three scenarios, and restoring my copies.
- The unit cases were written after each task's red scenarios.

## Guard mutations

Each mutation was applied, run, and reverted from a saved copy (checked with `cmp` or `git diff --quiet`).

- **The background scenario.** Mutation in `orchestrators/fork/run-fork.ts`: the background lane builds its definition from `{ ...start, model: undefined }`. Failing step: `Then the stand-in received one background launch on the model "faux/claude-haiku-5-5"`; the stand-in received `[undefined]`.
- **Unit cases, run-fork.** `childDefinition` names `start.model.id` alone: three of the four new cases fail (both lanes and the plugin agent case).
- **Unit cases, typed handlers.** The fork branch passes `inline` in place of `() => inline(model)`: the inline-end case fails in `skill-aliases.test.ts` and in `command-invocation.test.ts`. The fork start without `model`: the new fork cases and the existing fork cases fail.
- **Unit cases, starts by the model.** The fork start without `model` in `skill-read.ts` and `command-tool.ts`: 11 and 8 cases fail.
- Every scenario of `features/skill/fork.feature` and `features/slash-command/fork.feature` still passes unchanged, and so do the 07-01 scenarios that pin a read and a `run_plugin_command` call without a fork on the session's model.

## Verification

- Task 1 `<verify>`: the three owner tests (run-fork 118 pass; skill-aliases and command-invocation 69 pass), direct coverage of run-fork, skill-aliases, command-invocation, and claude-model (exit 0), the four literal greps, `npm run typecheck`, `npm run fallow`, `npm run check:features`, the three anchored runs `1 scenario (1 passed)`, and the four features under the adapter profile (50 scenarios, 50 passed).
- Task 2 `<verify>`: the two owner tests (64 pass), direct coverage of skill-read and command-tool (exit 0), the three literal greps, `npm run check:features`, the three anchored runs `1 scenario (1 passed)`, and the four features under the adapter profile (53 scenarios, 53 passed). `npm run typecheck` and `npm run fallow` also passed.
- Literal grep counts: `start.model` in `run-fork.ts` 1 (EXPECT >= 1); `resolveRunModel(` 1 in each of the four edge files (EXPECT == 1); `export interface ModelRef` 1; `model` in the stand-in 5 (EXPECT >= 1).

## Paths on which the session can stay on the skill's model

This plan adds no new path:

- A typed fork that ends in the session starts through `record.expect`, the same path as a typed start that does not fork. Its open paths are those of 07-01 and 07-02: a switch back that fails, a crash heal whose model cannot run or whose switch fails, a crash between a second typed start's entry and its switch, and no session model at the end.
- A typed fork that ends with a result, a launch, or a shutdown never calls `record.expect`, so the session never switches.
- A fork that the model starts never switches: its handlers hold only `record.start`.
- In a pi-subagents child, a typed fork ends `inline` or `refused` and starts on the model in the child's own session, through the child's own run record. That is the child's session, not the main one.

The main session's model never changes while a child runs: no new switch was added, and the only switch on these paths is the record's guarded `switchModel` of a typed inline end, which holds the own-switch mark (07-03).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Shape] ModelKey became the exported ModelRef**
- **Found during:** Task 1
- **Issue:** `domain/claude-model.ts` held a private `ModelKey` interface of the same shape as the plan's `ModelRef`.
- **Fix:** renamed it to `ModelRef`, exported it with a doc line, and pointed `resolveClaudeModel`'s constraint at it, so the module has one interface of that shape.
- **Commit:** 1c946ebf

**2. [Plan shape] The inline callback wraps the target**
- `runTypedFork` takes `inline: () => InputEventResult`, so each typed handler passes `() => inline(model)`. `edge/fork-output.ts` did not change.

**3. [Rule 3 - Blocking] The background scenario compares its turn**
- **Found during:** Task 2
- **Issue:** the world's After hook fails a scenario whose last turn no step compared, and `the stand-in received one background launch on the model {string}` reads only the launch log.
- **Fix:** the scenario also has `Then the turn calls no model and posts one fork result message with this content:`, as its template does.
- **Files:** features/skill/run-model.feature
- **Commit:** a9a609f9

**4. [Plan shape] Existing fork tests carry `model: undefined`**
- The handlers pass `model` always, so the fork start has the key with `undefined` when no model resolves. `FORK_START`, `REVIEW_START`, `forkStart`, and `deployStart` in the four edge tests gained `model: undefined`; `forkStart` and `deployStart` take the settings and model of a case.

**5. [Plan shape] Wording the plan left open**
- The typed command scenario's script replies `The parser is fine.`.
- The plan named no subject for the model's read; the warning uses the fork notice's subject: `The skill demo:greet runs on this session's model.` for a read (the Claude name, no `/skill:` prefix), and `The command /demo:review runs on this session's model.` for `run_plugin_command`.

**6. [Plan shape] The run record keeps its private ModelRef**
- `orchestrators/run-settings/run-record.ts` still holds its own private `ModelRef`. Pointing it at the export needs an import and the removal of the interface, more than one line, so I left it.

## Questionable decisions

- The warning's header says that the start "runs on this session's model" also for a fork whose plugin agent sets a model of its own, or when pi-subagents has a `subagents.defaultModel`. There the child runs on that model (see "What the child runs on"). `07-CONTEXT.md` fixes the text, so I kept it.
- The warning of a fork that the model starts by reading a skill names the skill by its Claude name, without the `/skill:` prefix: `The skill demo:greet runs on this session's model.` This is the name the fork's inline notice of the same read already shows. A `run_plugin_command` call shows `/demo:review`, the typed form the tool builds.
- A typed fork whose model cannot run and that ends in the session reports two warnings: the model warning, then the fork's inline notice. Each says something different, and each comes once.
- A typed fork resolves its model before it knows whether pi-subagents answers. A fork that then ends with a shutdown has still shown the model warning.
- A fork that the model starts and that ends in the session runs on the session's model, not the skill's (R7, R9). Claude Code would run that body on the skill's model in its own turn; Pi has no per-tool-call model, and the plan fixes this.
- `ForkStart.model` is a `ModelRef`; the edge passes Pi's model object, so the runner reads only its provider and id.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- 07-06: the fork's definition already names the model in the background lane; the stand-in's log proves it (`the stand-in received one background launch on the model {string}`). A real background child resolves the model through pi-subagents' `resolveEffectiveSubagentModel`, and the faux extra model must be registered with a key in the child's Pi as well, or the child keeps the raw `<provider>/<id>`.
- 07-07: document the real child model when the skill's model cannot run (plugin agent model, then `subagents.defaultModel`, then the session's model) beside the warning's text.
- The step `pi runs with the scripted model, the extra model {string}, and these companions:` exists for later scenarios.
- No test wording depends on the Node version (Node v26.15.1 here).

## Self-Check: PASSED

- Commits 1c946ebf and a9a609f9 are ancestors of HEAD.
- `domain/claude-model.ts`, `orchestrators/fork/run-fork.ts`, and `features/lib/subagent-launch-stand-in.ts` exist.
- No commit of this plan deletes a file.
