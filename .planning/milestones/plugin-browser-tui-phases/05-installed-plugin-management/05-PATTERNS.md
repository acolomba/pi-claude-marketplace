# Phase 5: Installed Plugin Management - Pattern Map

**Mapped:** 2026-12-26
**Tree:** `cb2d9e0e9`. Line numbers are of this tree. Plans edit `plugin-browser.ts` one after another, so find a function by name once an earlier plan has landed.

Short paths: `EXT` = `extensions/pi-claude-marketplace`, `BD` = `EXT/edge/browser`, `PB` = `BD/plugin-browser.ts`, `BR` = `EXT/edge/handlers/plugin/browse.ts`, `HP` = `EXT/edge/handlers/plugin`, `OP` = `EXT/orchestrators/plugin`.

`05-CONTEXT.md` is newer than `05-RESEARCH.md` and wins where they differ, above all in "Decided after research". Its decision IDs are local to planning. Do not put them in source, tests or commit messages.

The new module names follow 05-RESEARCH.md and are proposals.

Where CONTEXT changes a research proposal:

- Consent for an update: compare after the sync and before the swap, and refuse when the update omits something that **was not shown**. Fewer omissions are no refusal. The typed command without the browser keeps its behavior.
- Local over Base: the result of picking Base is the command's refusal, which names Local.
- Retry of a bulk run: one typed command for each failed or not-started plugin. When nothing names them, repeat the bulk command.
- A failure row named after the marketplace, `(update)`, `(reinstall)` or `(prune)` counts as the failure of the target.

## File Classification

### Production

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `BD/update-form.ts` | new | component (rows, opening row) | transform | `BD/install-form.ts` | role-match |
| `BD/removal-text.ts` | new | component (text of a question) | transform | `PB` `removal` 3239-3267, `removalPreview` 538-552 | exact (move and extend) |
| `BD/change-outcome.ts` | new | service (rows to kind to text) | transform | `BD/install-outcome.ts`; `batchText`, `memberLines` in `BD/batch.ts` 279-311, 539-576 | role-match |
| `OP/removal-preview.ts` | new | service (read only) | request-response, file-I/O | dry-run branch of `OP/prune.ts` 238-283; `readDeclarers` `OP/uninstall.ts` 344-362 | exact |
| `PB` | modify | component | event-driven | itself | exact |
| `BD/operation.ts` | modify | model | event-driven | itself (`words`, `Work`, `progressAfter`, `workRow`) | exact |
| `BD/retry.ts` | modify | pure rules | transform | itself | exact |
| `BD/browser-session.ts` | modify | store | event-driven | itself (`Selection`) | exact |
| `BD/shown-command.ts` | modify | utility | transform | itself, `selectionFlags` 32-42 | exact |
| `BD/info-rows.ts` | modify | utility | transform | itself, `infoRows` 199-231 | exact |
| `BD/open-pages.ts` | modify | utility | transform | itself, `renewPages` 68-87 | exact |
| `BD/footer-hints.ts` | maybe | utility | transform | itself | exact |
| `BR` | modify | handler | request-response | itself | exact |
| `EXT/edge/register.ts` | modify | config (wiring) | request-response | itself, 190-222 | exact |
| `HP/update.ts` | modify | handler (extra argument) | request-response | `HP/uninstall.ts` 30-69 (`UninstallHandler`), `HP/fetch.ts` (`FetchHandler`) | exact |
| `HP/uninstall.ts`, `HP/reinstall.ts`, `HP/prune.ts`, `HP/enable-disable.ts` | read only, unless a type changes | handler | request-response | themselves | - |
| `OP/update-preflight.ts` | modify (confirmed offer) | service | request-response | itself, `expectVersion` 282, 1072-1085; decline 649-656 | exact |
| `OP/update-flow.ts` | modify (`onProgress`, pass-through of the offer) | service | batch | `OP/fetch.ts` 134-159, 436-450 | role-match |
| `OP/uninstall.ts` | modify (confirmed prune keys) | service | CRUD | itself, `decideRemoval` 560-630, `sweepOrphans` 1033-1050 | exact |

`OP/dependency-index.ts`, `EXT/domain/dependency-orphans.ts` and `OP/info.ts` need no change. They are read-only sources.

### Tests, tools, documents

