# Phase 6: Marketplace Management - Pattern Map

**Mapped:** 2026-12-27
**Files analyzed:** 33 new or changed files or file groups
**Analogs found:** 31 / 33 (see "No Analog Found" for the parts without one)

All line numbers were read from the working tree of `features/tui` on 2026-12-27. Phase 5 has landed, so they differ from those in `06-RESEARCH.md`. `plugin-browser.ts` now has 4534 lines (the research says 3917), and `browse.ts` 1353.

Path prefixes: `E` = `extensions/pi-claude-marketplace`, `OM` = `E/orchestrators/marketplace`, `OP` = `E/orchestrators/plugin`, `ED` = `E/edge/handlers`, `BD` = `E/edge/browser`, `PB` = `BD/plugin-browser.ts`, `BH` = `ED/plugin/browse.ts`, `TB` = `test/edge/browser`.

Where `06-CONTEXT.md` "Decided after research" differs from `06-RESEARCH.md`, the context wins. In particular: the source is trimmed for the command; a record without a declaration offers no Autoupdate; a full removal also names the unused dependencies and warns about plugins elsewhere that need a removed one; Info uses the same labels in every state and shows the state in a row of its own; the unshipped entry `marketplace actions` becomes three entries.

## File Classification

| New or changed file | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- |
| `PB` (change) | component | event-driven | itself: plugin pages, forms, questions | exact |
| `BD/market-forms.ts` (new) | utility | transform | `BD/install-form.ts`, `PB` `changeItems`/`pruneItems` | role-match |
| `BD/market-outcome.ts` (new) | utility | transform | `BD/bulk-outcome.ts`, `BD/change-outcome.ts` | exact |
| `BD/market-removal-text.ts` (new) | utility | transform | `BD/removal-text.ts` | exact |
| `OM/removal-plan.ts` (new: pure plan and preview) | service | read, no lock | `OP/removal-preview.ts`, `OM/remove.ts` lock body | exact |
| `OM/remove.ts` (change) | service | CRUD under lock | `OP/uninstall.ts` `decideRemoval` | exact |
| `OM/add.ts` (change: `onOutcome`) | service | CRUD | itself | role-match |
| `OM/update.ts`, `OM/autoupdate.ts` | service | CRUD | no seam proposed; read only | n/a |
| `OP/bootstrap.ts` (change only if a fact is needed) | service | request-response | `OM/add.ts` | exact |
| `BD/browser-list.ts` (change: empty texts) | utility | transform | `emptyText` | exact |
| `BD/open-pages.ts` (change: pages of a gone record) | utility | transform | `withMembers`, `renewPages` | exact |
| `BD/retry.ts`, `BD/browser-session.ts` (change) | utility, store | transform | `Selection`, `retrySelection` | exact |
| `BD/shown-command.ts` (change: marketplace commands, `quoted`) | utility | transform | `commandArgs`, `shownCommand` | exact |
| `BD/text-editor.ts` (change: Source rules) | utility | event-driven | `SearchEditor` | exact |
| `BD/marketplace-source.ts` | utility | transform | reuse as is | exact |
| `BH` (change) | controller | request-response | `selectedHandler`, `runSelection`, `perform` | exact |
| `ED/marketplace/add.ts` (change: source as a value, `onOutcome`) | controller | request-response | `ED/plugin/uninstall.ts` | exact |
| `ED/marketplace/remove.ts` (change: expectation, `onOutcome`) | controller | request-response | `ED/plugin/uninstall.ts` | exact |
| `ED/marketplace/{update,autoupdate}.ts`, `ED/plugin/bootstrap.ts` | controller | request-response | reuse; probably unchanged | exact |
| `E/edge/register.ts` (change) | config | wiring | the `browse` binding | exact |
| `TB/market-{forms,outcome,removal-text}.test.ts`, `test/orchestrators/marketplace/removal-plan.test.ts` (new) | test | table | `TB/removal-text.test.ts`, `TB/bulk-outcome.test.ts`, `removal-preview.test.ts` | exact |
| `TB/{plugin-browser,browser-list,open-pages,retry,selection,text-editor,shown-command,message-rows}.test.ts` | test | event-driven | themselves | exact |
| `test/edge/handlers/plugin/browse.test.ts` | test | request-response | itself | exact |
| `test/orchestrators/marketplace/{add,remove}.test.ts`, `test/edge/handlers/marketplace/{add,remove}.test.ts` | test | CRUD | themselves | exact |
| `test/architecture/no-credential-leak.test.ts` | test | gate | its `planted` table | role-match |
| `features/plugin/tui/{add,update,remove}-marketplace.feature`, `marketplace-autoupdate.feature`, `marketplace.feature`, `bootstrap.feature` (new) | test | e2e | `features/plugin/tui/{uninstall,update,browse}.feature` | role-match |
| `features/step_definitions/...`, `features/lib/plugin-picker.ts` | test support | e2e | existing steps | exact |
| `scripts/tui-{unshipped,compare,scenarios,reference,browser-cases,case-proof}.mjs` | config | batch | the Phase 5 entries, now removed | exact |
| `docs`, `README.md`, `CHANGELOG.md`, `06-CASES.md` | docs | n/a | `05-CASES.md` | role-match |

