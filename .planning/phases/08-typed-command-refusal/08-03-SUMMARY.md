---
phase: 08-typed-command-refusal
plan: 03
subsystem: skills
tags: [skills, commands, user-invocable, typed-refusal, cucumber]
status: complete
requires:
  - phase: 08-typed-command-refusal
    provides: "`registerTypedRefusal` and the step `the turn calls no model and posts one refusal message with this content:` (08-02)"
provides:
  - "the When `the user prompts {string} and types {string} once the running tool has created {string}, which pi handles at once`, which shares the private helper `promptAndSteerWhileToolRuns` with the steer step"
  - "the Then `the project has no file {string} after the refusal`"
  - "the during-run, hooks, model and level, shell, fork, and value scenarios of `features/skill/typed-refusal.feature`"
  - "one combined skill scenario in `features/skill/model-reads.feature` and two combined command scenarios in `features/slash-command/model-runs.feature`"
affects: [08-04 records and docs]
tech-stack:
  added: []
  patterns:
    - "One helper for a line sent while a run's tool runs, with the disposition Pi must give it: `queued` for a steer, `handled` for a refused line"
key-files:
  created: []
  modified:
    - features/step_definitions/model.steps.ts
    - features/step_definitions/skill/typed-refusal.steps.ts
    - features/skill/typed-refusal.feature
    - features/skill/model-reads.feature
    - features/slash-command/model-runs.feature
key-decisions:
  - "Rule 13b as observed on Pi 1.9.1: a refused line typed while a run's tool runs gets the RPC disposition `handled`, and the run's second model call holds the refusal as a user row right after the tool result"
  - "The order of the refusal against the run settings boundary has no behavioral proof: no scenario of this plan fails with the registration moved after `registerRunSettingsEarly`; the order against the hooks bridge is proven by the hook scenario"
requirements-completed: []
duration: 25min
completed: 2026-12-19
actuals:
  tokens: 4900
  tasks: 3
  commits: 3
plan_head_before: 9551fe0caa07503473d1e5d1ac2cc9f05c965b6a
plan_head_after: 1ca3a4950bdbeda97e6325cc98f5c5fbbbd14dff
---

# Phase 8 Plan 03: Refusal Reach and Model Starts Summary

Behavioral scenarios now pin what a refused typed skill or command leaves out and what it leaves alone. A refused line typed during a run is handled at once, and the run's next model call holds the refusal after the tool result. A refused line runs no `UserPromptSubmit` or `UserPromptExpansion` hook, writes no run settings entry, keeps the model and the thinking level, runs no `!` command, and starts no fork. Five values refuse. The model can still read a refused skill's `SKILL.md` and still run a refused command through `run_plugin_command`, unless the command also sets `disable-model-invocation: true`. No production file changed.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | fae49835 | test(skills): refuse a typed skill at once while a run is open |
| 2 | 66c42e00 | test(skills): pin what a refused typed skill leaves untouched |
| 3 | 1ca3a495 | test(skills): keep the model's starts of a refused skill or command |

The commit hook's `npm run check:commit` passed on its first pass for all three commits. `actuals.tokens` is chars/4 over the added and removed lines of the three commits (19,671 characters). The plan estimated 140,000.

## Task 1: the observed placement

- Disposition: Pi answered the `prompt` request with `streamingBehavior: "steer"` with `{"disposition":"handled"}`.
- Call 2 holds, in order: the user row `Wait for the tool.`, the assistant row `tool call bash {"command":"touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"}`, the tool result `bash returned: (no output)`, and the user row `/skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.`
- This is the placement of rule 13b, so step 3's fallback was not needed. The skill body is in no call, so the line added nothing to the run.

## Red step for each scenario

For each red run, the `registerTypedRefusal(...)` line of `index.ts` was replaced by `void createTypedRefusalResolver; void registerTypedRefusal;` (a script in the scratchpad), the scenarios ran under the adapter profile, and the file was copied back from a saved copy. Each restore was checked with `git diff --quiet HEAD -- extensions/pi-claude-marketplace/index.ts` and `grep -cF 'registerTypedRefusal('` (1) before the task's `<verify>`. `index.ts` was never staged.

| Scenario | Failing step | What failed |
|----------|--------------|-------------|
| `A skill that the user may not type, typed while a run is open, ...` (features/skill/typed-refusal.feature:64) | the When `... which pi handles at once` | the disposition was `queued`, not `handled` |
| `... runs no UserPromptSubmit or UserPromptExpansion hook when typed` (:92) | `When the user prompts "/skill:demo-quiet"` | `the model was called past the end of its script`: the skill ran in a model call |
| `... changes neither the model nor the thinking level when typed` (:120) | `When the user prompts "/skill:demo-quiet"` | the same: the skill ran in a model call |
| `... runs no shell command of its body when typed` (:149) | `When the user prompts "/skill:demo-quiet"` | the same; the no-file Then was not reached |
| `... starts no fork when typed` (:173) | the refusal step | the turn's one custom message was `claude-fork-result`, `Running in the background as stand-in-run-1`, status `launched` |
| `A skill whose user-invocable value is <what> ...` (:197), all five rows | `When the user prompts "/skill:demo-quiet"` | `the model was called past the end of its script` |
| `A skill that the user may not type is refused when typed and still filled when the model reads it` (features/skill/model-reads.feature:141) | the refusal step | actual `{ calls: 2, messages: [] }`: the typed line ran and used the script |
| `A command that the user may not type is refused when typed and runs through run_plugin_command` (features/slash-command/model-runs.feature:145) | the refusal step | actual `{ calls: 2, messages: [] }` |
| `A command that neither the user nor the model may start ...` (features/slash-command/model-runs.feature:179) | the refusal step | actual `{ calls: 2, messages: [] }` |

