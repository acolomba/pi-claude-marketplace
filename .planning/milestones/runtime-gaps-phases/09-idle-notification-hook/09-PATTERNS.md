# Phase 9: Idle Notification Hook - Pattern Map

**Mapped:** 2026-12-19 (HEAD `c6719236`)
**Files analyzed:** 7 new source or test files, 2 new feature-side files, 1 new doc, about 30 changed files
**Analogs found:** 10 / 10 new files

All paths are relative to the repository root. `<EXT>` is `extensions/pi-claude-marketplace`. Every analog named here is a tracked file (checked with `git ls-files`).

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `<EXT>/bridges/hooks/payloads/notification.ts` | payload translator | transform (pure) | `<EXT>/bridges/hooks/payloads/post-model-switch.ts:1-60`, `payloads/subagent-start.ts` (43 lines) | exact |
| `test/bridges/hooks/payloads/notification.test.ts` | unit test | | `test/bridges/hooks/payloads/post-model-switch.test.ts:1-30` | exact |
| `<EXT>/bridges/hooks/idle-clock.ts` | pure state machine, injected timer | event-driven | `createBackgroundUpdate` in `<EXT>/orchestrators/marketplace/background-update.ts:80-125` (armed/stopped flags, unref timer, `onShutdown` stop) | role-match |
| `test/bridges/hooks/idle-clock.test.ts` | unit test, mock timers | | `observeTimers` in `test/orchestrators/marketplace/background-update.test.ts:86-106` | exact |
| `<EXT>/bridges/hooks/idle-notification.ts` | Pi glue (handlers, key listener, fire) | event-driven, fire-and-forget | `startSwitchRun` / `modelSelectHandlerFor` in `<EXT>/bridges/hooks/model-switch.ts:195-317`; key listener `openForkWaitUi` in `<EXT>/edge/fork-wait-ui.ts:28-90` | exact (lane) + role-match (listener) |
| `test/bridges/hooks/idle-notification.test.ts` | unit test | | `test/bridges/hooks/model-switch.test.ts`, `test/edge/fork-wait-ui.test.ts` | role-match |
| `<EXT>/domain/components/hooks/name-verdicts.ts` (optional move) | pure verdict leaf (`node:vm`) | transform | `patternVerdicts` / `matchersMatchingNoModelName` in `<EXT>/domain/components/hooks/claude-model-names.ts:133-194` | exact (moved code) |
| `test/domain/components/hooks/name-verdicts.test.ts` | unit test | | the verdict cases of `test/domain/components/hooks/claude-model-names.test.ts` (move them) | exact |
| `features/hook/idle-notification.feature` | terminal scenarios | | `features/hook/model-switch.feature:119-139` (terminal, hook runs table) | exact |
| `features/lib/background-run-events.ts` | harness Pi extension (bus stand-in + tool) | event-driven | `features/lib/subagent-launch-stand-in.ts:1-110` (emits on `pi.events`), `features/lib/foreign-subagent-tool.ts:1-30` (registers a tool) | exact |
| `docs/research/claude-idle-notification.md` | evidence doc (copy of `09-UPSTREAM-PROBE.md`) | | `docs/research/claude-user-invocable.md:1-25` | exact |

### Changed files

