# pi-mcp-adapter: a failed runtime tool call loses the tool's error text

Patch: no patch exists; this report is not filed.
Repository: https://github.com/nicobailon/pi-mcp-adapter
Package version: 7.0.1, read as source, 2026-12-23.

## Problem: the caller gets a code and not the reason

When an MCP tool answers with `isError: true`, `executeCall` returns the tool's content and sets `details.error` to `tool_error` (`proxy-modes.ts:1911-1928`). The handler of `pi-mcp-adapter:runtime-tool-call:v1` reads only `details.error` and gives back `{ok: false, error: Error("MCP tool call failed: tool_error")}` (`index.ts:1342-1343`). It drops the content, and the result type has no other field for it (`index.ts:171-173`).

The other failures lose their text in the same way. `call_failed`, `connect_failed` and `auth_required` carry a `details.message`, and the caller sees only the code.

Measured with 7.0.1 and Pi 1.9.1 on 2026-12-23: a tool that answered with `isError` and a text gave `MCP tool call failed: tool_error`, and nothing else reached the caller.

### Why it matters here

pi-claude-marketplace runs the `mcp_tool` hooks of Claude Code plugins through this event. When such a hook fails, the user needs the reason to repair it. With 7.0.1 the extension can only show a fixed sentence that says the tool returned an error.

### Claude Code, for contrast

Claude Code 2.1.357 shows the server's text for a failed hook. After `/compact`, the line for a tool that answered with `isError` and the text `ERR` read `PostCompact [srv/act] failed: ERR` (measured 2026-12-23).

## Draft issue

**Title:** Return the tool's content when a runtime tool call fails

**Body:**

```markdown
When a tool answers with `isError: true`, a caller of `pi-mcp-adapter:runtime-tool-call:v1` gets `{ok: false, error}` with the text `MCP tool call failed: tool_error`. The tool's own text is dropped (`index.ts:1342-1343` in 7.0.1), although `executeCall` returned it in `content`.

Please add an optional `result` to the failed answer, `{ok: false, error, result?}`, and set it to what `executeCall` returned. The caller could then read `result.content` and `result.details.error`. Callers that read only `error` would see no change.

The same field would carry `details.message` for `call_failed`, `connect_failed` and `auth_required`.

Use case: an extension runs a hook that calls an MCP tool. When the tool reports an error, the user needs to read what the server said.
```
