# Phase 6: Forked Skills - Pattern Map

**Mapped:** 2026-12-17
**Files analyzed:** about 40 (new or modified, groups counted once)
**Analogs found:** 33 / 40 (no analog: any `emit` on Pi's event bus; process-wide `globalThis` state; a second extension entry that Pi does not list in `pi.extensions`; `pi.registerMessageRenderer`; a terminal input listener or status line; a runtime agent registered with pi-subagents; a custom message that starts no turn and is shown to the user)

Paths are relative to the repository root. `E/` = `extensions/pi-claude-marketplace/`. Every source file below was read with `git show d1413ebe:<path>` (the HEAD of `features/runtime-gaps`), so each one is git-tracked source and no path is under a gitignored install mirror. Line numbers are those of that commit. Plans 05-07 and 05-08 of Phase 5 are planned and not built at `d1413ebe` (no SUMMARY), so `domain/invocation-frontmatter.ts` still has its Phase 4 shape (see "Where the code differs").

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/platform/subagent-bus.ts` (EXTENDED: ping, delegate, cancel, spawn, async-complete, register and dispose a runtime agent) | platform client | event-driven, request-response over `pi.events` | itself (63 lines, subscribe-only) | role-match (no `emit` exists anywhere) |
| `E/platform/pi-api.ts` (`PiEventSource` gains `emit`; re-export of message and terminal types) | platform | transform | itself, lines 300-302 | exact |
| `E/domain/fork-plan.ts` (NEW: pure plan) | domain | transform | `E/domain/run-settings.ts` (`runSettingsOf`) | role-match |
| `E/domain/fork-agent.ts` (NEW: per-fork agent definition) | domain | transform | `E/bridges/agents/frontmatter.ts:405-470` (`emitGeneratedAgentFrontmatter`) | partial (it emits text, this builds an object) |
| `E/orchestrators/fork/run-fork.ts` (NEW: lane choice, running-fork table, register and dispose) | orchestrator, process-lifetime state | event-driven | `E/orchestrators/run-settings/run-record.ts` | role-match |
| `E/orchestrators/fork/fork-launch.ts` (NEW: bindings value, `globalThis` registry, child-side readers) | orchestrator | transform | `E/orchestrators/run-settings/child-limits.ts` | role-match |
| `E/fork-child.ts` (NEW: child-only entry) | extension entry | event-driven | `E/index.ts` (default export, lines 117-118) and `E/edge/run-settings.ts` (the `tool_call` handler) | partial |
| `E/edge/skill-aliases.ts` (branch on the plan) | edge handler | request-response | itself, lines 125-147, 197-224 | exact |
| `E/edge/command-invocation.ts` (branch on the plan) | edge handler | request-response | itself, lines 104-130 | exact |
| `E/edge/command-tool.ts` (`execute` awaits or launches) | edge handler | request-response | itself, lines 130-196 | exact |
| `E/edge/skill-read.ts` (`tool_result` awaits or launches) | edge handler | event-driven | itself, lines 47-109 | exact |
| `E/edge/fork-wait-ui.ts` (NEW: Escape and footer status) | edge | event-driven | none | no analog |
| `E/orchestrators/skill-invocation.ts`, `E/orchestrators/command-invocation.ts` (return the fork task) | orchestrator | request-response | themselves | exact |
| `E/bridges/hooks/index.ts` (+ a new exported run of `SubagentStart`/`SubagentStop`/`StopFailure` for the fork runner) | bridge barrel | event-driven | `E/bridges/hooks/subagent-lifecycle.ts:456-505, 735-760` | role-match |
| `E/bridges/hooks/runtime.ts` (child identity takes the Claude agent name) | bridge | event-driven | itself, lines 54-75, 623-650 | exact |
| `E/index.ts` (wires bus client, fork runner, child launch read) | composition root | event-driven | itself, lines 145-167, 236-240, 444-461 | exact |
| `E/domain/invocation-frontmatter.ts` (drop `agent`, `context`, `background`; unknown `context` line) | domain | transform | itself (41 lines) and `05-07-PLAN.md` | exact |
| `E/domain/components/hooks/pi-subagents-need.ts` (third input) | domain | transform | itself, lines 50-61 | exact |
| `E/persistence/state-io.ts` (optional record field for forking components) | persistence | CRUD | itself, lines 96-125 (`resolvedSha`, `resolvedVersion`) | exact |
| the 11 `needsPiSubagents` call sites in `orchestrators/plugin/*` | orchestrator | transform | themselves | exact |
| `E/shared/notification-dispatch.ts`, `notification-types.ts` (a fork notice kind) | shared | transform | `notifyHookNotice` (line 492) | role-match |
| `.fallowrc.json`, `package.json`, `eslint.config.js` (child entry) | config | -- | `.fallowrc.json` zones and `entry` | partial |
| `test/**` pairs for each source above | test | -- | `test/orchestrators/run-settings/*.test.ts`, `test/edge/run-settings.test.ts` | exact |
| `features/lib/real-subagent-child.ts` + steps (a typed fork, waiting and background) | harness | request-response | itself | exact |
| `features/skill/fork-*.feature`, `features/slash-command/fork-*.feature` | cucumber | request-response | `features/skill/run-tool-limits.feature`, `features/plugin/subagent-child.feature` | exact |
| `docs/research/claude-forked-skills.md`, `docs/skills-commands-compatibility.md`, `docs/hooks-compatibility.md`, `docs/env-vars.md` | docs | -- | the rows and lines named in section 12 | exact |

## Pattern Assignments

### 1. The bus client (`platform/subagent-bus.ts`, `platform/pi-api.ts`)

**Analog:** `E/platform/subagent-bus.ts`, the whole file (63 lines). It is the only client of pi-subagents' bus. It names the channel as a string literal, validates a payload with typebox, never throws (Pi's bus prints a handler throw to stderr, IL-2), and keeps one reader per extension load.

```ts
// lines 16-23
import Type from "typebox";
import { Compile } from "typebox/compile";

import type { PiEventSource } from "./pi-api.ts";

const ASYNC_STARTED_CHANNEL = "subagent:async-started";
const MAX_RUN_IDS = 256;
```

```ts
// lines 25-32, 41-47: validate with a compiled schema, a throwing getter reads as none
const ASYNC_STARTED_VALIDATOR = Compile(Type.Object({ id: Type.String(), /* ... */ }));
function runIdOf(payload: unknown): string | undefined {
  try {
    return ASYNC_STARTED_VALIDATOR.Check(payload) ? payload.id : undefined;
  } catch {
    return undefined;
  }
}
```

```ts
// lines 49-63: one factory, handlers declared as properties, subscribe at creation
export function createSubagentBus(events: PiEventSource): SubagentBus {
  const runIds: string[] = [];
  events.on(ASYNC_STARTED_CHANNEL, (payload) => { /* ... */ });
  return { isBackgroundRun: (runId) => runIds.includes(runId) };
}
```

Copy: the string-literal channel names, one `Compile` validator per reply shape, a catch around every handler, and the closure-state factory with injected `events`. The type that the factory takes is `PiEventSource` (`E/platform/pi-api.ts:300-302`): `on(channel, handler): () => void`. It has no `emit`. The ping, the delegation request, the cancel, the `spawn`, and the runtime-agent registration all emit on a channel and read the answer from the request object or from a reply channel. So `PiEventSource` must gain `emit(channel: string, data: unknown): void` (Pi's `pi.events` has it), and every existing caller (`createMcpStatusTracker`, `createSubagentBus`) keeps compiling because they take a structural subset. Keep the new method behind `platform/` only: the rule pack `pi-peer-chokepoint` bans any other import of the Pi package.

Never import pi-subagents. The `platform/subagent-child.ts` header states the rule ("is a soft dependency and is never imported: each variable name is a string literal here"), and the same file is the home of `isSubagentChild`:

```ts
// E/platform/subagent-child.ts:19, 29-31
const SUBAGENT_CHILD_VARIABLE = "PI_SUBAGENT_CHILD";
export function isSubagentChild(env: SubagentChildEnv): boolean {
  return env[SUBAGENT_CHILD_VARIABLE] === "1";
}
```

"Loaded" today is `hasLoadedPiSubagents` (`pi-api.ts:308-313`: `pi.getAllTools().some((tool) => tool.name === "subagent")`, a probe failure reads as unloaded). D-RG6-05 replaces it, for a fork, with a bus ping; leave the soft-dependency probe alone for the `{requires}` markers. The factory must not read `getAllTools` (test `test/architecture/no-factory-time-probe.test.ts`): the ping runs inside an event handler, never in the factory.

**Test pair:** `test/platform/subagent-bus.test.ts` exists for the current file; extend it. A double of `pi.events` with `emit` goes beside the existing one (concern-owned doubles are `*-fake.ts` in `test/platform/`, for example `test/platform/git-ops-fake.ts`).

### 2. The four start points

**2a. A typed skill and an alias** - `E/edge/skill-aliases.ts`. One path serves `/skill:` tokens and every alias (`invoke`, lines 197-224). The outcome goes through `inputResult` (lines 125-147):

```ts
// lines 131-139
switch (outcome.kind) {
  case "ok": {
    const result = finishedTransform(outcome.text, event);
    if (outcome.settings !== undefined) {
      record.expect(result.text, outcome.settings);
    }
    return result;
  }
  case "abort":
    reportAbort(outcome.message);
    return { action: "handled" };
  case "not-bridged":
    return { action: "continue" };
}
```

The fork branch goes before `record.expect`: D-RG6-04 says the main session gets neither setting from a fork. A waiting typed fork returns `{ action: "handled" }`, as the `abort` arm does (the precedent for a handled input that shows something). The `abort` arm reports through `reportAbort` (lines 178-185: `openNotificationRun` + `notifyUsageError`), the one sanctioned way to show text to the user from here. The handler is async and Pi awaits it, so `await runFork(...)` inside `invoke` holds the input chain.

The request carries `sessionId`, `cwd`, `projectTrusted`, `reloadCommand` (lines 206-216). The fork runner needs the same set plus `ctx.mode`. `ctx.mode` is already read in this file through `reloadCommandFor(ctx.mode, ctx)` (`shared/session-host.ts`).

**2b. A typed command** - `E/edge/command-invocation.ts`, `send` (lines 104-130):

```ts
// lines 124-129
const result = finishedTransform(outcome.text, event);
if (outcome.settings !== undefined) {
  record.expect(result.text, outcome.settings);
}
return result;
```

`refuse` (lines 93-100) is the handled-and-shown arm. The `send` outcome kind has `text` and `settings` (`E/orchestrators/command-invocation.ts:93-99`); the fork needs a `fork` member on that union, or the frontmatter, so the edge can build the plan.

**2c. A command the model starts** - `E/edge/command-tool.ts`, `run` (lines 135-163) is called from `execute: async (_id, params, _signal, _onUpdate, toolCtx) => run(params, toolCtx)` (line 181). The `_signal` parameter is the abort signal that R-Q2 wants as cancellation: it is currently ignored (underscore), so the fork branch must stop ignoring it. `callResult` (lines 92-109) shapes `{ content: [{type:"text",text}], details: { command } }` and `isError: true`; a fork result and a launch text use the same shape.

**2d. A skill the model reads** - `E/edge/skill-read.ts`, `registerSkillReadFill` (lines 47-109). `tool_result` returns `{ content: [{ type: "text", text: replaced }] }` to replace what the model sees (lines 87-90). `started` (lines 54-64) is the existing place that sees "this read starts a staged skill"; it calls `settingsOf(request)` = `stagedSkillSettings`, which returns only `RunSettings` and drops the frontmatter. A fork needs the `context`, `agent`, `background` keys from the same parse, so `stagedSkillSettings` (`E/orchestrators/skill-invocation.ts:499-518`) gets a sibling that returns the parsed frontmatter, or returns a plan. Keep one test of "does this read start a plugin skill": `stagedSkillName` (lines 394-399) and `trustedReadSkill` (lines 405-411).

**Excerpt to copy for every start point, the never-throw shell** (NFR-2), from `skill-read.ts:60-63`:

```ts
} catch (err) {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`a skill read start failed: ${kind}`, "run-settings");
}
```

**Order of handlers.** Pi runs `input` handlers in registration order. `index.ts:236-240` registers the hooks bridge first (it runs `UserPromptSubmit` and `UserPromptExpansion`), then `registerSkillAliases` (line 445), `registerCommandInvocation` (line 448), `registerSkillReadFill` (line 453), `registerCommandTool` (line 455), `registerRunSettings` (line 461). The fork code sits in the existing handlers, so the hooks have already run when it waits (Pattern 3 of the research).

**Tests:** `test/edge/skill-aliases.test.ts`, `test/edge/command-invocation.test.ts`, `test/edge/command-tool.test.ts`, `test/edge/skill-read.test.ts` exist; each takes the ports as defaulted parameters (`invokeSkill`, `invoke`, `ports`, `fill`, `home`, `settingsOf`), so a new fork runner port follows the same style: a defaulted last parameter, `index.ts` passes the real one.

### 3. The task text: what the orchestrators return today

`E/orchestrators/skill-invocation.ts` `fillSkill` (lines 207-248) builds the typed text as Pi's own skill block, not as Claude Code's fork task:

```ts
// lines 187-193
function skillBlock(skill: BridgedSkill, body: string): string {
  return (
    `<skill name="${skill.name}" location="${skill.location}">\n` +
    `References are relative to ${skill.baseDir}.\n\n${body}\n</skill>`
  );
}
```

The fork task is `Base directory for this skill: <dir>\n\n<filled body>` (D-RG6-01), so `fillSkill` needs a second return that holds the filled body and `skill.baseDir` apart from `skillBlock`. The fill itself (substitution, `!` commands, mention attachments, lines 213-242) is the one to reuse ("filled in as for an inline run"). `invocationVariables` (lines 169-185) gives `CLAUDE_SESSION_ID: request.sessionId`; D-RG6-01 asks for the main session's id, which is the same value. `parsed.frontmatter` is in hand at line 214, so the `context`, `agent`, `background` keys are read where `runSettingsOf(parsed.frontmatter)` is called (line 246). For the command side, `E/orchestrators/command-invocation.ts:259-264` (`kind: "send"`, `settings: runSettingsOf(file.frontmatter)`) and `:371-378` (`expandStagedCommand`) are the two matching sites.

`E/domain/run-settings.ts` is the analog for the pure plan: it reads only the frontmatter's own keys.

```ts
// lines 44-53
export function runSettingsOf(frontmatter: Readonly<Record<string, unknown>>): RunSettings | undefined {
  const effort = Object.hasOwn(frontmatter, "effort") ? parseSkillEffort(frontmatter.effort) : undefined;
  const limits = Object.hasOwn(frontmatter, "disallowed-tools") ? [...new Set(toolListEntries(frontmatter["disallowed-tools"]))] : [];
  return effort === undefined && limits.length === 0 ? undefined : { effort, limits };
}
```

Copy: `Object.hasOwn` (never the prototype), "a value that does not parse gives no setting", and `effortWord` + `parseSkillEffort` (lines 21-38) as the one table for the fork's `thinking` (R5, D-RG6-04). `context: fork` is the exact string only; `background` false is `false`, `"false"`, `no`.

**Domain zone rule:** `domain/` imports only `shared/` and `platform/` (`.fallowrc.json` zone `domain`; ESLint BLOCK C zone with the message "domain/ MUST NOT import upward"). So `fork-plan.ts` takes the installed plugin agents as an argument (a set of names) and does no lookup.

### 4. The run record and the limit judge, as built, and what a child-only entry can import

**Run record** - `E/orchestrators/run-settings/run-record.ts` (278 lines). Its interface (lines 59-93) is `expect`, `messageStarted`, `start`, `settle`, `inputArrived`, `runStarting`, `modelSelected`, `limits`, `agentLimitLost`, `sessionStarted`. A fork calls none of `expect`/`start` (D-RG6-04, "Anti-Patterns": "Calling `record.expect` or `record.start` for a fork"). The record is the analog for the fork runner's shape: closure state behind injected ports, listeners "declared as properties so callers pass them by reference" (`createRunRecord(pi: Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel">, ...)`, line 119-120). Copy the `Pick<ExtensionAPI, ...>` narrowing so a test passes a three-method double.

**Child limits** - `E/orchestrators/run-settings/child-limits.ts` (97 lines) is the analog for the fork's launch data and for fail-closed reads.

```ts
// lines 26-30, 77-97
export type ChildLimits =
  | { readonly kind: "none" }
  | { readonly kind: "rules"; readonly rules: readonly string[] }
  | { readonly kind: "unreadable" };
// readChildLimits(env): tooLarge(text) -> unreadable; JSON.parse failure -> unreadable;
// RULES_VALIDATOR.Check fails -> unreadable; [] -> none
```

Copy for `fork-launch.ts`: the typebox `Compile` validator, "a debug line names the failure class of an unreadable value, never the value", and the `unreadable` third arm so the child fails closed (R11 of Phase 5). The size cap there is 65,536 bytes (line 22); the `extensionBindings` cap is 16 KiB of canonical JSON, a new constant, and an over-cap launch fails with a message (R4).

**The judge** - `E/orchestrators/run-settings/tool-limits.ts` (815 lines). Signature (lines 747-757):

```ts
export function createToolLimitJudge(
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands">,
  pluginNames: Pick<PluginNamesCache, "get">,
  inherited: ChildLimits,
  { view = createHookToolView(pi), home = homedir }: { readonly view?: HookToolView; readonly home?: () => string } = {},
): ToolLimitJudge
```

`ToolLimitJudge` (lines 115-141) is `early(event, ctx, rules)`, `late(event, ctx, rules, agentLimitLost)`, `inheritsLimits()`. The child entry of a waiting fork calls `early` and `late` with the fork's rules as the `rules` argument. Do not pass them as `inherited`: `inherited` rules without a specifier are refused with `disabledInChild` (lines 430-436: "`... is disabled for this session, in subagents as well as here.`"), the text of a child that inherits a limit. A fork's own `disallowed-tools` get the main texts (`noSuchTool`, `Permission to use X has been denied.`, `PATH_DENIED`), which is what the research and `06-UPSTREAM-PROBE.md:58` expect ("the 05 probe (section 2) for the refusal text"). Pass `{ kind: "none" }` as `inherited`.

**What the judge's module graph pulls in (the answer to "without the hooks runtime"):** the imports (lines 62-113) are `bridges/hooks/if-field/index.ts`, `bridges/hooks/mcp-tool-view.ts` (`createHookToolView`, `SUBAGENT_LAUNCH_TOOL_NAME`), `domain/components/*`, `domain/mcp-implementation.ts`, `shared/debug-log.ts`, `orchestrators/command-invocation.ts` (for `RUN_PLUGIN_COMMAND_TOOL`) and `orchestrators/skill-invocation.ts` (for `skillReadPath`, `stagedSkillName`), and the types `PluginNamesCache` and `ChildLimits`. None imports `createHooksRuntime`, `routing-state.ts`, the hooks `event-router.ts`, or `index.ts`. So a child entry can build the judge with no hooks runtime. It does load, transitively, `platform/prompt-shell.ts`, `orchestrators/mention-attachments.ts`, `domain/context-injection.ts` and `platform/pi-api.ts` (which imports `createReadTool` from the Pi package), because `skill-invocation.ts` and `command-invocation.ts` carry them. Those modules read nothing at load time, so the import is correct but heavy; a plan can lift `RUN_PLUGIN_COMMAND_TOOL` and `skillReadPath` into a small leaf to slim the entry (the same kind of lift that 05-01 did for `tool-list.ts`).

What the entry must construct itself (the factory in `index.ts` does it for the main session, lines 152-167):

```ts
const child = isSubagentChild(process.env);
const inheritedLimits = child ? readChildLimits(process.env) : { kind: "none" as const };
const pluginNames = createPluginNamesCache(pi, loadPluginNames);
const toolLimitJudge = createToolLimitJudge(pi, pluginNames, inheritedLimits);
```

For the entry: `createPluginNamesCache(pi, loadPluginNames)` (from `orchestrators/skill-alias-state.ts`) and `createToolLimitJudge(pi, pluginNames, { kind: "none" })`. Creating the judge calls nothing on `pi`.

**The `tool_call` wrapper the entry needs** - `toolLimitHandler` in `E/edge/run-settings.ts:53-78` is private. It returns early when there is nothing to judge, and it turns a judge that throws into a refusal (a limit must not fail open):

```ts
// lines 62-77
return async (event, ctx) => {
  const rules = record.limits();
  if (rules.length === 0 && !judge.inheritsLimits()) { return undefined; }
  try {
    return await decide(event, ctx, rules);
  } catch (err) {
    logJudgeFailure(event.toolName, err);
    return { block: true, reason: `Permission to use ${mapPiToClaudeToolName(event.toolName)} has been denied.` };
  }
};
```

It is bound to a `RunRecord` (`record.limits()`), which the child entry does not have. The entry needs its own wrapper with the same shape, rules read from the registry. Either export a record-free variant from `edge/run-settings.ts` (the entry zone may import `edge`) or write the five lines again; fallow `dupes` fails on every clone group, so export and reuse.

**Both handlers.** In the main session the early handler runs before the hooks bridge and the late one after (`registerRunSettingsEarly` lines 94-118, `registerRunSettings` lines 136-183). In the child there is no hooks bridge, so the entry registers both `judge.early` and `judge.late` on one `tool_call` handler, early first, as the order of the main session.

**Tests:** `test/orchestrators/run-settings/tool-limits.test.ts`, `test/edge/run-settings.test.ts`, `test/orchestrators/run-settings/child-limits.test.ts`.

### 5. Process-wide state: `globalThis`

**No analog in the extension.** `git grep globalThis d1413ebe -- extensions` finds nothing; the hits are `features/lib/github-redirect/extension.ts:277` (`globalThis.fetch = ...`, a harness) and test mocks of `setTimeout`. `Symbol.for` has no hit outside docs. The closest module-level process state is the hooks runtime (`bridges/hooks/runtime.ts`, `createHooksRuntime`) and `shared/completion-cache.ts`, both closures created by the factory, not by a global. The research's registry (`globalThis[Symbol.for("pi-claude-marketplace.fork-launch.v1")]` holding a `Map<string, ForkLaunch>`) is therefore new ground. Rules it must meet:

- Pi loads each extension with `moduleCache: false`, so a module-level `Map` is a new instance in each child; only `globalThis` is shared with the delegation child (research, `[PROBE bind2]`).
- `test/architecture/no-test-only-production-surface.test.ts` forbids a `__`-prefixed declared member that lets a test swap collaborators. The registry accessor takes the global object as a defaulted parameter (`target: object = globalThis`), the way `readChildLimits(env)` takes `env`, instead of exposing a `__reset`.
- `test/architecture/child-environment.test.ts` and `isolated-pi-home.test.ts` guard the test environment; a unit test that sets the global must restore it (use `restoreEnvironmentAfter` style helpers in `test/platform/process-environment.ts`, or `t.after`).
- Validate on read (typebox, as `RULES_VALIDATOR`), delete the entry in a `finally` (Pitfall 10), and make an absent or invalid entry fail closed in the child.

### 6. A second extension entry (`package.json`, `.fallowrc.json`)

**Analog for the loader contract:** `E/index.ts:117-118` (the one accepted default export):

```ts
// fallow-ignore-next-line unused-export -- package.json `pi.extensions` loads this default.
export default async function claudeMarketplaceExtension(pi: ExtensionAPI): Promise<void> {
```

`package.json` lines 80-85: `"pi": { "extensions": ["./extensions/pi-claude-marketplace/index.ts"], ... }`. The child entry must not be added here (research, Pattern 9: Pi would load it in every main session). `package.json` `files` (line 45, `extensions/pi-claude-marketplace/**`) already ships it.

**Fallow** (`.fallowrc.json`):

- `"entry": ["extensions/pi-claude-marketplace/index.ts"]` is the one entry, with `production.deadCode: true`. A file that nothing imports and that is no entry is `unused-file`. The child entry is found by `import.meta.url` at run time, so no import reaches it. Add it to `entry` (the convention text in CONVENTIONS.md: "`fallow-ignore-file unused-file` on a standalone script that someone runs" is for scripts; a loader-read default export carries `fallow-ignore-next-line unused-export -- <reason>` as in `index.ts`). `includeEntryExports: true` is set.
- `boundaries.coverage.requireAllFiles: true` with `allowUnmatched` only `eslint.config.js`, `scripts/**`, `test/**`, `features/**`. A new file at `E/fork-child.ts` matches no zone today (the `entry` zone lists `index.ts` alone), so the boundary check reports it. Put the file in a zone: either extend the `entry` zone's `patterns`, or add a zone `child-entry`. Its `allow` list must hold every zone it imports: the `entry` rule today allows `edge, orchestrators, bridges-hooks, persistence, platform, shared` and not `domain`, so a child entry that imports `domain/` directly needs `domain` added, or imports only through orchestrators.
- Rule pack `rule-packs/architecture.json`: `notify-chokepoint` (no `*.ui.notify`, only `shared/notification-dispatch.ts`), `pi-peer-chokepoint` (the Pi package only through `platform/pi-api.ts`), `no-console`, `no-stdio`, `child-process-chokepoint`, `no-network-modules`, `fetch-chokepoint`. A new file is under all of them with no exemption; the child entry gets Pi types from `platform/pi-api.ts` and writes no output.
- Complexity: `maxCognitive: 15` in both ESLint (`sonarjs/cognitive-complexity`) and fallow, `maxCyclomatic: 20`; no `thresholdOverrides` entry exists. `no-await-in-loop` is an error under `extensions/**`.

**ESLint** (`eslint.config.js`): BLOCK C `IMPORT_DIRECTION_ZONES` (lines 189-305) restricts targets `edge`, `orchestrators`, `bridges`, `domain`, `transaction`, `persistence`, `platform`, `shared`. The RMV-07 zone has the target `./extensions/pi-claude-marketplace/{*.ts,!(orchestrators)/**,orchestrators/{*.ts,!(reset)/**}}`, which includes root-level `*.ts`, so the child entry may not import `orchestrators/reset/legacy`; it has no reason to. A root-level file is otherwise not a BLOCK C target, so ESLint lets it import any layer; fallow zones are the stricter gate. BLOCK F (default-deny network, lines 611-623) lints every module under `orchestrators/` and `domain/` outside `NETWORK_SEAMS`: no import of `platform/git`, and no identifier `gitOps`, `DEFAULT_GIT_OPS`, `DEFAULT_GITHUB_SSH_OPS`, `refreshCloneBySwap`, or the hosted-catalog names. The fork modules touch pi-subagents through `platform/subagent-bus.ts` only, name no git surface, and so stay outside `NETWORK_SEAMS`. `orchestrators/fork/` is covered by BLOCK F from its first commit.

### 7. Messages a run adds to the session; notices

**`pi.sendMessage` with no turn** (the only precedent kind; the fork result is a new custom type):

```ts
// bridges/hooks/dispatch.ts:938-948 (sendToolContext)
pi.sendMessage(
  { customType: TOOL_CONTEXT_CUSTOM_TYPE, content: `${label} hook additional context: ${context}`, display: false },
  { triggerTurn: false },
);
```

```ts
// bridges/hooks/async-rewake/registry.ts:801-815: the throw guard around it
try { pi.sendMessage({ customType: REWAKE_CUSTOM_TYPE, content, display: false, details: {...} }, { triggerTurn: true, deliverAs: "steer" }); }
catch (err) { hookDebugLog(`async-rewake: sendMessage threw (${entry.pluginId}): ${errorMessage(err)}`); }
```

Copy the `{ triggerTurn: false }` option and the `try/catch + hookDebugLog` guard (a reload during a save makes `pi` stale and `sendMessage` throws, `registry.ts:684`). Every existing message has `display: false`; the fork result is `display: true`, which has no analog. `pi.registerMessageRenderer` is declared in Pi (`types.d.ts:1301`) and used nowhere in `extensions/`, so the renderer has no analog; `registerMessageRenderer` must be called from the factory path (not from a handler), as `pi.registerTool` is in `edge/command-tool.ts:176`. `ctx.ui.onTerminalInput`, `setStatus`, `setWorkingMessage` exist in Pi's context type (`types.d.ts:99-103`) and have no caller in `extensions/`.

**Notices to the user** go through `shared/notification-dispatch.ts`. The nearest raw-text kind is the hook notice:

```ts
// shared/notification-dispatch.ts:492-504
export function notifyHookNotice(ctx: NotificationContext, run: NotificationRun, text: string): void {
  const notice = terminalSafeHookNotice(text);
  if (notice.length === 0) { return; }
  emitHookSurface(ctx, run, { kind: "hook-notice", text: notice });
}
```

and the open run (`bridges/hooks/subagent-start.ts:62-68`): `const run = openNotificationRun(pi, { kind: "hook" }); ... notifyHookNotice(ctx, run, text)`. `notifyDiagnostic(ctx, run, header, lines)` (line 391) is the warning-list surface. A fork notice ("runs inline: pi-subagents is not loaded", "inside a child", "started in the background") is a new raw kind, or reuses `diagnostic`; a new kind must be enrolled in the closed notification vocabulary (`notification-types.ts`) and passes `test/architecture/notify-closed-set-locks.test.ts`, `notify-producer-wire-coverage.test.ts`, `wire-schema.test.ts` (regenerated by `scripts/generate-wire-schema.mjs`), `json-output-docs.test.ts` (`docs/json-output.md`), and `background-update-notice.test.ts`-style catalog locks (`docs/output-catalog.md`). The print-mode result in R7 goes out on that same path; nothing writes to stdout (`no-stdio`).

### 8. The dropped-fields warning and the pi-subagents marker

**Warning** - `E/domain/invocation-frontmatter.ts` (41 lines):

```ts
// lines 7-24 (the list), 35-41 (the line)
const UNHONORED_FIELDS: readonly string[] = Object.freeze(["disallowed-tools","model","effort","agent","context","background","hooks","paths"]);
export function droppedInvocationFieldsWarning(sourceName: string, frontmatter: Readonly<Record<string, unknown>>): string | undefined {
  const dropped = Object.keys(frontmatter).filter((field) => UNHONORED_FIELDS.includes(field));
  return dropped.length === 0 ? undefined : `[${sourceName}] dropped fields: ${dropped.join(", ")}`;
}
```

Callers: `bridges/skills/stage.ts:332` (`droppedFields = droppedInvocationFieldsWarning(skill.sourceName, parsed.frontmatter)`, pushed at `:490-491`) and `bridges/commands/staged-command.ts:306-309` (collected at `bridges/commands/stage.ts:223-224`). The line reaches the user through the stage result's `warnings`; no `orchestrators/` or `persistence/` module reads `droppedFields` for the skills and commands, so `info` shows no such line from this function (the only persisted `droppedFields` is the agents index row, `persistence/agents-index-schema.ts:57`). 05-07 turns this into `invocationFieldWarnings` and removes `disallowed-tools` and `effort`; Phase 6 removes `agent`, `context`, `background` from what is left and adds the `context` value line (research Pattern 8). Pinned in `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`, `features/slash-command/manifest-forms.feature`, `features/plugin/staging-warnings.feature`, `test/bridges/skills/stage.test.ts`, `test/bridges/commands/stage.test.ts`, `test/bridges/commands/staged-command.test.ts`, `test/domain/invocation-frontmatter.test.ts`, `test/orchestrators/marketplace/add.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts` (14 files name the text, from `git grep -c`).

**Marker** - `E/domain/components/hooks/pi-subagents-need.ts:50-61`:

```ts
export function needsPiSubagents(agentCount: number, entries: readonly {...}[] | undefined): boolean {
  return agentCount > 0 || hookEntriesNeedPiSubagents(entries ?? []);
}
```

11 call sites, found by `git grep needsPiSubagents d1413ebe -- extensions`: `enable-disable.ts:536,1124`, `info.ts:3648`, `install-cascade.ts:1269`, `install-flow-ledger.ts:459`, `install-flow-results.ts:386,401,1081`, `install-outcome.ts:1825`, `list-installed-row.ts:67`, `update-swap.ts:1714`. A call that has the record passes `record.resources.agents.length, record.hookEntries`; `info.ts:3648` passes `plugin.components.agents?.length, plugin.components.hooks`; a call at stage time passes the `summary`. The third argument must come from the same three places, so it needs a source in each. A record field is the research's choice; the analog for an optional, additive record field (no `schemaVersion` bump, no generation change) is `E/persistence/state-io.ts:96-125`:

```ts
// lines 96-108
// D-77-02 / PURL-09: ... OPTIONAL and additive -- NO schemaVersion bump ... a record without it loads unchanged.
resolvedSha: Type.Optional(Type.String()),
// GV-01: ... OPTIONAL and additive -- NO schemaVersion bump (the resolvedSha precedent).
resolvedVersion: Type.Optional(Type.String()),
// D-100-01 / ENBL-10: ... REQUIRED (GEN-05) ...
hookEntries: Type.Array(PERSISTED_HOOK_ENTRY_SCHEMA),
```

Note `hookEntries` is REQUIRED (GEN-05) and a record without it fails validation; the fork field must be `Type.Optional(...)` like `resolvedSha`, or it forces a generation change and a `reset` (GEN-01). The `closed-set-enrollment` and `soft-dep-marker-policy` tests in `test/architecture/` pin the marker set and the statuses that carry it; the marker for forks reuses `{requires pi-subagents}`, so no new `Dependency` member appears.

### 9. The generated agent files, the source of a plugin agent's fork

**Analog:** `E/bridges/agents/frontmatter.ts`, `emitGeneratedAgentFrontmatter` (lines 405-470), which writes the frontmatter lines `name`, `description`, `aliases`, `model`, `tools`, `excludeTools`, `allowNestedSubagents`, `thinking`, `skills` with `skillPath: ../pi-claude-marketplace/resources/skills`, `systemPromptMode: replace`, `inheritProjectContext: true`, `inheritSkills`, `advertise: true`, `async`, then `provenance`. The tools in that file are in the grant form of the active MCP implementation, and the index row stores both (`persistence/agents-index-schema.ts:39-62`: `mcpImplementation` and `mcpForms.{adapter,builtin}.{frontmatter,warnings,droppedTools}`).

The reader of that file already exists: `E/bridges/agents/grant-rewrite.ts` reads the index with `loadAgentsIndex(loc)` (`persistence/agents-index-io.ts:162`), checks containment (`target inside <scopeRoot>/agents/ and named <generatedName>.md`, invariant 3 in its header), and reads the file text. It keeps the stored block byte for byte at the start of the file. A fork of `agent: <plugin>:<agent>` needs the same row lookup (`generatedName`, `targetPath`) and then Pi's `parseFrontmatter` (`platform/pi-api.ts`) for the fields and the body, as `skill-invocation.ts:300` does with `parseFrontmatter(await dependencies.readFile(skill.location))`. The orchestrator may import `bridges/agents` and `persistence` (fallow `orchestrators` zone allows both); `edge` may not, so the lookup lives behind the fork runner.

`domain/fork-agent.ts` takes the parsed fields as data (it is a pure domain function); its field list is the accepted-field list in research Pattern 4 (a key outside it fails registration with `Runtime agent definition has unknown fields`), so `advertise`, `provenance`, `name`, `aliases` are left out (Pattern 10 table). Two dependencies for it: `skillPath` is relative in the file, absolute in a runtime definition (assumption in the research); `thinking` is replaced by the skill's effort when present.

`bridges/agents/convert.ts` owns the tool and model conversion (`mapEffort`, `MODEL_MAP`, `listedToolNames`); `Explore` and `Plan` need `tools: read, grep, find, ls, bash` in Pi's names, which `domain/components/hook-tool-names.ts` (`CLAUDE_TO_PI_TOOL_NAMES`, `mapPiToClaudeToolName`) can name. `listedToolNames` is the one barrel export of `bridges/agents/index.ts:20`.

### 10. Hooks around a delegation, and the main `Stop`

`SubagentStart`: `E/bridges/hooks/subagent-start.ts:79-112`, `runSubagentStart(runtime, pi, ctx, executor, { agentId, agentType })`. It returns the `additionalContext` strings and shows the exit-2 and failure notices. `SubagentStop`: the closure `stop(child, finalOutput, toolCallId, ctx)` inside `createSubagentLifecycle` (`subagent-lifecycle.ts:459-505`), which builds `StopLane` and `SubagentStopEvent`:

```ts
const lane: StopLane = { event: "SubagentStop", agentId: child.agentId, agentType: child.agentType, agentTranscriptPath: child.sessionFile };
const event: SubagentStopEvent = {
  agent_id: child.agentId, agent_type: child.agentType, stop_hook_active: false,
  agent_transcript_path: child.sessionFile,
  ...(finalOutput === undefined ? {} : { last_assistant_message: finalOutput }),
};
const outcomes = await collectBucketOutcomes(runtime, bucket, event, ctx, pi, laneFires(lane), executor);
```

`StopFailure`: `runStopFailureEvent(event, runtime, capturedGeneration, ctx, pi, executor)` (`settle.ts:671-723`), called from `fail` (`subagent-lifecycle.ts:738-757`) with `{ error: classifyStopFailure(errorText, "error"), last_assistant_message, agent_id, agent_type }`.

Two of the three are exported (`runSubagentStart`, `runStopFailureEvent`); `stop` is a closure and `SubagentStopEvent` needs `agent_transcript_path`, which a delegation response does not carry (`agent_transcript_path` is optional in `payloads/subagent-stop.ts`, so leaving it out is allowed). The fork runner gets the three through functions that `index.ts` injects, because `edge/` cannot import `bridges/` and the orchestrator may. The precedent is `readMcpServerNames: recordedMcpServerNames` (`index.ts:171-175`) and `isBackgroundRun: subagentBus.isBackgroundRun` (`index.ts:239`): a function from one layer passed into the other at the composition root. `bridges/hooks/index.ts` is the barrel and exports only `createHooksHydration`, `createHooksRouting`, `createHooksRuntime`, `readHooksJson`, `removeHookConfig`, `writeHookConfig` and types; a new observer export is a new line there.

**The Claude agent name inside a runner child.** `bridges/hooks/runtime.ts:54-75, 623-650` (`captureChildIdentity`) takes the child's `agentType` from the leading `<active_agent name="..."/>` section (`ACTIVE_AGENT_PREFIX`, line 54; `parseIdentitySection`, lines 62-76), under `isSubagentChild(process.env)`. With a per-fork runtime agent that name is the per-fork name (for example `pcm-fk-...`), so the runner child must replace it with the Claude name that the bindings carry (research Pattern 6). The seam is `captureChildIdentity`; it currently takes `(event, sessionId)` and has no input for an override, so it gains one, or a set-once value on the runtime that the factory fills from the bindings.

**Main `Stop` after a waiting typed fork (R8).** No exported entry exists. `beforeSettleHandlerFor(runtime, capturedGeneration, pi, executor)` (`settle.ts:208-250`) reads its ending from `runtime.takeStopEnding()` and its `event.entries` from Pi's `agent_before_settle` event, then calls `runStopBoundary` (private, lines 256-270), which opens the boundary, runs `runStopBucket` (line 571), and closes it. `stopBlockDraft` (line 275) builds the hidden `claude-hook-stop-block` entry. A fork that wants `Stop` with its result as `last_assistant_message` has no run, hence no `agent_before_settle` event. Reaching it without a rewrite of `settle.ts` is not possible at `d1413ebe`: it needs either a runtime method that sets the stop ending and an exported function that runs `runStopBoundary` and returns the continuation, or a synthetic `AgentBeforeSettleEvent`. R8 says the planner states it when a rewrite is found; this is that finding. `StopLane` (`settle.ts:96-107`) already has the `Stop` arm.

### 11. Cucumber harness for real children

**Analog:** `features/lib/real-subagent-child.ts` (1,540 lines; its header, lines 1-59, is the contract) and its steps `features/step_definitions/plugin/subagent-hooks.steps.ts`, scenarios `features/plugin/subagent-child.feature`. The fixture builds a HOME, a Pi agent directory, a trusted project, and a local marketplace with one plugin `demo`; a main Pi in RPC mode loads the real extension, pi-subagents, and the MCP implementation from the optional-peer cache at the suite version (`resolveCompanion`, `features/lib/companions.ts:118`); a scripted OpenAI-compatible provider on loopback answers by marker.

Pieces to copy:

- A launching skill written as a plugin skill with limits (`real-subagent-child.ts:529-542`):

```ts
function launchingSkillName(name: string): string { return `launch-${name}`; }
function launchingSkillText(name: string, limits: string): string {
  const lines = [`name: ${launchingSkillName(name)}`, "description: Launches the agent its arguments name.", `disallowed-tools: ${limits}`];
  return `---\n${lines.join("\n")}\n---\n\nLaunch the agent the arguments name.\n`;
}
```

A fork skill is the same shape with `context: fork` and `background: false` in `lines`. The agent file writer is `agentText` (lines 519-526).

- `launchChild` (lines 1057-1096): prompts the main Pi, finds the `tool_execution_end` record of `subagent`, reads `details.asyncDir` or `details.results[0].sessionFile`, calls `settleMainPi(run, child.mode === "background" ? NOTICE_QUIET_MS : QUIET_MS)`, and reads the provider's requests for the child's task marker. It assumes the main model calls the `subagent` tool. A fork has no such call: the typed line starts the fork, and the observation is the provider's requests (`requests.filter(({ marker }) => marker === taskMarker(agent))`) plus the main Pi's records. The new observation type and `runRealFork` function sit beside `runRealSubagentChild` (line 1128).

- The harness variable for the background child's inherited limits: `RpcProfileEnvironment.PI_SUBAGENT_CHILD` and `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` in `features/lib/pi-rpc.ts:160-185` (`OPTIONAL_PROFILE_VARIABLES`), `usePiWithProfile({ companions: [], subagentChild: true })` in `features/step_definitions/companion.steps.ts:151-166`. A scenario for "a fork inside a child runs inline with a notice" copies the step "pi runs with the scripted model as a pi-subagents background child" (line 152). A new variable for the bindings (`PI_SUBAGENT_EXTENSION_BINDINGS`) needs an entry in both lists and in `features/lib/child-environment.ts` (`hostVariables`, guarded by `test/architecture/child-environment.test.ts`).

- The scripted model: `features/lib/scripted-model/extension.ts` reads its script from the harness directory by call count and logs every call whole; "a child agent's Pi, which shares the sandbox home, plays the same script". A waiting fork's child runs in the main Pi's process on the same provider, so a scenario that proves "the main model gets no call" counts the log lines before and after the typed line. `features/step_definitions/model.steps.ts:506` ("the model receives these calls:") and `:593` are the assertions to reuse.

- `features/lib/upstream/subagents.ts` is the home for pi-subagents text that a scenario reads, "reduced to the facts this extension owns", with a reader that throws on a text it cannot read. The child's first user text (`Task: Base directory for this skill: ...`) and the completion notice wording belong here, not in a feature file.

The suite is run in two profiles (`adapter` and `builtin`) and CI shards (`behavioral-shard-coverage.test.ts` in `test/architecture/` checks that each feature directory is in a shard), so a new feature directory must be added to the shard lists. `scripts/check-features.mjs` (`npm run check:features`) lints feature files. The cucumber skill rules apply (`.agents/skills/cucumber/SKILL.md`): a visible `/claude:plugin` behavior ships with a scenario that fails without the change.

### 12. Docs and records

`docs/skills-commands-compatibility.md`: line 92 states the dropped list and line 139 is the table row (`| disallowed-tools, model, effort, agent, context, background, hooks, paths | ... | dropped, with one install warning ...`), citing `features/skill/frontmatter.feature:12,34`, `features/slash-command/frontmatter.feature:6,31`, `features/slash-command/manifest-forms.feature:699`. `docs/hooks-compatibility.md:81` and `:426` carry SAGAP-01 and its recorded reason ("no signal of its own") that R6 calls wrong; `:383` and `:390` say the foreground observer has no effect on the child. `docs/env-vars.md` gains the row for what the bindings carry only if a variable of ours is added (none is, under R4). `docs/research/claude-forked-skills.md` is a copy of `06-UPSTREAM-PROBE.md` with the versions and the date (CONTEXT: "One plan task copies it"); the existing neighbors are `docs/research/claude-subagent-hooks.md` and `docs/research/claude-skill-run-settings.md` (Phase 5). `docs/output-catalog.md` and `docs/json-output.md` follow a new notice kind.

## Shared Patterns

### Never throw past a Pi event (NFR-2) and log through `hookDebugLog`
**Source:** `E/edge/run-settings.ts:29-39`, `E/edge/skill-read.ts:60-63`
**Apply to:** every handler and every bus callback of the fork code
```ts
function logFailure(event: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`${event} failed: ${kind}`, "run-settings");
}
```
The debug line names the failure class and never the text, since the text may hold a credential or a path.

### Fail closed
**Source:** `E/orchestrators/run-settings/child-limits.ts:59-97` and `E/edge/run-settings.ts:62-77`
**Apply to:** the child entry, the launch registry, the bindings reader, the registration (R11): an unreadable value, a missing launch, a refused registration, and a judge that throws each refuse; none runs the fork without its limits or under another agent.

### Dependency injection with a production default
**Source:** `E/edge/skill-read.ts:47-53` (defaulted `fill`, `home`, `settingsOf`), `E/edge/skill-aliases.ts:167-175` (`names`, `invokeSkill`, `createInvocationId`), `createToolLimitJudge`'s `{ view, home }`
**Apply to:** `registerSkillAliases`, `registerCommandInvocation`, `registerCommandTool`, `registerSkillReadFill` (a defaulted `fork` runner), and the fork runner (bus client, clock, id source). No `_setXForTest` seam (CONVENTIONS.md; `no-test-only-production-surface.test.ts`).

### Decision IDs in comments and test titles
**Source:** `E/orchestrators/run-settings/child-limits.ts:3-11` header. Cite D-RG6-01 to D-RG6-07, R1 to R12 as `D-RG6-0N`, FMRUN-04, HTYP-08, SAGAP-NN; never `Phase 6`, `Plan 06-0N`, `Pitfall N` (CONVENTIONS.md; memory "Source comment cleanup policy"). Comments only for a non-obvious why.

### Output goes through the notification chokepoint
**Source:** `E/shared/notification-dispatch.ts:492` (`notifyHookNotice`), `E/edge/skill-aliases.ts:178-185` (`reportAbort`)
**Apply to:** every notice and the print-mode result. No `ctx.ui.notify`, `console`, or `process.stdout` outside the sanctioned files.

### Tests: one pair per source, 100% direct coverage
`scripts/check-corresponding-tests.mjs` requires `test/<path>.test.ts` for every `E/<path>.ts` (`expectedTestPath`: the path under the production root with `.test.ts`), including a root file: `E/fork-child.ts` needs `test/fork-child.test.ts`. `nonCorrespondingRoots` are `architecture`, `e2e`, `integration`. Each pair is run alone with coverage and must reach 100% lines, functions, and branches of its own source (`npm run test:coverage:direct:all`). A test name cites the decision (`D-RG6-02: ...`).

## No Analog Found

| File or concern | Role | Data Flow | Reason |
|---|---|---|---|
| `emit` on `pi.events` (ping, request, cancel, spawn, register agent) | platform | request-response | `git grep 'events\.emit\|\.emit('` finds nothing in `extensions/`; `PiEventSource` is subscribe-only |
| `globalThis` registry of a launch | orchestrator | transform | no process-wide state in `extensions/` (only `features/lib/github-redirect/extension.ts`) |
| `E/fork-child.ts`, an entry that is not in `pi.extensions` | extension entry | event-driven | `index.ts` is the only entry |
| `pi.registerMessageRenderer`, a `display: true` custom message | edge | event-driven | every `sendMessage` caller uses `display: false` |
| `E/edge/fork-wait-ui.ts` (`ctx.ui.onTerminalInput`, `setStatus`) | edge | event-driven | no caller of either in `extensions/` |
| runtime agent register and dispose | platform | request-response | `agents/*.md` files are the only agent surface today |
| a `pi-subagents` delegation request that an `input` handler awaits | orchestrator | request-response | no code awaits another extension's answer |

For these the planner uses `06-RESEARCH.md` (Patterns 3, 4, 5, 9, Code Examples 1 to 4) and the probe records.

## Where the code differs from what 06-CONTEXT.md or 06-RESEARCH.md expects

1. **A root-level `fork-child.ts` has no zone.** `.fallowrc.json` `boundaries.coverage.requireAllFiles` is true, the `entry` zone lists only `index.ts`, and the `entry` rule's `allow` has no `domain`. The research says "a fallow entry" and "a boundary zone that may import the judge"; both edits are real work (an `entry` item, a zone or a widened `entry` zone, and a `test/fork-child.test.ts` pair).
2. **`PiEventSource` cannot emit.** The research says the client grows "from 63 lines to a few hundred". The type that carries `pi.events` into `platform/` is `on` only (`pi-api.ts:300-302`, "used only to subscribe"), so the type changes too.
3. **The judge's refusal-on-throw wrapper is private to a record.** `toolLimitHandler` (`edge/run-settings.ts:53`) reads `record.limits()`. The research says the entry "runs Phase 5's judge" and fails closed; the wrapper must be exported in a record-free form or copied.
4. **`inherited` and `rules` give different texts.** Passing a fork's limits as the judge's `inherited` argument would give Claude Code's "disabled for this session, in subagents as well as here" text for rules without a specifier. The probe expects the main session's text. Pass them as `rules`, with `{ kind: "none" }` inherited.
5. **The typed skill text is a `<skill>` block, not the fork task.** `fillSkill` returns `skillBlock(...)` with `References are relative to <dir>.`; D-RG6-01 asks for `Base directory for this skill: <dir>` and a blank line. The outcome types (`SkillInvocationOutcome` `ok`, `CommandInvocationOutcome` `send`) carry no frontmatter, so no start point can read `context`, `agent`, `background` today. `stagedSkillSettings` returns `RunSettings` only.
6. **The `Stop` entry the research hopes for does not exist.** `runStopBoundary` is private and `beforeSettleHandlerFor` reads its ending from runtime state and its entries from a Pi event. R8 ("if the settle code gives an entry without a rewrite") resolves to: it does not, at `d1413ebe`. The `SubagentStop` run is a closure (`stop` inside `createSubagentLifecycle`), not an export, so the fork runner needs a new export or a copy (fallow `dupes` fails on a copy).
7. **`captureChildIdentity` has no override input.** The research (Pattern 6) says the factory "gives the hooks bridge the Claude agent name"; the only reader of the child's agent name is the `<active_agent>` parse in `bridges/hooks/runtime.ts:623-650`, which takes `(event, sessionId)`.
8. **Nothing reads `PI_SUBAGENT_EXTENSION_BINDINGS`.** The runner-child side of R4 is entirely new; `platform/subagent-child.ts` reads only `PI_SUBAGENT_CHILD` and `PI_SUBAGENT_PARENT_SESSION`. A reader of the new variable belongs in `platform/subagent-child.ts` (the string-literal convention), with the namespace parse in `orchestrators/fork/fork-launch.ts`. `test/architecture/child-environment.test.ts` and the harness allowlists need the variable.
9. **Phase 5's install lines are not built.** 05-07 (`invocationFieldWarnings`) and 05-08 are planned, not done. `domain/invocation-frontmatter.ts` still holds the Phase 4 list and `droppedInvocationFieldsWarning`. The research's "Phase 6 removes `agent`, `context`, `background`, leaving `model`, `hooks`, `paths`" is true only after 05-07. Planning order (CONTEXT R12 says planning waits for 05-03 to 05-06) should add 05-07 as a dependency of the install plan.
10. **`PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` is still the main record's channel.** `run-record.ts` writes it while a record is open (header lines 41-46), and a runner child reads it in the factory. R4 says the child "adds the rules that it inherits"; the factory today builds `inheritedLimits` once and gives it to the judge (`index.ts:152-153, 166`), with no place for a second source. The bindings' rules and the inherited rules must be merged before `createToolLimitJudge`, or the judge takes both.
11. **A marker source for a record.** `needsPiSubagents` takes `(agentCount, entries)`; 11 call sites hold three different shapes of input (a stage `summary`, a record, a resolved `plugin.components`). The research says "add an OPTIONAL record field and a third argument", but `info.ts:3648` reads components of a not-yet-installed plugin, which has no record; that site needs the forking components from the resolver. The `hookEntries` field is REQUIRED (GEN-05), so the new field must be `Type.Optional`, as `resolvedSha`, or it forces a generation change.
12. **`edge/command-tool.ts` ignores the abort signal.** `execute: async (_id, params, _signal, _onUpdate, toolCtx)`. R-Q2 relies on the signal as cancellation.
13. **`registerSkillReadFill` receives `record` only; the tool and the aliases hold different pieces.** `registerCommandTool(pi, record)` and `registerSkillReadFill(pi, record)` take no `pluginNames` (only `registerSkillAliases(pi, runRecord, pluginNames)` does). The fork runner is a fifth shared object that `index.ts` creates once and hands to four registrations; the second and third positional parameters of those functions are the place.
14. **Harness: the real-child fixture assumes the main model launches the child.** `launchChild` waits for a `tool_execution_end` of `subagent`. A typed fork has none, so the function that observes a fork is new, though the fixture, provider, settle, and cleanup parts are reusable as they are.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{platform,edge,orchestrators,domain,bridges/{agents,hooks},persistence,shared}`, `features/{lib,step_definitions,plugin,skill}`, `test/architecture`, `scripts/check-corresponding-tests.mjs`, `.fallowrc.json`, `eslint.config.js`, `package.json`, `docs/`.
**Files scanned:** about 70 (read through `git show d1413ebe:<path>` and `git grep ... d1413ebe`).
**Pattern extraction date:** 2026-12-17
