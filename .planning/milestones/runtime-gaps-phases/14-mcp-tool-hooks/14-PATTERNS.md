# Phase 14: MCP Tool Hooks - Pattern Map

**Mapped:** 2026-12-23 (checkout `6a2c59fd`)
**Files analyzed:** 54, with a group of like files (leaf tests, step files, docs) counted once
**Analogs found:** 53 / 54, and one partial (the real-adapter integration test)

Paths are relative to `extensions/pi-claude-marketplace/` unless they start with `test/`, `features/`, `docs/`, or `.planning/`. Line numbers are from this checkout. Every analog named here is git-tracked source.

New names below (`mcpToolHook`, `skillMcpToolHook`, `mcpToolHookFlags`, `platform/mcp-tool-call.ts`, `bridges/hooks/mcp-tool-exec.ts`) are the proposals of `14-RESEARCH.md`. The leaf names in `domain/components/hooks/` are proposals of this map.

## Read first: call sites that compile clean when missed

The two new facts are optional fields, so the compiler finds none of these. Give each one an explicit plan item and a test.

| # | Site | What goes wrong when it is missed |
|---|---|---|
| 1 | `domain/plugin-resolver.ts:881-898`, the object literal in `materializableViewFor` | It builds a fresh `{ compatibility: ... }`. Without the two facts copied in, a fresh resolution under the built-in MCP stays `installable`, so install needs no `--partial`. |
| 2 | `domain/plugin-resolver.ts:191,210`, `materializableFields` | The partial's flags never reach the resolved plugin, so nothing after it sees the hook. |
| 3 | `domain/mcp-implementation.ts:311-316`, the early return of `effectiveMcpCompatibility` | A record with unreadable or malformed servers never reports the hook. |
| 4 | `orchestrators/plugin/mcp-verdict.ts:63-65`, the early return of `recordMcpDependency` | The same record loses `requires pi-mcp-adapter`. |
| 5 | `orchestrators/plugin/update-preflight.ts:506`, `view.unsupported.some((kind) => kind !== "mcpServers")` | **Not named in the research.** This guard returns `false` for any kind but `mcpServers`, before `newlyDroppedKinds` runs. A plain update of an installed plugin whose hook is dropped only by the built-in MCP then asks for consent again, against D-RG14-04. |
| 6 | `orchestrators/plugin/mcp-verdict.ts:118`, `kind !== "mcpServers"` in `newlyDroppedKinds` | The same for a baseline that cannot be read. |
| 7 | The `mcpDependencyOf` calls listed under "MCP dependency call sites" | The marker is missing on one command's row only. |
| 8 | `orchestrators/plugin/update-swap.ts:933-939,970-974` | An update keeps a stale fact, or never writes a new one. |
| 9 | `orchestrators/plugin/info.ts:1432-1437`, `agentHookFlagsOf` | It copies named fields, so a new fact is dropped without an error. |

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `platform/mcp-tool-call.ts` (new) | service (bus client) | request-response | `platform/subagent-bus.ts`, `registerRuntimeAgent` | exact |
| `domain/components/hooks/mcp-tool-input.ts` (new) | utility | transform | `domain/components/hooks/hook-verdict.ts` | role-match |
| `domain/components/hooks/mcp-tool-answer.ts` (new) | utility | transform | `domain/components/hooks/hook-verdict.ts`, `bridges/hooks/hook-labels.ts` cause tables | role-match |
| `domain/components/hooks/mcp-tool-need.ts` (new), or a member of `pi-subagents-need.ts` | utility | transform | `domain/components/hooks/pi-subagents-need.ts:7-29` | exact |
| `bridges/hooks/mcp-tool-exec.ts` (new) | service (hook executor) | request-response | `bridges/hooks/http-exec.ts` | exact |
| `bridges/hooks/handler-router.ts` | route | request-response | its own `http` spec | exact |
| `bridges/hooks/hook-labels.ts` | utility | transform | its `agent` arm and `AGENT_FAILURES` | exact |
| `bridges/hooks/on-failure.ts` | utility | transform | its call from `httpFailure` | exact |
| `bridges/hooks/exec-result.ts` | model | transform | `AgentFailureCause`, `HookFailure` | exact |
| `bridges/hooks/runtime.ts` | store | CRUD | `mcpServerFor` | exact |
| `bridges/hooks/mcp-server-table.ts` | utility | transform | `findMcpServer` | exact |
| `bridges/hooks/late-session-start.ts` | store | event-driven | its own ledger | exact |
| `bridges/hooks/payloads/session-start.ts` | model | event-driven | `newPluginsOnly` | exact |
| `bridges/hooks/dispatch.ts` | service | event-driven | `matchValueFires` | exact |
| `bridges/hooks/event-router.ts`, `index.ts` | provider | event-driven | `lateSessionStartRun` | role-match |
| `bridges/hooks/timeout.ts` | utility | transform | comment only | exact |
| `domain/components/hooks/handler-types.ts` | config | transform | `agent` in `RUNNABLE_HANDLER_TYPES` | exact |
| `domain/components/hooks/schema.ts` | model | transform | the `Type.Refine` for `http` | exact |
| `domain/mcp-implementation.ts` | service | transform | `withMcpServersKind` | exact |
| `domain/plugin-resolver.ts`, `resolver-types.ts`, `hooks-resolution.ts`, `skill-hooks-resolution.ts` | service, model | transform | the `agentHook` lines in each | exact |
| `persistence/state-io.ts` | model | CRUD | `agentHook`, lines 116-119 | exact |
| `orchestrators/plugin/install-outcome.ts`, `update-swap.ts` | service | CRUD | the `agentHook` lines in each | exact |
| `orchestrators/plugin/mcp-verdict.ts`, `mcp-verdict-read.ts`, `update-preflight.ts` | service | transform | the `mcpServers` rules in each | exact |
| `orchestrators/plugin/{install-flow-results,install-flow-ledger,install-cascade,enable-disable,list-installed-row,info}.ts` | service | transform | their `mcpDependencyOf` calls | exact |
| `test/platform/mcp-tool-call.test.ts` (new) | test | request-response | `test/platform/subagent-bus.test.ts` | exact |
| `test/platform/mcp-tool-bus-fake.ts` (new, only if two suites need it) | test | request-response | `test/platform/subagent-bus-fake.ts` | exact |
| `test/bridges/hooks/mcp-tool-exec.test.ts` (new) | test | request-response | `test/bridges/hooks/dispatch-agent.test.ts`, `http-exec.test.ts` | exact |
| `test/domain/components/hooks/mcp-tool-*.test.ts` (new) | test | transform | `test/domain/components/hooks/hook-verdict.test.ts` | exact |
| `test/integration/mcp-tool-call-conformance.test.ts` (new) | test | request-response | `test/integration/subagent-hook-ownership.test.ts` | partial |
| `test/architecture/compat-01-no-expansion.test.ts` | test | transform | `agentHook` in the key set, 683-704 | exact |
| `features/hook/mcp-tool-hooks.feature` (new) | test | event-driven | `features/hook/http.feature` | exact |
| `features/hook/mcp-tool-failures.feature` (new) | test | event-driven | `features/hook/agent-failures.feature` | role-match |
| `features/hook/mcp-tool-sessions.feature` (new) | test | event-driven | `features/hook/http-sessions.feature` | role-match |
| `features/hook/mcp-tool-install.feature` (new) | test | CRUD | `features/hook/agent-install.feature`, `features/mcp-server/companion-missing.feature` | exact |
| `features/lib/hook-files.ts` | utility | file-I/O | its `http` columns | exact |
| `features/lib/hook-mcp-tool-server.ts` | utility | request-response | its `tools/call` handler | exact |
| `features/step_definitions/hook/*.steps.ts` | test | event-driven | `http.steps.ts`, `tool-use.steps.ts:295-331` | exact |
| `features/hook/{http-info,handler-types,agent-install}.feature` | test | CRUD | see `14-RESEARCH.md` Q11 | exact |
| `docs/research/claude-mcp-tool-hooks.md` (new) | config (docs) | file-I/O | `docs/research/claude-agent-hooks.md` | exact |
| `docs/*.md`, `.planning/PROJECT.md`, `AGENTS.md`, `.planning/BACKLOG.md` | config (docs) | file-I/O | see `14-RESEARCH.md` Q10 | exact |

