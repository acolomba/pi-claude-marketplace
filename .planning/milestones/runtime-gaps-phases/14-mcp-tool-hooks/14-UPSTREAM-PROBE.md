# Phase 14: MCP Tool Hooks - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-mcp-adapter 7.0.1 and pi-subagents 0.89.2 (the copies in `node_modules/.cache/optional-peers/node_modules/`, the declared floors).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `mcp.md`, and `changelog.md`, downloaded 2026-12-16 (they describe 2.1.351). Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 11 to 13 probes (`unshare -rnm`, `env -i`, a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, `ANTHROPIC_BASE_URL` at a local stub that logs every request body, `--debug-file`, stream-json with `--include-hook-events`). The MCP server is a small stdio server written for the probe (`<rig>/mcpsrv.mjs`): `echo` answers `{}`, `act` answers by its `kind` argument (JSON text, plain text, `structuredContent`, `isError`, two text parts, an image, an empty answer, a slow answer), it logs every message it gets, and it answers an unknown tool with a JSON-RPC error. The user server came from `--mcp-config`, the plugin server from a `--plugin-dir` plugin `p1` with `.mcp.json` (server `db`). Runs: `subst` (substitution, hooks on the hook's own call, `SessionStart`), `answers` (twelve answer shapes on `PreToolUse`), `events` (`UserPromptSubmit`, `PostToolUse`, `Stop`), `fail` and `fail2` (`onFailure`, missing tool, missing server, `timeout`), `plug` (server names, permission rules), `disallow` (`--disallowedTools`), `loop` (an `mcp_tool` hook on the tool it calls). No request left the namespace, and no model request reached any account.
- `[pi-probe]`: a sandboxed Pi 1.9.1 run (the same namespace, `PI_OFFLINE=1`, a throwaway `PI_CODING_AGENT_DIR`, `--model faux/faux-r` from pi-ai's faux provider registered by the probe extension `<rig>/ext14.ts`, pi-subagents 0.89.2 by `-e`). With the adapter, the agent dir's `settings.json` lists the adapter and `mcp-adapter.json` holds the probe server twice, as `srv` and as `plugin_p1_db_` with `toolPrefix: "mcp"` (the key this extension writes). Runs: `ad-print`, `ad-json`, `ad-rpc`, `ad-tui` (the adapter event from `session_start`, `before_agent_start`, `tool_call`, `tool_result`, and `agent_settled`), `ad-bg` (a pi-subagents background child), `ad-approve` (`approveTools: true`), `bi-print`, `bi-print2` (Pi's built-in MCP, a server registered with `pi.registerMcpServer`, `exposure` default and `direct`).
- `[pi 1.9.1 <file>:<lines>]`, `[pi-mcp-adapter 7.0.1 <file>:<lines>]`, `[pi-subagents 0.89.2 <file>:<lines>]`: read in the installed copy this session.
- `[repo <file>:<lines>]`: read with `git show 986b0e6c:<path>` this session, relative to `extensions/pi-claude-marketplace/`.

Paths: `<tmp>` is a probe tree, `<rig>` the probe rig, `<claude-binary>` the installed CLI, `<proj>` the probe project, `<uuid>` an id.

## 1. The hook's fields

- `server` (required), `tool` (required), `input` (optional), `onFailure`, `timeout` `[docs]` hooks.md:566-640. `onFailure` on `mcp_tool` came in 2.1.328 `[docs]` changelog.md:2623, hooks.md:979. The type came in 2.1.118 `[docs]` changelog.md:12436.
- Substitution `[probe]` subst. The server got these arguments for `PreToolUse` on `Bash` (`echo ran-tool`):

| `input` value in the hook | Value the server got |
|---|---|
| `"${tool_input.command}"` | `"echo ran-tool"` |
| `"pre-${tool_input.command}-post"` | `"pre-echo ran-tool-post"` |
| `"${tool_input}"` (an object) | `"{\"command\":\"echo ran-tool\",\"description\":\"probe\"}"`, a JSON string, not an object |
| `"${nope.deep}"` (no such path) | `""` |
| `5`, `true` | `5`, `true` (unchanged) |
| `["${tool_name}", 7]` | `["Bash", 7]` (array items are substituted) |
| `{"d": "${tool_input.description}"}` | `{"d": "probe"}` (nested objects are substituted) |
| `"${tool_name}/${hook_event_name}"` | `"Bash/PreToolUse"` |
| `"$${tool_name}"` | `"$Bash"` (no escape form) |
| `"$tool_name"` | `"$tool_name"` (only `${...}` is read) |
| `"${session_id}"`, `"${cwd}"` | the session id, the session's directory |

  On `PostToolUse`, `"${tool_response}"` gave the response as a JSON string and `"${tool_response.stdout}"` gave `"ran-tool"`; on `Stop`, `"${last_assistant_message}"` gave `"Done."`. `[docs]` hooks.md:566-640 ("String values support `${path}` substitution from the hook's JSON input").
- Server names `[probe]` plug, with plugin `p1` and its server `db`:

| `server` | Result |
|---|---|
| `plugin:p1:db` | called |
| `db` | `MCP server 'db' not connected` |
| `plugin_p1_db` | `MCP server 'plugin_p1_db' not connected` |
| `mcp__srv` | `MCP server 'mcp__srv' not connected` |
| `srv` (a user server) from the plugin's own hook | called |

  `[docs]` mcp.md:865-873 and hooks.md:566-640: a plugin server registers as `plugin:<plugin>:<server>`, and that is the name an `mcp_tool` hook uses.
- A missing server: `MCP server 'ghost' not connected`, outcome `error`, non-blocking; with `onFailure: "block"` the call is refused (section 2) `[probe]` fail. Debug log: `Hooks: mcp_tool hook skipped — MCP server 'ghost' not connected`.
- A missing tool: Claude Code does not check the server's tool list; it calls the tool. The server's JSON-RPC error `Unknown tool: nope` became a non-blocking hook error; with `onFailure: "block"` the call was refused `[probe]` fail2. When the probe server answered an unknown tool with a normal result, the hook used that answer `[probe]` fail.
- `timeout`: seconds, default 600 s for `mcp_tool` `[docs]` hooks.md:937-945. With `timeout: 2` and a 4 s answer, the hook ended as `Hook cancelled` after 2 s, Claude Code sent the server `notifications/cancelled` (`reason: "AbortError: The operation was aborted."`), and the tool call went ahead; with `onFailure: "block"` it was refused as `timed out` `[probe]` fail, fail2.
- A server that is still connecting: blocking events wait for it up to `MCP_TIMEOUT` within the hook's timeout; other events do not wait `[docs]` hooks.md:566-640, changelog.md:7134 (2.1.281). Not probed.
- `SessionStart` at launch: `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`, outcome `error`, exit code 1 `[probe]` subst. A later `SessionStart` (`clear`, `compact`) runs them `[docs]` hooks.md:566-640. Not probed.
- Debug lines: `Hooks: mcp_tool calling srv/echo with 2 arg(s)` `[probe]` subst.

## 2. The answer

`[probe]` answers, events, fail, fail2. Claude Code joins the text parts of the result with a line break, puts `[image]` for an image part, ignores `structuredContent`, and reads the joined text as a hook's JSON output:

| Server result | Hook output | On `PreToolUse` |
|---|---|---|
| one text part, deny JSON | the JSON | refused: `PreToolUse:Bash hook error: R-json` |
| one text part, `hello plain` | `hello plain` | goes ahead, nothing shown to the model |
| text `structured-text-part` plus `structuredContent` (deny JSON) | `structured-text-part` | goes ahead (`structuredContent` ignored) |
| no text, only `structuredContent` | `""` | goes ahead |
| `isError: true`, text deny JSON | outcome `error`, exit code 1, the text as `stderr` | goes ahead (non-blocking error) |
| two text parts, deny JSON first | `<json>\nsecond part` | goes ahead (not JSON as a whole) |
| two text parts, deny JSON second | `first plain\n<json>` | goes ahead |
| an image | `[image]` | goes ahead |
| an image and deny JSON | `[image]\n<json>` | goes ahead |
| `content: []` | `""` | goes ahead |
| `{"hookSpecificOutput":{"additionalContext":"CTX-ctx",...}}` | the JSON | goes ahead; the model got `PreToolUse:Bash hook additional context: CTX-ctx` |
| `{}` | `{}` | goes ahead |

Other events `[probe]` events:

- `UserPromptSubmit`, plain text `UPS-PLAIN-TEXT`: the model got `UserPromptSubmit hook success: UPS-PLAIN-TEXT` in a system reminder (the 2.1.347 fix, `[docs]` changelog.md:336).
- `PostToolUse`, `{"decision":"block","reason":"POST-BLOCK","hookSpecificOutput":{...,"additionalContext":"POST-CTX"}}`: the tool result carried `PostToolUse:Bash hook blocking error from command: "srv/act": POST-BLOCK` and `PostToolUse:Bash hook additional context: POST-CTX`. The label names the hook as `"<server>/<tool>"`.
- `Stop`, `{"decision":"block","reason":"STOP-BLOCK"}` once, then `{}`: the model got `Stop hook blocking error from command: "srv/act": STOP-BLOCK` and the `Stop hook feedback:` block, and answered again; the second `Stop` ended the turn.

`onFailure: "block"` on `PreToolUse` `[probe]` fail, fail2; `[docs]` hooks.md:1023:

| Cause | Refusal text after the fixed first sentence |
|---|---|
| `isError: true` | `The MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see them, start Claude Code with --debug and try again: they go to its debug log.` |
| plain text, and `{"reason":"only-reason"}` | `The MCP tool's answer is not a hook's JSON output, {} or empty. Details are left out ...` |
| JSON-RPC error (missing tool) | `The call to the MCP server failed. Details are left out ...` |
| missing server | `MCP server 'ghost' not connected` |
| past `timeout` | the first sentence with `timed out` |

The fixed first sentence: `PreToolUse:Bash hook error: [srv/act]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.` The debug log keeps the left-out text: `Hooks: srv/act failed, and its block leaves this out: ERRTEXT`.

- An answer over 16 MiB on `PreToolUse` refuses the call `[docs]` changelog.md:3941 (2.1.321). Not probed.
- `[binary-read]`: `The MCP tool returned an error.`, `The MCP tool's answer is not a hook's JSON output, {} or empty.`, `MCP tool hook not run: `, `An MCP tool hook can't run because the input in its definition is nested more than `, `Hooks: mcp_tool hook error: `, `Hooks: stopped waiting for MCP server '`.

## 3. The hook's own call: hooks, permission, loops

- No tool hooks for the hook's own call: with logging `command` hooks on `PreToolUse` and `PostToolUse` for every tool, only the model's `Bash` call was logged, never `mcp__srv__echo` `[probe]` subst. With an `mcp_tool` hook on `PreToolUse` and `PostToolUse` for `mcp__srv__.*` that calls `srv/echo`, a model call of `mcp__srv__echo` gave exactly three server calls (pre-hook, model, post-hook) and no repeat `[probe]` loop.
- No permission check: the hook called `srv/echo` with no allow rule for it `[probe]` subst; a `permissions.deny` rule for `mcp__srv__act`, a `permissions.ask` rule for `mcp__plugin_p1_db__act`, and `--disallowedTools mcp__srv__act` did not stop the hook's call `[probe]` plug, disallow. `[binary-read]`: `a hook's call skips the permission check`, `because a hook's call skips your permission rules. Remove this mcp_tool hook or point it at another server.`
- Refusals the binary names that these probes did not reach `[binary-read]`: `Hooks can't call tools of MCP server '', because that tool is blocked in this session.`; `needs a person's approval, which a hook's call can't ask for, so this hook gave no verdict.`; a server marked as running on the person's own computer refuses a hook's call in a remote session; `when a subagent or a background session may have fired them, because the server would read the call as the main session's`; `Hooks: mcp_tool hook for " was removed from this session`.

## 4. Routes from a Pi event handler to an MCP tool

### pi-mcp-adapter 7.0.1: `pi-mcp-adapter:runtime-tool-call:v1`

- The contract: emit `{version: 1, tool, args?, server?}` on `pi.events`; during `emit()` the adapter sets `result` to a promise of `{ok: true, result: AgentToolResult} | {ok: false, error: Error}` `[pi-mcp-adapter 7.0.1 index.ts:168-183]`. The handler takes the session context of the adapter's own `session_start`, waits for its runtime, and runs `executeCall(..., "script")`; a denial or a tool error resolves as `{ok: false, error: "MCP tool call failed: <code>"}` `[pi-mcp-adapter 7.0.1 index.ts:1318-1347]`. The call goes through the adapter's lookup and approval and does not run Pi's `tool_call`/`tool_result` hooks `[pi-mcp-adapter 7.0.1 docs/tools.md:206, 256, 264]`.
- It works from `before_agent_start`, `tool_call`, `tool_result`, and `agent_settled` in `print`, `json`, `rpc`, and `tui`, and in a pi-subagents background child (`PI_SUBAGENT_CHILD=1`, the adapter listed in `settings.json`; the child started its own server process) `[pi-probe]` ad-print, ad-json, ad-rpc, ad-tui, ad-bg.
- From `session_start` it depends on handler order: with the probe extension loaded before the adapter, the call got `MCP runtime tool calls require an active Pi session`; with the adapter loaded first, it succeeded `[pi-probe]` ad-json, ad-rpc. The adapter records the context at the end of its own `session_start` handler `[pi-mcp-adapter 7.0.1 index.ts:1752-1754]`. Claude Code does not run `mcp_tool` hooks on the launch `SessionStart` anyway (section 1).
- No Pi `tool_call` fired for the runtime calls; only the model's `bash` was seen `[pi-probe]` ad-print. So no loop through the extension's own hooks.
- Names: `server: "plugin_p1_db_"` with `tool: "act"` called the plugin server; `tool: "plugin_p1_db__act"` and `tool: "mcp__plugin_p1_db__act"` with no `server` were also accepted `[pi-probe]` ad-json. `server: "ghost"` gave `server_not_found`, `tool: "nope"` gave `tool_not_found` `[pi-probe]` ad-print. The key is `generatedMcpServerKey`, `plugin_<plugin>_<server>_` `[repo domain/name.ts:687-698]`.
- Answers `[pi-probe]` ad-print, ad-json: `result.content` has the text parts, `structuredContent` added as a text part (`structuredContent:\n{...}`), an image part kept, and `(empty result)` for `content: []`; `result.details.mcpResult` holds the server's raw result (`{content: [...], structuredContent: {...}}`). `isError: true` gave `ok: false`, `error: "MCP tool call failed: tool_error"`, and no result, so the tool's error text does not reach the caller.
- Approval: with `approveTools: true` on the server, the call ended `approval_required` in `print` `[pi-probe]` ad-approve. Approval applies only when the user sets `approveTools` `[pi-mcp-adapter 7.0.1 tool-approval.ts:71-101]`.
- No timeout and no cancel in the request: the request has no signal or time limit `[pi-mcp-adapter 7.0.1 index.ts:173-183]`, and the runtime handler passes `undefined` in the `signal` position of `executeCall` `[pi-mcp-adapter 7.0.1 index.ts:1339, proxy-modes.ts:1422-1429]`. A caller can stop waiting; the server call goes on.
- `pi-mcp-adapter:protocol:v1` is not a tool route: its namespaces exclude core methods, which "must continue through the adapter's existing APIs and approval paths" `[pi-mcp-adapter 7.0.1 runtime-protocol.ts:54-56]`.

### Pi 1.9.1 built-in MCP

- An event handler's context has no `executeTool`. The context keys at `agent_settled` were `abort, compact, cwd, getContextUsage, getSystemPrompt, hasPendingMessages, hasUI, isIdle, isProjectTrusted, mode, model, modelRegistry, scopedModels, sessionManager, shutdown, signal, thinkingLevel, ui` `[pi-probe]` bi-print2. `executeTool` exists only on `ExtensionToolContext`, "Context passed to tool `execute()`" `[pi 1.9.1 dist/core/extensions/types.d.ts:280-306]`; the runner adds it only in `createToolContext` `[pi 1.9.1 dist/core/extensions/runner.js:707-737]`.
- `pi.getAllTools()` gives `ToolInfo` with no `execute` `[pi 1.9.1 dist/core/extensions/types.d.ts:1590-1595]`; the probe saw `mcp__srv__echo` with keys `description, exposure, name, namespace, outputSchema, parameters, ...` and no function `[pi-probe]` bi-print2.
- The built-in keeps its connections in the closure of `createMcpExtension` and emits nothing on `pi.events` (no `pi.events` use in `dist/extensions/mcp/*.js`) `[pi 1.9.1 dist/extensions/mcp/index.js:1-26, 199]`.
- Inside a tool's own `execute`, `ctx.executeTool("mcp__srv__act", ...)` called the server with `exposure: "direct"`, and Pi fired `tool_call` for the nested call (id `<parent id>/1`) `[pi-probe]` bi-print2; with the default exposure (`codemode`) the same call got `Tool mcp__srv__act not found` `[pi-probe]` bi-print. Nested calls run "through the agent's tool pipeline with the session's hooks" `[pi 1.9.1 dist/core/agent-session.js:456-480]`.
- A tool context kept from an earlier `execute` still worked from `agent_settled` and reused the nested id `<parent id>/1` `[pi-probe]` bi-print2. It needs a model call of the extension's own tool first, so it is not a route an event handler has.
- Pi's own MCP client is exported: `@earendil-works/pi-mcp` 1.9.1 exports `McpClient`, `StdioTransport`, and `StreamableHttpTransport` (`dist/index.d.ts:2, 13-14`), and `@earendil-works/pi-coding-agent` exports `createMcpExtension` with a transport factory (`dist/index.d.ts:33`). A client of the extension's own opens a second connection to the server, apart from the built-in's.

## 5. This codebase (commit `986b0e6c`)

- `[repo domain/components/hooks/handler-types.ts:20-46]`: `mcp_tool` is a Claude type on every admitted event (`EVERY_TYPE` or `NO_MODEL_TYPES`; `SessionStart` is `["command", "mcp_tool"]`), and `RUNNABLE_HANDLER_TYPES` is `["command"]`, so an `mcp_tool` hook is `not-yet`.
- `[repo domain/name.ts:687-710]`: the adapter key `plugin_<plugin>_<server>_` (`generatedMcpServerKey`) and the built-in name `plugin_<plugin>_<server>` (`builtinMcpServerName`), both from `claudeMcpServerName`.

## Decision inputs

### (a) The route under pi-mcp-adapter

- Claude Code: calls the tool on the session's connection, with no tool hooks and no permission check (sections 1, 3).
- The adapter event does the same from every handler the hooks bridge uses, in every mode and in a background child, with no Pi tool hooks (section 4).
- Recommendation: ship it. Map `plugin:<plugin>:<server>` to the adapter key `plugin_<plugin>_<server>_`, pass `tool` as written, and any other name as written (a user server under the adapter's own name). Named differences: `approveTools` set by the user refuses the call (Claude Code skips approval); the `session_start` call depends on handler order, which matters only for a compaction `SessionStart` that the bridge runs from a later event.

### (b) The route under Pi's built-in MCP

- Pi 1.9.1 gives an event handler no call into the built-in's connections (section 4).
- Options: A. a named Pi gap (D-RG-02: no request to Pi); the hook does not run under the built-in profile, and install reports it. B. a client of the extension's own through `@earendil-works/pi-mcp`: a second server process or HTTP session per server, no shared sign-in, a new import of a package the extension does not declare, a spawn outside `child-process-chokepoint`; these are project rules, so B is a maintainer question, not a state-3 reason. C. a kept tool context: needs a model call first (section 4); not viable.
- Recommendation: A, with B put to the maintainer. A server that keeps state would see two clients under B, where Claude Code uses one.

### (c) Reading the answer

- Recommendation: rebuild Claude Code's text from `details.mcpResult`, not from `result.content`: join the text parts with a line break, `[image]` for an image, ignore `structuredContent`, `""` for no text. Then the shared hook-output reader decides, as for a `command` hook's stdout. `ok: false` with `tool_error` is the `isError` case: a non-blocking error, or a block under `onFailure: "block"`; the message can name no detail, which matches Claude Code's block text (section 2), and the debug log gets the error code.
- The `onFailure: "block"` rule: a non-empty answer that is not `{}` and not JSON that sets a hook output field other than `reason` blocks, with Claude Code's sentence per cause (section 2).

### (d) Substitution

- Recommendation: substitute every string in `input`, recursively through arrays and objects; a whole object or array value becomes JSON text; a missing path becomes `""`; leave non-strings and `$name` alone (section 1).

### (e) Timeout

- Claude Code: default 600 s; at the limit, no verdict (or a block under `onFailure: "block"`) and a `notifications/cancelled` to the server (section 1).
- The adapter request has no signal (section 4). Recommendation: race the hook's `timeout` and stop waiting; record that the server's call is not cancelled. Draft request to pi-mcp-adapter (optional): "Accept an `AbortSignal` (or `timeoutMs`) on `runtime-tool-call:v1` and pass it to `executeCall`, so a caller can cancel the server call."

### (f) Re-entrancy

- Under the adapter, the call fires no Pi `tool_call` (section 4), as in Claude Code (section 3). A guard is still worth keeping against an `mcp_tool` hook whose answer path ever runs through Pi's tool pipeline (the built-in's `executeTool` fires `tool_call`, section 4).

## Not verified

- `mcp_tool` on a later `SessionStart` (`clear`, `compact`), `PostToolUseFailure`, `PreCompact`, `PostCompact`, `SessionEnd`, `StopFailure`, `UserPromptExpansion`, `PostModelSwitch`, `SubagentStart`, `SubagentStop`.
- A server that is still connecting, a `cached` server, an HTTP server, a server that needs sign-in; the 16 MiB rule.
- Which condition gives `Hooks can't call tools of MCP server '', because that tool is blocked in this session.` and the approval refusal (section 3).
- An `mcp_tool` hook inside a Claude Code subagent.
- Under the adapter: a server that fails to start, `lazy` and `keep-alive` lifecycles, output-guard truncation of a large answer, a server error from `connect_failed` or `server_backoff`.
