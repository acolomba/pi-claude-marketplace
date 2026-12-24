---
phase: 07-skill-and-command-model
plan: 04
subsystem: skills
tags: [model, run-settings, skills, commands, notifications, pi-model-registry]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-01: resolveRunModel, resolveClaudeModel and its `unavailable` choice (`unknown`, `no-key`); 07-02: the typed command's target; 07-03: no change this plan reads"
  - phase: 06-forked-skills
    provides: "the fork's inline notice: ForkSubject, its command-origin notice run, and the step `the turn reports this warning diagnostic:`"
provides:
  - "the D-RG7-03 warning of resolveRunModel(pi, ctx, raw, subject, createInvocationId): one `diagnostic` notice for an `unavailable` choice"
  - "shownValue exported from domain/invocation-frontmatter.ts"
  - "noticeRunOf exported from edge/fork-output.ts (was the private forkNoticeRun)"
  - "the subject of each typed start, built once in skill-aliases.ts and command-invocation.ts and shared with the fork branch"
  - "the keyless provider of the scripted model (keylessProviderPath, KeylessProvider), the profile field keylessProvider, and the step `pi runs with the scripted model and a provider {string} without a key that offers the model {string}`"
affects: [07-05, 07-07]
tech-stack:
  added: []
  patterns:
    - "A typed start's warning shares the fork notice's command-origin run, so RPC and JSON clients get it as a `claude-plugin` diagnostic entry"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/run-model.ts
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - test/edge/run-model.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/command-invocation.test.ts
    - features/lib/scripted-model/extension.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - features/skill/run-model.feature
    - features/slash-command/run-model.feature
key-decisions:
  - "The warning of a model that cannot run is sent at the typed start's input, in a command-origin run with the command id `skill` or the command's name, as the fork's inline notice is"
  - "The fork's notice run is exported as noticeRunOf, a name for both uses; ForkSubject keeps its name"
  - "A registry read that throws still gives no warning, only the debug line (NFR-2)"
  - "The harness's keyless provider's key is `${PI_CLAUDE_MARKETPLACE_SCENARIO_UNSET_KEY}`, which Pi reads as an unset variable"
requirements-completed: []
duration: 30min
completed: 2026-12-19
actuals:
  tokens: 9400
  tasks: 2
  commits: 2
plan_head_before: d84da4f9d7616975948332e262b72fa7f69d5e20
plan_head_after: 0047533c53074b29fe8b479e62a54d3f497cc4f3
---

# Phase 07 Plan 04: A model that cannot run Summary

A typed skill or command whose `model` names no Pi model, or only a model whose provider has no key, now gives one warning and runs on the session's model at its own effort. The warning names the typed start and the author's value: `The skill /skill:demo-review runs on this session's model.` with `pi has no model named "banana".` or `No provider with a key offers the model "opus".`

FMRUN-05 stays open: 07-07 marks it once the other plans of the phase land.

## Performance

- **Duration:** 30 min (2026-12-19T02:56:30Z to 2026-12-19T03:26Z)
- **Tasks:** 2 of 2
- **Files:** 13 changed (none created)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 165e91d5 | feat(skills): warn when a typed start's model cannot run |
| 2 | 0047533c | test(skills): warn of a skill model that only a keyless provider offers |

Both commits passed the hook's first-pass `npm run check:commit`. No commit was amended.

## Accomplishments

- **The warning.** `resolveRunModel(pi, ctx, raw, subject, createInvocationId = randomUUID)` sends one `notifyDiagnostic` for an `unavailable` choice, in the run that `noticeRunOf(pi, subject, createInvocationId)` opens. The line shows the value through `shownValue` (JSON-quoted, control and format characters as code points, cut to 64 characters, T-03-25). No value, `inherit`, an empty value, and a value that runs send nothing. The function still returns no model for an unavailable value, so the start stays on the session's model (T-07-16).
- **Shared pieces.** `shownValue` is exported unchanged. The fork's private `forkNoticeRun` is now the exported `noticeRunOf`, and its two fork callers use the new name.
- **Subjects.** `edge/skill-aliases.ts` builds `{ kind: "skill", shown: typed, commandId: "skill" }` and `edge/command-invocation.ts` builds `{ kind: "command", shown: request.typed, commandId: request.name }` once, before the fork branch, and passes the same object to `resolveRunModel` and to `runTypedFork`. Each caller passes its own `createInvocationId`.
- **Harness.** With `keyless-provider.json` in the harness directory, the scripted model registers a second provider of the named name. That provider offers the one named model, uses the same stream function as `faux`, and has the key `${PI_CLAUDE_MARKETPLACE_SCENARIO_UNSET_KEY}`. A TypeBox schema checks the file, as for `extra-models.json`. The profile field `keylessProvider` writes the file before Pi starts and removes it at release.

