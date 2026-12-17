---
phase: 05-skill-effort-and-tool-limits
plan: 06
subsystem: skills
status: complete
tags: [skills, tool-limits, disallowed-tools, pi-subagents, background-child, env-var, cucumber]
requires: [05-05]
provides:
  - orchestrators/run-settings/child-limits.ts with ChildLimits (none, rules, unreadable), writeChildLimits, clearChildLimits, and readChildLimits over PI_CLAUDE_MARKETPLACE_RUN_SETTINGS
  - a main Pi's run record that writes the variable when a start adds limits and removes it at every close and session start, and reports agentLimitLost
  - createToolLimitJudge(pi, pluginNames, inherited, { view, home }) with the inherited rules in both handlers, the child text, the unreadable refusal, and inheritsLimits
  - an async early judge, and a late judge whose fourth parameter refuses Agent calls while the record lost its limits
  - the harness variable for the stand-in background child, and a real-child harness that can launch a child from a typed skill
affects: [05-07, 05-08]
tech-stack:
  added: []
  patterns:
    - "The factory reads the inherited rules once, only under isSubagentChild, and hands them to the judge; the reader of the variable stays outside tool-limits.ts"
    - "Both tool_call handlers return early only while the record has no limit and the judge inherits none"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts
    - test/orchestrators/run-settings/child-limits.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
    - test/orchestrators/run-settings/run-record.test.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - test/orchestrators/run-settings/tool-limits.test.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - test/edge/run-settings.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - test/architecture/no-factory-time-probe.test.ts
    - test/architecture/hermetic-git-environment.test.ts
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/companion.steps.ts
    - features/skill/run-tool-limits.feature
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/plugin/subagent-child.feature
    - docs/env-vars.md
key-decisions:
  - "While a main Pi's run has tool limits, PI_CLAUDE_MARKETPLACE_RUN_SETTINGS holds their JSON list, and it is removed at every close and every session start; a child's record never touches it (D-RG5-07)"
  - "Only a Pi with PI_SUBAGENT_CHILD=1 reads the variable, once in the factory; an inherited rule without a specifier is refused before the PreToolUse hooks with Claude Code's child text, and a rule with a specifier uses the main session's texts (D-RG5-07)"
  - "A value over 65,536 bytes, not JSON, or not a list of strings is unreadable, and the child refuses every tool call; an empty list is no limit (D-RG5-04)"
  - "When the run's rules are too large for the variable, the main Pi removes it and refuses every Agent call that starts a child while the record is open (D-RG5-07, D-RG4-01, D-RG4-02)"
requirements-completed: []
duration: 77min
completed: 2026-12-17
actuals:
  tokens: 39292
  tasks: 3
  commits: 3
plan_head_before: 9e36128f0461a71fb6a1181ab02b6930856dee19
plan_head_after: 8e06087ce8eec2e74ab858945890082a71328093
coverage:
  - id: D1
    description: "A background child refuses the tools that the run which started it limits, and refuses every tool call when it cannot read the value"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A background child refuses a tool that the run which started it limits"
        status: pass
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A background child that cannot read the tool limits it inherits refuses every tool call"
        status: pass
      - kind: unit
        ref: "test/edge/run-settings.test.ts#D-RG5-07: through the late handler of a child with no open record, an inherited Bash(rm *) refuses rm -f x"
        status: pass
    human_judgment: false
  - id: D2
    description: "A Pi outside pi-subagents ignores the variable, and a run whose limits are too large refuses Agent calls"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A pi outside pi-subagents ignores the tool limits of the run that started it"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG5-07: while the run's limits are too large for the variable, the late judge refuses an Agent call"
        status: pass
    human_judgment: false
  - id: D3
    description: "A real background child started during a skill's run cannot call a tool the skill limits, and one started after the run can"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child started during the run of a skill cannot call a tool the skill limits, and one started after the run can"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 06: Tool Limits of Background Children Summary

A pi-subagents background child now gets the tool limits of the run that started it. While a run has limits, the main Pi puts their JSON list in `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`. A child reads it once at load. The child refuses the limited tools, also when no skill runs in the child. A child that cannot read the value refuses every tool call. Any other Pi ignores the variable.

## Performance

- Duration: about 77 min (2026-12-17, 04:27 to 05:44 UTC)
- Tasks: 3 of 3
- Files changed: 20 (1,873 insertions, 278 deletions)

## What was built

- `orchestrators/run-settings/child-limits.ts`:
  - `ChildLimits`: `none`, `rules`, or `unreadable`.
  - `writeChildLimits(env, rules)` sets the variable to the JSON list, or, over 65,536 UTF-8 bytes, removes it and returns `too-large`.
  - `clearChildLimits(env)` removes the variable.
  - `readChildLimits(env)`:
    - An unset variable or an empty list gives `none`.
    - A list of strings gives `rules`.
    - Any other value gives `unreadable`: a value over 65,536 bytes (the size is checked before the parse), text that is not JSON, the empty string, or another shape. It also writes one `run-settings` debug line that names the failure class (`<n> bytes`, `not JSON`, `not a list`) and never the value.