## Pattern Assignments

### `PB`: pages, controls, forms, questions

**Entries, pages and state (current lines)**

| Concern | Lines |
| --- | --- |
| `PickerAction`, `PluginSelection`, `BulkFetch`/`BulkChange`/`BulkInstall`, `PickerResult` | 164-247 |
| `MarketplaceEntry`, `BrowserResult` | 276-318 |
| `Page` union, `Item`, `Control` | 467-536 |
| `selectionOf`, `scopesOf`, `isRepeatable` | 705-741 |
| `isQuestion`, `successorOf` | 878-906 |
| `ring`, `editor`, `editing` (one cut ring for all fields) | 988-990 |
| `dropFrame` / `push` / `back` | 1101-1131 |
| `entries`, `focus`, `hasRecords`, `hasField`, `query`/`search` | 1229-1342 |
| `controls`, `control`, `chooseScope` | 1343-1405 |
| `open`, `marketItems` | 1406-1474 |
| `subjectItems`, `messageItems`, `reread`, `retry`, `say`, `startAgain` | 2011-2211 |
| `actions`, `bulkItems`, `changeItems`, `heldItems`, `confirmation` | 2324-2532 |
| `begin`, `execute` | 2686-2787 |
| `finish`, `show`, `report`, `renew`, `markAction` | 2810-3080 |
| `handleInput`, `act`, `escape`, `edit`, `startSearch`, `navigate`, `select` | 3169-3495 |
| `title`, `itemRows`, `question`, `marketRows`, `body`, `empty`, `field` | 3620-4050 |

**Controls without records** (1343-1394). `controls()` returns nothing without a record today, and Installed already has `Actions` (the pattern to copy for Marketplaces):

```typescript
if (this.page.kind !== "root" || !this.hasRecords(this.tab)) {
  return [];
}
// ...
} else if (this.tab === "Installed") {
  const run = () => {
    this.editing = false;
    this.push({ kind: "actions" });
  };
  controls.push(this.control("Actions", "a", run));
}
```

`control(label, letter, run)` (1395) gives the text, the `ctrl+` key and the pointer target in one. Use it for `Add marketplace ^N`, `Bootstrap ^B` and `Actions ^A`. `act` (3360 area) finds a control by key before the field gets the key, so `^B`, `^N` and `^A` work in the search field too. The `actions` page has one title (`"Plugin actions"`, 3624) and one item list (`bulkItems`, 2369); Marketplaces needs its own kind or a field on the page.

**Marketplace page** (1429-1473, 3933-3946). Add `Update marketplace`, the Autoupdate action and `Remove marketplace` to `marketItems`, in the order of the research. Items are conditional pushes:

```typescript
const hasInstalled = market.plugins.some((p) => p.installed);
if (hasInstalled) {
  items.push(this.changeItem("update", market));
}
```

```typescript
...this.fields([
  ["Source", market.source],
  ["Available", count === undefined ? "unknown" : String(count) + noun],
  ["Installed", installed.join(", ") || "none"],
  ["Autoupdate", market.autoupdate ? "on" : "off"],
]),
```

The configuration row copies `details` (3650 area): `fields.push(["Scope", p.scope + layerLabels[p.layer]])`; `layerLabels` is at 252-258. `Info` is pushed only when the source or title is cut (1441-1451). `infoLines` (866-870) shows only title and `Source:` for a marketplace; keep its labels the same in every state.

**Forms with choices** (changeItems 2439-2484). A choice is an `Item` with `options`; scope is `scopeItem` (1769), checkboxes are `boxItems` (783):

```typescript
{
  label: "Configurations",
  options: [
    { name: "All", selected: !local },
    { name: "Local only", selected: local },
  ],
  run: () => { page.local = !page.local; },
},
```

`Update marketplaces` copies `scopeItems` (2494-2509): `scopeChoices.map(...)` with `use: "update"`, opening on All. Page state is mutable fields on the page object, as `PrunePage` (453-457) and `pruneItems` (2395-2409). Return every form and question item through `heldItems` (2511-2520):

```typescript
run: () => {
  if (!this.refuses()) {
    item.run();
  }
},
```

**The Source field.** No page has a text field as one of its items today. The list field is drawn by `field()` (4034-4050) and fed by `edit` (3395-3407):

```typescript
const text = this.editing
  ? "  " + this.accent("❯ ⌕ ") + this.editor.render(this.width - 7, theme, hint)
  : "    " + this.muted("⌕ ") + (plain(this.query) || this.muted(hint));
return [this.wideRow(text, () => { this.openField(); })];
```

