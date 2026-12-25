# Phase 3: Model Switch Hooks - Pattern Map

**Mapped:** 2026-12-15
**Files analyzed:** 31 (new or modified, groups counted once)
**Analogs found:** 29 / 31 (no analog: the per-event `prompt_id` source, the injectable-clock timed wait)

Paths are relative to the repository root. `E/` = `extensions/pi-claude-marketplace/`. Every analog named is git-tracked source (checked with `git ls-files`). Line numbers are from the tree at commit `c110aa1a`.

Commands that show what a new event touched (their diffs are the checklist):

- `git log --oneline --all -S"UserPromptExpansion" -- extensions` gives only four early commits (`1b33c7eb` is the useful one). The better checklist is the current tree: `grep -rln "UserPromptExpansion" extensions test features docs` (35 files; list in "Event-admission checklist" below).
- `git show 28428f0b 0abac52c 12e22e9a a3ba435a bfc797b8 0624dc7d 1a4d1d9c 14de8d40` are the eight commits of the `{hook type mismatch}` report. Their `--stat` is the checklist for item 6.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/bridges/hooks/payloads/post-model-switch.ts` (NEW) | payload translator | transform | `E/bridges/hooks/payloads/user-prompt-expansion.ts` | exact |
| `test/bridges/hooks/payloads/post-model-switch.test.ts` (NEW) | unit test | transform | `test/bridges/hooks/payloads/user-prompt-expansion.test.ts` | exact |
| `E/domain/components/hooks/claude-model-names.ts` (NEW; name is the planner's) | domain closed table + fold | transform (pure) | `STOP_FAILURE_ERROR_TYPES` in `E/domain/components/hook-events.ts:224-244`, `E/domain/components/hooks/builtin-mcp-tool-names.ts` | role-match |
| `test/domain/components/hooks/claude-model-names.test.ts` (NEW) | unit test | transform | `test/domain/components/hooks/builtin-mcp-tool-names.test.ts` | exact |
| `E/shared/concerns/hooks.ts` (`ClaudeHookEvent`) | type root | -- | itself, `UserPromptExpansion` member (line 69) | exact |
| `E/domain/components/hook-events.ts` (`ADMITTED_EVENT_NAMES`, `NON_TOOL_EVENT_FIELDS`, closed sets) | domain tables | -- | `UserPromptExpansion` rows | exact |
| `E/domain/components/hooks/handler-types.ts` (`EVENT_HANDLER_TYPES`) | domain table | -- | `PreCompact: NO_MODEL_TYPES` row (line 35) | exact |
| `E/bridges/hooks/timeout.ts` (`BLOCKING_EVENT_DEFAULT_SECONDS`) | bridge table | -- | `UserPromptSubmit: 30` (line 77) | exact |
| `E/bridges/hooks/hook-payload.ts` (`TRANSLATORS`, `REQUIRED_EVENT_FIELDS`) | bridge tables | -- | `UserPromptExpansion` rows (lines 49, 75) | exact |
| `E/bridges/hooks/async-rewake/rewake-text.ts` (`MATCH_FIELDS`) | bridge table | -- | `UserPromptExpansion: undefined` (line 29) | partial (see below) |
| `E/bridges/hooks/event-router.ts` (`CHILD_EVENT_POLICY`, `routedMatcher`, new `pi.on("model_select")`) | router | event-driven | `UserPromptExpansion` rows; `expansionInputHandler` (1272-1314); `lateSessionStartRun` + `settlesWithin` (1344-1409) | exact / role-match |
| `E/bridges/hooks/model-switch.ts` (NEW; handler of its own) | handler + slot logic | event-driven | `E/bridges/hooks/settle.ts` (`runStopFailure` 566-610, `beforeSettleHandlerFor` 183-228) | role-match |
| `E/bridges/hooks/dispatch.ts` (`entryFires`, `CompositeDispatchEvent`, exhaustive switches) | dispatcher | event-driven | `UserPromptExpansion` arms (lines 521, 570, 682, 1450, 1543, 1640-1660) | exact |
| `E/bridges/hooks/runtime.ts` (switch slot) + `E/bridges/hooks/routing-state.ts` | state | event-driven | `pendingPromptContext = createContextBuffer<...>()` (runtime.ts:323), `PendingPromptContext` (routing-state.ts:142-148) | role-match |
| `E/bridges/hooks/event-adapters.ts` (`hookContextPart`) | adapter | transform | itself (567-578) | exact |
| `E/bridges/hooks/wire-protocol.ts` (`PLAIN_CONTEXT_EVENTS`) | bridge table | -- | itself (51-55) | exact |
| `E/domain/components/hooks/partition.ts` (`nonToolMatcherCondition`, new `MatcherMismatch` record) | domain | transform | `MismatchedHook` + `partitionHandlers` | exact |
| `E/domain/components/hooks.ts`, `E/domain/hooks-composition.ts`, `E/domain/hooks-resolution.ts`, `E/domain/resolver-types.ts`, `E/domain/plugin-resolver.ts` (carry the new record) | domain plumbing | transform | the `mismatched` / `hookTypeMismatches` route | exact |
| `E/shared/notification-types.ts` (`Reason`), `notification-wire.ts` (`REASONS`), `notify-reasons.ts` (`CommandPrivateReason`) | closed set | -- | commit `28428f0b` | exact |
| `E/orchestrators/plugin/{shared,install-flow-ledger,install-cascade.messaging,install-outcome,enable-disable,update-swap,update-row,info}.ts`, `orchestrators/reconcile/{apply,apply-outcomes,notify}.ts`, `orchestrators/import/execute.ts` (route the new signal) | orchestrators | request-response | commits `12e22e9a`, `0abac52c`, `a3ba435a`, `bfc797b8`, `0624dc7d`, `1a4d1d9c`, `14de8d40` | exact |
| `features/hook/model-switch.feature` (NEW) + `features/step_definitions/hook/model-switch.steps.ts` (NEW) | cucumber | request-response | `features/hook/prompt-expansion.feature`, `features/step_definitions/hook/additional-context.steps.ts` | role-match |
| `features/lib/scripted-model/extension.ts` (a second model) + `features/support/world.ts` (a model-switch method) | harness | request-response | `extension.ts:289-320` (`createFauxCore`, `registerProvider`); `world.ts:1380, 1584` (`set_model`) | role-match |
| `docs/hooks-compatibility.md`, `docs/research/claude-hooks-vs-pi-events.md`, `docs/research/claude-model-switch-hooks.md` (NEW), `docs/output-catalog.md`, `.planning/{PROJECT,BACKLOG,ROADMAP}.md` | docs | -- | `docs/research/claude-hook-sources.md`, `docs/research/claude-hook-handler-types.md` | exact |
| `test/architecture/catalog-uat/fixtures/{plugin-install,plugin-info}.ts` + counters | catalog fixtures | -- | `"success-with-hook-type-mismatch"`, `"available-with-hook-type-mismatch-note"` | exact |

## Pattern Assignments

### 1. `E/bridges/hooks/payloads/post-model-switch.ts` (payload translator)

**Analog:** `E/bridges/hooks/payloads/user-prompt-expansion.ts` (63 lines). Paired test: `test/bridges/hooks/payloads/user-prompt-expansion.test.ts` (`CONTEXT` fixture at lines 15-19, `deepStrictEqual` of payload and `Object.keys` order).

**Shape to copy** (lines 5-31, 48-63): a type-only import of the Pi event and `TranslationContext`; an exported synthetic-event interface; an exported stdin interface; one exported pure function that spreads optional keys only when defined.

```ts
export interface UserPromptExpansionEvent {
  readonly command_name: string;
  ...
  readonly input: InputEvent;
}
export function translateUserPromptExpansion(event: UserPromptExpansionEvent, ctx: TranslationContext): UserPromptExpansionStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "UserPromptExpansion",
    ...
    ...(event.command_source === undefined ? {} : { command_source: event.command_source }),
