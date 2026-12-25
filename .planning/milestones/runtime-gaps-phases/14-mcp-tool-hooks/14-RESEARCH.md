# Phase 14: MCP Tool Hooks - Research

**Researched:** 2026-12-23
**Domain:** Claude Code `mcp_tool` hooks, run over pi-mcp-adapter's event call
**Confidence:** HIGH for measured behavior, MEDIUM for the design (it rests on code reading, not on a prototype)

<user_constraints>

## User Constraints (from CONTEXT.md)

[VERIFIED: .planning/phases/14-mcp-tool-hooks/14-CONTEXT.md:7-52]

### Phase Boundary

A hook of the type `mcp_tool` calls the named tool of the named server when pi-mcp-adapter serves MCP. With Pi's built-in MCP, the type stays unsupported, with the Pi limit named.

Out of this phase: an MCP client of our own (milestone scope, group D); any change to Pi (D-RG-02).

### Locked Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Upstream evidence

- `14-UPSTREAM-PROBE.md`, Claude Code 2.1.348, Pi 1.9.1, pi-mcp-adapter 7.0.1. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### The routes (D-RG14-01; HTYP-07)

- **pi-mcp-adapter:** its `runtime-tool-call:v1` event, from every handler that the probe proved, in each mode and in a background child. One small client in `platform/` holds the event names and checks each answer.
- **Pi's built-in MCP:** a Pi limit. An event handler has no call that reaches an MCP tool. The plugin reports the hook as unsupported under that implementation, and the same plugin supports it under the adapter. The verdict follows the active implementation, like the MCP verdict of a plugin (MSEL-01).

#### The call (D-RG14-02)

- `server` is `plugin:<plugin>:<server>` for a plugin's server, or the name of a server of the user. Another form fails as "not connected", as in Claude Code.
- `${path}` in each string of `input`, also in lists and nested objects: an object becomes JSON text, a missing path an empty string, and other types stay.
- The hook's timeout (600 seconds by default) ends the wait. The adapter has no cancel signal, so the server may go on: a named gap of pi-mcp-adapter, with a drafted request.
- The call runs no tool hooks, and a hook never starts itself.

#### The answer (D-RG14-03)

- Built from the raw result as Claude Code does: the text parts joined by a line break, read by the result reader of Phase 1. An error result is an error that does not block, and `onFailure: "block"` gives Claude Code's fixed sentences. The adapter drops the server's text for an error: named beside the cancel signal.

### Claude's Discretion

CONTEXT.md has no such section. It leaves these questions for the planner:

- Server names with characters that the adapter changes, and a server that is still starting.
- Each scenario runs under both MCP profiles: a call under the adapter, the unsupported row under the built-in one.

### Deferred Ideas (OUT OF SCOPE)

CONTEXT.md has no such section. The two exclusions under Phase Boundary apply.

</user_constraints>

Paths below are relative to `extensions/pi-claude-marketplace/` unless they start with another top folder. `<adapter>` is the installed pi-mcp-adapter 7.0.1. "CC run" names an offline Claude Code 2.1.357 run and "Pi run" an offline Pi 1.9.1 run. Both used a stub model and a stub MCP server. See Sources.

## Summary

The adapter's event works from every Pi event that the hooks bridge uses, with two exceptions that depend on extension load order: `session_start` when this extension loads first, and `session_shutdown` when the adapter loads first. Pi's built-in MCP has no route.

The best design changes little. Always stage an `mcp_tool` hook, record that it exists, and compute "unsupported" when a row is read, as the project already does for MCP servers. No resolver caller gains an argument. When the user adds or removes pi-mcp-adapter, the rows and the dispatch follow after a reload, with no plugin command.

Claude Code 2.1.357 keeps every sentence that the 2.1.348 probe recorded. The changelog through 2.1.357 changes no phase decision. This session adds the dedupe key, the load checks, the queue rule, and the later `SessionStart` runs.

**Primary recommendation:** add `mcp_tool` to the runnable types, derive the unsupported kind in `effectiveMcpCompatibility`, and add one executor beside `http-exec.ts` over one bus client, `platform/mcp-tool-call.ts`.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|---|---|---|---|
| Runnable type, record fact, verdict | `domain/` | `persistence/`, `orchestrators/plugin/` | The verdict is pure. The active implementation is already an input there. |
| Bus call and its answer check | `platform/` | none | Same form as `platform/subagent-bus.ts`. The peer is never imported. |
| Server name to adapter key | `bridges/hooks/` | `domain/name.ts` | The hooks runtime already holds each scope's server table. |
| `${path}` substitution, answer text, failure cause | `domain/components/hooks/` | `bridges/hooks/` | Pure functions, easy to cover alone. |
| Executor, deadline, trust, generation | `bridges/hooks/` | none | Same place as the HTTP executor. |
| Rows, `info`, marker | `orchestrators/plugin/` | `shared/concerns/soft-dep.ts` | Existing row composers. |

<phase_requirements>

## Phase Requirements

| ID | Description | Research support |
|---|---|---|
| HTYP-07 | "An `mcp_tool` hook calls the named tool of the named plugin server on each route that lets an extension call an MCP tool, and reads the answer as Claude Code does. A route with no such call (Pi's built-in MCP at 1.9.1) closes as a named Pi gap with no request to Pi (D-RG-02), and the plugin reports the hook as unsupported under that implementation." [VERIFIED: .planning/REQUIREMENTS.md:70] | Route evidence: `14-UPSTREAM-PROBE.md` section 4 and Q5 below. Verdict: Q1. Call: Q2 to Q4. Answer: Q6. |

HTYP-07 can close as: shipped under pi-mcp-adapter, a named Pi gap under the built-in MCP.

</phase_requirements>

## Project Constraints (from AGENTS.md)

- Claude Code's behavior is the default. Only a recorded decision with an ID or a Pi capability gap licenses a difference.
- NFR-5: `list`, `search`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply` use no network. A new network use needs a decision row in `.planning/PROJECT.md`.
- `platform/pi-api.ts` is the only import site of the Pi API. No stdio, no `console`, no direct `ctx.ui.notify`.
- 100% direct coverage for each source-test pair. Fallow dead code, health, and duplication gates apply.
- A user-visible change ships with a cucumber scenario that fails without it.
- Pass dependencies as parameters. Add no test-only module seams.
- Each plan `SUMMARY.md` has `## Threat Flags`.
- Comments cite decision IDs, never phase or plan numbers.

## Standard Stack

No new package. [VERIFIED: the phase needs only what is installed]

| Part | Version | Use |
|---|---|---|
| pi-mcp-adapter (optional peer) | 7.0.1 | Serves the call through `pi.events`. Never imported. |
| `@earendil-works/pi-coding-agent` | 1.9.1 | Event bus and lifecycle events |
| `typebox` | already a dependency | Checks each bus answer |

