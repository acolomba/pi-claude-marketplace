# Phase 4: Subagent Hooks - Pattern Map

**Mapped:** 2026-12-15
**Files analyzed:** about 30 (new or modified, groups counted once)
**Analogs found:** 28 / 30 (no analog: the foreground live-child record keyed on `tool_execution_update`; a subscription to Pi's `tool_execution_update` event)

Paths are relative to the repository root. `E/` = `extensions/pi-claude-marketplace/`. Every analog named is git-tracked source. Line numbers come from the tree at HEAD `eb994ab5`. Excerpts are short and verbatim.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/domain/components/hook-tool-names.ts` (add companion table `subagent` -> `Agent`/`Task`, or a sibling module beside it) | domain table | transform | itself, `PI_TO_CLAUDE_TOOL_NAMES` / `CLAUDE_TO_PI_TOOL_NAMES` (lines 72-105) | exact |
| `E/bridges/hooks/mcp-tool-view.ts` (identify pi-subagents' tool by `sourceInfo`) | bridge view | request-response (read Pi's tool list per event) | itself, `hookToolFor` + `identify` (lines 41-47, 138-152) | exact |
| `E/domain/components/hooks/matcher.ts` (`Agent`/`Task` members) | domain parser | transform | itself, `classifyAlternative` (lines 49-56) | exact |
| `E/domain/components/hooks/partition.ts` | domain admission | transform | itself, `toolMatcherCondition` (lines 52-63) | exact |
| `E/bridges/hooks/dispatch.ts` (`matcherFiresOnToolEvent`, `entryFires`, `toolEventView`) | dispatcher | event-driven | itself (lines 159-172, 1625-1690) | exact |
| `E/bridges/hooks/if-field/index.ts` + `E/domain/components/hook-if-targets.ts` | if compiler | transform | the `Bash`/`Read` arms of `compileIfPrefixForm` (lines 316-352), `IF_PREFIX_TARGETS` | role-match |
| `E/bridges/hooks/tool-input.ts` (Agent codec, `updatedInput` decode) | codec | transform | `toHookShellInput` + `decodeShellInput`, `decodeLsInput` (lines 60-95, 205-257) | exact |
| `E/bridges/hooks/payloads/{pre-tool-use,post-tool-use,post-tool-use-failure}.ts` (tool name, `nativeToolResponse`) | payload translators | transform | themselves | exact |
| `E/bridges/hooks/payloads/subagent-start.ts`, `subagent-stop.ts` (NEW) | payload translators | transform | `payloads/post-model-switch.ts`, `payloads/user-prompt-expansion.ts`, `payloads/stop.ts` | exact |
| Event admission rows (`shared/concerns/hooks.ts`, `domain/components/hook-events.ts`, `hooks/handler-types.ts`, `bridges/hooks/{timeout,hook-payload,wire-protocol}.ts`, `async-rewake/rewake-text.ts`, `event-router.ts`) | closed tables | -- | the `PostModelSwitch` rows; commit `40d688e0` | exact |
| `E/bridges/hooks/event-router.ts` (`CHILD_EVENT_POLICY`, new `pi.on` subscriptions) | router | event-driven | `PostModelSwitch` / `model_select` block (lines 1946-1960) | role-match |
| `E/bridges/hooks/settle.ts` (`SubagentStop` through the Stop path) | handler | event-driven | itself, `beforeSettleHandlerFor` + `runStopBucket` + `runStopFailure` | exact |
| `E/bridges/hooks/runtime.ts` (child identity, stop sequence, foreground live-child record) | state | event-driven | itself, `captureChildIdentity`, `modelSwitchSlot` | role-match |
| `E/bridges/hooks/subagent-lifecycle.ts` (NEW; start/stop for the foreground lane, handler of its own) | handler | event-driven | `E/bridges/hooks/model-switch.ts` | role-match |
| `E/platform/subagent-bus.ts` (NEW) | platform wrapper | pub-sub | `E/platform/mcp-status.ts` (`createMcpStatusTracker`) | exact (role) |
| `E/platform/subagent-child.ts` (read the marker, possibly the run id) | platform reader | request-response | itself | exact |
| `features/plugin/subagent-child.feature` + `features/step_definitions/plugin/subagent-hooks.steps.ts` | cucumber | request-response | itself | exact |
| `features/lib/{real-subagent-child,subagent-hook-session,hook-recorder}.ts` | harness | event-driven | themselves | exact |

## Pattern Assignments

### 1. Companion tool table beside `hook-tool-names.ts`

**Analog:** `E/domain/components/hook-tool-names.ts` lines 72-105. The Pi built-in table is typed by `PiToolName`, which Pi's `ToolCallEvent` literal arms define, so `subagent` cannot be a key there:

```ts
const PI_TO_CLAUDE_TOOL_NAMES = {
  bash: "Bash",
  ...
  ls: "LS",
} as const satisfies Record<PiToolName, string>;

const PI_TO_CLAUDE_TOOL_NAME_LOOKUP: ReadonlyMap<string, string> = new Map(
  Object.entries(PI_TO_CLAUDE_TOOL_NAMES),
);
export function mapPiToClaudeToolName(name: string): string {
  return PI_TO_CLAUDE_TOOL_NAME_LOOKUP.get(name) ?? name;
}
```

Copy: a second, separate `as const` table (for example `{ subagent: "Agent" }` plus the alias list `["Agent", "Task"]`) with its own lookup. `mapPiToClaudeToolName` is called by all three translators (`payloads/pre-tool-use.ts:52`, `post-tool-use.ts:74`, `post-tool-use-failure.ts:72`) with the Pi name alone, so a source-keyed mapping needs a new parameter or a new function taking the tool identity (D-RG4-01: proved by source, not by name). Do not add `subagent` to the typed table: the `satisfies Record<PiToolName, string>` gate rejects it.

**Identify by source.** Analog `E/bridges/hooks/mcp-tool-view.ts`:

```ts
function hookToolFor(piName: string, tool: PiTool | undefined): McpToolIdentity {
  const server = tool?.namespace?.aliases?.[0];
  if (tool?.sourceInfo.path !== BUILTIN_MCP_SOURCE_PATH || server === undefined) {
    return asPiNames(piName);
  }
  return { piName, builtinServer: server };
}
...
    identify(piName) {
      if (pi === undefined || !piName.startsWith(MCP_TOOL_PREFIX)) {
        return asPiNames(piName);
      }
      try {
        return hookToolFor(piName, pi.getAllTools().find((tool) => tool.name === piName));
      } catch (error: unknown) {
        reportReadFailure(error);
        return asPiNames(piName);
      }
```

Copy: the early return (no Pi API or a name that is not `subagent` reads nothing), the once-per-event `getAllTools()` read (no cache across events), the `try/catch` that debug-logs once through `createReadFailureReporter` and names no companion on a failed read, and the `view` shape `HookToolView` (`identify` returns `McpToolIdentity`). `identify` is keyed on `piName.startsWith("mcp__")`; a `subagent` branch must be added before that guard. The source test needs the real shape of `sourceInfo` for an npm-installed pi-subagents: the probe lists it as "Not verified" (probe section "Not verified", last item), so the planner must make that a research or fixture task. `BUILTIN_MCP_SOURCE_PATH` lives in `E/platform/pi-api.ts`; a pi-subagents source constant belongs there too (only `platform/pi-api.ts` may import the Pi peer, rule pack `pi-peer-chokepoint`). `hasLoadedPiSubagents` (`platform/pi-api.ts:236-245`) tests only `tool.name === "subagent"` and must not be reused for the mapping.

Paired tests: `test/bridges/hooks/mcp-tool-view.test.ts` uses strong-mock: `const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });` then `when(() => pi.getAllTools()).thenReturn(...)`, `verify(pi)`. `test/domain/components/hook-tool-names.test.ts` pairs the table (check the name with `ls test/domain/components`).

### 2. `matcher.ts`, `partition.ts`, `dispatch.ts` matcher and `entryFires`

**`matcher.ts`** `classifyAlternative` (lines 49-56) is where `Agent` and `Task` are dropped today:

```ts
function classifyAlternative(token: string): Alternative {
  const piTool = CLAUDE_TO_PI_TOOL_NAME_LOOKUP.get(token);
  if (piTool !== undefined) {
    return { kind: "tool", toolName: piTool };
  }
  return isMcpLiteral(token) ? { kind: "tool", toolName: token } : { kind: "discarded" };
}
```

Add a third arm returning `{ kind: "tool", toolName: "subagent" }` for `Agent` and `Task`. A matcher of only `Agent`/`Task` then stops being `unmapped`, so `toolMatcherCondition` in `partition.ts` (lines 52-63) returns `null` and the group is staged (D-RG4-01: not partial, with or without pi-subagents). `parseMatcher` collects `toolNames` in a `Set`, so `Agent|Task` collapses to one entry. Note the discard also logs `hookDebugLog("parseMatcher: alternative ... has no Pi tool mapping")`.

**`dispatch.ts`** `matcherFiresOnToolEvent` (lines 159-172):

```ts
    case "tool-set":
      return [...matcher.toolNames].some((literal) => toolLiteralNames(literal, tool));
    case "regex":
      return matcher.pattern.test(mapPiToClaudeToolName(claudeFormToolName(tool)));