## Pattern Assignments

### `platform/mcp-tool-call.ts` (service, request-response)

**Analog:** `platform/subagent-bus.ts`. The peer writes its answer on the request object during `emit`, which is exactly the adapter's contract.

**Imports** (lines 47-53):

```typescript
import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import type { PiEventBus, PiEventSource } from "./pi-api.ts";
```

**Channel and validator at module level** (lines 57, 88-90):

```typescript
const RUNTIME_AGENT_REGISTER_CHANNEL = "pi-subagents:runtime-agent-register:v1";
const RUN_END_VALIDATOR = Compile(
  Type.Object({ runId: Type.Optional(Type.Unknown()), id: Type.Optional(Type.Unknown()) }),
);
```

**Emit, then read** (lines 272-289):

```typescript
  const request: { version: 1; name: string; definition: object; result?: unknown } = {
    version: 1,
    name,
    definition,
  };
  try {
    events.emit(RUNTIME_AGENT_REGISTER_CHANNEL, request);
  } catch (error) {
    // ... an answer left before the throw is released here
    logFailure("runtime agent", "not registered", error, forkName);
    return { kind: "no-owner" };
  }

  return registrationOf(request, forkName);
```

**Defensive read** (lines 230-259): `registrationOf` reads `request.result` inside a `try`, and a throwing getter reads as no owner. Copy that for the promise: require a thenable, check the settled value with the compiled validator inside a `try`, and turn a rejection into a failed call.

