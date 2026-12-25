# Phase 1: Hook Runtime Foundation - Pattern Map

**Mapped:** 2026-12-14
**Files analyzed:** 27 (3 new source modules, ~16 modified source files, tests, docs, harness)
**Analogs found:** 27 / 27 (paths below are relative to `extensions/pi-claude-marketplace/` unless they start with `test/`, `features/`, `docs/`, or `.planning/`; all are git-tracked)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `domain/components/hooks/handler-types.ts` (NEW) | domain table | transform (pure) | `domain/components/hook-events.ts` (`BUCKET_A_EVENTS` + `_AssertNever` proof), `bridges/hooks/timeout.ts` (`BLOCKING_EVENT_DEFAULT_SECONDS` total record) | exact |
| `domain/components/hooks/partition.ts` | domain | transform | itself, `partitionHandlers` lines 80-96 | self |
| `domain/components/hooks/schema.ts` | domain schema | validation | itself, `HOOK_HANDLER_SCHEMA` `if/then` for `command` | self |
| `domain/components/hooks.ts` (`parseHooksConfig`) | domain | transform | itself (`dropped` beside `value`) | self |
| `domain/hooks-resolution.ts` | domain resolver | transform | `orphanRewake` field, lines 9-17, 208-221 | exact |
| `domain/resolver-types.ts`, `domain/plugin-resolver.ts` | domain types | transform | `orphanRewake` at resolver-types 178, plugin-resolver 192 | exact |
| `orchestrators/plugin/shared.ts` (`LedgerDegradationSignals`, `degradationFromEnable`) | orchestrator helper | transform | `orphanRewake` lines 113-118, 163-172 | exact |
| `orchestrators/plugin/install-outcome.ts`, `install-flow-ledger.ts`, `install-cascade(.messaging).ts`, `install-flow-dependency-ledger.ts`, `update-row.ts`, `update-swap.ts`, `enable-disable.ts`, `import/execute.ts`, `reconcile/apply.ts`, `reconcile/apply-outcomes.ts`, `reconcile/notify.ts`, `orchestrators/types.ts` | orchestrator row builders | request-response | each file's existing `orphanRewake` line (site list in RESEARCH Q3) | exact |
| `orchestrators/plugin/info.ts` | orchestrator | request-response | `projectDroppedHookEntries` (line 742) | role-match |
| `shared/notification-types.ts`, `shared/notify-reasons.ts`, `shared/notification-wire.ts` | shared closed set | config | `"orphan rewake"` member at types:49, reasons:398, wire:117 | exact |
| `bridges/hooks/hook-payload.ts` (NEW) | bridge leaf | transform | `bridges/hooks/dispatch-exec.ts` `TRANSLATORS` (144-156), `REQUIRED_EVENT_FIELDS` (327), `buildPayload` (341-375) | exact (move) |
| `bridges/hooks/async-rewake/registry.ts` | bridge | event-driven | line 153 table + line 373 call, to be replaced by `buildPayload` | self |
| `bridges/hooks/handler-router.ts` (NEW) | bridge executor | request-response | `dispatchHookExec` (dispatch-exec.ts 182-215), `HookExecutor` (dispatch.ts 144-150) | role-match |
| `bridges/hooks/dispatch.ts` | bridge | event-driven | `hookIdentity` 230-240, default `executor: HookExecutor = dispatchHookExec` (lines 315, 1034, 1325) | self |
| `bridges/hooks/timeout.ts` | bridge | transform | itself, lines 31-110 | self |
| `bridges/hooks/hook-env.ts` | bridge | transform | `prepareHookEnv` 87-122 | self |
| `test/domain/components/hooks/handler-types.test.ts` (NEW) | test | -- | test pinning `BUCKET_A_EVENTS` / `timeout.test.ts` | role-match |
| `test/bridges/hooks/hook-payload.test.ts` (NEW), `handler-router.test.ts` (NEW) | test | -- | `test/bridges/hooks/dispatch-exec.test.ts` lines 1276-1403 (buildPayload debug text) | exact (move) |
| `test/bridges/hooks/hook-env.test.ts`, `timeout.test.ts` | test | -- | themselves | self |
| `test/architecture/notify-closed-set-locks.test.ts`, `compat-01-no-expansion.test.ts`, `catalog-uat/catalog-contract.test.ts` + `catalog-uat/fixtures/plugin-install.ts` | architecture tests | -- | the `orphan rewake` entries | exact |
| `features/lib/run-tokens.ts` / `features/lib/hook-run-tokens.ts`, `features/lib/pi-process.ts`, `features/lib/hook-files.ts`, `features/step_definitions/hook/runs.steps.ts`, `test/architecture/run-tokens.test.ts` | harness | -- | `{tool use <n>}` / `{milliseconds}` tokens | role-match |
| `docs/research/claude-hook-handler-types.md` (NEW) | doc | -- | `docs/research/claude-hook-config-syntax.md` header | exact |
| `docs/output-catalog.md` | doc | -- | `{orphan rewake}` entry lines 675-690, 2296-2301 | exact |
| `docs/env-vars.md`, `docs/hooks-compatibility.md`, `.planning/BACKLOG.md` | doc | -- | existing tables | self |
| `.planning/PROJECT.md` (D-RG1-01..03) | decision rows | -- | D-CF5-16 at line 2518 | exact |

