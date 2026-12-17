# Phase 14: MCP Tool Hooks - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning (the probe is the research)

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

### Questions for the planner

- Server names with characters that the adapter changes, and a server that is still starting.
- Each scenario runs under both MCP profiles: a call under the adapter, the unsupported row under the built-in one.

</decisions>

<canonical_refs>
## Canonical References

- `14-UPSTREAM-PROBE.md`; Phase 1 summaries; `11-CONTEXT.md` (`onFailure`)
- Source: `domain/mcp-implementation.ts`, `bridges/hooks/dispatch.ts`, `bridges/hooks/mcp-server-table.ts`, `domain/hooks-resolution.ts`, `platform/subagent-bus.ts` (the form of a bus client)

</canonical_refs>