| File | New? | Closest analog |
| --- | --- | --- |
| `test/edge/browser/{update-form,removal-text,change-outcome}.test.ts` | new | `install-form.test.ts`, `install-outcome.test.ts`, `batch.test.ts` |
| `test/orchestrators/plugin/removal-preview.test.ts` | new | `prune.test.ts`, `dependency-index.test.ts` |
| `test/edge/browser/{plugin-browser,operation,retry,browser-session,shown-command,info-rows,open-pages}.test.ts` | modify | themselves |
| `test/edge/handlers/plugin/{browse,update}.test.ts` | modify | themselves; `uninstall.test.ts` for the extra argument |
| `test/orchestrators/plugin/{update-preflight,update-flow,uninstall}.test.ts` | modify | themselves |
| `features/plugin/tui/{update,reinstall,prune,bulk}.feature` | new | `features/plugin/tui/{uninstall,install-many,fetch-many}.feature`; `features/plugin/{update,reinstall,prune}.feature` |
| `features/plugin/tui/{uninstall,browse,installed,install*,messages,navigation,plugin-info,retry}.feature` | modify | themselves |
| `features/lib/plugin-picker.ts` | modify | itself, `isWorkRow` 449-453 |
| `features/step_definitions/plugin/{publishing,operations,picker}.steps.ts` | modify | themselves |
| `scripts/tui-{unshipped,compare,scenarios,reference,browser-cases,case-proof}.mjs`, `tui-browser-evidence.json` | modify | themselves |
| `05-CASES.md` | new | `.planning/phases/04-compatibility-and-batch-installs/04-CASES.md` |
| `README.md`, `README.es.md`, `CHANGELOG.md`, `.planning/PROJECT.md` | modify | themselves (`readme`, `changelog` skills) |

## Pattern Assignments

### Pages and forms in `PB`

**Actions of a plugin** (`detailItems` `PB:1225-1253`). Add `Update now` and `Reinstall` (not when disabled) between Enable/Disable and Uninstall:

```typescript
if (p.installed) {
  const action = p.status === "disabled" ? "enable" : "disable";
  items.push(
    this.operation(detail, action, caption(action) + " plugin", [p.scope]),
    this.operation(detail, "uninstall", "Uninstall", [p.scope]),
  );
}
```

**Form or direct run** (`operation` `PB:1255-1289`). Uninstall always pushes the form. Enable and Disable submit at once when there is no choice. Update and Reinstall always push the form, so they join the `uninstall` exception at 1277-1283:

```typescript
} else if (
  operation !== "uninstall" &&
  scopes.length === 1 &&
  !this.choicesOf(form).hasLayers
) {
  this.submit(form);
} else {
  this.push(form);
}
```

`Operation` and `PickerAction` (`PB:132, 271`) get the new verbs. `words` (`operation.ts:11-17`) needs each of them, or `begin` fails to compile.

**Which configuration** (`initialLocal` `PB:440-446`) covers only enable, disable and uninstall. Update and Reinstall need the same rule as uninstall (`layer === "local"`). `choicesOf` (`PB:1385-1405`) already returns `hasLayers` for `layer === "both"`. `choiceItems` (`PB:1436-1467`) draws Scope and Configuration.

**The install form's choices and checkboxes** (`formItems` `PB:1410-1433`, `optionItems` 1667). A checkbox is an `Item` with `checked` (`PB:377-388`). Space and the hint already work through `takesKey` and `itemHint` (`PB:390-402`). The row painter draws the box and gives it a one-click target (`itemRows` `PB:3181-3193`):

```typescript
if (checked !== undefined) {
  const row = this.listRow(lead + paint(boxOf(checked) + label), label, click);
  return [
    boxed(row, label, () => {
      pos.cursor = index;
      run();
    }),
  ];
}

const rows = [lead + paint(label), ...(note ? ["      " + this.muted(note)] : [])];
```

`note` is the muted row for the warning under `Keep data`. It is one row and is not wrapped, so a long sentence needs `proseRows` or a line in the form text.

**Opening row** (`openForm` `PB:1297-1300`, `openingItem` in `install-form.ts`):

```typescript
export function openingItem(status: PluginStatus, count: number): number {
  return needsPartial(status) ? 0 : count - 1;
}
```

Update: the action, or the Partial box. Reinstall and `Reinstall plugins`: the `Keep data` box, never `All` or `Reinstall`. `newPosition(page, cursor)` (`PB:648`) takes the index.

**Offer in the Update form** (`inspectOffer` `PB:1347-1367`, `readOffer` 1291, `renewForm` 1302-1310, `missingOffer`/`readMissing` 1313-1330, `showsOffer` 1332). These test `operation === "install"` and `kind === "batch"`; widen them for update. The read is `perform({ action: "info", ... }, offerCheck)`, which reaches `pluginInfo` with `offerOnly` (`BR:214-217`, `OP/info.ts:187-188, 3980`):