### Alternatives considered

| Instead of | Could use | Why not |
|---|---|---|
| The adapter's event | `@earendil-works/pi-mcp`'s `McpClient` | Out of scope. It opens a second connection to each server. |
| The adapter's event | `ctx.executeTool` kept from an earlier tool call | Needs a model call of our own tool first (`14-UPSTREAM-PROBE.md` section 4). |

## Environment Availability

| Dependency | Needed by | Available | Version | Fallback |
|---|---|---|---|---|
| Node | everything | yes | 26.15.1 | none needed |
| pi-mcp-adapter in the optional-peer cache | integration and cucumber | yes | 7.0.1 | `node scripts/install-test-peers.mjs` |
| Claude Code CLI | upstream evidence only | yes | 2.1.357 | the recorded probe |

## Package Legitimacy Audit

Not applicable. The phase installs no package.

## Architecture Patterns

### System architecture diagram

```text
hooks.json / SKILL.md hooks
        |
        v
  parse + partition ---- mcp_tool counts as runnable ----> staged hooks.json
        |                                                        |
        v                                                        v
  record fact: "has an mcp_tool hook"                      routing table
        |                                                        |
        v                                                  Pi event fires
  read time: active implementation?                              |
   adapter -> supported                                matcher, `if`, dedupe
   builtin -> kind `hooks` unsupported                           |
   none    -> supported + requires pi-mcp-adapter                v
        |                                              mcp_tool executor
        v                                               | server name -> adapter key
   list / info / install / update rows                  | ${path} substitution
                                                        v
                                           platform/mcp-tool-call.ts
                                           emit on pi.events -> `result`?
                                             | unset           | promise
                                             v                 v
                                     debug line, no      wait up to the
                                     verdict, go on      hook's timeout
                                                               |
                                                               v
                                                  answer text or failure cause
                                                               |
                                                               v
                                            shared hook output reader / onFailure
```

### Q1. The verdict follows the active implementation

**Use option (a): always stage, derive when a row is read.**

How it works:

1. Add `"mcp_tool"` to `RUNNABLE_HANDLER_TYPES`. Today it is:

   ```ts
   export const RUNNABLE_HANDLER_TYPES = [
     "command",
     "http",
     "prompt",
     "agent",
   ] as const satisfies readonly ClaudeHandlerType[];
   ```

   [VERIFIED: domain/components/hooks/handler-types.ts:47-52]. `classifyHandler(event, type)` keeps its signature. Parsing, staging, and hydration need no implementation argument. `HANDLER_SPECS` is a total record over this list, so the compiler demands an executor and a dedupe key. [VERIFIED: bridges/hooks/handler-router.ts, `Readonly<Record<RunnableHandlerType, HandlerSpec>>`]
2. The resolver records two facts, one for plugin hooks and one for skill hooks. Follow `recordAgentHook`, which writes `agentHook?: true` and `skillAgentHook?: true`. [VERIFIED: domain/components/hooks/pi-subagents-need.ts:8-29]. Two facts are needed because the hooks bridge and the skills bridge commit separately in install and update.
3. `effectiveMcpCompatibility(stored, recorded, active)` appends the kind `hooks` when `active` is `builtin` and the value has such a hook. Put it after `mcpServers` and never twice. The value then reads as not installable. It has two callers, `readRecordMcpVerdict` and `materializableViewFor`. [VERIFIED: domain/mcp-implementation.ts:306-319; domain/plugin-resolver.ts:877-910]
4. Every consumer already goes through those two callers with the active implementation: install, update, reinstall, enable, `info`, `list`, `search`, `pending`, `apply`, `browse`, completion, and the LLM tools. **No caller gains an argument.**

Two traps in step 3:

- The function returns the stored verdict early when the servers cannot be read or one is malformed. The hook rule must also run on that path.
- `resolutionFor` returns an `unavailable` resolution as is. [VERIFIED: domain/plugin-resolver.ts:930-935, `resolved.state === "unavailable" ? resolved : materializableViewFor(resolved, active)`]. After step 1, a plugin whose only component is such a hook is no longer `unavailable`. Under the built-in MCP it reads `partially-available`.

What each implementation shows:

| Active | Fresh plugin | `--partial` needed | Installed row | Marker |
|---|---|---|---|---|
| `adapter` | `available` | no | `installed` | none |
| `builtin` | `partially-available` | yes | `partially-installed` | `{unsupported hooks, requires pi-mcp-adapter}` |
| `none` | `available` | no | `installed` | `{requires pi-mcp-adapter}` |

`none` follows the existing rule: `resolutionFor(..., "none")` gives the neutral verdict back. The accepted ruling for agent hooks is the same: a missing companion is reported with a marker, without `--partial`. [VERIFIED: .planning/PROJECT.md:3083]

After a switch:

- **To the built-in MCP:** the row becomes `partially-installed`. Nothing is removed. No command asks for `--partial` again: enable, reinstall, cascades, and autoupdate read the stored neutral verdict (D-MB-06, D-P3-11).
- **To the adapter:** the row becomes `installed`, and the hook runs after a reload.
- **A dependency move under the built-in MCP** asks for consent only when the new version gains its first such hook (D-P3-12, D-P3-13). When the baseline cannot be read, `newlyDroppedKinds` ignores only `mcpServers` today. Decide whether `hooks` that come only from this rule need the same treatment. Recommend yes.
- **A record from an earlier release** installed with `--partial` keeps the dropped hook out of its staged copy, so it stays `partially-installed` until an update or a reinstall. Phases 11 to 13 did the same.

The marker goes through `mcpDependencyOf` and `recordMcpDependency`, with the hook fact as an adapter-only member. No new companion name and no new notification reason.

Closed sets and schemas that gain a member:

| Set | New member | Effect |
|---|---|---|
| `RUNNABLE_HANDLER_TYPES` | `mcp_tool` | compile errors guide the executor and dedupe key |
| Record schema | optional `mcpToolHook`, `skillMcpToolHook` (names are a proposal) | additive, like `agentHook: Type.Optional(Type.Literal(true))` [VERIFIED: persistence/state-io.ts:118-119] |
| `HookFailure` | an `mcp` kind with a closed cause list | `failureMessage` needs an arm |
| `NotificationReason`, companions, `Dependency`, wire schema | none | no change |

**GEN-01 is not affected.** The fields are optional and additive, as `agentHook` was, so `schemaVersion` stays.

