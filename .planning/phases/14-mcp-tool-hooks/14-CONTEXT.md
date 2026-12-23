# Phase 14: MCP Tool Hooks - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning

<domain>
## Phase Boundary

A hook of the type `mcp_tool` calls the named tool of the named server when pi-mcp-adapter serves MCP. With Pi's built-in MCP, the type stays unsupported, with the Pi limit named.

Out of this phase: an MCP client of our own (milestone scope, group D); any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `14-UPSTREAM-PROBE.md`, Claude Code 2.1.348, Pi 1.9.1, pi-mcp-adapter 7.0.1. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### Decision index

- **D-RG14-01:** The routes: pi-mcp-adapter's call event; Pi's built-in MCP is a named Pi limit.
- **D-RG14-02:** The call: server names, `${path}` in `input`, the timeout, no tool hooks.
- **D-RG14-03:** The answer: rebuilt from the raw result, with Claude Code's failure rules.
- **D-RG14-04:** The verdict: always staged, unsupported derived for the active MCP implementation.
- **D-RG14-05:** The events, names, and limits.

### The routes (D-RG14-01; HTYP-07)

- **pi-mcp-adapter:** its `runtime-tool-call:v1` event, from every handler that the probe proved, in each mode and in a background child. One small client in `platform/` holds the event names and checks each answer.
- **Pi's built-in MCP:** a Pi limit. An event handler has no call that reaches an MCP tool. The plugin reports the hook as unsupported under that implementation, and the same plugin supports it under the adapter. The verdict follows the active implementation, like the MCP verdict of a plugin (MSEL-01).

### The call (D-RG14-02)

- `server` is `plugin:<plugin>:<server>` for a plugin's server, or the name of a server of the user. Another form fails as "not connected", as in Claude Code.
- `${path}` in each string of `input`, also in lists and nested objects: an object becomes JSON text, a missing path an empty string, and other types stay.
- The hook's timeout (600 seconds by default) ends the wait. The adapter has no cancel signal, so the server may go on: a named gap of pi-mcp-adapter, with a drafted request.
- The call runs no tool hooks, and a hook never starts itself.

### The answer (D-RG14-03)

- Built from the raw result as Claude Code does: the text parts joined by a line break, read by the result reader of Phase 1. An error result is an error that does not block, and `onFailure: "block"` gives Claude Code's fixed sentences. The adapter drops the server's text for an error: named beside the cancel signal.

### The verdict (D-RG14-04; settled after the research, `14-RESEARCH.md` Q1)

- The hook is always staged, and the unsupported verdict is derived when a row is read, as for a plugin's MCP servers. `effectiveMcpCompatibility` adds the kind `hooks` under the built-in MCP. The record gains one optional fact for the plugin's hooks and one for its skills' hooks. The state generation does not change.
- Under the adapter: supported. Under the built-in MCP: `{unsupported hooks, requires pi-mcp-adapter}`, and a fresh install needs `--partial`. With no MCP implementation: the install needs no `--partial` and the row says `{requires pi-mcp-adapter}`, as for an agent hook without pi-subagents.
- A switch between implementations needs a reload and no plugin command. The kind `hooks` that comes only from this rule never asks for consent again in a dependency move or in `apply` when the baseline cannot be read. A plain `update` keeps the rule of D-P3-12.
- `info` on an installed plugin under the built-in MCP gives the row reason and one note, with no mark for each hook.
- When nobody answers the call (no adapter), the hook is skipped with one debug line, also with `onFailure: "block"`.

### The events, names, and limits (D-RG14-05; settled after the research, Q3 to Q9)

- `SessionStart` at launch, `--continue` and `--resume`: the hook does not run, with Claude Code's line in the debug log only. After `/new`, a resume in the session, and a fork, it runs from the load, because the call works there in both load orders. `SessionEnd` makes the call only in a session that had a turn, as for HTTP hooks (NFR-5, D-RG11-01), and reads as not connected when the adapter loaded first: documented. A load after `/new`, a resume or a fork can call a server, so the NFR-5 line names this decision too.
- A plugin server is found by its declared name in the table of enabled records, never by parsing. A name that only the adapter accepts, such as its own key, and an empty name are not connected. Tool names go to the adapter as written.
- A large answer: the adapter's own limit stands in for Claude Code's 16 MiB. Above it, `PreToolUse` refuses the call. Other events get no verdict, unless `onFailure: "block"` blocks. The adapter's temporary file is not read.
- `onFailure: "block"` gives Claude Code's sentences, but its last sentence names `PI_CLAUDE_MARKETPLACE_DEBUG=1`, because Claude Code's `--debug` does not exist here (amends D-RG14-03). A failed `PreToolUse` hook without it also shows Claude Code's line that the hook did not check the action.
- An `input` that is not an object makes the hooks file malformed on every event, by the project's own rule (D-RG2-02). Claude Code drops the whole plugin only on `PreToolUse`, `PermissionRequest` and `PreSkillShellCommand`, and ignores the one entry on other events (`17-UPSTREAM-PROBE.md`, part A).
- On an `mcp_tool` hook, each `onFailure` value that is set and is not `"continue"` acts as `"block"`, as in Claude Code (same probe).
- Deep input: An `input` nested over 256 levels refuses on `PreToolUse`, blocks on `UserPromptSubmit` and `UserPromptExpansion` as Claude Code does, and gives no verdict elsewhere.
- Two hooks with equal `server`, `tool`, `input` JSON text and `if` run once. The hooks are not queued. The user's `approveTools` and `autoAuth` stay in force. No retry of our own.

### Rules for the plans

- Each scenario runs under the MCP profile that its outcome needs, with the tags of `cucumber.json`: a call under the adapter, the unsupported row under the built-in MCP.
- The six scenarios that use `mcp_tool` as their unsupported example get another example before the type turns on (`14-RESEARCH.md`, Q11).
- The research runs live in `/var/tmp/rg/p14-research/`. The plan that writes the `docs/research/` file copies each cited result.

</decisions>

<canonical_refs>
## Canonical References

- `14-RESEARCH.md`; `14-UPSTREAM-PROBE.md`; Phase 1 summaries; `11-CONTEXT.md` (`onFailure`)
- Source: `domain/mcp-implementation.ts`, `bridges/hooks/dispatch.ts`, `bridges/hooks/mcp-server-table.ts`, `domain/hooks-resolution.ts`, `platform/subagent-bus.ts` (the form of a bus client)

</canonical_refs>