- `run-record.ts`: `createRunRecord(pi, { env, child })`.
  - A main record writes the variable when a start adds a limit.
  - It removes the variable at every close (settle and the next run's start) and at every `sessionStarted`.
  - A child's record never touches the variable.
  - `agentLimitLost()` is true while the record is open after a `too-large` write.
- `tool-limits.ts`: `createToolLimitJudge(pi, pluginNames, inherited, { view, home })`.
  - The early judge is now async. For an unreadable value it refuses every call with `The inherited tool limits cannot be read, so every tool call is refused.` Otherwise it refuses in this order:
    1. The inherited rules without a specifier: whole built-in tools, a whole `Skill` limit on a skill start, MCP tools and proxy calls, and a whole `Agent` or `Task` limit after the D-RG4-01 proof. The text is `Error: No such tool available: <tool>. <tool> is disabled for this session, in subagents as well as here.`
    2. The path rules of the record and the inherited ones.
    3. The record's MCP rules.
  - The late judge adds the inherited rules with a specifier to the record's rules, and checks the inherited MCP rules again with the child text. Its fourth parameter, `agentLimitLost`, adds a whole `Agent` rule.
  - `inheritsLimits()` is true for an unreadable value or a non-empty rule list.
- `edge/run-settings.ts`:
  - A handler returns early only while the record has no limit and `!judge.inheritsLimits()`.
  - The late registration passes `record.agentLimitLost()`.
- `index.ts`: under `isSubagentChild(process.env)` the factory reads the inherited rules once and creates the record as a child's. Otherwise it uses `none` and a main record.
- Harness:
  - The variable is in `RpcProfileEnvironment` and `OPTIONAL_PROFILE_VARIABLES`, and the world has the launch option `runSettingsVariable`.
  - Two Given steps start the stand-in Pi, as a background child or without the marker, with the variable set to the step's doc string.
  - `real-subagent-child.ts` can type a plugin skill (`launch-<agent>`, with the table's `disallowed-tools`) to launch a child, script `write <file>`, and report each child's last tool results and the regular files of its project.
- `docs/env-vars.md`: a matrix row and a section on the pi-only variable.
- Scenarios:
  - three in `features/skill/run-tool-limits.feature` (no MCP step, so no tag);
  - one in `features/plugin/subagent-child.feature`, tagged `@mcp`, because its launch step names the stub MCP server.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | b4405ce6 | feat(skills): give a background child the tool limits of its run |
| 2 | 89bf859c | feat(skills): refuse Agent calls when a run's limits cannot follow |
| 3 | 8e06087c | test(skills): prove a real child inherits the tool limits of its run |

## Red evidence

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

| Scenario or cases | Red run | How it was red | Failing step and result |
|---|---|---|---|
| A background child refuses a tool that the run which started it limits | `05-06-red-task1-limits.txt` | the four changed sources at 9e36128f | `Then the model receives these calls:`: actual `write returned: Successfully wrote to notes.txt` twice and `bash returned: (no output)` |
| A background child that cannot read the tool limits it inherits refuses every tool call | `05-06-red-task1-unreadable.txt` | the same | `Then the model receives these calls:`: actual `read returned: kept` |
| A pi outside pi-subagents ignores the tool limits of the run that started it | `05-06-red-task2-outside.txt` | a local edit in `index.ts` that reads the variable in every Pi: `const inheritedLimits = readChildLimits(process.env);` | `Then the model receives these calls:`: actual `write failed: Error: No such tool available: write. write is disabled for this session, in subagents as well as here.` |
| The Task 2 unit cases | `05-06-red-task2-unit.txt` | the three Task 2 sources at b4405ce6 | 13 of 257 cases fail (`agentLimitLost` is not a function, the late handler's fourth argument) |
| A real background child started during the run of a skill cannot call a tool the skill limits, and one started after the run can | `05-06-red-task3.txt` | a local edit that stops the record from writing the variable (`05-06-red-task3-mutation.diff`: `record.agentLimitLost = false && writeChildLimits(...)`) | `Then each real child's last request holds these tool results:`: the first child's actual result is `Successfully wrote to first.txt` |

The green runs are in `05-06-green-task1-*.txt`, `05-06-green-task2-outside.txt`, and `05-06-green-task3.txt`.

## Verification

- Task 1: the seven listed test files pass (348). Direct coverage of the child-limits, run-record, tool-limits, and edge run-settings pairs exits 0. The greps give 4, 1, 3, 1, and 1. `check:features` passes, both anchored runs print `1 scenario (1 passed)`, and the adapter profile passes over `run-tool-limits.feature` (13 scenarios). Tracer gate: the whole verify ran again on the committed tree and passed (`05-06-tracer-gate.txt`, 347 cases, after one redundant case was removed).
- Task 2: the three listed test files pass (257), and `test/index.test.ts` passes (59). Direct coverage of the three pairs exits 0. `check:features` passes, the anchored run prints `1 scenario (1 passed)`, and the adapter profile passes over `run-tool-limits.feature` (14 scenarios).
- Task 3:
  - `node scripts/install-test-peers.mjs` and `check:features` pass, and the anchored run prints `1 scenario (1 passed)`.
  - The adapter profile passes over `features/plugin/subagent-child.feature` (29 scenarios, the earlier ones unchanged; `05-06-verify-task3.txt`).
  - The new `@mcp` scenario also passes once under the builtin profile (`05-06-builtin-task3.txt`).
- `npx tsc --noEmit`, ESLint on the changed files, and `npm run fallow` are clean after each task. Every commit hook (`npm run check:commit`) passed. The full `npm run check` was not run, as instructed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `CHILD_LIMITS_VARIABLE` is not exported**
- Found during: Task 1
- Issue: the plan's artifact list names the export, but no production module imports it, and `fallow dead-code` failed on the unused export.
- Fix: the constant is module-private. Tests use the literal name.
- Commit: b4405ce6

**2. [Rule 3 - Blocking] The new real-child scenario carries `@mcp`**
- Found during: Task 3
- Issue: its launch step names the stub MCP server, so `check:features` requires an implementation tag.
- Fix: `@mcp`, because the expectation is the same under both implementations. The scenario also runs under the builtin profile, and it passed there.
- Commit: 8e06087c

### Plan-text notes

**3. Task 1's unit cases were written after its source change.** The two Task 1 scenarios ran red against the base sources, so the change has red evidence. The unit cases themselves have no red run. The Task 2 cases have one (`05-06-red-task2-unit.txt`). Some Task 2 cases, for the inherited path and MCP rules and for a skill inside a child, pass on the Task 1 sources too, because Task 1 built that behavior.

**4. The late judge's new parameter is required.** All 41 existing `late` calls in the two test modules now pass `false`, and `recordingRecord` in `test/edge/run-settings.test.ts` takes `agentLimitLost`.

**5. `recordRealChildren` takes the run's observation.** The three callers in `subagent-hooks.steps.ts` now pass the observation in place of a hand-built main session object. That lets each run record its project files.

**Total deviations:** 2 auto-fixed (blocking), 3 plan-text notes. **Impact:** none on behavior.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The variable is the T-05-24 to T-05-30 and T-05-34 surface, and each `mitigate` row is in place. The debug line names a failure class or a byte count, never the value.

## Questionable decisions

1. **The early judge is async.** An inherited whole `Agent` or `Task` rule needs the D-RG4-01 source proof, which is async, before the hooks run. The edge already awaited the early judge, so only its type changed.
2. **The judge's optional parameters became an options object.** The signature is `createToolLimitJudge(pi, pluginNames, inherited, { view, home })`, with `inherited` required, as the prompt allowed.
3. **An empty list reads as no limit.** The acceptance criteria ask for it. A record never writes an empty list.
4. **A list that grows too large removes the earlier value.** A child started after that gets no limit from the variable, and the main Pi refuses its launch through `agentLimitLost`.
5. **`close()` removes the variable whether or not the record wrote it.** It also runs at every session start. In a main Pi, only this extension writes the variable.
6. **The late judge does not judge inherited rules without a specifier again.** Whole tools, whole `Agent`, and whole `Skill` stay with the early judge. The late judge checks inherited path, command, `Agent(<type>)`, and `Skill(<name>)` rules with the main texts, and inherited MCP rules with the child text, on the input that the hooks left.
7. **An inherited whole `Skill` refuses a skill start with the child text.** The text names the tool called, `read` or `run_plugin_command`, as Claude Code's child text names the tool.
8. **A lost limit adds a whole `Agent` rule in the late judge.** So it uses the text, the D-RG4-02 shape, and the D-RG4-01 proof of that rule, and it runs after the command rules.
9. **The launching skill is a column of the agents table.** The column `launching skill limits` gives the skill's `disallowed-tools`, and the harness names the skill `launch-<agent>`. This needs no new world field. The other option was a separate Given with a skills table.
10. **The project's files are its top-level regular files at the end of the run.** That shows that the first child wrote nothing and the second wrote its file. The other option was a check between the two launches.
11. **The env-vars matrix marks the variable `E` for Bash, hooks, and MCP env.** Those processes inherit it while a limited run is open, and nothing reads it there.
12. **`requirements-completed` is `[]`.** `requirements.ready-ids` reports FMRUN-02 as blocked by its sibling plans.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts
- FOUND: test/orchestrators/run-settings/child-limits.test.ts
- FOUND: docs/env-vars.md (PI_CLAUDE_MARKETPLACE_RUN_SETTINGS)
- FOUND: b4405ce6, 89bf859c, 8e06087c (ancestors of HEAD)