| File | What changes | Pattern source (itself unless named) |
|---|---|---|
| `<EXT>/shared/concerns/hooks.ts:58-72` | `ClaudeHookEvent` gains `"Notification"` | union ends `"SubagentStart" \| "SubagentStop"` |
| `<EXT>/domain/components/hook-events.ts` | `ADMITTED_EVENT_NAMES` (ends line 66), `MatcherRule` (line 134), `MATCHER_RULES` (lines 184-199) and the doc table above it (lines 145-160), the rule paragraphs (171-179) | `PostModelSwitch: "model-name"` row and its paragraph |
| `<EXT>/domain/components/hooks/partition.ts` | `matcherCondition` switch (lines 98-108) gains `case "notification-type": return null;`; `MatcherMismatchedHook` (37-40) widens `event`; `matcherMismatchedHooks` (218-228) reads both events in one verdict run | the `model-name` arm |
| `<EXT>/domain/components/hooks/claude-model-names.ts:136-194` | the vm run takes the names per pattern (or moves to `name-verdicts.ts`) | `SELECTS_NO_NAME`, `patternVerdicts` |
| `<EXT>/domain/components/hooks/handler-types.ts:40` | `Notification: NO_MODEL_TYPES` | `PostModelSwitch: NO_MODEL_TYPES` |
| `<EXT>/domain/resolver-types.ts:122-135` | no change: schema keeps `event: Type.TString`; drift checks still pass | |
| `<EXT>/orchestrators/plugin/shared.ts:226-244` | `hookMatcherMismatchText` branches on `hook.event` | itself |
| `<EXT>/bridges/hooks/event-router.ts` | `CHILD_EVENT_POLICY` (190-212) `Notification: "suppress"`; `routedMatcher` (689-690) gains the arm; `RegisterHooksBridgeOptions` (959-988) gains options; four `pi.on` sites; arm handler registered before line 2080 | `isBackgroundRun` option (975), `model_select` site (2087-2100) |
| `<EXT>/bridges/hooks/dispatch.ts:960-972` | `CompositeDispatchEvent` exclusion gains `"Notification"` | `"PostModelSwitch"` member |
| `<EXT>/bridges/hooks/hook-payload.ts:54,82` | `TRANSLATORS` and `REQUIRED_EVENT_FIELDS` rows | `PostModelSwitch` rows |
| `<EXT>/bridges/hooks/wire-protocol.ts:63` | `Notification: false` | `PostModelSwitch: true` row |
| `<EXT>/bridges/hooks/timeout.ts:87` | `Notification: undefined` | `PostModelSwitch: 30` row |
| `<EXT>/bridges/hooks/async-rewake/rewake-text.ts:31` | `Notification: "notification_type"` | `PostModelSwitch: undefined` row |
| `<EXT>/bridges/hooks/async-rewake/registry.ts:585-603` | `EXIT_HANDLERS` (or `finalizeChild` 605-658) drops Notification | the generation guard at 641-648 |
| `<EXT>/platform/subagent-bus.ts:59-104` | running set, `subagent:async-complete` subscription, `running()` / `onIdle()` | `createSubagentBus`, `completedRunOf` (536-550) |
| `<EXT>/index.ts:178,282-287` | pass the running-set port and the idle options to `registerHooksBridge` | `isBackgroundRun: subagentBus.isBackgroundRun` |
| `test/bridges/hooks/event-router.test.ts:655-693` | the registration order lists gain the four new events | itself |
| `test/platform/subagent-bus.test.ts` | running set cases | `busWithPublisher` 19-41, cap test 111-126 |
| `test/bridges/hooks/async-rewake/registry.test.ts` | Notification exit 0 and exit 2 send nothing | itself |
| pinned tests and fixtures | swap `Notification` for another unsupported event | see "Pinned old state at HEAD" |
| `features/hook/configuration.feature:248,511` | swap the rows | itself |
| docs and records | see "Records and docs" | |

## Pattern Assignments

### Admission tables (D-RG9-03)

**Analog:** the `PostModelSwitch` and `SubagentStart` rows of each table. Every table is typed `Record<BucketAEvent | DispatchableEvent, ...>`, so `npm run typecheck` names each missing row. Add the `MatcherRule` member first (Pitfall 4 of the research): the switches with no `default` arm are `partition.ts:98` and `event-router.ts:683-694`.

`<EXT>/domain/components/hook-events.ts:134,184-199`:
```ts
type MatcherRule = "tool" | "closed-set" | "name" | "model-name" | "none";
...
export const MATCHER_RULES = {
  ...
  UserPromptExpansion: "name",
  PostModelSwitch: "model-name",
  SubagentStart: "name",
  SubagentStop: "name",
} as const satisfies Readonly<Record<BucketAEvent, MatcherRule>>;
```
Doc table row form (line 159): `| PostModelSwitch  | \`to_model\`     | the canonical Claude Code name of the target model (D-RG3-01) |`. Add a paragraph after lines 175-179 in the same form as the `model-name` one.

`<EXT>/domain/components/hooks/partition.ts:98-108`:
```ts
  switch (rule) {
    case "none":
      return null;
    case "name":
      // D-PG6-19: a command name has no closed set; only an invalid pattern drops.
      return parseNameMatcher(rawMatcher).kind === "invalid-pattern" ? "regex" : null;
    case "model-name":
      // D-RG3-02: Claude Code stages every model-name matcher, an invalid
      // pattern included, and runs it for a model it has no name for.
      return null;
  }
```
Differs: `notification-type` returns `null` like `model-name`, so no group drops.

