# pi-mcp-adapter: one hanging server delays the calls to every other server

Patch: no patch exists; this report is not filed.
Repository: https://github.com/nicobailon/pi-mcp-adapter
Package version: 7.0.1, read as source, 2026-12-23.

## Problem: a call waits until every startup server is done

At its first start, the adapter has no saved tool list for a server. It then connects that server during startup, whatever its lifecycle is (`init.ts:396-401`). It connects these servers in parallel and waits for all of them (`init.ts:409`). A later pass over the servers without a saved list waits too (`init.ts:550`). The runtime counts as ready only after that.

A call through `pi-mcp-adapter:runtime-tool-call:v1` first waits for the runtime, for at most 30 seconds (`INIT_WAIT_TIMEOUT_MS`, `index.ts:73`, `index.ts:1332-1335`). So a server that hangs at start holds back a call to a server that is connected and healthy.

Measured with 7.0.1 and Pi 1.9.1 on 2026-12-23, in two runs that differed only in the load order of the extensions. The configuration held a healthy server and one whose program never answered.

| Call to the healthy server | Result |
| --- | --- |
| first | failed after 30 seconds: `MCP initialization is still in progress after 30000ms` |
| second | failed after 30 more seconds, with the same text |
| third | worked after about 2 seconds, once the hanging server had timed out |

After `/new` in the same process, with saved tool lists, the same call took 169 ms in one run and 200 ms in the other. A server that only starts slowly delays its own calls as expected: with a start of 4 seconds, the first call to it took 5.3 seconds.

### Why it matters here

pi-claude-marketplace runs the `mcp_tool` hooks of Claude Code plugins through this event, and a hook can guard every tool call. If one of the user's servers hangs at the first start, each such hook holds the session for up to 30 seconds and then gives no answer.

### Claude Code, for contrast

Claude Code's [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) says that a hook on a blocking event waits for the hook's own server while that server connects (2.1.281). No run measured Claude Code with one healthy and one hanging server.

## Draft issue

**Title:** Serve a runtime tool call as soon as its own server is connected

**Body:**

```markdown
At the first start with no saved tool lists, the adapter connects every server before its runtime is ready (`init.ts:396-409` and `init.ts:550` in 7.0.1). A call through `pi-mcp-adapter:runtime-tool-call:v1` waits for the runtime, for at most 30 seconds (`index.ts:73`, `index.ts:1332-1335`).

With one server whose program never answers, calls to another, healthy server failed twice, after 30 seconds each, with `MCP initialization is still in progress after 30000ms`. The third call worked, after the hanging server had timed out.

Could a call that names its `server` wait for that server only? If the server is connected, the call could run while the others still start.

Use case: an extension runs hooks that call one MCP server before each tool call. A different server that hangs at start now delays each of those calls by 30 seconds.
```