The status cache keys each entry on the active implementation, so a switch drops its facts. Facts written before an upgrade can still say `partially-available` for ten minutes at most. Phases 11 to 13 left `schemaVersion: Type.Literal(9)` alone [VERIFIED: shared/completion-cache.ts:107], and no commit on this branch touched the file. Leave it too.

**Option (b), stage only what the active implementation runs, is rejected.** A switch would need an update or a reinstall before the hook ran. That contradicts D-RG14-01.

**`info`:** a hook under the built-in MCP should print `<event>(<matcher>) (unsupported)`, as other dropped hooks do. A fresh resolution knows the types. An installed record keeps only `event` and `matcher`:

```ts
const PERSISTED_HOOK_ENTRY_SCHEMA = Type.Object({
  event: Type.String(),
  matcher: Type.Optional(Type.String()),
});
```

[VERIFIED: persistence/state-io.ts:69-72]

Recommend the plain record flags and the row's `{unsupported hooks}` for an installed plugin, with one note: `mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension`. A marker per entry would change the "no handler payload" rule that `test/architecture/compat-01-no-expansion.test.ts` pins. The note gives the user the reason without it.

### Q2. The bus client

The peer's contract, verbatim:

```ts
export const MCP_RUNTIME_TOOL_CALL_EVENT = "pi-mcp-adapter:runtime-tool-call:v1" as const;
export const MCP_RUNTIME_TOOL_CALL_VERSION = 1 as const;

export type McpRuntimeToolCallResult =
  | { ok: true; result: AgentToolResult<Record<string, unknown>> }
  | { ok: false; error: Error };

/** The adapter sets `result` to a promise during `emit()`; await it. */
export interface McpRuntimeToolCallRequest {
  version: typeof MCP_RUNTIME_TOOL_CALL_VERSION;
  /** Tool name as accepted by `mcp({ tool })`. */
  tool: string;
  args?: Record<string, unknown>;
  server?: string;
  result?: Promise<McpRuntimeToolCallResult>;
}
```

[VERIFIED: `<adapter>`/index.ts:168-183]

| Case | What the caller sees | Our result |
|---|---|---|
| Adapter absent, or the built-in MCP active | `result` stays unset | one debug line, no verdict, the action goes on |
| No session yet | `MCP runtime tool calls require an active Pi session` | not connected |
| Startup not finished in 30 s | `MCP initialization is still in progress after 30000ms` | not connected |
| Startup failed | `MCP is not initialized` | not connected |
| Lookup or connection failure | `MCP tool call failed: <code>` | see Q6 |
| Never settles | the handler passes no signal to the server call | the hook's timeout ends the wait |

[VERIFIED: `<adapter>`/index.ts:1318-1347] The handler catches every error, so the promise resolves and does not reject. Handle a rejection anyway. The peer can change.

- **File:** `platform/mcp-tool-call.ts`. The `platform` fallow zone covers `platform/**`. The bridges may import it. No rule-pack exemption is needed: it imports no network module and starts no process.
- **Shape:** `callMcpTool(bus: PiEventBus, request): Promise<McpToolAnswer> | undefined`, where `undefined` means nobody answered. Keep it stateless.
- **Checks:** read `result` inside a `try`. Require a thenable. Check the settled value with a compiled typebox schema. A bad shape counts as a failed call.
- **Test double:** a real `createEventBus`-shaped fake with a handler that sets `result`, in `test/platform/mcp-tool-call.test.ts`. `test/platform/subagent-bus-fake.ts` shows the local pattern. Executor tests pass a fake port.

### Q3. Server names

Resolve against the servers that enabled records declare. Do not parse the name.

The hooks runtime already keeps this table for each scope, refreshed at each load. Each `McpServerEntry` has `adapterKey` and `server.name`. [VERIFIED: bridges/hooks/mcp-server-table.ts:18-41]

```text
name equals an entry's server.name      -> call entry.adapterKey
name starts with "plugin:"              -> not connected
name equals an entry's adapterKey       -> not connected
name is empty                           -> not connected
any other name                          -> pass it to the adapter as written
```

