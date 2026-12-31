# Phase 3: Fetch, Messages and Reload - Pattern Map

**Mapped:** 2026-12-24
**Tree:** `08bdfa5e`. Plans that edit `plugin-browser.ts` one after another must find a function by name once an earlier plan has landed.

Short paths: `EXT` = `extensions/pi-claude-marketplace`, `BR` = `EXT/edge/browser`, `PB` = `BR/plugin-browser.ts`.

**Where 03-CONTEXT.md and 03-RESEARCH.md differ, 03-CONTEXT.md is newer and wins:** a message shows no time; a late result after closing still adds its message and the reload flag; only targets that use git count in progress; the row says that the fetch is being canceled; `Actions ^A` on Installed ships now with `Fetch plugins` alone; a canceled fetch has the mark `⊘` and offers Retry. Decision IDs of 03-CONTEXT.md are local to planning. Do not put them in source or tests.

## File Classification

### Production

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `BR/browser-session.ts` | new | store | event-driven | `EXT/shared/completion-cache.ts:337` (`createCompletionCache`, one per load) | role-match |
| `BR/operation.ts` | new | model/service | event-driven | `PB:283-286, 352-384, 768-784`; `background-pass.ts:317-337` | partial |
| `BR/message-rows.ts` | new | utility | transform | `BR/info-rows.ts`, `PB:1633-1710`, `BR/browser-text.ts` | role-match |
| `BR/retry.ts` | new | service (pure rules) | transform | `PB:568-613` (`targets`, `detailItems`), `browse.ts` `checkTarget` | role-match |
| `BR/tab-strip.ts` | new | component | transform | move of `PB:152, 1248-1269` | exact (move) |
| `PB` | modify | component | event-driven | itself | exact |
| `BR/browser-list.ts` (only if messages share the memo) | modify | service | transform | itself, `keepLast` 269-279 | exact |
| `EXT/edge/handlers/plugin/browse.ts` | modify | handler | request-response | itself | exact |
| `EXT/edge/handlers/plugin/fetch.ts` | modify | handler | request-response | `uninstall.ts:35-73` (extra optional parameter) | exact |
| `EXT/edge/handlers/plugin/reload.ts` | modify | handler | request-response | itself | exact |
| `EXT/orchestrators/plugin/fetch.ts` | modify | service | batch | itself; `background-pass.ts:317-337` for canceled vs failed | role-match |
| `EXT/orchestrators/plugin/list-flow.ts` | modify | service | transform | itself, `rowCandidatesOf` 350-379, `displayName` | exact |
| `EXT/edge/register.ts` | modify | config/wiring | request-response | itself 174-243 | exact |

### Unit tests

| File | New? | Closest analog |
| --- | --- | --- |
| `test/edge/browser/{browser-session,operation,message-rows,retry,tab-strip}.test.ts` | new | `test/edge/browser/marketplace-source.test.ts` (pure table tests), `viewport.test.ts` |
| `test/edge/browser/plugin-browser.test.ts` | modify | itself: `setup` 100-139, `openRoute` 3537, `pointerTargets` 3547, PBC-07 1428-1456 |
| `test/edge/handlers/plugin/browse.test.ts` | modify | itself: `createMockActionHandlers` 90, `mount` ~395-468 |
| `test/edge/handlers/plugin/fetch.test.ts` | modify | itself (header states the ownership rules) |
| `test/edge/handlers/plugin/reload.test.ts` | modify | itself, `recordingPort` |
| `test/orchestrators/plugin/fetch.test.ts` | modify | itself, sweep case at 912 (`gitBoundary`, `cacheBoundary`, seam override) |
| `test/orchestrators/plugin/list-flow.test.ts` | modify | itself (`select` cases) |
| `test/edge/register.test.ts` | modify | itself: `registerCommandWithCache` 498-555, browser case 2514, reload cases 1954-2030 |
| `test/architecture/plugin-picker.test.ts` | modify | itself (tests the picker driver; `Working…` and new keys) |