`<EXT>/bridges/hooks/event-router.ts:689-690`: `case "name": case "model-name": return parseNameMatcher(rawMatcher);` — add `case "notification-type":` to the fall-through.

`<EXT>/bridges/hooks/event-router.ts:190-212` (`CHILD_EVENT_POLICY`), the comment form to copy:
```ts
  // Claude Code runs the event for the session's model only, never for a
  // subagent's model.
  PostModelSwitch: "suppress",
```

### Mismatch verdict and note (D-RG9-03, keeps D-RG3-02's one 500 ms run)

**Analog:** `<EXT>/domain/components/hooks/claude-model-names.ts:136-194` and `partition.ts:218-228`.

```ts
const SELECTS_NO_NAME = new Script(
  "for (const source of sources) { let verdict; try { const pattern = new RegExp(source); verdict = !names.some((name) => pattern.test(name)); } catch {} verdicts.push(verdict); }",
);
function patternVerdicts(sources: readonly string[]): readonly unknown[] {
  ...
    SELECTS_NO_NAME.runInNewContext(
      { sources, names: CLAUDE_MODEL_NAMES.map((entry) => entry.name), verdicts },
      { timeout: PATTERN_TESTS_LIMIT_MS },
    );
```
```ts
export function matcherMismatchedHooks(supported: HooksConfig): readonly MatcherMismatchedHook[] {
  const groups = supported.PostModelSwitch ?? [];
  const mismatched = matchersMatchingNoModelName(groups.map((group) => group.matcher ?? ""));
  return groups.flatMap((group) => {
    const matcher = group.matcher ?? "";
    return mismatched.has(matcher)
      ? group.hooks.map((): MatcherMismatchedHook => ({ event: "PostModelSwitch", matcher }))
      : [];
  });
}
```
What differs:
- `names` is today one global table. For one run over both events, the script must take a name list per pattern (for example `sources: [{ source, names }]`, or an index into a `nameSets` array). Keep one `runInNewContext` call per plugin.
- `matchersMatchingNoModelName` also checks non-regex matchers with `matcherFiresOnCommandName(parsed, entry.name)` (lines 186-192). The generalized form takes the names as a parameter. For `Notification` the list is `["idle_prompt"]`.
- `MatcherMismatchedHook.event` (partition.ts:37-40) widens to `"PostModelSwitch" | "Notification"`. The persisted schema keeps `event: Type.TString` (`resolver-types.ts:122-125`), and the two drift checks at 127-135 still hold, because the TS type is narrower.
- A plain second call of the existing function would start a second vm run and a fallow clone; do not do that.

**Note text analog:** `<EXT>/orchestrators/plugin/shared.ts:232-244`:
```ts
export function hookMatcherMismatchText(
  hook: NonNullable<MaterializablePlugin["hookMatcherMismatches"]>[number],
): string {
  const invalid =
    parseNameMatcher(hook.matcher).kind === "invalid-pattern"
      ? " is not a valid regular expression and"
      : "";
  return (
    `hook on ${hook.event}${matcherClause(hook.matcher)}${invalid} matches no ` +
    "Claude Code model name: it runs only for a model that Claude Code has no name for"
  );
}
```
Differs: after the change `hook.event` is a `string` read from state (the schema type), not the union, so the branch is `hook.event === "Notification" ? <notification tail> : <model tail>`. Keep `matcherClause` and the `invalid` clause. `logHookMatcherMismatches` (250-258) needs no change. The reason token `{hook matcher mismatch}` is unchanged.

### `<EXT>/bridges/hooks/payloads/notification.ts` (payload, transform)

**Analog:** `<EXT>/bridges/hooks/payloads/post-model-switch.ts:1-60`.