**Error text:** `logFailure` (202-209) keeps the peer's text out of the log for hooks. Return the failure code only.

`PiEventBus` is `platform/pi-api.ts:315-317`. The executor passes `pi.events`, as `dispatch-agent.ts:167` does. Keep the client stateless; `createSubagentBus` holds state only because it subscribes.

---

### `bridges/hooks/mcp-tool-exec.ts` (service, request-response)

**Analog:** `bridges/hooks/http-exec.ts` for the whole shape. Take the session check from `dispatch-agent.ts`.

**Imports to reuse** (http-exec.ts 1-23): `withHookDeadline` from `./abort.ts`, `capHookContext` from `./context-cap.ts`, `saveHookOutput`, `buildPayload`, `onFailureBlock`, `resolveTimeoutSeconds`, `buildTranslationContext` with `childHookIdentityOf`. Take `parseHookStdout` from `./wire-protocol.ts:94`, **not** `normalizeClaudeStdout`: `responseObject` (72-94) rejects plain text, which Claude Code accepts from an MCP tool.

**Signature and ports** (239-247): a factory over ports, which returns a `HandlerExecutor`.

```typescript
export function dispatchHttpHook(ports: HttpPorts) {
  return async (
    entry: HookInvocation,
    event: unknown,
    ctx: ExtensionContext,
    _pi: ExtensionAPI | undefined,
    runtime: HooksRuntime,
  ): Promise<HookExecResult> => {
```

The MCP executor needs `pi`. When `pi` is undefined, return `{ kind: "noop" }`, as `dispatch-agent.ts:100-107` does.

**Trust and generation, before the call and after the answer** (248-262, 301-303, 313-318):

```typescript
    const generation = runtime.currentGeneration();
    const trusted = runtime.isProjectTrusted(ctx.cwd);
    function stale(): boolean {
      return (
        ctx.signal?.aborted === true ||
        generation !== runtime.currentGeneration() ||
        trusted !== runtime.isProjectTrusted(ctx.cwd)
      );
    }
```

`captureOwner` (`dispatch-agent.ts:53-89`) adds the session id check and wraps each read in a `try`, because a stale context throws. The session timer of `Notification` needs that `try` (pitfall 11).

Do not copy the `SessionStart` early return of line 260. The router keeps launch hooks away, see "Later SessionStart".

**Deadline** (264, 301-307): `withHookDeadline(seconds, ctx.signal, run)` returns the value, `"cancelled"`, or `"timeout"`. It needs `T extends object`, so return an object from `run`. It settles even when the call never does.

**Budget** (62-70): `resolveTimeoutSeconds({ raw, event, pluginId, lane: "blocking", handlerType: "mcp_tool" })`. The default is already at `timeout.ts:41`; only its comment at line 36 is stale.

**Failure** (120-140): one function builds the noop failure, then asks `onFailureBlock`.

```typescript
  const failure: HookExecResult = { kind: "noop", failure: { kind: "http", error } };
  // observing events return `failure` here
  const facts = {
    startFailed: true,
    timedOut,
    exitCode: null,
    stdout: "",
    stderr: timedOut ? "" : error,
  };
  return onFailureBlock(entry, facts, failure) ?? failure;
```

Events that never block return the failure alone: `observeOnly` (96-104) plus `SubagentStart` and `PostModelSwitch` (124-130). Later `SessionStart` joins them.

**Context cap** (166-182): `capHookContext(text, "additionalContext", save)`. For plain text, use the source name that `withCappedContext` picks (`dispatch-exec.ts:279-295`): `"stdout"` when the context equals the trimmed text.

**Gaps of the analog. Do not copy them silently:**

- `http-exec.ts` never sets `succeeded: true`, so `once` needs its own line. `dispatch-agent.ts:35` sets it on success. The full rule is `withOnceSuccess` (`dispatch-exec.ts:231-250`): a skill hook, a success, and a `mutate` or a `noop` with no failure.
- `http-exec.ts` never sets `postCompactRun`, and `dispatch.ts:914` leaves out a PostCompact hook without it. `endedResult` (`dispatch-exec.ts:259-271`) sets it from `postCompactRunOf` in `payloads/post-compact.ts:76`. Decide whether the notice after `/compact` lists this hook.