### Behavioral tests, scripts, documents

| File | New? | Closest analog |
| --- | --- | --- |
| `features/plugin/tui/fetch.feature` | new | `features/plugin/tui/search.feature` (published dir marketplace), `features/marketplace/background-update.feature` near line 118 (held git request) |
| `features/plugin/tui/messages.feature` | new | `features/plugin/tui/install-results.feature` |
| `features/plugin/tui/reload-now.feature` | new | `features/plugin/reload.feature:7-11, 42-54` |
| `features/plugin/tui/{install-results,installed,search,install-scope,uninstall,navigation,install,install-configuration,pointer}.feature` | modify | themselves (old reload notice) |
| `features/lib/plugin-picker.ts`, `features/lib/picker-inspection.ts` | modify | themselves |
| `features/step_definitions/plugin/{picker,picker-input}.steps.ts`, `git-host.steps.ts`, `command.steps.ts` | modify | `git-host.steps.ts:195-199`, `marketplace/background-update.steps.ts:58-75`, `command.steps.ts:208-233` |
| `scripts/{tui-compare,tui-scenarios,tui-browser-cases,tui-case-proof,tui-verify,tui-reference}.mjs`, `tui-browser-evidence.json` | modify | themselves |
| `03-CASES.md` | new | `.planning/phases/02-search-and-navigation/02-CASES.md` |
| `README.md`, `README.es.md`, `CHANGELOG.md`, `docs/interactive-tui-harness.md`, `.planning/PROJECT.md` | modify | themselves; follow the `readme` and `changelog` skills |

## Pattern Assignments

### `PB`: a new view, tab or dialog

**Page union and tabs** (`PB:94-117, 152-155`). A new page (messages root tabs, message page, clear confirm, Fetch scope page, Actions menu, Settings) is a `Page` kind or a tab index. Each kind needs an arm in `actions` (737-766), `body` (1523-1560) and `title` (1290-1306). `tsc` flags a missed one.

**Tab arrays** are indexed by tab (`PB:272-273`: `queries`, `scopes`). Search them for hard numbers: `this.tab === 2` (396, 436, 1573), `this.tab === 1` (399, 1568, 1752), `"/3"` (1266), the `nouns` array (1605), and `this.tab !== 2` in `feedback` (1886).

**A row that takes a click** (`PB:1283-1289`, `212`):

```typescript
private wideRow(text: string, run: () => void): Row {
  return { text, targets: [{ x: 2, width: this.width - 3, run }] };
}
private listRow(text: string, part: string, run: () => void): Row {
  return { text, targets: [{ x: 2, width: this.width - 6, part, run }] };
}
// rowOf("  ", { text, run }) makes a target from each Button piece (tabStrip, controls, confirm)
```

Targets get their `y` in `placeTargets` (1964-1971) from the rows of the frame. `footer` (1829-1863) returns plain strings, so the clickable reload notice and the progress row with Cancel need `Row` values that are placed too. Today `render` (1959-1962) calls `placeTargets(lines)` **before** the footer is appended.

**A control with a key** (`PB:484-521`): `{ pieces, key, run }`. `act` (1068-1081) looks up the control by key **before** the search field, so Ctrl+X, Ctrl+R and Ctrl+L work while typing. `controls()` returns `[]` unless `page.kind === "root"` and the tab has records (485); Cancel and Reload must work on every page, so they need their own list or an earlier return change.

```typescript
const controls: Control[] = [{ pieces: options, key: "ctrl+s", run: () => { ... } }];
if (this.tab === 0) {
  controls.push({ pieces: [{ text, run }], key: "ctrl+f", run });
}
```

**A menu of items** (`PB:606-612`), used by `buttons()` (1425-1465): first click marks, second runs; `options` makes a two-choice row.

```typescript
items.push({ label: "Info", run: () => { this.push({ kind: "document", lines: infoRows(detail, "info") }); } });
```