```

A regex needs to be tested against both `Agent` and `Task` for an Agent call (probe section 2: `^T`, `.*ask$` fire, `Tas` does not). The `tool` parameter is `McpToolIdentity` (`piName`, `builtinServer`), so the identity must grow a companion field (or a parallel identity) that says "this is pi-subagents' own tool". `toolLiteralNames` and `claudeFormToolName` are in `domain/components/hooks/builtin-mcp-tool-names.ts`. `toolEventView` (lines 1625-1642) is where `tools.identify(event.toolName)` is called, and `hookEventView` (1645-1655) only builds a view for `PreToolUse`; the result/failure path goes through `toolResultCompositeHandler` (line 1329), check it before adding a view there.

**`entryFires`** (lines 1665-1690): `if (view.tool !== undefined) return matcherFiresOnToolEvent(...)`. A `SubagentStart`/`SubagentStop` event has no tool, so it needs a new arm; the existing `"name"` rule arm casts `view.event as UserPromptExpansionEvent` and reads `command_name`:

```ts
    case "name":
      return matcherFiresOnCommandName(
        entry.matcher,
        (view.event as UserPromptExpansionEvent).command_name,
      );
```

D-RG4-05 says the agent matcher follows `parseNameMatcher` (`matcher.ts:130-154`), which `MATCHER_RULES` already calls `"name"`. Reuse `matcherFiresOnCommandName` on `agent_type`, and widen the cast to a union of the two events. `partition.ts:matcherCondition` (lines 84-109) handles `"name"` by `parseNameMatcher(rawMatcher).kind === "invalid-pattern" ? "regex" : null`, so the new events need no new rule if they are `"name"`. The parse side of `routedMatcher` is `event-router.ts:585-596` (read it before changing `MATCHER_RULES`).

### 3. `if-field/` and `hook-if-targets.ts`

Today `Agent`/`Task` fall open (probe section 9). The compile chain in `if-field/index.ts`: `compileIfPredicate` (line 274) checks `IF_PREFIX_REGEX = /^[A-Za-z_]\w*\(.*\)$/` (line 195) then calls `compileIfPrefixForm` (lines 316-352), whose last lines are:

```ts
  hookDebugLog(`compileIfPredicate: unsupported prefix "${prefix}" in "${raw}"; falling open`);
  return MATCH_ALL_IF;