```

Apply: a synthetic `PostModelSwitchEvent` that the `model_select` handler builds from Pi's `ModelSelectEvent` plus `ctx.getContextUsage()` and the mapped `source`. The translator stays pure; every "left out when unknown" field (D-RG3-03) uses the `...(x === undefined ? {} : { x })` spread. `ctx.model?.id` is already on the context (`translation-context.ts:137`, spread as `...(model ? { model } : {})`), but `model_select` sends `to_model`/`from_model` from the event, not from `ctx.model`.

**Gates that notice the new file:**

- `test/architecture/hooks-translators.test.ts` pins the file name and export per event: `EVENT_TO_KEBAB` (line 37), `EVENT_TO_TRANSLATOR_EXPORT` (line 58), `LOCAL_DISPATCHABLE` (line 15-24), the two expected arrays at lines 104 and 117. The file must be `payloads/post-model-switch.ts` and export `translatePostModelSwitch`, and these four lists gain a row. The test also calls each translator through `buildPayload`; read its call site at lines 125+ before choosing the synthetic event's shape.
- Source/test pairing (`scripts/check-corresponding-tests.mjs`, `npm run test:corresponding`): a source file `E/x/y.ts` needs `test/x/y.test.ts`. 100% direct coverage of the pair (`test:coverage:direct:all`).
- `prompt_id`: no module in `E/` produces one (`grep -rn "prompt_id\|promptId" E` is empty). No analog; D-RG3-03 says "follow the payload builder of Phase 1" but the tree holds no such field. Planner decision needed: either send none now or add the source as part of this phase.

### 2. Canonical model-name table and fold (domain, pure)

**Analogs:** `STOP_FAILURE_ERROR_TYPES` (`E/domain/components/hook-events.ts:224-244`) for the closed table with an upstream-version comment; `E/domain/components/hooks/builtin-mcp-tool-names.ts` (+ test `test/domain/components/hooks/builtin-mcp-tool-names.test.ts`) for a pure fold with named candidates.

```ts
// hook-events.ts:215-244
 * These are Claude Code's error types (its payload schema and its
 * matcher list), with the newer types at the end (D-BG-301). ...