A grey row with a reason and no action (Fetch scope page) follows `FilterRow` without `use` (`PB:1623-1625`, muted `proseRows`; `entryRows` 1679-1682 gives it no target).

**Hints** (`PB:1783-1857`): `recordHint`, `hint`, `escapeHint`, and `help` in `footer`. The `remove` page adds `"Tab/←→ choose", "Enter select"` (1845-1847).

**dropFrame** (`PB:328-335`). Call it on every change that can move a row: `push` 337, `back` 344, `inspect` end 379, `submit` end 778, `reconcile` 874, `openTab` 1126. It clears `items`, `hits`, `scroller`, `columns` and cancels the pointer.

**List rows on demand** (messages): give records to the same window code. `list` (1711-1744) calls `windowOf` and formats only `entries.slice(offset, end)`. `entries()` (386-413) keeps the marker by `id`, so each message needs a stable id. An error or empty text goes through `emptyText` (`browser-list.ts:340`).

### Confirm dialog with Cancel focused (`Clear all messages?`)

**Analog:** the `remove` page. A new page starts with `cursor = 0` (`newPosition`, `PB:250`), so Cancel comes first.

```typescript
// PB:750-764
case "remove":
  return [
    { label: "Cancel", run: () => { this.back(); } },
    { label: "Uninstall", run: () => { this.submit(page); } },
  ];
```

Drawing is `PB:1550-1558` (inverse for the selected button, `❯` when inverse is plain). Key handling is `PB:1148-1151`, and `move` scrolls its text (1212). `isText` (1057-1062) lists `"remove"` by name: add the new kind to all three places, or widen the page with a button list.

A retried Uninstall reuses `removalPreview(form)` (`PB:187-201`) and `push({ ...form, kind: "remove", ... })` (729). Build a new preview, never store one.

### `BR/tab-strip.ts`

Move `tabs` (152) and `tabStrip` (1248-1269). Keep the thresholds `width >= 80` for the full strip and `80 <= width < 88` for no logo (`PB:1273`). `header` (1270-1281) pads with `this.width - 9 - visibleWidth(text)`, which must stay non-negative with five tabs and `Messages (100+)`.

### `BR/browser-session.ts` (store)

**Analog:** `createCompletionCache` (`EXT/shared/completion-cache.ts:337`): state in one instance made per load, no module variable.

```typescript
export function createCompletionCache(): CompletionCache {
  const memPluginFacts = new Map<string, PluginFactsEntry>();
  return { openPluginFacts: ..., async dropMarketplaceCache(...) { ... } };
}
```

**Objects made once per load** (`register.ts:192-202`): handlers are built in `registerClaudePluginCommand`, which `index.ts:436` calls once. Create the session there and pass it to `makeBrowseHandler`:

```typescript
const list = makeListHandler(deps.completionCache);
const browse = makeBrowseHandler({ install, uninstall, pluginInfo, enable, disable }, deps.completionCache);
```

`makeReloadHandler` is created inside the `handlers` object (239-241), after `browse`. Hoist it, and `makeFetchHandler()` (214), above `browse`, as `install` and `uninstall` are (192-193). `reloadRequests` (206) stays per invocation.

**Test analog:** `test/edge/register.test.ts:2514-2570` registers once, runs `registration.handler("browse", ctx)` and drives the captured component. Two calls on one registration prove that the history survives; two registrations prove that it does not.

### `BR/operation.ts` and the lock in `PB`

**Replace** (`PB:768-784`):

```typescript
this.writing = true;
this.pending = this.mutate(selection, form).finally(() => {
  this.dropFrame();
  this.writing = false;
  if (this.isOpen()) { this.options.tui.requestRender(); }
});
```

Keep the shape (one `pending` promise that `settle` 314-317 awaits), but check for a running operation where each operation **starts**: `operation` 627-633, `formItems` 727-733, `remove` 761, and `toggle` 1192-1204 (before its `inspect`). Remove `writing` from `handleInput` (920-927), `isBlind` (976) and `feedback` (1865).

