# Architecture Research

**Domain:** Pi extension `pi-claude-marketplace`, milestone runtime-gaps (Claude Code run-time parity gaps, scope rows A1-A6, B1-B7, C1-C3)
**Researched:** 2026-12-14
**Confidence:** HIGH for the integration points in this tree (read in source); MEDIUM for the companion contracts (read in pi-subagents 0.90.0 and Pi 1.9.1 / 1.10.0 package files, not run); LOW where marked "not verified".

Evidence marks used below:

- **[src]** read in this tree (`extensions/pi-claude-marketplace/...`, branch `features/runtime-gaps`).
- **[pi]** read in the type or source files of `@earendil-works/pi-coding-agent` 1.9.1 (`node_modules`), and checked against 1.10.0 (packed into the scratchpad, not installed).
- **[ps]** read in the files of `pi-subagents` 0.90.0 (packed into the scratchpad: `src/shared/types.d.ts`, `src/agents/agents.d.ts`, `docs/*.md`, `CHANGELOG.md`). Not run.
- **[cc-docs]** read in code.claude.com/docs/en/hooks (first 100,000 characters of the page).
- **[nv]** not verified.

## Standard Architecture

### System Overview

The new work lands in four places. Three already exist and gain a seam. One (the per-run effect owner) is new.

```
                   Pi events (pi.on)                       pi.events bus (in-process)
  session_start  input  tool_call  tool_result  model_select   task:subagent:lifecycle
  agent_before_settle  agent_settled  user_bash  turn_*        subagent:async-* / delegation RPC
        |                                                               |
        v                                                               v
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ bridges/hooks/event-router.ts  (registerHooksBridgeWith: every pi.on of the bridge)    │
│   NEW subscriptions: model_select (A3), user_bash (C3), agent_settled idle timer (B6), │
│   pi.events lifecycle (A4 parent lane); CHILD_EVENT_POLICY remap (A4 child lane)       │
├───────────────────────────────────────────────────────────────────────────────────────┤
│ bridges/hooks/dispatch.ts   matchingHooks -> dedupeHooks -> runHooks -> foldOutcomes   │
│   HookExecutor (exists)  ── NEW: handler-type router ──┬─ command  (dispatch-exec.ts)  │
│                                                         ├─ http     (B1)  -> platform  │
│                                                         ├─ prompt   (B2)  -> platform  │
│                                                         ├─ agent    (B3)  -> pi.events │
│                                                         └─ mcp_tool (C1)  -> injected  │
│   shared: hook payload builder (TRANSLATORS), wire-protocol JSON reader, on-failure,   │
│           timeout table, context cap -> one HookExecResult union (exec-result.ts)      │
├───────────────────────────────────────────────────────────────────────────────────────┤
│ domain/components/hooks*  admission: BUCKET_A_EVENTS, partitionHooks (handler types),  │
│   hook-tool-names (Agent/Task), NEW hooks composition (A2, B5 source parse)            │
└───────────────────────────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ edge/command-invocation.ts, edge/skill-aliases.ts, edge/skill-read.ts,                 │
│ edge/command-tool.ts (run_plugin_command)   = invocation START points                  │
│        -> NEW orchestrators/run-effects.ts (A6 effort/disallowed-tools, B4 model,      │
│           B7 refusal check, B5 skill hooks registration, A6 context:fork)              │
│        -> restore point: agent_settled                                                 │
└───────────────────────────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ install path: domain/hooks-resolution.ts (resolver) + 5 readers of hooks/hooks.json    │
│   install-outcome.ts hooksPhase, update-swap.ts commitUpdateHooks, enable-disable.ts,  │
│   install-flow-ledger.ts hydrateInstalledHooks, info.ts  -> NEW one composer (A2)      │
│ bridges/agents/convert.ts + frontmatter.ts (C2 memory/maxTurns/isolation)              │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Today [src] | Change in this milestone |
|-----------|-------------|---------------------------|
| `domain/components/hooks/schema.ts` | Typebox schema; `type` is any string; `command` required only when `type === "command"` (`if/then`) | Per-type required fields: `url` (http), `prompt` (prompt, agent), `server` + `tool` (mcp_tool). Decide whether a missing required field is structural (`unavailable`, D-57-04) or a per-handler drop |
| `domain/components/hooks/partition.ts` | `partitionHandlers` admits only `handler.type === "command"`; every other type becomes `{kind:"handler", handlerType}` in `dropped` | Replace the literal with a closed table `SUPPORTED_HANDLER_TYPES` (and, where upstream limits it, a type-by-event table). Each B row then switches on one entry, so a declined row stays `{unsupported hooks}` without blocking the others |
| `domain/components/hook-events.ts` | `ADMITTED_EVENT_NAMES` (11 events), `NON_TOOL_EVENT_FIELDS`, `NON_TOOL_EVENT_CLOSED_SETS`, compile-time coverage proof against `ClaudeHookEvent` | New events A3 `PostModelSwitch`, A4 `SubagentStart`/`SubagentStop`, B6 `Notification`. Each needs a matcher disposition |
| `domain/components/hook-tool-names.ts` | `PI_TO_CLAUDE_TOOL_NAMES satisfies Record<PiToolName, string>` where `PiToolName` comes from Pi's literal `ToolCallEvent` arms; `mapPiToClaudeToolName` passes other names through | A1: a second table for companion tools (`subagent` -> `Agent`; reverse `Agent`, `Task` -> `subagent`), because `subagent` is not a Pi literal tool and cannot join the `satisfies` gate |
| `domain/hooks-resolution.ts` | Reads only `hooks/hooks.json` for command hooks; `declaresUnloadedHooks` turns a manifest or entry `hooks` field into `unsupported: ["hooks"]` (D-CF5-20, D-CF5-27) | A2: replaced by a composer that reads every source and merges per event |
| `bridges/hooks/dispatch.ts` | `HookExecutor` type already exists and is injected through `RegisterHooksBridgeOptions.executor`; default is `dispatchHookExec` | The default executor becomes a handler-type router. `hookIdentity` (dedupe, D-CF5-10) reads `decl.command`; it needs a per-type key (url, prompt text, server+tool) |
| `bridges/hooks/dispatch-exec.ts` | The command executor: `TRANSLATORS` table, `buildPayload`, env, spawn, `parseHookStdout`, `onFailureBlock`, `capHookContext` | Payload build moves to a shared leaf so every executor (and `async-rewake/registry.ts`, which holds a second `TRANSLATORS` copy) uses one builder |
| `bridges/hooks/wire-protocol.ts` | `parseHookStdout(code, stdout, stderr, event)`; private `normalizeClaudeStdout(parsed, event)` turns a JSON object into a `HookExecResult` | Export the JSON-object reader for http (2xx body) and mcp_tool (text item). Add a reader for the prompt/agent `{ok, reason}` answer |
| `bridges/hooks/exec-result.ts` | Four-arm `HookExecResult`; `HookFailure` = `exit`, `missing-script`, `spawn`, `run` | `HookFailure` gains non-command kinds (http status, connection, model error). The arms stay four, so every adapter in `event-adapters.ts` keeps working |
| `bridges/hooks/event-router.ts` | 15 `pi.on` sites; `CHILD_EVENT_POLICY` already maps `SessionStart` -> `"SubagentStart"` and `Stop` -> `"SubagentStop"` in a child, today both suppress | New subscriptions; the child-lane remap for A4 |
| `bridges/hooks/hook-env.ts` | `prepareHookEnv`, the one env builder for both lanes | A5: `CLAUDE_PID`, `CLAUDE_CODE_CHILD_SESSION` |
| `orchestrators/run-effects.ts` (NEW) | none | Applies and restores per-run effects of a skill or command (A6, B4), registers skill-scoped hooks (B5) |
| `bridges/agents/convert.ts` | `SUPPORTED_SOURCE_FIELDS`, `MODEL_MAP`, `mapEffort`, `TOOL_MAP` (already maps `Agent`/`Task` -> `subagent`, D-PG7-08) | C2: `memory` mapping; `MODEL_MAP` and `mapEffort` lift to `domain/` so A6 and B4 can reuse them (a skills or commands bridge may not import `bridges/agents`) |

## Recommended Project Structure

New files only (layer and fallow zone in brackets). Modified files are in the per-row table below.

```
extensions/pi-claude-marketplace/
├── domain/
│   ├── hooks-composition.ts           # A2/B5: pure merge of hooks sources [domain]
│   ├── claude-model-effort.ts         # A6/B4/C2: MODEL_MAP + effort map lifted from bridges/agents/convert.ts [domain]
│   ├── run-effects.ts                 # A6/B4/B7: frontmatter -> typed RunEffects (pure) [domain]
│   └── components/hooks/
│       └── handler-types.ts           # B1-B3/C1: SUPPORTED_HANDLER_TYPES (+ type-by-event table) [domain]
├── bridges/hooks/
│   ├── hook-payload.ts                # shared TRANSLATORS + buildPayload (both lanes, every executor) [bridges-hooks]
│   ├── handler-router.ts              # HookExecutor that switches on handlerDecl.type [bridges-hooks]
│   ├── exec-http.ts                   # B1 executor [bridges-hooks]
│   ├── exec-prompt.ts                 # B2 executor [bridges-hooks]
│   ├── exec-agent.ts                  # B3 executor [bridges-hooks]
│   ├── exec-mcp-tool.ts               # C1 executor, only if a call port exists [bridges-hooks]
│   ├── payloads/post-model-switch.ts  # A3 [bridges-hooks]
│   ├── payloads/subagent-start.ts     # A4 [bridges-hooks]
│   ├── payloads/subagent-stop.ts      # A4 [bridges-hooks]
│   ├── payloads/notification.ts       # B6 [bridges-hooks]
│   ├── subagent-lifecycle.ts          # A4 parent lane: pi.events subscription -> dispatch [bridges-hooks]
│   └── idle-notification.ts           # B6 timer state and dispatch [bridges-hooks]
├── platform/
│   ├── http-hook-request.ts           # B1: the second fetch site (fetch-chokepoint exemption) [platform]
│   ├── model-call.ts                  # B2: the one @earendil-works/pi-ai importer [platform]
│   └── subagent-bus.ts                # A4/A6/B3: pi-subagents event names and request/response shapes, mirrored [platform]
└── orchestrators/
    └── run-effects.ts                 # A6/B4/B5: apply at invocation, restore at agent_settled [orchestrators]
