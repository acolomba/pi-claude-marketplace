---
phase: 10-skill-frontmatter-hooks
plan: 06
subsystem: skills
tags: [skills, hooks, typed-start, cucumber]
status: complete
requires: [10-05]
provides:
  - "`publishSkillRecordingHooks(published, plugin, skill, hooks)` in `features/lib/hook-files.ts`: a published skill whose frontmatter declares recording hooks"
  - "`features/step_definitions/skill/frontmatter-hooks.steps.ts`: the Given `the published plugin {string} of the marketplace {string} has the skill {string} with these hooks, each recording its runs:`"
  - "`features/skill/hooks.feature` (`Feature: Skill hooks`) with four scenarios of the typed start (D-RG10-01 to D-RG10-03)"
affects: [10-07, 10-08, 10-09, 10-10, 10-11, 10-12, 10-15]
tech-stack:
  added: []
  patterns:
    - "a skill's hooks are one JSON flow line in its frontmatter, built from the recording hook table"
    - "routing order is proven through the fold's decision (two blocking hooks, the model gets the first one's reason), never through the order of the run log, because the hooks of an event run at once (D-CF5-09)"
key-files:
  created:
    - features/step_definitions/skill/frontmatter-hooks.steps.ts
    - features/skill/hooks.feature
  modified:
    - features/lib/hook-files.ts
key-decisions:
  - "D-RG10-01 proven: a typed skill's PreToolUse hook runs for a tool call after the start; the starting line's own UserPromptSubmit and UserPromptExpansion hooks do not see the skill's hooks, and the next prompt and the next typed line do"
  - "D-RG10-03 proven through the fold: the plugin's own blocking PreToolUse hook decides before the skill's, so the model gets the plugin hook's reason"
  - "D-RG10-02 proven: the skill's PreToolUse hook still runs for a tool call of a later prompt"
requirements-completed: []  # FMRUN-06 stays open until the phase ends
duration: 70min
completed: 2026-12-20
actuals:
  tokens: 3500
  tasks: 2
  commits: 3
plan_head_before: ae863666a3002153f56c57a23e1ccd2e6a6a9ae3
plan_head_after: 4e506d2f3625af2cbdb053f51385768b93bc2aac
---

# Phase 10 Plan 06: Typed Skill Hooks Scenarios Summary

**`features/skill/hooks.feature` now proves the typed start in Pi: a typed skill's PreToolUse hook runs after the start, the starting line's prompt hooks do not see it while the next lines do, the plugin's own hook decides first, and the skill's hooks stay over a later prompt. Each scenario fails with the start call commented out.**

## Performance

- **Duration:** about 70 min (Task 1 committed 08:51 UTC; Task 2 from about 08:55 to 09:13 UTC, then this record)
- **Tasks:** 2 of 2
- **Files:** 3 (2 created, 1 modified)
- **Wall time of `features/skill/hooks.feature`** (D-CF1-16): `npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature` took 32 s of wall time for 4 scenarios (cucumber reports 0m 26.9s, 1m 40.9s of step time over its parallel workers). One scenario alone takes about 22 to 23 s.

## Commits

| Step | Commit | Title |
|------|--------|-------|
| Task 1 | 2a8dcdcf | test(skills): prove that a typed skill's hook runs |
| (orchestrator) | 557dd0f9 | docs(hooks): name the skill hooks step module as built |
| Task 2 | 4e506d2f | test(skills): pin when a typed skill's hooks run |

`557dd0f9` is the orchestrator's rename of the step module in the later plans (see Deviation 1); it falls inside the plan's ledger range, so `commits: 3`. Each task commit's hook ran `npm run check:commit` and passed on its first pass.

## Task 1: the tracer (2a8dcdcf)

- `features/lib/hook-files.ts`: `export async function publishSkillRecordingHooks(published: PublishedMarketplace, plugin: string, skill: string, hooks: readonly RecordingHook[]): Promise<void>`. It writes `skills/<skill>/SKILL.md` with a frontmatter of `name`, `description: Runs with its own hooks.`, and `hooks: <JSON.stringify(recordingEventMap(hooks))>`, and the body `Follow the task.`, through `writeRecordingFiles(published, plugin, hooks, { "skills/<skill>/SKILL.md": text })`, so the scripts are written, made executable, and every file is read back (a mismatch throws).
- `features/step_definitions/skill/frontmatter-hooks.steps.ts`: one Given, `the published plugin {string} of the marketplace {string} has the skill {string} with these hooks, each recording its runs:`, which parses the table with `parseRecordingHooks` (the columns of the plugin hooks Given of `hook/runs.steps.ts`) and calls `publishSkillRecordingHooks`.
- `features/skill/hooks.feature`: `Feature: Skill hooks`, a three-line description, and the scenario "A typed skill's hook runs for a tool call after the skill starts" (line 7): plugin `demo` of the dir marketplace `fixtures`, skill `guard` with one PreToolUse hook `guard` (matcher `Bash`), a project-scope install, a reload, a scripted bash call, `When the user prompts "/skill:demo-guard"`, then one full PreToolUse row.