**Late results:** `inspect` (353-383) compares an `epoch`; use the same idea, comparing the `Position` object for the page change. In `mutate`, `if (this.closed) return;` (812-814) stands before `this.reload ||= result.reload` (816): store the message and the flag first. `dispose` (310-313) must abort the fetch.

**Timer of a success:** no timer exists in `BR`. `.unref()` analog: `EXT/orchestrators/marketplace/background-gate.ts:56`. Test with `t.mock.timers.enable({ apis: ["setTimeout"] })` (`test/orchestrators/marketplace/background-gate.test.ts:224, 285`). Clear it in `dispose`.

**Notice:** `feedback` (1864-1901) today wraps to two rows and pushes a result page when longer (1871-1876). That branch, `result?: true` on the document page, `title` "Result" (1295) and the `result` colouring in `document` (1496-1505) are what the Messages tab replaces. `noticeRows` (1927-1934) holds rows free between press and release: keep it.

### Running a typed handler from the browser (`browse.ts`)

**Capture** (`runSelection`, inside `browse.ts:191-239`; `shared/notification-dispatch.ts:115-165`):

```typescript
return captureTuiPresentations(ctx, run, async (derived) => {
  // token check of plugin and marketplace, parseArgs, parsePluginRef ...
  await runThroughStateGenerationGate(
    { commandId: `plugin ${action}`, handler, args }, ctx, derived,
    () => handler(args, ctx, derived),
  );
});
```

- A thrown error becomes one `error` item in TUI mode (`notification-dispatch.ts:142-153`); it does not reject.
- The token check accepts only `<plugin>@<marketplace>`. `fetch @mp` and bare `fetch` need their own checked argument form beside it (`actionArgs`, `selectedHandler`, `BrowseActionHandlers`).
- `selectedHandler` is the pattern for passing an extra argument to one handler:

```typescript
return (input, context, capture) => {
  assert(selection.expectedRemoval);
  return handlers.uninstall(input, context, capture, undefined, selection.expectedRemoval);
};
```

- `resultFor` turns items into `BrowserResult`; `reload` comes from `presentation.envelope.needsReload`. `appliedStatus` and `PickerAction` (`PB:33`) need the fetch case. Do not derive reload from `commandState`.
- The command string shown in a message is built from `actionArgs`-style typed data. Redact with `redactShownText` line by line (already imported), then `clean`.
- `ctx.ui.custom` factory and `finally { await session?.settle(); }` end the file. Reload now calls the reload handler **after** that `finally`.
- `readScope` passes `select` to `loadPluginListPayload`; that hook is where the raw source arrives for the Fetch eligibility flag (`parsePluginSource`). Keep only a boolean on `PluginEntry` (`PB:44-55`), never the source text.

### `orchestrators/plugin/list-flow.ts`

Add the raw source to the candidate type (201-213) and to both pushes in `rowCandidatesOf` (350-379). `displayNameOf` (345-347) is the conditional-spread pattern:

```typescript
return typeof entry.displayName === "string" ? { displayName: entry.displayName } : {};
```

### The fetch handler and orchestrator

**Handler** (`handlers/plugin/fetch.ts`, `makeFetchHandler`): add the control as a 5th parameter, as `UninstallHandler` does:

```typescript
export type UninstallHandler = (
  ...params: [...Parameters<SubcommandHandler>, RemovalExpectation?]
) => Promise<void>;
return async (args, ctx, run, _view, expectedRemoval): Promise<void> => {
  ...
  ...(expectedRemoval !== undefined && { expectedRemoval }),
```

**Loop** (`orchestrators/plugin/fetch.ts:183-190`): the only place for progress and the check between targets. No lock is held between targets.

```typescript
for (const target of targets) {
  // eslint-disable-next-line no-await-in-loop -- each unpinned fetch locks the scope (retries: 0)
  const row = await fetchOne(target, { run, seam, status, transportContext });
  pushRow(target.scope, target.marketplace, row);
}
```