## Pi facts read from the source (1.9.1)

- `core/resolve-config-value.js` reads `${NAME}` in a key as the variable `NAME`. An unset variable resolves to nothing.
- `core/model-runtime.js`: `updateModelSnapshot` puts every registered model in `all` and filters `available` by `configuredProviders`. `runAvailabilityRefresh` adds a provider to `configuredProviders` only when `checkAuth` returns a value. So the keyless provider's model is in `getAll()` and is never in `getAvailable()`, as the probe's `noauth` provider was (`07-UPSTREAM-PROBE.md`, section 3). No request goes to that provider, because the run never switches to it.

## Once per typed start

- Only the non-fork branch of the two `input` handlers calls `resolveRunModel`. Each handler returns early for `source === "extension"`, so a line that an extension sends gives no warning.
- A line that another extension rewrites: this extension's `input` handler runs first and resolves once. `runStarting` opens the pending start with the target that was already resolved, and it resolves nothing again. So the rewritten start warns once. No scenario pins the warning on a rewritten line; the 07-02 rewriter scenario still passes.
- A start that the model makes (a skill read, `run_plugin_command`) never calls `resolveRunModel`, so it gives no warning (R7, R12). This needed no new guard: the code paths are separate.

## What a typed fork with an unrunnable model does in this tree

The fork branch does not call `resolveRunModel`. A typed fork whose `model` cannot run starts its child with no model, so the child runs on the session's model, and no warning comes. A fork that ends inline (no pi-subagents, or a refused start) runs `inline()` with no target, also on the session's model and with no model warning. 07-05 gives the fork its model and decides that warning.

## TDD and red records

- **Task 1, "A typed skill with a model pi does not have runs on the session's model at its own effort and warns once" (red):** on the tree of 07-03 (HEAD d84da4f9), the step `Then the turn reports this warning diagnostic:` failed: the turn reported `[]`, and the expected value was the one warning. It passes after Task 1, with call 1 on `faux/faux-1` at the thinking level `high`.
- **Task 1, "A typed command with a model pi does not have runs on the session's model and warns once" (red):** on the same tree, the same step failed with `[]`. It passes after Task 1, with call 1 on `faux/faux-1`.
- **Task 2, "A typed skill whose model only a provider without a key offers runs on the session's model and warns that the key is missing" (red):** before the harness change, the Given `pi runs with the scripted model and a provider "keyless" without a key that offers the model "claude-opus-5-5"` was undefined (`1 scenario (1 undefined)`). With the harness on the tree of Task 1, it passed at once. That is the plan's expectation, and the guard mutation below proves it.
- I wrote the unit cases after the red scenarios.

## Guard mutations

Each mutation was applied, run with one anchored scenario, and reverted from a saved copy (checked with `cmp` and `git diff --quiet`).

- **The Task 2 scenario.** Mutation in `edge/run-model.ts`: `unavailableLine` gives the unknown line for `no-key` too (`reason === "unknown" || reason === "no-key"`). Failing step: `Then the turn reports this warning diagnostic:`. The line was `pi has no model named "opus".`, and the expected line was `No provider with a key offers the model "opus".`.
- **Every scenario of `features/skill/fork.feature`** still passes under the adapter profile, so the fork's inline notice keeps its text after the rename to `noticeRunOf`.

## Verification