### Red runs (Task 1)

Each mutated file was copied to `tmp/red-run/10-06a-<name>` first, restored from the copy after the run, and checked with `cmp -s` and `git diff --quiet -- extensions`.

| # | Mutation | Failing step |
|---|----------|--------------|
| R1 | `index.ts`: the factory gives the main session `NO_SKILL_HOOK_STARTER` (guard M14 of the typed start, which no unit test catches) | `Then the hooks record these runs:` (line 24): an empty run log |
| R2 | `edge/skill-aliases.ts`: `// await startHooks.start(outcome.hooks, ctx);` (the plan's red run) | the same step, the same empty run log |

Green: five runs in a row by name, each `1 scenario (1 passed)` (about 22 s each).

## Task 2: the start's place in the session (4e506d2f)

Three scenarios at the end of `features/skill/hooks.feature`, in the order of the plan's behavior list. No step was added: each one reuses existing steps.

- **"A skill's prompt hooks do not see the line that starts it"** (line 28; D-RG10-01, R22). The skill `guard` declares `prompt-log` (UserPromptSubmit) and `expansion-log` (UserPromptExpansion), both with no matcher. The scripted model replies `Done.` three times. The typed line `/skill:demo-guard` records no runs (line 47); `go on` records one UserPromptSubmit run with the prompt `go on` (line 49); the second `/skill:demo-guard` records the UserPromptSubmit run (prompt `/skill:demo-guard`) and then the UserPromptExpansion run (`slash_command`, `demo:guard`, no arguments, source `plugin`, prompt `/demo:guard`) (line 53).
- **"A skill's hooks run after its plugin's hooks"** (line 58; D-RG10-03). The plugin's `hooks/hooks.json` declares `plugin-guard` and the skill declares `skill-guard`, both PreToolUse with matcher `Bash`, both a script that exits 2 (`the plugin says no`, `the skill says no`). After the typed skill and one bash call, the hooks record both runs in any order (line 78), and the last model call receives the failed tool result `PreToolUse:Bash hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/plugin-guard.sh]: the plugin says no` (line 82): the first decisive hook in routing order is the plugin's.
- **"A skill's hooks stay active over a later prompt"** (line 87; D-RG10-02). After the typed skill and a bash call `echo from-model`, the hooks record one PreToolUse run of `guard` (line 106); after `run it again` and a bash call `echo again`, they record one more (line 110). Two runs over the two turns.

Every run table follows a `When the user prompts` step, which returns only after the turn's last scripted step ran (rule 14e); no step sleeps.

### Red run (Task 2)

`edge/skill-aliases.ts` was copied to `tmp/red-run/10-06b-skill-aliases.ts`, line 273 became `// await startHooks.start(outcome.hooks, ctx);`, each scenario ran by name, then the file was restored from the copy and checked with `cmp -s` and `git diff --quiet -- extensions`.

| Scenario | Failing step | What it found |
|----------|--------------|---------------|
| A skill's prompt hooks do not see the line that starts it | `Then the hooks record these runs:` at line 49, after `go on` | an empty run log; line 47 (`the hooks record no runs`) passed, as it must without the start |
| A skill's hooks run after its plugin's hooks | `Then the hooks record these runs in any order:` at line 78 | only the `plugin-guard` row; the `skill-guard` row missing |
| A skill's hooks stay active over a later prompt | `Then the hooks record these runs:` at line 106, the first turn | an empty run log |

As the validation file's "Behaviors with no scenario" row says, no red run can move the start before the bridge's prompt dispatch: that order is Pi's registration order of `input` handlers in `index.ts`, which `test/index.test.ts` pins. The red proofs that exist ran: the starting line's own hooks are not seen (line 47 holds with and without the start), and the later lines' hooks are seen only with the start (line 49 and line 53 fail without it).

### Guard mutation (Task 2)

| # | Mutation | Failing step |
|---|----------|--------------|
| G1 | `bridges/hooks/event-router.ts` `rebuildRoutingTablesWith`: the skill-share loop moved before the plugin-cache loop, so a skill's hooks route first | "A skill's hooks run after its plugin's hooks", `Then the last model call receives this failed tool result:` at line 82: the model got `[${CLAUDE_PLUGIN_ROOT}/hooks/skill-guard.sh]: the skill says no` |

The file was copied to `tmp/red-run/10-06b-event-router.ts` first, restored, and checked with `cmp -s` and `git diff --quiet -- extensions`.

Green: five runs in a row of each new scenario by name, one command at a time, each `1 scenario (1 passed)` (21.9 to 23.6 s each).

## Verification

- Task 1's whole `<verify>` block passed after its commit (the earlier executor's record).
- Task 2's whole `<verify>` block passed after its commit: `git diff --quiet -- extensions`, `npm run check:features` (exit 0), and `npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature` (`4 scenarios (4 passed)`, `60 steps (60 passed)`, exit 0).
- `SKIP=npm-check pre-commit run --files features/skill/hooks.feature`: passed before the commit.
- `npm run check` was not run here; the orchestrator runs it after this plan.