```typescript
if (key === "enter" || key === "down") {
  this.editing = false;
} else if (step !== undefined && this.page.kind === "root" && !this.editor.text) {
  this.openTab(tabAfter(this.tab, step));
} else if (this.editor.handle(data)) {
  this.searchTyped();
}
```

Differences to build: `escape` (3378-3393) clears the text first, but Source leaves the form at once; `searchTyped` writes into `queries`, but Source writes into the form page; `render` returns the hint uncut (`text-editor.ts:277-280`). Keep `this.ring` shared, with a second `SearchEditor(this.ring)` or the same editor opened with the text of the page. `isText()` and `isWaiting()` (3240-3270, 3360) decide whether keys and scrolling go to a text.

**Removal question.** `Page` kind `remove` (401-404), `ask` (2298), `askAgain` (2313), `confirmation` (2522-2532, Cancel first) and `question` (3895-3910). The arm in `actions` (2352-2359) is the way to offer no Remove:

```typescript
const items = this.confirmation("Uninstall", submit);
const { canRun } = removalQuestion(page.expectedRemoval, page.detail.dependents);
return this.heldItems(canRun ? items : items.slice(0, 1));
```

`isQuestion` (878) must include the new kind, so that arrows and Tab move between the buttons (3450-3453). `title` (3620) needs `"Remove marketplace ...?"`, `leaveForm` (2972) lists the form kinds, and `back` leads to the page.

**Start of an operation.** `begin` (2686-2714) is the only way in. `runSeveral` (2485-2492) shows the call:

```typescript
this.begin(command, subject, (work) => this.execute(command, work));
```

`begin` takes `words[command.action].now` from `BD/operation.ts`, so each new action needs a row in `words`. `work.cancel` stays undefined (no Cancel).

**Places that read "no plugin" as something else.** Each must ask for the action:

| Line | Reading today |
| --- | --- |
| 700-702 `isBulkChange` | no plugin, not fetch, not install |
| 705-708 `selectionOf` | returns the whole command |
| 720-727 `scopesOf` | both scopes without `scope` |
| 2020-2034 `subjectItems` | `Open marketplace` when `plugin === undefined` |
| 2117-2126 `startAgain` | `fetchSeveral` or else `runSeveral` |
| 2854-2857 `show` | only a bulk change says `See Messages.` |
| 2891 `forgetOffer` | matches plugin and marketplace |

**Lists change.** `renew` (3042-3070):

```typescript
this.checked = afterRefresh(this.checked, this.markets, markets);
this.markets = markets;
this.lists = createBrowserList(markets);
for (const tab of tabs.filter((name) => !this.editing || name !== this.tab)) {
  if (!this.hasRecords(tab)) {
    this.queries[tab] = "";
  }
}
renewPages(positions, { market: ..., plugin: ... });
```

Additions go here: drop a name from `this.filters.off` with its last record (`Filters`, `browser-list.ts:20-24`); pop the pages of a removed record (analog `withMembers`, `open-pages.ts:54-61`, applied to the stack); clear a scope or search only if it hides a new record. `successorOf` (890-906) already places the cursor on the neighbor; set `this.position.id = JSON.stringify([scope, name])` (the id of `marketEntries`, `browser-list.ts:265`) for a new record.

**Result and message.** `show` (2839-2888) reads the lists first, then sets the notice. `report` (2981-3015) builds the `Message`; `outcome.reload` calls `session.changed()`; every text goes through `shownText`. `say` (2107) is for "Nothing left to retry.".

**Pointer targets.** `listRow`, `rowOf`, `itemRows` (3811-3860) and `controlRows` (4021) build targets with the row. A new control or field gets a row in the `TUI-S83` table of the unit test.

**Empty texts.** `empty()` (3989-4018) picks the `EmptyList`; the words are in `emptyText` (`BD/browser-list.ts:346-376`):

```typescript
return place === "browse"
  ? "No plugins to install" + where + ". Ctrl+F shows installed and unavailable plugins."
  : "No marketplaces. After closing, run\n/claude:plugin marketplace add <source>";
```

The text `"No plugins in your marketplaces. See Installed."` is inline at `PB:4014`. Hints: `emptyHints` (`BD/footer-hints.ts:11`), `emptyHint`/`recordHint` in `PB`.

### `BD/market-outcome.ts` (utility, transform)

**Analog** `BD/bulk-outcome.ts` (read rows, never text). Header and types (lines 1, 17-59):

```typescript
/** @fileoverview How a typed command on several plugins ended, read from its rows and events and never from its text. */
export interface CommandRow {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly row: ResolvedRow;
}
```

The result shape is `FetchEnd` from `bulkText` (the end of the file):