const STOP_FAILURE_ERROR_TYPES = [ "rate_limit", ... ] as const;
export type StopFailureErrorType = (typeof STOP_FAILURE_ERROR_TYPES)[number];
```

Apply: `const CLAUDE_MODEL_NAMES = [...] as const` with "pinned to Claude Code 2.1.346; can be incomplete" in the comment (D-RG3-01), a `canonicalModelName(id: string): ClaudeModelName | undefined` that lowercases, maps `.` to `-`, finds the longest contained known name. Every row of the probe's table (section 6 of `03-UPSTREAM-PROBE.md`, and the observed ids in section 2) is one test case, the no-name rows included.

**Zone and gates:** place it under `E/domain/` (imports `shared/` only, per `.fallowrc.json` boundaries and ESLint BLOCK C). Both `partition.ts` (domain, install-time never-match check) and the bridge (run-time label and match) consume it, so `domain/` is the one place both may import. Domain modules are network-free by default (BLOCK F); this one touches no git. Fallow dead-code: an export with no production consumer is reported, so export only what `partition.ts` and the bridge use. Complexity: the fold must pass both `sonarjs/cognitive-complexity: 15` and fallow `maxCognitive: 15`; use a table scan, not nested branches.

### 3. Event-admission checklist (every place a new event touches)

Source: probe section 8, re-verified against the tree. "F" = the compiler forces it, "N" = not forced today (item 7 makes it forced).

| Place | Lines | Existing `UserPromptExpansion` row to copy | Paired test that pins it |
|---|---|---|---|
| `E/shared/concerns/hooks.ts` `ClaudeHookEvent` | 58-69 | `\| "UserPromptExpansion"` | `test/shared/concerns/hooks.test.ts:22` (list) |
| `E/domain/components/hook-events.ts` `ADMITTED_EVENT_NAMES` (+ doc comment 38-50), `BUCKET_A_EVENTS`, `_BucketAEventsCoverageProof` | 51-81 | tuple entry, appended last | `test/domain/components/hook-events.test.ts:40-60` (ordered list), `test/architecture/closed-set-enrollment.test.ts:60-78` (count 11 -> 12, comment per event) |
| same file `NON_TOOL_EVENT_FIELDS` | 198-207 | `UserPromptExpansion: "command_name"`; use a new field name (`to_model`) | `test/domain/components/hook-events.test.ts:113` |
| same file `NON_TOOL_EVENT_CLOSED_SETS` | 347-372 | `UserPromptExpansion` is listed in the `Exclude<NonToolEvent, "UserPromptSubmit" \| "Stop" \| "UserPromptExpansion">` key domain and has no set. `PostModelSwitch` is the same kind (no closed set, since D-RG3-01 admits a regex): add it to the `Exclude` list and the comment | `hook-events.test.ts` |
| `E/domain/components/hooks/handler-types.ts` `EVENT_HANDLER_TYPES` | 28-40 | `PostModelSwitch: NO_MODEL_TYPES` (the constant already exists, line 26) | `test/domain/components/hooks/handler-types.test.ts` |
| `E/bridges/hooks/timeout.ts` `BLOCKING_EVENT_DEFAULT_SECONDS` | 75-87 | `UserPromptSubmit: 30` | `test/bridges/hooks/timeout.test.ts` |
| `E/bridges/hooks/hook-payload.ts` `TRANSLATORS`, `REQUIRED_EVENT_FIELDS` | 39-51, 64-76 | `UserPromptExpansion: translateUserPromptExpansion`, `["command_name", "command_args"]` | `test/bridges/hooks/hook-payload.test.ts`, `test/architecture/hooks-translators.test.ts` |
| `E/bridges/hooks/async-rewake/rewake-text.ts` `MATCH_FIELDS` | 18-30 | `UserPromptExpansion: undefined` (named by event alone). Claude Code labels `PostModelSwitch:<canonical>` (D-RG3-01), and the canonical name is not a payload field, so a `"to_model"` field name would label with the raw id. Needs a decision: a canonical-name field in the synthetic event, or a one-off label path | `test/bridges/hooks/async-rewake/rewake-text.test.ts` |
| `E/bridges/hooks/event-router.ts` `CHILD_EVENT_POLICY` | 177-190 | `UserPromptExpansion: "suppress"` with a `// D-PG6-18` comment | `test/bridges/hooks/event-router.test.ts` |
| `E/bridges/hooks/dispatch.ts` switches over `CompositeDispatchEvent`: `showsSystemMessages` (515), `blockNotices` (562-570), `showsFailures` (675-682), `adaptForEvent` (1437-1450), `matchValue` (1530-1544) | | each lists `UserPromptExpansion` beside `UserPromptSubmit` | `test/bridges/hooks/dispatch.test.ts` |
| `E/bridges/hooks/dispatch.ts` `CompositeEventFor`, `CompositeReturnFor` | 1488-1527 | `E extends "UserPromptExpansion" ? UserPromptExpansionEvent` | N: an unlisted event falls to `never` / `undefined` |
| `E/bridges/hooks/event-router.ts` `routedMatcher` | 535-542 | `if (claudeEvent === "UserPromptExpansion") return parseNameMatcher(rawMatcher);` | N |
| `E/domain/components/hooks/partition.ts` `nonToolMatcherCondition` | 57-75 | `if (event === "UserPromptExpansion") return parseNameMatcher(rawMatcher).kind === "invalid-pattern" ? "regex" : null;` | N |
| `E/bridges/hooks/dispatch.ts` `entryFires` | 1640-1660 | `matcherFiresOnCommandName(entry.matcher, (view.event as UserPromptExpansionEvent).command_name)`; `matcherFiresOnCommandName` is at 180-193 and is reusable for a canonical name | N |
| `E/bridges/hooks/wire-protocol.ts` `PLAIN_CONTEXT_EVENTS` | 51-55 | a `ReadonlySet<BucketAEvent>` of `"SessionStart"`, `"UserPromptSubmit"`, `"UserPromptExpansion"` | N; `test/bridges/hooks/wire-protocol.test.ts` |
| `E/bridges/hooks/routing-state.ts` `PROMPT_CONTEXT_EVENTS`, `event-adapters.ts` `hookContextPart` | 127-130; 567-578 | see item 5 | `test/bridges/hooks/routing-state.test.ts:65`, `event-adapters.test.ts` |
| `E/orchestrators/plugin/info.ts:170` `BUCKET_A_EVENTS_SET` | | none: automatic | `test/orchestrators/plugin/info.test.ts` |
| `test/bridges/hooks/hook-labels.test.ts`, `if-field/index.test.ts`, `dispatch-exec.test.ts`, `async-rewake/registry.test.ts`, `test/domain/components/hooks.test.ts` | | name the event in lists | grep `UserPromptExpansion` in each |
| `features/hook/configuration.feature` | | names `UserPromptExpansion` as an admitted event; any list of "unsupported events" with `PostModelSwitch` in it flips | |
| `schema/claude-plugin.schema.json` | | regenerate with `node scripts/generate-wire-schema.mjs` if any wire enum moves (a new reason does) | `test/architecture/wire-schema.test.ts` |
| `docs/hooks-compatibility.md:110, 265, 653`; `docs/research/claude-hooks-vs-pi-events.md:118, 191` | | the "not bridged yet (HKMS-01)" row and the `model_select`: "No analog." row | `docs/hooks-compatibility.md:101` is the `UserPromptExpansion` row to copy; section "### UserPromptExpansion" at line 214 is the section shape |

