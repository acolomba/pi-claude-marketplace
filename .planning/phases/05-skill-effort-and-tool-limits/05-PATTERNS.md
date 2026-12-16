# Phase 5: Skill Effort and Tool Limits - Pattern Map

**Mapped:** 2026-12-16
**Files analyzed:** about 34 (new or modified, groups counted once)
**Analogs found:** 31 / 34 (no analog: the process-lifetime run record that opens and closes on Pi run events; a custom session entry that is read back; the environment variable that hands limits to a background child)

Paths are relative to the repository root. `E/` = `extensions/pi-claude-marketplace/`. Every analog named is git-tracked source (`git ls-files` printed `E/index.ts` and `features/lib/scripted-model/extension.ts`; every other file below was read from the tracked tree, and no path is under a gitignored install mirror). The one peer read, pi-mcp-adapter 7.0.1, is named with its cache path only as evidence and is never an analog. Line numbers come from the working tree at HEAD `2a0e3617`. Excerpts are short and verbatim. CONTEXT.md rulings R1 to R15 win over `05-RESEARCH.md`; where they differ this file follows the rulings.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/orchestrators/run-settings/run-record.ts` (NEW: open, update, close, heal; ports for Pi reads and writes) | orchestrator, process-lifetime state | event-driven | `E/orchestrators/marketplace/background-update.ts` (`createBackgroundUpdate`) | role-match |
| `E/orchestrators/run-settings/tool-limits.ts` (NEW: compile a list, judge one call, texts) | orchestrator, pure judge over bridge parsers | request-response | `E/bridges/hooks/if-field/index.ts` (`compileIfPredicate`, `ifFires`) | role-match |
| `E/orchestrators/run-settings/thinking-level.ts` (NEW: go down to a supported level) | orchestrator helper | transform | `E/domain/argument-substitution.ts` (`claudeEffort`, `hookEffortLevel`) | partial |
| `E/orchestrators/run-settings/child-limits.ts` or inside `run-record.ts` (NEW: the child variable, write and read) | orchestrator | event-driven | `E/shared/session-env.ts` (`applyOptionLedger`) and `E/platform/subagent-child.ts` | partial |
| `E/edge/run-settings.ts` (NEW: `pi.on` wiring, two `tool_call` handlers) | edge handler | event-driven | `E/edge/skill-read.ts` and `E/edge/command-tool.ts` | exact (role) |
| `E/index.ts` (create the record, register early and late handlers around `registerHooksBridge`) | composition root | event-driven | itself (lines 125-220, 394-434) | exact |
| `E/domain/effort.ts` (NEW: `parseSkillEffort`, shared list; or keep in `argument-substitution.ts`) | domain | transform | `E/domain/argument-substitution.ts:51-61, 291-304` | exact |
| `E/domain/tool-list.ts` (NEW: lift `splitToolList`, `topLevelParts`, `toolNameOf`, `withoutMatchingQuotes`) | domain | transform | `E/bridges/agents/convert.ts:227-310` (the source of the lift) | exact |
| `E/bridges/agents/convert.ts` (import the lifted functions; keep `mapEffort`, `MODEL_MAP`) | bridge | transform | itself | exact |
| `E/bridges/agents/index.ts` (barrel re-export of `listedToolNames`) | barrel | transform | itself, line 20 | exact |
| `E/orchestrators/command-invocation.ts` (return the settings from `send`; `${CLAUDE_EFFORT}`) | orchestrator | request-response | itself (lines 85-88, 172-190, 221-252, 338-364) | exact |
| `E/orchestrators/skill-invocation.ts` (return the settings from `ok`; read step; `${CLAUDE_EFFORT}`) | orchestrator | request-response | itself (lines 83-86, 160-176, 198-235, 343-357, 389-440) | exact |
| `E/edge/command-invocation.ts`, `E/edge/skill-aliases.ts` (store a pending start keyed by the returned text) | edge handler | request-response | themselves (lines 100-121, 186-213) | exact |
| `E/edge/skill-read.ts` (a separate step on every non-error read of a staged `SKILL.md`) | edge handler | event-driven | itself (lines 82-88) | exact |
| `E/edge/command-tool.ts` (open the record from `execute`) | edge handler | request-response | itself (lines 107-128) | exact |
| `E/platform/pi-api.ts` (re-export `MessageStartEvent`, `ThinkingLevel`; `supportedThinkingLevels(model)`) | platform | transform | itself (lines 58-80 for type re-exports) | exact |
| `E/platform/subagent-child.ts` (maybe a reader of the limits variable) | platform | request-response | itself | exact |
| `E/bridges/hooks/dispatch.ts` (export `isMcpProxyCall`, or move it beside `looksLikeCutAdapterToolName`) | bridge | transform | itself, lines 955-991 | exact |
| `E/bridges/hooks/mcp-tool-view.ts` (reused as is: `createHookToolView`, `agentTool`, `identify`) | bridge view | request-response | itself | exact |
| `E/domain/invocation-frontmatter.ts` (drop two fields; new effort warning) | domain | transform | itself (whole file, 41 lines) | exact |
| `E/bridges/skills/stage.ts` (line 332), `E/bridges/commands/staged-command.ts` (line 306) | bridge | transform | themselves | exact |
| `test/orchestrators/run-settings/*.test.ts` (NEW pairs) | test | event-driven | `test/orchestrators/marketplace/background-update.test.ts` | role-match |
| `test/edge/run-settings.test.ts` (NEW pair) | test | event-driven | `test/edge/skill-read.test.ts`, `test/edge/command-invocation.test.ts` | exact |
| `test/index.test.ts` (`loadExtension` states every `pi.on`) | test | event-driven | itself (lines 375-620) | exact |
| `test/integration/pi-ai-thinking-level-conformance.test.ts` (NEW) | integration test | transform | `test/integration/adapter-tool-name-conformance.test.ts` | role-match |
| `features/lib/scripted-model/extension.ts`, `script.ts` (log `thinkingLevel` per call) | harness | event-driven | themselves (`playNextStep`, `CALL_SCHEMA`) | exact |
| `features/skill/*.feature`, `features/slash-command/*.feature` (NEW) | cucumber | request-response | `features/skill/model-reads.feature`, `features/slash-command/model-runs.feature` | exact |
| `features/step_definitions/skill/*.steps.ts`, `slash-command/*.steps.ts` (NEW verb modules) | cucumber steps | request-response | `features/step_definitions/model.steps.ts` | role-match |
| `features/lib/pi-rpc.ts`, `features/support/world.ts` (launch field for the child variable) | harness | request-response | `PI_SUBAGENT_CHILD` handling (`pi-rpc.ts:160-185`, `world.ts:1633`) | exact |
| `docs/env-vars.md`, `docs/skills-commands-compatibility.md`, `docs/research/claude-skill-run-settings.md` | docs | -- | the rows and lines named in section 9 | exact |

## Pattern Assignments

### 1. The run record and its ports (`orchestrators/run-settings/`)

**Analog:** `E/orchestrators/marketplace/background-update.ts` (134 lines). It is the nearest module that keeps process-lifetime state in closure variables behind injected reads, hands Pi listeners back "declared as properties so `index.ts` passes them by reference", and never throws past a Pi event (NFR-2).

```ts
export interface BackgroundUpdateDeps {
  readonly gate: BackgroundGate;
  readonly pass: BackgroundPass;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly random: () => number;
}

/** The two Pi listeners, declared as properties so `index.ts` passes them by reference. */
export interface BackgroundUpdate {
  readonly onInput: (event: InputEvent, ctx: BackgroundContext) => void;
  readonly onShutdown: (event: Pick<SessionShutdownEvent, "reason">) => Promise<void>;
}
...
export function createBackgroundUpdate(deps: BackgroundUpdateDeps): BackgroundUpdate {
  let armed = false;
  ...
  function onInput(_event: InputEvent, ctx: BackgroundContext): void {
    try {
      ...
    } catch (err: unknown) {
      hookDebugLog(`background update not armed: ${errorMessage(err)}`, DEBUG_TAG);
    }
  }
```

Copy: a `createRunRecord(ports)` factory that reads nothing from Pi when created; ports for `getThinkingLevel`, `setThinkingLevel`, `appendEntry`, the model's supported levels, and `env`; one closure record `{ restore, set, limits }` and nothing for Phases 6 to 10; every method wraps its body in `try/catch` plus `hookDebugLog(msg, "run-settings")`. `E/orchestrators/skill-alias-state.ts:412-452` (`createPluginNamesCache(pi, load)`, "Creating it calls nothing on `pi`", a `clear()` for `session_start`) is the second analog for the shape "factory takes `pi`, builds a cache, offers a reset".

**Wiring in `E/index.ts`.** The record is built next to the other per-load objects (lines 125-143), not later:

```ts
  const hooksRuntime = createHooksRuntime();
  const hooksRouting = createHooksRouting(hooksRuntime, { readHooksJson });
  ...
  const subagentBus = createSubagentBus(pi.events);
```

**The order of `pi.on` calls in `E/index.ts` and what the bridge adds (the order a later registration depends on).** Pi calls the handlers of one extension in registration order with one event object and stops at the first `block`.

| Position | Where | Registers |
|---|---|---|
| 1 | `index.ts:216` `await hooksHydration.registerHooksBridge(pi, {...})`, inside `event-router.ts` | `session_start` (1829), `input` UserPromptSubmit, `input` UserPromptExpansion, `tool_call` PreToolUse (1977-1993, via `compositeHandlerFor`), `tool_execution_update`, `before_agent_start` (2012), `agent_before_settle`, `agent_settled` (2072), `model_select` (2079), then the STOP-07 `input`, plus `turn_start`, `turn_end`, `agent_end`, `session_compact`, and `tool_result` (17 `pi.on` calls in all) |
| 2 | `index.ts:306` | `resources_discover` |
| 3 | `index.ts:358` | `session_start` (session env, MCP session steps) |
| 4 | `index.ts:394-395` | `input` (background update), `session_shutdown` |
| 5 | `index.ts:397-424` | `registerClaudePluginCommand`, `registerClaudeMarketplaceTools` |
| 6 | `index.ts:425` | `registerSkillAliases`: `session_start`, `input` |
| 7 | `index.ts:428` | `registerCommandInvocation`: `input` (sees the alias rewrite) |
| 8 | `index.ts:432` | `registerSkillReadFill`: `tool_result` (after the bridge's `tool_result`) |
| 9 | `index.ts:434` | `registerCommandTool`: `session_start`, `before_agent_start` |

Consequences for this phase:

- The early refusal handler (R5: MCP tools, proxy calls, path rules) and the heal at `session_start` (R2: "so the SessionStart hooks read the healed level", research Pattern 7) must be registered BEFORE line 216, so they run before the bridge's own `session_start` and `tool_call`. The comment above line 189 says the `await` of `registerHooksBridge` is load-bearing; any new registration before it is synchronous and reads nothing from Pi (the `no-factory-time-probe` test, below).
- The late refusal handler (R5: built-in whole tools, command rules, `Agent`, `Skill`) is registered AFTER line 216, next to the other edge registrations at lines 425-434, so it sees `event.input` as the bridge's PreToolUse rewrote it in place.
- `message_start` has no handler anywhere today (`git grep '"message_start"'` over `E/` is empty). `agent_settled` has one, the bridge's StopFailure handler at `event-router.ts:2072`; register the close after it, so a StopFailure hook still reads the skill's level. `model_select` has the bridge's handler at 2079 (it only starts hooks); the record's handler (R4) may sit anywhere. `thinking_level_select` is not awaited and carries no source, so do not use it (research Pattern 3).
- `test/index.test.ts` `loadExtension` (lines 375-620) is a strict `mock<ExtensionAPI>` that states every `pi.on` and `pi.events` read with `.times(1)` or `.times(2)`. Every handler this phase registers, and any new `pi.*` read at factory time, must be added there, in registration order.

**No-factory-time-probe.** `test/architecture/no-factory-time-probe.test.ts` bans only `getCommands`, `getAllTools`, `getActiveTools`, and `getMcpServers` in the factory (MSEL-01). Reading `process.env` at factory time (R11) and calling `pi.getThinkingLevel()` are not on the list. Its `TOUCHED_ENV` list (lines 48-54) names the variables the factory and `session_start` set; add the new variable there if the factory sets it.

**Paired tests (double style).** `test/orchestrators/marketplace/background-update.test.ts` for the record; injected `random`, `env`, a spy `deps.pass`. `test/orchestrators/skill-alias-state.test.ts` for the cache shape.

### 2. The edge module and its doubles

**Analog:** `E/edge/skill-read.ts` (89 lines) and `E/edge/command-tool.ts` (161 lines). Both take injected ports with a production default, register with `pi.on`, and keep `hookDebugLog` plus a swallowed error in every handler. `edge/` may import `orchestrators/`, `domain/`, `shared/`, `platform/` only (`.fallowrc.json` rule `from: edge`), so the edge module cannot import `bridges/hooks/*`; the judge lives in `orchestrators/run-settings/` and the edge only passes events to it.

```ts
export function registerSkillReadFill(
  pi: ExtensionAPI,
  fill: (request: SkillReadRequest) => Promise<string | undefined> = fillSkillRead,
  home: () => string = homedir,
): void {
  ...
  pi.on("tool_result", (event, ctx) => {
    const text = readText(event);
    const requested = event.input.path;
    return text === undefined || typeof requested !== "string"
      ? undefined
      : filled(event, ctx, text, requested);
  });
}
```

`registerCommandTool` (lines 150-160) shows the two other handler shapes this phase needs:

```ts
  pi.on("session_start", () => {
    listed = undefined;
  });

  // A list that cannot be built registers no tool for the session.
  pi.on("before_agent_start", async (_event, ctx) => {
    listed ??= register(ctx).catch((err: unknown) => {
      hookDebugLog(`run_plugin_command is not registered: ${errorMessage(err)}`, "commands");
    });
    await listed;
  });
```

Copy the call-time pattern at `skill-read.ts:62-72`: each request reads `ctx.cwd`, `ctx.isProjectTrusted()`, `ctx.sessionManager.getSessionId()`, and `pi.getThinkingLevel()` when the event runs, never at registration.

`edge/run-settings.ts` should expose two registrations (an early and a late `tool_call` function) or one function returning the late handler, because `index.ts` must call them on either side of `registerHooksBridge`. The Pi event types it needs are not re-exported by `platform/pi-api.ts` yet: the export list at lines 58-80 has `ModelSelectEvent`, `SessionStartEvent`, `ToolCallEvent`, `AgentSettledEvent`, `BeforeAgentStartEvent` but no `MessageStartEvent` and no `ThinkingLevel`. Add them to that `export type { ... } from "@earendil-works/pi-coding-agent"` block (Pi exports `MessageStartEvent` at `dist/core/extensions/index.d.ts:9`).

**Test doubles (copy these shapes).** `test/edge/skill-read.test.ts:1-60`:

```ts
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const listener = It.willCapture<ToolResultListener>("tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  registerSkillReadFill(pi, fill, () => "/home/ada");
```

and a context double, 71-86:

```ts
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const sessionManager = mock<ExtensionContext["sessionManager"]>({ exactParams: true, name: "session manager" });
  when(() => ctx.cwd).thenReturn("/workspace").times(2);
  when(() => ctx.isProjectTrusted()).thenReturn(true).times(1);
```

`test/edge/command-invocation.test.ts:36-60` is the same for `input`, with `createInvocationId` injected so an unrefused call opens no notification run. A `PiCommand` fixture is `{ name, source, sourceInfo: { path, source: "extension", scope: "temporary", origin: "top-level" } }` (`skill-read.test.ts:25-29`). Handlers return `ToolResultEventResult | undefined`; a `tool_call` handler returns `{ block: true, reason }` (`ToolCallEventResult`, re-exported by `pi-api.ts:76`).

### 3. The typed and the model start paths

**Where each has the parsed frontmatter.**

| Path | File and lines | Frontmatter | Today's outcome |
|---|---|---|---|
| typed command | `E/orchestrators/command-invocation.ts`: `prepareCommand` 289-312 returns `{ kind: "ready", file: parseFrontmatter(text) }`; `renderCommand` 221-252 | `file.frontmatter` | `{ kind: "send"; text }` (line 87) |
| command as a tool | `expandStagedCommand` 338-364, same `prepareCommand` | `file.frontmatter` | `{ kind: "send"; text }` |
| typed skill, `/skill:`, alias | `E/orchestrators/skill-invocation.ts`: `invokeBridgedSkill` 265-301 sets `parsed = parseFrontmatter(await dependencies.readFile(skill.location))` (287); `fillSkill` 198-235 | `parsed.frontmatter` | `{ kind: "ok"; text }` (line 85), `skillBlock(skill, attached)` |
| model reads `SKILL.md` | `fillSkillRead` 389-440: `parsed = parseFrontmatter(content)` (402) | `parsed.frontmatter` | `string \| undefined`, `undefined` for a partial read or a PostToolUse rewrite (404-406) |

The first outcome fields to extend are the two unions, for example `{ readonly kind: "send"; readonly text: string; readonly settings: RunSettings }` (command) and the same on `"ok"` (skill). `RunSettings` holds only `effort` and `limits`.

**Reading `effort` into `${CLAUDE_EFFORT}`.** Both variable builders already receive the frontmatter:

```ts
// command-invocation.ts:172-178
function commandVariables(
  request: CommandInvocationRequest,
  frontmatter: Readonly<Record<string, unknown>>,
): Readonly<Record<string, string>> {
  const variables: Record<string, string> = {
    CLAUDE_SESSION_ID: request.sessionId,
    CLAUDE_EFFORT: claudeEffort(request.thinkingLevel),
```

```ts
// skill-invocation.ts:160-168
function invocationVariables(
  request: Pick<SkillInvocationRequest, "cwd" | "sessionId" | "thinkingLevel">,
  skill: BridgedSkill,
  frontmatter: Readonly<Record<string, unknown>>,
): Readonly<Record<string, string>> {
  const record = readSkillRecord(frontmatter);
  return {
    CLAUDE_SESSION_ID: request.sessionId,
    CLAUDE_EFFORT: claudeEffort(request.thinkingLevel),
```

Replace the value with `parseSkillEffort(frontmatter.effort) ?? claudeEffort(request.thinkingLevel)`. `fillSkillRead` reaches `invocationVariables` too (line 427), so the read fill follows.

**The pending start and the text match (R1).** The edge handlers return the text through `finishedTransform` (`E/edge/input-transform.ts`):

```ts
const NO_EXPANSION_PREFIX = "\u200B";
export function finishedTransform(text: string, event: InputEvent): InputEventResult {
  const literal = text.startsWith("/") ? `${NO_EXPANSION_PREFIX}${text}` : text;
```

The pending start must be keyed by the literal that `finishedTransform` returns, not by `outcome.text`: a command body that starts with `/` reaches Pi's user message with a leading U+200B. The two edge sites are `edge/command-invocation.ts:100-121` (`return finishedTransform(outcome.text, event)` at line 120) and `edge/skill-aliases.ts:123-137` (`inputResult`, `case "ok": return finishedTransform(outcome.text, event)`). A typed skill's text is a `<skill name=` block, which never starts with `/`. Pi matches a queued text at the user `message_start` with `contentText(event.message.content, "")` (`pi-coding-agent/dist/core/agent-session.js:803-818`); copy that read for the match.

**Model start points.** `E/edge/command-tool.ts:107-128` `run` calls `ports.expand(request, RUN_PLUGIN_COMMAND_TOOL)` and builds `callResult(command, outcome)`; open or update the record from here when the outcome is `send`. `E/edge/skill-read.ts:82-88` sees every `read` result; the new step must not depend on `fillSkillRead`, which returns `undefined` for a text that is not Pi's read of the file. `readSkill(request, agentDir)` (`skill-invocation.ts:343-357`) and `findBridgedSkill` (130-157) are PRIVATE today; the read step needs one exported function in `skill-invocation.ts` (for example the staged skill's frontmatter for a path) rather than a copy of the staging-path rule.

### 4. The lift out of `bridges/agents/convert.ts`

**Functions to lift to `E/domain/tool-list.ts`** (`domain/` imports `shared/` only):

```ts
// convert.ts:233-249
function splitToolList(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  ...
  const trimmed = value.trim();
  const bracketed = trimmed.startsWith("[") && trimmed.endsWith("]");
  const parts = topLevelParts(bracketed ? trimmed.slice(1, -1) : trimmed).map((part) => part.trim());
  return (bracketed ? parts.map(withoutMatchingQuotes) : parts).filter((part) => part !== "");
}
// 252: function topLevelParts(raw: string): string[]
// 281: function toolNameOf(token: string): string
// 304: function withoutMatchingQuotes(value: string): string
// 291: export function listedToolNames(value: string | undefined): readonly string[] { return splitToolList(value).map(toolNameOf); }
```

`splitToolList` takes a string only; a YAML list value from `parseFrontmatter` arrives as an array for a skill. The agents bridge already says "The YAML reader hands a flow or block sequence over already joined with commas" (lines 238-240); a skill or command frontmatter read by `parseFrontmatter` is not pre-joined, so `disallowed-tools` needs `Array.isArray(value) ? value.join(",") : value` before the lifted `splitToolList` (the commands bridge writes each key as a JSON line, so the array survives into the staged file).

**Every caller.** `splitToolList`: `convert.ts:245` (inside itself), `501`, `502`, `735`, `767`, `1195`. `topLevelParts`: 245 only. `toolNameOf`: 292, 300 (`isSkillToken`), 451, 630. `withoutMatchingQuotes`: 248 only. `listedToolNames`: exported through `E/bridges/agents/index.ts:20` (`export { listedToolNames } from "./convert.ts";`), consumed by `E/orchestrators/plugin/discover-names.ts:27, 101-102` (`listedToolNames(agent.raw.tools)`, `listedToolNames(agent.raw.disallowedTools)`).

**Tests that pin them.** `test/bridges/agents/convert.test.ts` `describe("D-CF4-08 tool lists")` at 2602-2700 (spaces, commas, inline array, patterned entry, comma inside parentheses, empty parts; through `convertMcpAgent`) and `describe("listedToolNames")` at 3081-3110; `test/bridges/agents/index.test.ts:4, 16, 162-175` (the barrel re-exports the defining function, by identity). A lift needs a new pair `test/domain/tool-list.test.ts`; the `convert.test.ts` cases stay as the bridge's proof (do not delete them: fallow `test:corresponding` and 100% direct coverage apply per pair).

**The effort word rules.** `mapEffort` (`convert.ts:703-721`) holds the trim, lower-case, and `med` step, and checks `THINKING_VALUES` (lines 166-174, which also holds `off` and `minimal` for pi-subagents):

```ts
  const lower = rawEffort.trim().toLowerCase();
  const level = lower === "med" ? "medium" : lower;
  if (THINKING_VALUES.has(level)) {
    return { emit: level, warning: undefined };
  }
```

Callers: `mapThinking` 670-695 (line 674), which is called at 1031. Pinned by `test/bridges/agents/convert.test.ts:862` (`unknown effort value "turbo"`), `872` (`sourceEffort: "med"`), `898` (`"32000"`), `968`. `parseSkillEffort` (research Code Example 1) shares the trim/`med` step but not the allow list; put one `CLAUDE_EFFORTS` list in `E/domain/argument-substitution.ts:51` (private `const` today, used at 61 and 304) and export it, so `claudeEffort`, `hookEffortLevel`, and `parseSkillEffort` read one table (research anti-pattern "a second effort table"). `claudeEffort` and `hookEffortLevel` are pinned at `test/domain/argument-substitution.test.ts:668-710`; their only other importers are `E/orchestrators/{command,skill}-invocation.ts` and `E/bridges/hooks/translation-context.ts:33, 104` (`hookEffortLevel`). `MODEL_MAP` stays in `convert.ts` (R14).

### 5. The limit rules: which exports an orchestrator may import today

`E/orchestrators/` may import the bridge zones (`.fallowrc.json` rule `from: orchestrators` lists `bridges-hooks`), and it already deep-imports exported symbols from bridge files (`orchestrators/command-invocation.ts:32-33` imports `bridges/commands/command-record.ts` and `bridges/skills/frontmatter-degrade.ts`). The hooks barrel `E/bridges/hooks/index.ts` exports only `createHooksHydration`, `createHooksRouting`, `createHooksRuntime`, `readHooksJson`, `removeHookConfig`, `writeHookConfig` and the types `HooksRouting`, `TypedExpansion`, `TypedExpansionResolver`; the existing orchestrator imports of hooks code go through it (`typed-expansion.ts:23`). The research claim that `orchestrators` may import `bridges/hooks/if-field/` and `mcp-tool-view.ts` holds by the zone rule, but nothing imports them from `orchestrators/` yet.

| Module | Exported (importable now) | Private (needs an export or a move) |
|---|---|---|
| `E/domain/components/hook-tool-names.ts` | `PiToolName` type (47), `CLAUDE_TO_PI_TOOL_NAMES` (95), `mapPiToClaudeToolName` (131) | `PI_TO_CLAUDE_TOOL_NAMES`, its lookup |
| `E/bridges/hooks/if-field/index.ts` | `IfPredicate` (132), `MATCH_ALL_IF` (166), `CompileIfPredicateContext` (200), `compileIfPredicate(rawIf, claudeEvent, ctx)` (294), `ifFires(predicate, event, ctx, claudeEvent, tool?)` (535) | `compileIfPrefixForm`, `commandArmFires` (453), `extractPath` (424), `resolveTarget` (479), `extractToolName` (419) |
| `E/bridges/hooks/if-field/bash.ts` | `ParseResult`, `parseBashSubcommands` (412), `bashSubcommandFires` (445) | -- |
| `E/bridges/hooks/if-field/powershell.ts` | `compilePowerShellRule` (186), `parsePowerShellSubcommands` (461), `powerShellSubcommandFires` (495) | -- |
| `E/bridges/hooks/if-field/glob.ts` | `compileBashGlob` (359), `compilePowerShellGlob` (388), `compilePathGlob(raw, ctx)` (540), `PathAnchorContext` | -- |
| `E/bridges/hooks/mcp-tool-view.ts` | `SUBAGENT_LAUNCH_TOOL_NAME` (42), `HookToolView` (50), `createHookToolView(pi, agentSource?)` (142) with `identify`, `proxyRuleApplies`, `agentTool` | `hookToolFor`, `AGENT_TOOL_NAMES`, `createReadFailureReporter` |
| `E/domain/components/hooks/builtin-mcp-tool-names.ts` | `MCP_TOOL_PREFIX` (33), `McpToolIdentity` (41), `looksLikeCutAdapterToolName` (59), `recoverAdapterToolName` (71), `toolLiteralNames` (125), `serverPrefixNames` (146), `claudeFormToolName` (170) | `piToolNames`, `claudeServerPrefix` |
| `E/domain/components/hooks/agent-call.ts` | `AGENT_TOOL_NAME` (14), `SUBAGENT_TOOL_NAME` (17), `isAgentSubagentCall(input)` (67) | -- |
| `E/domain/components/hooks/matcher.ts` | `AGENT_MATCHER_NAMES` (48) = `["Agent", "Task"]` | -- |
| `E/domain/components/hook-if-targets.ts` | `IF_PREFIX_TARGETS` (86) | -- |
| `E/domain/mcp-implementation.ts` | `fittedAdapterToolName` (68), `joinedAdapterToolName` (83), `profileFor(...)` | -- |
| `E/bridges/hooks/dispatch.ts` | (many dispatch exports) | **`isMcpProxyCall` (975) and `MCP_PROXY_TOOL` (955) are not exported** |

Excerpts to copy.

`compileIfPredicate` is the rule parser to reuse for `Bash(...)`, `PowerShell(...)`, and `Read/Edit/Write(...)`, but it falls open on everything else, which a limit must not do (D-RG5-04):

```ts
// if-field/index.ts:360-380 and 408-410
  if (prefix === "Bash") {
    return { kind: "bash", piEvents: IF_PREFIX_TARGETS.Bash.piEvents, bashGlob: compileBashGlob(inner) };
  }
  ...
  if (prefix === "Read" || prefix === "Edit" || prefix === "Write") {
    ...
    } catch (err) {
      hookDebugLog(`compileIfPredicate: ${prefix} path glob compile failed for "${raw}": ${errorMessage(err)}; falling open`);
      return MATCH_ALL_IF;
    }
  }
  hookDebugLog(`compileIfPredicate: unsupported prefix "${prefix}" in "${raw}"; falling open`);
  return MATCH_ALL_IF;
```

So the limit compiler calls it with `"PreToolUse"` and treats `predicate === MATCH_ALL_IF` (identity) as "unreadable, refuse the whole tool". A bare name (`Bash`, `Write`, `Glob`) never reaches it: `IF_PREFIX_REGEX` needs parentheses, so a bare name returns `MATCH_ALL_IF` too; bare names are judged by `CLAUDE_TO_PI_TOOL_NAMES`:

```ts
// hook-tool-names.ts:95-105
export const CLAUDE_TO_PI_TOOL_NAMES = {
  Bash: "bash",
  PowerShell: "powershell",
  Read: "read",
  Edit: "edit",
  Write: "write",
  Grep: "grep",
  // D-58-05: Pi `find` matches glob patterns.
  Glob: "find",
  LS: "ls",
} as const satisfies Record<string, PiToolName>;
```

`ifFires` judges the event as it stands (the late handler gets the rewritten `event.input` because the bridge rewrites in place):

```ts
// if-field/index.ts:535-546, 585-593
export function ifFires(predicate: IfPredicate, event: unknown, ctx: ExtensionContext, _claudeEvent: BucketAEvent, tool?: McpToolIdentity): boolean {
  switch (predicate.kind) {
    ...
    case "agent-call":
      return tool?.agentCall === true;
    ...
    case "mcp-literal":
      return toolLiteralNames(predicate.toolName, tool ?? eventTool(event));
    case "mcp-server-prefix":
      return serverPrefixNames(predicate.serverPrefix, tool ?? eventTool(event));
```

An `Agent(<type>)` rule compiles to `NO_CALL_IF` (never fires; `if-field/index.ts:364-366`), so R7's `Agent(<type>)` refusal needs its own check on `input.agent`, with `isAgentSubagentCall(event.input)` and `createHookToolView(pi).agentTool(event.toolName)` (the source proof, D-RG4-01):

```ts
// mcp-tool-view.ts:181-203
    async agentTool(piName) {
      if (pi === undefined || !AGENT_TOOL_NAMES.has(piName)) {
        return false;
      }
      ...
      return agentSource.isPiSubagents(tool.sourceInfo.path);
```

MCP identity under both implementations (`HookToolView.identify`, `mcp-tool-view.ts:171-186`) reads `pi.getAllTools()` once per call and answers `{ piName, builtinServer }` for Pi's built-in MCP; the Claude-form name for the refusal text comes from `claudeFormToolName(tool)` (R9: the text names the tool as the model called it, so use `event.toolName` itself in the text and the Claude form only to judge).

`isMcpProxyCall` today (dispatch.ts:975-991):

```ts
function isMcpProxyCall(event: { readonly toolName: string; readonly input: object }): boolean {
  const { toolName } = event;
  if (looksLikeCutAdapterToolName(toolName)) {
    return false;
  }

  const proxy =
    toolName === MCP_PROXY_TOOL ||
    (toolName.startsWith(MCP_TOOL_PREFIX) &&
      !toolName.slice(MCP_TOOL_PREFIX.length).includes("__"));
  ...
  const { tool, action } = event.input as { readonly tool?: unknown; readonly action?: unknown };
  return typeof tool === "string" && action === undefined;
}
```

Export it (and keep `dispatch.ts` calling it at 1723) or move it into `domain/components/hooks/` beside `looksLikeCutAdapterToolName`; the second is the cleaner option because `dispatch.ts` is a hub and the new consumer is an orchestrator. A moved function needs its own domain test pair and `dispatch.test.ts` cases updated.

**Paired tests.** `test/bridges/hooks/mcp-tool-view.test.ts` (strong-mock `ToolSource`), `test/bridges/hooks/if-field/index.test.ts` (pure), `test/domain/components/hook-tool-names.test.ts`, `test/domain/components/hooks/*.test.ts`.

### 6. The adapter's proxy call (assumption A3, answered)

Read at `node_modules/.cache/optional-peers/node_modules/pi-mcp-adapter` (package version 7.0.1). The `mcp` tool's parameters are `tool`, `args`, `connect`, `describe`, `search`, `server`, `action`, and others (`index.ts:2728-2760`). Its `execute` takes the call branch with `params.tool` and `params.server` after every `action` branch has returned (`index.ts:2861-2905`: `install`, `ui-messages`, `save-script`, `auth-start`, `auth-complete`, and an unknown action all return first) and after `cancelTask` (2906-2909):

```ts
// index.ts:2910, 2929, 2944-2945
        if (params.tool) {
          ...
          const scriptTool = params.server === undefined ? findScriptTool(gatewayScriptTools(), params.tool) : undefined;
          ...
          const called = await proxyModes.executeCall(proxyState, params.tool, parsedArgs, params.server, getPiTools, signal, undefined, undefined, toolCallId, handOff);
```

So `input.tool` is the model's tool name and `input.server` is an optional adapter SERVER KEY (the config key; for this extension's plugin servers it is `plugin_<plugin>_<server>_`, with the trailing `_`, `E/domain/name.ts:696-698`). A script tool of the same name wins when `server` is undefined (a script tool is not an MCP tool). `executeCall` (`proxy-modes.ts:1422-1506`, then 1567-1619) resolves, in order:

1. With `server`: it must be a configured key, else the result `Server "<name>" not found` (1451); then `getCandidateToolMatch(metadata, toolName, server, state)` (1458; defined 202-215): an exact displayed `tool.name` match, else the candidates of `getToolNameCandidates`.
2. Without `server`: `getEnabledToolMatches(state, toolName, true)`, an exact displayed name over every enabled server (1465); else `getEnabledOriginalToolMatches`, `tool.originalName === toolName` over every enabled server (1471); else `getPrefixedServerScope`, the longest server prefix `<prefix>_` that starts the name (1477, defined 175-188); else `getCandidateToolMatches` over every enabled server (1484); else a lazy connect over the prefix-matching servers (1569-1619).

The accepted spellings of one tool are `getToolNameCandidates(originalName, serverName, prefix)` (`types.ts:1106-1128`): the bare original name; `joinToolName` under the four prefix modes (`server`, `short`, `mcp`, and the entry's own), where mode `mcp` is `mcp__<serverKey>_<tool>` with each `.` turned into `_` (`types.ts:978-986`), together with its 64-character fitted form (`hashedToolName`, 8 hex digits, `types.ts:956-972`); and the legacy `-` to `_` variants. A name over 64 characters also answers to its full name (`cutFullToolName`, `proxy-modes.ts:190-194`). Consequences, stated as facts for the plan:

- `input.tool` has no single form. Under this extension's `toolPrefix: "mcp"` entries, the form the harness and the hooks use is the full Claude-form adapter name (`features/lib/hook-mcp-calls.ts` sends `{ tool: "mcp", arguments: { tool: name, args } }` with `name = profileFor("adapter").toolName(plugin, server, tool)`, which is `fittedAdapterToolName(joinedAdapterToolName(key, tool))`, `E/domain/mcp-implementation.ts:68-91`), with no `server`. But the adapter also accepts the bare original tool name with or without `server`, and `<serverKey>_<tool>`.
- `input.server` is never in Claude form. A judge that compares only `input.tool` to the limit's `mcp__...` literal misses `{ tool: "echo", server: "plugin_demo_stub_" }` and `{ tool: "echo" }` (a unique original name resolves across servers).
- The judge can therefore not resolve every call from the call alone. The adapter's own metadata is not reachable from this extension, and Pi's tool list holds only direct tools. R10 (refuse a proxy call whose target cannot be resolved while an MCP limit is open) is the only safe rule; a resolver must test each limit literal's spellings (the literal, `fittedAdapterToolName(literal)`, the bare tool segment, `<serverKey>_<tool>`) against `input.tool` and `input.server` together, and refuse everything else that is not provably another server's tool.
- The adapter's hand-off, `createProxyHandOff` (`index.ts:975-1018`), would run the real tool through `ctx.executeTool` so that Pi's `tool_call` hooks see the nested call, but in 7.0.1 it never runs for a server tool. The call site `proxy-modes.ts:1788` reads `if (handOff && !serverValidatesArguments)` where `serverValidatesArguments = validationError === undefined` (1787), and a non-undefined `validationError` returned at 1773-1783, so the condition is always false past line 1783. The research claim "no nested `tool_call` for a server tool" is correct for 7.0.1, by this dead branch. A later adapter that fixes the condition would fire a nested `tool_call` for the direct tool (name `mcp__<serverKey>_<tool>`) with `parentToolCallId`, so judge BOTH the outer proxy call and any nested direct call.

### 7. `platform/pi-api.ts` and `platform/subagent-child.ts`

**Re-exporting a Pi type** (`E/platform/pi-api.ts:58-80`): add names to the one block; no other file may import the peer (`pi-peer-chokepoint`).

```ts
export type {
  AgentBeforeSettleEvent,
  ...
  ModelSelectEvent,
  RegisteredMcpServer,
  ...
  ToolExecutionUpdateEvent,
  ToolResultEvent,
} from "@earendil-works/pi-coding-agent";
```

A model type is not exported; derive it from the context as `ExtensionContext["model"]`, as other modules derive `getBranch` (`ReturnType<ExtensionContext["sessionManager"]["getBranch"]>`, `bridges/hooks/model-switch.ts:71`). `@earendil-works/pi-ai` is a devDependency only (`package.json:19`), so the extension copies Pi's `getSupportedThinkingLevels` (pi-ai `dist/models.js:716-728`) into `pi-api.ts` and does not import it:

```js
const EXTENDED_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
export function getSupportedThinkingLevels(model) {
    if (!model.reasoning) return ["off"];
    return EXTENDED_THINKING_LEVELS.filter((level) => {
        const mapped = model.thinkingLevelMap?.[level];
        if (mapped === null) return false;
        if (level === "xhigh" || level === "max") return mapped !== undefined;
        return true;
    });
}
```

Pi's own clamp (`clampThinkingLevel`, `models.js:729-755`, called by `agent-session.js:2263, 2323`) goes UP first, then down; R3's rule goes down first and falls back to Pi's choice when nothing is lower. A model that does not reason has `["off"]`, so a skill's `effort` on it finds no lower level and Pi's choice (off) applies.

**Reading an environment variable and injecting it in tests** (`E/platform/subagent-child.ts`, 52 lines): the variable name is a string literal, the env is a parameter, and production callers pass `process.env` at the moment of use.

```ts
const SUBAGENT_CHILD_VARIABLE = "PI_SUBAGENT_CHILD";
export type SubagentChildEnv = Readonly<Record<string, string | undefined>>;
export function isSubagentChild(env: SubagentChildEnv): boolean {
  return env[SUBAGENT_CHILD_VARIABLE] === "1";
}
```

Callers pass `process.env` at event time (`bridges/hooks/event-router.ts:221`, `runtime.ts:629`) or an injected `env` (`orchestrators/mcp/agent-grants-step.ts:93`, `orchestrators/reconcile/load.ts:300`, `background-update.ts` `deps.env`). Its test (`test/platform/subagent-child.test.ts`) is a table of `{ label, env } satisfies { label: string; env: SubagentChildEnv }[]`; copy that table form for a reader of `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`. R11's read is "in the factory, only under `PI_SUBAGENT_CHILD=1`": `isSubagentChild(process.env)` gates it. A new platform function belongs here only if it stays a pure reader; the write side (set and remove in the main Pi) is an env mutation, and the nearest analog for a computed change applied to `process.env` is `applyOptionLedger(env, change)` in `E/shared/session-env.ts:292-310` ("Deletes first, then sets, then writes the ledger; an empty ledger is deleted rather than set to the empty string"), with `Reflect.deleteProperty(env, name)` as the removal idiom. The variable must be documented in `docs/env-vars.md` (the pi-only rows at lines 36-39 are the pattern, and the "E" runtime-injection paragraph at line 11).

A 64 KiB cap is new. The nearest bounded reads are `shared/child-output.ts` (`boundedNote`) and `bridges/hooks/bounded-read.ts` (`readFileHead`, `readFileTail`); neither bounds an environment value, so the cap is a plain `Buffer.byteLength` check.

### 8. Custom session entries

**Existing writes.** The only production use of `pi.appendEntry` is the JSON-mode notification sink, `E/shared/notification-dispatch.ts:189-191`:

```ts
function appendEntry(sink: NotificationEntrySink, payload: ReturnType<typeof toWirePayload>): void {
  sink.appendEntry("claude-plugin", payload);
}
```

with the port declared at `E/shared/notification-run.ts:8-10` (`NotificationEntrySink { appendEntry(customType: string, payload: unknown): void }`) and an inert double at `E/orchestrators/marketplace/background-pass.ts:126` (`appendEntry: () => undefined`). The harness has two readers of custom entries, `features/lib/pi-registry-probe/extension.ts:41` and `features/lib/mcp-builtin-config-probe/extension.ts:28`. So a second `customType` (R2: "holds only the level to restore and the level that we set", written before the level changes) is new in kind but not in mechanism; define the port with the same shape (`appendEntry(customType, data)`), a constant `customType` string, and keep `data` free of paths (JSON mode prints `entry_appended`; research Pitfall 6).

**Reading data back.** No module reads a custom entry back. The nearest reads of the session branch are `bridges/hooks/model-switch-cost.ts:92-140` (`[...branch].reverse().find((entry) => touchesCache(entry, model))`, narrowing on `entry.type`) and `bridges/hooks/model-resume.ts:60-80` (`branchSelection` walking `[...branch].reverse()` and narrowing `entry.type === "model_change"`), both over `ReturnType<ExtensionContext["sessionManager"]["getBranch"]>`. Copy their reverse walk, narrowing on `entry.type === "custom" && entry.customType === ...` (Pi's `CustomEntry` is `{type: "custom", customType, data, ...}`, `session-manager.js:162-164`), then validate `entry.data` with a compiled typebox schema.

**Typebox check of data read back.** The compiled-validator pattern, with the validator built once at module load: `E/platform/subagent-bus.ts:23-33`:

```ts
const ASYNC_STARTED_VALIDATOR = Compile(
  Type.Object({
    id: Type.String(),
    toolCallId: Type.Optional(Type.String()),
    ...
  }),
);
// ...
function runIdOf(payload: unknown): string | undefined {
  try {
    return ASYNC_STARTED_VALIDATOR.Check(payload) ? payload.id : undefined;
  } catch {
    return undefined;
  }
}
```

with `import Type from "typebox"; import { Compile } from "typebox/compile";` (also `persistence/agents-index-schema.ts:12-60` for a discriminated `Type.Union([Type.Literal(...), ...])` and `bridges/commands/command-record.ts:16-31` for a stored record). An entry that does not parse heals nothing (research Pattern 7).

### 9. Install warnings: `domain/invocation-frontmatter.ts`

The whole module is 41 lines. Callers: `E/bridges/skills/stage.ts:23, 332` (`droppedFields = droppedInvocationFieldsWarning(skill.sourceName, parsed.frontmatter)`) and `E/bridges/commands/staged-command.ts:40, 306`. The list to edit and the line format:

```ts
const UNHONORED_FIELDS: readonly string[] = Object.freeze([
  // Withholds tools during the invocation; Pi has no per-component tool deny list.
  "disallowed-tools",
  "model",
  // Sets the thinking effort of the invocation; Pi keeps the session's level.
  "effort",
  ...
  return dropped.length === 0 ? undefined : `[${sourceName}] dropped fields: ${dropped.join(", ")}`;
```

The new effort warning analog is the agents bridge's `unknown effort value "<raw>" -- omitted from generated frontmatter` (`convert.ts:719`); a non-string value (a YAML integer) prints with `String(raw)`. The header comment of `UNHONORED_FIELDS` cites D-CF1-05 and the JSDoc of `droppedInvocationFieldsWarning` lists what is not listed; both change.

**Every pin of the old line** (verified by `git grep`):

| Pin | Text |
|---|---|
| `features/skill/frontmatter.feature:29` | `[review] dropped fields: model, effort` |
| `features/skill/frontmatter.feature:57` | `[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools` |
| `features/slash-command/frontmatter.feature:26` | `[deploy] dropped fields: model, effort` |
| `features/slash-command/frontmatter.feature:57` | `[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools` |
| `test/domain/invocation-frontmatter.test.ts:12-40` | the row names, "lists all eight unhonored fields in frontmatter key order" (line 37: `...disallowed-tools, context, model, agent, effort`) |
| `test/bridges/commands/stage.test.ts:875` | `[acme-tools/lint] dropped fields: model, effort` |
| `test/bridges/commands/staged-command.test.ts:386, 702, 722` | `[deploy] dropped fields: model, effort` and `effort, model` |
| `test/bridges/skills/stage.test.ts:1465` | `[review] dropped fields: model, effort` |
| `docs/skills-commands-compatibility.md:92` | the sentence listing eight dropped fields |
| `docs/research/parity-gaps/skills-commands.md:161` | the table row |

`features/slash-command/manifest-forms.feature:725` (`[alpha] dropped fields: model`) and the `color` rows in other features are unaffected. `docs/prd/pi-claude-marketplace-prd.md:436` (CM-5) states the rule generically. The CHANGELOG entries are history and stay.

### 10. The cucumber side

Read `.agents/skills/cucumber/SKILL.md` and its four rules files first. Each user-visible change needs a scenario that fails without it, run under both profiles (`adapter`, then `builtin`); a scenario with an MCP step carries exactly one implementation tag (`@mcp`, `@adapter-only`, `@builtin-only`; `rules/features.md:112-116`). Steps are lower case after the keyword, with no `And` or `But`; titles are sentence case and name behavior; a feature has a two or three line description.

**Where the files go** (`rules/layout.md`: `features/<function>/<capability>.feature`; the skill and slash-command directories already exist with seed modules `skill/listing.steps.ts` and `slash-command/listing.steps.ts`): suggested `features/skill/run-effort.feature`, `features/skill/run-tool-limits.feature`, `features/slash-command/run-effort.feature`, `features/slash-command/run-tool-limits.feature`; verb step modules `features/step_definitions/skill/run-settings.steps.ts` and `slash-command/run-settings.steps.ts` (each module's step text names its verb, D-08). The two frontmatter features need their pinned rows updated (section 9).

**Fixtures.** `features/lib/skill-files.ts` and `features/lib/slash-command-files.ts` are the fixture writers; the Given text is `the published plugin "demo" of the marketplace "fixtures" has the skill "status" with this skill file:` (`features/skill/model-reads.feature:15-24`) and `... has the slash command "deploy" with this command file:` (`features/slash-command/model-runs.feature:15-23`). Both features use the same Background: `pi runs with the scripted model`, a dir marketplace, an offered plugin.

**The scripted model, how it logs a call, and what to add.** `features/lib/scripted-model/extension.ts:352-364`:

```ts
async function playNextStep(messages: readonly Message[]): Promise<AssistantMessage> {
  ...
  const call: ModelCall = {
    index,
    overflow: step === undefined,
    systemPrompt: systemPromptOf(messages),
    tools: toolsOf(messages),
    messages: [...messages],
  };
  await appendFile(modelCallsPath(harness), `${JSON.stringify(call)}\n`);
```

called from `const player: FauxResponseFactory = (context) => { faux.appendResponses([player]); return playNextStep(context.messages); };` (lines 401-404). pi-ai's `FauxResponseFactory` is `(context, options, state, model)` and `options.reasoning` is the level (`undefined` for `off`, per `agent-loop.js:105-109`), so extend `playNextStep` with a second parameter and `CALL_SCHEMA` (`script.ts:74-82`, `CALL_VALIDATOR = Compile(CALL_SCHEMA)`, `ModelCall = Type.Static<...>`) with `thinkingLevel: Type.String()`. This is shared test support: the pre-commit hook then runs every source-test pair. `test/integration/subagent-hook-ownership.test.ts:31, 49` imports `script.ts` and `extension.ts`, so check it still passes. A step then reads `numberedModelCall(logs, n).thinkingLevel` (`script.ts:309-319`).

**How a scenario asserts the messages of a model call.** Two existing steps in `features/step_definitions/model.steps.ts`: `the model receives these calls:` (440-448, one row per message of every call of the last turn) and `the model call {int} receives these messages:` (466-477, one call), both ending in `this.markTurnCompared()`; plus `no model call holds a user message containing {string}` (452-460). A refused tool's text appears as a `tool result` row (`features/skill/model-reads.feature:40-44` shows the row shape: `| 2    | tool result | read returned: ... |`). A new step for the level could be `the model call {int} runs at the thinking level {string}`, with the table form for several calls.

**The scripted model that reasons.** `pi runs with the scripted model that reasons` (`model.steps.ts:130-136`, `usePiWithProfile({ companions: [], reasoningModel: true })`): the faux models then reason, have no `thinkingLevelMap`, so `xhigh` and `max` are unsupported and clamp down to `high` (the clamp scenario for free). `the user has set the thinking level {string}` (`model.steps.ts:383-392`) sets the level over RPC `set_thinking_level` and reads it back with `get_state`.

**Steps for each way a run ends** (all exist; the scenario names them, the harness is not written again):

| Behavior | Step (file and line) |
|---|---|
| Escape, an abort | `the user prompts {string} and interrupts the running tool once it has created {string}` (`hook/tool-failure.steps.ts:141`; sends RPC `abort`, waits for `agent_settled` with `aborted: true`) |
| Pi killed, then resumed | `pi's process has died, leaving its hook processes running` (`hook/session.steps.ts:512-518`, `this.crashPi()`, SIGKILL via `features/lib/pi-process.ts:336-344`), then `the user has started pi again and continued the last session` (`hook/session.steps.ts:465`, `restartPi("continue-session")`) |
| Session switch | `the user resumes the saved pi session {string} with the hooks recording` (`hook/session.steps.ts:497-504`, RPC `switch_session`), `the user starts a new pi session with the hooks recording` (`hook/session.steps.ts:522-530`, `new_session`) |
| Model switch during a run | `the user switches the model to {string} and prompts {string}` (`model.steps.ts:371-378`; the extra model is declared by `pi runs with the scripted model and the extra model {string}`, 140-146) |
| Compaction | `the user compacts the session with the hooks recording` (`hook/session.steps.ts:534`), `pi keeps only one recent token when the hooks session compacts` (316), `pi compacts the session once for its context threshold` (`plugin/subagent-hooks.steps.ts:646`) |
| A message queued during a run | `the user prompts {string} and steers with {string} while the tool runs` (`hook/prompt-and-stop.steps.ts:460`; its helper at 443-452 sends `streamingBehavior: "steer" \| "followUp"`) |
| A Stop hook continues the run | `the user prompts {string} and the stop hooks continue the run` (`hook/prompt-and-stop.steps.ts:250`) |

These step modules live under `features/step_definitions/hook/`; reusing a step across functions is allowed (steps are global), but the hook steps record hook runs, so a scenario that does not need hooks should check whether a function-neutral variant already exists before reusing `... with the hooks recording`. A new variant that a second feature needs moves to a topic module in its own commit (D-08).

**MCP-limit scenarios.** `features/hook/mcp-tool-names.feature:9-60` is the pattern: `@mcp` scenario, a stub MCP server (`the published plugin ... has the stub mcp server "stub-server" for its hooks`), `a stand-in registers the stub mcp server ... with pi's built-in mcp`, `the mcp implementation has listed the tools of the stub mcp server ...`, and the model script step `the scripted model calls the tool {string} of the hooks' stub mcp server {string} of the plugin {string} through the mcp implementation with {string}, then replies {string}` (`hook/tool-use.steps.ts:361-374`), whose script is `features/lib/hook-mcp-calls.ts:30-58`:

```ts
  if (profile === "adapter") {
    return [{ tool: "mcp", arguments: { tool: name, args } }, { reply }];
  }
  return [
    { tool: "tool_search", arguments: { query: name, limit: 1 } },
    { tool: name, arguments: args },
    { reply },
  ];
```

That script calls the proxy by full Claude-form name with no `server`; a scenario for the bare-name and `server` spellings (section 6) needs a script step of its own, tagged `@adapter-only`. A limit scenario for the built-in codemode call needs a `@builtin-only` scenario; the research notes each call fires `tool_call` with `parentToolCallId`.

**A real background child.** `features/lib/real-subagent-child.ts` (1,400 lines) builds its own fixture (HOME, agent directory, trusted project, a local marketplace with plugin `demo`, a loopback scripted provider answering by marker) and runs a main Pi in RPC mode with the real extension and pi-subagents. Its entry points are `runRealSubagentChild(options)` (line 1039: `promptMain(run, MAIN_CONTROL_PROMPT)`, then `launchChild` per agent), `runRealSubagentWorkflow` (1111), and `runConcurrentRealSubagentChildren` (1245; a runner process with `PI_SUBAGENT_CHILD: "1"` in its spawn env at line 1203). The steps are in `features/step_definitions/plugin/subagent-hooks.steps.ts` (513, 557, 568 launch real children; 684 `pi-subagents ran the real children like this:`). The main model's prompts are scripted by `providerScript(launches)`; nothing in the library types a skill into the main session today, so a D-RG5-07 end-to-end scenario would extend the main script with a typed `/skill:` start before the launch. A cheaper proof of the child side (R11: "read in its factory, only under `PI_SUBAGENT_CHILD=1`") is a stand-in child: `pi runs with the scripted model as a pi-subagents background child` (`world.ts:202-208`: `subagentChild?: true`, `PI_SUBAGENT_CHILD: "1"` in the spawn environment, `world.ts:1633`) plus one launch field for the new variable.

**How the child variable reaches the profile Pi.** The profile Pi's environment is an allowlist: `RpcProfileEnvironment` in `features/lib/pi-rpc.ts:160-185` lists optional members, with `OPTIONAL_PROFILE_VARIABLES` (`"PI_SUBAGENT_CHILD"`, `"PI_CM_HOOK_GATE"`, `"PI_MCP_ADAPTER_TEST_AUTH_STORE"`) the only ones that pass, and `test/architecture/hermetic-git-environment.test.ts:105-126` names each as a shell-only value that must not leak. A new `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` launch field follows the `subagentChild` route (an optional launch field on `world.ts` plus an entry in `OPTIONAL_PROFILE_VARIABLES` plus that architecture test's list). The alternative, `PI_LAUNCH_ENVIRONMENT_EXTENSION` (`features/lib/pi-launch-environment.ts`, which copies a JSON file of variables into `process.env` when it loads), arrives too late if the real extension's factory reads the variable first: `world.ts:1620-1625` loads `[SCRIPTED_MODEL_EXTENSION, REGISTRY_PROBE_EXTENSION, ...companions, ...extraExtensions]` after the real one, and the comment at `agent-grants.steps.ts:216-224` records exactly that hazard. `launch.leadingExtensions` (`pi-rpc.ts:376-388`, used by `prompt-and-stop.steps.ts:218, 229`) loads an extension BEFORE the real one, which would let the launch-environment extension set the variable in time; that is the lower-change route.

### 11. An integration test that compares a copied rule with the peer's own function

**Analog:** `test/integration/adapter-tool-name-conformance.test.ts` (PG-MCP-02, D-PG1-09): the copied rule is `fittedAdapterToolName` / `profileFor("adapter").toolName(...)`, compared with the adapter's own `formatToolName` loaded from the peer's compiled `dist/types.js` through `findPiMcpAdapterPackage` and `loadPiMcpAdapterModule` (`test/integration/pi-mcp-adapter-peer.ts`, built on `test/integration/optional-peer.ts`: `findCachedPeer`, `importPeerModule`, and a version check against `optional-peer-suite-versions.json`). The file header names the class, which `.agents/skills/cucumber/SKILL.md` requires ("Peer conformance: it runs a peer's own code ... on what this extension writes"), and a table of cases:

```ts
interface ToolNameCase {
  readonly words: string;
  readonly plugin: string;
  readonly server: string;
  readonly serverKey: string;
  readonly tool: string;
}
const TOOL_NAME_CASES: readonly ToolNameCase[] = [
  { words: "a joined name of 64 characters", plugin: "demo", server: "stub", ... },
```

For the supported-level copy, the peer is Pi's own `@earendil-works/pi-ai`, which is a devDependency (`package.json:19`) and so can be imported directly (it exports `getSupportedThinkingLevels` and `clampThinkingLevel` from `./models.ts` through the index; the harness imports it at `features/lib/scripted-model/extension.ts:56-82`), without the optional-peer cache. No integration test imports it today; the nearest user of the root `@earendil-works/pi-ai` is `test/architecture/peer-floor.test.ts:28`. Sample models for the table: not reasoning (`["off"]`), reasoning with no map, `thinkingLevelMap` with a `null`, and with `xhigh: undefined`, `xhigh: "..."`. Also compare the down-first choice against the levels pi-ai reports, since pi-ai's `clampThinkingLevel` goes up first.

### 12. Unit tests paired with each source (double style)

| Source | Test | Double style |
|---|---|---|
| `E/orchestrators/run-settings/run-record.ts` | `test/orchestrators/run-settings/run-record.test.ts` | injected ports as plain functions; `background-update.test.ts` style |
| `E/orchestrators/run-settings/tool-limits.ts` | `test/orchestrators/run-settings/tool-limits.test.ts` | pure, plus a `mock<ExtensionAPI>` for `createHookToolView` (`mcp-tool-view.test.ts` shape) |
| `E/edge/run-settings.ts` | `test/edge/run-settings.test.ts` | strong-mock `ExtensionAPI` with `It.willCapture` per `pi.on`, as `skill-read.test.ts:35-60` |
| `E/domain/tool-list.ts`, `E/domain/effort.ts` | `test/domain/tool-list.test.ts`, `test/domain/effort.test.ts` | tables of `{ label, value, expected }`, as `convert.test.ts:3081-3110` |
| `E/platform/pi-api.ts` supported levels | `test/platform/pi-api*.test.ts` (check `ls test/platform`) | pure |
| `E/domain/invocation-frontmatter.ts` | `test/domain/invocation-frontmatter.test.ts` | `ROWS: readonly WarningRow[]` table, lines 1-80 |
| `E/orchestrators/{command,skill}-invocation.ts` | `test/orchestrators/{command,skill}-invocation.test.ts` | injected `dependencies` |
| `E/index.ts` | `test/index.test.ts` (3,063 lines) | strict `pi` mock, see section 1 |

Source-test pairing: `npm run test:corresponding` requires `test/<path>.test.ts` for each `E/<path>.ts`; direct coverage must be 100% per pair; read `.agents/skills/typescript-unit-tests/SKILL.md` before writing. A test title cites a decision or requirement ID (`D-RG5-0N`, `FMRUN-0N`), never a phase or plan.

## Shared Patterns

### Never throw past a Pi event (NFR-2) and log through `hookDebugLog`

**Source:** `E/orchestrators/marketplace/background-update.ts:95-114`, `E/edge/skill-read.ts:76-79`. **Apply to:** every handler this phase registers except a refusal handler while a limit is open.

```ts
    } catch (err: unknown) {
      hookDebugLog(`background update not armed: ${errorMessage(err)}`, DEBUG_TAG);
    }
```

A refusal handler is the one exception to "swallow and return": R5 says an error there refuses the call while a limit is open. Pi turns a THROW from a `tool_call` handler into a block with Pi's own text (`_beforeToolCall`, `agent-session.js:398-418`), so the handler catches its own error and returns `{ block: true, reason }` with the plain text.

### Notification output is not used

The run settings notify nothing. Input handlers that refuse a call go through `notifyUsageError` (`edge/command-invocation.ts:89-96`); this phase adds no user notice. A refusal's text is the tool result, set by `reason`.

### Decision IDs in comments and test titles

**Source:** `E/orchestrators/marketplace/background-update.ts:1-18` (header cites D-PL8-nn). Cite `D-RG5-01` to `D-RG5-07`, `FMRUN-01` to `FMRUN-03`, `FMRUN-08`, not phases, plans, or `R1`..`R15` (the R numbers are CONTEXT labels, not durable IDs; the planner may promote them to decision IDs).

### Dependency injection with a production default

**Source:** `E/edge/skill-read.ts:50-54` (`fill = fillSkillRead`, `home = homedir`), `E/edge/command-tool.ts:103-106` (`ports = DEFAULT_PORTS`), `E/orchestrators/skill-invocation.ts:99-108` (`DEFAULT_DEPENDENCIES`). **Apply to:** every new module: ports as a defaulted last parameter, never a `_setXForTest` seam.

### Fail closed

**Source:** the whole of D-RG5-04 and R10: an unreadable rule, a judge error, an unresolved proxy target, and a stale bridge generation each refuse while a limit is open. The bridge's own PreToolUse handler returns early on a stale generation, an empty bucket, and a mode failure (`event-router.ts:1753-1772` per the research), so no refusal sits inside it.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `E/orchestrators/run-settings/run-record.ts` (open and close of a run) | orchestrator | event-driven | No module opens on one Pi run event and closes on another; `background-update.ts` is the nearest in closure state and error discipline only |
| the session entry heal | orchestrator | request-response | No code writes a custom entry that it reads back; model-resume/model-switch-cost give the branch walk, `subagent-bus.ts` gives the typebox check |
| the child variable (write in the main Pi, read in a child factory) | platform / orchestrator | event-driven | `session-env.ts` gives the `process.env` write idiom and `subagent-child.ts` the read idiom; nothing hands a value to a spawned child through the environment |

## Contradictions with the rulings, and questionable decisions

**Contradictions:** none. Three points where the code agrees with a ruling only after a detail is handled:

- R1 matches the user's `message_start` text with the text the `input` handler returned; that text carries a leading U+200B when it starts with `/` (`edge/input-transform.ts`), so the pending key must be the post-`finishedTransform` string.
- R5 puts a refusal handler before the bridge and one after it. `registerHooksBridge` is `await`ed at `index.ts:216`, so the early handler and the `session_start` heal are registered in synchronous code before that line, which the factory comments say is load-bearing.
- R3 says the copy of Pi's rule is compared with pi-ai's function. Pi's own clamp (`clampThinkingLevel`) goes up first; R3 goes down first. The conformance test should compare `getSupportedThinkingLevels` (the rule that is copied) and test the down-first choice on its own.

**Questionable decisions:** see the list in the reply that accompanies this file; the same items are in the Metadata below.

## Metadata

**Analog search scope:** `E/{index.ts,edge,orchestrators,orchestrators/marketplace,bridges/agents,bridges/hooks,bridges/hooks/if-field,domain,domain/components,domain/components/hooks,platform,shared,persistence}`, `test/{edge,orchestrators,domain,platform,integration,architecture,bridges}`, `features/{lib,lib/scripted-model,step_definitions,support,skill,slash-command,hook,plugin}`, pi-mcp-adapter 7.0.1 `index.ts`, `proxy-modes.ts`, `types.ts`, pi-subagents 0.89.2 `async-execution.js`, Pi 1.9.1 `agent-session.js`, pi-ai 1.9.1 `models.js`.
**Files scanned:** about 70 (read or grepped).
**Pattern extraction date:** 2026-12-16
