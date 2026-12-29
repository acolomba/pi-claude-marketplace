# Claude Code agent deny lists

This report is from 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

A plugin agent in Claude Code can name the tools that it gets (`tools`) and the tools that it must not get (`disallowedTools`). This page records what Claude Code does with the deny entries `*` and `mcp__*`, how Pi and pi-subagents read an exclude list, and what this extension writes. The guide for users is [Agent compatibility](../agents-compatibility.md).

> Correction of 2026-12-26: the sentence below that pi-subagents has no safe way to write "no tools" is wrong. pi-subagents runs an agent with an empty `tools:` with no tools. See the row `agent.behavior.empty-tool-list` in the [parity ledger](../parity/agents.md).

## Evidence and method

| Label                | What it marks                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| `[probe]`            | A run of Claude Code 2.1.357 on 2026-12-23.                                                      |
| `[pi-probe]`         | A run of Pi 1.9.1 with pi-subagents 0.89.2 on 2026-12-23. The text names the MCP implementation. |
| `[installed source]` | Code or documents of the installed Pi 1.9.1, pi-subagents 0.89.2 or pi-mcp-adapter 7.0.1.        |

Each run of Claude Code had its own network namespace with no network, a temporary home and no credentials. A stub on the loopback address took the place of the model and wrote down the tools of each request. The plugin's agent ran once in each case. A stub MCP server named `srv` offered the tools `act` and `echo`.

## The deny list in Claude Code

"The full list" is what an agent with neither field gets: `Agent`, `Bash`, `Edit`, `Read`, `Skill`, `ToolSearch`, `Write` and a few more. Claude Code does not declare the MCP tools there. It names them in the text of the request, and the agent finds them through `ToolSearch`.

| `tools`               | `disallowedTools`            | Tools of the agent                  | Evidence  |
| --------------------- | ---------------------------- | ----------------------------------- | --------- |
| absent                | absent                       | the full list                       | `[probe]` |
| absent                | `"*"`, as a string or a list | the full list, `Read` included      | `[probe]` |
| `"*"`                 | `"*"`                        | the full list                       | `[probe]` |
| `Grep`                | `"*"`                        | `Grep`                              | `[probe]` |
| `Grep, Read`          | `"*, Read"` or `[Read, "*"]` | `Read` and `Grep`                   | `[probe]` |
| `Grep, Read`          | `Read`                       | `Grep`                              | `[probe]` |
| absent                | `"*, Read"`                  | the full list, `Read` included      | `[probe]` |
| absent                | `Read`                       | the full list without `Read`        | `[probe]` |
| `Grep, mcp__srv__act` | `"*"`                        | both                                | `[probe]` |
| `Grep, mcp__srv__act` | `"mcp__*"`                   | `Grep`                              | `[probe]` |
| absent                | `"mcp__*"`                   | the built-in tools, and no MCP tool | `[probe]` |
| `Grep, Read`          | `"G*"`                       | both                                | `[probe]` |
| `Grep`                | `"*(*)"`                     | `Grep`                              | `[probe]` |
| `Grep`                | `Grep`                       | none, and the agent runs            | `[probe]` |
| absent                | `"*"`, with `memory: user`   | the full list                       | `[probe]` |
| `Grep`                | absent, with `memory: user`  | `Write`, `Edit`, `Read` and `Grep`  | `[probe]` |
| `Grep`                | `"*"`, with `memory: user`   | `Write`, `Edit`, `Read` and `Grep`  | `[probe]` |

So one entry that is exactly `*` cancels the whole deny list, and the tools that stand beside it stay. `mcp__*` removes every MCP tool. A pattern over other tool names does nothing. Claude Code prints nothing about the deny list in any of these rows. `[probe]`

## An exclude list in Pi

This extension writes the denied tools of an agent with no `tools` list to the field `excludeTools` of the generated agent file. Three packages take part in what happens next.

- Pi turns an entry of its exclude list that holds `*` into a pattern in which `*` stands for any characters. Any other entry is an exact name (`dist/core/mcp-servers.js`). An excluded tool does not enter the session's tool list, so Pi's `tool_search` and `codemode` cannot reach it either (`dist/core/agent-session.js`). Pi's own guide names `mcp__*` as the way to remove MCP tools (`docs/cli.md`). `[installed source]`
- pi-subagents compares `excludeTools` with exact names when the agent has a `tools` list (`src/runs/shared/child-tool-plan.js`). It passes the entries to Pi as they are only when the agent has none (`src/runs/shared/child-launch.js`). So a pattern works only for an agent with no `tools` list. `[installed source]`
- pi-mcp-adapter registers a gateway tool, `mcp`, that calls any tool of any server (`index.ts`). The pattern `mcp__*` does not match that name. `[installed source]`

## What this extension does

D-RG17-08 follows Claude Code for both entries.

If `disallowedTools` holds an entry that is exactly `*`, the whole list is ignored. The generated agent file then holds this warning, because the tools that the author named beside `*` come back:

```text
disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed
```

The note about a workflow that runs an agent with restricted tools reads the deny list in the same way.

`mcp__*` takes one of two forms:

| Agent                  | Generated file                                             |
| ---------------------- | ---------------------------------------------------------- |
| It has a `tools` list. | Each MCP tool of the plugin leaves the list.               |
| It has none.           | `excludeTools: mcp,mcp__*`, for the gateway and the tools. |

An agent without MCP tools does not need a background child, so its file has no `async: true` for that reason.

Real children of pi-subagents showed the result. Each row is an agent with `disallowedTools: mcp__*` beside the same agent without it. All of them ran in the background.

| Agent                                     | MCP implementation | MCP tools without the deny              | With `mcp__*` | Evidence     |
| ----------------------------------------- | ------------------ | --------------------------------------- | ------------- | ------------ |
| No `tools` list, server with `alwaysLoad` | pi-mcp-adapter     | `mcp` and `mcp__plugin_demo_stub__echo` | none          | `[pi-probe]` |
| No `tools` list, server with `alwaysLoad` | Pi's built-in MCP  | none                                    | none          | `[pi-probe]` |
| `tools` with one MCP tool                 | pi-mcp-adapter     | `mcp__plugin_demo_stub__echo`           | none          | `[pi-probe]` |
| `tools` with one MCP tool                 | Pi's built-in MCP  | `mcp__plugin_demo_stub__echo`           | none          | `[pi-probe]` |

Both names in `excludeTools` are needed. With `mcp` alone, the first agent kept `mcp__plugin_demo_stub__echo`. With `mcp__*` alone, it kept `mcp`. `[pi-probe]`

The scenarios are in `features/plugin/subagent-child.feature`, `features/mcp-server/agent-grants.feature`, `features/agent/invocation.feature` and `features/workflow/agent-restrictions.feature`.

## Differences

- An agent whose deny list leaves its `tools` list empty is refused at install (AG-11). Claude Code runs such an agent with no tools. pi-subagents has no safe way to write "no tools".
- pi-mcp-adapter can offer the tools of your own MCP servers directly, under names that start with the server's name (`types.ts`). Such a name has no `mcp__` prefix by default, so `mcp__*` does not remove the tool from an agent with no `tools` list. `[installed source]`

## Not verified

- `*` beside `mcp__*` in one list was not run in Claude Code. This extension lets `*` cancel the list, as it does beside any other name.
- Pi's built-in MCP has three tools for the resources of a server: `list_mcp_resources`, `list_mcp_resource_templates` and `read_mcp_resource`. The pattern `mcp__*` does not match these names. `[installed source]` No run tried them, neither in a child of pi-subagents nor in Claude Code.
