---
phase: 05-skill-effort-and-tool-limits
plan: 05
subsystem: skills
status: complete
tags: [skills, commands, effort, disallowed-tools, tool-limits, run_plugin_command, skill-read, cucumber]
requires: [05-04]
provides:
  - the start of a command's run settings when the model runs it through run_plugin_command
  - stagedSkillSettings, stagedSkillName, and skillReadPath (moved from edge/skill-read.ts) in orchestrators/skill-invocation.ts
  - the start of a skill's run settings at the result of the model's read of its staged SKILL.md
  - RUN_PLUGIN_COMMAND_TOOL moved to orchestrators/command-invocation.ts
  - the Skill, Skill(), Skill(*), and Skill(<name>) limits in the late tool_call judge
affects: [05-06, 05-07, 05-08]
tech-stack:
  added: []
  patterns:
    - "A model start calls RunRecord.start at the tool's result; a typed start keeps the expect/messageStarted pair, so the two kinds of start stay apart in the record's interface"
    - "stagedSkillName is the one test of whether a read starts a plugin skill; the read start and the Skill refusal resolve the read path with the one skillReadPath"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - test/edge/command-tool.test.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - test/orchestrators/skill-invocation.test.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - test/edge/skill-read.test.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - test/orchestrators/run-settings/tool-limits.test.ts
    - test/orchestrators/run-settings/run-record.test.ts
    - test/edge/run-settings.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/slash-command/run-effort.feature
    - features/skill/run-effort.feature
    - features/skill/run-tool-limits.feature
key-decisions:
  - "A command the model runs through run_plugin_command starts its run settings when the tool returns its body, so the next model call of the run uses them (FMRUN-01, D-RG5-01)"
  - "A successful read of a staged SKILL.md starts the skill's effort and limits at the read result, whatever its offset or limit and whether or not the fill changed the text, under the fill's file and trust rules (D-RG5-05)"
  - "Skill, Skill(), and Skill(*) refuse run_plugin_command calls and reads of a staged SKILL.md after the PreToolUse hooks with Permission to use Skill has been denied.; Skill(<name>) refuses only the names it matches, by the forms of probe run r3, with Skill execution blocked by permission rules (FMRUN-02, D-RG5-04)"
  - "A Skill limit reads a skill's Claude-form name from the factory's one plugin name table, and a table that fails to load refuses the call (D-PG6-19, D-RG5-04)"
requirements-completed: [FMRUN-01, FMRUN-02]
duration: 45min
completed: 2026-12-16
actuals:
  tokens: 12285
  tasks: 3
  commits: 3
plan_head_before: 99acc922a9041df0cb719cfd3bf8b1d81444e03c
plan_head_after: 57d0f0966690e5713bdb58a842b39cdd4ef1509a
coverage:
  - id: D1
    description: "A command the model runs with run_plugin_command sets its effort from the next model call, and the session's level comes back after the run"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/slash-command/run-effort.feature#A command the model runs with run_plugin_command sets its effort from the next model call"
        status: pass
      - kind: unit
        ref: "test/edge/command-tool.test.ts#FMRUN-01: a call that returns a command with settings starts them for the context's model"
        status: pass
    human_judgment: false
  - id: D2
    description: "A skill the model reads starts its effort and its tool limits at the read result"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/run-effort.feature#A skill the model reads sets its effort from the next model call"
        status: pass
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A skill the model reads limits the tools of the rest of the run"
        status: pass
      - kind: unit
        ref: "test/orchestrators/skill-invocation.test.ts#D-RG5-05: gives no settings for a SKILL.md outside the staged directories with the skill's name"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Skill limit refuses the model's run_plugin_command call and its read of a staged SKILL.md, and Skill(<name>) follows Claude Code's forms"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A Skill limit refuses a plugin command the model runs and a skill it reads"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#FMRUN-02: the limit <rule> answers a run_plugin_command call of <command>"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#FMRUN-02: a Skill limit passes a read of one of Pi's own skills"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 05: Model Starts of Skills and Commands Summary

The model's own starts of plugin skills and commands now carry their run settings. A `run_plugin_command` call starts the command's effort and tool limits when the tool returns, and a read of a staged `SKILL.md` starts the skill's settings at the read result. A `Skill` limit refuses both starts after the PreToolUse hooks, with Claude Code's texts and its `Skill(<name>)` forms.

## Performance

- Duration: about 45 min (2026-12-16, 22:24 to 23:10 local time)
- Tasks: 3 of 3
- Files changed: 15 (1,255 insertions, 89 deletions)

## What was built