```

and, for a bare name with no parentheses, `hookDebugLog(... unrecognized if shape ...; falling open)` at the end of `compileIfPredicate`. Copy the discriminated-predicate shape of the `bash` arm (`{ kind: "bash", piEvents: IF_PREFIX_TARGETS.Bash.piEvents, bashGlob }`) for a new `{ kind: "agent", ... }` predicate: bare `Agent`/`Task` and `Agent(*)`/`Task(*)` select every Agent call, any other argument selects none (D-RG4-01, opposite of the fall-open of unknown prefixes). Add the key to `IF_PREFIX_TARGETS` (`domain/components/hook-if-targets.ts:86-107`, typed `satisfies Record<string, IfPrefixTarget>`, with `piEvents: new Set<PiToolName>([...])`): `PiToolName` has no `subagent`, so this table cannot take the key as is. The consult side `ifFires` switch (after line 320, `Dispatch-time consult`) must get the new `kind` arm, and the check "is it pi-subagents' own tool" has to come from the same identity as in item 1. The ESLint-visible doc comment on `compileIfPredicate` (lines ~255-272) names `Agent` as a falling-open prefix and must change. `docs/hooks-compatibility.md:424-427` records the fall-open and must change too. Tests: `test/bridges/hooks/if-field/index.test.ts`.

### 4. `tool-input.ts` codecs, `updatedInput`, tool payload translators

**Codec analog:** `toHookToolInput` (lines 72-95) maps a Pi input to Claude's form by Pi tool name, and `decodeHookToolInput` (lines 221-257) is its inverse:

```ts
export function decodeHookToolInput(nativeToolName, originalInput, candidate, cwd, home): DecodedToolInput {
  if (!record(candidate)) { return { kind: "ignored", category: "shape" }; }
  if (Object.keys(candidate).some((key) => UNSAFE_KEYS.has(key))) { return { kind: "ignored", category: "field" }; }
  if (isDeepStrictEqual(candidate, toHookToolInput(nativeToolName, originalInput, cwd, home))) {
    return accepted(originalInput);
  }
  ...
  return accepted(candidate);   // unknown tools: a rewrite is accepted as given
}
```

and the small Shell codec to copy for the field-renaming style:

```ts
function toHookShellInput(input: Input): Input {
  const mapped: Input = { command: input.command };
  if (input.timeout !== undefined) {
    mapped.timeout = (input.timeout as number) * 1000;
  }
  return mapped;
}
```

Copy: an `Agent` codec pair (`task`->`prompt`, `agent`->`subagent_type`, `async`->`run_in_background`, `model`->`model`; a field with no source is left out, never `null`, D-RG4-03), and in the decode keep the `isDeepStrictEqual` round-trip fast path (returns `originalInput` unchanged so Pi's object identity survives, which `event-adapters.ts:344-347` tests with `decoded.input !== event.input`), then rename back and carry every Pi field the Claude form did not hold (the "survives an `updatedInput`" rule). Reject with `{ kind: "ignored", category: "field" | "value" | "shape" }` for a rewrite pi-subagents cannot take; `notifyIgnoredToolInputRewrite` (event-adapters) is the user-facing path. Note the codec functions take the Pi tool name string, so the Agent arm needs the identity (not the name) again, because a foreign `subagent` tool must keep its raw input. The caller is `adaptToolCallMutation` in `E/bridges/hooks/event-adapters.ts:333-352`, which passes `event.toolName`.

`subagent_launch` (workflow child, D-RG4-02) takes the same codec with `agent`/`task`/`model`/`async` fields (probe section 7, input `{workflowRunId, key, agent?, task?, cwd?, model?, async?, ...}`); an `agent` rewrite is the "rewrite it cannot apply" case.

**Translators.** The three tool translators share this shape (`pre-tool-use.ts:40-61`, `post-tool-use.ts:47-87`):

```ts
    tool_name: mapPiToClaudeToolName(event.toolName),
    tool_input: toHookToolInput(event.toolName, event.input, ctx.cwd, homedir()),
    tool_use_id: event.toolCallId,
    ...
    tool_response:
      fileToolResponse(event, ctx.cwd) ??
      searchShellToolResponse(event, ctx.cwd) ??
      nativeToolResponse(event),