## Pattern Assignments

### `domain/components/hooks/handler-types.ts` (NEW, closed domain table)

**Analog 1 -- completeness proof** (`domain/components/hook-events.ts` lines 64-80):
```ts
type _AssertNever<T extends never> = T;
type _UnregisteredHookEvent = Exclude<ClaudeHookEvent, (typeof ADMITTED_EVENT_NAMES)[number]>;
type _BucketAEventsCoverageProof = _AssertNever<_UnregisteredHookEvent>;

export const BUCKET_A_EVENTS = ADMITTED_EVENT_NAMES satisfies readonly Exclude<
  ClaudeHookEvent,
  _BucketAEventsCoverageProof
```
**Analog 2 -- total record keyed by `BucketAEvent`** (`bridges/hooks/timeout.ts` lines 45-80): `const BLOCKING_EVENT_DEFAULT_SECONDS: Record<BucketAEvent, number | undefined> = { SessionStart: undefined, UserPromptSubmit: 30, ... }`, with a doc comment that says "Total rather than `Partial` on purpose: a new `BucketAEvent` is a compile error at this literal". Copy that shape for `Record<BucketAEvent, readonly HandlerType[]>` and `Record<HandlerType, number>` (600/600/600/30/60). The runnable set (`command` only) should be a `const` tuple with a derived union so the router's `Record<RunnableHandlerType, …>` is total.
Imports: `import type { BucketAEvent } from "../hook-events.ts";` only (domain depends on shared only).

### `domain/components/hooks/partition.ts` (three results)

**Current code** (lines 80-96) -- the one branch to replace with the classifier:
```ts
for (const handler of group.hooks) {
  if (handler.type === "command") {
    supportedHandlers.push(handler);
  } else {
    dropped.push({ kind: "handler", event, matcher, handlerType: handler.type });
  }
}
```
`DroppedHook` union at lines 15-23 and `HooksPartition { supported; dropped }` at 25-28: add the mismatch list as a sibling readonly array (e.g. `mismatched`), not a new `DroppedHook` arm, since it must not feed `unsupported`. Watch both complexity gates (cognitive 15): put the classification in `handler-types.ts`, keep the loop a switch on its result.

### `domain/hooks-resolution.ts` + `resolver-types.ts` + `plugin-resolver.ts`

Copy `orphanRewake` exactly:
- `HooksResolution` field (hooks-resolution.ts 9-17): `orphanRewake?: boolean; droppedHooks?: DroppedHook[];`
- set in `recordHooksConfig` (lines 208-221): `if (hasOrphanRewake(hooks.value)) { resolution.orphanRewake = true; }` -- the new flag/list is set from `hooks.mismatched.length > 0`. Emit the one `hookDebugLog` line here or in `parseHooksConfig`'s caller (CONTEXT: at parse for install/update/enable). Note: `domain` may not import `shared/debug-log.ts` unless the fallow zone allows `domain -> shared` (it does: "Depends on: shared/ only").
- typebox field (resolver-types.ts 178): `orphanRewake: Type.TOptional<Type.TBoolean>;`
- copy-through (plugin-resolver.ts 192): `...(partial.orphanRewake !== undefined && { orphanRewake: partial.orphanRewake }),`

### Orchestrator row builders (reason carriers)

**`orchestrators/plugin/shared.ts`** lines 113-118 and 163-172:
```ts
readonly orphanRewake?: boolean;
...
...(result.orphanRewake === true && { orphanRewake: true }),
```
**`install-outcome.ts`** 1853-1861 (`ledgerDegradationSignals`, `Pick<LedgerDegradationSignals, "orphanRewake" | "degradedKinds">` -- widen the Pick).
**`install-flow-ledger.ts`** 480-485:
```ts
const reasons: ContentReason[] = [];
if (installCtx.resolved.orphanRewake === true) {
  reasons.push("orphan rewake");
}
```
**`install-cascade.messaging.ts`** 136 (Pick) and 250-251 (push), **`update-row.ts`** 145:
`...(outcome.orphanRewake === true ? (["orphan rewake"] as const) : []),` plus comment at 192 (moves nothing).
Remaining sites from RESEARCH Q3 table: `install-cascade.ts:431`, `install-flow-dependency-ledger.ts:167`, `update-swap.ts:1741`, `enable-disable.ts:518,2976,3266`, `import/execute.ts:1321`, `reconcile/apply.ts:991-994`, `reconcile/apply-outcomes.ts:156,216`, `reconcile/notify.ts:998,1051,1125`, `orchestrators/types.ts:392`. Order: place the new reason right after `orphan rewake` in every push sequence so the brace order is stable.
Pitfall (memory "optional-field silent-omission"): the field is optional, so grep every `orphanRewake` site; the compiler will not.