```typescript
mpRecord: opts.offerOnly ? { ...scoped.record, plugins: {} } : scoped.record,
```

`formatted` rows come from `infoRows(detail, "install")`. A version beginning with `hash-` is not shown (`BR:837`).

**Batch form and Actions of Installed.** `bulkItems` (`PB:1951-1959`) has one row today; `scopeItems` (1961-1975) and `scopeRows` (3215-3227) are the analog of the `Scope` heading with `All`, `Project`, `User` as actions:

```typescript
private bulkItems(): Item[] {
  const run = () => {
    if (!this.refuses()) {
      this.push({ kind: "scopes" });
    }
  };

  return [{ label: "Fetch plugins", run }];
}
```

The `scopes` page is fetch-only today: its reason text is `No sources need fetching in this scope`. The bulk update and reinstall forms need a parameterized page or their own kind.

**Marketplace page** (`marketItems` `PB:1167-1202`) adds `Update plugins` and `Reinstall plugins` around `Fetch plugins`:

```typescript
if (market.plugins.some((p) => p.fetchable)) {
  items.push({
    label: "Fetch plugins",
    run: () => {
      this.fetchSeveral({ marketplace: market.name, scope: market.scope });
    },
  });
}
```

`fetchSeveral` (`PB:1204-1213`) is the analog of the bulk start: it builds a command without `plugin`, a `subject` with target and place, and calls `begin`.

**A new page kind** must be added to: `Page` (`PB:351-365`), `actions` (1912-1949), `body` (3311-3341), `title` (2994), `leaveForm` (2338-2346), `isText` (2698), `hasField` (1034), and `RecordPage` or `OtherPage` in `open-pages.ts:13-31` with a branch in `renewPages`. `tsc` flags a missed switch arm, not a missed list entry.

**`leaveForm`** closes `actions` only when nothing can be fetched. With Update and Reinstall there, it must close only when the page has no row:

```typescript
while (["form", "batch", "remove", "scopes"].includes(this.page.kind)) {
  this.back();
}

if (this.page.kind === "actions" && !this.sourceScopes(this.markets).length) {
  this.back();
}
```

**Removal and question** (`PB:538-557`, `3229-3267`, `confirmation` 1988-1997, `actions` arm `remove` 1938-1944). `confirmation` puts Cancel first, which gives the Cancel focus. `question` draws both on one row. `removalPreview` has `keepData: retainedBy !== null, prune: false`; both become the choices of the form:

```typescript
return {
  plugin: name,
  marketplace,
  scope,
  local,
  declared: layer !== "none",
  retainedBy,
  keepData: retainedBy !== null,
  prune: false,
};
```

`removal()` builds the lines inline and states `Leave unused dependency installations in place.` That text moves to `removal-text.ts` and takes the preview lists. A question that cannot read dependents, or a needed undeclared dependency, offers no Uninstall: `remove` then has Cancel only.

**Ask again** (`askAgain` `PB:1905-1911`). It reads the page again and builds a new question. It must now keep `keepData` and `prune` from the stored selection and read a fresh preview:

```typescript
this.push({ kind: "document", lines: [] });
void this.inspect(plugin, (detail) => {
  const form = { operation: "uninstall", scope, scopes: [scope], local, detail } as const;
  this.position = newPosition(removalPage({ ...noOptions, ...form, kind: "form" }));
});
```

**Submit** (`submit` `PB:1999-2017`) is the single place where a form becomes a `PluginChange`; `expectedRemoval` is added by page kind. Update's confirmed offer goes the same way, or through `OfferCheck` (`start`, `execute` 2192-2217).

**Operation life cycle:** `begin` (`PB:2140-2169`, one `Work`, `cancel` only for fetch, which stays so), `execute` 2192, `finish` 2241-2255, `show` 2270-2322, `report` 2351-2391. `report` builds `commands`, `selection` (`selectionOf` 520-529 copies only Partial and Map model: add Keep data, Prune, Dry run) and `mayRetry`. `summaryOf` (476-495) and `endOf` (498-513) are where a `change-outcome` end goes, as `report` does for a fetch:

```typescript
mayRetry:
  isError &&
  !isBarred(outcome) &&
  !lacksConsent(outcome) &&
  outcome.declaration !== "removed" &&
  (!outcome.end || !!outcome.unfinished?.length) &&
  isTypable(command),
```