```

and

```ts
function nativeToolResponse(event: ToolResultEvent): unknown {
  if (typeof event.toolName === "string" && event.toolName.startsWith("mcp__")) {
    return { content: event.content, ...(event.structuredContent === undefined ? {} : { structuredContent: event.structuredContent }) };
  }
  return event.structuredContent === undefined ? event.content : event.structuredContent;
}
```

Copy the `fileToolResponse(...) ?? searchShellToolResponse(...) ?? nativeToolResponse(...)` chain: add an `agentToolResponse(event, facts)` first in the chain that returns `undefined` for a foreign tool. It reads `event.details` (`mode`, `results[i].agent`, `sessionFile`, `finalOutput`, `usage`, `asyncId`, probe section 8). A failed call has `details: {}` (probe section 7, last paragraph), so `PostToolUseFailure` carries the error text from `content` only. Per D-RG4-03, `agentId` is sent only when it equals the `agent_id` of the child's `SubagentStart`/`SubagentStop` (the session id in the header of `sessionFile`). The translators receive `ToolCallEvent & HookToolFacts`; `HookToolFacts` is built by `payloads/tool-event-facts.ts` and `withToolFacts(...)` in `dispatch.ts:~1650`. Put the identity there if the translators must know the tool is pi-subagents' own (they cannot call `getAllTools` themselves; translators are pure). Tests: `test/bridges/hooks/payloads/{pre,post}-tool-use*.test.ts`, `tool-event-facts.test.ts`, `test/bridges/hooks/tool-input.test.ts`.

### 5. Admitting a new event, as Phase 3 left it

Worked example: `git show --stat 40d688e0` ("feat(hooks): admit PostModelSwitch hooks", 28 files). Source files it touched, the checklist for each of `SubagentStart` and `SubagentStop`:

| File | Row to add | Excerpt of the PostModelSwitch row |
|---|---|---|
| `E/shared/concerns/hooks.ts:70` | member of `ClaudeHookEvent` | `\| "PostModelSwitch";` |
| `E/domain/components/hook-events.ts:64` | `BUCKET_A_EVENTS` entry (also the doc table at ~160) | `"PostModelSwitch",` |
| `E/domain/components/hook-events.ts:194` | `MATCHER_RULES` (total `Record<BucketAEvent, ...>`, `as const satisfies`) | `PostModelSwitch: "model-name",` use `"name"` for both new events |
| `E/domain/components/hooks/handler-types.ts:25-41` | `EVENT_HANDLER_TYPES` | `PostModelSwitch: NO_MODEL_TYPES,` ; `SubagentStart` = `["command", "http", "mcp_tool"]` (`NO_MODEL_TYPES`), `SubagentStop` = `EVERY_TYPE` (probe section 6) |
| `E/bridges/hooks/wire-protocol.ts:50-63` | `PLAIN_STDOUT_IS_CONTEXT` | `PostModelSwitch: true,` ; `SubagentStart` must be `false` (probe section 4) |
| `E/bridges/hooks/timeout.ts:87` | `BLOCKING_EVENT_DEFAULT_SECONDS` | `PostModelSwitch: 30,` |
| `E/bridges/hooks/hook-payload.ts:52, 78` | `TRANSLATORS`, `REQUIRED_EVENT_FIELDS` | `PostModelSwitch: translatePostModelSwitch,` / `PostModelSwitch: ["to_model", "source"],` |
| `E/bridges/hooks/async-rewake/rewake-text.ts:31` | `MATCH_FIELDS` | `PostModelSwitch: undefined,` |
| `E/bridges/hooks/event-router.ts:183-199` | `CHILD_EVENT_POLICY` | see item 7 |
| `E/bridges/hooks/dispatch.ts:481-507, 545-604, 691, 975` | `CompositeDispatchEvent` unions and the exhaustive switches | `case "PostModelSwitch":` arms |
| `E/domain/components/hooks/partition.ts` | `matcherCondition` | `case "model-name": return null;` |
| `E/bridges/hooks/payloads/post-model-switch.ts` (NEW) | translator | see item 6 |

Gates the compiler or tests enforce: `test/architecture/hooks-translators.test.ts` (four lists keyed by event: `EVENT_TO_KEBAB`, `EVENT_TO_TRANSLATOR_EXPORT`, `LOCAL_DISPATCHABLE`, and two expected arrays; the file must be `payloads/subagent-start.ts` exporting `translateSubagentStart`); `test/architecture/closed-set-enrollment.test.ts`; `test/domain/components/hook-events.test.ts`; `handler-types.test.ts`; `test/bridges/hooks/{wire-protocol,timeout,hook-payload,dispatch,dispatch-exec,event-router}.test.ts`; `test/shared/concerns/hooks.test.ts`; `test/bridges/hooks/async-rewake/rewake-text.test.ts`; `test/bridges/hooks/if-field/index.test.ts`; `test/domain/components/hooks/partition.test.ts`. Behavioral: `features/hook/configuration.feature`, `features/hook/handler-types.feature` (both changed by `40d688e0`). Later commits show the follow-ups an event grows: `4eddf2b2` (context with the next request), `b1062371` (show messages and failures), `94c752d6` + `9868cef9` + `30e08c5f` + `bd4c8325` (the `{hook matcher mismatch}` reason, only if the new events get a mismatch report, probably not), `8178b552` / `07c2dbcb` (the handler subscriptions).

Existing event with a `Stop`-like payload: `payloads/stop.ts`, `payloads/stop-failure.ts` and tests `test/bridges/hooks/payloads/stop.test.ts`; `SubagentStop` is `Stop` plus `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message` (probe section 3).

### 6. Payload translator for `SubagentStart` / `SubagentStop`

**Analog:** `E/bridges/hooks/payloads/post-model-switch.ts` (and `user-prompt-expansion.ts` for the synthetic-event style): a type-only import of `TranslationContext`, an exported synthetic-event interface, an exported stdin interface, and one pure function that spreads optional keys only when defined:

```ts
    ...(event.command_source === undefined ? {} : { command_source: event.command_source }),
