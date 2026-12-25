---
phase: 05-skill-effort-and-tool-limits
plan: 04
subsystem: skills
status: complete
tags: [skills, disallowed-tools, tool-limits, mcp, pi-mcp-adapter, path-rules, tool_call, cucumber]
requires: [05-03]
provides:
  - ToolLimitJudge.early, the synchronous judge of the early tool_call handler
  - edge/run-settings.ts registerRunSettingsEarly(pi, record, judge), whose tool_call handler registers before the hooks bridge
  - domain/components/hooks/builtin-mcp-tool-names.ts isMcpProxyCall (moved from dispatch.ts) and isMcpProxyToolName
  - MCP, proxy, and path limits in orchestrators/run-settings/tool-limits.ts
affects: [05-05, 05-06, 05-07, 05-08]
tech-stack:
  added: []
  patterns:
    - "One judge, two handlers: the early tool_call handler runs before the hooks bridge and refuses on the model's own input; the late one runs after it and judges the input the hooks left"
    - "The judge reads Pi's tool list itself before it judges an MCP-shaped call, because the hooks' view answers a failed read as an unlisted tool"
    - "A proxy call under an MCP limit runs only when it shows another tool; everything else is refused"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
    - test/domain/components/hooks/builtin-mcp-tool-names.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - test/orchestrators/run-settings/tool-limits.test.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - test/edge/run-settings.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - features/step_definitions/model.steps.ts
    - features/lib/upstream/mcp.ts
    - features/skill/run-tool-limits.feature
key-decisions:
  - "An MCP limit is judged before the PreToolUse hooks, so no hook runs for a refused MCP call, as in Claude Code (FMRUN-02, D-RG5-03)"
  - "A proxy call of pi-mcp-adapter under an MCP limit runs only when it shows another server or another tool; a bare name, a non-string tool or server, and a cut form of a limited tool are refused (D-RG5-03)"
  - "A path rule refuses before the hooks with Claude Code's R6 text, and a hook's rewrite into a limited path gets the two-line rewrite text naming the called tool (D-RG5-03)"
  - "A read of Pi's tools that throws refuses an Agent call under an Agent limit, while the hooks keep their own answer (D-RG4-01)"
requirements-completed: []
duration: 75min
completed: 2026-12-16
actuals:
  tokens: 19400
  tasks: 3
  commits: 4
plan_head_before: e75d5380c98d17edb16ac6e9c6ed1457e29569c7
plan_head_after: 2e1b219be7fb1f57db66dcc04a86881abf86945b
coverage:
  - id: D1
    description: "A skill that limits an MCP tool has the call refused before its PreToolUse hooks, under both MCP implementations"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A skill that limits an MCP tool has the call refused before its PreToolUse hooks"
        status: pass
      - kind: unit
        ref: "test/edge/run-settings.test.ts#FMRUN-02: a write call under only an MCP limit reads no tool list in either handler"
        status: pass
    human_judgment: false
  - id: D2
    description: "A proxy call that names a limited MCP tool by its bare name is refused while one to another server runs"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A proxy call that names a limited MCP tool by its bare name is refused while one to another server runs (D-RG5-03)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG5-03: the limit <rule> answers the proxy call <tool> <input>"
        status: pass
    human_judgment: false
  - id: D3
    description: "A path rule refuses a read of its file before the PreToolUse hooks, and a hook's rewrite into that file after them"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A path rule refuses a read of its file before the PreToolUse hooks while another file reads"
        status: pass
      - kind: other
        ref: "features/skill/run-tool-limits.feature#A PreToolUse rewrite of a read into the file of a path rule is refused with the text of the rewrite"
        status: pass
    human_judgment: false
  - id: D4
    description: "A read of Pi's tools that throws refuses an Agent call and an MCP call under a limit"
    requirement: FMRUN-02
    verification:
      - kind: unit
        ref: "test/orchestrators/run-settings/tool-limits.test.ts#D-RG4-01: a read of Pi's tools that throws refuses an Agent call with one debug line"
        status: pass
      - kind: unit
        ref: "test/edge/run-settings.test.ts#NFR-2: an early judge that throws refuses the call while a limit is open, with one debug line"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 04: MCP, Proxy, and Path Tool Limits Summary