```

### Structure Rationale

- **Executors live in `bridges/hooks/`, their I/O in `platform/`.** The fallow zone `bridges-hooks` may import `domain`, `persistence`, `shared`, `platform` and nothing else [src `.fallowrc.json`]. So `fetch` and the pi-ai import go in `platform/` (where the rule pack already puts the one `fetch` caller, `platform/hosted-manifest-fetch.ts`), and the executor that shapes the result stays in the bridge. An executor that needs orchestrator data (mcp_tool needs the recorded servers) takes it as an injected port, as `recordedMcpServerNames` is injected today from `index.ts` (D-PG6-07).
- **`platform/subagent-bus.ts` mirrors the pi-subagents contract and imports nothing from pi-subagents.** pi-subagents is an optional peer; this extension never imports it. Every contract needed here is a `pi.events` channel with a plain-object payload [ps `docs/extension-api.md`], so a local mirror (string constants plus typebox validators of the reply) keeps the soft-dependency rule and adds no rule-pack entry. `platform/subagent-child.ts` is the precedent.
- **`orchestrators/run-effects.ts` is an orchestrator, not an edge module.** The edge handlers only parse and call (ARCHITECTURE.md: "no business logic"). The apply/restore pair needs the staged frontmatter, the model registry, and a Pi `agent_settled` subscription. It is registered from `index.ts` like `registerCommandInvocation`.
- **Lift `MODEL_MAP` and `mapEffort` out of `bridges/agents/convert.ts` before A6/B4.** `bridges-skills` and `bridges-commands` may not import `bridges-agents` (fallow boundary), and both rows need the same Claude-alias and effort tables the agents bridge uses (D-CF4-06, AG-7).

## Architectural Patterns

### Pattern 1: One executor interface, one result union (handler types)

**What:** Keep `HookExecutor` (`bridges/hooks/dispatch.ts`) as the only per-entry seam. Its default becomes `handler-router.ts`, which switches exhaustively on `entry.handlerDecl.type` over the closed `SUPPORTED_HANDLER_TYPES`. Every executor returns the existing four-arm `HookExecResult`. The fold (`foldOutcomes`), the notices (`failureNotices`, `blockNotices`), the context cap, and the per-Pi-event adapters (`event-adapters.ts`) stay unchanged.

**When to use:** B1, B2, B3, C1. Not four special cases in `dispatch.ts`: the bucket runners (`collectBucketOutcomes`, `runAndFold`, the edit-batch paths) already call one executor per entry, so a per-type branch anywhere else would duplicate the routing at each call site.

**Trade-offs:** The command executor owns more than spawning. These parts must move to shared leaves first, or each new executor will copy them:

| Shared part | Today [src] | Shared form |
|---|---|---|
| Payload | `TRANSLATORS` + `buildPayload` in `dispatch-exec.ts`, and a second `TRANSLATORS` in `async-rewake/registry.ts` | `hook-payload.ts::buildHookPayload(event, raw, transCtx)` |
| JSON answer | private `normalizeClaudeStdout` in `wire-protocol.ts` | exported reader; http and mcp_tool call it on their body |
| `onFailure: "block"` | `onFailureBlock(entry, facts: HookExitFacts, noop)`; `HookExitFacts` is process-shaped (`exitCode`, `stdout`, `stderr`, `timedOut`, `startFailed`) | a neutral "ended" fact (succeeded / failed with detail / timed out / could not start) that each executor fills |
| Timeout | `resolveTimeoutSeconds({raw, event, pluginId, lane})`; per-event defaults in `BLOCKING_EVENT_DEFAULT_SECONDS` | add the handler type: upstream defaults are 600 s for command, http and mcp_tool, 30 s for prompt, 60 s for agent [cc-docs] |
| Dedupe key | `hookIdentity` = root, type, shell, command, args, if | per type: url (+ headers?) for http, prompt (+ model) for prompt/agent, server + tool + input for mcp_tool [nv: upstream key for non-command types] |
| Labels | `displayCommand(entry)` and `hookFailureText` read `command`/`args` | a per-type display text (url, `prompt`, `server:tool`) [nv: upstream wording] |
| Async | `asyncRewake === true \|\| async === true` branches to `spawnAndRegister` before any type check | only `command` is async upstream (`async`/`asyncRewake` are command fields [cc-docs]); the router must check the type first, so an `http` handler with `async: true` does not reach the process registry |

**Example:**

```typescript
// bridges/hooks/handler-router.ts (sketch)
export const routeHookExecutor =
  (executors: HandlerExecutors): HookExecutor =>
  (entry, event, ctx, pi, runtime) => {
    const type = entry.handlerDecl.type as SupportedHandlerType; // partition admitted only these
    switch (type) {
      case "command": return executors.command(entry, event, ctx, pi, runtime);
      case "http":    return executors.http(entry, event, ctx, pi, runtime);
      case "prompt":  return executors.prompt(entry, event, ctx, pi, runtime);
      case "agent":   return executors.agent(entry, event, ctx, pi, runtime);
    }
  };