```

The tool translators add child identity from the context: `...(ctx.childIdentity === undefined ? {} : { agent_type: ctx.childIdentity.agentType, agent_id: ctx.childIdentity.sessionId })`. For the two new events `agent_type` and `agent_id` are the event's own fields, taken from the event (foreground lane: from `details.results[i]`; background lane: the child identity). `session_id`/`transcript_path` are the main session's in both lanes (`translation-context.ts:43-147`, D-PG6-01). Unit test analog: `test/bridges/hooks/payloads/post-model-switch.test.ts` (`deepStrictEqual` of the payload and `Object.keys` order).

### 7. `CHILD_EVENT_POLICY`, `event-router.ts`, and the PostModelSwitch registration

Lines 181-199 of `E/bridges/hooks/event-router.ts`:

```ts
type ChildEventOutcome = "dispatch" | "suppress" | "SubagentStart" | "SubagentStop";

const CHILD_EVENT_POLICY = {
  SessionStart: "SubagentStart",
  ...
  Stop: "SubagentStop",
  StopFailure: "suppress",
  UserPromptExpansion: "suppress",
  PostModelSwitch: "suppress",
} as const satisfies Record<BucketAEvent, ChildEventOutcome>;

function dispatchesInCurrentSession(event: BucketAEvent): boolean {
  return !isSubagentChild(process.env) || CHILD_EVENT_POLICY[event] === "dispatch";
}
```

Today `SubagentStart`/`SubagentStop` are names in the value type, not keys; the two new events become keys, and `SessionStart`/`Stop`/`StopFailure` change from suppress-markers to something that routes to the child events (D-RG4-04). The `dispatchesInCurrentSession` gate is read in about twelve handlers (`event-router.ts` lines 1331, 1487, 1562, 1772, 1783, 1811, 1843, 1926, 1934, 1951); each of them must keep its answer unless intended. `isSubagentChild(process.env)` is read when the event runs, never cached.

Subscription analog for a new Pi event, `model_select` (lines 1946-1960):

```ts
  pi.on(
    "model_select",
    bindWithMode((generation) => {
      const handler = modelSelectHandlerFor(pi, runtime, generation, opts.executor);
      return (event: ModelSelectEvent, ctx: ExtensionContext) => {
        if (dispatchesInCurrentSession("PostModelSwitch")) {
          handler(event, ctx);
        }
      };
    }),
  );
```

Copy: `bindWithMode` captures the bridge generation, the handler is built by a `...HandlerFor(pi, runtime, generation, opts.executor)` factory that takes an injectable `executor` (so tests never spawn), and the handler returns before long hook runs finish where Pi awaits it. Pi's `tool_execution_update` has no subscription in this codebase (`grep tool_execution_update` over `E/` is empty), so that is the "no analog" row: copy the registration style above, and check the `ExtensionAPI` overloads re-exported from `platform/pi-api.ts` for the event's typing (only that file may import the Pi peer).

### 8. `settle.ts` and the Stop sequence

`beforeSettleHandlerFor(runtime, capturedGeneration, pi, executor?)` (lines 183-228) is the `Stop` path, and the `SubagentStop` of a background child reuses it:

```ts
    if (capturedGeneration !== runtime.currentGeneration()) { return undefined; }
    try { requireNotificationMode(ctx.mode); } catch (error: unknown) { hookDebugLog(...); return undefined; }
    const last = runtime.takeStopEnding();
    if (last === undefined) { return undefined; }
    ...
      return continuation === undefined
        ? undefined
        : { entries: [...event.entries, stopBlockDraft(continuation)], continue: true };