**Space and Enable/Disable** (`pressSpace` `PB:2869-2875`, `toggle`/`change` 2877-2894) are done. The effective state line belongs on the detail page (`details` 3045) or in `infoRows`.

**Focus, held items, pointer targets, dropFrame:**

- `focus(index, delta)` `PB:1004`; `markAction` 2446 finds a marked action again by `idOf` (`item.id ?? item.label`, `PB:569-571`). A label that counts or changes needs an `id`.
- `heldItems` (`PB:1977-1986`) wraps each `run` in `if (!this.refuses())`. Every new form and question goes through it in `actions`.
- Targets: `listRow` 2991, `boxed` 564-567, `rowOf` 594, `placeTargets` 3876. A target key is the label; a new control needs one and a row in the `TUI-S83` test table.
- `dropFrame` (`PB:865`) on every state change that moves a row; `redraw` (2171) does both.
- A late read for a closed page is dropped by the `epoch` pattern (`reread` `PB:1736-1751`):

```typescript
const epoch = ++this.epoch;
this.reading = true;
this.dropFrame();
const markets = await this.options.refresh().catch(() => undefined);
if (epoch !== this.epoch) {
  return undefined;
}
```

### `BD/update-form.ts`

**Analog** `BD/install-form.ts` (91 lines, pure, imports types only from `shared/`):

```typescript
export interface InstallOptions {
  /** Consent to install a plugin without what Pi leaves out (PBL-03). */
  partial: boolean;
  /** Whether the agents get the Pi models that stand for their Claude models. */
  mapModel: boolean;
}

export const optionLabels = {
  partial: "Partial (omit unsupported components)",
  mapModel: "Map model (Claude to Pi)",
} as const;

export function chosenOptions({ partial, mapModel }: InstallOptions) {
  return { ...(partial && { partial }), ...(mapModel && { mapModel }) };
}
```

Reuse `optionLabels`, `partialRequest` and `needsPartial`; do not redeclare them (clone gate). One parameterized row builder serves Update, Reinstall and the bulk forms.

### `BD/change-outcome.ts`

**Analog for one plugin** (`install-outcome.ts`, classify by status and reasons, never by text):

```typescript
export function installOutcome(
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): InstallOutcome | undefined {
  if (status === "partially-installed") {
    return { kind: "partial", omitted: omissions.filter((name) => reasons.includes(name)) };
  }

  if (status === "partially-available") {
    return { kind: "needs-partial" };
  }
```

Returns `undefined` for a row that says nothing. Statuses to map here: `updated`, `partially-upgradable`, `partially-installed`, `reinstalled`, `uninstalled`, `will uninstall`, `skipped` (`up-to-date`, `already disabled`, `dependents constrain`, `not in manifest`, `still installed in ... layer`), `failed`. The `omissions` list at `install-outcome.ts:5-11` is private: export and reuse it.

**Analog for many** (`batchText` `batch.ts:539-576`): groups with a label, three names then `and N more`, causes from per-plugin lines, one error flag, and returns `FetchEnd` (`operation.ts:149-153`):

```typescript
const groups = [
  ["Installed as a dependency", brought],
  ["Already installed", pluginsOf(ends, "already installed")],
  ["Failed", failed],
  ["Needs Partial", pluginsOf(ends, "needs-partial")],
  ["Unavailable", pluginsOf(ends, "unavailable")],
  ["Not started", notStarted],
] as const;
```

```typescript
function listOf(plugins: readonly PluginName[]): string {
  const names = plugins.slice(0, 3).map(({ name }) => clean(name));
  const rest = plugins.length - names.length;
  return names.join(", ") + (rest > 0 ? " and " + String(rest) + " more" : "");
}
```

`listOf` is private to `batch.ts`. Move or export it.

Decided marks: needs-Partial only in a bulk run is a success; failed, held or not started is an error; a held plugin in a targeted update is an error.

### `BD/removal-text.ts` and `OP/removal-preview.ts`

**Read path** (`OP/prune.ts:238-245`, a dry run without a lock):

```typescript
const state = await loadState(locations.extensionRoot);
const snapshot = await buildScopeDeclarationIndex({ state, locations });
if (!snapshot.ok) {
  notifyUnreadable(options, scope, snapshot.declarer, snapshot.cause);
  return;
}

const order = pruneOrphans(snapshot.candidates, snapshot.index, new Set<string>());
```

For one plugin, follow `sweepOrphans` (`OP/uninstall.ts:1044-1050`): pass the removed key as gone, and map keys back to candidates:

```typescript
const gone = new Set(initiallyGone);
const order = pruneOrphans(snapshot.candidates, snapshot.index, gone);
const members = order.flatMap((key) =>
  snapshot.candidates.filter((candidate) => candidate.key === key),
);
```

| Need | Source |
| --- | --- |
| index, fails closed on an unreadable declarer (`ok: false`, `declarer`, `cause`) | `buildScopeDeclarationIndex` `OP/dependency-index.ts:465-499` |
| dependents | `findDependents` `EXT/domain/dependency-orphans.ts:45-57` |
| only enabled holders | `withoutDisabledHolders` `OP/dependency-index.ts:552-566` |
| prune members | `pruneOrphans` `EXT/domain/dependency-orphans.ts:113` |

Note that `buildScopeDeclarationIndex` takes `exclude`: `readDeclarers` excludes the removed key, the prune branch does not. Return the unreadable case as a value, never an empty list. The module names no git surface, so it stays outside `NETWORK_SEAMS`. `BR` calls it when a question or Info opens, not in `readScope`.

**`Required by` in Info** (`info-rows.ts:215-231`), beside `Dependencies:`, same scope, with `(disabled)`:

```typescript
const dependencies = (info.dependencies ?? []).map(clean).join(", ");
...
...(dependencies ? ["Dependencies: " + dependencies] : []),
...limitRows(plugin),
```

`infoRows(detail, mode)` takes `InspectedPlugin` (`info-rows.ts:23`), so the list is a new field there, filled when the Info page opens and renewed by `renewInspection` (`open-pages.ts:89-101`). Each name passes `clean`.

### Typed handlers and their binding

All five parse with `extractLocalFlag` and make one orchestrator call. `update` and `reinstall` accept `--scope`, `--local`, `--partial`/`--map-model` or `--keep-data`; `prune` refuses `--local` and takes no target (no `--scope` means user).

**Extra argument** (`HP/uninstall.ts:30-52`), copy for the confirmed offer of update:

```typescript
export type UninstallHandler = (
  ...params: [...Parameters<SubcommandHandler>, RemovalExpectation?]
) => Promise<void>;
...
return async (args, ctx, run, _view, expectedRemoval): Promise<void> => {
  ...
  await uninstallPlugin({
    ...(expectedRemoval !== undefined && { expectedRemoval }),
```

`update` needs both a confirmed offer and a progress callback: one object as the fifth argument, typed like `FetchHandler` (`HP/fetch.ts`, `...(control && { control })`).

**Binding** (`register.ts:190-222`): `reinstall` and `update` handlers are built inline in the `handlers` map (229, 231). Lift them to consts as `install`, `uninstall`, `prune` (193-195) are, and pass them with `prune` to `makeBrowseHandler`:

```typescript
const browse = makeBrowseHandler(
  { install, uninstall, pluginInfo, enable, disable, fetch,
    reload: makeReloadHandler(requestReload, "browser") },
  createBrowserSession(),
  deps.completionCache,
);
```

`updatePlugins` comes from `createUpdateOperations` in `EXT/index.ts:408, 702` (`OP/operations.ts:227-237`); `reinstallPlugins` from `register.ts:190-192`. `createMockActionHandlers` (`browse.test.ts:106`) needs the new members.

### Running a handler and reading rows (`BR`)

- `BrowseActionHandlers` `BR:72-80`; `selectedHandler` `BR:200-228` (the `uninstall` branch is the analog for an extra argument):

```typescript
if (selection.action === "uninstall") {
  return (input, context, capture) => {
    assert(selection.expectedRemoval);
    return handlers.uninstall(input, context, capture, undefined, selection.expectedRemoval);
  };
}

return handlers[selection.action];
```

The last line needs every `action` to be a handler key, so `update`, `reinstall`, `prune` are keys of `BrowseActionHandlers`.

- `targetOf` `BR:231-244` already knows `all`, `marketplace`, `plugin`. Prune parses no target, so `runSelection` needs a branch: it compares `parsePluginTarget(token, ...)`, `parsed.scope` and `selectionFlags(selection)` (`BR:264-274`). Extend `selectionFlags` (`shown-command.ts:32-42`) with the new flags in the order the command shows them:

```typescript
return [
  ...(local === true ? ["--local"] : []),
  ...(partial === true ? ["--partial"] : []),
  ...(mapModel === true ? ["--map-model"] : []),
];
```

