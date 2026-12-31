# Phase 1 · Persistent Browser and First Install · Pattern Map

**Mapped:** 2026-12-20
**Files classified:** 8
**Analogs found:** 8 / 8 (7 exact, 1 role match)

## File Classification

| New or modified file | Role | Data flow | Closest tracked analog | Match |
| --- | --- | --- | --- | --- |
| `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts` | component | event-driven | Same file | Exact |
| `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts` | controller | request-response | Same file | Exact |
| `test/edge/browser/plugin-browser.test.ts` | test | event-driven | Same file | Exact |
| `test/edge/handlers/plugin/browse.test.ts` | test | request-response | Same file | Exact |
| `features/plugin/browse.feature` | test | event-driven | Same file | Exact |
| `features/lib/plugin-picker.ts` or replacement | test support utility | event-driven | Same file | Exact |
| `scripts/tui-verify.mjs` | test | event-driven | Same file | Exact |
| Prototype comparison runner (path chosen by planner) | test | event-driven | `.planning/spikes/029-plugin-browser-terminal/verify-terminal.mjs` | Role match |

## Pattern Assignments

### Browser component

`extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:86–105` injects the structural Pi UI surface, theme, row data and callbacks. Keep platform and orchestrator dependencies in the handler. Replace the picker commitment callback with an asynchronous action boundary inside the live component.

```ts
export interface BrowserTui {
  requestRender(): void;
}
```

At lines 285–295, the component rebuilds a themed frame and inserts the active body. Lines 324–333 clear stale row state before loading and advance a load epoch. Apply the epoch idea to data refresh and disposal. Guard dispatch before the first await and clear the guard on settlement. Test that close or a stale callback cannot trigger a render or write. Use a scoped compound identity for installed rows. Maintain raw identifiers for dispatch, and sanitize displayed catalog fields before measuring and clipping cells.

### Browse controller

`extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:22–45` shows local module imports with `.ts` suffixes and separate type imports. Lines 69–82 project visible marketplaces, and lines 99–116 use the shared offline list payload with completion cache and MCP implementation. Preserve its compound scope lookup:

```ts
const block = payload.find((b) => b.name === mp.name && b.scope === mp.scope);
return block?.plugins ?? [];
```

Lines 124–150 map the typed selection to existing handlers and their validated CLI arguments. Lines 163–176 reject arguments first and admit only TUI mode. Lines 181–201 express load errors through the notification strategy. Lines 216–238 show Pi's `ctx.ui.custom` contract with `render`, `invalidate` and `handleInput`. Replace the empty early return at 204–207 with an empty component state and the post-close dispatch at 240–244 with an invocation awaited by the component. Use `done` for exit. Capture one action result through the existing notification model while retaining normal command delivery semantics for typed calls.

### Paired unit tests

`test/edge/browser/plugin-browser.test.ts:33–41,82–108` injects a theme, UI surface and callbacks, then drives the component's public render and input methods. Lines 772–838 exercise late load success and failure after navigation. Extend this deferred-promise pattern to repeated confirmation, close and late action completion.

`test/edge/handlers/plugin/browse.test.ts:50–74,93–116` provides a render barrier, hermetic scopes, marketplace fixtures and typed handler spies. Lines 161–212 cover usage rejections and 213–291 drive custom input and verify MCP-sensitive rows. Assert the typed handler and outcome before resolving the custom component's close callback. Keep separate expectations for a successful action, refusal and a canceled interaction.

### Cucumber and browser test support

`features/plugin/browse.feature:8–40` drives Pi, checks declarations and state, and compares the untouched scope byte for byte. Lines 65–91 cover admission, 142–208 exercise install targets, 210–249 protect cancellation, and 251–289 cover empty and duplicate-scope marketplaces. Update these from picker assertions to browser assertions. Preserve the actual-state checks and extend them to all supported scope/layer cases, a second scope, and post-install feedback while the browser remains open.

Reuse the public terminal interaction boundary in `features/lib/plugin-picker.ts` (`openPicker`, `choosePickerRow`, `currentPickerScreen`). Adapt its waits, row extraction and key input to the new screen contract. The test driver should send the same terminal input the user sends and observe what Pi renders.

### Terminal replay and prototype comparison

`scripts/tui-verify.mjs:8–13,23–38` reuses `startTuiFixture`, `captureTui` and the PTY adapter. Lines 84–114 assert exact declarations, installed state, materialized skill bytes and untouched user scope. Lines 118–136 keep failure screenshots, close fixtures in `finally` and run dark/light tests. Preserve those real-effect assertions when updating the keyboard replay.

```js
await captureTui(await tui.snapshot(), path.join(artifacts, `${theme}-${name}`), theme);
```

`.planning/spikes/029-plugin-browser-terminal/verify-terminal.mjs:10–55` models an isolated reference process with bounded frame waits, key input, literal input and resize. Use independently pinned reference source at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` and corresponding isolated data on each side. Record both frames and the shared input sequence on mismatch. Compare meaningful transitions at 60×20, 80×24 and 100×32 plus below-minimum recovery, in both Pi themes and monochrome where applicable. Keep comparison evidence distinct from the replay's installation assertions. The existing reference test has no cross-process frame comparator, so the planner must specify normalization and failure reporting.

## Shared Patterns

- `extensions/pi-claude-marketplace/edge/register.ts:167–177` builds typed handlers once and injects those same instances into browse. `extensions/pi-claude-marketplace/edge/router.ts:334,351–353` sends explicit and bare invocations through the same route. Trace both callers for any wiring change.
- `extensions/pi-claude-marketplace/shared/notification-run.ts:25–49,51–85` carries the invocation snapshot, delivery mode and state. Keep action capture local to the invocation and use the typed notification path. Mode admission and usage errors stay at the controller boundary.
- `browse.ts:99–116` is the shared cached/offline read seam. Production install owns validation, trust, locking, persistence and effects. The renderer supplies the selected scope and configuration layer and shows the returned outcome.

## Metadata

Analog search covered tracked extension edge and notification code, paired edge tests, Cucumber support and terminal verification scripts. The eight table entries use tracked analogs. The comparison runner has a partial analog and needs the new comparison contract described above.