```typescript
return {
  text: [leadText(report, command, market), ...groups
      .filter(([, plugins]) => plugins.length)
      .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
  ].join(" "),
  causes: [...members.flatMap(({ lines }) => lines), ...notes],
  isError: members.some(({ kind }) => ["held", "failed", "not-started"].includes(kind)),
};
```

Reuse `updateOutcome`, `failureOf`, `versionStep` (`BD/change-outcome.ts`; `failureOf` collects cause chain, leaks and rollback) and `lostParts` (`BD/install-outcome.ts`). `idleText` shows the scope wording for "Nothing to ...". A record without a row follows `silentMember` / `unreadReport`: an empty set must not read as success. A dependency row has `@` in its name (`dependencyOf`). For Add, the row `(added)` can carry dependency rows. The marketplace row itself has `marketplaceSubject` children (see the research, question 4); `cascadeRows` (`BH:414-420`) gives only plugin rows, so read the block status from `presentation.marketplaces`.

### `BD/market-forms.ts` (utility, transform)

**Analog** `BD/install-form.ts` (pure option rules) and `PB` `changeItems`. Counts for bulk Autoupdate are pure over `readonly MarketplaceEntry[]`, scope choice and `All`/`Local only`; `sourceScopes` (`PB:743-747`) is the shape:

```typescript
return (["project", "user"] as const).filter((scope) =>
  markets.some((m) => m.scope === scope && m.plugins.some((p) => p.fetchable)),
);
```

A record counts by `layer` (`""` Base only, `" (Local)"`, `" (Base, Local)"`, from `layer()` at `BH:115-121`). Note that `""` also means undeclared: `MarketplaceEntry` cannot tell "Base only" from "no declaration" today. `layer()` needs a fourth answer, which the facts change must add.

### `BD/market-removal-text.ts` (utility, transform)

**Analog** `BD/removal-text.ts`. Pure function returning lines and `canRun` (lines 104-150):

```typescript
export function removalQuestion(
  expectation: RemovalExpectation,
  dependents: InstalledDependents | undefined,
): { readonly lines: readonly DocumentLine[]; readonly canRun: boolean } {
  // ...
  const reason = refusal(expectation, dependents);
  if (reason) {
    return { lines: [...target, { inspection: reason }], canRun: false };
  }
```

Also copy: `byName` sort (line 48), the scope sentence (`"Applies to this repository. ..."`), the `Will uninstall:` / `Still needed by:` lists with two-space indent, `clean()` on every name, and the closing `"Reload after removal to update the active session."`. `refusal` (lines 51-77) is the wording for unreadable and needed cases.

### `OM/removal-plan.ts` (service, read without lock)

**Analog for the preview** `OP/removal-preview.ts:48-88`: never throws, unknown is an answer of its own.

```typescript
try {
  const locations = locationsFor(scope, cwd);
  const state = await loadState(locations.extensionRoot);
  // ...
  const read = await buildScopeDeclarationIndex({ state, locations, exclude: target });
  if (!read.ok) {
    return { kind: "unknown", declarer: read.declarer };
  }
  const layers = await loadTargetLayers({ locations, local: false });
  // ...
} catch (error: unknown) {
  hookDebugLog(`dependents of ${target} not read: ${errorMessage(error)}`, "browse");
  return { kind: "unknown" };
}
```

**Code to move out of `OM/remove.ts`** (the first task, with no change of behavior): `RemovePlan` 621-628, `fullRemovePlan` 630, `isDependencyRecord` 637, `planStandaloneRemove` 655-698, `layerRemovalEntries` 700-717, `readRetentionIndex` 767-786, `refuseHeldRemovals` 818-839, and the selection half of `cascadeDependencies` 847-871:

```typescript
const order = (plan.layerOnly ? pruneOrphansReachableFrom : pruneOrphans)(
  candidates, index, removed,
);
```

`LayerGateStop`, `DeclarationIndexStop` and `HeldRemovalStop` carry the refusals to `surfaceRemoveStop` (1178); move them with the code or keep the leaf returning data. `removal-plan.ts` must not import a marketplace ledger (BLOCK C, `eslint.config.js:283-294`), and BLOCK F lints it, so it names no git surface. `cascadeDependencies` also re-checks `isHeldBy` against what actually left (868-875); that stays in `remove.ts`.

### `OM/remove.ts`: check under the lock

**Analog** `OP/uninstall.ts:203-224, 312-319, 565-623`:

```typescript
export interface RemovalExpectation {
  // ...
  /** The `name@marketplace` keys of the unused dependencies that the question named. */
  readonly pruned: readonly string[];
}

function previewChanged(): UninstallRefusedError {
  return new UninstallRefusedError(
    "concurrently updated",
    "Uninstall preview changed. Review it again.",
  );
}
```

```typescript
const named = args.expectedRemoval?.pruned;
if (named && args.prune) {
  const pruned = pruneOrphans(candidates, index, new Set([key]));
  if (!pruned.every((member) => named.includes(member))) {
    throw previewChanged();
  }
}
```