- Targets without git: `fetchOne` returns `skippedUpToDate` for a non-git source (379-381) and for a warm pinned copy (399-403, `makePresenceProbe`, disk only). Progress counts only the others, so this test must run before the count.
- A failed target is a `failed` row (413-420); only an invalid GitHub base escapes.
- Enumeration is at 263-293; a manifest failure is a block, not a target.
- `createFetchPlugins(status, newTransportContext)` (154) is the injection seam; options are `FetchPluginsOptions` (126-140). Use conditional spreads (`exactOptionalPropertyTypes`).
- With no control, the output must be unchanged. The file is outside `NETWORK_SEAMS`: name no git surface.

### Abort signals through git

`platform/git.ts:298-308` (`runWithGitAbortSignal`, `AsyncLocalStorage`), re-exported at `orchestrators/marketplace/shared.ts:374`. Only caller outside: `index.ts:428` (`composePackageInstallAbortScope(runWithGitAbortSignal)`) for the background pass. `edge/` may import the re-export.

**Canceled or failed** (`orchestrators/marketplace/background-pass.ts:317-337`):

```typescript
const outcome = await args.runWithAbortSignal(signal, () => args.updatePlugin(plugin, marketplace, scope));
return signal.aborted && outcome.partition === "failed"
  ? skippedOutcome(plugin, ABORTED_NOTE)
  : outcome;
```

Use `signal.aborted`, never the error kind. A target that finished keeps its success. The scope opens in `browse.ts`, around the fetch handler call only, so a concurrent Info is not aborted.

### `handlers/plugin/reload.ts`

```typescript
if (!ctx.isIdle()) {
  notifyUsageError(ctx, run, { message: BUSY_REFUSAL, usage: "" });
  return Promise.resolve();
}
notifyReloadStarted(ctx, run);
requestReload(ctx);
```

The browser passes its own busy sentence through an optional parameter; `BUSY_REFUSAL` stays for the typed command (asserted in `register.test.ts:2025` and `reload.feature:53`). `reloadWhenRequested` (`register.ts:132-139`, `.then` at 263) calls `ctx.reload()` last and applies to the browse command too, because it is keyed on `ctx`. No code clears the reload flag.

## Shared Patterns

- **Text safety:** every shown string goes through `clean` / `safeProse` / `cut` (`BR/browser-text.ts`). Callbacks hold records, never screen text.
- **Gates:** `runThroughStateGenerationGate` in `runSelection`; the scope-roots gate already covers `browse` as a writing command (`register.ts:147-162`).
- **Errors:** the browser catches a rejected `perform` and shows `Command failed unexpectedly.` (`PB:801-810`); a failed `refresh` today empties the lists (830-844). Fetch must keep the old lists.
- **No loop copies:** fetch is one handler call per user action.
- **Unused exports:** land each export with its first use (fallow).

## Comparator and Scenario Rules

- **Staged control rules:** `scripts/tui-compare.mjs:287-322` (`controls`), `{ due, label, find, replacement?, line }`, applied by `applyControl` 346-381. It only replaces at a fixed place; for `line === 1` with no replacement it pads with blanks at the same position (366-368). So the cells after a removed part of line 1 do not move. Removing ` Pending ` from the middle of the strip needs a new form that moves them and pads at the row end. Delete rows 293-320 with `due: 3`; write the replacements with `due: 7`.
- **Omitted rows:** `hiddenRows` 385-399 and `omitRow(frame, line, due, context, changes)` 401-420. `omitOffer` 959-975 drops `    Fetch` with `due: 3`; `startsOnInstall` 955-957 shows how to send an extra key to the pin.
- **Current phase:** 1596-1601, read from `.planning/STATE.md`; all `due: 3` rules stop when it reads 3.
- **Result document to delete:** `overflowCases` 1355, `checkResultPrompt` 1357, `resultDocument` 1387, uses at 1506 and 1549, self-tests near 2660 and 2815.
- `scripts/tui-scenarios.mjs`: hidden labels and notice replacement ~370-400, `onlyInPi` 1439, phase guard ~1470-1480 (`current_phase: 0?2`).
- `scripts/tui-browser-cases.mjs` 245-277: fixtures are built with `catalog([tools(project)], plugins, installed)`; follow 02-CASES.md for steps count, fault run and ledger row. `scripts/tui-reference.mjs:250-265` seeds the long result.
- The row assertions in `tui-scenarios.mjs` and `tui-compare.mjs` both carry `Run /reload after closing.`.