| `server` in the hook | Claude Code | Adapter given the same text | With the rule |
|---|---|---|---|
| `plugin:p1:db` | called | `server_not_found` | called |
| `plugin_p1_db` | not connected | `server_not_found` | not connected |
| `plugin_p1_db_` | not connected [ASSUMED] | **called** | not connected |
| `mcp__srv` | not connected | `server_not_found` | not connected |
| `db` (short name) | not connected | `server_not_found` | not connected |
| `srv` (the user's server) | called | called | called |
| empty | not connected | searches every server | not connected |

[VERIFIED: Pi run `names`; `14-UPSTREAM-PROBE.md` section 1; CC run `fail`]

- **`:` or folded characters in a part:** exact comparison with the declared name handles them. The fold runs only in `generatedMcpServerKey`, which install used too.
- **Two plugins that fold to the same key:** the MCP bridge refuses a second server whose folded key is taken. [VERIFIED: bridges/mcp/stage.ts:125-150,388-397]. So one key names one server.
- **A server of another plugin:** allowed, as in Claude Code, where any connected server is reachable.
- **A disabled plugin's server:** `mcpServerEntries` skips disabled records, so it reads as not connected.
- **An untrusted project's server:** the project table is empty when the project does not load.
- **A user server:** the adapter compares `server` with its config key as written. It changes only tool names.
- **Empty string:** never pass it. The adapter treats it as "no server" and can call a tool of another server. Pi run `names` got `ambiguous_tool` only because two servers had the tool.

Tool names are looser in the adapter: `srv_echo` on server `srv` called `echo`. Claude Code would report an unknown tool. This affects only a hook that is wrong in Claude Code. Record it as a small adapter difference and add no check.

### Q4. A server that is starting, failing, or lazy

Measured in Pi runs `ours-first`, `slow`, and `dead`:

| Case | Result |
|---|---|
| The server needs 4 s to start | the first call waited 5.3 s and succeeded; the next took 3 ms |
| The server exits at start | `server_backoff` as soon as startup ended; later calls 0 to 1 ms |
| The server crashes during a call | `call_failed`; the next call restarted it and succeeded in 153 ms |
| One other server hangs at start | calls to a healthy server failed after 30 s each, for about 60 s |

The last row matters. At its first start with no saved tool list, the adapter connects every server before it serves any call. A hanging server of the user therefore delays each `mcp_tool` hook by up to 30 seconds, twice in this run. After `/new`, with saved tool lists, the call took 169 ms with the same hanging server configured. Claude Code connects each server on its own. Name this as a pi-mcp-adapter difference.

The hook's timeout covers the whole wait. On `UserPromptSubmit` the default is 30 s, the same as the adapter's own limit, so either can end the wait first. Both give no verdict. With `onFailure: "block"`, the text is then `timed out` or `not connected`.

After a failed connection the adapter refuses calls for 60 s (`FAILURE_BACKOFF_MS`). Claude Code retries sooner. Leave it.

### Q5. The events

| Claude event | Pi event of the call | Works | Evidence |
|---|---|---|---|
| `SessionStart` at launch, `--continue`, `--resume` | `session_start` (`startup`) | skip it: Claude Code never calls | CC run `allev`; Claude docs |
| `SessionStart` after `/new`, in-session resume, fork | `session_start` | **only when the adapter loads first** | Pi runs `ours-first`, `adapter-first` |
| `SessionStart` after compaction | `session_compact` | yes | Pi run `compact` |
| `UserPromptSubmit`, `UserPromptExpansion` | `input` | yes | both orders |
| `PreToolUse` | `tool_call` | yes | both orders |
| `PostToolUse`, `PostToolUseFailure` | `tool_result` | yes | both orders |
| `PreCompact`, `PostCompact` | `session_before_compact`, `session_compact` | yes, manual and automatic | Pi run `compact` |
| `Stop`, `SubagentStop` in a background child | `agent_before_settle` | yes | both orders |
| `StopFailure` | `agent_settled` after a model error | yes | both orders |
| `PostModelSwitch` | `model_select` | yes | both orders |
| `Notification` | a timer after `agent_settled` | yes | both orders |
| `SubagentStart` in a background child | `before_agent_start` | yes | `14-UPSTREAM-PROBE.md` run `ad-bg` |
| `SubagentStart`, `SubagentStop` seen from the main session | `tool_execution_update`, `tool_result` | expected yes | the call needs only the adapter's session, which is open; not measured on its own |
| `SessionEnd` | `session_shutdown` | **only when this extension loads first** | both orders |

**Later `SessionStart`.** The adapter sets its session inside its own `session_start` handler. When our handler runs first, the call fails at once with `require an active Pi session`. Waiting there would not help, because Pi runs the handlers one after another. Pi emits `resources_discover` after every `session_start`, and the call works there in both orders (169 ms and 2 ms). So:

- On Pi reasons `new`, `resume`, and `fork`, leave `mcp_tool` hooks out of the `session_start` dispatch and run them from the load, where `runLateSessionStart` already runs. [VERIFIED: index.ts:433-438; bridges/hooks/event-router.ts:1645-1685]
- Two limits of that function do not fit: it runs only for the reason `startup` and only in some modes. Pi sends `resources_discover` with the reason `startup` after `/new` too (Pi runs `ours-first`, `adapter-first`). So take the real reason from `session_start`, not from the load event.
- On Pi reason `startup`, skip the hook and write Claude Code's line to the debug log: `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`. Show no notice. Claude Code documents only a debug line.

**`SessionEnd`.** When the adapter loads first, it closes its session before our handler runs. No later point exists. Claude Code itself reported `MCP server "srv" is not connected` at process exit (CC runs `send`, `allev`) and ran the hook only at `/clear`. So the visible loss is `SessionEnd` at `/new` with the adapter first. Make the call always, treat the failure as not connected, and document the order rule. Do not use `session_before_switch`, because a later handler can still cancel that switch.

### Q6. The answer

**Text.** Take it in this order:

1. `details.mcpResult.content` is an array: use it. Join text parts with `\n`, write `[image]` for an image, ignore `structuredContent`, use `""` for an empty list.
2. Otherwise, when `details.outputGuard` is absent: use the text parts of `result.content`, and drop a last part that starts with `structuredContent:\n`.
3. Otherwise: the answer is too large to read.

Measured (Pi run `sizes`):

| Server answer | `details.mcpResult` | `result.content` | Path |
|---|---|---|---|
| 16,000 characters | raw result | whole | 1 |
| 17,000 to 51,150 characters | `{"omitted":true, ...}` | whole | 2 |
| 17,000 plus `structuredContent` | omitted | whole, plus `structuredContent:\n{...}` | 2 |
| 60,000 characters | omitted | a notice of 248 characters, `outputGuard.truncated: true` | 3 |
| 2,500 short lines | raw result | cut | 1 |
| 20,000,000 characters | none: `ok: false`, `call_failed` | none | failed call |
| `content: []` | `{"content":[]}` | `(empty result)` | 1, gives `""` |
| only `structuredContent` | raw result | the JSON | 1, gives `""` |
| `isError` | none: `ok: false`, `tool_error` | none | failed call |

Step 1 must come first. Otherwise `(empty result)` would be read as plain text and reach the model on `UserPromptSubmit`. The user's `outputGuard` settings can move these limits.

**Too large.** Claude Code's limit is 16 MiB. The adapter's is about 50 KB or 2,000 lines, and it saves the rest to a temp file. Recommend: do not read that file. Use Claude Code's own sentence for this case: `MCP tool "X" on server "Y" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.` [CITED: https://code.claude.com/docs/en/hooks]. On `PreToolUse`, refuse the call as Claude Code does (CC run `big-PreToolUse`):

`a PreToolUse mcp_tool hook could not run (<sentence>); refusing rather than skipping that gate`

On other events the hook gives no verdict (CC run `big-UserPromptSubmit`).

**Reader.** Pass the text to `parseHookStdout(0, text, "", claudeEvent)`, the reader of a command hook that exits 0. It matches Claude Code on every measured shape:

| Text | No `onFailure` | `onFailure: "block"` |
|---|---|---|
| empty, `{}` | success | success |
| `{"systemMessage": ...}`, `{"suppressOutput": true}`, `{"continue": true}` | success | success |
| plain text on `UserPromptSubmit`, `UserPromptExpansion`, later `SessionStart`, `PostModelSwitch` | context for the model | **blocks** where blocking exists |
| plain text elsewhere | no effect | blocks: not hook output |
| `{"foo":1}`, `{"reason":"R"}`, `[1]`, `{broken` | no effect | blocks: not hook output |
| `{broken}`, `{"decision":"maybe"}` | error, does not block | blocks: looks like JSON |

[VERIFIED: CC runs `ans-cont`, `ans-block`, `ups-*`] `PostModelSwitch` was not run in Claude Code. The HTTP reader is the wrong model here: it rejects plain text.

A schema error such as `{"decision":"maybe"}` stays lenient in this project (D-CF5-18). Under `onFailure: "block"` it then falls under "not hook output", because no known field is set to a valid value. The result is the same block with a different second line. Accept that.

**`onFailure: "block"`.** The first line, on every event that can block:

`[<server>/<tool>]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.`

`failed` becomes `timed out` at the timeout, with no second line. The second line for each cause:

| Cause | Adapter code | Second line |
|---|---|---|
| Error result | `tool_error` | `The MCP tool returned an error.` + D |
| Answer with no usable field | none | `The MCP tool's answer is not a hook's JSON output, {} or empty.` + D |
| Answer that looks like JSON | none | `The MCP tool's answer looks like JSON, but is not a valid hook output.` + D |
| Not connected | `server_not_found`, `server_disabled`, `server_backoff`, `connect_failed`, `auth_required`, and the three startup errors of Q2 | `MCP server '<server>' not connected` |
| Any other code, `tool_not_found` and `approval_required` included | the rest | `The call to the MCP server failed.` + D |

D is ` Details are left out of this message, since the MCP server may have written them. To see them, start Claude Code with --debug and try again: they go to its debug log.` [VERIFIED: CC runs `ans-block`, `crash-b`]

The last sentence of D is false under Pi. Recommend ` To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.` Keep all other text. pi-mcp-adapter has its own `/mcp` command, so the first line stays true.

By event:

| Event | With `onFailure: "block"` |
|---|---|
| `PreToolUse` | refuses the call: `PreToolUse:Bash hook error: <text>` |
| `PostToolUse`, `PostToolUseFailure` | feedback: `<Event>:Bash hook blocking error from command: "srv/act": <text>` |
| `UserPromptSubmit`, `UserPromptExpansion` | `UserPromptSubmit operation blocked by hook:\n<text>` |
| `PreCompact` | `Compaction blocked by PreCompact hook: <text>` |
| `Stop`, `SubagentStop` | ignored, one debug line |
| the others | no effect |

`onFailureBlock` already knows the ignored events, but its first line is shorter. [VERIFIED: bridges/hooks/on-failure.ts]. Give it the first-line tail and the second line as input. Do not copy the function.

**Label.** `hookDisplayName` returns `decl.command ?? ""` for any type it does not know. [VERIFIED: bridges/hooks/hook-labels.ts:80-95]. Add an `mcp_tool` arm that returns `<server>/<tool>`. That one change feeds the block text, the PostToolUse feedback, the compaction line (`PreCompact [srv/act] completed successfully: ...`), the prompt block, and the failure notice.

**Failure without `onFailure`.** Show the usual failure notice with the plain cause, for example `MCP server 'ghost' not connected` or `The MCP tool returned an error.` Claude Code shows the server's text here, and the adapter drops it. On `PreToolUse` Claude Code adds one line: `A hook of the "p1" plugin gave no usable answer, so it didn't check this action.` Recommend adding it, because a failed guard lets the action go on.

### Q7. Dedupe, `if`, and the changelog

CC run `dedupe`: Claude Code merges two hooks when `server`, `tool`, the JSON text of `input`, and `if` are equal. Key order in `input` counts: `{"a":1,"b":2}` and `{"b":2,"a":1}` both ran. A missing `input` equals `{}`. `timeout` and `onFailure` are not in the key.

```ts
JSON.stringify([
  resolvedSource, "mcp_tool", handlerDecl.server, handlerDecl.tool,
  JSON.stringify(handlerDecl.input ?? {}), handlerDecl.if ?? "",
]);
```

The existing merge keeps the first copy's place and the last copy's fields. `if` works as for every type.

Changelog after 2.1.348 [CITED: https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md]:

- 2.1.353: a lost connection blocks "in some cases", and `onFailure: "continue"` turns that off.
- 2.1.354: such a hook retries, "so they may run twice", instead of blocking.
- 2.1.354: a hook was sometimes skipped just after its server's session expired. Fixed.
- 2.1.349 to 2.1.352 and 2.1.355 to 2.1.357: no entry for this type.

No phase decision changes. The retry belongs to the owner of the connection, here the adapter. In CC run `crash-c`, the crash gave a plain non-blocking error `Connection closed`, with no second call. Add no retry of our own.

### Q8. Checks at load

| Entry on `PreToolUse` | Claude Code 2.1.357 | This parser today |
|---|---|---|
| no `server` or no `tool` | the whole plugin does not load | hooks file malformed, plugin `unavailable` |
| `input` is a string, a list, or `null` | the whole plugin does not load | accepted, not checked |
| `timeout` is a string, 0, or negative | the whole plugin does not load | default used, one debug line |
| `server` or `tool` is `""` | loads, fails at run | same |
| `input` nested over 256 levels | loads; the call is refused | accepted |
| `onFailure` is an unknown word | loads, no effect | same |

[VERIFIED: CC runs `bad-*`; domain/components/hooks/schema.ts, `requiredStringFields("mcp_tool", ["server", "tool"])`]

Recommend:

- `input` present and not an object: malformed, like a missing `server`.
- `timeout`: leave the shared rule for all types.
- Nesting over 256 levels: check it in the executor before substitution, so recursion is bounded. On `PreToolUse`, refuse with Claude Code's text: `Blocked, and retrying will not help. An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.` On other events, give no verdict. The other events were not measured.

### Q9. Interactions

| With | Rule |
|---|---|
| The 12-slot queue | Do not queue. Claude Code sent 20 hooks within 7 ms. The queue here takes only `prompt` and `agent` [VERIFIED: bridges/hooks/dispatch.ts:456-479]. |
| `async`, `asyncRewake` | Ignored. The hook runs in line. CC runs `bad-asyncf`, `bad-rewake`. |
| Skill hooks | A skill's own hook runs (CC run `allev`). `once` works through `succeeded`. Its fact is separate, see Q1. |
| Observing main session | Runs. The filter there drops only `prompt` and `agent` [VERIFIED: bridges/hooks/observed-subagent.ts:55-59]. |
| Background child, adapter loaded | Runs, with its own server process (`14-UPSTREAM-PROBE.md` section 4). |
| Background child, no adapter | `result` stays unset, so the hook is skipped with a debug line. |
| Agent hook's child | Loads no plugin hooks. No interaction. |
| `disallowed-tools` limits | Do not apply. The call fires no `tool_call`. Claude Code's deny rules do not stop a hook's call either. |
| The user's `approveTools` on a server | The adapter refuses with `approval_required` when nobody can answer. Claude Code skips permission checks. Treat it as a failed call. Never bypass it. |
| Sign-in | The adapter starts one only when the user set `autoAuth: true`. Claude Code never does. Leave it. |
| Project trust | Same checks as the HTTP executor, before the call and after the answer. |
| Several edits in one Pi `edit` call | The hook runs once for each replacement, as a command hook does. |
| Re-entry | The adapter's call fires no Pi tool event. Pi runs saw only the model's own `bash`. A scenario proves it. No guard code is needed. |

### Component responsibilities and planning order

| Wave | Work | Files |
|---|---|---|
| 1 | Decision rows, network policy line, probe copied to `docs/research/` | `.planning/PROJECT.md`, `AGENTS.md`, `docs/research/claude-mcp-tool-hooks.md` |
| 1 | Bus client | `platform/mcp-tool-call.ts` |
| 1 | Pure parts: `${path}` substitution, answer text, cause list | one or two leaves in `domain/components/hooks/` |
| 2 | Verdict and record facts | `domain/mcp-implementation.ts`, `domain/plugin-resolver.ts`, `domain/resolver-types.ts`, `domain/hooks-resolution.ts`, `domain/skill-hooks-resolution.ts`, `persistence/state-io.ts`, `orchestrators/plugin/install-outcome.ts`, `update-swap.ts`, `mcp-verdict.ts`, `mcp-verdict-read.ts` |
| 2 | Executor, label, failure arm, dedupe key | `bridges/hooks/mcp-tool-exec.ts`, `handler-router.ts`, `hook-labels.ts`, `on-failure.ts`, `exec-result.ts`, `runtime.ts` (read access to the server table), `timeout.ts` (comment) |
| 3 | Turn the type on, later `SessionStart`, rows and `info` | `handler-types.ts`, `event-router.ts`, `late-session-start.ts`, `orchestrators/plugin/info.ts` |
| 3 | Scenarios, changed examples, docs | `features/hook/`, `docs/` |

Turn the type on last. Before that, the executor is unreachable and fallow may report it as dead code. The `HANDLER_SPECS` total record also needs both in one commit, so put the executor, its spec, and the runnable type in the same plan.

## Don't Hand-Roll

| Problem | Do not build | Use |
|---|---|---|
| Plugin server lookup | a parser of `plugin:<p>:<s>` | the hooks runtime's `McpServerEntry` table |
| Adapter key | a second fold | `generatedMcpServerKey` in `domain/name.ts` |
| Deadline | a new timer race | `withHookDeadline` in `bridges/hooks/abort.ts`; it settles even when the call never does |
| Hook output reading | a new JSON reader | `parseHookStdout` and `normalizeClaudeStdout` |
| Event JSON | a new builder | `buildPayload`, which HTTP and prompt hooks use |
| Large context | a new cap | `capHookContext` with `saveHookOutput` |
| Which MCP runs | a new probe | `softDepStatus(pi).mcpImplementation` for rows; an unset `result` at dispatch |
| Retry, reconnect, sign-in | anything | the adapter owns them |

**Key insight:** the phase is an adapter between two existing contracts. Its own logic is a name lookup, a substitution, and a table of causes.

## Common Pitfalls

1. **Reading `result.content` first.** `(empty result)`, an added `structuredContent:` part, and a truncation notice would then act as hook output. Read `details.mcpResult` first.
2. **Passing an empty `server`.** The adapter then searches all servers and can call the wrong one.
3. **Trusting the adapter's name match.** `plugin_p1_db_` works there and not in Claude Code. A plugin written that way would break on Claude Code. Refuse it.
4. **Calling from `session_start`.** It works in one load order and fails in the other. A test with one order hides this.
5. **Waiting without a limit.** The adapter passes no signal. Only the hook's deadline ends the wait.
6. **Skipping the hook fact on the unreadable-servers path** of `effectiveMcpCompatibility`.
7. **One record flag for two bridges.** An update can commit skills and then fail on hooks.
8. **An untagged scenario.** The `builtin` profile runs only `(@mcp or @builtin-only) and not @adapter-only`. [VERIFIED: cucumber.json]. An untagged scenario never runs there, so criterion 4 would pass without proof.
9. **Substituting object keys.** Claude Code leaves `{"${tool_name}": ...}` keys alone (CC run `sub`). `$${tool_name}` gives `$Bash`, and `\${tool_name}` gives `\Bash`.
10. **Reading inherited properties.** `${tool_input.__proto__.x}` gave `""`. Use own properties only.
11. **A stale context after `/new`.** A timer from the old session got `This extension ctx is stale after session replacement` when it touched `pi.events` (both Pi runs). Catch a throw from the bus and check the generation first.

## Code Examples

Substitution, as measured in `14-UPSTREAM-PROBE.md` section 1 and CC run `sub`:

```ts
// Strings only. Lists and objects are walked. Keys stay.
const REFERENCE = /\$\{([^}]*)\}/g;