**Where:** `runRemoveLockBody` (894-1016), after `refuseHeldRemovals(...)` at 970-976 and before `cascadePluginsInPlace` at 991. Use an error class of its own with a `ContentReason`, mapped in `surfaceRemoveStop` (1178) beside the other stops. The record-gone arm (942-949) stays: it answers `(removed)` alone.

The option joins `RemoveMarketplaceOptions` (215-270), whose injection seams (`cascade?`, `declarationIndex?`) show the style: optional, documented, one `??` fallback.

**Fact after the commit:** `commitRemove` (725-745) returns whether the record was deleted, and `plan.layerOnly` is known there. Call `onOutcome?.({ layerOnly, recordKept })` beside `emitCleanRemoval` in `runRemoveOutcome` (1387-1518, call near 1508). A partial failure returns before it (`emitPartialFailure`).

### `OM/add.ts`: typed fact

Options at `AddMarketplaceOptions` (234 ff.). The kinds come from `recordedSourceAction` (640-678):

```typescript
if (source !== undefined) {
  return { kind: "repair", record, source, declare: declared === undefined };   // "repaired"
}
if (declared !== undefined || !declareMissing) {
  return { kind: "reuse", added: { status: "unchanged", name } };               // "unchanged"
}
await writeMarketplaceConfigEntry(...);
return { kind: "reuse", added: { status: "added", name } };                     // "declared"
```

A fresh add runs through `runAddInGuard` (1205-1294) to `saveAddedMarketplace`; `action` is visible only there, so `runAddInGuard` has to report the repair. Emit the fact in `runAddOutcome` (1737-1817) after the lock: at the `unchanged` arm and before `notifyAdded`. Cognitive limit: add a helper, do not grow `runAddOutcome`. `OP/bootstrap.ts:116-152` builds `AddMarketplaceOptions`, so Bootstrap can pass the same callback if it needs "already there" (its row `(skipped) {already added}` already says so).

### `OM/update.ts`, `OM/autoupdate.ts`, `OP/bootstrap.ts`

No seam is proposed. Facts to read:

- `updateAllMarketplaces` (`update.ts:325-385`): state read per scope, Project first, one notification per marketplace; no target gives an empty cascade (349-355). `updateMarketplace` 284-321.
- A record that goes during its update gives no notification (`snapshotAfterRefresh`, 699 ff.).
- `cascadeAutoupdates` 767-835, `refreshOneMarketplace` 944.
- A progress callback would go in the loop at `update.ts:364-384`, as `OP/fetch.ts:436-450` does (`started`, `begun`, `settled`). No decision asks for it.
- `autoupdate.ts`: `planEveryFlip` 508-521 writes every record of state, `flipScopes` 568-596 collects rows and one failure.

### `BH`: facts and routes

**`readScope`** (137-210). The effective autoupdate bug is at 181-185:

```typescript
autoupdate: effectiveMarketplaceAutoupdate(
  name,
  (ownValue(layers.other.marketplaces, name) ?? ownValue(layers.current.marketplaces, name))
    ?.autoupdate,
),
```

Fix by field: `local?.autoupdate ?? base?.autoupdate` (`effectiveMarketplaceAutoupdate`, `E/domain/official-marketplaces.ts:49-62`). Return who decides and both values, plus the reason of an unreadable catalog (`offeredPluginCount`, `E/edge/marketplace-counts.ts:28-45`, returns only `undefined`). `sourceKey` (133) compares sources.

**Extra arguments to a handler** (`selectedHandler`, 239-277):

```typescript
if (selection.action === "uninstall") {
  return (input, context, capture) => {
    assert(selection.expectedRemoval);
    return handlers.uninstall(input, context, capture, undefined, selection.expectedRemoval);
  };
}
```

**Progress** (`RunOptions.onProgress`, 229-237; `changeSeveral` in `makeBrowseHandler`; `followerOf`, `PB:2739`).

**Route** (`runSelection`, 296-338):

```typescript
const route = { commandId: `plugin ${action}`, handler, args } as const;
await runThroughScopeRootsGate(route, ctx, derived, (view) =>
  runThroughStateGenerationGate(route, ctx, derived,
    () => handler(args, ctx, derived, view), generationProbeFor(view)),
);
```

A marketplace command cannot pass `targetOf` (280-294) and `parsePluginTarget`: give it a function of its own that keeps both gates, with `commandId: "marketplace add" | "marketplace remove" | "marketplace update" | "marketplace autoupdate" | "marketplace noautoupdate" | "plugin bootstrap"` (`E/edge/router.ts:268-296`). Capture with `captureTuiPresentations(ctx, run, ...)`.

**Reading the rows.** `textOf` 516, `needsReload` 805-812, `unreadCatalogs` 478, `actionFacts` 422, `hasThrown` 845, `saidBy` 879. `changeRest` (inside `makeBrowseHandler`) is the loop of one typed command per target, for Retry of update:

```typescript
// eslint-disable-next-line no-await-in-loop -- The commands share the state lock of a scope.
const items = await runSelection(handlers, command, ctx, run, options).catch(() => []);
```

**`perform`** (from line 1282): branches on `control`, `check.kind`, then `assert(selection.plugin !== undefined)` at 1294. Marketplace actions must be taken before that assert. `BrowseActionHandlers` is at 100-111.

`makeBrowseHandler` starts at 1035; `refresh` (1056) reads project then user.

### `ED/marketplace/{add,remove}.ts`: a value the typed command never has

**Analog** `ED/plugin/uninstall.ts:38-77`:

```typescript
export type UninstallHandler = (
  ...params: [...Parameters<SubcommandHandler>, RemovalExpectation?]
) => Promise<void>;
// ...
return async (args, ctx, run, _view, expectedRemoval): Promise<void> => {
  // ...
  ...(expectedRemoval !== undefined && { expectedRemoval }),
```

`makeAddHandler` (`add.ts:32-58`) and `makeRemoveHandler` (`remove.ts:28-51`) both open with `openMarketplaceCommand` (`shared.ts:119-139`), which requires the positional. With a source value, `add` must read only `--scope` and `--local` from the text (`extractLocalFlag` then `parseCommandArgs` with `required: false`, as `update.ts:49-64`). `add` passes `commandLine: true`; keep it.

Unchanged and reusable: `makeMarketplaceUpdateHandler` (one optional name, `--scope`), `makeAutoupdateHandler(enable)` (name optional, `--scope`, `--local`), `makeBootstrapHandler` (no arguments, rejects `--scope`).

### `E/edge/register.ts`

`browse` is built at 214-229, before the `handlers` object (231-264) that creates the marketplace handlers inline (232, 249-260). Lift them to `const`s above `browse`, as `install` to `fetch` (195-204), and use the same instance in both places:

```typescript
const uninstall = makeUninstallHandler(hooksRouting, deps.completionCache);
// ...
const browse = makeBrowseHandler({ install, uninstall, /* + marketplace handlers */ },
  createBrowserSession(), deps.completionCache);
```

### `BD/text-editor.ts`

The tables to change for Source: `deletions` (141-147) has `alt+delete` and `ctrl+alt+delete` as one character; `cuts` (149-158); `moves` has `alt+home` / `alt+end`; `fieldKey` (50-61) drops modifiers on Home and End:

```typescript
if (parts.length > 2 && (name === "home" || name === "end")) {
  return name;
}
```

Use a constructor option on `SearchEditor` (164-176), not a subclass. `typedText` (20-31) already refuses a paste with control characters. `CutRing` (107-140) is shared.

### `BD/retry.ts`, `browser-session.ts`, `shown-command.ts`

`Selection` (`browser-session.ts:18-19`) gets the marketplace selections without previews:

```typescript
export type Selection =
  Omit<PluginChange, "expectedRemoval"> | BulkFetch | BulkChange | BulkInstall;
```

`retrySelection` (`retry.ts:319-345`) gets an arm per action before the `plugin === undefined` arms (the last one treats the rest as a fetch or a change). The "only what is left" analog is `remainingChanges` (256-281):

```typescript
return only.length > 1 ? { ...selection, only } : only[0];
```

`canRepeat` (177) and `isRepeatable` (`PB:731`) stop endless offers. `unreadMarket` (222-230) reads `selection.plugin`. `commandArgs` / `shownCommand` (`shown-command.ts:40-65`) build `"/claude:plugin " + selection.action + " " + args`; marketplace commands need `marketplace <verb> <name>`, and Add needs `quoted(source)`, tested with `tokenizeArgs` (`E/edge/args.ts:75`). `shownText` (80) masks a line; `marketplaceSource` (`marketplace-source.ts:40`) masks a parsed source. The raw source for Retry stays only in `message.selection`.

## Shared Patterns

| Concern | Source | Apply to |
| --- | --- | --- |
| Shown text | `clean` (`browser-text.ts`), `shownText` | every name, source, cause, note, working row |
| Credentials | `marketplaceSource`, `sourceKey` (`BH:133`) | page, list, Info, result, compare |
| One operation at a time | `refuses` 2678, `begin` 2686, `heldItems` 2511 | every control, form, question |
| Gates | `runSelection` (`BH:296-338`) | every command |
| Reload | `needsReload(items)` (`BH:805`) | every marketplace result, never a catalog alone |
| Module header | `/** @fileoverview ... */`, pure functions; state stays in `PB` | the new modules |
| Exports and limits | cognitive 15, cyclomatic 20, no clones, no unused export | move rules out of `PB` first |
| Coverage | each source file has a paired test at 100% | all new modules |
| Traceability | cite `PBM-0n`, `PBN-07`, `TUI-Sn` only | source, tests, commits |