- Both gates apply through `runThroughScopeRootsGate` and `runThroughStateGenerationGate` (`BR:277-285`); `route.commandId` is `plugin ${action}`.
- `resultFor` `BR:579-640` finds the row by marketplace, scope and plugin name. Add the fallback names (marketplace name, `(update)`, `(reinstall)`, `(prune)`) here. `appliedStatus` `BR:403-407` lists the success status of a verb. `declarationNotice` `BR:294` and the `skipped` branch 615-624 prefix `No change. `.
- A result of many: no target row. Analog `bulkResult` `BR:462-483` and `runFetch` `BR:704-725` (keeps events, returns a `report`). `actionFacts` `BR:374-391` gives every row of **every** presentation, so both cascades of an aborted update are read; it drops a cascade with `noOp`. `perform` asserts a plugin (`BR:871-873`), so bulk commands need their branch before it.
- Failures: `failureOf` 432-444, `changeFailure` 516-537 (puts causes behind `See Messages.`; the refusal remedy `Disable top@tools first, then lib@tools.` must be lifted into the result text, as `concurrently updated` is at 522-525):

```typescript
if (failure.causes.length > 0 && row.reasons.includes("concurrently updated")) {
  // A confirmation that is out of date says what to do, as for an offer that changed.
  return { ...fallback, text: failure.causes.join(" ") };
}
```

- Offer compare before the command: `checkOffer` in `makeBrowseHandler` (`BR:784-823`) with `isDeepStrictEqual(confirmed, read.info)`, result `The offer changed. Check it again.` It calls `checkTarget` (654), which refuses an installed record, so update needs its own branch.

### Confirmed offer in `OP/update-preflight.ts`

`UpdatePluginsOptions` (`update-preflight.ts:111-134`) takes optional seams; add the confirmed offer there and in `PreparePluginUpdateOptions` (beside `expectVersion`, 282). The check sits with `postFetchGuard` (called in `preparePluginUpdate` 1296-1304), where the candidate is known and nothing is swapped:

```typescript
const stageTwoHold = postFetchGuard(
  verdict,
  { toVersion, resolvedSha },
  { plugin: options.plugin, fromVersion: triaged.record.version },
  options.expectVersion,
);
if (stageTwoHold !== undefined) {
  return stageTwoHold;
}
```

Return the existing decline (649-656), so the row is `partially-upgradable` and no new status is needed:

```typescript
if (isPartialableUpdateShapeError(error)) {
  return {
    ...skippedCandidate(options, notes, narrowUnsupportedKinds(error.shape.unsupportedKinds)),
    partialUpgradable: true,
  };
}
```

`candidate` carries the omissions there; compare them as a set against the shown reasons (new ones only). Do not use `expectVersion` for this: it fails the move on any other version.

### `onProgress` in `OP/update-flow.ts`

**Analog** `OP/fetch.ts:134-159` (types) and `436-450` (calls):

```typescript
export type FetchProgress =
  | { readonly kind: "started"; readonly sources: readonly FetchedSource[] }
  | { readonly kind: "begun"; readonly source: FetchedSource }
  | { readonly kind: "settled"; readonly source: FetchedSource; readonly outcome: "fetched" | "failed" | "canceled" };
```

No `signal`: update has no stop. Report `started` after `enumerateTargets` (`update-flow.ts:514`), `begun` in the loop (before `syncOnce`, 556-559), `settled` where the loop pushes (`outcomes.push` ~682). Both abort paths return early (`abortUpdateBatch`), so the targets never settled are "not started". `progressAfter`, `unfinishedAfter` and `workRow` (`operation.ts:56-116`) are typed on `FetchProgress`; generalize the source type. Reinstall needs no seam: it reports each target and goes on.

### Confirmed prune keys in `OP/uninstall.ts`

`RemovalExpectation` (204-213) is compared whole with `isDeepStrictEqual` (578-594), so keep the key list **out** of it, or out of the compared object. Check after `readDeclarers` in `decideRemoval` (611-615), before the cascade, with the same refusal:

```typescript
if (!layers.other || !isDeepStrictEqual(args.expectedRemoval, removal)) {
  throw new UninstallRefusedError(
    "concurrently updated",
    "Uninstall preview changed. Review it again.",
  );
}
```

`decideRemoval` already has `args.prune`; compute `pruneOrphans(reading.snapshot.candidates, reading.snapshot.index, new Set([key]))` as the sweep does (call at 1741-1752). Only an extra key refuses. A kept-by-other-layer removal returns before `readDeclarers` and prunes nothing.

