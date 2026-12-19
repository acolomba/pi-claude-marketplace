---
phase: 07-skill-and-command-model
plan: 06
subsystem: skills
tags: [model, fork, pi-subagents, skills, cucumber, real-child]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-05: the fork's definition names the start's model as `<provider>/<id>` in both lanes"
  - phase: 06-forked-skills
    provides: "the real child fixture's `runRealFork` and the real-fork When step"
provides:
  - "the proof-path line `**Real child proof:** scenario` of 07-VALIDATION.md"
  - "the real child fixture's second model `claude-haiku-5-5` under the provider `pg3-loopback`; both declared models accepted, any other answered with HTTP 400"
  - "`providerRequests` of `RealForkObservation`: the requester (`main pi` or `fork child`, by the fork's marker) and the model of each provider request"
  - "the step `the provider requests of the real fork name these models:`"
  - "the `@mcp` scenario `A typed skill that forks in the background with a model runs its real child on that model`"
affects: [07-07]
tech-stack:
  added: []
  patterns:
    - "A real fork's provider requests are told apart by the fork skill's marker, which the fixture appends to the skill body"
key-files:
  created: []
  modified:
    - .planning/phases/07-skill-and-command-model/07-VALIDATION.md
    - features/lib/real-subagent-child.ts
    - features/step_definitions/skill/fork.steps.ts
    - features/skill/run-model.feature
key-decisions:
  - "The real background child is proven by a scenario (path `scenario`): pi-subagents 0.89.2 runs a background child on the model that its agent definition names, and the fixture takes the second model through a change to the fixture alone (D-RG7-06)"
requirements-completed: []
duration: 15min
completed: 2026-12-19
actuals:
  tokens: 6000
  tasks: 2
  commits: 2
plan_head_before: 05ab4bf45b7ce992f9592481d658d70d16bd87cc
plan_head_after: 4d8612c23084b064b4c2776414524de40f028ddb
---

# Phase 07 Plan 06: A real background fork runs on the skill's model Summary

A typed skill with `model: haiku` that forks in the background now has a scenario with a real pi-subagents background child. The child's provider requests name `claude-haiku-5-5`, and the main Pi's requests name `scripted`. The real child fixture declares the second model and still refuses any other model.

FMRUN-05 stays open: 07-07 marks it.

## Performance

- **Duration:** about 15 min (2026-12-19T05:06:07Z to 2026-12-19T05:21:10Z)
- **Tasks:** 2 of 2
- **Files:** 4 changed (none created)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | a971de38 | docs(skills): choose the real child proof of a background fork's model |
| 2 | 4d8612c2 | test(skills): run a real background fork's child on the skill's model |

The Task 2 commit stages `features/lib/` and `features/step_definitions/`, so the hook ran every pair. Its first-pass `npm run check:commit` passed. No commit was amended.

## Real child proof

**Path: `scenario`.** Task 1 chose it from the code, and the Task 2 run confirmed it.

### What carries the definition's model to a background child (assumption A4)

Read in `node_modules/.cache/optional-peers/node_modules/pi-subagents/` (0.89.2). The bundle loads `src/runs/background/async-execution.js` at run time (`bundle/chunk-76WVWEFE.js:1616` builds a `require` from that path), so the `src/` files are the code that runs.

- `src/runs/background/async-execution.js:1748-1754`: `resolveModelOrigin` with `agentModel: agentConfig.model` and no `modelOverride` (the fork sends none). `src/runs/shared/model-resolution.js:357-371`: an agent with a model is not `inherited`, so the origin is `configured`.
- `async-execution.js:1757-1759`: with origin `configured`, `primaryModel = resolveSubagentModelOverride(params.modelOverride ?? agentConfig.model, ...)` with `source: "inherited"`. `model-resolution.js:326-349`: that resolves `pg3-loopback/claude-haiku-5-5` through `resolveSubagentModelCandidate`, and passes a value that the registry does not know through unchanged.
- `async-execution.js:1818-1830`: `resolveModelSelection(primaryModel, ...)` with origin `configured` (`model-resolution.js:372-389`) gives `selectedModel`.
- `async-execution.js:1850`, `1864`, and `1904`: `selectedModel` goes into the tool plan, the launch binding, and the step as `model`.
- `src/runs/background/subagent-runner.js:773` and `805`: the runner takes `step.model` as the attempt's `candidate`.
- `src/runs/shared/child-session.js:543-552`: the child resolves `launch.model` with `pi.resolveCliModel({ cliModel, modelRuntime })`, throws on a resolve error, and creates its session on that model.

The child resolves the model in its own Pi, which reads the user's `models.json`. So the second model must be declared there with a key, which the fixture's `writePiConfiguration` does for every Pi of the run.

### Why a change to the fixture alone can take the second model

In `features/lib/real-subagent-child.ts` before this plan: the provider had one model (`MODEL = "scripted"`, line 132), `startProvider` refused any other with 400 (lines 508-512) and answered with `MODEL` (line 520), `writePiConfiguration` declared `models: [{ id: MODEL }]` (line 683), and `observeMain` asserted that the set of request models was exactly `[MODEL]` (lines 1152-1156). Each of these is in the fixture. No extension file, Pi, or pi-subagents change was needed.

