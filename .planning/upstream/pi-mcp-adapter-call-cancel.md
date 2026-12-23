# pi-mcp-adapter: a runtime tool call cannot be cancelled

Patch: no patch exists; this report is not filed.
Repository: https://github.com/nicobailon/pi-mcp-adapter
Package version: 7.0.1, read as source, 2026-12-23.

## Problem: the caller can stop waiting, but the server call goes on

Another extension calls an MCP tool with the event `pi-mcp-adapter:runtime-tool-call:v1`. The request type holds `version`, `tool`, `args`, `server` and `result` (`index.ts:175-183`). It has no signal and no time limit.

The handler then calls `executeCall(callState, request.tool, request.args, request.server, getPiTools, undefined, "script")` (`index.ts:1339`). The `undefined` stands where `executeCall` takes `signal?: AbortSignal` (`proxy-modes.ts:1422-1429`). That function already joins the signal with the runtime's own signal (`proxy-modes.ts:1435`) and reports a cancelled call as `aborted`. So the adapter can cancel a call, but a caller of the event has no way to ask for it.

### Why it matters here

pi-claude-marketplace installs Claude Code plugins. A plugin's hook of the type `mcp_tool` calls a tool through this event, and the hook has a timeout. When the timeout ends, the hook gives no answer and the user's action goes on. The server keeps working on a call that nobody waits for, and a tool with side effects can still finish them later. The same holds when the user stops the action.

### Claude Code, for contrast

Claude Code 2.1.348 cancels the call. With a timeout of 2 seconds and a tool that answers after 4, it sent the server `notifications/cancelled` when the timeout ended (measured 2026-12-16).

## Draft issue

**Title:** Accept an `AbortSignal` on the runtime tool-call event

**Body:**

```markdown
A caller of `pi-mcp-adapter:runtime-tool-call:v1` cannot cancel its call. The request has no signal (`index.ts:175-183` in 7.0.1), and the handler passes `undefined` to `executeCall` where that function takes one (`index.ts:1339`, `proxy-modes.ts:1422-1429`).

Please add an optional `signal?: AbortSignal` to the request and pass it to `executeCall`. `executeCall` already joins it with the runtime's signal, so a cancelled call would end as `aborted` like a cancelled proxy call. A request without the field would work as it does today. It would help if the signal also ended the wait for the runtime that comes before `executeCall`.

Use case: an extension runs a hook that calls an MCP tool and has its own timeout. When the timeout ends or the user stops the action, the extension stops waiting, but the server goes on with the call.
```