```

How each non-command answer maps to the existing decision model:

| Type | Answer [cc-docs] | `HookExecResult` |
|---|---|---|
| `http` | 2xx empty body: success. 2xx JSON object: the command JSON schema. 2xx other body, non-2xx, connection failure: non-blocking error. Timeout: hook cancelled | JSON object -> the same reader as command stdout. Error -> `noop` with a new `HookFailure` kind, or the `onFailure` block. Timeout -> `noop` with no notice (as `withoutTimeoutFailure` does for command) |
| `mcp_tool` | one text item holding a JSON output object; `isError: true` is a non-blocking error unless `onFailure: "block"` | same reader on the text item |
| `prompt`, `agent` | the model answers with a decision in JSON (`ok`/`reason` per earlier research; the schema was outside the part of the page read) [nv] | `ok: false` -> `block` with `reason` (on `Stop` that continues the run through the existing `agent_before_settle` path; on `PreToolUse` it denies). `ok: true` -> `noop`. Unparseable -> `noop` + failure |

Concurrency: upstream runs at most 12 prompt/agent hooks at once [cc-docs]. `runHooks` today starts every matching hook (D-CF5-09). The router needs a small semaphore for prompt/agent only.

### Pattern 2: Compose once at install, read the staged copy at run time (hook sources)

**What:** The staged file `<scopeRoot>/pi-claude-marketplace/hooks/<plugin>/hooks.json` already holds the parsed, partitioned supported subset (`writeHookConfig(... hooksValue: parsed.value)`), and every load reads only that file (`event-router.ts` hydrate, line 993) [src]. So a merge of hook sources belongs entirely in the install path. The run-time bridge needs no change for A2.

**When to use:** A2 (`plugin.json` `hooks`, marketplace-entry `hooks`), and the parse half of B5 (skill frontmatter `hooks`).

**Trade-offs:** Five install-path readers each re-read `path.join(pluginRoot, hooksConfigPath)` and call `parseHooksConfig` themselves [src]:

1. `orchestrators/plugin/install-outcome.ts` `hooksPhase` (around line 1454)
2. `orchestrators/plugin/update-swap.ts` `commitUpdateHooks` (around line 1148)
3. `orchestrators/plugin/enable-disable.ts` (`addRoutesAfterSave.hooksJsonPath`, around line 509, and the loop at 2048)
4. `orchestrators/plugin/install-flow-ledger.ts` `hydrateInstalledHooks` (around line 401)
5. `orchestrators/plugin/info.ts` (`readLenientHooksFile` of `hooks/hooks.json`, around line 871)

All five must take one composed value, or a plugin installs one hook set and shows or hydrates another. Readers 3 and 4 hydrate the router from the **source** file after the state commit; after A2 they should hydrate from the **staged** copy, which is already the composed supported subset. `parseHooksConfig(raw: string, ...)` takes text, so split it into `parseHooksValue(value: unknown, ...)` plus the existing text wrapper; inline objects never pass through `JSON.parse`.

**Example:**

```typescript
// domain/hooks-composition.ts (sketch; reads injected, as hooks-resolution.ts does)
export interface HooksSource { readonly kind: "convention" | "manifest-path" | "manifest-inline" | "entry"; readonly value: unknown }
export async function composePluginHooks(
  input: { pluginRoot: string; entry: { hooks?: unknown }; manifest: { hooks?: unknown } | null },
  deps: { statKind: StatKindReader; readFileText: (p: string) => Promise<string> },
): Promise<{ ok: true; sources: readonly HooksSource[]; merged: unknown } | { ok: false; reason: string }>
```

Each path that a field names goes through `resolveContainedComponentPath` (as `referenceDeclaresModule` does today), and the LIFE-03 symlink walk in `bridges/hooks/stage.ts` (`assertNoSymlinkEscapeInHooksSubtree`, today only `<pluginRoot>/hooks/`) must cover each referenced file.

### Pattern 3: Per-run effects with a start point and a restore point

**What:** One owner, `orchestrators/run-effects.ts`, applies a typed `RunEffects` value (`effort`, `model`, `disallowedTools`, `fork`, `skillHooks`) when an invocation starts, records what it set, and restores at `agent_settled`, only when the current value is still the one it set.

**When to use:** A6 (`effort`, `disallowed-tools`), B4 (`model`), and as the start point of B5 (skill hooks) and A6 `context: fork`.

**Start points [src]:**

| Invocation | Module | Notes |
|---|---|---|
| typed `/plugin:command` | `edge/command-invocation.ts` `registerCommandInvocation` -> `orchestrators/command-invocation.ts` `invokeStagedCommand` | already reads the staged file and its frontmatter (`parseFrontmatter`) |
| typed `/skill:` and aliases | `edge/skill-aliases.ts` -> `orchestrators/skill-invocation.ts` `invokeBridgedSkill` | same |
| model runs a command | `edge/command-tool.ts` (`run_plugin_command`) -> `expandStagedCommand` | runs inside a tool's `execute()`, mid-run |
| model reads a skill | `edge/skill-read.ts` -> `fillSkillRead` on the `read` tool result | Pi has no Skill tool; the model reads the raw `SKILL.md`. This is the only hook point, and it is a `tool_result`, so effects apply from the next model call of the same run [nv: when `setThinkingLevel`/`setActiveTools` take effect mid-run] |

The staged files keep the source frontmatter keys: the skills bridge rewrites only `name` (`bridges/skills/rewrite-frontmatter.ts`), and the commands bridge rebuilds one line per parsed key (`bridges/commands/staged-command.ts`) [src]. So the run-time reader can take `effort`, `model`, `disallowed-tools`, `context`, `agent`, and `hooks` from the staged file, and plugins installed before this milestone get the effects without a reinstall.

**Pi API [pi 1.9.1 `dist/core/extensions/types.d.ts`]:** `getThinkingLevel()` / `setThinkingLevel(level)` ("clamped to model capabilities", session only), `getActiveTools()` / `setActiveTools(names)`, `setModel(model): Promise<boolean>` (false when the provider has no auth), and the `agent_settled` event. Pi 1.10.0 adds no event or API that changes this [pi 1.10.0].

**Trade-offs:** Three risks that the design must answer (detail in PITFALLS): another extension or the user changes the same value during the run (restore must compare before it writes); `setModel` fires `model_select` (`source: "set"`), which A3 turns into a `PostModelSwitch` hook run, as upstream fires it for its own changes [cc-docs]; and Pi may record a session model change, so a resume could restore the skill's model [nv].

### Pattern 4: Companion events over `pi.events`, never an import

**What:** All pi-subagents integration goes through Pi's in-process `EventBus` (`pi.events.on/emit`) [pi], with the contracts mirrored in `platform/subagent-bus.ts`:

| Contract [ps] | Since | Used by |
|---|---|---|
| `task:subagent:lifecycle` (`started`, `completed`, `failed`, `aborted`; foreground single runs only; payload has `id`, `agent`, `description`, `success`, no prompt, no last message) | 0.90.0 | A4 parent lane, foreground |
| `subagent:async-started` / `subagent:async-complete` (complete carries `results[]` with `summary` and `sessionPath` per child) | earlier than 0.89.2 | A4 parent lane, background (if the child lane is not used) |
| Structured delegation, `prompt-template:subagent:*` (foreground leaf agent, `context: fresh \| fork`, structured JSON result with a schema, `toolBudget`, cancellation) | 0.35.0 | B3 agent hooks, A6 `context: fork` |
| `pi-subagents:runtime-agent-register:v1` (register an agent with `description`, `systemPrompt`, `tools`) | 0.58.0 | B3 (a read-only verifier agent: `read`, `grep`, `find`) |

**Trade-offs:** `pi.events` is process-local [ps `docs/observability.md`]: a background child is a separate Pi process, so the parent sees only its `async-*` events, and a foreground child runs in the parent's process but loads no ambient extension, this one included (D-PG3-04). Delegation is foreground-only and "requires an active extension context" [ps].

## Data Flow

### Hook dispatch with handler types (B1-B3, C1)

```
Pi event -> compositeHandlerFor / toolResultCompositeHandler / settle handlers
   -> matchingHooks (matcher, if) -> dedupeHooks (per-type key)
   -> runHooks: executor(entry) for each, in parallel (prompt/agent capped at 12)
        handler-router -> command | http | prompt | agent | mcp_tool
             each: buildHookPayload -> transport -> JSON/ok-reason reader
                   -> onFailure -> context cap -> HookExecResult
   -> foldOutcomes (unchanged) -> event-adapters (unchanged) -> notices (HookFailure kinds grow)