function textAt(event: unknown, path: string): string {
  let value: unknown = event;
  for (const part of path.split(".")) {
    if (typeof value !== "object" || value === null || !Object.hasOwn(value, part)) {
      return "";
    }
    value = (value as Record<string, unknown>)[part];
  }
  if (value === undefined || value === null) return "";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
```

A `null` value and a list index such as `${items.0}` were not measured. A string index (`${tool_input.command.0}`) gave `""`. The sketch gives `""` for `null` and an element for a list index. [ASSUMED]

Bus call, in the form of `platform/subagent-bus.ts`:

```ts
const request: { version: 1; tool: string; args: Args; server: string; result?: unknown } = {
  version: 1, tool, args, server,
};
bus.emit("pi-mcp-adapter:runtime-tool-call:v1", request); // may throw: treat as no answer
const answer = request.result;                             // set during emit, or never
```

## State of the Art

| Old | Current | Since | Effect here |
|---|---|---|---|
| Plain text was dropped on `UserPromptSubmit` | becomes context | 2.1.347 | the shared reader already does this |
| No `onFailure` on this type | supported | 2.1.328 | implement it |
| Lost connection blocks | retries once | 2.1.354 | adapter-owned |

## Q10. Reports and docs

| File and line | Change |
|---|---|
| `docs/hooks-compatibility.md:693` | the `mcp_tool` row: `✗` and `not run yet` become `⚠` and a link to a new section |
| `docs/hooks-compatibility.md:330, 436, 526` | "`mcp_tool` gets `{unsupported hooks}`" is true only under the built-in MCP |
| `docs/hooks-compatibility.md:697-705` | result 1 lists the types that run |
| `docs/hooks-compatibility.md:1353` | the skill-hook exclusion list also names `http`, `prompt`, and `agent`, which run now; it is stale before this phase |
| `docs/hooks-compatibility.md:1383` | "does not run yet (`mcp_tool`)" |
| `docs/hooks-compatibility.md`, new section | names, substitution, answer, limits, `onFailure`, event table, load order, gaps |
| `docs/research/claude-hook-handler-types.md:48-50, 80, 113` | "does not run `mcp_tool` hooks yet", optional field `onFailure` missing from the row, "No key is known for `mcp_tool`" |
| `docs/research/`, new file | the probe of this phase plus this session's 2.1.357 results |
| `docs/output-catalog.md` | names no `mcp_tool` today; add the built-in row or note if `info` gains one |
| `docs/env-vars.md` | no `mcp_tool` text; one line that an `mcp_tool` hook gets no environment |
| `docs/mcp-compatibility.md` | the built-in MCP comparison: `mcp_tool` hooks need the adapter |
| `docs/research/parity-gaps/hooks.md:397-399` | close HOOK-20 |
| `docs/competitive-analysis/` (`pi-code.md`, `anthara-pi-claude.md`, `README.md`, `pi-code-areas.md`) | dated comparisons; update only the cells about this project |
| `.planning/PROJECT.md:2308` and `AGENTS.md:67` | add "A matching installed MCP tool hook can call a tool under D-RG14-01" to the network policy |
| `.planning/PROJECT.md`, Key Decisions | rows D-RG14-01 to D-RG14-03 and the open choices below |
| `.planning/BACKLOG.md` | two drafted pi-mcp-adapter requests: a cancel signal, and the error text of a failed tool. A third is possible: a way to serve a call while another server still starts. None is sent. |
| `README.md` | names no hook type; no change |

`info` should list the hook as any other hook under the adapter. Under the built-in MCP it should list it as unsupported and give the reason once. Under `none` it should name pi-mcp-adapter as a missing companion.

## Q11. Tests

Existing scenarios that use `mcp_tool` as an unsupported type and need another example:

| File | Scenario | Line |
|---|---|---|
| `features/hook/http-info.feature` | Reinstall activates an HTTP hook missing from an earlier partial installation | 136 |
| `features/hook/handler-types.feature` | Reinstall activates a prompt omitted by an earlier partial installation | 424 |
| `features/hook/handler-types.feature` | Updating a mixed plugin stages its previously omitted prompt | 526 |
| `features/hook/agent-install.feature` | Only runnable declarations require the companion, row "a plugin's mcp_tool hook" | 269 |
| `features/hook/agent-install.feature` | Reinstall restores an omitted agent check | 860 |
| `features/hook/agent-install.feature` | Update admits an agent check beside an existing command | 939 |

None of them has an `@mcp` tag, so all run under the adapter, where the type becomes supported. Use an event that this extension does not admit, such as `PermissionRequest`, or an `agent` hook on `SubagentStop`. Delete the outline row: the row "a plugin's check on SubagentStop" already covers the case.

Unit tests that name the type as unsupported: `test/domain/components/hooks/{handler-types,partition}.test.ts`, `test/domain/{hooks-resolution,skill-hooks-resolution}.test.ts`, `test/bridges/hooks/handler-router.test.ts`, `test/orchestrators/plugin/{enable-disable,shared,info}.test.ts`.

Harness parts to extend:

- `features/lib/hook-files.ts` and its step table: columns for `server`, `tool`, `input`, `onFailure`.
- `features/lib/hook-mcp-tool-server.ts`: it answers `<tool>:<text>` today. Add an answer chosen by the scenario: text, error result, delay, size, exit. It already records requests.
- `features/lib/mcp-implementation.ts`: no change. It already waits for either implementation.
- Mark a scenario `@mcp` when both profiles share the steps. Use an `@adapter-only` and `@builtin-only` pair when the outcome differs.

## Security Domain

`security_enforcement` is not set, so it counts as on.

| ASVS category | Applies | Control |
|---|---|---|
| V2 Authentication | no | the adapter owns sign-in |
| V3 Session management | yes | generation, owner, and session checks before the call and after the answer |
| V4 Access control | yes | project trust, enabled scope, the user's `approveTools` respected |
| V5 Input validation | yes | typebox check of each bus answer; own-property lookup; depth limit of 256 |
| V6 Cryptography | no | none used |
| V7 Errors and logging | yes | the failure code only, through `hookDebugLog`, which redacts |

| Threat | STRIDE | Mitigation |
|---|---|---|
| A plugin sends prompts, tool input, or results to any connected server, the user's own included | Information disclosure | Same as Claude Code. Document it. Record it in the network policy. |
| A server's answer steers the model through context or feedback | Tampering | The same caps as a command hook. Never repeat the server's error text in a block. |
| Another extension answers the event first | Spoofing | Any extension already runs with full rights. Check the shape only. |
| An untrusted project's hook calls a user server | Elevation | Trust check before the call, and again before the answer counts |
| A failed guard lets the action through | Elevation | Notice on each failure. `onFailure: "block"`. Document that a missing adapter skips the hook. |
| A server never answers | Denial of service | The hook's deadline. The server call goes on: a named gap. |
| Deep or huge `input` | Denial of service | The depth limit, and the plugin author controls it |
| The answer of an old session lands in a new one | Tampering | Generation check after the wait |

## Validation Architecture

### Test framework

| Property | Value |
|---|---|
| Framework | `node:test` and cucumber |
| Config | `cucumber.json`, `package.json` scripts |
| Quick run | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test file>` |
| Pair coverage | `npm run test:coverage:direct -- <source file>` |
| One feature | `npm run test:cucumber:profile -- --profile adapter <feature>`, then `--profile builtin` |
| Full | `npm run check` |

### Phase requirements to test map

All rows prove HTYP-07. "New" means the file does not exist yet.

| Criterion | Behavior | Type | Where | Exists |
|---|---|---|---|---|
| 1 | The report names each route | manual review | `docs/research/claude-mcp-tool-hooks.md` | new |
| 2 | The hook calls the plugin's server with substituted input, and a deny answer refuses the call | cucumber, adapter | `features/hook/mcp-tool-hooks.feature` | new |
| 2 | Context from the answer reaches the model on `UserPromptSubmit` | cucumber, adapter | same | new |
| 2 | A `Stop` block continues the run once | cucumber, adapter | same | new |
| 2 | The user's server by its own name | cucumber, adapter | same | new |
| 2 | A wrong server name is not connected | cucumber, adapter | `features/hook/mcp-tool-failures.feature` | new |
| 2 | An error result lets the action go on; with `onFailure: "block"` it refuses with the fixed text | cucumber, adapter | same | new |
| 2 | A slow tool ends at the timeout | cucumber, adapter | same | new |
| 2 | `SessionStart` after `/new` runs, and at launch it does not | cucumber, adapter | `features/hook/mcp-tool-sessions.feature` | new |
| 2 | The hook's own call starts no hook | cucumber, adapter | `features/hook/mcp-tool-hooks.feature` | new |
| 2 | A skill's own hook runs | cucumber, adapter | same | new |
| 3 | Install, list, and info name the hook unsupported, and `--partial` installs it | cucumber, builtin | `features/hook/mcp-tool-install.feature` | new |
| 3 | The staged hook does not run under the built-in MCP | cucumber, builtin | same | new |
| 1, 3 | After pi-mcp-adapter is added, the same install runs with no plugin command | cucumber | same | new |
| 3 | With no MCP implementation the row says `requires pi-mcp-adapter` | cucumber | same | new |
| 2 | Bus answers: unset, throwing, wrong shape, rejected, never settled | unit | `test/platform/mcp-tool-call.test.ts` | new |
| 2 | Substitution, answer text, cause table | unit | pairs of the new domain leaves | new |
| 2 | Executor: trust, generation, deadline, too large, depth | unit | `test/bridges/hooks/mcp-tool-exec.test.ts` | new |
| 2 | Dedupe key: `input` order, `if`, `timeout` | unit | `test/bridges/hooks/handler-router.test.ts` | extend |
| 3 | Verdict for each implementation, unreadable servers included | unit | `test/domain/mcp-implementation.test.ts`, `test/domain/plugin-resolver.test.ts` | extend |
| 3 | An old record without the facts loads | unit | `test/persistence/state-io.test.ts` | extend |
| 2 | The real adapter answers the event with the shapes of Q2 and Q6 | integration | `test/integration/` | new |

The integration test matters most for upkeep: the bus contract is a peer's, and only a run against the real package notices a change.

### Sampling

- **Per edit:** the pair's own test and its direct coverage.
- **Per commit:** the hook's `npm run check:commit`.
- **Per wave and phase gate:** `npm run check` on the combined tree.

### Wave 0 gaps

- [ ] The stub hook server needs an answer chosen by the scenario.
- [ ] The hook table step needs the new columns.
- [ ] Steps for "the hook server received these calls", if none fits.
- [ ] The six scenarios of Q11 need another example **before** the type turns on.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | Claude Code treats `plugin_p1_db_` as not connected. The neighbors `plugin_p1_db` and `mcp__srv` were measured, this one was not. | Q3 | Low. One name form. |
| A2 | In-session resume and fork behave like `/new`. Only `/new` was measured. | Q5 | The later `SessionStart` rule may need a case. |
| A3 | The main session's view of a foreground child can call the adapter. Not measured on its own. | Q5 | One lane would need work. |
| A4 | `${path}` with a `null` value or a list index | Code Examples | Low. Rare input. |
| A5 | `PostModelSwitch` treats an MCP answer's plain text as context | Q6 | Low. It follows the shared reader. |
| A6 | The bad-entry rules measured on `PreToolUse` hold on other events | Q8 | A file that Claude Code loads could be refused here. |

## Open choices, with a recommendation

Each is visible to a user. Record each for the maintainer.

| # | Choice | Recommendation | Reason |
|---|---|---|---|
| 1 | No MCP implementation loaded: unsupported or a missing companion? | installs without `--partial`, `{requires pi-mcp-adapter}` | same as the accepted agent-hook ruling |
| 2 | Adapter missing at dispatch and `onFailure: "block"` | skip the hook, let the action go on, debug line only | the row already reports it; a block would stop all work with no fix in the session. This is fail-open. |
| 3 | `SessionStart` at launch | skip, debug line only | parity, though the adapter could sometimes answer |
| 4 | Later `SessionStart` runs from the load, after the other hooks | yes | the only point that works in both load orders |
| 5 | `SessionEnd` when the adapter loads first | try, report as not connected, document | no later point exists |
| 6 | Limit for a large answer | the adapter's 50 KB or 2,000 lines; `PreToolUse` refuses above it | Claude Code's rule at its own limit of 16 MiB. An answer between the two limits works there and not here. |
| 7 | Read the adapter's temp file instead | no | more surface for a rare case. It would close most of the gap in 6. |
| 8 | Last sentence of the block text | name `PI_CLAUDE_MARKETPLACE_DEBUG=1` instead of `claude --debug` | the original is false under Pi. D-RG14-03 says "fixed sentences", so this amends it. |
| 9 | Extra `PreToolUse` line for a failed guard | add it | parity |
| 10 | `input` that is not an object | malformed hooks file | parity |
| 11 | `input` nested over 256 levels | refuse on `PreToolUse`, no verdict elsewhere | parity where measured |
| 12 | Names that the adapter accepts and Claude Code does not | refuse server names; allow tool names | a wrong server name can reach another plugin's server |
| 13 | The user's `approveTools` and `autoAuth` | respect both | the user set them |
| 14 | Retry after a lost connection (2.1.354) | none of our own | a second call can repeat a side effect |
| 15 | `info` on an installed plugin under the built-in MCP | row reason plus one note, no marker per hook | keeps the record schema rule |

## Open Questions (RESOLVED)

1. RESOLVED (documented). **How long is the 30-second stall in practice?** The cause is clear: one hanging server at the first start. How often users hit it is unknown. Document it.
2. RESOLVED (same verdict on both sides, except on `PreToolUse`). **Answers between 60 KB and 20 MB.** The two ends were measured. The point where the adapter changes from "truncated" to `call_failed` was not. Both give no verdict except on `PreToolUse`, where only the truncated case refuses.
3. RESOLVED (both orders supported). **Load order for real users.** Pi loads extensions in the order of its settings. Which order is common is unknown, so support both.

## Sources

### Primary (HIGH confidence)

- `14-UPSTREAM-PROBE.md`: Claude Code 2.1.348, Pi 1.9.1, pi-mcp-adapter 7.0.1.
- This session's Claude Code 2.1.357 runs, each in its own network namespace with a throwaway home, a stub model, and a stub stdio server: `fail`, `ans-cont`, `ans-block`, `ups-*`, `of-*`, `dedupe`, `queue`, `bad-*`, `slowstart`, `deadstart`, `allev`, `send`, `stopfail`, `crash-c`, `crash-b`, `big-PreToolUse`, `big-UserPromptSubmit`, `sub`.
- This session's Pi 1.9.1 runs with pi-mcp-adapter 7.0.1, isolated the same way, with a faux model in RPC mode: `ours-first`, `adapter-first`, `compact`, `slow`, `dead`, `names`, `sizes`.
- Source files as cited.

### Secondary (MEDIUM confidence)

- https://code.claude.com/docs/en/hooks
- https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md, through 2.1.357

### Tertiary (LOW confidence)

- None used.

The runs live in a temp folder and are not in the repository. The new `docs/research/` file must hold every result that a decision cites.

## Metadata

**Confidence:**

- Stack: HIGH. Nothing new is installed.
- Routes, names, answers, texts: HIGH. Measured.
- Verdict design: MEDIUM. Every caller was traced, and no prototype was built.
- Later `SessionStart` from the load: MEDIUM. The call was measured there, the full hook path was not.

**Research date:** 2026-12-23, checkout `6a2c59fd`
**Valid until:** 2027-01-06, or the next pi-mcp-adapter or Claude Code release that names `mcp_tool` or `runtime-tool-call`
