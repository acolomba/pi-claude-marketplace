---
phase: 05-skill-effort-and-tool-limits
plan: 03
subsystem: skills
status: complete
tags: [skills, disallowed-tools, tool-limits, run-record, tool_call, pi-subagents, cucumber]
requires: [05-02]
provides:
  - domain/tool-list.ts (splitToolList, toolNameOf, toolListEntries)
  - RunSettings.limits and RunRecord.limits (the union of the open record's limits)
  - orchestrators/run-settings/tool-limits.ts (ToolLimitJudge, createToolLimitJudge)
  - edge/run-settings.ts registerRunSettings(pi, record, judge), the late tool_call handler
affects: [05-04, 05-05, 05-06, 05-07, 05-08]
tech-stack:
  added: []
  patterns:
    - "The late tool_call handler is its own registration after the hooks bridge, so it judges the input that the PreToolUse hooks left; a judge that throws refuses the call while a limit is open"
    - "A limit names a tool by Claude Code's name; a specifier is read by the hooks' if compiler, and a specifier it cannot read limits the whole tool"
    - "Agent limits prove a subagent tool's source with the hooks' tool view, created once per judge"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/tool-list.ts
    - test/domain/tool-list.test.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - test/orchestrators/run-settings/tool-limits.test.ts
    - features/skill/run-tool-limits.feature
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/domain/run-settings.ts
    - test/domain/run-settings.test.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
    - test/orchestrators/run-settings/run-record.test.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - test/edge/run-settings.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - features/step_definitions/model.steps.ts
    - features/lib/upstream/subagents.ts
    - test/edge/command-invocation.test.ts
    - test/edge/skill-aliases.test.ts
    - test/orchestrators/command-invocation.test.ts
    - test/orchestrators/skill-invocation.test.ts
key-decisions:
  - "A limit's tool name is the text before its first parenthesis, so a malformed Bash( still limits the whole Bash tool (D-RG5-04)"
  - "A source proof of a subagent tool that rejects refuses the call with the limit's own text and one debug line naming the tool and the error class (D-RG4-01, fail closed)"
  - "Agent(), Agent(*), and an unclosed Agent( limit every agent type, like a bare Agent (D-RG5-04)"
requirements-completed: []
duration: 63min
completed: 2026-12-16
actuals:
  tokens: 18000
  tasks: 3
  commits: 3
plan_head_before: 986b0e6c154a0a5c5c766f671d7cb04c4c72176f
plan_head_after: f8381f480a8ea9bf8ff61f3eb72534f04b0cefe7
coverage:
  - id: D1
    description: "A skill that limits Write has its write call refused while write stays offered"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A skill that limits Write has its write call refused while write stays offered"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#FMRUN-02: refuses a write call under a Write limit with Claude Code's text"
        status: pass
    human_judgment: false
  - id: D2
    description: "The limits of a skill end with its run; two starts keep the union of their limits"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#The limits of a skill end with its run"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/run-record.test.ts#D-RG5-01: two starts keep the last effort and the union of their limits, and the end restores the level once"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Bash command rule refuses the command that the PreToolUse hooks leave, also after a hook allows it"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A PreToolUse rewrite into a limited command is refused with the command it left"
        status: pass
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A PreToolUse hook that allows a limited command does not pass the limit"
        status: pass
    human_judgment: false
  - id: D4
    description: "An Agent type limit refuses a subagent call for that agent after its PreToolUse hooks, and a foreign subagent tool passes"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#An Agent type limit refuses a subagent call for that agent after its PreToolUse hooks"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG4-01: an Agent limit passes a subagent tool from another source"
        status: pass
    human_judgment: false
  - id: D5
    description: "A judge that throws refuses the call while a limit is open, in every notification mode"
    requirement: FMRUN-02
    verification:
      - kind: unit
        ref: "test/edge/run-settings.test.ts#NFR-2: a judge that throws refuses the call while a limit is open, with one debug line"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 03: Skill Tool Limits Summary

A skill's `disallowed-tools` now limits the run it starts. A call of a limited built-in tool, a `Bash(...)` or `PowerShell(...)` command that matches, and a pi-subagents call that an `Agent` or `Agent(<type>)` limit names are refused with Claude Code's text. The judge runs in its own `tool_call` handler after the hooks bridge, so it sees the input that the PreToolUse hooks left. The tool stays offered to the model, and the limits end with the run.

## Performance

- Duration: about 63 min (2026-12-16T19:37 to 20:40 local time)
- Tasks: 3 of 3
- Files changed: 20 (1,459 insertions, 135 deletions)

## What was built

- `domain/tool-list.ts`: `splitToolList` and `toolNameOf`, moved unchanged from the agents bridge, and `toolListEntries`, which reads a string or a YAML list.
- `domain/run-settings.ts`: `RunSettings.limits`, the `disallowed-tools` entries in their order, each once. A frontmatter with limits and no effort still gives settings.
- `run-record.ts`: the open record keeps the union of the limits of every start, and `limits()` returns them; a closed record has none. They live in memory only.
- `orchestrators/run-settings/tool-limits.ts`, `createToolLimitJudge(pi, view = createHookToolView(pi))`:
  - A whole built-in tool limit: `Permission to use <Claude name> has been denied.`
  - `Bash(<rule>)` and `PowerShell(<rule>)` compile to the hooks' `if` predicates and fire through `ifFires`: `Permission to use Bash with command <command> has been denied.` A whole-tool limit of the same tool gives its own text.
  - `Agent`, `Task`, `Agent(*)`, `Task(*)`, `Agent()`: every `subagent` call that starts one child (`isAgentSubagentCall`) and every `subagent_launch` call of pi-subagents' own tool: `Permission to use Agent has been denied.`
  - `Agent(<type>)` and `Task(<type>)`: the calls whose `input.agent` is that type: `Agent type '<type>' has been denied by permission rule '<rule>' from command.`
  - The source proof runs only when a limit would refuse the call. A proof that rejects refuses the call with one `run-settings` debug line naming the tool and the error class.
  - A specifier that the `if` compiler cannot read limits the whole tool. A path specifier of Read, Edit, or Write is left for 05-04.
- `edge/run-settings.ts`: a `tool_call` handler registered last. With no limit it returns undefined and reads nothing. A judge that throws refuses the call with one debug line.
- `index.ts` creates one judge per extension load and passes it to `registerRunSettings`. `test/index.test.ts` pins the new `tool_call` registration.
- Harness: `Then the model call {int} is offered the tool {string}`, and the pi-subagents result projector keeps this extension's two Agent refusal texts.
- Five scenarios in `features/skill/run-tool-limits.feature`.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | bfb85bb0 | feat(skills): refuse a built-in tool that a skill's limits name |
| 2 | 1e657525 | feat(skills): refuse a limited command that the PreToolUse hooks leave |
| 3 | f8381f48 | feat(skills): refuse a subagent call that a skill's Agent limit names |

## Red evidence

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

| Scenario | Red run | Failing step and result |
|---|---|---|
| A skill that limits Write has its write call refused while write stays offered | `05-03-red-task1.txt`, before the source change | `Then the model call 2 receives these messages:`: actual `write returned: Successfully wrote to notes.txt` |
| The limits of a skill end with its run | `05-03-red-task1-end.txt`, mutation: the record kept the limits in a set it never cleared | `Then the model call 3 receives these messages:`: actual `write failed: Permission to use Write has been denied.` |
| A PreToolUse rewrite into a limited command is refused with the command it left | `05-03-red-task2-rewrite.txt`, before the source change | `Then the model call 3 receives these messages:`: actual `bash returned: (no output)` |
| A PreToolUse hook that allows a limited command does not pass the limit | `05-03-red-task2-allow.txt`, before the source change | `Then the model call 3 receives these messages:`: actual `bash returned: (no output)` |
| An Agent type limit refuses a subagent call for that agent after its PreToolUse hooks | `05-03-red-task3.txt`, with the Task 2 judge (`git show HEAD:`) in place | the child ran: `the model was called past the end of its script` (`call 3`) |

The Task 1 guard mutation was restored from `05-03-run-record.bak`, and the Task 3 judge from `05-03-tool-limits-task3.bak`. `git diff` afterwards showed the intended source.

## Verification

- Task 1:
  - Unit tests: tool-list, domain run-settings, run-record, convert, agents index (342), tool-limits and edge run-settings (39), `test/index.test.ts` (57), and the importers' tests (command-invocation, skill-aliases, skill-invocation, discover-names: 237). All pass.
  - `npm run test:coverage:direct` exits 0 for the six pairs.
  - The greps pass: no `function splitToolList` or `function topLevelParts` in `convert.ts`, `tool-limits.ts` exists, no `setActiveTools` in the run-settings modules.
  - `npm run check:features` passes. Both anchored runs print `1 scenario (1 passed)`.
  - The adapter profile passes over `run-tool-limits.feature` and `run-effort.feature` (14 scenarios, 204 steps).
  - Tracer gate: after the commit, the anchored Write scenario was rerun and passed.
- Task 2:
  - tool-limits and edge run-settings: 48 pass. Direct coverage of tool-limits exits 0.
  - ` with command ` appears in `tool-limits.ts`. `check:features` passes, and both anchored runs pass.
  - The adapter profile passes over `run-tool-limits.feature` and `features/hook/tool-use.feature` (73 scenarios, 1,104 steps).
- Task 3:
  - tool-limits, edge run-settings, and `test/index.test.ts`: 122 pass. Direct coverage of tool-limits and edge run-settings exits 0.
  - `has been denied by permission rule` appears once outside comments in `tool-limits.ts`.
  - `check:features` passes. `node scripts/install-test-peers.mjs` succeeds. The anchored run passes.
  - The adapter profile passes over `run-tool-limits.feature` and `features/hook/agent-tool.feature` (18 scenarios, 270 steps).
- Every commit's hook (`npm run check:commit`) passed on the final attempt. The full `npm run check` was not run, as instructed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Four test files outside the plan built a `RunSettings` without `limits`**
- Found during: Task 1
- Issue: `RunSettings` gained the required field `limits`, so the typecheck failed in tests that build settings by hand.
- Fix: `limits: []` in each literal of `test/edge/command-invocation.test.ts`, `test/edge/skill-aliases.test.ts`, `test/orchestrators/command-invocation.test.ts`, and `test/orchestrators/skill-invocation.test.ts`.
- Commit: bfb85bb0

**2. [Rule 3 - Blocking] The first Task 1 commit hook failed on lint and fallow dupes**
- Found during: Task 1
- Issue: a missing blank line in `tool-limits.ts`, and the new offered-tool step formed a clone group with `features/step_definitions/slash-command/model-runs.steps.ts`.
- Fix: the blank line, and the step now maps the offered names before it filters them.
- Commit: bfb85bb0

**3. [Rule 3 - Blocking] The harness reduced every failed subagent result to `error`**
- Found during: Task 3
- Issue: `features/lib/upstream/subagents.ts` keeps only a PreToolUse block's text in a failed pi-subagents result, so the scenario could not state the refusal.
- Fix: the projector also keeps `Permission to use Agent has been denied.` and the agent type refusal. This file is not in the plan's list.
- Commit: f8381f48

**4. [Plan text] The unparseable command row of the Bash unit cases**
- Found during: Task 2
- Issue: the bash parser reads an unclosed quote, so `echo "unclosed` is not an input it cannot parse.
- Fix: the row uses ten nested command substitutions, past the parser's depth cap, which `ifFires` treats as a match. A row for `echo $(rm -f nofile)` pins a limited command inside a substitution.

## Known Stubs

None. Path specifiers of Read, Edit, and Write (`Write(notes.txt)`) limit nothing yet; the plan leaves them to 05-04, and a unit case pins that the judge leaves such a call.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The judge reads Pi's tool list only through the hooks' tool view, and only for a `subagent` or `subagent_launch` call that a limit would refuse. Its debug lines name a tool and an error class.

## Questionable decisions

1. **The tool name is the text before the first parenthesis.** `toolNameOf` would read a malformed `Bash(` as no name. Reading `Bash` makes the rule limit the whole Bash tool, so a malformed limit fails closed.
2. **The `if` compiler's own debug lines can hold the rule text.** The judge reuses `compileIfPredicate`, which writes lines such as `unrecognized if shape "<rule>"` when the debug variable is set. The judge's own lines name only a tool and an error class.
3. **A list with an item that is no string keeps its string items.** The plan says "a list of strings". Dropping the whole list would let a limit fail open.
4. **The edge refusal after a judge that throws uses `mapPiToClaudeToolName`.** A `subagent` call then reads `Permission to use subagent has been denied.`, because Pi's name has no Claude Code name. The judge itself catches a failed source proof and gives the Agent text, so this path is reached only by an unexpected error.
5. **A duplicate rule is kept once.** Claude Code's text does not depend on the count.
6. **The tool view's own failed tool read passes the call.** `HookToolView.agentTool` answers false when `getAllTools` throws, which the hooks rely on. Only a proof that rejects refuses. Making the view fail closed would change the hooks' D-RG4-01 behavior.
7. **`Agent()`, `Agent(*)`, and an unclosed `Agent(` limit every agent type.** This follows the ruling for `Skill()`.
8. **An `Agent(<type>)` limit also reads `input.agent` of a `subagent_launch` call.** A launch for another type passes.
9. **Only unknown names still open the late handler.** `WebFetch` or lower-case `bash` stays in the record's limits, so the handler calls the judge, which refuses nothing and reads nothing from Pi.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/domain/tool-list.ts
- FOUND: test/domain/tool-list.test.ts
- FOUND: extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
- FOUND: test/orchestrators/run-settings/tool-limits.test.ts
- FOUND: features/skill/run-tool-limits.feature
- FOUND: bfb85bb0, 1e657525, f8381f48 (ancestors of HEAD)