```ts
// bridges/hooks/payloads/post-model-switch.ts
//
// PostModelSwitch payload translator (HEVT-01, D-RG3-03).

import type { TranslationContext } from "../translation-context.ts";

export interface PostModelSwitchStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "PostModelSwitch";
  ...
}
export function translatePostModelSwitch(
  event: PostModelSwitchEvent,
  ctx: TranslationContext,
): PostModelSwitchStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "PostModelSwitch",
    ...
```
Differs: two fixed fields (`message`, `notification_type: "idle_prompt"`), no optional spreads, no `title`. Register it at `hook-payload.ts:54` (`TRANSLATORS`) and `:82` (`REQUIRED_EVENT_FIELDS`, form `PostModelSwitch: ["to_model", "source"]`).

**Test analog:** `test/bridges/hooks/payloads/post-model-switch.test.ts:1-30` — `CONTEXT = {...} satisfies TranslationContext`, `describe("translate...")`, arrange/act/assert comments, title cites the decision ID.

### `<EXT>/bridges/hooks/idle-clock.ts` (pure state machine)

**Analog:** `<EXT>/orchestrators/marketplace/background-update.ts:80-125`.

```ts
/** Creates the scheduler; constructing it starts no timer. */
export function createBackgroundUpdate(deps: BackgroundUpdateDeps): BackgroundUpdate {
  let armed = false;
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  ...
      timer = setTimeout(() => {
        runPass(ctx);
      }, delay);
      timer.unref();
  ...
  async function onShutdown(event: Pick<SessionShutdownEvent, "reason">): Promise<void> {
    stopped = true;
    clearTimeout(timer);
    timer = undefined;
```
Copy: closure-held flags, "constructing it starts no timer" doc line, `stopped` refuses later arms, the interface whose members are properties (so `index.ts` passes them by reference, lines 34-38).
Differs: the research sketch takes an injected `IdleTimer` (`start(fire, ms) => cancel`) instead of calling `setTimeout` itself; the production adapter (`setTimeout` + `unref()` + `clearTimeout`) lives in the composition root. That follows `.agents/skills/typescript-unit-tests/rules/pairing-and-design.md` (no default to a live boundary). See correction 3: the analog itself calls `setTimeout` directly and is tested with mock timers, so both shapes have a precedent.

**Test analog:** `test/orchestrators/marketplace/background-update.test.ts:86-106`:
```ts
function observeTimers(t: TestContext): TimerObservation {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const timerSetTimeout = globalThis.setTimeout;
  ...
    t.mock.method(handle, "unref", () => {
      unrefs.push(delay);
      return originalUnref();
    });
```
Use this helper form for the one test that proves the production adapter calls `unref()`. The state machine tests can use a recording fake `IdleTimer`.

### `<EXT>/bridges/hooks/idle-notification.ts` (Pi glue)

**Analog 1, fire and forget:** `<EXT>/bridges/hooks/model-switch.ts:200-238` (`startSwitchRun`):
```ts
  const bucket = runtime.getRoutingBucket("PostModelSwitch");
  if (bucket.length === 0) {
    return;
  }
  ...
    collectBucketOutcomes(
      runtime,
      bucket,
      event,
      ctx,
      pi,
      (entry) => canonical === undefined || matcherFiresOnCommandName(entry.matcher, canonical),
      executor,
    )
      .then((outcomes) => { showSwitchNotices(...); return contextValues(outcomes); })
      .catch((error: unknown) => {
        hookDebugLog(`PostModelSwitch: hook run failed: ${errorMessage(error)}`);
        return [];
      }),
```
Differs: no `.then` (outcomes discarded, D-RG9-02), no `showSwitchNotices`, no runtime slot. Matcher test is `matcherFiresOnCommandName(entry.matcher, "idle_prompt")`.

**Analog 2, handler factory per generation:** `model-switch.ts:264-288` (`modelSelectHandlerFor`):
```ts
  return (event, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }
    ...
    try {
      startModelSwitchHooks(pi, runtime, executor, event, ctx, surroundingsOf(options));
    } catch (error: unknown) {
      hookDebugLog(`PostModelSwitch: dispatch failed: ${errorMessage(error)}`);
    }
  };
```