The Task 2 red run covered the whole file, so the earlier scenarios of 08-02 failed again too (14 of 14).

## Guard mutations: the order of the registration

As the orchestrator asked, each new scenario ran once more with the `registerTypedRefusal(` line moved, and `index.ts` was restored and checked the same way.

| Move | Scenarios run | Result |
|------|---------------|--------|
| to just after `registerRunSettingsEarly(...)` | the during-run scenario | passed |
| to just after `registerRunSettingsEarly(...)` | the hook, model and level, shell, and fork scenarios | all 4 passed |
| to just after `registerRunSettingsEarly(...)` | the three combined scenarios of Task 3 | all 3 passed |
| to just after the hooks bridge registration (`ownModelSwitches, });`) | the hook, model and level, shell, and fork scenarios | the hook scenario failed at `Then the hooks record no runs`, with a `submit` run of `UserPromptSubmit` and an `expand` run of `UserPromptExpansion`, both with the prompt `/skill:demo-quiet`; the other 3 passed |

## Verification

- Task 1 `<verify>`: the whole block exited 0 (`typecheck`, `lint`, `fallow`, `check:features`, the grep, the anchored run, and the two feature files under the adapter profile: 20 scenarios, 282 steps).
- Task 2 `<verify>`: the whole block exited 0 (the four static checks, the grep, five anchored runs, the Outline at `5 scenarios (5 passed)`, and the file under the adapter profile: 14 scenarios, 174 steps).
- Task 3 `<verify>`: the whole block exited 0 (`check:features`, `git diff --quiet HEAD` on `index.ts`, three anchored runs, the citation loop with no stale citation, and the two feature files under the adapter profile: 14 scenarios, 205 steps).
- The builtin profile was not run here. None of the new scenarios is an MCP scenario, so the builtin profile does not run them.

## Deviations from Plan

1. [Task 3] `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` were not changed. The scenarios were appended at the end of their files, so no cited line moved, and the citation loop printed no stale citation.
2. [Tasks 1 to 3] Each mutation of `index.ts` was undone by copying back a saved copy of the HEAD file, not by a hand edit; `git diff --quiet HEAD` confirmed each restore.

## Questionable decisions

- No scenario of this plan fails with the registration moved after `registerRunSettingsEarly`. All eight new scenarios that the move could touch passed with it (table above). The run settings' `input` handler records a pending start, and the record changes the model and the level only at the start's user message, which a refused line never posts, so Pi gives no state in which the move shows. No scenario was invented for it. The order against the run settings boundary is held only by the static order grep of 08-02 and the comment in `index.ts` (T-08-05 stays open as a test gap). The order against the hooks bridge is proven by the hook scenario.
- The model and level scenario asserts that the model and the level do not change, but this outcome would hold with the registration after the run settings too, for the reason above. It proves the refusal's reach, not its order.
- The shell scenario's red fails at the When, because without the refusal the skill runs in a model call that the scenario has no script for. Its no-file Then only bites when a refusal is posted and the body still runs.
- In the combined scenarios of Task 3, the refusal row is the first row of call 1, before the prompt. The refused turn has no model call, so the model reads the refusal with the next prompt, as Claude Code's model does.
- The empty value row writes the line `user-invocable: ` with nothing after the colon, which Pi's YAML reads as null.
- The Task 3 commit uses the scope `skills` although two of its three scenarios are about commands, as the 08-02 commits did.
- D-RG8-01 to D-RG8-05 were settled autonomously and wait for the maintainer's review.

## Paths on which a refused line still starts something

None new found. The fail-open states that 08-02 lists (a staged file that no record lists, a file that `update` rewrote before `/reload`, a table that cannot be loaded) still apply. A refused line typed during a run is handled at once and joins nothing.

## Notes for the next plan

- Rule 13b holds on Pi 1.9.1: the run's next model call holds the refusal right after the tool result, so the docs and the D-RG8-01 row can state that placement.
- The model can still start a refused item, except a command that also sets `disable-model-invocation: true`; the scenarios are at features/skill/model-reads.feature:141, features/slash-command/model-runs.feature:145, and :179.
- The new typed-refusal scenarios are at features/skill/typed-refusal.feature:64, :92, :120, :149, :173, and :197.
- FMRUN-07 stays open. No `requirements.mark-complete` was run.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/step_definitions/model.steps.ts
- FOUND: features/step_definitions/skill/typed-refusal.steps.ts
- FOUND: features/skill/typed-refusal.feature
- FOUND: features/skill/model-reads.feature
- FOUND: features/slash-command/model-runs.feature
- FOUND: fae49835
- FOUND: 66c42e00
- FOUND: 1ca3a495