**Item 7: making the four "N" places compile-forced.** Existing forced idiom to copy, in the same two files:

- `Record<NonToolEvent, ...>` with `as const satisfies` (`hook-events.ts:198-207`).
- Exhaustive `switch` with no `default`: `matcherFiresOnCommandName` (`dispatch.ts:180-193`) and `matchValue` (`dispatch.ts:1530-1544`) return from every arm, and `noImplicitReturns` (TS7030) makes a missing arm a compile error, even when the return type includes `undefined`.
- `assertNever`: `grep -rn "assertNever" E` for the helper's home before adding one.

Apply to `routedMatcher` (replace the `if` chain by a `switch` over `BucketAEvent`, or a `Record<BucketAEvent, "tool" \| "name" \| "none">` table), `nonToolMatcherCondition` (same), `entryFires` (a `Record<CompositeDispatchEvent, ...>` of per-event predicates), `PLAIN_CONTEXT_EVENTS` (a `Record<BucketAEvent, boolean>`). Keep each function under the cognitive-complexity ceiling of 15 (ESLint and fallow disagree on scores; satisfy both).

### 4. `pi.on("model_select", ...)` and the handler of its own

**Analogs:**

1. Subscription shape: the `input` subscriptions (`E/bridges/hooks/event-router.ts:1771-1798`):
   ```ts
   pi.on(
     "input",
     bindWithMode((generation) =>
       expansionInputHandler(runtime, compositeHandlerFor(runtime, "UserPromptExpansion", generation, pi, opts.executor), opts.resolveTypedExpansion),
     ),
   );
   ```
   `bindWithMode` (1596-1612) wraps the callback with the generation guard and `requireNotificationMode(ctx.mode)` (debug-logs and returns `undefined` on a bad mode). `bind` (1590) is the variant with no mode check, which `session_start` and `session_shutdown` use.
2. Handler of its own outside the composite: `E/bridges/hooks/settle.ts`. `beforeSettleHandlerFor(runtime, capturedGeneration, pi, executor)` (183-228) is the shape: generation check, mode check in try/catch with a debug line, work in try/catch with `hookDebugLog(...errorMessage(error))`, never throws (NFR-2). `runStopFailure` (566-610) is the observation-only run: `bucket = runtime.getRoutingBucket("StopFailure")`, a synthetic event, then
   ```ts
   const outcomes = await collectBucketOutcomes(runtime, bucket, event, ctx, pi,
     (entry) => matcherFiresOnClosedSetValue(entry, classifiedError), executor);
   if (capturedGeneration !== runtime.currentGeneration()) { return; }
   ```
   `collectBucketOutcomes` (`dispatch.ts:291-305`) is exported and takes the `matcherFires` predicate, so a handler of its own can pass a canonical-name predicate. It returns every hook's `BucketOutcome` with no short-circuit, and the fold to a context string must be written by the new module (the text of `outcomes[].result` is what `hookOutputs`/`additionalContext` produced).
3. Dispatch gate: `dispatchesInCurrentSession("PostModelSwitch")` (`event-router.ts:199-201`) with `CHILD_EVENT_POLICY.PostModelSwitch = "suppress"`.

Decision for the planner (CONTEXT leaves it open): joining `CompositeDispatchEvent` forces five switch arms plus two conditional types (item 3) for an event that never blocks, shows no stop notice, and returns nothing to Pi. A handler of its own (`E/bridges/hooks/model-switch.ts`, paired `test/bridges/hooks/model-switch.test.ts`) copies `settle.ts` and adds `"PostModelSwitch"` to the `Exclude<DispatchableEvent, ...>` list at `dispatch.ts:951-954`, as `Stop` and `StopFailure` are. The cost: the system-message and failure-notice code lives in `dispatch.ts` (`failureNotices`, `showHookNotice` are exported and `settle.ts` imports them at lines 53-58), so the new handler imports them the same way.

Required: the `model_select` handler must start the hooks and return without awaiting them (D-RG3-05; Pi awaits it inside `setModel`, probe section 7). Copy the un-awaited-promise-with-`.catch` of `lateSessionStartRun` (`event-router.ts:1397-1399`):
```ts
const run = sessionStartHandler(event, ctx).catch((err: unknown) => {
  hookDebugLog(`late SessionStart failed: ${errorMessage(err)}`);
});
```
**Gates that notice:**