**Analog 3, terminal key listener:** `<EXT>/edge/fork-wait-ui.ts:28-90`:
```ts
function attempt(failure: string, act: () => void): void {
  try { act(); } catch (error) { hookDebugLog(`${failure}: ${errorMessage(error)}`, "fork"); }
}
export function openForkWaitUi(ctx: Pick<ExtensionContext, "mode" | "hasUI" | "ui">, ...) {
  if (ctx.mode !== "tui" || !ctx.hasUI) {
    return NO_WAIT_UI;
  }
  ...
    unsubscribe = ui.onTerminalInput((data) => {
      if (data !== ESCAPE) {
        return undefined;
      }
      ...
  let open = true;
  return { close: () => { if (!open) { return; } open = false; attempt(..., () => { unsubscribe?.(); }); } };
```
Differs: the idle listener always returns `undefined` (never consumes), filters non-key sequences (focus `\x1b[I`/`\x1b[O`, mouse, size reports, key releases), never logs `data`. `isKeyRelease` is in pi-tui; today only `edge/` files import pi-tui values (`edge/fork-output.ts:21`, `edge/browser/plugin-browser.ts:28`), and `platform/pi-api.ts:81` re-exports only the `AutocompleteProvider` type. See correction 2.

**Analog 4, `agent_settled`:** `<EXT>/bridges/hooks/settle.ts:299-311` (`settleHandlerFor`: generation check, then `requireNotificationMode(ctx.mode)` in `try`). The arm handler gets the same generation check, plus `event.aborted === false`, `ctx.mode === "tui"`, and `dispatchesInCurrentSession("Notification")` (`event-router.ts:221-223`).

**Wiring analog:** `registerHooksBridgeWith` in `<EXT>/bridges/hooks/event-router.ts:1746-2120`. The `bind` / `bindWithMode` helpers (1756-1780) wrap every subscription. The sites to copy:
```ts
  pi.on(
    "agent_settled",
    bind((generation) => settleHandlerFor(runtime, generation, pi, opts.executor)),
  );                                                  // lines 2080-2083
  pi.on(
    "model_select",
    bindWithMode((generation) => {
      const handler = modelSelectHandlerFor(pi, runtime, generation, opts.executor, {
        ownSwitches: opts.ownModelSwitches,
      });
      return (event: ModelSelectEvent, ctx: ExtensionContext) => {
        if (dispatchesInCurrentSession("PostModelSwitch")) {
          handler(event, ctx);
        }
      };
    }),
  );                                                  // lines 2087-2100
```
Register the idle arm on `agent_settled` before line 2080. Add `agent_start`, `input`, and `session_shutdown` subscriptions. Today there are 17 `pi.on` calls (1837-2109), and the order test at `test/bridges/hooks/event-router.test.ts:655-693` lists every one; it gains four rows.

**Options analog:** `RegisterHooksBridgeOptions` (`event-router.ts:959-988`):
```ts
  /**
   * HEVT-07: whether pi-subagents announced a run id as a run in a background
   * runner, ... The extension factory passes its bus reader; a registration
   * without one treats every run as one in the parent's process.
   */
  readonly isBackgroundRun?: (runId: string) => boolean;
```
New optional members (`backgroundRuns?`, `idleNotification?: { delayMs; timer }`) use the same doc form: what the factory passes and what a registration without one does. A registration without the timer should arm nothing (no default to a live timer).

### `<EXT>/platform/subagent-bus.ts` (running set)