### Retry (`BD/retry.ts`)

`retrySelection` (`retry.ts`, after line 190) returns the stored selection while something is left; `isPending` decides per action:

```typescript
const entry = entryOf(marketIn(markets, marketplace, scope), plugin);
if (action === "fetch") {
  return entry?.fetchable === true;
}

const isUndeclared = entry?.layer === "none" && !local && action !== "enable";
if (!entry?.installed || !(isDeclared(entry, local) || isUndeclared)) {
  return false;
}

return action === "uninstall" || (action === "enable") === (entry.status === "disabled");
```

The last line is wrong for new verbs: update stays pending while installed and declared; reinstall also needs an enabled record. Prune has no plugin and needs its own arm before the fetch arm at the end (`!unfinished` would treat it as a fetch). The bulk arm must test `action` too: `isBatch` is `plugin === undefined && action === "install"`. `remainingInstalls` (the `unfinished` filter) is the analog of "only what is left". `unreadMarket` picks markets to block on.

`PB` dispatch: `startAgain` (`PB:1788-1815`). Its `else` runs `this.change(...)`, which would run update or reinstall without their options and without consent: add explicit arms. With Partial, compare offers as `installAgain` (`PB:1869-1903`, `isSameOffer`) does and reopen the form with `The offer changed. Check it again.` `selection.plugin === undefined` routes to `fetchSeveral` today (1794-1797): branch on the action first. `subjectItems` (`PB:1687-1709`) opens the plugin or marketplace of a message. `retry` (1757-1781) reads the lists first and never uses the shown command.

`Selection` (`browser-session.ts:11`) is `Omit<PluginChange, "expectedRemoval"> | BulkFetch | BulkInstall`. Add `BulkUpdate`, `BulkReinstall`, `Prune` beside `BulkFetch`/`BulkInstall` (`PB:146-177`), and keep the confirmed prune keys out of it.

## Shared Patterns

| Concern | Source | Apply to |
| --- | --- | --- |
| Shown text | `clean`, `safeProse` (`BD/browser-text.ts`), `shownText` (`shown-command.ts`) | every name, cause and note |
| Callbacks hold records | `Item.run` closures over `form`, `detail` | every control |
| Gates | `runSelection` (`BR:247-287`) | every command |
| One operation at a time | `refuses`/`begin`/`heldItems` | every form, question and action |
| Module header | `/** @fileoverview ... */`, pure functions; state stays in `PB` | the three new browser modules |
| Limits | cognitive 15, cyclomatic 20, no clones, `PB` is 3889 lines | move rules out first |
| Coverage | each source file has a paired test at 100% direct coverage | all new modules |
| Complete record on abort | `report` adds `session.changed()` when `reload` | read reload from all presentations (`BR:590-594`) |

## Evidence Tools

| What | Where | Note |
| --- | --- | --- |
| entries `plugin updates`, `removal options` | `scripts/tui-unshipped.mjs:18-27` | delete each row when its control ships; `unshippedRows` 80-91 |
| Z5-journey spacing rule | `tui-compare.mjs:525-556` (`lacks(..., "plugin updates")` 537, `entry` 549) | ends |
| `offersFetch`, `Actions ^A` rule | `tui-compare.mjs:677-693` | ends |
| `removalStops` | `tui-compare.mjs:1008-1030` | staged walk of the pin; ends with `removal options` |
| removal and M3 steps, step counts | `tui-compare.mjs` ~1059-1080, ~1335-1529 (`Z5-journey: 11` at 1448) | |
| self-tests naming the entries | `tui-compare.mjs:2479, 2597, 2796` | |
| `removalPath`, `checkRemovalForm` | `tui-reference.mjs:103-132` | asserts `lacks(names, "removal options")` |
| Actions rows in replayed scenarios | `tui-scenarios.mjs:1248-1252` | |
| `seedResult`, `seedFailure` | `tui-reference.mjs:252, 325` (callers 385-386) | new result kinds; one failure per run |
| `seed`, `setup`, `setupLayerFixture`, `obstruct` | `tui-reference.mjs:134, 617, 441, 784` | `setup` publishes once: add a newer version |
| `rowFaults`, `recordFaults` | `tui-case-proof.mjs:177, 637` (used 587, 650) | `newer version` and `pruned dependency` faults already exist |
| short routes | `tui-browser-cases.mjs:1044` comment, `2072, 3554` | extend H1, H5, J1-J3, Q1, Q3, Z5 |

## Cucumber