- Registration count: `registerHooksBridgeWith`'s doc comment says "exactly 15 pi.on call sites" (event-router.ts:1631-1660) and tests assert `registrations.length === 15` at `test/bridges/hooks/event-router.test.ts:2844, 3787, 3840, 4975`, plus `registrations.slice(0, 15)` at `test/architecture/hooks-lifecycle.test.ts:387`. All move to 16, and the comment's list gains `model_select`.
- `ModelSelectEvent` is not re-exported by `E/platform/pi-api.ts` (the list at lines 53-77 lacks it). The Pi peer chokepoint rule (`pi-peer-chokepoint`, NFR-11) forbids importing `@earendil-works/pi-coding-agent` anywhere else, so add `ModelSelectEvent` to that `export type { ... }` list (alphabetical, between `McpServerConfig` and `RegisteredMcpServer`).
- Fake `pi` in `test/bridges/hooks/event-router.test.ts` records `registrations`; copy how it fires an event to a registered handler.
- Fallow complexity: `registerHooksBridgeWith` is already large; keep the new subscription a one-liner that calls a factory exported from `model-switch.ts` (the `settle.ts` pattern), so the router gains no branches.

### 5. The context slot, "last switch wins", and the 5-second wait

**Analogs, in order of how much to copy:**

1. Buffer with its own owner: `E/bridges/hooks/runtime.ts:323` `const pendingPromptContext = createContextBuffer<PendingPromptContext>();`, exposed at lines 415-417 (`appendPendingPromptContext`, `pendingPromptContextEntries`, `drainPendingPromptContext`), emptied at load by `preparePendingContextForRegistration` (426-429):
   ```ts
   preparePendingContextForRegistration(): void {
     pendingPromptContext.drain();
     pendingFollowUpContext.drain();
   },
   ```
   Members are declared on the `HooksRuntime` interface (lines 150-156). The slot is one more member: `setModelSwitchSlot`, `takeModelSwitchSlot`, and a `.drain` in `preparePendingContextForRegistration` ("a bridge load empties the slot", D-RG3-05). `E/bridges/hooks/runtime.ts` is paired with `test/bridges/hooks/runtime.test.ts`.
2. Generation counter for "a late result of an older switch is dropped": `runtime.advanceGeneration()` / `currentGeneration()` and the `capturedGeneration !== runtime.currentGeneration()` early return (`settle.ts:595-597`, `event-router.ts:365-367`). The slot needs its own counter per switch (a number held with the slot), not the bridge generation.
3. Why a new slot is needed: `dropStalePromptContext` (`dispatch.ts:965-981`) drains `pendingPromptContext` at every `input`, so text placed there at `model_select` time would be dropped by the next prompt.
4. Where it joins the request: `startRun` (`event-router.ts:401-415`) builds the parts through `promptContextParts` (387-399) and `hookContextPart` (`event-adapters.ts:567-578`):
   ```ts
   export function hookContextPart(claudeEvent: "SessionStart" | PromptContextEvent, values: readonly string[]) {
     const texts = values.filter((text) => text.trim().length > 0);
     ...
     return { type: "text", text: `${claudeEvent} hook additional context: ${texts.join("\n")}` };
   ```
   `startRun` is synchronous and called from `createBeforeAgentStartHandler` (340-368), which is already `async` (it awaits `childRootSession`), so the 5-second wait goes inside that async handler before `return startRun(...)`. `hookContextPart`'s first parameter type widens to include `"PostModelSwitch"` (a new type, or add the event to `PromptContextEvent` only if it joins `PROMPT_CONTEXT_EVENTS`; it should not, because that list drives `promptContextParts`' grouping of the buffer and the slot is separate).
5. The timed wait: `settlesWithin(promise, ms)` (`event-router.ts:1344-1356`) is the existing race-with-timer that clears its timer in `finally`, used with `LATE_SESSION_START_WAIT_MS = 10_000` (line 211). Copy it for a 5000 ms wait. There is no injectable clock in the production code: tests of the late SessionStart use real short runs (`test/bridges/hooks/event-router.test.ts:4276-4350`) and `mock.timers` appears in the same file; see `test/bridges/hooks/event-router.test.ts` for how it fakes timers (`grep -n "mock.timers" test/bridges/hooks/event-router.test.ts`). If the planner moves the 5 s constant, pass it as a parameter with a default, per CONVENTIONS "dependency injection over test-only seams", never as a module seam.

**Gates:** `no-test-only-production-surface.test.ts` forbids an export that only a test uses; fallow's `unused-export` does the same. Keep `settlesWithin` private to the module that uses it, or export it once and import it in both. If `settlesWithin` moves out of `event-router.ts`, the two modules now share it, so it needs its own source-test pair or must stay where it is and be passed in as a function argument.

### 6. The install-time "matcher matches no table name" report

**Analog (whole chain):** `{hook type mismatch}` (D-RG1-02), commits in landing order: `28428f0b` (reason), `0abac52c` (install row), `12e22e9a` (ledger signal), `a3ba435a` (apply), `bfc797b8` (dependency row), `0624dc7d` (enable), `1a4d1d9c` (import), `14de8d40` (info note). `git show --stat <sha>` lists every file and test per step.

Chain, copy line by line, one new name beside each:

| Step | Existing | File:lines |
|---|---|---|
| record type | `MismatchedHook { event, matcher, handlerType }`, `HooksPartition.mismatched` | `E/domain/components/hooks/partition.ts:21-34` |
| where it is recorded | `partitionHandlers` pushes `mismatched.push({ event, matcher, handlerType })`; `dropUnusableGroup` re-checks | `partition.ts:102-136` |
| carried | `hooks.mismatched` -> `resolution.hookTypeMismatches = [...hooks.mismatched]` | `E/domain/hooks-resolution.ts:77-79`; `E/domain/components/hooks.ts:243-255, 434`; `E/domain/hooks-composition.ts:55, 419` |
| schema | `hookTypeMismatches: Type.TOptional<Type.TArray<...MismatchedHookSchema>>` with drift checks | `E/domain/resolver-types.ts:215-224` (read the `MismatchedHookDriftCheck` definitions above it) |
| resolver arm copy | `...(partial.hookTypeMismatches !== undefined && { hookTypeMismatches: partial.hookTypeMismatches })` | `E/domain/plugin-resolver.ts:219-221` |
| reason token | `"hook type mismatch"` in `Reason`, `REASONS`, `CommandPrivateReason` | `E/shared/notification-types.ts` (tail of `Reason`), `E/shared/notification-wire.ts:162-166`, `E/shared/notify-reasons.ts:396-400` |
| one token per plugin | `if ((installCtx.resolved.hookTypeMismatches?.length ?? 0) > 0) reasons.push("hook type mismatch")` | `E/orchestrators/plugin/install-flow-ledger.ts:488-492` |
| ledger signal | `hookTypeMismatch: true` in `LedgerDegradationSignals`; `...(hookTypeMismatches.length > 0 && { hookTypeMismatch: true })` | `E/orchestrators/plugin/shared.ts:120-126`; `install-outcome.ts:1831-1850` |
| ordered reasons for enable | `ledgerHookReasons(signals)` | `shared.ts:216-229` |
| cascade member row | `if (member.hookTypeMismatch === true) reasons.push("hook type mismatch")` | `E/orchestrators/plugin/install-cascade.messaging.ts:245-257` |
| debug line | `logHookTypeMismatches` | `shared.ts:198-206`, called at `install-outcome.ts:1451` |
| info note text | `hookTypeMismatchText(hook)` | `shared.ts:188-196`; used at `E/orchestrators/plugin/info.ts:1123` |
| apply/import/update/enable plumbing | the other eight files in the classification row | `orchestrators/reconcile/{apply,apply-outcomes,notify}.ts`, `orchestrators/import/execute.ts`, `orchestrators/plugin/{enable-disable,update-swap,update-row,install-cascade}.ts` |

**Decision for the planner:** a second record (`MatcherMismatch`, beside `MismatchedHook`) with its own resolver field, or the same record with a `kind`. CONTEXT says "a new record beside `mismatched`", so the new record needs its own `Schema` and drift checks in `resolver-types.ts`, and a new signal beside `hookTypeMismatch`. Whether the reason token is the same as `hook type mismatch` is settled in CONTEXT: a new token (recommended `hook matcher mismatch`).

**Where the never-match test goes:** `partition.ts:matcherCondition` (112-125) returns a `MatcherCondition | null` that drops the group. The new check runs after `matcherCondition` returns `null` for `PostModelSwitch`, inside `partitionGroups`, and does not drop; it pushes onto a new array passed beside `mismatched`. `nonToolMatcherCondition` stays as the drop rule (invalid regex only, like `UserPromptExpansion`). The check: `parseNameMatcher(matcher)`, then `name-set` with no member in the table, or `regex` that matches no table name; `match-all` never mismatches.

**Gates that notice a new `Reason`:**

- `test/architecture/notify-closed-set-locks.test.ts`: `REASON_ENROLLMENT: Record<Reason, true>` (line ~123) and the count in the test title and assert (`83` -> `84`, lines ~234-249).
- `test/architecture/compat-01-no-expansion.test.ts`: the reason list (add the token at the tail).
- `test/architecture/closed-set-enrollment.test.ts`, `cross-surface-reason-parity.test.ts`, `notify-grammar-invariant.test.ts`, `notify-producer-wire-coverage.test.ts`, `notify-stamp-coverage.test.ts`, `wire-schema.test.ts` (`schema/claude-plugin.schema.json`; regenerate with `node scripts/generate-wire-schema.mjs`; three enum lists in the schema hold the token at lines ~188, 364, 579).
- `test/shared/{notification-types,notification-wire,notify-reasons}.test.ts`: `test/shared/notify-reasons.test.ts:50-52` is the `satisfies Reason` plus `@ts-expect-error ... FailureReason` pair to copy.
- Catalog: `docs/output-catalog.md` gets a state with a `<!-- catalog-state: success-with-hook-matcher-mismatch -->` comment (copy the block at lines 697-709), and one for the `info` note (copy line ~3354, `available-with-hook-type-mismatch-note`). Fixtures: `test/architecture/catalog-uat/fixtures/plugin-install.ts:187-208` and `fixtures/plugin-info.ts:257-282`. Counters in `catalog-contract.test.ts` (`EXPECTED_STATE_COUNT`, `EXPECTED_UTF8_BYTES`), `catalog-parser.test.ts` (examples length), `catalog-wire.test.ts` (`PRESENTED.length`, `new Set(emittedKeys).size`) all bump, as in `28428f0b` (346 -> 347; 63_726 -> 63_826 bytes; 360 -> 361). The byte count must be recomputed from the real catalog; read it from the failing assertion.
- Grammar: `Reason` tokens read lower-case, two or more words, no leading `requires` (the comment at `notification-types.ts` for `git missing`); a token that reads like a soft-dependency marker is refused.

### 7. Deriving `resume` at `session_start`

**Analog:** the `session_start` callback in `registerHooksBridgeWith` (`event-router.ts:1664-1721`) and `claudeSessionStartSource(event.reason, launch)`; `createLateSessionStartLedger` (`late-session-start.ts:35-62`) for a small per-generation cell the callback writes and a later step reads:
```ts
export function createLateSessionStartLedger(): LateSessionStartLedger {
  let recorded: { ... } | undefined = undefined;
  return { recordDispatch: (...) => { ... }, takeLateRun: (...) => { ... } };
}
```
Apply: a "last seen model id" cell (per bridge generation), written by the `model_select` handler and by `session_start`, read at `session_start` with `event.reason === "resume"`. The event type: `SessionStartEvent` carries `reason` and `previousSessionFile?`; `ctx.model?.id` is the restored model. Where the callback returns early on `reload` (line 1696), the new check goes after that and before the SessionStart dispatch. `E/bridges/hooks/payloads/session-start.ts:112` spreads `ctx.model` into the SessionStart stdin, so the bridge already reads `ctx.model` at this point. A process that starts with a restored session has no earlier model in the cell; that is the named Pi gap case of D-RG3-04.

