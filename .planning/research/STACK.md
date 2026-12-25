# Stack Research

**Domain:** Run-time parity seams for the `pi-claude-marketplace` Pi extension (milestone `runtime-gaps`, scope groups A to C)
**Researched:** 2026-12-14
**Confidence:** HIGH for every seam marked "exists" (read in the installed or published package's type files and source, file and line named). MEDIUM where a row says "inferred". Anything about Claude Code's own behavior is out of this file's scope and marked "not verified here".

## Bottom line

1. **No new npm dependency and no floor bump are needed.** Every seam that groups A and B need exists at the current floors: Pi `>=1.9.1`, pi-subagents `>=0.89.2`, pi-mcp-adapter `>=7.0.1`. Pi 1.10.0 adds nothing these capabilities use. pi-subagents 0.90.0 adds only `task:subagent:lifecycle`, and better routes exist at 0.89.2 (see A4).
2. **A model call (B2 `prompt` hooks) goes through `ctx.modelRegistry.complete()`, not through `@earendil-works/pi-ai`.** Pi's own docs say to use the registry instead of `pi-ai/compat`, because compat does not see Pi's stored credentials or extension providers. So pi-ai stays a dev dependency, and nothing moves to `peerDependencies`.
3. **`agent` hooks (B3) and `context: fork` (A6) have a documented foreground request/response API in pi-subagents at the floor:** the structured delegation API (`prompt-template:subagent:request` / `:response`), identical in 0.89.2 and 0.90.0. It returns the child's final text or a schema-checked JSON value.
4. **`mcp_tool` hooks (C1) are half blocked.** pi-mcp-adapter (since 4.0.0, so at the floor) lets any extension call an MCP tool through the `pi-mcp-adapter:runtime-tool-call:v1` event. Pi's built-in MCP has no such route: in Pi 1.9.1 and 1.10.0, `executeTool` exists only on a tool's own `execute()` context. That half needs an upstream Pi change.
5. **For agent `maxTurns` and `isolation` (C2), pi-subagents has no agent frontmatter field.** It removed turn budgets in 0.59.0. Worktree isolation is a per-launch `subagent` tool parameter, not an agent field. `memory` exists as a frontmatter field, but in a different shape from Claude Code's.

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| `@earendil-works/pi-coding-agent` (peer) | `>=1.9.1`, no change | Every Pi event and API this milestone uses: `model_select`, `thinking_level_select`, `user_bash`, `tool_call` blocking, `agent_settled`, `input`, `setThinkingLevel`, `setActiveTools`, `setModel`, `ctx.modelRegistry`, `pi.events` | All of them are in 1.9.1 `dist/core/extensions/types.d.ts` (lines below). 1.10.0's only API addition is `registerPendingNamespace`/`getPendingNamespaces`, which none of the capabilities need. |
| `pi-subagents` (optional peer) | `>=0.89.2`, no change | Runner for `context: fork`, `agent` hooks, and the `subagent` tool that the `Agent`/`Task` matchers map to; source of SubagentStart/SubagentStop facts | The structured delegation API, the runtime agent registration event, the event-bus RPC, `subagent:async-started`/`-complete`, and the `subagent` tool schema are all present at 0.89.2. |
| `pi-mcp-adapter` (optional peer) | `>=7.0.1`, no change | `mcp_tool` hooks when the adapter is the active MCP implementation | `pi-mcp-adapter:runtime-tool-call:v1` has been there since 4.0.0 (CHANGELOG line 265 on). |
| Node.js built-ins | engines unchanged (`^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`) | `http` hooks: global `fetch`, `AbortSignal.timeout`, `Headers`; `Notification` idle timer: `setTimeout`/`clearTimeout`; `CLAUDE_PID`: `process.pid` | All are stable globals on every supported Node line. No library is needed. |

### Supporting Libraries

None to add. The table lists what stays as it is and why.

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@earendil-works/pi-ai` | dev `1.9.1` (exact), unchanged | The faux model provider that the cucumber harness loads (`features/lib/scripted-model/extension.ts:48,54`). A `prompt` hook scenario uses the same scripted model. | Test harness only. Production code takes its model-call types from `platform/pi-api.ts`, derived structurally from `ExtensionContext["modelRegistry"]`. That is the pattern `pi-api.ts:160-174` already uses for `AssistantMessage`. |
| `typebox` | unchanged | A schema for the `agent` hook's structured verdict (`{ ok, reason }`), passed to the delegation API as a JSON Schema object | Only when the `agent` hook phase builds the request. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| `scripts/install-test-peers.mjs` | Installs the floor copies of pi-subagents and pi-mcp-adapter for the integration and cucumber suites | Keep the floors. A test of the delegation API or the MCP runtime call runs against 0.89.2 and 7.0.1. |
| `canary-pi.yml` | Runs the suites against the newest Pi and companions every week | It catches a 0.90.x or later change to the delegation contract without a floor bump. |

## Seam inventory (each row checked in the installed or published files)

Paths are relative to the package root. "Pi 1.9.1" means `node_modules/@earendil-works/pi-coding-agent` in this worktree. pi-subagents 0.89.2 and pi-mcp-adapter 7.0.1 were read in the floor copies under `../pi-claude-marketplace-pi-canary/node_modules/.cache/optional-peers/` (this worktree has no cache yet). pi-subagents 0.90.0 and Pi 1.10.0 were unpacked with `npm pack` into the scratchpad.

### Group A

| Item | Seam | Where (version) | Status |
|------|------|-----------------|--------|
| A1 `Agent`/`Task` matchers | The pi-subagents tool is named `subagent` (`src/extension/index.js:698`). Model-facing top-level parameters: `agent, task, workflow, args, async, model, cwd, worktree, output, action, id, message, options`, plus `label` from 0.90.0 (`src/extension/schemas.js:271-276`). With `disabledFeatures: ["workflow-scripts"]` the schema adds `tasks` and `chain` (`schemas.js:282-300`). Pi delivers it as `CustomToolCallEvent` (`toolName: string`, `input: Record<string, unknown>`), Pi 1.9.1 `types.d.ts:1003-1006`. | pi-subagents 0.89.2 and 0.90.0 (only `label` differs) | **Exists.** A direct mapping to Claude Code's `Agent` input: `subagent_type` from `agent`, `prompt` from `task`, `description` from `label` (0.90.0 only; at 0.89.2 leave it out or use the agent's description), `model` from `model`. A call with `action` is a management call, not a launch, and should not match. A `chain`, `tasks`, or `workflow` call launches several agents; how a hook sees it is a design decision. Claude Code's exact `tool_input` field list: not verified here. |
| A2 `hooks` in `plugin.json` and in the marketplace entry | No new Pi seam. It is resolver and bridge work inside the extension. | n/a | **No stack change.** |
| A3 `PostModelSwitch` | `pi.on("model_select", ...)` with payload `{ model, previousModel, source: "set" \| "cycle" \| "restore" }`, Pi 1.9.1 `types.d.ts:912-919`. It is emitted from `AgentSession._emitModelSelect` (`dist/core/agent-session.js:2145-2154`) for `setModel` (`source: "set"`, line 2177) and for cycling (`"cycle"`, lines 2228 and 2249), and skipped when the old and new models are equal. In 1.9.1's JS, nothing emits `"restore"`, so resuming a session fires no event (inferred from a search of `dist/`). | Pi 1.9.1, unchanged in 1.10.0 | **Exists.** Note: a `pi.setModel()` that the extension itself makes for B4 also fires `model_select` with `source: "set"`, so a skill `model` switch would fire `PostModelSwitch` unless the bridge filters it. Whether Claude Code fires it there: not verified here. |
| A4 `SubagentStart`/`SubagentStop` | Three routes. **(a)** Pi's own `tool_call`/`tool_execution_start` and `tool_result` events for `toolName === "subagent"`: the result's `details.results[]` (`SingleResult`, pi-subagents `src/shared/types.d.ts:1168-1260`) carries `agent`, `index`, `runId`, `exitCode`, `messages` (so the last assistant message), `finalOutput`, `sessionFile`, and `transcriptPath`, for single, chain, and parallel foreground runs alike. **(b)** For background runs, `pi.events` `subagent:async-started` (payload: `id`, `pid`, `agent`, `agents`, `cwd`, `asyncDir`, ...; `src/runs/background/async-execution.js:1546-1565`) and `subagent:async-complete` (payload with `results[].summary`, `sessionPath`, `agent`; `src/runs/background/result-watcher.js:555-572`). **(c)** `task:subagent:lifecycle`, 0.90.0 only, payload `{ id, status: started \| completed \| failed \| aborted, agent, description, success?, mode: "foreground", parentWorkflowRunId?, workflowKey? }` (`src/shared/types.d.ts:2484-2494`). It is emitted only in `runSinglePath` (`src/runs/foreground/subagent-executor.js:3656`, emits at 3908, 3988, 4057, 4060). It has no transcript, no last message, and no cwd. | (a) Pi 1.9.1 + pi-subagents 0.89.2; (b) 0.89.2; (c) 0.90.0 | **Exists without a bump through (a) plus (b).** Do not bump to 0.90.0 for (c): it covers only single foreground runs and lacks the stop fields. A pi-subagents-launched child's own hooks already see the child identity through the `<active_agent>` prompt section (`bridges/hooks/runtime.ts:52-70`). |
| A5 `CLAUDE_PID`, `CLAUDE_CODE_CHILD_SESSION` | `process.pid`: the extension runs inside the Pi process (Pi's loader imports it with jiti, `dist/core/extensions/loader.js:491-513`), so it is the Pi process, or for a background child the pi-subagents runner process. Child status: the existing `ChildIdentity` of the hooks runtime (`bridges/hooks/runtime.ts:52`, known through `<active_agent>`) and `isSubagentChild(process.env)` (`platform/subagent-child.ts:29`). | Pi 1.9.1, pi-subagents 0.89.2, existing extension code | **Exists.** No Pi seam is missing. What the variables must hold in Claude Code: not verified here. |
| A6 `effort` | `pi.getThinkingLevel()`/`pi.setThinkingLevel(level)` (`types.d.ts:1359-1364`); levels `off \| minimal \| low \| medium \| high \| xhigh \| max` (`@earendil-works/pi-agent-core/dist/types.d.ts:300`). `setThinkingLevel` clamps to the model, **writes a `thinking_level_change` entry to the session file**, and fires `thinking_level_select` (`agent-session.js:2261-2280`). | Pi 1.9.1 | **Exists.** A skill-scoped effort must save the level before the turn and restore it after (`agent_settled`). The change is recorded in the transcript. |
| A6 `disallowed-tools` | `pi.getActiveTools()`/`pi.setActiveTools(names)` (`types.d.ts:1341,1350`) change only the set **declared to the model**. They take effect on the next turn and rebuild the system prompt (`agent-session.js:1199-1221`). `types.d.ts:1346-1349`: tools with `codemode` or `deferred` exposure "stay callable from codemode scripts whether active or not". Enforcement is `tool_call` returning `{ block: true, reason }` (`types.d.ts:1118-1127`), which also fires for nested calls (`parentToolCallId`, `types.d.ts:960-970`). | Pi 1.9.1 | **Exists, and it needs both seams.** `setActiveTools` alone leaks through codemode and MCP tools, so the `tool_call` block is what enforces the rule. Pi's built-in MCP tools default to `codemode` exposure (`dist/extensions/mcp/index.d.ts:1-26`). |
| A6 `context: fork` | pi-subagents structured delegation API: `pi.events.emit("prompt-template:subagent:request", { requestId, ownerRunId, nodeId, agent, task, context: "fresh" \| "fork", cwd, model?, thinking?, timeoutMs?, toolBudget?, skill?, result: { kind: "text" } \| { kind: "structured", schema } })`. The terminal answer comes on `prompt-template:subagent:response` with `status`, `result` (`{ kind: "text", text }` or `{ kind: "structured", value }`), `usage`, and `error` (`src/api/delegation.d.ts`, the same file in 0.89.2 and 0.90.0). It is foreground only and runs through the same executor as the `subagent` tool (`docs/extension-api.md` "Structured delegation API"). | pi-subagents 0.89.2 | **Exists.** It needs a configured agent name. Claude Code's skill `agent` field (default `general-purpose`) maps onto a pi-subagents agent, or onto a runtime agent this extension registers through `pi-subagents:runtime-agent-register:v1` (same doc, "Runtime agent registration"; present in 0.89.2). |

### Group B

| Item | Seam | Where (version) | Status |
|------|------|-----------------|--------|
| B1 `http` hooks | Node's global `fetch` + `AbortSignal.timeout`. | Node 22/24/26 | **Exists; no dependency.** Project rule, not a gap: `rule-packs/architecture.json:131-136` (`fetch-chokepoint`) admits only `platform/hosted-manifest-fetch.ts`, and `no-network-modules` bans `undici` and the Node network modules (`architecture.json:125`). The maintainer must decide on a second `fetch` file (for example `platform/http-hook-fetch.ts`), add it to the rule's `exclude`, and add a NFR-5 decision row. Do not import `undici`. |
| B2 `prompt` hooks | `ctx.modelRegistry.complete(model, context, options)` returns `Promise<AssistantMessage>` with request-time auth (`dist/core/model-registry.d.ts:40`). Model lookup: `ctx.model` (current), `ctx.modelRegistry.find(provider, id)` (`:29`), `getAvailable()` (`:28`), `hasConfiguredAuth(model)` (`:32`), `ctx.scopedModels`. `ctx.modelRegistry` is on every `ExtensionContext` (`types.d.ts:251`), so an event handler can use it. Pi `docs/extensions.md:1224`: "Use these instead of `pi-ai/compat` streaming functions, which cannot see extension provider registrations." Pi's own examples do this (`examples/extensions/summarize.ts:181`, `qna.ts:86`, `handoff.ts:131`). | Pi 1.9.1, unchanged in 1.10.0 | **Exists without importing pi-ai.** Do not use `completeSimple` from `pi-ai/compat`: that module calls itself temporary ("deleted with the coding-agent ModelManager migration", `pi-ai/dist/compat.d.ts:1-11`) and injects only environment API keys, so OAuth logins and `auth.json` keys are missed. Which model a hook uses (Claude Code defaults to a small fast model) and how its answer format maps are maintainer decisions for the phase. |
| B3 `agent` hooks | The same delegation API as A6, with `result: { kind: "structured", schema }`, so the verdict comes back as validated JSON. The hook's prompt becomes a runtime-registered agent or a `task` for a fixed one. | pi-subagents 0.89.2 | **Exists.** Risk to spike: the doc says to emit "from a supported event callback or queued application step, not by recursively invoking the `subagent` tool inside another tool's `tool_call` hook". A `PreToolUse` agent hook runs inside our `tool_call` handler, so whether emitting from there is allowed needs a test. |
| B4 skill/command `model` | `pi.setModel(model)` returns `Promise<boolean>`, false without auth (`types.d.ts:1357`, `agent-session.js:2957-2960`). It **writes a `model_change` entry**, re-applies the per-model thinking level, and fires `model_select` (`agent-session.js:2161-2177`). Model lookup through `ctx.modelRegistry.find`. | Pi 1.9.1 | **Exists.** Like effort, a per-skill switch must restore the earlier model after the turn. Reuse the existing `--map-model` alias table (D-PG1-15) for `sonnet`/`opus`/`haiku`. |
| B5 skill frontmatter `hooks` | No new Pi seam: the hooks bridge's existing event handlers, with a hook source whose lifetime is "while the skill is active". | n/a | **No stack change.** |
| B6 `Notification` `idle_prompt` | Start the timer on `agent_settled` (`{ aborted }`, `types.d.ts:830-834`), which fires once nothing else will run. Cancel it on `input` and `agent_start`. `ctx.isIdle()` (`types.d.ts:262`) checks again when the timer fires. `ui_prompt_start`/`ui_prompt_end` exist (`types.d.ts:837-850`) if a later phase wants other notification types. | Pi 1.9.1 | **Exists.** Use an `unref()`'d `setTimeout`, cleared on `session_shutdown`. |
| B7 refusal for a typed `user-invocable: false` command | The `input` event can return `{ action: "handled" }` (`types.d.ts:951-958`). The bridge already subscribes to `input`. | Pi 1.9.1 | **Exists.** Reopening D-CF3-02 is the maintainer's call. |

### Group C

| Item | Seam | Where (version) | Status |
|------|------|-----------------|--------|
| C1 `mcp_tool` hooks, adapter active | `pi.events.emit("pi-mcp-adapter:runtime-tool-call:v1", { version: 1, tool, args?, server? })`. The adapter sets `request.result` to a promise during `emit()`, which resolves to `{ ok: true, result: AgentToolResult }` or `{ ok: false, error }` (`pi-mcp-adapter/index.ts:168-183` for the types, `:1318-1347` for the handler). Approval settings and disabled servers apply. The output guard applies. It works from `session_start` on (`docs/extension-api.md` "Runtime tool calls from other extensions"). | pi-mcp-adapter 7.0.1 (added in 4.0.0) | **Exists.** |
| C1 `mcp_tool` hooks, Pi built-in MCP active | `executeTool(name, args, options)` is declared only on `ExtensionToolContext`, the context of a tool's own `execute()` (`types.d.ts:295-306`). `ExtensionContext` (what event handlers get, `types.d.ts:239-279`) and `ExtensionAPI` have no such method. The runtime's `executeTool?` (`types.d.ts:1693-1694`) is internal to the runner. `ToolInfo` from `pi.getAllTools()` carries no `execute` (`types.d.ts:1590-1595`). The built-in MCP extension exports no call API (`dist/extensions/mcp/index.d.ts`); its tools are `mcp__<server>__<tool>` tools in Pi's pipeline. 1.10.0 does not change this (types diff: only `registerPendingNamespace`). | Pi 1.9.1 and 1.10.0 | **Missing (Pi gap).** Upstream request below. |
| C2 agent `maxTurns` | pi-subagents 0.59.0 CHANGELOG (line 1448): "Remove assistant turn budgets, including hard termination, wrap-up prompt injection, and launch configuration." `TurnBudgetState` survives only as a result type (`src/shared/types.d.ts:276-285`), and no frontmatter key sets it (frontmatter keys read in `src/agents/agents.js`: no `turnBudget`, no `maxTurns`). The nearest thing is `toolBudget` (`{ soft?, hard, block? }`), which counts **tool calls**, not turns (`types.d.ts:254-258`). | pi-subagents 0.89.2 and 0.90.0 | **Missing (pi-subagents gap).** Upstream request below. Mapping `maxTurns` onto `toolBudget` would change the meaning; that is a maintainer decision, not parity. |
| C2 agent `isolation: worktree` | `worktree: boolean` is a **top-level `subagent` tool parameter**, and `isolation: "none" \| "worktree"` a workflow option (`schemas.js:213-214,271-276`). Single foreground runs support it (`finalizeSingleWorktreeHandoff`, `subagent-executor.js:3990-3993`). `AgentConfig` has no worktree field (`src/agents/agents.d.ts:94-152`), and the frontmatter parser reads no such key. | pi-subagents 0.89.2 and 0.90.0 | **Missing as an agent field (pi-subagents gap).** A workaround exists: a `tool_call` handler that sets `event.input.worktree = true` when the target agent's Claude frontmatter says `isolation: worktree` (Pi allows in-place mutation, `types.d.ts:1008-1012`, without re-validation). It is fragile, because it depends on another extension's parameter name, so it is a maintainer decision. |
| C2 agent `memory` | Frontmatter `memory: { scope: "project" \| "user", path: "<dir>" }` (`src/agents/agent-memory.js:32-61`, read at `agents.js:2095`). It injects the first 200 lines of `<root>/agent-memory/<path>/MEMORY.md` into the child's system prompt (`agent-memory.d.ts:1-16`). | pi-subagents 0.89.2 and 0.90.0 | **Exists in another shape.** The agents bridge can write `memory: { scope: project, path: <agent-name> }` for Claude's `memory: project`, and the same with `user`. Claude's `local` scope has no equivalent. Directory layout and file name parity with Claude Code: not verified here. |
| C3 `PreToolUse` on a typed `!` line | `pi.on("user_bash", ...)` with `{ command, excludeFromContext, cwd }` (`types.d.ts:927-935`). A handler can return `{ result: BashResult }` to record a result **without running the command**, which is the block (`BashResult` = `{ output, exitCode, cancelled, truncated, ... }`, `dist/core/bash-executor.d.ts:15-28`). It can return `{ operations }` to run the command through its own backend, which can rewrite the command. The first handler that returns a value wins (`docs/extensions.md:1108`), and a thrown error blocks the command (`extensions.md:3281`). | Pi 1.9.1 | **Exists.** Another extension that claims `user_bash` first (ssh, gondolin) takes it over, because extension load order decides. Whether Claude Code runs hooks for `!`: not verified here (brief item C3). |

## Installation

```bash
# Nothing to install. No dependency, devDependency, or peer range changes.
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| `ctx.modelRegistry.complete()` for `prompt` hooks | `completeSimple` from `@earendil-works/pi-ai` (as a new peer dependency) | Never for this extension. Pi's loader already aliases `@earendil-works/pi-ai` to its own copy (`dist/core/extensions/loader.js:57-73`, the compat "extension view"), as it does `typebox`, so a peer entry would change nothing at run time and would only add a range to keep in step. The compat API also misses Pi's stored credentials. |
| Pi `tool_result` on `subagent` + `subagent:async-*` for SubagentStart/Stop | `task:subagent:lifecycle` (raise the floor to 0.90.0) | Only if a phase needs the exact start moment of a foreground single run that `tool_execution_start` does not give. It still lacks the stop fields. |
| Structured delegation API for `agent` hooks and `context: fork` | Event-bus RPC `spawn` (`subagents:rpc:v1:request`, `src/extension/rpc.d.ts`) | RPC `spawn` is async-only (`rpc.js:405-407`). It returns a run id, and the text arrives later on `subagent:async-complete` from a separate runner process. Use it only for a fire-and-forget hook (`async: true`). |
| pi-mcp-adapter runtime tool-call event | Re-using `mcp__<server>__<tool>` through a tool of our own | Not possible from an event handler (C1). If Pi adds a session-level `executeTool`, it would serve both MCP implementations through one route. |
| `tool_call` block for `disallowed-tools` | `setActiveTools` alone | Use `setActiveTools` as well, so the model is not offered the tool. It is not the enforcement. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `@earendil-works/pi-ai` at run time (`complete`, `completeSimple`, `getModel`) | Compat is marked temporary, reads only environment keys, and cannot see `pi.registerProvider()` providers (Pi `docs/extensions.md:1224`) | `ctx.modelRegistry.complete()` and `find()`, with types derived in `platform/pi-api.ts` |
| A runtime import of `pi-subagents/delegation` or `pi-subagents/agents` | pi-subagents is an optional peer that the extension never imports (`platform/subagent-child.ts:10-12`), and the pi-subagents doc says a separately installed package "is not automatically a Node dependency" (`docs/extension-api.md`, runtime agent registration) | The string event names (`prompt-template:subagent:request` and the rest), with local structural types, as `platform/subagent-child.ts` does |
| `undici`, `node:http`, `node:https` for `http` hooks | Banned by `no-network-modules`, and not needed | Global `fetch` in one chokepoint file, after the maintainer's NFR-5 decision |
| An MCP client of our own for `mcp_tool` | Out of scope (brief D), and it would duplicate both MCP implementations | The adapter event now, and the Pi upstream request for the built-in |
| A subagent runner of our own for `agent` hooks or `context: fork` | Out of scope (brief D) | pi-subagents delegation API |
| Raising the pi-subagents floor to 0.90.0 | No capability here needs it (A4 analysis) | Keep `>=0.89.2`. Take 0.90.0's `label` as optional input when present. |
| Raising the Pi floor to 1.10.0 | 1.10.0 adds no seam these capabilities use (CHANGELOG `[1.10.0]`; types diff shows only `registerPendingNamespace`) | Keep `>=1.9.1` |

## Stack Patterns by Variant

**If the active MCP implementation is pi-mcp-adapter:**
- `mcp_tool` hooks call `pi-mcp-adapter:runtime-tool-call:v1`.
- Because the adapter's approval gate applies (`origin: "script"`), a hook call can ask the user. Spike this in non-interactive modes.

**If the active MCP implementation is Pi's built-in MCP, or there is none:**
- An `mcp_tool` hook cannot run. Report it as a named Pi gap (the existing soft-dependency degradation pattern), not as a silent skip.

**If pi-subagents is absent:**
- `context: fork`, `agent` hooks, SubagentStart/Stop, and the `Agent` matcher have no runner or no events. They degrade like other pi-subagents features (D-CPR-01 soft dependency).
- The delegation request gets no response at all. Use a timeout, and probe presence first through the existing soft-dependency snapshot (`SoftDepStatus.piSubagentsLoaded`, `platform/pi-api.ts`).

**If the hook runs inside a pi-subagents background child (`PI_SUBAGENT_CHILD=1`):**
- `process.pid` is the runner's pid, not the parent Pi's.
- An `agent` hook there would launch a grandchild. pi-subagents enforces depth limits itself (`checkSubagentDepth`, `subagent-executor.js:121`).

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| pi-claude-marketplace (this milestone) | `@earendil-works/pi-coding-agent` 1.9.1 to 1.10.0 | `model_select`, `user_bash`, `ModelRegistry`, and `bash-executor` types are byte-identical between the two (diffed). |
| pi-subagents 0.89.2 | 0.90.0 | `src/api/delegation.d.ts` and `src/agents/runtime-agent-events.d.ts` are identical. `schemas.js` differs only by the added top-level `label`. `task:subagent:lifecycle` is new in 0.90.0. |
| pi-subagents 0.90.0 | Pi | Its peer range is `@earendil-works/pi-coding-agent: *` and `@earendil-works/pi-ai: >=1.2.0`, both optional (`package.json`). No constraint on our Pi floor. |
| pi-mcp-adapter 7.0.1 | runtime tool-call v1 | `MCP_RUNTIME_TOOL_CALL_VERSION = 1`. Check `version` in the request, and treat a missing `result` after `emit()` as "adapter absent". |
| Pi 1.10.0 | built-in MCP servers | A server still connecting is now a "pending namespace". This has no effect on hooks, because none of the routes above can call built-in MCP tools anyway. |

## Blockers and upstream requests

1. **Pi: a session-level tool call for extensions (closes the built-in half of C1).**
   Missing API: `ExtensionAPI.executeTool(name, args, { signal })` or `ExtensionContext.executeTool(...)`, available from event handlers. It should run through the same validation, `tool_call`/`tool_result` hooks, and permission checks as `ExtensionToolContext.executeTool` (`types.d.ts:288-306`), with a call id that marks it as extension-issued. The narrower alternative is a built-in MCP call API, such as `pi.callMcpTool(server, tool, args)`.
   Draft request: "Extensions that run Claude Code `mcp_tool` hooks need to call an MCP tool from an event handler (`tool_call`, `agent_settled`, and others), not from a tool's `execute()`. Today `executeTool` is only on `ExtensionToolContext`. Please expose it on `ExtensionContext`, or add a built-in MCP call method, with the same pipeline guarantees and a re-entrancy rule for calls made inside a `tool_call` handler."
2. **pi-subagents: an agent turn budget (C2 `maxTurns`).**
   Missing API: an agent frontmatter field and a delegation request field, such as `maxTurns: <n>`, that ends the child after n assistant turns and reports `turnBudgetExceeded`. The result types for it still exist (`TurnBudgetState`).
   Draft request: "Claude Code agents declare `maxTurns`. pi-subagents removed turn budgets in 0.59.0, and `toolBudget` counts tool calls. Could a hard per-agent turn limit come back as frontmatter (`maxTurns`) without the wrap-up prompt injection?"
3. **pi-subagents: worktree isolation as an agent field (C2 `isolation`).**
   Missing API: frontmatter `worktree: true` (or `isolation: worktree`) on an agent definition, so that a launch of that agent uses a managed worktree without the caller passing `worktree: true`.
   Draft request: "Claude Code agents declare `isolation: worktree`. pi-subagents supports `worktree` only per launch. Could `AgentConfig` take a `worktree` default, the way it takes `defaultContext`, `defaultAsync`, and `defaultTimeoutMs`?"

Not blockers (project decisions for the maintainer): the second `fetch` site (B1), which model a `prompt` hook uses (B2), and the `tool_call` input rewrite for `isolation` (C2).

## Sources

- Pi 1.9.1, installed: `node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/types.d.ts` (lines cited above), `dist/core/model-registry.d.ts`, `dist/core/bash-executor.d.ts`, `dist/core/agent-session.js` (model and thinking-level emission), `dist/core/extensions/loader.js` (module aliases), `dist/extensions/mcp/index.d.ts`, `docs/extensions.md` (lines 395-410, 1078-1108, 1216-1228, 3276-3284), `examples/extensions/summarize.ts` -- HIGH
- Pi 1.10.0, `npm pack` into the scratchpad: `CHANGELOG.md` section `[1.10.0]` and a diff of `types.d.ts`, `model-registry.d.ts`, `bash-executor.d.ts`, and `extensions/mcp/index.d.ts` against 1.9.1 -- HIGH
- `@earendil-works/pi-ai` 1.9.1, installed: `dist/compat.d.ts` (identical in 1.10.0); `@earendil-works/pi-agent-core` `dist/types.d.ts:300` -- HIGH
- pi-subagents 0.89.2 (floor copy) and 0.90.0 (`npm pack`): `CHANGELOG.md` (`[0.90.0]`, and `[0.59.0]` line 1448), `docs/extension-api.md` (event-bus RPC, runtime agent registration, structured delegation API), `src/api/delegation.d.ts`, `src/extension/rpc.d.ts` and `rpc.js`, `src/extension/schemas.js`, `src/shared/types.d.ts`, `src/runs/foreground/subagent-executor.js`, `src/runs/background/async-execution.js`, `src/runs/background/result-watcher.js`, `src/agents/agents.d.ts`, `agents.js`, `agent-memory.js` -- HIGH
- pi-mcp-adapter 7.0.1 (floor copy): `index.ts:130-183, 1290-1347`, `docs/extension-api.md` ("Runtime tool calls from other extensions"), `CHANGELOG.md` `[4.0.0]` -- HIGH
- This repository: `package.json`, `rule-packs/architecture.json`, `platform/pi-api.ts`, `platform/subagent-child.ts`, `bridges/hooks/runtime.ts`, `bridges/hooks/translation-context.ts` -- HIGH
- npm registry (`npm view`, 2026-12-14): latest pi-coding-agent 1.10.0, pi-ai 1.10.0, pi-subagents 0.90.0, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.16.1 -- HIGH

---
*Stack research for: Claude Code run-time parity gaps in pi-claude-marketplace*
*Researched: 2026-12-14*