---

### `bridges/hooks/handler-router.ts` (route)

`HANDLER_SPECS` (78-87) is total over `RunnableHandlerType`. The compiler demands the new row in the same commit as the runnable type. Copy the `http` row:

```typescript
  http: {
    execute: dispatchHttpHook(HTTP_PORTS),
    dedupeKey: ({ resolvedSource, handlerDecl }) =>
      JSON.stringify([resolvedSource, handlerDecl.type, handlerDecl.url, handlerDecl.if ?? ""]),
  },
```

The key is in `14-RESEARCH.md` Q7. `input` goes in as `JSON.stringify(input ?? {})`, so key order counts.

`dispatch.ts:473-478` sends only `prompt` and `agent` through the 12-slot queue. An `mcp_tool` hook takes the last line unchanged. `observed-subagent.ts:58-60` filters only the same two types. Neither needs an edit.

`test/bridges/hooks/handler-router.test.ts:251-273,420-426` uses `mcp_tool` as the type with no executor. Both cases need another type.

---

### `bridges/hooks/hook-labels.ts`, `exec-result.ts`, `on-failure.ts`

**Label:** `hookDisplayName` (hook-labels.ts 80-95) falls through to `decl.command ?? ""`. Add an arm beside `agent`. `server` and `tool` are `unknown` on `HookHandlerEntry`, so narrow them as the `prompt` arm does.

Callers of `hookDisplayName`, all fed by the one arm: `on-failure.ts:148`, `subagent-start.ts:46`, `event-adapters.ts:166`, `settle.ts:409`, `dispatch.ts:900,945,982,1035`.

**Failure kind:** add a closed cause union beside `AgentFailureCause` (exec-result.ts 83-94), one member to `HookFailure` (104-111), and a total `Record` beside `AGENT_FAILURES` (hook-labels.ts 248-260). `failureMessage` (264-290) is an exhaustive switch, so the compiler asks for the arm. A cause that names the server needs the name in the failure or in `FailedHook`.

Two limits of the notice path:

- `failureLine` (228-233) keeps the first line only, cut to 200 characters. The extra `PreToolUse` line of D-RG14-05 ("didn't check this action") does not survive as a second line. The `agent` arm (280-288) shows the way: put the sentence in the same line and leave room for it.
- `failureNotice` (dispatch.ts 1000-1009) collapses repeats only for `spawn` and `run`. A new kind shows each time, as HTTP does.

**`onFailure: "block"`:** `onFailureBlock` (118-157) already ignores `Stop` and `SubagentStop`, and it reads `async` only for a command hook. Its head is fixed:

```typescript
  const head = `[${hookDisplayName(decl)}]: ${outcome}; blocking because onFailure is "block"`;
```

Give it the MCP tail as input and pass the cause sentence through `facts.stderr`. `isBrokenJson` (69-76) is private here. The two causes "looks like JSON" and "not a hook's JSON output" need that split, so export it or move it; do not copy it (the duplication gate fails on a clone).

Callers of `onFailureBlock`: `http-exec.ts:139`, `dispatch-exec.ts:210,394,432`. All must keep today's text.

---

### Server lookup: `mcp-server-table.ts`, `runtime.ts`

The table is private in `runtime.ts:443` and has one reader:

```typescript
    mcpServerFor(tool: McpToolIdentity): HookMcpServer | undefined {
      return findMcpServer([...mcpServers.values()].flat(), tool);
    },
```

Add one reader of the same form (interface at 184-193, body at 582-588) over a pure function in `mcp-server-table.ts` beside `findMcpServer` (89-104). An entry holds `adapterKey` and `server.name` (21-27), where `server.name` is the `plugin:<plugin>:<server>` form. The rules are in `14-RESEARCH.md` Q3.

The table fills at `event-router.ts:1230-1235` and in `refreshMcpServersWith` (from 1473). Neither changes. `mcpServerEntries` already skips disabled records.

---

### Later `SessionStart`: `payloads/session-start.ts`, `dispatch.ts`, `late-session-start.ts`, `event-router.ts`, `index.ts`

**Analog:** the late run of HOOKLATESS-D1. It is close, and three of its rules do not fit.