A skill's `disallowed-tools` now also limits MCP tools, calls through pi-mcp-adapter's proxy, and files. An MCP limit and a path rule refuse the call before any PreToolUse hook runs, as in Claude Code, through a second `tool_call` handler that registers before the hooks bridge. The late handler judges the same limits again on the input the hooks left, so a hook cannot rewrite a call into a limited tool or file.

## Performance

- Duration: about 75 min (2026-12-16, 20:52 to 22:05 local time)
- Tasks: 3 of 3
- Files changed: 12 (1,383 insertions, 99 deletions)

## What was built

- `isMcpProxyCall` moved unchanged from `bridges/hooks/dispatch.ts` to `domain/components/hooks/builtin-mcp-tool-names.ts`, beside a new `isMcpProxyToolName`, which tells the proxy names apart whatever the input holds. The hooks still read proxy calls the same way.
- `tool-limits.ts`:
  - `ToolLimitJudge.early`, a synchronous judge. It throws when the read of Pi's tools throws.
  - MCP limits in Claude Code's form: `mcp__<server>__<tool>` for one tool, and `mcp__<server>` or `mcp__<server>__*` for a whole server. A direct call is placed by the hooks' tool view, the adapter's cut names included (D-PG1-08). The text is `Error: No such tool available: <name>`, with the name as the model called it.
  - The judge reads `pi.getAllTools()` itself for an MCP-shaped call while an MCP limit is open. A read that throws refuses the call. A direct call whose name Pi does not list passes, because Pi refuses it itself.
  - Proxy calls (D-RG5-03): for each MCP limit the server key is `<server>_`. A call passes only when every limit is shown not to match it: `input.server` is another key; a namespace proxy `mcp__<namespace>` is another server; the tool carries another server's prefix (`mcp__<key>_` or `<key>_` before `_<tool>`); or, for a limit on one tool, no spelling of the tool ends in that tool's name (with `-`, `.`, and `_` read as one), and the tool is not the adapter's fitted form of the limited tool's full name. Everything else is refused: a bare name under a whole-server limit, a tool or server that is not a string, and an encoded namespace (`_mcpns_`) that names no server we can read.
  - Path limits: `Read(<path>)`, `Edit(<path>)`, and `Write(<path>)` compile through the hooks' `if` compiler and fire through `ifFires`, so `a.txt`, `./a.txt`, `sub/../a.txt`, and the absolute path all match `Read(./a.txt)`. The early judge refuses with `File is in a directory that is denied by your permission settings.` The late judge, after the whole-tool rules, refuses with `PreToolUse hook for <tool> returned updatedInput that the tool refused: ` plus that text, then on a second line `The tool input from the model was valid; the hook's rewrite of it was not.` `<tool>` is the Claude name of the called tool, so a `write` under `Edit(src/**)` reads `Write`.
  - The late order: whole built-in tools, then path and MCP limits on the input the hooks left, then command rules and Agent limits.
  - `ifContext` reads the session's directory once.
- `edge/run-settings.ts`: `registerRunSettingsEarly` now also registers the early `tool_call` handler. Both handlers share one wrapper: with no limit open they return at once, and a judge that throws refuses the call with one debug line.
- `index.ts` creates one judge and passes it to both registrations. `test/index.test.ts` pins the early `tool_call` registration before the hooks bridge.
- Harness: `Then the last model call receives this failed tool result:` (a docstring), and the pi-mcp-adapter result projector keeps this extension's `Error: No such tool available: ` text.
- Four scenarios in `features/skill/run-tool-limits.feature`: one `@mcp`, one `@adapter-only`, and two with no tag.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 257bde5c | feat(skills): refuse an MCP tool that a skill limits before its hooks |
| 2 | 9433a36e | feat(skills): refuse a proxy call that may name a limited MCP tool |
| 3 | 2e1b219b | feat(skills): refuse a read or edit of a file that a skill limits |

`actuals.commits` is 4 because `bcd469e5 docs(hooks): record the research and rulings for HTTP hooks` was committed by the orchestrator between Task 1 and Task 2. It is not part of this plan.

## Red evidence

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`. Each scenario was run before its source change.

| Scenario | Red run | Failing step and result |
|---|---|---|
| A skill that limits an MCP tool has the call refused before its PreToolUse hooks | `05-04-red-task1-adapter.txt` and `05-04-red-task1-builtin.txt` | `Then the last model call receives this failed tool result:`: actual `returned: echo:ping`, under both profiles |
| A proxy call that names a limited MCP tool by its bare name is refused while one to another server runs (D-RG5-03) | `05-04-red-task2.txt` (the first draft's run, with the full messages, is `05-04-red-task2-probe.txt`) | `Then the model call 3 receives these messages:`: actual `mcp returned: Tool "echo" matches multiple servers. Specify a server.` for the bare call |
| A path rule refuses a read of its file before the PreToolUse hooks while another file reads | `05-04-red-task3-read.txt` | `Then the model call 3 receives these messages:`: actual `read returned: secret` for `a.txt` |
| A PreToolUse rewrite of a read into the file of a path rule is refused with the text of the rewrite | `05-04-red-task3-rewrite.txt` | `Then the last model call receives this failed tool result:`: actual `returned: secret` |

## Proxy hand-off

The red run of the proxy scenario shows what pi-mcp-adapter 7.0.1 does with the two calls when no limit applies. The bare call `{"tool":"echo"}` reached no stub server: the adapter answered `Tool "echo" matches multiple servers. Specify a server.`, because both `stub` and `spare` list `echo`. The call `{"tool":"echo","server":"plugin_limitdemo_spare_"}` reached the `spare` server, which answered `spare:echo:ping` (its `STUB_TAG` is `spare`). So `input.server` is the adapter server key `plugin_<plugin>_<server>_`, as the unit table assumes, and the run does not disagree with the table. After the change, the bare call is refused with `Error: No such tool available: echo` before it reaches the adapter, and the spare call still runs.

The bare call never reached the limited server in the red run, so the scenario proves the refusal text and that another server still runs. That a bare name would reach the limited server when only that server lists it rests on the unit table and on the adapter's resolver (`getToolNameCandidates`).

## Verification

- Task 1:
  - Unit tests: builtin-mcp-tool-names, dispatch, tool-limits, edge run-settings, and `test/index.test.ts`: 543 pass.
  - `npm run test:coverage:direct` exits 0 for builtin-mcp-tool-names, dispatch, tool-limits, and edge run-settings.
  - Greps: `dispatch.ts` holds no `function isMcpProxyCall`; the domain module holds one `export function isMcpProxyCall`.
  - `npm run check:features` passes. The anchored runs print `1 scenario (1 passed)` under adapter and builtin.
  - The adapter profile passes over `run-tool-limits.feature` and `features/hook/mcp-tool-names.feature` (15 scenarios). The builtin profile passes over `mcp-tool-names.feature` (6 scenarios).
  - Tracer gate: after the commit, the anchored scenario was rerun under builtin and passed.
- Task 2:
  - tool-limits and builtin-mcp-tool-names: 115 pass after the change, then the full table. Direct coverage of both pairs exits 0.
  - `check:features` passes. The anchored run passes.
  - The adapter profile passes over `run-tool-limits.feature` and `mcp-tool-names.feature` (16 scenarios), and the builtin profile over the same two files (7 scenarios).
- Task 3:
  - tool-limits, edge run-settings, and `test/index.test.ts`: 182 pass. Direct coverage of tool-limits exits 0.
  - Outside comments, `tool-limits.ts` holds the R6 sentence once, `returned updatedInput that the tool refused: ` once, and the second rewrite line once.
  - `check:features` passes. Both anchored runs print `1 scenario (1 passed)`.
  - The adapter profile passes over `run-tool-limits.feature` and `features/hook/tool-use.feature` (78 scenarios).
- `npx tsc --noEmit`, ESLint on the changed files, `npm run fallow` (before the Task 1 commit), and `fallow dead-code` and `fallow health` (Tasks 2 and 3) are clean. Every commit hook (`npm run check:commit`) passed. The full `npm run check` was not run, as instructed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The pi-mcp-adapter result projector threw on this extension's refusal**
- Found during: Task 1
- Issue: `features/lib/upstream/mcp.ts` throws "cannot read pi-mcp-adapter's mcp result" on a text that holds an `mcp__` name, so the scenario could not state the refusal.
- Fix: the projector returns a text that starts with `Error: No such tool available: ` as it is. This file is not in the plan's list.
- Commit: 257bde5c

**2. [Rule 3 - Blocking] The first Task 1 commit hook failed on fallow**
- Found during: Task 1
- Issue: `looksLikeCutAdapterToolName` lost its only importer outside its module when `dispatch.ts` stopped using it, and `createToolLimitJudge` named the private type `PiTools`.
- Fix: a reasoned `unused-export` marker for Task 1 (Task 2 removed it again, because `tool-limits.ts` now imports the function), and the signature spells out `Pick<ExtensionAPI, "getAllTools" | "getCommands">`.
- Commit: 257bde5c

**3. [Rule 1 - Bug] The judge read the session's directory twice per compile**
- Found during: Task 3
- Issue: `ifContext` read `ctx.cwd` for `cwd` and again for `projectRoot`. With a strong mock, the second read returned a function, which a path rule then tried to resolve.
- Fix: one read. The existing unit case "the specifiers of one call are anchored with one read of the session's directory" now holds as its title says.
- Commit: 2e1b219b

**4. [Plan text] The 05-03 placeholder case for path rules was replaced**
- Found during: Task 3
- Issue: "FMRUN-02: the late judge leaves a write call that only a path rule names" pinned the 05-03 behavior that this plan changes.
- Fix: the path tables of the early and late judges replace it.
- Commit: 2e1b219b

**5. [Plan text] `test/bridges/hooks/dispatch.test.ts` did not change**
- The plan lists it. Its cases pass unchanged after the move, which shows the hooks still read proxy calls the same way.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The judge reads Pi's tool list only while an MCP limit is open and the call is MCP-shaped, and its debug lines name a tool and an error class.

## Questionable decisions

1. **`MCP_PROXY_TOOL` is not exported.** The plan says to export it with `isMcpProxyCall`. No module outside the domain file needs it, and an unused export fails fallow.
2. **`early` is synchronous.** The plan says the early handler awaits `judge.early`. Nothing in it is asynchronous, and an `async` function with no `await` fails ESLint's `require-await`. The handler still awaits the result, so both judges go through one wrapper.
3. **The judge reads `pi.getAllTools()` itself to close the Agent hole.** `HookToolView.agentTool` answers false when the read throws, and the hooks keep that answer (D-RG4-01). The judge reads the list once before it asks the view, and a throw refuses the call. The read is not shared with the view, so a read that throws in the view only, after one that passed in the judge, still lets the call through. That needs two reads in one call to disagree.
4. **The proxy rule has a residual case.** An original MCP tool name that holds `__` can look like another server's prefix, such as a tool `other__pong` of the limited server. The judge then reads it as another server's tool and passes it. Claude Code's naming has the same ambiguity.
5. **A namespace proxy is judged by its own server.** The adapter ignores `input.server` there. An encoded namespace (`_mcpns_...`, for a server name that is unsafe or long) names no server the judge can read, so the judge falls back to the tool's spelling.
6. **A tool spelled with `-` for `_` is refused even where the adapter might not accept it.** `mcp__plugin_demo-srv__pong` is refused under a limit on `mcp__plugin_demo_srv__pong`, because the judge cannot know every spelling the adapter accepts.
7. **A predicate kind other than a path or a command becomes a command limit.** The `if` compiler gives every built-in rule a path predicate, a command predicate, or `match-all`. The other kinds are unreachable, and folding them keeps direct coverage at 100 percent without a dead arm.
8. **The early judge also compiles the rules.** Both handlers compile the open limits per call. The compile is cheap, and the judge keeps no state, as the Phase 6 note asked.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
- FOUND: extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
- FOUND: features/skill/run-tool-limits.feature
- FOUND: 257bde5c, 9433a36e, 2e1b219b (ancestors of HEAD)