### `orchestrators/plugin/info.ts`

Analog `projectDroppedHookEntries` (lines 742-768): dedupe by `` `${drop.event}\u0000${matcher}` `` and push a `HookSummaryEntry`. The mismatch line needs event, matcher, type, cause, so it likely needs its own entry kind in `shared/concerns/hooks.ts` rather than `{kind:"lenient", supported:false}`. Installed arm reads `record.hookEntries` only (INFO-11) -- planner must confirm whether the current hooks file is readable there (CONTEXT line 100).

### Closed reason set

- `shared/notification-types.ts` line 49 and `shared/notify-reasons.ts` line 398: add `| "hook type mismatch"` after `| "orphan rewake"`, with a rationale comment like its neighbours.
- `shared/notification-wire.ts` line 117: `"orphan rewake": true,` -> add sibling.
- `test/architecture/notify-closed-set-locks.test.ts` line 233: `"OUT-08: Reason is the closed 82-entry reason set"` -> 83, plus `REASON_ENROLLMENT` entry.
- `test/architecture/compat-01-no-expansion.test.ts` `EXPECTED_REASONS`: append at the tail with comment (earlier additions append, not insert; the list around line 220 is the existing order).

### `bridges/hooks/hook-payload.ts` (NEW leaf, moved code)

Move verbatim from `bridges/hooks/dispatch-exec.ts`:
- imports lines 86-96 (`translate*` from `./payloads/*`), `hookDebugLog` (76), `import type { DispatchableEvent }` (108)
- `TRANSLATORS` lines 144-156:
```ts
const TRANSLATORS: Record<DispatchableEvent, (event: never, ctx: TranslationContext) => unknown> = {
  SessionStart: translateSessionStart,
  ...
  UserPromptExpansion: translateUserPromptExpansion,
};
```
- `REQUIRED_EVENT_FIELDS` (327) and `buildPayload(claudeEvent, event, transCtx)` (341-375); keep the name so the debug text `buildPayload: <event> event missing required field …` stays.
Then `async-rewake/registry.ts` line 373 `TRANSLATORS[entry.claudeEvent](event as never, transCtx)` becomes `buildPayload(entry.claudeEvent, event, transCtx)` and its table at 153 goes. Do not re-export from `bridges/hooks/index.ts` (`test/bridges/hooks/index.test.ts` 93-94). Move the buildPayload tests (`dispatch-exec.test.ts` 1276-1403) to `test/bridges/hooks/hook-payload.test.ts` (source/test pairing gate). Run `npx fallow dupes` after; re-check the marker near registry.ts ~512.

### `bridges/hooks/handler-router.ts` (NEW default executor)

**Signature to write out** (copy from `dispatch.ts` 144-150, do NOT import the type from dispatch.ts -- cycle, RESEARCH Pitfall 5):
```ts
export type HookExecutor = (
  entry: RoutingEntry, event: unknown, ctx: ExtensionContext,
  pi: ExtensionAPI | undefined, runtime: HooksRuntime,
) => Promise<HookExecResult>;
```
**Delegate** `dispatchHookExec` (dispatch-exec.ts 182-189; async branch at 191-215 returns `{ kind: "noop" }`). Imports follow dispatch-exec.ts 108-117 type-import block (`ExtensionAPI, ExtensionContext` from `../../platform/pi-api.ts`, `HookExecResult` from `./exec-result.ts`, `RoutingEntry` from `./routing-state.ts`, `HooksRuntime` from `./runtime.ts`).
Spec table: `Record<RunnableHandlerType, { execute: …; dedupeKey(entry): string }>`. The `command` `dedupeKey` is the body of `hookIdentity` (dispatch.ts 230-240):
```ts
return JSON.stringify([entry.resolvedSource, decl.type, decl.shell ?? "bash",
  decl.command, decl.args ?? null, decl.if ?? ""]);
```
In `dispatch.ts`, replace `import { dispatchHookExec } from "./dispatch-exec.ts";` (line 72) with the router and change the three defaults at lines 315, 1034, 1325.

### `bridges/hooks/timeout.ts`

Keep `BLOCKING_EVENT_DEFAULT_SECONDS` (45-80) and `capSessionEndTimeout` (86-101); replace `COMMAND_DEFAULT_SECONDS = 600` (line 38) with the type default from `handler-types.ts`, add a `handlerType` parameter to `resolveTimeoutSeconds`, and rewrite the comment at 31-37 (it says no other type has a default). Precedence: declared > event default > type default.