| Step | Where | Pattern |
|---|---|---|
| Carry the choice on the event | `payloads/session-start.ts:36-42` | `newPluginsOnly?`, read by dispatch and never written to stdin |
| Filter on it | `dispatch.ts:2030-2036`, `matchValueFires` | `sessionStartRunsPlugin(event, entry)` returns false for a hook to leave out |
| Remember it for the load | `late-session-start.ts:49-70` | recorded once, taken once |
| Record it | `event-router.ts:2010-2017` | beside `lateSessionStart.recordDispatch(...)` |
| Run it from the load | `event-router.ts:1647-1680`, called at `index.ts:438` | `prepareSessionStartDataDirs`, `settlesWithin`, `heldForNextPrompt`, catch all |

What does not fit:

- `recordDispatch` drops the source `clear` (`START_SOURCES`, line 28), which is the source after `/new`.
- `lateSessionStartRun` returns unless the load reason is `startup` and the mode is headless (1656-1662). The MCP run needs every mode. The load reason says `startup` after `/new` too, so take the reason from `session_start` (`event.reason`, line 2011).
- `source` does not tell a launch from an in-session resume. Both read `resume`. Only `event.reason === "startup"` marks the launch.

A reload runs no SessionStart (2005-2007), so it records nothing and its load owes nothing. Keep that.

`source: "compact"` is dispatched at `event-router.ts:1752` and works directly. The filter must let it through.

---

### The runnable type: `handler-types.ts`, `schema.ts`

Add `"mcp_tool"` to `RUNNABLE_HANDLER_TYPES` (47-52). `EVENT_HANDLER_TYPES` already lists it for all 15 events, and `isRunnable` needs no exception.

The `input` check copies the `http` refinement (`schema.ts:70-77`):

```typescript
    Type.Refine(
      HOOK_HANDLER_SCHEMA,
      (handler) =>
        handler.type !== "http" || (typeof handler.url === "string" && URL.canParse(handler.url)),
      () => "url must be a valid URL",
    ),
```

Or put it in the JSON schema's `allOf` (60-65), beside `requiredStringFields("mcp_tool", ["server", "tool"])`. Tests: `test/domain/components/hooks/schema.test.ts:123,221-226`.

---

### The hook facts: the `agentHook` path, step by step

**Analog:** `agentHook` and `skillAgentHook` (D-RG13-04). Each row needs the parallel line. Two facts, because the hooks bridge and the skills bridge commit separately.

| Step | File and lines | Line to copy |
|---|---|---|
| Flags type, detector, recorder | `domain/components/hooks/pi-subagents-need.ts:7-29` | `AgentHookFlags`, `hasAgentHook`, `recordAgentHook(resolution, config, source)` |
| Accumulator field | `domain/hooks-resolution.ts:24` | `agentHookFlags?: AgentHookFlags;` |
| Record from plugin hooks | `domain/hooks-resolution.ts:131` | `recordAgentHook(resolution, hooks.value);` |
| Record from skill hooks | `domain/skill-hooks-resolution.ts:67` | `recordAgentHook(resolution, parsed.value, "skillAgentHook");` |
| Resolved plugin schema | `domain/resolver-types.ts:222-223` | `Type.TOptional<Type.TLiteral<true>>` |
| Partial to resolved | `domain/plugin-resolver.ts:191,210` | `...agentHookFlags,` |
| Record schema | `persistence/state-io.ts:116-119` | `Type.Optional(Type.Literal(true))` |
| Ledger summary type | `orchestrators/plugin/install-outcome.ts:392` | `extends AgentHookFlags` |
| Ledger context, start value | same file, 504, 1389 | `agentHookFlags: {}` |
| After the skills commit | same file, 1451-1453 | gated on `stagedSkillNames.length > 0` |
| After the hooks commit | same file, 1613-1615 | after `writeHookConfig` |
| Context to summary | same file, 1181 | `...context.agentHookFlags,` |
| Context to record | same file, 1814 | `...installCtx.agentHookFlags,` |
| Update, helper | `orchestrators/plugin/update-swap.ts:873-886` | `replaceAgentHook` sets or deletes one field |
| Update, skills | same file, 933-939 | with the failed-commit arm at 936 |
| Update, hooks | same file, 970-974 | only when `hookEntries !== undefined` |
| Record key pin | `test/architecture/compat-01-no-expansion.test.ts:682-704` | add both keys and the comment |

`hasAgentHook` and a second detector would differ in one string. Parameterize the detector on the handler type, or the duplication gate reports a clone. `replaceAgentHook` has a two-arm `delete`, because ESLint (`no-dynamic-delete`) refuses a computed `delete`. Two more fields need two more arms.

Reinstall runs on the update family and needs no line of its own.

---

### The verdict: `domain/mcp-implementation.ts`