```

### Hook sources at install (A2, B5)

```
resolver: composePluginHooks(convention file + manifest paths/inline + entry inline)
   -> parseHooksValue -> partitionHooks -> supported subset + dropped
install/update/enable: same composer -> writeHookConfig(staged copy) -> projectHookSummaryEntries
load / hydrate: read staged copy (unchanged)
B5: skill hooks parsed + partitioned at install (stored per skill under hooksDir),
    registered into a session overlay by run-effects at first invocation
```

### Per-run effects (A6, B4, B7)

```
input / tool_result / run_plugin_command
  -> invocation reads staged frontmatter -> domain/run-effects.ts -> RunEffects
  -> B7: user-invocable false + typed -> refuse (notifyUsageError), stop
  -> run-effects.apply(pi, effects): remember previous thinking level, tools, model
  -> transformed prompt to the model
agent_settled -> run-effects.restore(): write back only values still equal to what was set
```

### Key Data Flows

1. **SubagentStart/Stop, child lane:** a background pi-subagents child loads this extension with `PI_SUBAGENT_CHILD=1` (`platform/subagent-child.ts`). `CHILD_EVENT_POLICY` already names `SessionStart` -> `"SubagentStart"` and `Stop` -> `"SubagentStop"`; today `dispatchesInCurrentSession` treats both as suppress [src `event-router.ts` 175-201]. The remap dispatches the `SubagentStart` bucket at the child's `session_start` and the `SubagentStop` bucket at the child's `agent_before_settle`, so a block continues the child's run through the existing Stop machinery (`settle.ts`). `agent_type`/`agent_id` come from the child identity the bridge already reads (`runtime.childIdentityFor`, `translation-context.ts`), and the launching session from `child-root-session.ts` (D-PG6-01/02).
2. **SubagentStart/Stop, parent lane:** for a foreground child (no extension loads in it), the parent subscribes to `task:subagent:lifecycle` and dispatches observation-only `SubagentStart`/`SubagentStop`. It cannot inject start context into the child or block its stop, and chain and parallel foreground runs emit nothing [ps]. The two lanes must not both fire for one child: the parent lane takes only `mode: "foreground"` events, and the child lane runs only under `PI_SUBAGENT_CHILD=1`.
3. **PostModelSwitch:** `pi.on("model_select")` gives `model`, `previousModel`, `source` (`set`, `cycle`, `restore`) [pi]. Upstream sends `from_model` and `to_model` and matches the canonical name of `to_model` [cc-docs]. The matcher is open-set like `UserPromptExpansion` (`parseNameMatcher`), so `nonToolMatcherCondition` in `partition.ts` gets a case. `PreModelSwitch` stays unsupported: Pi has no event before the switch that can refuse it (Pi gap).

## Per-row integration map

"Gates" lists every gate the row touches: the rule pack (`rule-packs/architecture.json`), fallow zones (`.fallowrc.json`), ESLint BLOCK C / BLOCK F (`eslint.config.js`), NFR-5 decision rows, resolver verdicts (`partitionHooks`, `domain/unsupported-components.ts`), `docs/hooks-compatibility.md`, `docs/output-catalog.md`, and architecture tests under `test/architecture/`.

### A1. `Agent` and `Task` matchers name the pi-subagents tool

- **Modified:** `domain/components/hook-tool-names.ts` (companion table: `subagent` <-> `Agent`, `Task` -> `subagent`; `mapPiToClaudeToolName` reads both tables), `domain/components/hooks/matcher.ts` (`classifyAlternative` reads the reverse table; its lookup type widens from `PiToolName`), `bridges/hooks/tool-input.ts` (a codec: pi-subagents `agent`, `task`, `async`, `model`, `context` <-> Claude `subagent_type`, `prompt`, `run_in_background`, `model`, `description`) [nv: the exact upstream `tool_input` form], `bridges/hooks/payloads/pre-tool-use.ts`, `post-tool-use.ts`, `post-tool-use-failure.ts` (`tool_name`), `bridges/hooks/hook-labels.ts`. Six production files import `mapPiToClaudeToolName` (`event-adapters.ts`, `dispatch.ts`, `hook-labels.ts`, and the three tool payloads), and `matcher.ts` imports `CLAUDE_TO_PI_TOOL_NAMES` [src]; the scope brief counts 13 call sites.
- **New:** a pure classifier in `domain/` that says whether a `subagent` call is a launch. The `subagent` tool is also the management surface (`action: list`, `status`, `schedule.*`, `worktree.cleanup`, ...) [ps `src/extension/schemas.js`]. Claude's `Agent` is only a launch, so a management call should not fire an `Agent` hook (decision for the discuss step).
- **Gates:** none in the rule pack or zones. `docs/hooks-compatibility.md` "Matcher syntax" row "Tools without a Pi analog" and the "Tool name mapping" table; `if` field `Agent(<name>)` stays fall-open unless `domain/components/hook-if-targets.ts` gains a prefix, which an architecture test pins by key list.
- **Resolver:** an `Agent`/`Task` group stops dropping as `unmapped-tool`, so plugins that were `(partially-available) {unsupported hooks}` for this reason become available. Earlier installs keep the dropped group until reinstall (see the generation note under Build Order).
- **Cucumber:** `features/hook/matchers.feature`, `features/hook/tool-use.feature`; a real child in `features/plugin/subagent-child.feature` (harness `features/lib/upstream/subagents.ts`).

### A2. `hooks` in `plugin.json` and in the marketplace entry

- **Modified:** `domain/hooks-resolution.ts` (`resolveHooks` calls the composer; `declaresUnloadedHooks` and `elementDeclaresOtherHooks` go away; `hooksConfigPath` becomes a "has hooks" signal or a source list in `domain/resolver-types.ts`), `domain/components/hooks.ts` (split `parseHooksConfig` into a value parser + text wrapper), the five readers listed in Pattern 2, `bridges/hooks/stage.ts` (symlink walk over each referenced file).
- **New:** `domain/hooks-composition.ts`.
- **Gates:** no rule-pack or zone change (domain reads through injected readers, as today). PROJECT.md: D-CF5-20 is amended (the brief says so); D-CF5-27 (skip a manifest path that names the convention file) stays as the de-duplication rule. `docs/hooks-compatibility.md` "Configuration surfaces" rows for `plugin.json` `hooks` and marketplace-entry `hooks`, and the "Install-time disposition" bullet that lists them. `docs/output-catalog.md` unchanged (the reason `{unsupported hooks}` stays; fewer plugins carry it).
- **Upstream contract to verify in the phase:** the manifest merges per event with `hooks/hooks.json`; the marketplace entry "replaces events of the plugin's own configuration" (current doc wording) [nv against 2.1.346].
- **Cucumber:** `features/hook/configuration.feature`, `features/plugin/partial-install.feature`, `features/plugin/info.feature`.

### A3. `PostModelSwitch` on `model_select`

- **Modified:** `shared/concerns/hooks.ts` (`ClaudeHookEvent`), `domain/components/hook-events.ts` (`ADMITTED_EVENT_NAMES`, `NON_TOOL_EVENT_FIELDS` -> `"to_model"` with no closed set), `domain/components/hooks/partition.ts` (`nonToolMatcherCondition` open-set case), `bridges/hooks/event-router.ts` (new `pi.on("model_select")`, `CHILD_EVENT_POLICY` entry), `bridges/hooks/dispatch-exec.ts` and `async-rewake/registry.ts` (`TRANSLATORS`, `REQUIRED_EVENT_FIELDS`), `async-rewake/rewake-text.ts` (`MATCH_FIELDS`), `bridges/hooks/timeout.ts` (`BLOCKING_EVENT_DEFAULT_SECONDS`: 30 s upstream [cc-docs]), `bridges/hooks/dispatch.ts` (`CompositeEventFor`, `matchValue`, `noticeLabel`).
- **New:** `bridges/hooks/payloads/post-model-switch.ts`.
- **Event-admission checklist.** Every new event touches the same compile-forced tables: the `_BucketAEventsCoverageProof` in `hook-events.ts`, `NON_TOOL_EVENT_FIELDS` (total over `NonToolEvent`), `CHILD_EVENT_POLICY`, both `TRANSLATORS`, `REQUIRED_EVENT_FIELDS`, `MATCH_FIELDS`, `BLOCKING_EVENT_DEFAULT_SECONDS`. A3 is the cheapest event, so do it first and A4/B6 reuse the path.
- **Gates:** `test/architecture/hooks-translators.test.ts` and `closed-set-enrollment.test.ts` (pinned translator and vocabulary sets). `docs/hooks-compatibility.md` Events table row and the "Event status classification" lists; `PreModelSwitch` stays as a Pi gap.
- **Cucumber:** new `features/hook/model-switch.feature` (or `features/hook/session.feature`).

### A4. `SubagentStart` and `SubagentStop`

- **Modified:** the A3 checklist for two events (matcher on the agent type, open set: `general-purpose`, `Explore`, `Plan`, custom and plugin-scoped names [cc-docs]); `bridges/hooks/event-router.ts` (`CHILD_EVENT_POLICY` stops suppressing the two remapped events; `session_start` and `agent_before_settle` dispatch the remapped bucket in a child); `bridges/hooks/settle.ts` (the Stop continuation path serves `SubagentStop` in a child); `bridges/hooks/translation-context.ts` (no new data: identity and root session exist).
- **New:** `bridges/hooks/payloads/subagent-start.ts`, `subagent-stop.ts`, `bridges/hooks/subagent-lifecycle.ts` (parent lane), `platform/subagent-bus.ts`.
- **Gates:** `package.json` peer floor `pi-subagents` 0.89.2 -> 0.90.0 for the foreground lane (pinned by `test/architecture/peer-floor.test.ts`, `test/integration/optional-peer-suite-versions.json`, and the PROJECT.md row D-CPR-01). No rule pack or zone change. `docs/hooks-compatibility.md`: the "Hooks in pi-subagents children" table and the Events table rows.
- **Companion gaps to name:** foreground chain and parallel runs emit no lifecycle event; the lifecycle payload holds no transcript and no last message; the parent cannot block a foreground child's stop or give it start context. Upstream request to pi-subagents: emit `task:subagent:lifecycle` per child of chain and parallel runs, add `lastAssistantMessage` and the child session path to terminal events, and let a host veto a stop.
- **Cucumber:** `features/plugin/subagent-child.feature` (child lane with real background children), new `features/hook/subagent.feature` (parent lane).

### A5. `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID`

- **Modified:** `bridges/hooks/hook-env.ts` `prepareHookEnv` (the one builder both lanes call; the WR-01 drift test covers both). Keep them out of `shared/session-env.ts` `claudeSessionEnvFor`, because that producer also writes Pi's live `process.env`, which every Bash command inherits [src]. Whether upstream also sets them for Bash is open [nv].
- **Gates:** PROJECT.md D-CF5-16 (deferred row) amended. `docs/hooks-compatibility.md` Environment variables rows; `docs/env-vars.md`. `test/architecture/child-environment.test.ts` may pin the child variable set.
- **Cucumber:** `features/hook/process.feature`; child case in `features/plugin/subagent-child.feature`.

### A6. Skill and command `effort`, `disallowed-tools`, `context: fork`

- **Modified:** `domain/invocation-frontmatter.ts` (`UNHONORED_FIELDS` shrinks, so the D-CF1-05 / D-CF2-08 / D-CF3-09 install warning stops naming honored fields), `orchestrators/command-invocation.ts`, `orchestrators/skill-invocation.ts` (return the effects with the outcome), `edge/command-invocation.ts`, `edge/skill-aliases.ts`, `edge/skill-read.ts`, `edge/command-tool.ts` (call `run-effects`), `index.ts` (register the restore subscription), `bridges/agents/convert.ts` (import the lifted tables).
- **New:** `domain/run-effects.ts`, `domain/claude-model-effort.ts`, `orchestrators/run-effects.ts`. For `context: fork`: `platform/subagent-bus.ts` delegation client (shared with B3).
- **`context: fork` design question:** the invocation must wait for the delegated run and hand its result to the main conversation. From an `input` handler that means awaiting a foreground delegation, then sending the result as the transformed text [nv: Pi's tolerance for a long-awaiting `input` handler; upstream's exact result framing]. Needs a spike in its phase.
- **Gates:** no rule-pack change (`setThinkingLevel` etc. come through `platform/pi-api.ts`). PROJECT.md D-CF1-05 amended. Docs: the skills and commands compatibility pages that list dropped fields.
- **Cucumber:** `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`, `features/skill/invocation.feature`, `features/slash-command/model-runs.feature`, `features/skill/model-reads.feature`.

### B1. `http` hooks (decision-gated)

- **Modified:** `domain/components/hooks/handler-types.ts` (admit `http`), `schema.ts` (`url` required), the router.
- **New:** `bridges/hooks/exec-http.ts` (payload -> POST -> status/body -> `HookExecResult`; header env interpolation limited to `allowedEnvVars`), `platform/http-hook-request.ts` (the `fetch` call, `AbortSignal` timeout, redirect policy).
- **Gates:**
  - Rule pack `fetch-chokepoint`: add `platform/http-hook-request.ts` to `exclude` (today only `platform/hosted-manifest-fetch.ts`).
  - NFR-5: a new decision row. It must say when a hook may reach the network. Today NFR-5 forbids network use in `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a load without `autoapply`. A `SessionStart` http hook runs at session start, next to the load, and a `UserPromptSubmit` http hook may run when the user types a `/claude:plugin` command [nv: whether Pi's `input` event fires before an extension command]. The row should scope the use to "a hook that an installed plugin declares, at the event Claude Code runs it".
  - ESLint BLOCK F is not touched (it covers `orchestrators/` and `domain/` importing `platform/git`); `bridges/` is outside it.
  - The URL allowlist (`allowedHttpHookUrls`, `httpHookAllowedEnvVars` are Claude settings keys [cc-docs]): the house home is the layered config (`claude-plugins.json` / `.local.json`, read through `persistence/config-merge.ts`, as `autoapply` is, AAP-D2). The bridge reads it at hydrate time into `HooksRuntime`, like project trust (`recordProjectTrust`), so a dispatch reads no file. A config change then takes `/reload`.
  - Redaction: a failure text may hold a URL with credentials; reuse `redactShownText` (D-SG-35).
  - `docs/hooks-compatibility.md` Handler types row; `docs/output-catalog.md` if the failure notice texts are a closed set.
- **Cucumber:** new `features/hook/http.feature` with a local HTTP stand-in (precedent: `features/lib/mcp-server-http.ts`).

### B2. `prompt` hooks (decision-gated)

- **New:** `bridges/hooks/exec-prompt.ts` (substitute `$ARGUMENTS` with the payload JSON, call, read `{ok, reason}`), `platform/model-call.ts` (the only importer of `@earendil-works/pi-ai`; `completeSimple(model, context, {signal})` [pi-ai 1.9.1 `dist/compat.d.ts`]; auth through `ctx.modelRegistry.getApiKeyAndHeaders(model)` [pi `dist/core/model-registry.d.ts`]).
- **Packaging:** Pi's extension loader aliases `@earendil-works/pi-ai` to its own `pi-ai-extension-view.js`, which re-exports `@earendil-works/pi-ai/compat` (where `complete` and `completeSimple` live) [pi 1.9.1 `dist/core/extensions/loader.js` lines 56-73]. So at run time the extension uses Pi's own copy, as it does for `typebox`. `package.json` gains `@earendil-works/pi-ai` as a peer dependency (`*`, like `@earendil-works/pi-tui`); it is already an exact dev dependency.
- **Gates:** a new rule-pack rule `pi-ai-chokepoint` (banned-import `@earendil-works/pi-ai` everywhere but `platform/model-call.ts`), patterned on `pi-peer-chokepoint`. The model call is also a network request made by the extension, so NFR-5 likely needs a row here too (decision). `test/architecture/peer-floor.test.ts` and `no-telemetry-deps.test.ts` [nv: what each pins].
- **Alternative the maintainer should see:** run the prompt as a zero-tool pi-subagents leaf (structured delegation accepts `toolBudget: { hard: 0, block: "*" }` and a JSON result schema [ps `docs/extension-api.md`]). That needs no pi-ai import and no new chokepoint, but it starts a child session per hook (latency, cost) and fails when pi-subagents is absent.
- **Cucumber:** new `features/hook/prompt-hooks.feature`, driven by the faux model of `features/lib/scripted-model/`.

### B3. `agent` hooks (decision-gated)

- **New:** `bridges/hooks/exec-agent.ts`, the delegation client in `platform/subagent-bus.ts`. At bridge registration (or first use), register a runtime agent with the tools `read`, `grep`, `find` (upstream: Read, Grep, Glob [cc-docs]) through `pi-subagents:runtime-agent-register:v1`; dispatch through structured delegation with a `{ok, reason}` result schema and `timeoutMs` 60 s.
- **Gates:** no rule-pack change. Soft dependency: decide what an `agent` hook does without pi-subagents (install as supported and fail at run time with a non-blocking notice, or a companion-dependent verdict like the MCP verdict per implementation, `orchestrators/plugin/mcp-verdict-read.ts`). Delegation is foreground-only and needs an active extension context [ps]; whether it can be emitted from inside a `tool_call` handler needs a spike.
- **Cucumber:** new `features/hook/agent-hooks.feature` with the real pi-subagents peer.

### B4. Skill and command `model` (decision-gated)

- Same seam as A6 (`orchestrators/run-effects.ts`); `pi.setModel` with the model resolved from the lifted `MODEL_MAP` and the model registry. Depends on A6 for the seam and on A3 for the `model_select` interaction. Gates: PROJECT.md D-CF1-05 amended. Cucumber: `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`.

### B5. Skill frontmatter `hooks` (decision-gated)

- **Install:** the skills bridge parses the frontmatter `hooks` value with the A2 value parser and partitions it; the supported subset is staged under the scope's `hooksDir` (inside the NFR-10 roots), for example `<hooksDir>/<plugin>/skills/<skill>.json`. `bridges/skills/stage.ts` and the hooks bridge stage would then share a file area: fallow forbids `bridges-skills` -> `bridges-hooks`, so the orchestrator writes it through the hooks bridge (`writeHookConfig` gains a target), or the skills phase records the parsed value and the hooks phase writes it.
- **Run time:** `HooksRuntime` gains a session overlay (parsed configs keyed by skill), which `rebuildRoutingTablesWith` merges with the per-plugin cache. `run-effects` registers the overlay at the first invocation. Lifetime: "removed when you exit or leave the conversation with `/clear` or `/resume`" [cc-docs], so the overlay clears on `session_start` with reason `new`, `resume`, `fork`, and survives `reload` [nv: upstream on `/reload-plugins`]. `once` is honored only here [cc-docs]: a `RoutingEntry` needs an origin field and a "remove after first success" step in the fold. `dedupeHooks` must keep a skill hook and an identical plugin hook apart or together as upstream does [nv].
- **Gates:** D-CF1-05 and D-CF5-17 amended. Cucumber: new `features/skill/hooks.feature`.

### B6. `Notification` with `idle_prompt` only (decision-gated)

- **Modified:** the A3 event checklist (closed set: the upstream matcher values, of which only `idle_prompt` is ever sent, as `StopFailure` admits types Pi never produces, D-88-02); `bridges/hooks/event-router.ts` (start the timer on `agent_settled`, cancel on `input`, `agent_start`, `session_shutdown`, and a generation change).
- **New:** `bridges/hooks/idle-notification.ts`, `payloads/notification.ts` (`message`, `notification_type`).
- **Gates:** the timer holds no process alive (`unref`). The idle delay is upstream's [nv: value]. Exit code and stderr are ignored upstream [cc-docs], so the adapter is observation-only. `docs/hooks-compatibility.md` moves `Notification` out of "Blocked on upstream Pi support". Cucumber: new `features/hook/notification.feature`.

### B7. Refusal of a typed `user-invocable: false` command (decision-gated)

- **Modified:** `orchestrators/command-invocation.ts` (a `refuse` outcome before expansion) and `orchestrators/skill-invocation.ts` if skills are included; `run_plugin_command` keeps running it, as upstream lets the model run it. Pi still lists the command in completion (D-CF3-02's reason).
- **Gates:** reopens D-CF3-02 (and D-CF1-09). Cucumber: `features/slash-command/invocation.feature`.

### C1. `mcp_tool` hooks (research first)

- **Blocker [pi 1.9.1 and 1.10.0]:** `executeTool(name, args, options)` exists only on `ExtensionToolContext`, the context of a tool's own `execute()`. An event handler's `ExtensionContext` and `ExtensionAPI` have no way to call a tool. Upstream request to Pi: `executeTool` on `ExtensionAPI` (or on the event handler context), with an `AbortSignal`, running the same validation and hooks as a model call. A companion route (a pi-mcp-adapter call API) was not checked for 7.x [nv].
- **If unblocked:** `bridges/hooks/exec-mcp-tool.ts` with an injected call port; the server name maps through the plugin's recorded servers (`orchestrators/mcp/recorded-servers.ts`, injected like `recordedMcpServerNames`); skip on `SessionStart` at launch, as upstream does [cc-docs]. Cucumber: `features/hook/tool-use.feature` pattern with `features/lib/hook-mcp-tool-server.ts`.

### C2. Agent `maxTurns`, `isolation`, `memory` (research first)

- **`memory` is not blocked.** pi-subagents has a `memory: { scope: "project" | "user", path }` frontmatter field since 0.33.0, which injects the first 200 lines of `MEMORY.md` and lets an agent with write tools append to it [ps `docs/agents.md`, `src/agents/agent-memory.d.ts`]. Claude's `memory: user | project` maps to `{ scope, path: <agent name> }`; `local` has no pi-subagents scope (named companion gap). Where Claude keeps the files differs from pi-subagents' `agent-memory/` namespace [nv: Claude's paths]. Change: `bridges/agents/convert.ts` (`SUPPORTED_SOURCE_FIELDS`, a mapper with a warning for `local`), `bridges/agents/frontmatter.ts` (emit a nested map; today it writes generated frontmatter line by line).
- **`maxTurns`:** no turn budget in pi-subagents 0.90.0. `AgentConfig` has `toolBudget` (tool calls, soft/hard), `timeoutMs`, `toolTimeoutMs`, no turn count [ps `src/agents/agents.d.ts`]. A tool budget is not a turn budget, so mapping one onto the other would change behavior. Companion gap; upstream request: a `maxTurns` agent field.
- **`isolation: worktree`:** `worktree` is a launch parameter of the `subagent` tool and of chain steps, not an agent frontmatter default [ps `docs/tool-reference.md`, `ChainStepConfig.worktree`]. Companion gap; upstream request: an agent-level default (for example `defaultWorktree: true`).
- **Gates:** none beyond the agents bridge. Cucumber: `features/agent/frontmatter.feature`.

### C3. `PreToolUse` for a typed `!` line (research first)

- **Pi side [pi]:** `user_bash` gives `command`, `excludeFromContext`, `cwd`; a handler can return `{ operations }` (custom execution) or `{ result }` (full replacement). So a `PreToolUse` block is expressible (return a result holding the block text), and a rewrite of the command too. `PostToolUse` would need `operations` wrapping.
- **Upstream:** whether Claude Code runs hooks for its `!` bash mode was not read [nv]; this decides the row.
- **If yes:** one more `pi.on("user_bash")` in `event-router.ts` that builds a synthetic `bash` tool event for the existing `PreToolUse` bucket (`tool_use_id`, `duration_ms` facts are absent). Cucumber: `features/hook/tool-use.feature`.

## Scaling Considerations

The scale that matters here is hook count per event and run latency, not users.

| Concern | Today | With this milestone |
|---------|-------|---------------------|
| Hooks per event | all matching hooks start at once (D-CF5-09) | prompt/agent capped at 12 at once [cc-docs]; http and command uncapped |
| Turn latency | command hooks block their event up to their timeout | prompt (30 s), agent (60 s), and http (600 s) add network/model latency on `PreToolUse` paths |
| Session state | routing table per load generation | plus a skill-hook overlay (B5), an idle timer (B6), run-effects bookkeeping (A6/B4); all must reset on a generation change |

### Scaling Priorities

1. **First bottleneck:** prompt/agent hooks on `PreToolUse` serialize every tool call behind a model call. The cap and the per-type timeout are the controls.
2. **Second bottleneck:** an agent hook starts a child session per tool call; pi-subagents' own spawn budget may refuse it [ps `grant-spawn-budget`, nv].

## Anti-Patterns

### Anti-Pattern 1: A branch per handler type inside `dispatch.ts`

**What people do:** add `if (decl.type === "http")` in `runAndFold`, the edit-batch preflight, and the settle path.
**Why it's wrong:** three bucket runners plus the async lane each need the branch, and the fold-order guarantee (D-CF5-09) then depends on each copy.
**Do this instead:** the router behind the existing `HookExecutor` seam.

### Anti-Pattern 2: Merging hook sources at load time

**What people do:** read `plugin.json` `hooks` in `event-router.ts` hydrate.
**Why it's wrong:** the load reads only the staged copy (D-CF5-03 staged semantics), install and info would disagree, and NFR-10 containment for referenced files would run at every load.
**Do this instead:** compose at install; stage the merged supported subset.

### Anti-Pattern 3: Importing pi-subagents for its constants

**What people do:** `import { TASK_SUBAGENT_LIFECYCLE_EVENT } from "pi-subagents"`.
**Why it's wrong:** pi-subagents is an optional peer and not a dependency; the import fails when it is absent and adds a lockfile package.
**Do this instead:** mirror the channel strings and validate payloads in `platform/subagent-bus.ts`; let the floor test and the canary (`canary-pi.yml`) catch contract drift.

### Anti-Pattern 4: Restoring run effects unconditionally

**What people do:** save the thinking level at invocation and write it back at `agent_settled`.
**Why it's wrong:** a user who changes the level during the run loses the change; a nested invocation restores the wrong value.
**Do this instead:** restore only when the current value still equals the value this owner set, and keep one stack per session.

### Anti-Pattern 5: One STATE_SCHEMA_VERSION bump per phase

**What people do:** each phase that admits more hooks bumps the generation so old installs reset.
**Why it's wrong:** users who update between releases would reset repeatedly; every bump forces `/claude:plugin reset` before any other command (GEN-03).
**Do this instead:** one decision at milestone end (see Build Order).

## Integration Points

### External Services

| Service | Integration pattern | Notes |
|---------|---------------------|-------|
| Pi 1.9.1 | `pi.on("model_select")`, `pi.on("user_bash")`, `agent_settled`, `setThinkingLevel`, `setActiveTools`, `setModel`, `ctx.modelRegistry`, `pi.events` | all present at the current floor [pi]; 1.10.0 adds none of the missing ones (no `executeTool` on `ExtensionAPI`) |
| pi-ai (through Pi's loader alias) | `completeSimple` in `platform/model-call.ts` | B2 only; new peer dependency |
| pi-subagents 0.90.0 | `pi.events` channels: lifecycle, async-*, structured delegation, runtime agent registration | A4 floor bump for the lifecycle event; the rest is available at 0.89.2 |
| Plugin HTTP endpoints | `fetch` in `platform/http-hook-request.ts` | B1 only; NFR-5 row, allowlist |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `bridges-hooks` -> `platform` | direct import | allowed by `.fallowrc.json`; http, model call, subagent bus |
| `bridges-hooks` -> `orchestrators` | injected port through `RegisterHooksBridgeOptions` | not allowed directly; mcp_tool call port, recorded servers |
| `edge` -> `orchestrators/run-effects.ts` | direct call | edge stays parse-and-call |
| `orchestrators/run-effects.ts` -> `bridges/hooks` | runtime overlay API (B5) | allowed (`orchestrators` -> `bridges-hooks`) |
| `bridges-skills` -> hooks staging (B5) | through the orchestrator | `bridges-skills` -> `bridges-hooks` is forbidden |

## Suggested Build Order

Phases share three seams: the **event-admission checklist** (A3, A4, B6), the **handler-executor seam** (B1, B2, B3, C1), and the **per-run effect seam** (A6, B4, B5, B7). The **hook-source composer** (A2) feeds B5. The **subagent bus** (`platform/subagent-bus.ts`) is shared by A4, A6 `context: fork`, and B3.

1. **Hook sources (A2).** No decision needed; amends D-CF5-20. Builds the value parser that B5 reuses and fixes the five readers. Independent of everything else, so first.
2. **Hook vocabulary (A1, A3, A5).** Three small rows. A3 establishes the event-admission path that A4 and B6 copy. A1 and A5 share no code with A3 and could ride in parallel.
3. **Subagent events (A4)** with the pi-subagents floor bump and `platform/subagent-bus.ts` (lifecycle part). After A3 (same checklist). Has a companion gap to record whatever lane ships.
4. **Handler-executor seam (refactor, no visible change).** Extract `hook-payload.ts` (removes the two `TRANSLATORS` copies), export the JSON reader, neutral `onFailure` facts, per-type timeout and dedupe, `SUPPORTED_HANDLER_TYPES`, schema per-type fields. Must precede B1-B3/C1. Ship it even if every B row is declined: it removes duplication and lets each later row be a single table entry plus one executor.
5. **Per-run effect seam with A6 (`effort`, `disallowed-tools`) and B7.** Lift `MODEL_MAP`/`mapEffort` to `domain/`, add `orchestrators/run-effects.ts`. B7 lives in the same invocation modules, is tiny, and its decision does not block A6: if declined, its refusal step is not added.
6. **Decision-gated rows on the executor seam, one phase each: B1 `http`, B2 `prompt`, B3 `agent`.** Mutually independent after phase 4. B3 shares the delegation client with A6 `context: fork`; build that client in whichever runs first. Each declined row leaves its handler type out of `SUPPORTED_HANDLER_TYPES`, so the plugin keeps `{unsupported hooks}` and nothing else changes.
7. **`context: fork` (A6 remainder) and B4 `model`** on the run-effect seam. B4 after A3 (the `model_select` interaction must be decided once). `context: fork` after the delegation client exists.
8. **B5 skill hooks.** Needs phase 1 (value parser), phase 5 (invocation start points), and a runtime overlay. Last of the hooks work because it touches the most seams.
9. **B6 `Notification idle_prompt`.** Reuses the A3 path plus a timer; independent of 4-8.
10. **Research rows, run early in parallel as reports, coded only when unblocked:** C1 (likely a Pi gap; draft the `executeTool` request), C2 (`memory` can ship as a small agents-bridge change; `maxTurns` and `isolation` are companion gaps), C3 (read upstream first; if yes, one `user_bash` subscription). None of them blocks a numbered phase, and no numbered phase depends on them.
11. **Upgrade path (closing).** A2, A1, A3, A4, B1-B3, B5, B6 all admit hook declarations that an earlier install dropped at install (dropped groups never reach the staged copy). Decide once whether this release bumps `STATE_SCHEMA_VERSION` (`persistence/state-io.ts`, now 4) so `/claude:plugin reset` restores them (the D-PG6-21 / RST-03 precedent), or documents a reinstall. Do it after every admission change, in one place.

**Dependency summary:**

```
A2 ─────────────────────────────► B5
A3 ──► A4 (same checklist) ──► B6 (same checklist)
A3 ──► B4 (model_select interaction)
executor seam (4) ──► B1, B2, B3, C1
run-effect seam (5: A6 effort/disallowed-tools, B7) ──► B4, context:fork, B5
subagent bus: A4 (lifecycle) ─ B3 / context:fork (delegation)
C1, C2, C3: independent research tracks
all admission changes ──► upgrade path (11)
```

## Sources

- This tree [src]: `domain/components/hooks.ts`, `hooks/schema.ts`, `hooks/partition.ts`, `hooks/matcher.ts`, `hook-events.ts`, `hook-tool-names.ts`, `hook-if-targets.ts`, `domain/hooks-resolution.ts`, `domain/invocation-frontmatter.ts`, `domain/unsupported-components.ts`; `bridges/hooks/dispatch.ts`, `dispatch-exec.ts`, `exec-result.ts`, `routing-state.ts`, `event-router.ts`, `stage.ts`, `hook-env.ts`; `bridges/agents/convert.ts`; `bridges/commands/staged-command.ts`, `command-record.ts`; `bridges/skills/stage.ts`, `rewrite-frontmatter.ts`; `orchestrators/command-invocation.ts`, `skill-invocation.ts`, `typed-expansion.ts`; `orchestrators/plugin/install-outcome.ts`, `update-swap.ts`, `install-flow-ledger.ts`, `enable-disable.ts`; `edge/command-invocation.ts`, `skill-aliases.ts`, `skill-read.ts`; `shared/session-env.ts`; `persistence/state-io.ts`; `index.ts`; `.fallowrc.json`; `rule-packs/architecture.json`; `package.json`; `docs/hooks-compatibility.md`; `docs/output-catalog.md`; `.planning/PROJECT.md` rows D-CF5-20, D-CF5-27, D-CF1-05, D-CF3-02, D-CF3-09, D-CF4-05, D-CF5-16, D-NSC-01.
- Pi [pi]: `@earendil-works/pi-coding-agent` 1.9.1 `dist/core/extensions/types.d.ts` (ModelSelectEvent, UserBashEvent and result, ExtensionToolContext.executeTool, ExtensionAPI setThinkingLevel/setActiveTools/setModel/events), `dist/core/event-bus.d.ts`, `dist/core/extensions/loader.js` (pi-ai alias), `dist/core/extensions/pi-ai-extension-view.js`, `dist/core/model-registry.d.ts`; `@earendil-works/pi-ai` 1.9.1 `dist/compat.d.ts`; 1.10.0 `types.d.ts` compared.
- pi-subagents 0.90.0 [ps]: `src/shared/types.d.ts` (TASK_SUBAGENT_LIFECYCLE_EVENT, SubagentLifecycleEvent, async/child-status events), `src/agents/agents.d.ts` (AgentConfig, ChainStepConfig), `src/agents/agent-memory.d.ts`, `src/extension/schemas.js`, `src/runs/background/result-watcher.js`, `docs/extension-api.md`, `docs/agents.md`, `docs/observability.md`, `docs/tool-reference.md`, `CHANGELOG.md`.
- Claude Code [cc-docs]: https://code.claude.com/docs/en/hooks (handler types and fields, http result rules, timeouts, `allowedHttpHookUrls`, PreModelSwitch/PostModelSwitch, SubagentStart/Stop, Notification matchers, frontmatter hook lifetime and `once`). The Claude Code 2.1.346 binary was not searched for this file.

---
*Architecture research for: pi-claude-marketplace, milestone runtime-gaps*
*Researched: 2026-12-14*