### The change

- `MODELS = [MODEL, EXTRA_MODEL]` with `EXTRA_MODEL = "claude-haiku-5-5"`. `scripted` stays the default model in `settings.json`, and `installPlugin` still sets it.
- `startProvider` answers a model outside `MODELS` with 400 and answers every other request with the request's own model (T-07-21).
- `writePiConfiguration` declares both models under `pg3-loopback`.
- `observeMain` asserts that no request names a model outside `MODELS`.
- `runRealFork` returns `providerRequests`: for each request, `fork child` when its marker is a fork skill's marker, else `main pi`, with its model.
- `fork.steps.ts`: the Then `the provider requests of the real fork name these models:` compares the distinct pairs, sorted by requester and then by model, and marks the turn compared, like `the model calls run on these models:`.
- `features/skill/run-model.feature`: the `@mcp` scenario, placed after the stand-in background scenario of 07-05.

## TDD and red records

- **Red:** with the step, the observation field, and the scenario, but the fixture still with one model, the anchored adapter run failed at `Then the provider requests of the real fork name these models:`. The `fork child` row read `scripted`, and the expected model was `claude-haiku-5-5`. The main Pi's registry had no `claude-haiku-5-5`, so the extension gave the fork no model and the child ran on the session's model.
- **Green:** with the second model in the fixture, the anchored run passed under the adapter profile (`1 scenario (1 passed)`, 5 steps).

## Guard mutation

The scenario also guards 07-05's definition model. Mutation: `orchestrators/fork/run-fork.ts:274` set to `...(true ? {} : { model: ... })`, so the child's definition names no model. With the second model in the fixture, the anchored adapter run failed at `Then the provider requests of the real fork name these models:`: the `fork child` row read `scripted`, and the expected model was `claude-haiku-5-5`. I restored the file from a saved copy, and `git diff --quiet` confirmed it.

## Verification

- Task 1 `<verify>`: one `**Real child proof:** scenario` line and no `pending` line.
- Task 2 `<verify>`, scenario branch: `claude-haiku-5-5` in the fixture outside comments; `npm run check:features` exit 0; the anchored run printed `1 scenario (1 passed)` under the adapter profile and under the builtin profile; the four features (`features/skill/run-model.feature`, `features/skill/fork.feature`, `features/plugin/subagent-child.feature`, `features/agent/frontmatter.feature`) passed under the adapter profile (116 scenarios, 116 passed) and under the builtin profile (25 scenarios, 25 passed). The fallback branches pass without running their checks.
- `npx tsc --noEmit` and `prettier --check` on the two TypeScript files passed. `SKIP=npm-check pre-commit run --files` on the three changed files passed.
- `git diff --stat a971de38~1 HEAD -- extensions` is empty: this plan changed no extension file. (`git diff --stat 990a920a -- extensions` lists 18 files, all from 07-01 to 07-05.)

## Paths on which the session can stay on the skill's model

This plan adds no path and changes no source. The scenario shows that the main Pi's requests stay on `scripted` while a background child runs on the skill's model. The open paths are the ones that 07-01, 07-02, and 07-05 record.

## Deviations from Plan

### Auto-fixed Issues

None.

### Plan shape

**1. The new step marks the turn compared.** The scenario has one Then, and the world's After hook fails a scenario whose last turn no step compared. The step marks it, as `the model calls run on these models:` does.

**2. `observeMain` asserts a filter, not a set.** It now asserts that the list of requests whose model is outside `MODELS` is empty. The old assertion (the set of models equals `[scripted]`) also failed a run with no request at all. Every real-child run already fails on its own checks without requests, so I kept the plan's wording: declared models only.

## Questionable decisions

- With a second declared model, the other real-child scenarios no longer fail when a request names `claude-haiku-5-5`. Before, they failed on any model other than `scripted`. The plan asks for exactly this (declared models only), and no other scenario names a model.
- The requester of a request is read from the fork skill's marker. The main Pi's requests after pi-subagents' notice hold no fork marker in their last marked user text, which the red and green runs show (`main pi` on `scripted`). A later change to pi-subagents' notice text that quotes the task would read as `fork child`.
- The new scenario has no `agent:` line, so it runs on the default fork agent, and it checks only the models. Notices and messages are covered by the template scenario in `features/skill/fork.feature`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- 07-07: the background lane of a fork is proven by a real child. Cite the scenario `A typed skill that forks in the background with a model runs its real child on that model` in `features/skill/run-model.feature`, beside 07-05's stand-in scenario. No `FORKMODEL-01` entry and no compatibility-page difference exist, because the path is `scenario`.
- The real child fixture now declares `claude-haiku-5-5`, so a later real-child scenario can use `model: haiku` without a fixture change.
- No test wording depends on the Node version (Node v26.15.1 here).

## Self-Check: PASSED

- Commits a971de38 and 4d8612c2 are ancestors of HEAD.
- `features/lib/real-subagent-child.ts`, `features/step_definitions/skill/fork.steps.ts`, `features/skill/run-model.feature`, and `07-VALIDATION.md` exist.
- No commit of this plan deletes a file.