```

`runStopBucket` (lines 482-560) builds `const event: StopEvent = { last_assistant_message: renderAssistantText(last), stop_hook_active: runtime.isStopHookActive() }`, reads `runtime.getRoutingBucket("Stop")`, and calls `collectBucketOutcomes(runtime, bucket, event, ctx, pi, () => true, executor)`. For `SubagentStop`: the bucket name, the matcher predicate (`agent_type` through `matcherFiresOnCommandName` instead of `() => true`), and the event fields change; the block, cap (`STOP_OVERRIDE_CAP = 8`, `continuesBounded`, lines 629-645), and the continuation entry (`stopBlockDraft`, `STOP_BLOCK_CUSTOM_TYPE`) stay. `settleHandlerFor` (lines 273-350) holds `runStopFailure` (566-610), the observation-only `StopFailure` arm; a failed child needs `StopFailure` with `agent_id`/`agent_type` (D-RG4-04), and `CHILD_EVENT_POLICY.StopFailure` is `"suppress"` now. The `StopFailure` matcher is a closed set (`matcherFiresOnClosedSetValue(entry, classifiedError)`), unchanged.

Tests: `test/bridges/hooks/settle.test.ts` (`beforeSettleHandlerFor(runtime, generation, pi, executor)(boundaryEvent, ctx)`, spies for `executor`, `runtime = createHooksRuntime()` per test), `test/bridges/hooks/runtime.test.ts`.

**Stop sequence state** lives in `createHooksRuntime` (`runtime.ts:358-430`): `stopHookActive`, `consecutiveBlockCount`, `capNotifiedThisSession`, `heldStopReason`, `stopBoundaryOpen`, `lastAssistant`, `runStartedByRewake`, reset by `prepareSettleForRegistration()`, `finishStopSequence()` (also run by `recordToolCall`, `recordStopNonReentry`). A `SubagentStop` sequence must not share the counters with a main `Stop` if both can run in one runtime (they cannot in a child process: only the child's own events run there; in the foreground lane the events observe only, so no sequence state is touched).

### 9. `runtime.ts` child identity

`ChildIdentity = MainChildIdentity | UnavailableChildIdentity | KnownChildIdentity` (lines 29-52); `KnownChildIdentity { kind: "known"; agentType; childId; root? }`. `captureChildIdentity(event, sessionId)` (lines 615-642) reads the `<active_agent name="..."/>` tag from `systemPromptOptions.customPrompt` or `appendSystemPrompt` at `before_agent_start`, with `isSubagentChild(process.env)` as the first guard; `childIdentityFor(sessionId)` (644-657) returns `unavailable` for another session. `SubagentStart` in the child runs at the first agent start: it needs the identity, so it must run after `captureChildIdentity` in the `before_agent_start` handler (identity is captured there). Child identity test: `test/bridges/hooks/runtime.test.ts`, `test/bridges/hooks/translation-context.test.ts`.

Slot analog for state that the next run start waits for: `ModelSwitchSlot` (`runtime.ts:284-300`, `claimWait()` answers `true` once) and `let modelSwitchSlot: ModelSwitchSlot | undefined` (line ~376). The foreground record of live children (new, no analog) should copy: a field in `createHooksRuntime`, set up fresh by `prepareSettleForRegistration()` on reload so a `/reload`, an aborted turn, and two children at once cannot give a second or wrong event (CONTEXT, Claude's Discretion).

### 10. `platform/subagent-bus.ts` and `platform/subagent-child.ts`

**Analog:** `E/platform/mcp-status.ts` (header lines 1-25, `createMcpStatusTracker` lines 165-185). It is the extension's one reader of a companion's channel on `pi.events`, kept in `platform/` because the channel is an external boundary; it never imports the companion:

```ts
const MCP_STATUS_CHANNEL = "pi-mcp-adapter/status/v1";
const MCP_STATUS_SNAPSHOT_VALIDATOR = Compile(
  Type.Object({ version: Type.Literal(1), servers: Type.Array(Type.Object({ name: Type.String(), status: Type.String() })) }),
);
export function createMcpStatusTracker(events: PiEventSource): McpStatusReader {
  let latest: ReadonlyMap<string, string> | undefined;
  events.on(MCP_STATUS_CHANNEL, (payload) => {
    try { latest = readSnapshot(payload); } catch { latest = undefined; }
  });
```

The `PiEventSource` interface is in `platform/pi-api.ts` (lines ~226-231): `on(channel: string, handler: (data: unknown) => void): () => void;`. Copy: string-literal channel names (`subagent:async-started`, `subagent:async-complete`, with the payload shapes in probe section 7), a typebox `Compile` validator that declares only the fields read and lets extra fields pass, "a handler never throws: Pi's bus prints a handler throw to stderr (IL-2)", one tracker per extension load, no unsubscribe (Pi drops every `pi.events` subscription on `/reload`), and the hostile-getter defence in `readSnapshot` (read each field once, check again). The tracker is built in `E/index.ts:136` as `adapter: createMcpStatusTracker(pi.events)`; the new bus subscription is made the same way. A conformance test analog: `test/integration/mcp-status-conformance.test.ts` (pins channel name, version, statuses against the peer's own contract); add one for the pi-subagents channels. Unit test analog: `test/platform/mcp-status.test.ts` (strong-mock `PiEventSource`, `when(() => events.on("pi-mcp-adapter/status/v1", handler))`, and a `capturingSource()` helper at lines 20-35). Constraint: `D-RG-02` says nothing is sent to Pi or pi-subagents; "a name that no code of this phase uses does not go in".

**`platform/subagent-child.ts`** (52 lines) reads the marker and the launching session from an env passed in: `isSubagentChild(env: SubagentChildEnv)` and `subagentParentSessionId(env)`, both with the variable name as a string literal and the source line in a doc comment. A new reader (for example a run id) copies the same shape: `const X_VARIABLE = "PI_SUBAGENT_..."` plus a pure function over `SubagentChildEnv`. Test: `test/platform/subagent-child.test.ts` (table of `{ label, env } satisfies { label: string; env: SubagentChildEnv }[]`).

### 11. Handler of its own: `bridges/hooks/subagent-lifecycle.ts`

**Analog:** `E/bridges/hooks/model-switch.ts` (301 lines, paired `test/bridges/hooks/model-switch.test.ts`). Its header documents the contract ("Pi awaits a `model_select` handler ... the handler starts the hooks and returns before they finish, and no error leaves it (NFR-2)"). Copy: imports (`collectBucketOutcomes`, `contextValues`, `showOutcomeNotices` from `./dispatch.ts`; `hookMatchLabel`; `matcherFiresOnCommandName`), the table constant mapping a Pi source value to Claude's, a `...HandlerFor(pi, runtime, generation, executor?)` factory, the generation guard (a stale bridge has no outcomes and shows nothing), and `showOutcomeNotices` for what the user sees. For the foreground lane the events observe only: a block and `additionalContext` are dropped with a `hookDebugLog` line, as `PostModelSwitch` does for a block (`dispatch.ts:596-604`: `dispatch: ${decided} PostModelSwitch block decision(s) ignored`).

### 12. Cucumber and harness side

**Feature:** `features/plugin/subagent-child.feature` (scenarios listed with `grep -n Scenario`; real-child ones at lines 534, 561, 584, 606). The scenario to rewrite is "A real foreground child of an ordinary agent runs no plugin hook for its tool calls" (584-605): its `Then the plugin's hooks record these runs in order:` table lists `PreToolUse | subagent` and `PostToolUse | subagent`, which become `Agent` plus `SubagentStart`/`SubagentStop` rows. Verbatim:

```
    Then pi-subagents ran the real children like this:
      | agent      | mode       | state | runner process | session |
      | demo:plain | foreground |       | none           |         |
    ...
      | main    | PreToolUse       | subagent  | none           |
      | main    | PostToolUse      | subagent  | none           |
```

The background scenario (534-559) uses `Then the real children's hooks record these runs in any order, and no main-session run names a child:` with the columns `session | event | tool name | agent type | agent id | transcript path | CLAUDE_CODE_SESSION_ID`; copy that table for `SubagentStart`/`SubagentStop` rows. Success criterion 5 asks for a real background child, which is `runRealSubagentChild`.

**Steps:** `features/step_definitions/plugin/subagent-hooks.steps.ts` (Given at lines 337-380, When 392-530, Then 559-640). New steps for "the hooks record the child's `agent_id` equals the session id of ..." go here.

**Harness libs:**

- `features/lib/real-subagent-child.ts` (1172 lines): `runRealSubagentChild` (line 932) starts a main Pi in RPC mode with the real extension, pi-subagents, and a scripted OpenAI-compatible provider on loopback; `runConcurrentRealSubagentChildren` (1070) starts one runner process with the child marker for several children (the shared-process case); `RealChildAgent` (178), `RealChildFixtureOptions` (186), `DetachedChildObservation` (228), `parseRealChildAgents` (1126), `FIXTURE_TIMEOUT_MS = 180_000`. The provider keeps each request's model, last user text, and tool names, never a system prompt (header lines 20-29): a scenario that asserts start context reached the child needs the provider to record more.
- `features/lib/subagent-hook-session.ts` (703 lines): stand-in children through `PI_SUBAGENT_CHILD=1` and an `<active_agent>` tag in `SYSTEM.md`/`APPEND_SYSTEM.md`; `createSubagentHookSession(...)` returns `SubagentHookSession { start(role, prompt?), runTurn, promptPastWaitingHook, waitingHooks, observe, runChildStages, release, close }`.
- `features/lib/hook-recorder.ts` (210 lines): the hook script the scenarios install; `HookRun { event, stdin, arguments, environment }` (lines 61-70) records the full stdin of each hook run into `hook-runs.jsonl`; `HOOK_LIFECYCLE_LOG` / `waitForHookLifecycle` for waiting hooks. Only `CLAUDE_*` variables are recorded (T-01-31).

Rules: `.agents/skills/cucumber/SKILL.md` (read before writing a scenario; AGENTS.md requires a scenario that fails without the change for user-visible `/claude:plugin` behavior). Use no home path; the harness is hermetic.

### 13. Unit tests paired with each source, and their doubles

| Source | Test | Double style |
|---|---|---|
| `E/domain/components/hook-tool-names.ts` | `test/domain/components/hook-tool-names.test.ts` | pure table asserts |
| `E/domain/components/hooks/matcher.ts` | `test/domain/components/hooks/matcher.test.ts` | pure |
| `E/domain/components/hooks/partition.ts` | `test/domain/components/hooks/partition.test.ts` | pure (22 lines added by `40d688e0`) |
| `E/bridges/hooks/mcp-tool-view.ts` | `test/bridges/hooks/mcp-tool-view.test.ts` | `strong-mock` `mock<ToolSource>({ exactParams: true, name: "extension api" })` |
| `E/bridges/hooks/dispatch.ts` | `test/bridges/hooks/dispatch.test.ts`, `dispatch-exec.test.ts` | injected `HookExecutor` spy |
| `E/bridges/hooks/if-field/index.ts` | `test/bridges/hooks/if-field/index.test.ts` | pure |
| `E/bridges/hooks/tool-input.ts` | `test/bridges/hooks/tool-input.test.ts` | pure |
| `E/bridges/hooks/payloads/*.ts` | `test/bridges/hooks/payloads/*.test.ts` | pure |
| `E/bridges/hooks/settle.ts` | `test/bridges/hooks/settle.test.ts` | `createHooksRuntime()` per test plus an executor spy and a mock `pi` |
| `E/bridges/hooks/runtime.ts` | `test/bridges/hooks/runtime.test.ts` | direct |
| `E/bridges/hooks/event-router.ts` | `test/bridges/hooks/event-router.test.ts` (7000+ lines; child marker set per case, helper near line 1533: "Marks this process as a pi-subagents child for the case, with `parentSession`"; child cases at 4481, 4833, 5023, 7443) | `mock-pi.ts` in `test/platform/`, env set and restored per case |
| `E/platform/subagent-child.ts` | `test/platform/subagent-child.test.ts` | env tables |
| `E/platform/mcp-status.ts` (analog for the bus) | `test/platform/mcp-status.test.ts` | `strong-mock` `PiEventSource` |
| `E/bridges/hooks/model-switch.ts` (analog for the lifecycle handler) | `test/bridges/hooks/model-switch.test.ts` | executor spy, injected clock/env (`options.clock ?? Date.now`, `options.env ?? process.env`, line 89) |

Source-test pairing: `npm run test:corresponding` requires `test/<path>.test.ts` for each `E/<path>.ts`; direct coverage must be 100% per pair. The hook-name lists in `test/architecture/hooks-translators.test.ts` change with each new translator file. Read `.agents/skills/typescript-unit-tests/SKILL.md` first.

## Shared state for one process (several children can share one runner process)

pi-subagents loads this extension once per child session, all in one runner process with `PI_SUBAGENT_CHILD=1` (probe section 7). Each load runs the extension factory and builds its own `HooksRuntime` (`E/index.ts:124`, `createHooksRuntime()`), so runtime fields are per child. What is shared across children of one process:

- `process.env` itself. `isSubagentChild(process.env)` is read at event time (`event-router.ts:209`, `runtime.ts:621, 645`, `async-rewake/registry.ts:340, 878`, `event-router.ts:432, 1494`); every child in the runner sees the same value, and `PI_SUBAGENT_PARENT_SESSION` is the same for all (root-session resolution, D-PG6-02). Per-child facts must come from the session (`sessionManager.getSessionId()`, the header), never from env.
- Module-level mutable state, found by grep: `E/platform/mcp-builtin-status.ts:88, 92, 111` (`replacedRegistrations`, `refusedRegistrations`, `serverOwners`), process-wide. Hook modules hold only constant tables (`new Set`/`new Map` of literals in `dispatch.ts:1283`, `wire-protocol.ts:69`, `late-session-start.ts:28`, `tool-input.ts:14`, `if-field/*.ts`). A new module-level `Map` for "live foreground children" or a bus tracker that is a module singleton would be shared by every child load in the runner: keep new state inside `createHooksRuntime` or inside a per-load tracker (the `createMcpStatusTracker(events)` shape), not at module scope.
- `E/bridges/hooks/runtime.ts` fields that are per runtime but keyed by session where a runtime outlives a session (a `/new` or resume in one process): `childIdentity` + `childIdentitySessionId` + `childRoot` (the guard `childIdentitySessionId !== sessionId` returns `unavailable`), `modelSwitchSlot`, `stopHookActive`, `consecutiveBlockCount`, `capNotifiedThisSession`, `toolCallMarks`, `shownStartFailures`.
- The hooks bridge's routing table and parsed-config cache are in `RoutingStateOperations`/`createHooksRuntime` (`routing-state.ts`), per runtime; `bridges/hooks/index.ts:42` exports a `writeHookConfig` made at module load, which holds no per-call state.
- `shared/notification-run.ts` snapshots (`openNotificationRun`, `openNotificationSnapshot`) are per call.
- Files: the async-rewake child journal and PID table are per owner (`ChildJournalOwner`, one per runtime) but written under the scope's shared directory; `CLAUDE_ENV_FILE` is keyed by `ownSessionId`.
- In the parent process, one runtime serves every foreground child at once (in-process sessions that load no extension): the new "live foreground children" record must key on the child (the `asyncId`/`runId`/`toolCallId` plus the session id from `details.results[i]`), allow two children at once, and drop on `/reload` and on an aborted turn.

## Tracked-source check

Every analog above was checked in the working tree; the `E/` and `test/` and `features/` files named are tracked (spot check: `git ls-files` of `mcp-tool-view.ts`, `mcp-status.ts`, `real-subagent-child.ts`, `hooks-translators.test.ts`, `closed-set-enrollment.test.ts` all printed). No path in this file is a gitignored mirror.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{domain,bridges/hooks,platform,shared}`, `test/{bridges/hooks,domain/components,platform,architecture}`, `features/{plugin,hook,lib,step_definitions}`.
**Pattern extraction date:** 2026-12-15