**Analog:** `withMcpServersKind` in the same file (264-269):

```typescript
function withMcpServersKind(unsupported: readonly string[], mcpBlocked: boolean): string[] {
  return mcpBlocked && !unsupported.includes(MCP_SERVERS_KIND)
    ? [...unsupported, MCP_SERVERS_KIND]
    : [...unsupported];
}
```

Apply the same rule for `"hooks"` last, to the result of **both** branches of `effectiveMcpCompatibility` (311-318), when `active === "builtin"`. Set `installable: false` with it. Extend `StoredMcpCompatibility` (189-195) with the optional facts: `readRecordMcpVerdict` passes the record itself (`mcp-verdict-read.ts:45`), so a record supplies them with no edit there.

The doc comment at 290-305 lists the rules in order and needs the new one. Rule 1 ("the stored verdict stands under every implementation") becomes false as written.

Existing test table: `test/domain/mcp-implementation.test.ts:421-531`, with one case for each active implementation.

**Consumers that need no edit**, because they read the view: `reconcile/notify.ts:691`, `plugin/fetch.ts:547`, `plugin/candidate-facts.ts:53`, `plugin/install-outcome.ts:923,1171`, `plugin/info.ts:2918,3062,3295,3502`, `plugin/list-installed-row.ts:214`, `plugin/update-swap.ts:2003-2025`, `reconcile/convergence.ts:449-511`.

**Consumers that name the kind `mcpServers` and need the hook rule:** `mcp-verdict.ts:118` and `update-preflight.ts:506`. For both, a `hooks` drop counts as excused only when the neutral resolution does not make it:

```typescript
      (baseline.readable || kind !== "mcpServers" || neutral.unsupported.includes(kind)),
```

In `dropsNothingNew`, a `hooks` kind that `neutral.unsupported` also holds must still return `false`, as today. The comments at `mcp-verdict.ts:100-109` and `update-swap.ts:1995-1997` state the rule for `mcpServers` alone.

---

### MCP dependency call sites (the `{requires pi-mcp-adapter}` marker)

`mcpDependencyOf(configs)` builds the set of implementations that run each server, then folds it (`mcp-verdict.ts:49-52`). The hook fact is one more member that only the adapter runs, `["adapter"]`:

```typescript
export function mcpDependencyOf(configs: readonly unknown[]): McpDependency | false {
  const runs = configs.map(implementationsRunning).filter((ids) => ids.length > 0);
  return runs.length === 0 ? false : { kind: "mcp", runEvery: runEveryOf(runs) };
}
```

`runEveryOf` then gives `adapter`, or `split` beside a server that only the built-in MCP runs. `MCP_NAME_TABLE` (`shared/concerns/soft-dep.ts:129-152`) already words every case and needs no change.

**Make the new parameter required.** An optional one lets each site below compile without it.

| Call | Source of the facts at that site |
|---|---|
| `orchestrators/plugin/mcp-verdict.ts:64,67` (`recordMcpDependency`) | `record`. Widen the `Pick<PluginInstallRecord, "resources">` at line 61. |
| `orchestrators/plugin/install-flow-results.ts:408` | `summary` |
| `orchestrators/plugin/install-flow-ledger.ts:468` | `installCtx` (a summary) |
| `orchestrators/plugin/install-outcome.ts:1971` | `summary` |
| `orchestrators/plugin/install-cascade.ts:1276` | `summary` |
| `orchestrators/plugin/update-swap.ts:1920` | `effectiveRecord`, as `declaresAgents` reads it at 1834-1839 |
| `orchestrators/plugin/enable-disable.ts:3067` (`stagedMcpSignal`) | takes only `resolved` today. Its callers at 565 and 1162 both hold `summary`. |
| `orchestrators/plugin/info.ts:1121` | `resolved`. `ResolvedHookFields` at line 930 extends `AgentHookFlags`. |

Use the staged facts of the summary where one exists, as `needsPiSubagents(..., summary)` does at the neighbouring line of each site.

Reached through `recordMcpDependency`, no edit: `list-installed-row.ts:80,103`, `info.ts:2268`, `mcp-verdict-read.ts:76`, and its callers `install-flow-results.ts:388,1036`.

---

### `orchestrators/plugin/info.ts`, the note

**Analog:** `workflowFolderNotes` (1766-1800), joined at 1756-1763. It returns `[]` for a disabled record and one sentence otherwise. The installed arm already has `mcpImplementation`, `record`, and `verdict` in scope:

```typescript
  const folderNotes = await workflowFolderNotes(args, record);
  return { ...view, inventory: { ...inventory, notes: [...inventory.notes, ...folderNotes] } };
```

