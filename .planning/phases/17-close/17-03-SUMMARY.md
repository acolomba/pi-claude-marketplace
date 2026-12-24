---
phase: 17-close
plan: "03"
subsystem: agents
tags: [agents, disallowedTools, mcp, pi-subagents, excludeTools]

requires:
  - phase: 15
    provides: "memoryTools in domain/tool-list.ts, and the order in which a deny wins over the tools that memory adds"
provides:
  - "A deny list that holds `*` is ignored whole, with one warning in the generated agent file"
  - "`mcp__*` takes every MCP tool from an agent, with or without a `tools` list"
  - "The workflow restriction note reads the deny list by the same rule"
  - "A real-child step that says whether the first request offers an MCP tool"
  - "docs/research/claude-agent-tool-lists.md"
affects: [docs/agents-compatibility.md, docs/mcp-compatibility.md]

actuals:
  tokens: 12956
  tasks: 3
  commits: 3
plan_head_before: 503da0b91f8c4379cb8aa655bd1900da7e36b3ca
plan_head_after: 341bbfdfcd1d41d73465108a773db71d3b8ea4d1

tech-stack:
  added: []
  patterns:
    - "disallowedToolTokens is the one reader of an agent's deny list"

key-files:
  created:
    - docs/research/claude-agent-tool-lists.md
  modified:
    - extensions/pi-claude-marketplace/domain/tool-list.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/plugin/subagent-child.feature
    - features/mcp-server/agent-grants.feature
    - features/workflow/agent-restrictions.feature
    - features/agent/invocation.feature

key-decisions:
  - "D-RG17-08 is built as written. It was settled autonomously and waits for the maintainer's review."
  - "S4 runs under pi-mcp-adapter only, and a second real-child scenario covers both MCP implementations."

requirements-completed: []

completed: 2026-12-23
status: complete
---

# Phase 17 Plan 03: Deny lists of plugin agents Summary

An agent whose `disallowedTools` holds `*` keeps every tool, and one that holds `mcp__*` gets no MCP tool, as in Claude Code 2.1.357.

## What was built

- `disallowedToolTokens` in `domain/tool-list.ts` returns no entry when one is exactly `*`. The converter and the workflow restriction note both read the deny list through it. `listedToolNames` still reads `tools`.
- The generated agent file of a cancelled list holds one warning: `disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed`.
- `mcp__*` takes each MCP entry out of a `tools` list. Without a `tools` list it writes `excludeTools: mcp,mcp__*`. In both cases the MCP rule no longer forces `async: true`, and the file holds no MCP background warning.
- The harness reads an optional column `disallowed tools`, keeps `firstTools` of each real child, and has a step that compares whether the first request offers an MCP tool.
- The research page holds every measured row, the package files that were read, the differences, and what was not run.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 | `7fe4325b` | fix(agents): let * in disallowedTools cancel the whole deny list |
| 2 | `3f8b4c2f` | fix(agents): let mcp__* in disallowedTools remove every MCP tool |
| 3 | `341bbfdf` | test(agents): prove mcp__* in a real child and record the evidence |

## Commands

Node v26.15.1, Pi 1.9.1, pi-subagents 0.89.2, pi-mcp-adapter 7.0.1.

| Command | Exit | Result |
| --- | --- | --- |
| Verify command of task 1 | 0 | S1 and its neighbor: 2 scenarios passed |
| Verify command of task 2 | 0 | builtin 1 scenario passed, adapter 4 passed |
| Verify command of task 3 | 0 | builtin 1 scenario passed, adapter 3 passed |
| `npm run lint` | 0 | run again on the tree of task 3 |
| All of `features/plugin/subagent-child.feature` | 0 and 0 | adapter 34 passed, builtin 25 passed |
| `check:commit` in the hook of each commit | 0 | passed three times |

The first run of task 2's command exited 1: `check:features` refused the capital letter of `alwaysLoad` in a step that already stood in the tree for task 3. The step was reworded, and the command then exited 0. A warm-up run of `check:static` also exited 1, on a temporary `console.error` that is gone.