## Deviations from Plan

1. **[Rule 3 - blocking] The step module is `features/step_definitions/skill/frontmatter-hooks.steps.ts`** (Task 1). `scripts/check-features.mjs` lists `hooks` in `catchAllNames`, so `skill/hooks.steps.ts` fails `npm run check:features` with `catch-all module name "hooks"`. The orchestrator renamed the path in the later plans and in 10-VALIDATION.md in `557dd0f9`. (Questionable 10.52.)
2. **[Plan detail] The run rows state `CLAUDE_PLUGIN_DATA`** (both tasks). The intermediate-state section says the run tables show no variable column that changes when a skill hook loses that variable, but `the hooks record these runs:` compares whole rows, so no recorded column can be left out. Every run row of the four scenarios states today's value, `{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo`; the plan that takes the variable from a skill hook edits this file and must drop that column from the skill hooks' rows (in the order scenario, from `skill-guard`'s row only, since `plugin-guard` is a plugin hook). (Questionable 10.55.)
3. **[Orchestrator note] Task 1 has two red runs**, the factory's no-op starter and the plan's commented-out start call. (Questionable 10.56.)
4. **[Rule 1 - a flaky proof] The order scenario proves the plugin-first order through the fold, not through the run log's order** (Task 2). The plan says the hooks record `plugin-guard`, then `skill-guard`. The hooks of one event run at once (`runHooks`, D-CF5-09), so the order in which two scripts append to the log is a race. Both hooks block instead; the run table is compared in any order, and the model's tool result carries the reason of the first decisive hook in routing order, the plugin's. Guard G1 shows that this step fails when the skill's hooks route first. The scenario keeps the plan's title, which the validation map names. (Questionable 10.57.)
5. **[Plan detail] "Two runs" of the later-prompt scenario are one run per turn** (Task 2). `the hooks record these runs:` reads only the last turn, and every turn must be compared before the next, so the scenario states one row after each prompt. (Questionable 10.58.)

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. (T-10-14: the fixtures write only under the scenario's published marketplace and hermetic home through `writeRecordingFiles`, which reads every file back.)

## Known Stubs

None.

## Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md`:

- **10.52** The step module is `skill/frontmatter-hooks.steps.ts` (the features check refuses `hooks`).
- **10.53** A skill's hooks are one JSON flow line in its frontmatter.
- **10.54** The step text `... has the skill {string} with these hooks, each recording its runs:`.
- **10.55** The run rows state today's `CLAUDE_PLUGIN_DATA`; the plan that removes it from a skill hook drops that column from the skill hooks' rows.
- **10.56** The tracer has two red runs.
- **10.57** The order scenario proves the plugin-first order through two blocking hooks and the model's tool result, not through the run log's order.
- **10.58** The later-prompt scenario states one run per turn, not two runs in one table.

## For the next plans

- The step module is `features/step_definitions/skill/frontmatter-hooks.steps.ts`. `publishSkillRecordingHooks` can take an optional last parameter (extra frontmatter lines) inserted before the closing `---`.
- To show the order of two hooks of one event, make both decide (block) and read the decision; never compare the run log's order.
- A typed `/skill:demo-guard` with no arguments gives a UserPromptSubmit prompt of `/skill:demo-guard` and a UserPromptExpansion prompt of `/demo:guard` with empty `command args`.
- No path was found on which a skill's hook runs when it must not; these scenarios do not cover disable, uninstall, update, fork, child, limits, or `once` (later plans).

## Self-Check: PASSED

- FOUND: features/lib/hook-files.ts, features/step_definitions/skill/frontmatter-hooks.steps.ts, features/skill/hooks.feature
- FOUND: 2a8dcdcf, 557dd0f9, 4e506d2f (ancestors of HEAD)