A fresh plugin's row goes through `composeResolvedComponents` (notes at 1117-1120). D-RG14-04 asks for the note on an installed plugin only. `PERSISTED_HOOK_ENTRY_SCHEMA` (`state-io.ts:69-72`) stays as it is.

---

### Pure leaves in `domain/components/hooks/`

**Analog:** `hook-verdict.ts`: no imports, a discriminated result, one doc comment with the decision ID, and `unknown` in. Its narrowing (12-30) is the form for reading `details.mcpResult.content`.

- `mcp-tool-input.ts`: substitution and the 256-level depth check. The sketch is in `14-RESEARCH.md` "Code Examples". Check the depth before the walk.
- `mcp-tool-answer.ts`: answer text in the three-step order of Q6, and the adapter code to cause table. Use a total `Record` over the cause union, as `AGENT_FAILURES`.

The `domain` zone may not import `platform`, so the answer type is `unknown` or declared in the leaf.

---

### Unit tests

**Bus client:** `test/platform/subagent-bus.test.ts:1-60`: `node:test`, `strong-mock` where a call is expected, `captureDebugLog` for log lines, and a local bus that throws on an unknown channel. `subagent-bus-fake.ts` shows the reusable form (options for answer, refusal, and `throwOn`; `emitted` records each payload). Make a fake file only when the executor's suite needs it too.

**Executor:** `test/bridges/hooks/dispatch-agent.test.ts:18-82`: one `ENTRY` constant, one `EVENT`, a `setup(options)` that returns the bus, the runtime, and `run(entry, ctx, event)`. A case is arrange, act, assert with `assert.deepStrictEqual(decision, ...)`.

**Tables:** `test/orchestrators/plugin/update-swap.test.ts:3316-3428` has the before-and-after matrix of the two agent facts, failed bridges included. `test/persistence/state-io.test.ts:674-702` has the accepted and refused values. `test/domain/resolver-types.test.ts:112-123` has the type proofs. `test/orchestrators/plugin/{install-outcome,install-cascade,install-flow-results,install-flow-ledger,enable-disable,list-installed-row,info}.test.ts` each hold an `agentHook` table to extend.

Tests that name `mcp_tool` as unsupported and need another example: `test/domain/components/hooks/{handler-types,partition}.test.ts`, `test/domain/{hooks-resolution,skill-hooks-resolution}.test.ts`, `test/bridges/hooks/handler-router.test.ts`, `test/orchestrators/plugin/{enable-disable,info}.test.ts`. The two at `test/orchestrators/plugin/shared.test.ts:3840-3848` test a type mismatch on `Setup` and can stay. So can `test/bridges/hooks/timeout.test.ts:531`.

---

### `test/integration/mcp-tool-call-conformance.test.ts`

**The usual conformance form does not work here.** `pi-mcp-adapter-peer.ts:89-94` imports compiled files from the peer's `dist/`. The event `runtime-tool-call:v1` exists only in the adapter's root `index.ts`, and Node does not strip types under `node_modules` (`mcp-status-conformance.test.ts:20-22` says so). The event name is not in any `dist/` file.

Two workable forms:

1. **A real Pi that loads the adapter.** Analog: `test/integration/subagent-hook-ownership.test.ts`, which runs real Pi processes with a companion and shares one compile cache (70-111), over `features/lib/subagent-hook-session.ts`. This proves the answer shapes.
2. **A source pin.** Analog: `readPiMcpAdapterDist` with `CONTRACT_LINE_PREFIXES` (`mcp-status-conformance.test.ts:38-42,111-130`), pointed at the root `index.ts`. This notices a renamed event and proves no shape.

Use form 1 for Q2 and Q6. Resolve the peer with `findCachedPeer` from `optional-peer.ts:111`, so the declared floor is what runs.

---

### Scenarios under `features/hook/`

**Calls (`mcp-tool-hooks.feature`), adapter:** `features/hook/http.feature`, scenario "An installed HTTP hook denies a Bash call": publish, install, reload, prompt, then check the model's calls, the project file, and the server's requests. For the MCP side, `features/hook/mcp-tool-names.feature:9-35` has the steps that publish a stub server and wait until the adapter has listed it.

**Install (`mcp-tool-install.feature`):** `features/hook/agent-install.feature:7-45` for info, install, and row tables.

**No implementation:** `features/mcp-server/companion-missing.feature:58-79`, with `the user's pi settings turn off pi's built-in mcp`.

**A switch with no plugin command:** `companion-missing.feature:81-111`, tag `@own-implementation`, with `the user restarts pi with pi-mcp-adapter`.