### 8. Cucumber: feature, steps, and a second model

**Analogs:**

- Feature shape: `features/hook/prompt-expansion.feature` (lines 8-60): `Given pi runs with the scripted model`, a published plugin with `has these hooks, each recording its runs:` (columns `name | event | matcher | form | exit code | stderr`), `the user has run "/claude:plugin install demo@fixtures --scope project"`, `the user has reloaded pi`, `the scripted model plays these steps:`, `When the user prompts "..."`, `Then the hooks record these runs:` (generic: each stdin field is a column by its words, so `to_model` reads `to model`; see `features/step_definitions/hook/runs.steps.ts:62-111` and `features/lib/field-rows.ts`), `Then the model receives these calls:`.
- Where the hook's text shows up: `features/hook/additional-context.feature` and `features/step_definitions/hook/additional-context.steps.ts` read each message of the last call; `callMessageRows(modelCallsOf(logs))` in `features/lib/scripted-model/script.ts`. The context message is hidden (`display: false`) and arrives after the prompt.
- The output of a recording hook for `additionalContext`: `features/lib/hook-files.ts` and `features/lib/hook-recorder.ts:112-124` (`HOOK_MATCHED_OUTPUT`/`HOOK_DEFAULT_OUTPUT`); search `features/hook/prompt-and-stop.feature` line 76 for a scenario whose hook returns context.
- Changing the model in a running Pi: `features/support/world.ts:1584` (`await this.expectSuccess({ type: "set_model", provider: "faux", modelId: "faux-1" })`) and `world.ts:1380` (`private async expectSuccess(request: RpcRequest)`); `features/lib/subagent-hook-session.ts:565` and `features/lib/real-subagent-child.ts:756` send the same request. A new world method (public, e.g. `switchModel(modelId)`) wraps `expectSuccess` and a new `When("the user switches the model to {string}", ...)` step in `features/step_definitions/model.steps.ts` (which already holds the scripted-model steps, line 59-180) or a new `hook/model-switch.steps.ts`. In RPC mode `set_model` is the `sdk` source (D-RG3-04), so every RPC scenario reads `source: sdk`. `command`, `picker`, `resume` need the terminal Pi (`features/lib/pi-tui.ts`, `scripted-model/terminal-turn.ts`); check what `sendTerminalTurn` can do before promising a `command` scenario.
- A second model: `features/lib/scripted-model/extension.ts:289` calls `createFauxCore({})`, which defaults to one model, `faux-1` (`pi-ai/dist/providers/faux.js:328-340`: `options.models?.length ? options.models : [{ id: "faux-1", ... }]`). Register a second with `createFauxCore({ models: [{ id: "faux-1" }, { id: "<name>" }] })`; the provider's `models:` mapping at lines 311-319 already maps over `faux.models`, so no other line changes. To exercise the canonical-name matcher, the second id should fold (for instance `claude-opus-4-6`-shaped), which also needs the `cost` and `contextWindow` fields the mapping copies.

**Gates that notice the feature:**

- `npm run check:features` (`scripts/check-features.mjs`): fails on an unused step definition, an undefined or ambiguous step, a step whose text is a regular expression, a catch-all file name (`common`, `shared`, `utils`, `helpers`, `support`, `misc`, `hooks`), and files that break `.agents/skills/cucumber/rules/{steps,features,layout}.md`. Read those three rule files before writing.
- `test/architecture/behavioral-shard-coverage.test.ts`: a feature file must sit in exactly one shard of each profile in `.github/workflows/ci.yml` and `cucumber.json`. `features/hook/` is already a shard path, so a new file there needs no CI change; a new directory would.
- Per AGENTS.md "Behavioral tests": a user-visible change ships with a scenario that fails without it. D-RG3-05 says each of the three delivery rules has a scenario (finished hooks join the next request; unfinished hooks wait one request more; last switch wins).
- Step definitions live under `features/step_definitions/`, shared code under `features/lib/` or `features/support/`.
- The `world.ts` file carries `fallow-ignore-file unused-class-member`, so a new public method needs no marker.

### 9. Documents

- `docs/research/claude-model-switch-hooks.md` (NEW): copy `03-UPSTREAM-PROBE.md` with its Claude Code version (2.1.346) and date and the "Not verified" list; shape and header: `docs/research/claude-hook-sources.md` (commit `2878f323`) and `claude-hook-handler-types.md` (commit `836126d1`). Code comments cite it by decision ID, never by phase or plan (`.agents/skills/typescript-style/rules/comments.md`; memory "Source comment cleanup policy").
- `docs/hooks-compatibility.md`: the row at line 101 (`UserPromptExpansion`) is the row shape; replace the row at 110, the bullet at 265, and the line at 653; add a `### PostModelSwitch` section after `### UserPromptExpansion` (line 214); matcher row at line 302 is the shape for the matcher entry; the handler-type tables at lines 374-375 list events per handler type.
- `docs/research/claude-hooks-vs-pi-events.md`: rows at lines 118 and 191.
- `.planning/BACKLOG.md:2356` `HKMS-01`; `.planning/PROJECT.md` rows D-RG3-01 to -05 (AGENTS.md: "When a decision amends a constraint in PROJECT.md, add its ID to the constraint").
- Docs prose goes through the `simple-english` and `humanizer` skills (AGENTS.md, readme and changelog skills).
- CHANGELOG entry: one bullet per PR (`.agents/skills/changelog/SKILL.md`). Version bump is offered before the PR, not part of this phase's plan files.

