---
phase: 10-skill-frontmatter-hooks
plan: 07
subsystem: skills
tags: [skills, hooks, model-read, fork, cucumber]
status: complete
requires: [10-05, 10-06]
provides:
  - "`stagedSkillStart(request, dependencies?)` and `SkillReadStart` in `orchestrators/skill-invocation.ts`: the run settings and the hooks start that one staged skill read gives (replaces `stagedSkillSettings`)"
  - "`SkillReadPorts.startOf` and `SkillReadPorts.startHooks`, and `defaultSkillReadPorts(startHooks)` in `edge/skill-read.ts`; the read fill's `started` starts the hooks after the settings"
  - "`publishSkillRecordingHooks(published, plugin, skill, hooks, frontmatter = [])` and the Given `the published plugin {string} of the marketplace {string} has the skill {string} with the frontmatter {string} and these hooks, each recording its runs:`"
  - "four scenarios at the end of `features/skill/hooks.feature`: the model read start, and the three starts that register no hooks"
affects: [10-08, 10-09, 10-10, 10-11, 10-12, 10-15]
tech-stack:
  added: []
  patterns:
    - "a read start reads the staged file once and gives the settings and the hooks start together"
    - "a no-runs proof reads the hook log after the turn whose last scripted step follows the tool call; the world's After step fails on any unused script step, so the tool's result reached the model"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - test/orchestrators/skill-invocation.test.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - test/edge/skill-read.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/skill/hooks.feature
    - features/step_definitions/skill/frontmatter-hooks.steps.ts
    - features/lib/hook-files.ts
key-decisions:
  - "D-RG10-01: the model's read of a staged SKILL.md that it may start starts the skill's hooks through the same starter as a typed start, after the run settings; they apply from the model's next message (R9)"
  - "D-RG10-01 (R10, R22): no read of a forking skill and no typed start of a forking skill starts hooks, also when the fork runs in the session without pi-subagents"
  - "D-RG8-06: a read of a skill with disable-model-invocation: true starts no hooks"
requirements-completed: []  # FMRUN-06 and FMRUN-08 stay open until the phase ends
duration: 61min
completed: 2026-12-20
actuals:
  tokens: 11000
  tasks: 2
  commits: 2
plan_head_before: 1749a9bc04fedb2fc9fad543f2dc9ad3b6e8583e
plan_head_after: a5353d5d362187f2dedbe49a0ee9aeb9d4a920b9
---

# Phase 10 Plan 07: Model Read Start of Skill Hooks Summary

**The model's read of a staged `SKILL.md` now starts the skill's frontmatter hooks through the typed start's starter, after its run settings, for the model's next message. Scenarios prove that the read start runs a hook, and that a forking skill (read or typed) and a skill with `disable-model-invocation: true` register none. Each scenario fails when its guard is removed.**

## Performance

- **Duration:** about 61 min (09:14 UTC after the base commit; Task 1 committed 09:49 UTC; Task 2 committed 10:11 UTC; then this record)
- **Tasks:** 2 of 2
- **Files:** 8 modified, none created
- **Wall time of `features/skill/hooks.feature`** (D-CF1-16): `npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature` took 34 s of wall time for 8 scenarios (cucumber reports 0m 29.2s, 3m 14.7s of step time over its parallel workers), `114 steps (114 passed)`. After Task 1 it took 32 s for 5 scenarios. One scenario alone takes about 28 s on this machine today.

## Commits

| Step | Commit | Title |
|------|--------|-------|
| Task 1 | 878d3dae | feat(skills): start a skill's hooks when the model reads it |
| Task 2 | a5353d5d | test(skills): pin the skill starts that register no hooks |

Each task commit's hook ran `npm run check:commit` and passed on its first pass. Task 2 staged `features/lib/hook-files.ts`, so its hook ran every source-test pair.

## Task 1: the model read start (878d3dae)

`orchestrators/skill-invocation.ts`:

- `export interface SkillReadStart { readonly settings: RunSettings | undefined; readonly hooks: SkillHooksStart | undefined }`.
- `export async function stagedSkillStart(request, dependencies = DEFAULT_DEPENDENCIES): Promise<SkillReadStart | undefined>` replaces `stagedSkillSettings`, which no longer exists. After `trustedReadSkill` and one parse, `modelMayStart(frontmatter)` gives `{ settings: runSettingsOf(frontmatter), hooks: skillHooksStartOf(skill.name, skill.location, frontmatter) }`, else `undefined`. The one try and catch and its debug line `[run-settings] a skill read start could not read the skill: <class>` stay. A skill with neither settings nor hooks gives `{ settings: undefined, hooks: undefined }`.

`edge/skill-read.ts`:

- `SkillReadPorts { fill; home; startOf; forkOf; startHooks: SkillHookStarter }`; the port `settingsOf` is gone.
- `export function defaultSkillReadPorts(startHooks: SkillHookStarter): SkillReadPorts` replaces `DEFAULT_PORTS`. `registerSkillReadFill`'s ports default is `defaultSkillReadPorts(NO_SKILL_HOOK_STARTER)`.
- `started` reads the start once, calls `record.start(start.settings, ctx.model)` when the settings are set, then `await startHooks.start(start?.hooks, ctx)`, all in its one try. The catch writes `[run-settings] a skill read start failed: <class>`. No other await was added, so nothing new can reject out of the `tool_result` handler (NFR-2). The doc comment says the hooks apply from the model's next message and that a call in the same message as the read is not covered, because Pi gives an extension no event between the calls of one message (R9).

`index.ts`: `registerSkillReadFill(pi, runRecord, forks, pluginNames, defaultSkillReadPorts(skillHookStarter))`, with the same starter as the typed path (the no-op starter in a pi-subagents child). No `pi.on` site was added; `test/index.test.ts` passed unchanged (68 of 68).

Scenario "The model's read of a skill file starts its hooks for the next message" (`features/skill/hooks.feature:114`): the model reads `{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md` in one message and calls bash in the next; the hooks record one full PreToolUse row of `guard`.

### Red runs (Task 1)

Unit red, the tests written on the source of 1749a9bc:

- `test/orchestrators/skill-invocation.test.ts`: the whole file failed, `SyntaxError: ... does not provide an export named 'stagedSkillStart'`.
- `test/edge/skill-read.test.ts`: 13 cases failed, among them `D-RG10-01: a read starts the staged skill's hooks in the read's context after its settings`, `... when it sets no run setting`, `D-RG5-05 / D-RG10-01: a read of a file that gives no start starts no settings and gives the starter nothing to start`, `NFR-2: a hooks start that rejects leaves the filled result with one debug line`, and the settings cases whose port now returns `{ settings, hooks }`.

Scenario red:

| # | Mutation | Failing step |
|---|----------|--------------|
| R0 | none: the scenario on the source of 1749a9bc (before the change) | `Then the hooks record these runs:` (line 132): an empty run log; the 12 earlier steps passed, so the scripted read and the bash call ran |
| R1 | `edge/skill-read.ts`: `// await startHooks.start(start?.hooks, ctx);` (the plan's red run) | the same step, `13 steps (12 passed, 1 failed)`, an empty run log |
| R2 | `index.ts`: `defaultSkillReadPorts(NO_SKILL_HOOK_STARTER)` in the read fill's call | the same step, the same empty run log; `test/index.test.ts` stayed 68 of 68 (no unit case catches the factory wiring) |

Each mutated file was copied to `tmp/red-run/10-07a-skill-read.ts` and `tmp/red-run/10-07a-index.ts` first, restored from the copy, and checked with `cmp -s` before the green run. Green: five runs in a row by name, one command at a time, each `1 scenario (1 passed)` (28 to 29 s each). The neighbouring read features (model-reads, run-effort, run-model, run-tool-limits, fork, plugin/subagent-child): 127 of 127 scenarios passed.

### Guard mutations (Task 1)

The script `/tmp/claude-1000/s/097340913929/scratchpad/10-07-mutate.py` copied each file to `tmp/red-run/10-07a-mut-<file>`, mutated it, ran the paired test file, restored it, and checked the restore. Every mutation turned cases red:

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| M1 | `stagedSkillStart` gives `hooks: undefined` | `D-RG10-01: gives the settings and the hooks start of a skill whose record holds hooks, from its staged file` |
| M2 | the hooks start runs before the settings start | `D-RG10-01: a read starts the staged skill's hooks in the read's context after its settings`; `NFR-2: a settings start that throws a non-error ...` |
| M3 | the hooks start is not awaited (`void`) | `NFR-2: a hooks start that rejects leaves the filled result with one debug line` |
| M4 | the hooks start moved out of the guard, with no start | both `D-RG10-01: a read starts the staged skill's hooks ...` rows and the three NFR-2 rows |
| M5 | `stagedSkillStart` ignores `modelMayStart` | `D-RG8-06: gives no start for a skill with disable-model-invocation: true, whatever settings and hooks it holds` |

## Task 2: the starts that register no hooks (a5353d5d)

- `features/lib/hook-files.ts`: `publishSkillRecordingHooks` takes an optional last parameter `frontmatter: readonly string[] = []`, written after the `hooks` line and before the closing `---`. The one earlier caller compiles unchanged.
- `features/step_definitions/skill/frontmatter-hooks.steps.ts`: a second Given, `the published plugin {string} of the marketplace {string} has the skill {string} with the frontmatter {string} and these hooks, each recording its runs:`. Each item of the comma-separated string is one frontmatter line.
- `test/orchestrators/skill-invocation.test.ts`: `D-RG10-01: neither a read nor a typed start of a skill whose frontmatter forks gives a hooks start, whatever hooks it holds`. One staged file with `context: fork`, `background: false`, and the hooked lines goes through both readers: `stagedSkillStart` gives `{ settings: undefined, hooks: undefined }`, and `invokeBridgedSkill` gives the whole `ok` outcome with `hooks: undefined` and the fork.
- Three scenarios at the end of `features/skill/hooks.feature`, each with the PreToolUse hook `guard` (matcher `Bash`) and a scripted bash call after the start, then `Done.`:
  - **"The model's read of a skill that forks starts no hooks"** (line 136): skill `fork` with `context: fork, background: false`, no pi-subagents. The model reads the staged `demo-fork/SKILL.md`; the fork runs in the session, and the turn reports the warning diagnostic `The skill demo:fork ran in this session, not in a child.` / `pi-subagents did not answer.`; the model then calls bash; the hooks record no runs.
  - **"The model's read of a skill it may not start starts no hooks"** (line 159): skill `guard` with `disable-model-invocation: true`. The model reads its file, then calls bash; the hooks record no runs.
  - **"A typed skill that forks starts no hooks"** (line 179): skill `fork` with `context: fork, background: false`, no pi-subagents. The user types `/skill:demo-fork`; the turn reports `The skill /skill:demo-fork ran in this session, not in a child.` / `pi-subagents did not answer.`; the scripted model calls bash; the hooks record no runs.

Each "no runs" step reads the hook log after the turn ends. The turn ends only after the scripted `Done.` step played, which comes after the bash call's result reached the model, and the world's After step fails on any unused script step. No step sleeps.

What happens without pi-subagents was read from the code and confirmed by the runs: a read fork's `forks.run` ends `inline`, so `forkedRead` runs `inlineRead` (the fill and `started`) and then `notifyForkInline` with the Claude name `demo:fork`; a typed fork runs its inline fallback with the typed line as the name.

### Red runs (Task 2)

Each mutated file was copied to `tmp/red-run/10-07b-<name>` first, restored from the copy after its runs, and checked with `cmp -s`; `git diff --quiet -- extensions` held before the green runs.

| # | Mutation | Scenario | Failing step |
|---|----------|----------|--------------|
| A | `orchestrators/skill-hooks.ts` `skillHooksStartOf`: `if (forkFrontmatterOf(frontmatter) !== undefined && false) {` (the start reader's fork check skipped, one line) | read fork | `Then the hooks record no runs` (`14 steps (13 passed, 1 failed)`): one PreToolUse row of `guard` for `echo from-model` |
| B | `orchestrators/skill-invocation.ts` `stagedSkillStart`: the `: undefined` branch of the `modelMayStart` ternary became `: { settings: undefined, hooks: skillHooksStartOf(skill.name, skill.location, frontmatter) }` (hooks side only, one line) | disable-model-invocation | `Then the hooks record no runs` (`13 steps (12 passed, 1 failed)`): one PreToolUse row |
| C | mutation A plus `edge/skill-aliases.ts` `invoke`: `await startHooks.start(outcome.hooks, ctx);` added before `if (fork === undefined) {` (both R10 guards, two lines) | typed fork | `Then the hooks record no runs` (`14 steps (13 passed, 1 failed)`): one PreToolUse row |
| C1 | mutation A alone | typed fork | none: `1 scenario (1 passed)`; the typed path's fork branch starts nothing |
| C2 | the `skill-aliases.ts` line alone | typed fork | none: `1 scenario (1 passed)`; the reader gives no hooks start, so the start registers nothing |

C1 and C2 show that either guard alone keeps the typed fork scenario green, as the plan expected. Under mutation A, `test/orchestrators/skill-invocation.test.ts` also failed in two cases: the new `D-RG10-01: neither a read nor a typed start ...` and the existing `D-RG10-01: a typed skill whose frontmatter forks carries no hooks start, whatever hooks it holds` (109 of 111 passed).

Green: five runs in a row of each new scenario by name, one command at a time, each `1 scenario (1 passed)`; then the whole feature file, `8 scenarios (8 passed)`.

## Verification

- Task 1's whole `<verify>` block passed after its commit (exit 0), the earlier executor's record: `git diff --quiet -- extensions`, the three unit files, direct coverage of the three pairs, `npm run typecheck`, `npm run fallow`, `npm run check:features`, and its scenario by name. `npm run lint` exit 0 before that commit.
- Task 2's whole `<verify>` block passed after its commit (exit 0): `git diff --quiet -- extensions`, `test/orchestrators/skill-invocation.test.ts` (111 of 111), `npm run typecheck`, `npm run check:features`, the feature file (`8 scenarios (8 passed)`, `114 steps (114 passed)`), and `A typed skill that forks starts no hooks` alone (`1 scenario (1 passed)`). `npm run lint` and `npm run fallow` exit 0 and `SKIP=npm-check pre-commit run --files <the four files>` passed before the commit.
- `npm run check` was not run here; the orchestrator runs it after this plan.

## Deviations from Plan

1. **[Coverage - Rule 3] An added unit case for `defaultSkillReadPorts`** (Task 1). Direct coverage of `edge/skill-read.ts` first fell to functions 9/10, because nothing called the production ports. `D-RG10-01: the production ports read the staged skill and start its hooks through the given starter` pins the whole ports value and brings the file back to 100%.
2. **[Plan detail] The read unit cases use a recording starter and a hand-written record, not strong-mock** (Task 1), so one log shows the order of the settings start and the hooks start; the fork paths use a strict starter mock with no expectations.
3. **[Plan detail] The tracer also ran red on the unchanged source (R0) and with the factory mutation (R2)**, besides the plan's red run (R1) (Task 1).
4. **[Orchestrator note] A part read** (Task 1). The note's "a partial read" reads as a part read of a forking skill, which starts no hooks through the reader's fork check. A part read of a skill that does not fork starts its hooks, as it starts its settings (D-RG5-05; questionable 10.62).
5. **[Plan detail] The extra frontmatter lines follow the `hooks` line** (Task 2). The plan's action says "after `description`"; the orchestrator's note puts them before the closing `---`. YAML key order changes nothing here.
6. **[Plan detail] The new Given takes the extra lines as one comma-separated string** (Task 2). A step takes one doc string or one table, not both, and the hooks need the table.
7. **[Plan detail] The fork scenarios also state the inline warning diagnostic** (Task 2), so they show that the fork took the in-session path; the read notice names the skill `demo:fork`, the typed one `/skill:demo-fork`. The plan named the diagnostic only for the typed fork.
8. **[Plan detail] More red evidence than the plan asks** (Task 2): each R10 guard alone (C1, C2, both green) and the unit file under mutation A.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-10-15: a read starts hooks only through `stagedSkillStart` (a trusted staged skill that the model may start and that does not fork) and the starter's own gates (scope, trust, enabled record, R25's drop token); the three refusal scenarios and mutations A to C pin it. T-10-16: the start runs inside the existing guard of `started` (the NFR-2 rows, guards M3 and M4).

No path was found on which a skill's hook runs when it must not. A pi-subagents child gets the no-op starter for reads too (the factory's ternary). R9 stays a named limit: a tool call in the same model message as the read gets its PreToolUse before the read's result, so the skill's hooks do not apply to it; no scenario pins either side of it.

## Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md`:

- **10.59** `stagedSkillStart` replaces `stagedSkillSettings`; a skill with neither gives `{ settings: undefined, hooks: undefined }`.
- **10.60** `defaultSkillReadPorts(startHooks)`; the parameter default uses the no-op starter.
- **10.61** Every inline read hands the starter `start?.hooks`, also `undefined`.
- **10.62** A part read of a skill that does not fork starts its hooks, as it starts its settings.
- **10.63** A throw of the settings start skips the hooks start; both share the one `[run-settings]` line.
- **10.64** The model read tracer has two red runs (plus the pre-change run).
- **10.65** The extra frontmatter reaches the new Given as one comma-separated string.
- **10.66** The extra frontmatter lines follow the `hooks` line.
- **10.67** One unit case runs both readers on one forking file; the earlier typed-only fork case stays.
- **10.68** The fork scenarios state the inline warning diagnostic as well as no runs.
- **10.69** The no-runs proof rests on the turn's end and the world's unused-step check, with no table of model calls.

## What the next plans must know

- The second Given takes extra frontmatter lines: `... has the skill "fork" with the frontmatter "context: fork, background: false" and these hooks, each recording its runs:`.
- A model read of `{project dir}/.pi/pi-claude-marketplace/resources/skills/<generated>/SKILL.md` starts the skill's hooks for the next model message; a scenario puts the tool call in the next scripted step.
- Without pi-subagents, a read fork reports `The skill demo:fork ran in this session, not in a child.` and a typed fork `The skill /skill:demo-fork ran in this session, not in a child.`, both with the line `pi-subagents did not answer.`
- `.planning/codebase/ARCHITECTURE.md` and `STRUCTURE.md` still name `stagedSkillSettings`; the records plan should rename it to `stagedSkillStart`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts, extensions/pi-claude-marketplace/edge/skill-read.ts, features/skill/hooks.feature, features/lib/hook-files.ts, features/step_definitions/skill/frontmatter-hooks.steps.ts
- FOUND: 878d3dae, a5353d5d (ancestors of HEAD)