- `edge/command-tool.ts`: `registerCommandTool(pi, record, ports)`. When the expansion returns `send` with settings, the tool calls `record.start(settings, ctx.model)` in its own try/catch, then returns the same result. A start that throws writes `run_plugin_command start failed: <class>` under `run-settings`.
- `orchestrators/skill-invocation.ts`:
  - `stagedSkillSettings(request, dependencies?)`: the `runSettingsOf` of the staged `SKILL.md` that Pi loaded, under the fill's file and trust rules (a shared `trustedReadSkill` helper). A file that cannot be read or parsed gives `undefined` and one debug line with the error class.
  - `stagedSkillName(request, dependencies?)`: the generated name of the staged skill whose loaded `SKILL.md` the file is. It is the one test of "this read starts this plugin skill" that a later phase can call.
  - `skillReadPath(requested, cwd, home)`, moved from `edge/skill-read.ts`.
- `edge/skill-read.ts`: `registerSkillReadFill(pi, record, fill, home, settingsOf)`. The handler builds the read request once, runs the fill, then starts the record with `settingsOf(request)` and `ctx.model`. The start runs apart from the fill, in its own try/catch.
- `orchestrators/command-invocation.ts` exports `RUN_PLUGIN_COMMAND_TOOL`; the command tool imports it.
- `orchestrators/run-settings/tool-limits.ts`: `createToolLimitJudge(pi, pluginNames, view, home)`. A `SkillLimit` kind:
  - `Skill`, `Skill()`, `Skill(*)`, and an unclosed `Skill(` are the whole limit: `Permission to use Skill has been denied.`
  - `Skill(<name>)`: a trailing ` *` is dropped; a trailing `:*` is a prefix of the Claude-form name; any other `*` matches nothing; a name with no `:` matches that skill or command of every plugin; any other name is exact. The text is `Skill execution blocked by permission rules`.
  - The late judge checks these last. A `run_plugin_command` call is judged by its `command`, trimmed, with a leading `/` removed. A `read` is judged only when `skillReadPath` gives a file named `SKILL.md`; then it reads `pi.getCommands()` and `stagedSkillName`. Only a name limit reads the plugin name table (`PluginNames.skills`). A skill with no entry meets only the whole limit. A table that fails to load rejects, and the handler refuses the call.
- `index.ts`: the plugin name cache is now created before the judge, and the judge, the typed-line resolver, and the alias handler share it. The read handler and the command tool get `runRecord`.
- Four scenarios: one in `features/slash-command/run-effort.feature`, one in `features/skill/run-effort.feature`, and two in `features/skill/run-tool-limits.feature`. None has an MCP step, so none has a tag.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 532ddc16 | feat(commands): start a command's effort when the model runs it |
| 2 | 8271acd6 | feat(skills): start a skill's run settings when the model reads it |
| 3 | 57d0f096 | feat(skills): refuse the model's start of a skill under a Skill limit |