## Shared Patterns

### Generation guard and notification-mode guard on every Pi callback
**Source:** `E/bridges/hooks/event-router.ts:1590-1612` (`bind`, `bindWithMode`), `settle.ts:183-205`.
**Apply to:** the `model_select` subscription, the slot read in `before_agent_start`. No throw may leave a handler (NFR-2): wrap in try/catch and `hookDebugLog(\`...: ${errorMessage(err)}\`)`.

### Debug logging, no `console`, no `process.stdout`
**Source:** `E/shared/debug-log.ts` `hookDebugLog`. `architecture/no-console` and `no-stdio` (fallow rule pack `rule-packs/architecture.json`) fail any other output. User-visible text goes through `shared/notification-dispatch.ts` only (`notify-chokepoint`).

### Closed tables as `Record<Union, ...>` with `as const satisfies`
**Source:** `hook-events.ts:198-207`, `handler-types.ts:28-40`, `timeout.ts:75-87`, `hook-payload.ts:49-76`. A new event member fails to compile at every such table; this is what makes item 7 work.

### Dependency a test must replace is a parameter, never a module seam
**Source:** CONVENTIONS.md "Dependency injection over test-only seams"; `compositeHandlerFor(..., executor = routeHookHandler, tools = createHookToolView(pi))` (`dispatch.ts`); `collectBucketOutcomes(..., executor = routeHookHandler)` (line 298). Apply to the clock of the 5-second wait and to the executor of the new handler.

### Test layout
**Source:** `.agents/skills/typescript-unit-tests/SKILL.md`; sample files above use `// arrange` / `// act` / `// assert` and `node:test` + `node:assert/strict`, with `.ts` import specifiers, type-only imports last. Each source file under `E/` needs `test/<same path>.test.ts` (check: `npm run test:corresponding`) with 100% direct coverage (`npm run test:coverage:direct:all`; a gap fails `npm run check`, not the pre-commit hook for unstaged pairs).

### Output and architecture gates the new modules sit under
- `.fallowrc.json` boundaries: `bridges-hooks` may import `domain`, `shared`, `platform`, `persistence`, `transaction` only per its allow-list; it may not import another bridge kind. `domain/` imports `shared/` only. `orchestrators/` may import `domain/` and `bridges/` as today, and never `platform/git` (BLOCK F).
- Network: no new module here touches git or fetch. The `NETWORK_SEAMS` list stays unchanged.
- Comments cite decision IDs (`D-RG3-01`...), never phase or plan numbers.

## No Analog Found

| File / Need | Role | Data Flow | Reason |
|---|---|---|---|
| `prompt_id` in a hook's stdin | payload field | transform | No module in `E/` produces a prompt id. The common fields in translators are `session_id`, `transcript_path`, `cwd` only. |
| An injectable clock for a timed wait | helper | event-driven | `settlesWithin` (`event-router.ts:1344`) uses the global `setTimeout` with a module constant; tests use `mock.timers`. The planner picks a parameter with a default. |
| Pi's `model_select` handler in production code | subscription | event-driven | No `pi.on("model_select")` exists; `grep "model_select" E` is empty. |
| A scenario step that changes the model | step | request-response | `set_model` is sent only at session setup (`world.ts:1584`, two library files); no step lets a scenario call it. |
| The `info` note for "matcher matches no table name" | note text | transform | New wording; copy only the helper shape of `hookTypeMismatchText` (`shared.ts:188-196`). |

## Five analogs the planner most needs

1. `E/bridges/hooks/settle.ts` (`beforeSettleHandlerFor`, `runStopFailure`) plus exported `collectBucketOutcomes` (`dispatch.ts:291-305`): the handler-of-its-own pattern, outside `CompositeDispatchEvent`.
2. `E/bridges/hooks/event-router.ts` `lateSessionStartRun` + `settlesWithin` (1344-1409): un-awaited hook run with `.catch`, and the timed race with a cleared timer; `startRun`/`createBeforeAgentStartHandler` (340-415): where the slot joins and where the 5 s wait goes.
3. The `{hook type mismatch}` commit chain (`28428f0b`, `0abac52c`, `12e22e9a`, `a3ba435a`, `bfc797b8`, `0624dc7d`, `1a4d1d9c`, `14de8d40`): every file and gate (closed-reason locks, wire schema, catalog counters) for item 6.
4. The `UserPromptExpansion` rows across `hook-events.ts`, `handler-types.ts`, `timeout.ts`, `hook-payload.ts`, `rewake-text.ts`, `CHILD_EVENT_POLICY`, plus `payloads/user-prompt-expansion.ts` and `test/architecture/hooks-translators.test.ts` (file name and export name are pinned by that test).
5. `features/lib/scripted-model/extension.ts:289-320` (`createFauxCore({})` with one model) and `features/support/world.ts:1380, 1584` (`set_model` over RPC): the harness needs a second model and a public switch method before any scenario can exist.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{bridges/hooks,domain,shared,orchestrators/plugin,platform}`, `test/{bridges/hooks,domain/components,architecture,shared}`, `features/{hook,lib,step_definitions,support}`, `docs/`, `scripts/`.
**Files scanned:** about 70 (read or grepped for excerpts).
**Pattern extraction date:** 2026-12-15