**Pairs:** `features/mcp-server/verdict-markers.feature:379-430` shows an `@adapter-only` and `@builtin-only` pair on one plugin.

**Tags** (`cucumber.json`): the `builtin` profile runs only `(@mcp or @builtin-only) and not @adapter-only`. An untagged scenario runs only under the adapter.

**`features/lib/hook-files.ts`, five edits for a new type:**

| Lines | Edit |
|---|---|
| 111, 158 | `RecordingHookType` and `TYPES` |
| 120-154 | fields `server`, `tool`, `input` on `RecordingHook` |
| 159-168 | an `MCP_ONLY` set and the allowed columns, as `HTTP_ONLY` and `HTTP_COLUMNS` |
| 294-330, 426-432 | the cell parsers and the check in `parseRow` |
| 651-670 | an arm in `recordingHandler`. **Its last arm is `command`, so a missed type publishes a command hook.** |

`on failure`, `timeout`, `if`, and `once` already exist. Extend the header comment (6-12).

**`features/lib/hook-mcp-tool-server.ts`:** the `tools/call` handler (71-100) picks its answer from `arguments.text`, with `fail` for an error result. `redact` and `image` show how to add a payload. A delay or an exit needs a change in `serve` (116-159), because `replyTo` is synchronous. The records at 134-142 hold each request, and only when the server gets `plugin` and `server` arguments. A user's server is started without them by `piMcpText` (`tool-use.steps.ts:297-304`), so its calls leave no record today.

---

### `docs/research/claude-mcp-tool-hooks.md`

**Analog:** `docs/research/claude-agent-hooks.md`: what the page separates and from which runs, then one section for each program and date. Each paragraph starts with an evidence label (`[probe]`, `[docs]`, `[pi-probe]`), and run tables name the run and the effect. `docs/research/claude-http-hooks.md` is the second example.

## Shared Patterns

### Trust, generation, and session

**Source:** `bridges/hooks/http-exec.ts:248-262,301-318` and `bridges/hooks/dispatch-agent.ts:53-89`
**Apply to:** the executor. Check before the call and again before the answer counts. A stale run gives `{ kind: "noop" }` and no notice.

### Debug log

**Source:** `shared/debug-log.ts`, `hookDebugLog(message, tag?)`, which redacts
**Apply to:** the bus client, the executor, and the launch skip. Log the failure code, never the server's text. `dispatch.ts:464-471` logs a skip once for each event.

### Never throw to Pi

**Source:** `event-router.ts:1653-1679`, `platform/subagent-bus.ts:230-259`
**Apply to:** the executor and the load run. Each outer body is one `try` whose `catch` debug-logs (NFR-2).

### Closed cause tables

**Source:** `exec-result.ts:83-94` with `hook-labels.ts:248-260`
**Apply to:** the MCP causes. A union plus a total `Record`, so a new cause is a compile error.

### Optional record facts

**Source:** `persistence/state-io.ts:110-119`
**Apply to:** the two new facts. Optional and additive, no `schemaVersion` bump (GEN-01), and `true` or absent, never `false`.

## Order constraints for the planner

- `RUNNABLE_HANDLER_TYPES`, the `HANDLER_SPECS` row, and the executor land in one commit. `routeHookHandler` indexes a total record, and an executor with no importer is dead code to fallow.
- `platform/mcp-tool-call.ts` and the pure leaves have no importer until then. An earlier plan that lands them alone fails `npm run fallow`. Either land them with the executor, or use the `ignoreExports` rule of `.planning/codebase/CONVENTIONS.md` (D-P6-08). `14-RESEARCH.md` puts them in wave 1 without saying this.
- The verdict work can land before the type turns on: no resolver output carries the fact yet.
- The six scenarios of `14-RESEARCH.md` Q11 change before the type turns on.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| the real-adapter half of `test/integration/mcp-tool-call-conformance.test.ts` | test | request-response | Every pi-mcp-adapter test imports `dist/` modules or reads text. None starts a Pi with the adapter. `subagent-hook-ownership.test.ts` is the nearest, with pi-subagents. |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{bridges/hooks,domain,orchestrators,persistence,platform,shared}`, `index.ts`, `test/`, `features/`, `docs/research/`
**Search method:** codegraph for the verdict path, then `rg` for each `agentHook`, `needsPiSubagents`, `mcpDependencyOf`, `effectiveMcpCompatibility`, `resolutionFor`, and `"mcpServers"` use
**Not checked:** no code was run. Test tables were located by search, and only the ranges quoted here were read.
**Pattern extraction date:** 2026-12-23