## Red evidence

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`. Each scenario ran before its source change.

| Scenario | Red run | Failing step and result |
|---|---|---|
| A command the model runs with run_plugin_command sets its effort from the next model call | `05-05-red-task1.txt` | `Then the model calls run at these thinking levels:`: call 2 ran at `medium`, expected `high` |
| A skill the model reads sets its effort from the next model call | `05-05-red-task2-effort.txt` | `Then the model calls run at these thinking levels:`: call 2 ran at `medium`, expected `high` |
| A skill the model reads limits the tools of the rest of the run | `05-05-red-task2-limits.txt` | `Then the last model call receives this failed tool result:`: actual `returned: Successfully wrote to notes.txt` |
| A Skill limit refuses a plugin command the model runs and a skill it reads | `05-05-red-task3.txt` | `Then the model call 3 receives these messages:`: actual `run_plugin_command returned: Deploy the branch.` and `read returned: ---...Review the change.` |

## Verification

- Task 1: `test/edge/command-tool.test.ts` and `test/index.test.ts` pass (72). Direct coverage of the command-tool pair exits 0. `check:features` passes. The anchored run prints `1 scenario (1 passed)`. The adapter profile passes over `features/slash-command/run-effort.feature` and `model-runs.feature` (7 scenarios). Tracer gate: the verify passed on the committed tree, and the commit hook passed.
- Task 2: skill-invocation, skill-read, and `test/index.test.ts` pass (157). Direct coverage of both pairs exits 0. The export grep gives 1. `check:features` passes. Both anchored runs print `1 scenario (1 passed)`. The adapter profile passes over `model-reads.feature`, `run-effort.feature`, and `run-tool-limits.feature` (29 scenarios).
- Task 3: command-invocation, command-tool, skill-invocation, skill-read, tool-limits, edge run-settings, and `test/index.test.ts` pass (406); run-record passes (49). Direct coverage of the five listed pairs exits 0. The three greps give 0, 0, and 1. `check:features` passes. The anchored run prints `1 scenario (1 passed)`. The adapter profile passes over `run-tool-limits.feature`, `model-runs.feature`, and `model-reads.feature` (22 scenarios). `npx fallow dead-code`, `fallow health`, and `fallow dupes` exit 0.
- `npx tsc --noEmit` and ESLint on the changed files are clean. Every commit hook (`npm run check:commit`) passed. The full `npm run check` was not run, as instructed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The judge's new parameter broke its other test module**
- Found during: Task 3
- Issue: `test/edge/run-settings.test.ts` builds a real judge with `createToolLimitJudge(tools)`.
- Fix: it passes a strict name table mock that the judge may not read. The file is not in the plan's list.
- Commit: 57d0f096

**2. [Plan text] The typed-start case lives in `test/orchestrators/run-settings/run-record.test.ts`**
- Found during: Task 3
- Issue: the acceptance criteria ask for a unit case that shows a typed skill's start untouched by a `Skill` limit. A typed start makes no tool call, so the judge never sees it. The record is the unit that a typed start reaches.
- Fix: "FMRUN-02: a typed start runs and adds its limits while a Skill limit is open". The file is not in the plan's list.
- Commit: 57d0f096

**3. [Plan text] `test/index.test.ts` and `test/orchestrators/command-invocation.test.ts` did not change**
- The plan lists them. No `pi.on` registration changed, and the moved constant needs no case of its own. Both pass unchanged.

**4. [Plan text] The effort scenarios also check pi's level after the prompt**
- The Task 2 effort scenario ends with `Then pi's thinking level is "medium"`, as the Task 1 scenario does. The plan names that step only for Task 1.

**Total deviations:** 1 auto-fixed (blocking), 3 plan-text notes. **Impact:** none on behavior.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The start reads only the staged `SKILL.md` that Pi loaded (T-05-21), the judge reads Pi's commands only for a file named `SKILL.md`, and the debug lines name a tool, an event, or an error class.

## Questionable decisions

1. **The judge keeps its `view` parameter.** The plan writes `createToolLimitJudge(pi, pluginNames, home = homedir)`. The judge already took `view` as its second parameter, so the signature is now `(pi, pluginNames, view = createHookToolView(pi), home = homedir)`. The other option was to drop `view`, which the MCP tests need.
2. **The two new orchestrator functions take a narrow request and optional dependencies.** `stagedSkillSettings` takes the four request fields it reads, and both functions take `getAgentDir` (and `readFile`) as defaulted dependencies, as `fillSkillRead` does. The plan gives `stagedSkillSettings(request: SkillReadRequest, dependencies?)` and `stagedSkillName(request)`.
3. **A read of a staged `SKILL.md` reads the file twice.** The fill and the settings read it apart, so a failed fill cannot stop the start. The other option was to share one read between them.
4. **An unclosed `Skill(` rule is the whole limit.** No probe covers it. The judge reads it as the `Agent(` rule is read: a rule that cannot be read limits the whole tool (D-RG5-04).
5. **A `run_plugin_command` call whose `command` is not a string meets only the whole limit.** Pi checks the model's arguments before the `tool_call` event, so only a PreToolUse hook's rewrite can make this. The tool then fails on its own input. The other option was to refuse it under every `Skill(<name>)` rule.
6. **A name with no plugin matches skills and commands alike.** `Skill(review)` refuses `demo:review` whether it is a skill or a command, because the judge compares the part of the Claude-form name after its plugin.
7. **`requirements-completed` lists FMRUN-01 and FMRUN-02.** The workflow says to copy the plan's list. 05-03 and 05-04 wrote `[]`. The requirements file is marked only through `requirements.ready-ids`, which holds a shared ID until its last plan finishes.
8. **The record's interface is unchanged for Phase 7.** A model start calls `RunRecord.start` directly, and a typed start keeps `expect` and `messageStarted`. So the two kinds of start already stay apart, and nothing was added for `model`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts (export async function stagedSkillSettings)
- FOUND: extensions/pi-claude-marketplace/orchestrators/command-invocation.ts (export const RUN_PLUGIN_COMMAND_TOOL)
- FOUND: features/skill/run-tool-limits.feature, features/skill/run-effort.feature, features/slash-command/run-effort.feature
- FOUND: 532ddc16, 8271acd6, 57d0f096 (ancestors of HEAD)