## Cucumber Drivers

- **Keys:** `features/lib/plugin-picker.ts:31-60` (`pickerKeys`). Add `"Ctrl+X": "\x18"`, `"Ctrl+R": "\x12"`, `"Ctrl+L": "\x0c"`; `pressPickerKey` 451-475.
- **Working marker (must change):** 392-400. `readyBrowser` excludes a frame whose fourth row from the bottom is `Working…`; `holdPickerRead` (655-) waits for it. A progress row that stays while the user navigates must not make the browser "not ready". `browse.test.ts` `choose()` also waits on `Working…`.
- **Open and read:** `openPicker` 435, `pickerHints` 369, `clickPicker` 591, `isControlRow` 289.
- **Held git request:** `features/step_definitions/git-host.steps.ts:195-199` arms `{ kind: "hold-git-body" }`; 404 and recovery steps are in the same file; `features/lib/https-git-host/server.ts:86, 518, 543` (`waitForRequestAfter(window)`, `waitForRequestsSettledAfter(window)`).

```typescript
const requestWindow = this.gitHost.mark();
tui.sendLine("hello");
await this.gitHost.waitForRequestAfter(requestWindow);
// ... this.gitHost.requestsSince(requestWindow).requests has status "pending"
```

(`marketplace/background-update.steps.ts:58-75`.) `waitForRequestAfter` defaults to 5 s. Cancel well before the git timeout.
- **Busy session:** `command.steps.ts:208-233` runs a command over RPC while a scripted `bash` tool runs. A terminal form for the browser does not exist; it is a new step.

## Unit Test Structure

- `test/edge/browser/plugin-browser.test.ts`: `plugin()`, `installed()`, `market()`, `outcome()`, `delayedCommand()` (52-91), `setup()` with `perform`/`refresh` overrides, `terminal`, `press`, `key`, `screen`, `exits` (93-139). Pointer: `point` 3472, `clickAt` 3490. TUI-S83 table 3547-3563: each new control adds `{ title, text, route, keys, columns? }`, and the loop also proves cancel by drag, wheel and key.
- Bounded work (PBC-07), 1428-1453: `countedCatalog(100)` against `countedCatalog(2000)` count formatted records; repeat with a counted message list.
- `test/edge/handlers/plugin/browse.test.ts`: strict-mock handlers and `ctx.ui.custom` capture; `mount` returns `{ screen, view, press, choose, close, command }` and verifies the mocks in `close`.
- Pure modules: `marketplace-source.test.ts`: `@fileoverview`, `node:assert/strict`, a table of `[input, expected]`, `import type` last.
- `reload.test.ts`: boundary mocks plus a recording reload port; a case that must not reload asserts an empty record.

## No Close Analog

| File or behavior | Role | Data flow | Reason |
| --- | --- | --- | --- |
| Progress and cancel control (`FetchControl`, progress row) | service | event-driven | No orchestrator reports per-target progress to a caller. Use 03-RESEARCH.md "Recommended control" |
| Timer that clears a notice | component | event-driven | `BR` has no timer. Only the `.unref()` and mock-timer usage above |
| A clickable control in the footer area | component | event-driven | All targets today come from `lines` above the footer |

## Metadata

**Analog search scope:** `EXT/edge`, `EXT/orchestrators`, `EXT/shared`, `EXT/platform`, `test/edge`, `test/orchestrators`, `features`, `scripts`. No test or program was run.