## Evidence Tools

**`scripts/tui-unshipped.mjs`** (only `marketplace actions` belongs to this phase, lines 18-26):

```javascript
"marketplace actions": {
  rows: [
    "    Update marketplace",
    "    Enable autoupdate",
    "    Remove marketplace",
    "    Bootstrap ^B",
    "    Add marketplace ^N   Actions ^A   Bootstrap ^B",
  ],
},
```

Split it into `bootstrap`, `add marketplace`, `marketplace actions`, so each plan deletes its own. `Disable autoupdate` is missing from the rows (`seed` sets `auto: false`). `lacks` (56) and `unshippedRows` (62-74) read the entry.

| Rule that names the entry | Where |
| --- | --- |
| `stageNoOffers` (control `Add or update marketplaces`) | `tui-compare.mjs:474-508` |
| `stageLocal` (`Bootstrap ^B`, `Actions ^A` on Marketplaces only, `Add marketplace ^N`, then `unshippedRows`) | `tui-compare.mjs:606-634` |
| `stageEmpty` (case `E1`: control, text, hint) | `tui-compare.mjs:636-676`, called from `staged` 678-700 |
| self-tests | `tui-compare.mjs:2002, 2425, 2704, 2708, 2825-2843` |
| `withoutMarketplaceActions` | `tui-scenarios.mjs:523-542` |
| `referenceKeys` (`End Enter` to `Down Enter`) | `tui-scenarios.mjs:1896-1905` |
| comment on control rows | `tui-scenarios.mjs:1915`, `tui-compare.mjs:368` |

`stageLocal` for `Actions ^A` must not remove the shipped `Actions ^A` of Installed; it is already limited to `isMarkets` (610-614).

| Tool | Where | Note |
| --- | --- | --- |
| `seed` | `tui-reference.mjs:123-175` | `auto: false` and no official marketplace; add both by fixture |
| `seedResult` | `tui-reference.mjs:655-720` | replaces only the command outcome; add update, duplicate name, removal |
| `seedFailure` | `tui-reference.mjs:725-755` | one generic failure of the pin gets reason and causes |
| `word…` helpers | `wordRemoval` 331-365, `wordUpdate` 369, `wordBulkUpdate` 432, `wordReinstall` 492, `wordBulkReinstall` 544, `wordPrune` 587 | wrap `app.items`, `app.notify` or `app.removalPlan` to give the pin Pi's words. Use for `already up to date` and the new removal lines |
| `pointToMessages` | `tui-reference.mjs:713-722` | long results |
| `rowFaults`, `recordFaults`, `inject` | `tui-case-proof.mjs:188`, `771`, `783` | one fault per proof of a scenario; new scenarios need one |
| `Q1-box` | `tui-browser-cases.mjs:1631-1643` (comment and route) | extend into the marketplace page |
| longer routes | `longCatalog` comment `tui-browser-cases.mjs:377`; `P8` 2579, `P9` 2674, `P15`/`P15-mixed` 2688; `E1` 36; proofs `3024, 3911-3917` | row counts change with `Bootstrap` |

Example of a `word…` helper (`tui-reference.mjs:331-340`):

```javascript
function wordRemoval(app) {
  const removalPlan = app.removalPlan.bind(app);
  app.removalPlan = () => {
    const plan = removalPlan();
    // return { ...plan, lines: ... } with Pi's words
  };
}
```

## Cucumber

**Driver** `features/lib/plugin-picker.ts`: `pickerControls` (304-308) strips two controls and must stop:

```typescript
.map((line) => line.replace(/ {3}(?:Add marketplace \^N|Bootstrap \^B).*$/u, "").trim());
```

`isControlRow` (294) does not match a row that starts with `Add marketplace` or `Bootstrap`, so extend it for an empty browser. Steps `shows these controls`: `filters.feature` (17), `messages.feature` (48, 94, 299), `bulk.feature:38`, `fetch-many.feature:184`, `pointer.feature:193`, `terminal.feature:188`. `isWorkRow` (449) needs the new verbs; `test/architecture/plugin-picker.test.ts` covers it. The settle pattern in `browse.test.ts` `mount` (`\w+ing .+…`) already fits.

**Old empty text:** `features/plugin/tui/browse.feature:8-13, 21-26`; `TB/browser-list.test.ts:706`; `test/edge/handlers/plugin/browse.test.ts:789`; `TB/plugin-browser.test.ts:4057, 4901` (scope variant).

**Existing steps to reuse**