- Task 1 `<verify>`: the five owner tests (142 pass), direct coverage of all five pairs (exit 0, 100%), `export function shownValue` count 1, the header count 1, `npm run check:features`, both anchored runs `1 scenario (1 passed)`, and `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/skill/fork.feature` under the adapter profile (44 scenarios, 44 passed).
- Task 2 `<verify>`: `keylessProviderPath` count 2, `npm run check:features`, the anchored run `1 scenario (1 passed)`, and `features/skill/run-model.feature`, `features/skill/run-effort.feature`, and `features/hook/model-switch.feature` under the adapter profile (64 scenarios, 64 passed).
- `npx fallow dupes --fail-on-issues` exited 0 after each task.
- The literal greps match their EXPECT values: `shownValue` 1, the header 1, `keylessProviderPath` 2.

## Unit cases

`test/edge/run-model.test.ts` now holds: no value (reads nothing, warns nothing), a value that runs (no warning), `inherit` and an empty value (no warning), `banana` (unknown line, skill subject), `default` (unknown line, command subject, R6), a 70-character value that starts with U+009B (`"\u{9B}` followed by 63 `a` and `..."`), the no-key line for `opus` with only a keyless provider, and the two NFR-2 registry-throw cases, with no warning. Every case runs the notice in RPC mode, so it checks the `claude-plugin` entry of the JSON strategy. The scenarios read the same entries, because the harness drives Pi over RPC. `test/edge/skill-aliases.test.ts` and `test/edge/command-invocation.test.ts` each pin the entry that their subject gives (command id `skill` or `demo:greet`, and the header).

## Paths on which the session can stay on the skill's model

This plan adds none. A value that cannot run never switches the model. The paths of 07-01 and 07-02 stay as they were.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Shape] `resolveRunModel` takes the whole context**
- **Found during:** Task 1
- **Issue:** the notice needs the context's `mode` and UI, so the old `Pick<ExtensionContext, "model" | "modelRegistry">` no longer fits.
- **Fix:** the parameter is `ExtensionContext`. Both callers already passed the full context.
- **Commit:** 165e91d5

**2. [Plan shape] The subject is built once per start**
- The plan gave the subject literals at the two starts. Each caller now builds the subject once before the fork branch and passes it to both `resolveRunModel` and `runTypedFork`, so the fork notice and the model warning cannot name the start differently.

**3. [Plan shape] Test files the plan lists but that did not change**
- `test/domain/invocation-frontmatter.test.ts` and `test/edge/fork-output.test.ts` keep 100% direct coverage without a change: the install lines still use `shownValue`, and the fork tests reach `noticeRunOf` through `notifyForkInline` and the print-mode result.
- The 07-01 run-model case "a value that names a model that has no key gives no model" became the no-key warning case with a provider `keyless`, because the warning now needs a notice run.

**4. [Plan shape] The Task 2 scenario passes at once on the tree of Task 1**
- As the plan says. Its red is the undefined step, and its proof is the mutation above.

## Questionable decisions

- A registry read that throws still gives no warning, only the debug line `model lookup failed: <class>`. The user then sees nothing about why the skill kept the session's model. This keeps 07-01's NFR-2 behavior.
- The warning is sent at the typed start's `input`. If Pi then refuses the prompt and starts no run, the warning has still been shown.
- A model that resolves at the start but whose provider loses its key before the switch gets no warning. The record's refused switch writes only its debug line (from 07-01).
- The line shows the trimmed value that `RunSettings.model` keeps, so leading and trailing spaces of the author's value do not show.
- `ForkSubject` keeps its name, although it now also names a start that does not fork. A rename would touch Phase 6 code that this plan does not need to change.
- The keyless provider uses the same `api` and stream function as `faux`. Pi never calls it, because nothing switches to it.
- No scenario pins the warning for a line that another extension rewrites. The code resolves at one place, before the rewrite.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for the next plans

- 07-05: `resolveRunModel(pi, ctx, raw, subject, createInvocationId)` now needs `pi` and a full context. It warns by itself for an `unavailable` choice, so a fork that calls it gets the D-RG7-03 warning with no extra code. Both typed handlers already hold the `subject` before the fork branch. A fork that the model starts has no typed subject yet, and R12 asks for one warning there too.
- The step `pi runs with the scripted model and a provider {string} without a key that offers the model {string}` exists for later scenarios. Its provider offers one model and has no key.
- No test wording depends on the Node version (Node v26.15.1 here).

## Self-Check: PASSED

- Commits 165e91d5 and 0047533c are ancestors of HEAD.
- `edge/run-model.ts`, `features/lib/scripted-model/extension.ts`, and this file exist.