- Work row: `features/lib/plugin-picker.ts:449-453`. Add `Updat`, `Reinstall`, `Prun` to the `…ing .*…` and `Still ...` alternatives, and the counted form `Updating x: 1 of 3 done` without a `Cancel ^X`. `test/architecture/plugin-picker.test.ts` covers it.
- Publish a newer version: repeat `the marketplace {string} offers these plugins:` (`features/plugin/update.feature:9, 16`; steps in `features/step_definitions/marketplace/publishing.steps.ts`, `..offers these plugins:` 186-192, `..with dependencies:` 216-224).
- Move a git repository: repeat `the git repository {string} holds these plugins:` (`plugin/publishing.steps.ts:107`; scenarios `git-source-update.feature:80, 132`). Helpers in `features/lib/git-marketplace.ts:25-106` (`commitGitWorkTree`, `pushGitRepository`, `tagGitCommit`).
- Data folder: `the data directory of {string} in the {word} scope holds the file {string} with the text {string}` (`installation.steps.ts:253`), `... holds these files:` (629), `the uninstall/reinstall has removed the data directory of ...` (`uninstall.steps.ts:14`). Used in `uninstall.feature:321-347`, `reinstall.feature:90-118`.
- Unused dependencies and range holds: `offers these plugins with dependencies:` plus `install`, then `uninstall` without `--prune` (`features/plugin/prune.feature:15-31, 68-101`); cross-marketplace `allows dependencies on` (`marketplace/publishing.steps.ts:382`).
- Locks and records: `scope-state.steps.ts:112, 241`; `the user installs {string} version {string} ... in a separate home` (`picker.steps.ts:555-580`) acts as another Pi.
- `picker.steps.ts` must not gain an import.

## Unit Test Structure

- `test/edge/browser/plugin-browser.test.ts`: `plugin` 48, `installed` 66, `market` 70, `outcome` 87, `delayedCommand` 102, `setup` 112, `delayedInstall` 1072; `bothScopes` 3300; pointer helpers `frameOf` 3748 to `openRoute` 3827; the `TUI-S83` table `test("TUI-S83: a click on a " + title + ...)` 3975 (each new control gets a row), labels and gaps 4249; messages helpers `kept` 4939, `messagesView` 4954; `heldBrowser` 6024; `failedView` 7580, `answerAll` 7611.
- `test/edge/browser/batch.test.ts`: `plugin` 41, `market` 60, `infoOf` 361, `result` 661, `runAll` 675. Analog for `change-outcome.test.ts` tables.
- `test/edge/browser/retry.test.ts` and `operation.test.ts`: table tests for pure rules.
- `test/edge/handlers/plugin/browse.test.ts`: `createMockActionHandlers` 106, `mount` 414, `seedOffer` 797, `confirmWith` 1407 (stub handler that calls `notify` with a chosen row: copy per update, reinstall, prune status), `seedGitOffer` 2073, `fetchWith` 2081, `fetchMarket` 2328, `seedInstalledAndGit` 2717, `dependencyPlugin` 2879, `retryDependencies` 2961.
- `test/edge/handlers/plugin/uninstall.test.ts`: hermetic workspace 238, `seedInstalledPlugin` 267, `seedPluginData` 311.
- `test/orchestrators/plugin/update-preflight.test.ts`: `move` option table ~197, `expectVersion` cases 2261-2280.
- `test/orchestrators/plugin/uninstall.test.ts`: table of changed previews from 2954 (`expectedRemoval`, `local`, `base`, `other`, `message: previewChanged`): add the prune keys here.
- `test/orchestrators/plugin/fetch.test.ts`: `onProgress` sweep ~2987-3040, the model for the update progress tests.
- Every test uses a hermetic home.

## No Analog Found

| File or part | Reason |
| --- | --- |
| a question with lists of several plugins and no action button (unreadable catalog, needed dependency) | `confirmation` always gives two buttons |
| a bulk form with `Configurations: All / Local only` beside scope actions | the `scopes` page has scope actions only; `choiceItems` has Base/Local for one plugin |
| a result for many plugins of one typed command, read from rows | `bulkResult` reads a fetch's events; `batchText` reads one result per command |
| a counted work row without Cancel | every counted row today has Cancel (`workRow` itself does not add it) |
| a fixture that publishes a newer version in the pin | `setup` publishes once |

## Metadata

**Analog search scope:** `EXT/edge/`, `OP/`, `EXT/domain/`, `test/`, `features/`, `scripts/tui-*`. All named paths are tracked source.
**Not run:** no test, script or npm command.