| Need | Step or helper | Where |
| --- | --- | --- |
| official marketplace without network | `the marketplace {string} is published as the official marketplace`; `the git host receives these requests:` | `step_definitions/marketplace/publishing.steps.ts`; `git-host.steps.ts:598`; used in `features/plugin/bootstrap.feature` |
| other source kinds | `... is published as a {source kind} source`, `... hosted source served as {string}`, `... external manifest` | `marketplace/publishing.steps.ts:111-200` |
| new catalog version | `the marketplace {string} offers these plugins:` (repeat it), `the marketplace {string} update source contains this manifest:` | `publishing.steps.ts:186`, `update.steps.ts:25` |
| broken catalog | `the manifest of the marketplace {string} to update is not valid json` / `breaks the manifest schema` | `update.steps.ts:50-68` |
| git repositories | `publishGitRepository`, `pushGitRepository`, `commitGitWorkTree` | `features/lib/git-marketplace.ts:25-106` |
| credentials | `the user has stored a credential for the git host ...`, `... credential helper ...`, `the git host receives no request` | `git-host.steps.ts:358-430, 671` |
| secrets | `the terminal has exposed no source credentials` (fixed word list, `picker.steps.ts:470-490`), `no result of the command contains {string}` (`command.steps.ts:388`) | the first needs the new secret in its pattern |
| second session | `another process holds the state lock of the {word} scope`, `the other process releases ...`; `... in a separate home` | `scope-state.steps.ts:98, 241`; `picker.steps.ts` |
| paste | `the user pastes {string} in the plugin browser` (and `..., which changes nothing`) | `picker-input.steps.ts:64-75` |
| field and focus | `the search field shows/keeps {string}`, `the plugin browser marks the row {string}` | `picker-input.steps.ts:169-183`; Source needs a field step of its own (`readField` looks for `⌕`) |
| layer files | `writeLayerMarketplaces`, `readLayerMarketplaces` | `features/lib/layer-config.ts:83, 148` |

Command-level scenarios to read for outcomes: `features/marketplace/{add,failed-add,update,autoupdate,remove,credentials,github-source,git-source,state-lock}.feature`. Local git over `file://` is refused by `add`; use the redirect or the https host.

## Unit Test Structure

- `TB/plugin-browser.test.ts`: factories `plugin` 55, `installed` 73, `market` 77, `outcome` 94, `delayedCommand` 109, `setup` 119-185 (records `calls`, has `press`, `key`, `screen`, `session`, `exits`); `bothScopes` 3620; `frameOf`/`cellOf`/`click` 4068-4110; route constants 4139-4185 (`toMarket`, `actionsKey`, `toRetry`); `TUI-S83` click table near 4217. The file has 15509 lines, so use `grep`.
- `test/edge/handlers/plugin/browse.test.ts`: `createHermeticScope` 66, `marketplaceRecordIn` 71, `createMockActionHandlers` 113 (add the new handlers here), `writeCatalog` 239, `mount` 438-545 (strict-mock ctx, `press`, `settle`, `close`), `seedOffer` 822, `changeOfAlpha` 1345, `updateOfSeveral` 1623.
- `TB/removal-text.test.ts:1-40`: `expected ... satisfies RemovalExpectation`, shared `head`/`tail` lines, a `for` table of `{ title, preview, chosen }`.
- `TB/bulk-outcome.test.ts:1-50`: row factories `moved`, `partly`, `skipped`, `inTools`, `failureOf`; copy for market rows.
- `test/orchestrators/plugin/removal-preview.test.ts:1-40`: `seed(cwd, marketplaces, broken, scope)` with `createHermeticEnvironment`.
- `test/orchestrators/marketplace/remove.test.ts`: `seedMarketplace` 202, `projectCase` 214, `dualScopeCase` 251, LAYER-03 tests from 928, `stateTransaction` seam for races.
- `test/orchestrators/marketplace/add.test.ts`: `createGitOps` 197, `addMarketplace` wrapper 315, `makeCtx` 332, `withTmpScope` 422.
- `test/edge/handlers/marketplace/add.test.ts`: `createHermeticScope` 259, `createGitPort` 276, `createAddDeps` 284, `trapGitProcess` 200.
- `test/orchestrators/plugin/bootstrap.test.ts`: on-disk contract.
- `test/architecture/no-credential-leak.test.ts:590-610, 695 ff.`: a table of `site` and `planted` secrets.
- Every test uses a hermetic home.

## No Analog Found

| Part | Reason |
| --- | --- |
| a form page with a text field among its items (Source, with its own focus, Escape and paste rules) | every field today sits above a list |
| a result folded from one notification per marketplace, compared with the records before and after | `bulk-outcome.ts` compares rows with events; update has no events for marketplaces |
| dropping the pages of a removed record, and a name from `Filters.off` | `renewPages` keeps a gone record; nothing edits `off` on refresh |
| a `Page` shown while the browser has no record, with controls | `controls()` and `hasField()` return nothing then |

## Metadata

**Analog search scope:** `E/edge`, `E/orchestrators/{marketplace,plugin}`, `E/domain`, `test/`, `features/`, `scripts/tui-*`. All named analog paths are in the source tree; none is a mirror under `.gsd`.
**Not run:** no test, script, npm or git write command.