**Analog:** itself, lines 59-104 and 536-550.
```ts
const MAX_RUN_IDS = 256;
export function createSubagentBus(events: PiEventSource): SubagentBus {
  const runIds: string[] = [];
  events.on(ASYNC_STARTED_CHANNEL, (payload) => {
    const runId = runIdOf(payload);
    if (runId === undefined || runIds.includes(runId)) {
      return;
    }
    runIds.push(runId);
    runIds.splice(0, runIds.length - MAX_RUN_IDS);
  });
  return { isBackgroundRun: (runId) => runIds.includes(runId) };
}
```
```ts
const ASYNC_COMPLETE_VALIDATOR = Compile(
  Type.Object({ runId: Type.String(), agent: Type.String() }),
);
function completedRunOf(payload: unknown, agent: string): string | undefined {
  try { return ASYNC_COMPLETE_VALIDATOR.Check(payload) && payload.agent === agent ? payload.runId : undefined; }
  catch { return undefined; }
}
```
Differs: the running set needs a second validator that reads `runId`, else `id` (pi-subagents' herdr rule), with no `agent` filter. Reuse `ASYNC_COMPLETE_CHANNEL` (line 59). Keep the throwing-getter `try`/`catch` form. A `SubagentBus` interface member is added (line 82-86), so `test/platform/subagent-bus-fake.ts` must gain it too.

**Test analog:** `test/platform/subagent-bus.test.ts:19-41` (`busWithPublisher`) — note it pushes every handler regardless of channel, so a running-set test needs a channel-aware publisher. Strict-mock subscription test at 43-56 (`when(() => events.on("subagent:async-started", handler)).times(1)`) must also expect the new `subagent:async-complete` subscription. Cap test form at 111-126.

### `<EXT>/bridges/hooks/async-rewake/registry.ts` (guard)

**Analog:** the guards in `finalizeChild` (605-658):
```ts
  if (entry.capturedGeneration !== runtime.currentGeneration()) {
    hookDebugLog(
      `async-rewake: stale exit from prior load -- dispatchId=${dispatchId} ` + ...
    );
    return;
  }
  ...
  EXIT_HANDLERS[exit.lane](entry, exit, outcome);
```
Add one more guard before the last line: `entry.claudeEvent === "Notification"` writes a debug line and returns. This covers both lanes (`rewake` at 589-598 and `plain` at 599-601) in one place.

### `<EXT>/index.ts` (composition root)

**Analog:** `index.ts:178` (`const subagentBus = createSubagentBus(pi.events);`) and `282-287`:
```ts
  const hooksBridge = await hooksHydration.registerHooksBridge(pi, {
    cwd: homedir(),
    resolveTypedExpansion: createTypedExpansionResolver(pi, pluginNames),
    isBackgroundRun: subagentBus.isBackgroundRun,
    ownModelSwitches,
  });
```
The delay read: the analog `maxDelay` in `background-update.ts:68-77`:
```ts
/** D-PL8-09 / D-PL8-14: the knob counts only as whole milliseconds Node can schedule. */
function maxDelay(env: BackgroundUpdateDeps["env"]): number {
  const knob = env.PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS;
  if (knob === undefined || !/^\d+$/.test(knob)) {
    return AUTOUPDATE_MAX_DELAY_MS;
  }
  const delay = Number(knob);
  return delay <= TIMER_MAX_DELAY_MS ? delay : AUTOUPDATE_MAX_DELAY_MS;
}
```
See correction 3: this read lives in the module, which takes `env: process.env` from `index.ts:458`; it is not in `index.ts`. `index.ts` has no pure helper of its own that a paired test covers by direct coverage, so put the parse in the module that owns the clock (or a small leaf) and pass `process.env` from `index.ts`. Docs row form: `docs/env-vars.md:308`.

`test/index.test.ts` uses strict mocks for every `pi.on`; the four new registrations come through `registerHooksBridge`, so check whether that test mocks the bridge (it does for hooks hydration) before adding expectations.

### Cucumber side

**Terminal start and variable:**
- `Given the tui session starts with the environment variable {string} set to {string}` — `features/step_definitions/marketplace/background-update.steps.ts:36-41`, calls `world.setTuiVariable` (`features/support/world.ts:1395-1401`, stored in `tuiVariables`, line 520, merged at 1429).
- `Given the user has started pi in the terminal with the scripted model` — `features/step_definitions/model.steps.ts:384-390` (`this.startTuiSession("scripted")`).
- Extra extensions reach the terminal Pi through the profile: `usePiWithProfile({ companions: [], extraExtensions: [SUBAGENT_LAUNCH_STAND_IN_EXTENSION] })` (`features/step_definitions/skill/fork.steps.ts:144-150`) sets `tuiExtensions` (`world.ts:1585-1596`), which `startTuiSession` adds at 1432. The background-run stand-in follows the same path.

**One key, then wait for hook runs:** `model.steps.ts:315,348-358,439-443`:
```ts
const CTRL_P = "\u0010";
async function keepTerminalSwitchTurn(world: ScenarioWorld, keys: string, count: number): Promise<void> {
  const tui = world.requireTuiSession();
  const lengths = await readLogLengths(world.profileHarness());
  tui.typeText(keys);
  const logs = await waitForSwitchRuns(world, lengths, count);
  world.recordTurn({ prompt: keys, disposition: "interactive", records: [], logs });
}
```
`PiTuiSession.typeText` (`features/lib/pi-tui.ts:494-501`) writes raw keystrokes with no Enter; `sendLine` adds `\r`. A "press one key, then no more runs" step uses `typeText` and a quiet wait. `waitForSwitchRuns` (319-331) with `SWITCH_HOOK_RUNS_TIMEOUT_MS = 20_000` (308) is the wait form.

**Hook fixtures:** `the published plugin {string} of the marketplace {string} has these hooks, each recording its runs:` (`features/step_definitions/hook/runs.steps.ts:147`). The runs table maps stdin keys by `_` to space (`runs.steps.ts:131`), so `notification type` needs no harness change.

**Stand-in extension `features/lib/background-run-events.ts`:** combine
- the header, path export, and default-export marker of `features/lib/subagent-launch-stand-in.ts:1-62`:
```ts
export const SUBAGENT_LAUNCH_STAND_IN_EXTENSION = fileURLToPath(import.meta.url);
// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function subagentLaunchStandIn(pi: ExtensionAPI): void {
```
  and its `pi.events.emit(...)` calls (83, 100-102), and its log under `harnessDirectory` from `./turn-records.ts`;
- the `pi.registerTool({ name, label, description, parameters: Type.Object(...), execute })` form of `features/lib/foreign-subagent-tool.ts:17-30`.
Differs: emits `subagent:async-started` `{ id }` from the tool, then `subagent:async-complete` `{ runId, agent, triggerTurn: false }` when a release marker appears.

## Shared Patterns

### Fire and forget, never throw (NFR-2)
**Source:** `model-switch.ts:200-238, 280-287`; `workflow-status.ts:129-137` (`setTimeout(..., STATUS_READ_MS).unref()` with `next().catch(() => undefined)`).
**Apply to:** the fire callback, every new `pi.on` handler.

### Generation guard
**Source:** `bind` in `event-router.ts:1756-1760` (wraps `bindRegistrationCallback`, 1031-1044); explicit check `capturedGeneration !== runtime.currentGeneration()` in `model-switch.ts:271-273`.
**Apply to:** all four new subscriptions and the fire callback.

### Debug logging
**Source:** `hookDebugLog(\`<Event>: <what> failed: ${errorMessage(error)}\`)` (`model-switch.ts:235,285`). Never log key data.

### Child sessions
**Source:** `dispatchesInCurrentSession` (`event-router.ts:221-223`) with `CHILD_EVENT_POLICY`.

## Pinned old state at HEAD (confirmed)

| File | Lines at HEAD | Swap to |
|---|---|---|
| `test/domain/components/hook-events.test.ts` | 19-20, 25-26 (`@ts-expect-error` + `"Notification" satisfies BucketAEvent` / `DispatchableEvent`) | keep positive lines for Notification; move expect-error to `"PermissionRequest"` |
| `test/shared/concerns/hooks.test.ts` | 35, 38-39, 57, 60, 131-133 | `PermissionRequest` already appears there at 150, 160; use another name (for example `Elicitation` or `DirectoryAdded`) to keep cases distinct |
| `test/domain/components/hooks/partition.test.ts` | 180-189, 536-565 | `PermissionRequest`; add `notification-type` cases |
| `test/domain/components/hooks.test.ts` | 746, 757, 767, 785 | another event |
| `test/fixtures/hooks-notification-only.json`, `hooks-posttooluse-and-notification.json` | whole files | rename with the new event |
| `test/domain/hooks-composition.test.ts` | 970, 982, 985, 1097, 1121, 1126 | another event |
| `test/domain/hooks-resolution.test.ts` | 236, 251-252, 457, 494-495, 1068, 1089-1090, 1100, 1122 | another event |
| `test/domain/plugin-resolver.test.ts` | 650, 664, 1166, 1191, 1250, 1275 | another event (see correction 5) |
| `test/orchestrators/plugin/info.test.ts` | 5419-5492, 5792-5989, 8308, 8325, 9764, 9781 | another event |
| `test/orchestrators/plugin/install-flow-ledger.test.ts` | 8883, 8911, 8999 | another event |
| `test/shared/notification-dispatch.test.ts` | 4797, 4815 | another event |
| `features/hook/configuration.feature` | 248 (`\| Notification \|` in Examples with `DirectoryAdded`, `PreModelSwitch`), 511 | `PermissionRequest` |

`PermissionRequest` is not a special name anywhere in `<EXT>` (no match), so it drops as any unknown event key does (`hook-events.ts:32-33`).

## Records and docs

| New or changed | Analog |
|---|---|
| PROJECT.md rows D-RG9-01 to D-RG9-04 | D-RG3-01 to D-RG3-05 at `.planning/PROJECT.md:2882-2886`, D-RG8-01 to D-RG8-06 at 2913-2918 (title form "(runtime-gaps, Phase N, settled autonomously, pending the maintainer's review)") |
| `docs/research/claude-idle-notification.md` | `docs/research/claude-user-invocable.md:1-25` (Source section, evidence tags `[docs]`, `[binary-read]`, `[probe uN]`, `[Pi 1.9.1 <file>:<lines>]`, placeholders) |
| `docs/hooks-compatibility.md` | event row 107 (today ✗) in the form of row 114 (`PostModelSwitch`, ⚠, links its section); bullet 482 removed; new `### Notification` section in the form of `### PostModelSwitch` (262-334): intro with research link, matcher paragraph (310), mismatch paragraph (312), output bullets (318-331), earlier-install paragraph (334); reason reach paragraph 610 names Notification too |
| `docs/env-vars.md` | row at 308 (`PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` (pi-only)) |

## No Analog Found

None. The idle clock's hold/wake on a running set is new logic, but its shape (flags, unref timer, stop at shutdown) follows `background-update.ts`.

## Corrections to the research

1. HEAD is `c6719236`, not `c86bbb84`; the cited lines still match except as listed here.
2. `platform/pi-api.ts:81` re-exports only the type `AutocompleteProvider` from pi-tui, not `isKeyRelease`. Every pi-tui value import today is under `edge/` (`edge/fork-output.ts:21`, `edge/browser/plugin-browser.ts:28`); no bridge imports pi-tui. A bridge import of `isKeyRelease` is a new edge in the boundary graph: check the `bridges-hooks` zone of `.fallowrc.json`, or filter the sequences by hand.
3. The autoupdate delay variable is not read in `index.ts`. `background-update.ts:68-77` reads it from `deps.env`, and `index.ts:458` passes `env: process.env`. That module also calls `setTimeout` itself (lines 106-110) and is tested with `t.mock.timers` plus a mocked `unref` (`background-update.test.ts:86-106`); it takes no timer parameter. Option A should follow that: parse in a paired module, not in `index.ts`.
4. `test/platform/subagent-bus.test.ts:43-56` pins exactly one `events.on("subagent:async-started", ...)` call with a strict mock; adding the `async-complete` subscription to `createSubagentBus` breaks it, and `busWithPublisher` (19-41) ignores the channel.
5. `test/domain/plugin-resolver.test.ts` Notification lines are 650, 664, 1166, 1191, 1250, 1275, not "1070, 1155-1160". `test/domain/components/hooks.test.ts` also has 746 and 767. `install-flow-ledger.test.ts` hits are 8883, 8911, 8999 (inside the cited ranges).
6. `test/shared/concerns/hooks.test.ts` already uses `PermissionRequest` (lines 150, 160) as a lenient example, so swapping Notification for it there would duplicate a case; use another name in that file.
7. `MATCH_FIELDS` row is at `rewake-text.ts:31` (the research says 19, which is a comment line); `FailureNoticeEvent` is at `dispatch.ts:499-513`, not 507-516. `BLOCKING_EVENT_DEFAULT_SECONDS.PostModelSwitch` is `30` (`timeout.ts:87`), so the research's "no upstream lowering" for Notification is a choice, not a copy of its analog row.
8. After widening, `hookMatcherMismatchText` receives `hook.event` typed as `string` (from `MaterializablePlugin`, schema `Type.TString`), so the branch compares a string, not a closed union.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{bridges/hooks,domain/components,platform,orchestrators/marketplace,orchestrators/plugin,edge}`, `test/{bridges/hooks,platform,domain,orchestrators,shared}`, `features/{lib,step_definitions,support,hook}`, `docs/`, `.planning/PROJECT.md`
**Files scanned:** about 45
**Pattern extraction date:** 2026-12-19