### `bridges/hooks/hook-env.ts`

`prepareHookEnv` lines 87-122. Add the three variables after the `claudeSessionEnvFor` spread (the last spread, D-91-02), so neither `process.env` nor `extra` wins:
```ts
...claudeSessionEnvFor(transCtx.sessionId),
CLAUDE_CODE_CHILD_SESSION: "1",
CLAUDE_PID: String(process.pid),
...(transCtx.effort !== undefined && { CLAUDE_EFFORT: transCtx.effort.level }),
```
`HookEnvContext` (lines 23-28) must gain `effort` (Pick from `TranslationContext`, translation-context.ts line 67). Do not touch `shared/session-env.ts` (writes `process.env`, HVAR-01). Tests: `test/bridges/hooks/hook-env.test.ts` first test uses `assert.deepStrictEqual` on the whole env; add `CLAUDE_EFFORT` to `mutatedKeys` if set on `process.env`. HENV-02 drift guard: `test/architecture/hooks-async-rewake.test.ts` line 278.

### Cucumber harness

- Token module analog: `features/lib/hook-run-tokens.ts` (header lines 1-19 document each token and its D-id; `hookRunTokens(runs)` returns a `HookRunTokenOf` lookup). A `{pi pid}` token keyed by `CLAUDE_PID` fits here, or in `features/lib/run-tokens.ts` `RunTokens` if the pid is per-world (planner choice; `RunTokens` is built per scenario, see `test/architecture/run-tokens.test.ts` `runTokens()` helper lines 22-30).
- Pid source: `features/lib/pi-process.ts` line 133 `private readonly child: PiChild;` -- add a getter like the existing `get idle()` (192) / `get stderrText()` (206).
- `features/step_definitions/hook/runs.steps.ts` lines 103-125: `runRecord` maps env cells through `cell(value, tokens, ordinals)`; the pid token is applied there. Table headers in about 22 feature files gain `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` columns (scripted edit).
- `features/lib/hook-files.ts`: add a non-command handler form for the third-result scenario (must carry `prompt`, Pitfall 9).

### Docs

- `docs/research/claude-hook-handler-types.md`: copy the header of `docs/research/claude-hook-config-syntax.md` (title, `**Audited:** <date> **Confidence:** …` with sources), then tables.
- `docs/output-catalog.md`: copy entry at lines 675-690 (`● helper v1.0.0 (installed) {orphan rewake}` + one paragraph naming severity `info`, one per plugin). Update counters in `test/architecture/catalog-uat/catalog-contract.test.ts` (`EXPECTED_STATE_COUNT = 346`, `EXPECTED_UTF8_BYTES = 63_726`, etc.) and add a fixture beside `catalog-uat/fixtures/plugin-install.ts` lines 145/177 (`reasons: ["orphan rewake"]`).
- `.planning/PROJECT.md` row format (line 2518):
```
| **D-CF5-16 (component-features, Phase 5, settled autonomously, DUBIOUS-CHOICES P5-DC-02): <bold decision sentence>**. | <rationale> | -- Deferred |
```
New rows D-RG1-01..03 as `(runtime-gaps, Phase 1, settled autonomously)`; D-RG1-03 amends D-CF5-16 (edit that row's outcome cell to reference D-RG1-03, per AGENTS.md "add its ID").

## Shared Patterns

- **Closed sets are total records / tuples with a compile-time proof** (`hook-events.ts` 64-80, `timeout.ts` 45-80). Apply to handler-types table and router spec table.
- **Optional degradation signal spread** `...(x === true && { field: true })` (`plugin/shared.ts` 167). Apply to every row carrier.
- **Debug output only through `hookDebugLog`** (`shared/debug-log.ts`); never console.
- **Type imports last, `.ts` extensions, alphabetized groups** (see dispatch-exec.ts 72-117).
- **Comments cite D-/requirement IDs, no phase/plan refs.**

## No Analog Found

None. Every new file is a move of existing code or a copy of an existing closed table.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{domain,bridges/hooks,orchestrators,shared}`, `test/architecture`, `features/lib`, `features/step_definitions/hook`, `docs/`, `.planning/PROJECT.md`
**Files scanned:** ~30
**Pattern extraction date:** 2026-12-14

## Questionable decisions

- The mismatched hooks are proposed as a sibling array on `HooksPartition` rather than a new `DroppedHook` arm, so they do not feed `unsupported`. A maintainer may prefer a new arm.
- The `{pi pid}` token location (`hook-run-tokens.ts` vs `run-tokens.ts`) is left to the planner.
- Many row-builder line numbers come from RESEARCH Q3 and were not all re-read here.