## Red output

S1, "An agent whose deny list also holds * is offered the tools that its list names" (adapter), before the change. The agent's second model call was offered `grep` only:

```text
  [
    'grep'
  ],
- [
-   'read'
- ]
1 scenario (1 failed)
```

S2, "An agent that disallows every MCP tool keeps its other tools", before the change of task 2. The file of `reader` had these lines in place of `tools: read` and `warnings: []`:

| Profile | Tools line | Also |
| --- | --- | --- |
| adapter | `tools: read,mcp:plugin_demo_stub_/echo` | `async: true` and the background warning for pi-mcp-adapter |
| builtin | `tools: read,mcp:plugin_demo_stub/echo` | `async: true` and the background warning for Pi's built-in MCP |

S3, "Installing a plugin whose workflow runs an agent whose deny list holds * gives no note" (adapter), before the change of task 2. The install gave one more diagnostic:

```text
workflow script "scan.js" in "workflows" runs agent type "demo:reader", which restricts its tools; unless the workflow engine's providerMiddlewareExtensions setting lists builtin:codemode, the engine does not keep that restriction, so the agent may use read
```

S4, "A real background child whose agent disallows every MCP tool is offered none (D-RG17-08)" (adapter). It fails in each of these states of the constant:

| `excludeTools` names | MCP tools offered to the child that denies `mcp__*` |
| --- | --- |
| no rule for `mcp__*` (state after task 1, server without `alwaysLoad`) | `mcp` |
| `mcp` | `mcp__plugin_demo_stub__echo` |
| `mcp__*` | `mcp` |

```text
    'second',
+   'offered'
-   'none'
1 scenario (1 failed)
```

The added scenario, "A real background child whose agent disallows every MCP tool loses the one that its tools list grants", failed with the same three lines under both profiles, with the converter of task 1. The denied child was offered `mcp__plugin_demo_stub__echo`.

The new unit cases for `mcp__*` failed against the converter of task 1, except two. The near miss `mcp__*__query` and `*` beside `mcp__*` state results that task 2 must keep.

MCP tools that the first child of S4 was offered: `mcp` and `mcp__plugin_demo_stub__echo` under pi-mcp-adapter, and none under Pi's built-in MCP.

## Deviations from Plan

### What a user can see

None against D-RG17-08. Two effects matter for the guides:

1. An agent with no `tools` list that denies `mcp__*` no longer has `async: true` from the MCP rule. With `asyncByDefault: false` it runs in the foreground.
2. Under Pi's built-in MCP, a background child of an agent with no `tools` list was offered no MCP tool even without a deny. So `mcp__*` changes only its generated file there.

### Tests

1. **S4 has the tag `@adapter-only`.** Under the builtin profile its first child is offered no MCP tool, so it would prove nothing. The plan allows this.
2. **One scenario was added** (tag `@mcp`), with a `tools` list that grants an MCP tool. It is the real-child proof for Pi's built-in MCP. So task 3's adapter summary is 3 scenarios, not 2.
3. **S4's server sets `alwaysLoad`**, through one more step. With the plan's server the child was offered only the gateway `mcp`, so S4 would have passed without the pattern `mcp__*`, and threat T-17-08 would have had no proof. This is the reason for the new option `mcpAlwaysLoad` in `features/lib/real-subagent-child.ts`.

No file outside the plan's list was changed.

## Open points

- Pi's built-in MCP has three resource tools (`list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource`) whose names `mcp__*` does not match. No run tried them in a child. The research page names this under "Not verified".
- A direct tool of the user's own MCP server has no `mcp__` prefix by default, so the pattern does not reach it (T-17-07, accepted). The page names it. The agent guide must name it too.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-17-08 is mitigated: S4 fails when either of the two exclude names is missing.

## Self-Check: PASSED

The research page exists, the three commits are in the history of the branch, and `git rev-list --count` from the base gave 3 before this summary's own commit.
