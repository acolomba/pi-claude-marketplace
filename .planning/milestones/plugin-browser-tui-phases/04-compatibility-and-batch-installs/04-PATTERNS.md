# Phase 4: Compatibility and Batch Installs - Pattern Map

**Mapped:** 2026-12-25
**Tree:** `8fc7764c`. Line numbers are of this tree. Plans edit `plugin-browser.ts` one after another, so find a function by name once an earlier plan has landed.

Short paths: `EXT` = `extensions/pi-claude-marketplace`, `BD` = `EXT/edge/browser`, `PB` = `BD/plugin-browser.ts`, `BR` = `EXT/edge/handlers/plugin/browse.ts`.

`04-CONTEXT.md` is newer than `04-RESEARCH.md` and wins where they differ. Its decision IDs are local to planning. Do not put them in source, tests or commit messages.

The new module names follow 04-RESEARCH.md and are proposals.

## File Classification

### Production

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `BD/selection.ts` | new | model (pure rules) | transform | `BD/retry.ts`; `toggled` and `Filters.off` in `BD/browser-list.ts:21-29, 164-171` | role-match |
| `BD/install-form.ts` | new | component (items, rules) | transform | `PB` `formItems` 1077-1121, `inspectOffer` 1017-1055, `removalPreview` 345-364 | role-match |
| `BD/batch.ts` | new | service | batch | `BD/operation.ts` (`fetchReport`, `fetchEnd`), `PB:1456-1481`; loop: no analog in `edge/` | partial |
| `BD/footer-hints.ts` (only if `PB` gets too complex) | new | utility | transform | `PB` `hint`/`footer` 2735-2858; `BD/notice-rows.ts` | role-match |
| `PB` | modify | component | event-driven | itself | exact |
| `BD/browser-list.ts` (maybe: checkbox state does not belong here) | modify | service | transform | itself, `browsedPlugins` 147-162 | exact |
| `BD/info-rows.ts` | modify | utility | transform | itself, `infoRows` 182-203 | exact |
| `BD/operation.ts` | modify | model | event-driven | itself (`Work`, `workRow`, `words`) | exact |
| `BD/retry.ts` | modify | service (pure rules) | transform | itself | exact |
| `BD/browser-session.ts` | modify | store | event-driven | itself (`Selection`, `Message`) | exact |
| `BD/shown-command.ts` | modify | utility | transform | itself, `commandArgs` 27-34 | exact |
| `BD/open-pages.ts` | modify | utility | transform | itself, `renewPages` 56-75 | exact |
| `BR` | modify | handler | request-response | itself; `runFetch` 595-618 | exact |
| row classification module beside `BR` (only if `BR` passes the limits) | new | utility | transform | `BR` `resultFor`/`fetchResult` 393-559 | exact (move) |

`EXT/edge/handlers/plugin/install.ts`, `EXT/edge/register.ts` and the install orchestrators need no change. They are read-only references.

### Tests, tools, documents

| File | New? | Closest analog |
| --- | --- | --- |
| `test/edge/browser/{selection,install-form,batch}.test.ts` (and `footer-hints`) | new | `test/edge/browser/retry.test.ts`, `operation.test.ts` |
| `test/edge/browser/{plugin-browser,info-rows,operation,retry,browser-session,shown-command,open-pages}.test.ts` | modify | themselves |
| `test/edge/handlers/plugin/browse.test.ts` | modify | itself |
| `features/plugin/tui/install-partial.feature` | new | `features/plugin/partial-install.feature:25-48`, `features/plugin/tui/install.feature` |
| `features/plugin/tui/selection.feature` | new | `features/plugin/tui/filters.feature`, `pointer.feature` |
| `features/plugin/tui/install-many.feature` | new | `features/plugin/tui/fetch-many.feature:88-190` |
| `features/plugin/tui/{browse,filters,search,navigation,pointer,install,install-results,install-scope,plugin-info,retry,...}.feature` | modify | themselves (checkbox columns) |
| `features/lib/plugin-picker.ts` | modify | itself, `isWorkRow` 423-427 |
| `features/step_definitions/plugin/{publishing,operations,picker}.steps.ts` | modify | themselves |
| `scripts/tui-{compare,scenarios,reference,browser-cases,case-proof,verify}.mjs`, `tui-browser-evidence.json` | modify | themselves |
| `04-CASES.md` | new | `.planning/phases/03-fetch-messages-and-reload/03-CASES.md` |
| `README.md`, `README.es.md`, `CHANGELOG.md`, `.planning/PROJECT.md` | modify | themselves; follow the `readme` and `changelog` skills |

## Pattern Assignments

### The install form in `PB` today

**Who offers Install** (`PB:957-961`, `detailItems`). A partial or remote plugin gets no item:

```typescript
const targets = installScopes(this.markets, p);
if (targets.length && (p.installed || p.status === "available")) {
  const label = p.installed ? "Install in " + caption(at(targets, 0)) + " scope" : "Install";
  items.push(this.operation(detail, "install", label, targets));
}
```

`installScopes` (`BD/retry.ts:40-49`) also tests `offer?.status === "available"`. Both rules must widen to partial and remote, and `retry.ts` `canInstall` uses the same function.

**Opening** (`PB:995-999`, `1009-1011`): push an empty `document`, read the offer, open the form with the marker on the last item.

```typescript
if (operation === "install") {
  this.push({ kind: "document", lines: [] });
  this.inspectOffer(form, detail.plugin, (next) => {
    this.openForm(next);
  });
}
// openForm: this.position = newPosition(form, this.formItems(form).length - 1);
```

"Marker on the first choice when Partial is needed" is another `cursor` argument here.

**The offer** (`inspectOffer`, `PB:1017-1055`). Every status that is not `available` becomes an Info document (`PB:1028-1040`). `partially-available` and `remote` need the form. `unavailable` keeps this path, which already is "Info in place of the choices".

**Choices** (`formItems`, `PB:1077-1121`). Scope (re-reads the offer, `1085-1089`), Configuration, then the action. A two-value choice is an `Item` with `options`:

```typescript
items.push({
  label: "Configuration",
  options: [
    { name: "Base", selected: !form.local },
    { name: "Local", selected: form.local },
  ],
  run: () => {
    form.local = !form.local;
  },
});
```

**Analog for a checkbox choice.** No form has one. Three pieces to copy:

- the look `[x] ` / `[ ] ` (`PB:2573-2574`, `filterLines`);
- the form row painter (`buttons`, `PB:2333-2373`): an item without `options` draws `label` with a two-click target, and `note` draws a muted second row. A checkbox is an `Item` whose label starts with the box, and whose `run` flips the flag;
- Space: `select` (`PB:2041`) runs on Space only when `item?.options` exists, so a checkbox item needs a flag of its own there. The hint at `PB:2796` also branches on `options`.

`Choice`/`Form` (`PB:195-203`) hold `scope` and `local` as mutable fields. `partial` and `mapModel` go beside them. A scope change builds a new form through `inspectOffer({ ...form, scope: next }, ...)`; the callback builds the object field by field (`PB:1044-1051`), so copy the new flags there too, or they are lost.

**Held items** (`heldItems`, `PB:1350-1359`, used at `actions` 1308): wraps each `run` in `if (!this.refuses())`. The batch form uses it too.

**Inline Info and scrolling** (`form`, `PB:2286-2320`):

```typescript
const space = room - trust.length - fixed.length - buttons.length;
const lines = this.installInfo(infoRows(form.detail, "install"), space);
...
return [...lines, ...trust, ...fixed, ...buttons];
```

`space` is what is left after the warning, the fixed rows and the choices, so two more items shrink Info by two rows. At 60x20 check that `space` stays positive. `installInfo` (`PB:2277-2285`) wraps at `width - 7`, keeps `this.scroller`, and writes `Info a–b of n` in `this.range`. It draws no scrollbar. `rowWindow` (`2263-2273`) clamps `position.offset`. "Return Info to its top" is `position.offset = 0`.

- `isText` (`PB:1890-1899`) is true for a form only while it has a scroller, so the wheel and Page keys move Info and not the marker.
- `turnPage` (`PB:2116-2131`); footer `PgUp/PgDn info` (`PB:2834-2837`).

`infoRows(detail, "install")` (`BD/info-rows.ts:182-193`) returns title, status, supported kinds, notes, runtime rows and description. The omissions come from `leftOut`/`problemRows` (`info-rows.ts:74-93, 135-143`) and go first:

```typescript
if (mode === "install") {
  return [title, state + " · " + version, ...supported, ...needs, ...runtime, description];
}
```

`pageNote` (`info-rows.ts:160-169`) is where the page of a partial plugin gets its note. `limitRows` (`172-178`) has the remote sentence.

**Pointer targets** (`PB:2168-2174`, `2338-2348`, `375-392`). Use `listRow(text, label, click)` for a menu row and `rowOf(...pieces)` for choices. A click marks, a second click runs. `rowOf` pieces give one target for each option.

**dropFrame** (`PB:596-603`). Callers: `push` 606, `back` 614, `inspect` 630 and 659, `renew` 1619, `begin` 1423, `redraw` 1436, `openTab` 1992, notice timer 1921. A toggle that runs from `handleInput` or `release` already clears `hits` (`1766`, `1788-1790`). A change that comes from a read or from batch progress needs `redraw()`.

**Confirmed offer** (`start`, `PB:1383-1391`): `{ ...this.offerCheck(plugin, scope), confirmed: info }`. The handler compares it at `BR:695-721`. Keep this path for every install.

**Submitting** (`submit`, `PB:1372-1381`): the command is `keyFor(plugin, operation)` plus `scope` and `local`. Add `partial` and `mapModel` to `PluginSelection` (`PB:75-82`), and to `selectionOf` (`PB:329-336`), which drops every field that it does not name. A field missed there disappears from Retry and from the shown command.

### `BD/selection.ts` and the checkbox column

**Analog for names in a set** (`browser-list.ts:21-29, 164-171`): `Filters.off` keeps names, not records, and `toggled` returns a new set. A new set value also lets `keepLast` (`browser-list.ts:302-315`) see the change. Key a plugin as `browsedPlugins` does:

```typescript
const key = (p: PluginEntry) => JSON.stringify([p.name, p.marketplace]);
```

The selection lives as long as the browser, so it is a field of `PluginBrowser` (like `filters`, `PB:477`), not of `BrowserSession`.

**Analog for a box with its own target** (`entryRows`, `PB:2661-2673`). The box comes first in `targets`, because the first hit wins:

```typescript
const box = {
  x: 4,
  width: 3,
  part: id,
  run: () => {
    this.editing = false;
    this.focus(index);
    use();
  },
};
return rows.map(({ text, targets = [] }) => ({ text, targets: [box, ...targets] }));
```

**What the column touches:**

- `entryLines` (`PB:2595-2624`): `prefix + head + focus(name)`; the description row is `"      " + cut(..., this.width - 11)`, already six cells in.
- `labelFor` (`PB:394-411`): `room = width - 9` must lose the four cells of the box, also in the `show` test for the status word.
- Browse and the `catalog` page only. `entryLines` tells them by `this.tab` and `this.page.kind`. Installed rows do not change.
- `select` (`PB:2033-2048`): `key === "space"` is handled for Installed only (`toggle`, `2059-2062`). Elsewhere it falls to `move`. `startSearch` already ignores `" "` (`PB:1980`).
- `recordHint`/`toggleHint` (`PB:2735-2776`): the analog for `· Space select`.
- `open` (`PB:865-887`): a row click still opens the page on the second click.

**What ends a check** (name lookups, not stored records): `renew` (`PB:1615-1641`) for a marketplace that is gone, the `unavailable` branch of `inspectOffer`, and the batch end.

### The footer count and the `i` key

- `footer` (`PB:2831-2858`): builds `help: string[]` and joins with ` · `. `hint` (`2777-2797`) builds the row above it. `wide = this.width >= 70` is the only width rule. A priority drop needs `visibleWidth` against `this.width`, which no hint does today: see `controlRows` (`PB:2533-2545`) for the fit test.
- A search or filter without rows: `hint` returns `emptyHint()` there (`2759-2766`).
- `act` (`PB:1925-1940`): `startSearch` takes every printable key. `i` must be tested before it, only when `!this.editing` and the selection is not empty:

```typescript
} else if (this.editing) {
  this.edit(data, key);
} else if (!this.startSearch(data) && key !== undefined) {
  this.navigate(key);
}
```

### `BD/install-form.ts`: the batch form and `Selected plugins`

No page holds several plugins. Copy these:

- **A page kind** (`Page`, `PB:217-229`). Add an arm in `actions` (1288-1323), `body` (2458-2499), `title` (2175-2200), and check `leaveForm` (1556-1563, lists `"form", "remove", "scopes"`), `isText` (1890), `hasField` (755). Add the kind to `OtherPage` or `RecordPage` in `open-pages.ts:20-31`, or `renewPages` cannot renew it. `tsc` flags a missed switch arm, not a missed list entry.
- **A menu page** `actions`/`scopes` (`bulkItems` 1324-1332, `scopeItems` 1334-1345, `scopeRows` 2376-2388).
- **The list of members.** The `catalog` page is a list of plugin rows with `open(record)`; its entries come from `lists.catalog` (`browser-list.ts:338-344`). `back` keeps the position and the options, because `push` stacks the whole `Position` with its `page` object.
- **Starting values** (`PB:986`, `initialLocal` 288-294, `localOnly` 1061-1068, `chooseLayer` 1069-1076). For a batch, take the intersection of `installScopes` of every member.

`renew` marks the old action again by its **label** (`markAction`, `PB:1643-1650`). `Install 3 plugins` and `Selected plugins (3)` change with the count, so the marker falls to the nearest index. Match these two by another key, or accept the index.

### `BD/batch.ts` and the running operation

**Start** (`begin`, `PB:1405-1433`). One `Work` for the whole batch, so `refuses()` blocks a second operation:

```typescript
const work: Work = {
  ...subject,
  verb: words[command.action].now,
  start: this.position,
  mark: markOf(this.position),
  // PBO-03: a fetch writes only to a cache, so it alone can stop at any time.
  cancel: command.action === "fetch" ? new AbortController() : undefined,
};
```

**The analog of a batch is the fetch of many:** `fetchSeveral` (`PB:925-935`), `execute` (`1456-1481`), `progressAfter`/`unfinishedAfter`/`workRow` (`operation.ts:62-124`), `fetchReport`/`fetchEnd` (`operation.ts:167-260`), `canceledEnd`/`completeEnd` (`operation.ts:199-244`). The difference: the fetch loop is in the orchestrator (`EXT/orchestrators/plugin/fetch.ts`) and reports events. The install loop is new and browser-side, one `this.options.perform` for each member.

**Progress row** (`operation.ts:114-123`):

```typescript
const tail = ": " + String(progress.done) + " of " + String(progress.total) + " done";
return verb + " " + cut(progress.current, width - visibleWidth(verb + " " + tail)) + tail;
```

Set `work.progress` and call `this.renderOpen()`, as `PB:1464-1470` does.

**Cancel.** `workLine` (`PB:2860-2874`) shows the button only when `work.cancel` exists, and `cancelWork` (`1445-1455`) aborts at once. A batch needs a stop flag and not an abort: the install must never run under `runWithGitAbortSignal`. Keep the same button, `Ctrl+X` (`PB:1751-1754`) and `Canceling…` (`operation.ts:110-112`). `stillRow` (`127-141`) drops the name when `cancel` exists.

**Closing.** `dispose` (`PB:537-556`) calls `cancelWork()` only for `session.work === this.own`; set the batch stop there too. `release` (`567-572`) keeps a running work, and `settle` (`573-576`) awaits `this.pending`. `change` (`PB:2063-2076`) is the analog of "check `this.closed` between two awaits and start no command".

**One message** (`report`, `PB:1569-1591`): `commands: [shownText(shownCommand(command))]` is one entry today. A batch gives one per plugin; `messageRows` already shows `+N more` (`message-rows.ts:28-33`). `scopes`, `selection`, `mayRetry: isError && ... && isTypable(command)` and `unfinished` all assume one command or a fetch. `words` (`operation.ts:11-17`) and `summaryOf` (`PB:297-308`) give the texts; `endOf` (`311-322`) is where a batch end goes, as `report` does for a fetch.

**Result** (`show`, `PB:1522-1554`). `isError` picks the mark. `leaveForm` runs through `showResult` (find it below `show`); "stay on the form" needs a branch there.

### Running the typed handler and reading rows (`BR`)

- `offerOnly` read: `BR:189-193, 209-212`; `perform` at `BR:687-725`.
- `checkTarget` (`BR:561-593`) refuses any existing record: `if (own && Object.hasOwn(own.record.plugins, plugin)) return "Already installed in ..."`. A batch member that came in as a dependency must pass, so this check needs the record's dependency origin.
- `runSelection` (`BR:241-280`) checks that the parser reads back the same selection. It accepts only `--local` as a flag, so change it together with `commandArgs`:

```typescript
!isDeepStrictEqual(flags, selection.local ? ["--local"] : [])
```

- `resultFor` (`BR:494-559`): finds the target row by marketplace, scope and name. `appliedStatus.install` is only `"installed"` (`383-388`), so `partially-installed` falls to `fallback` with `success: false`. Order of branches: `skipped` (530-537), `failed` with reasons (539-541, `changeFailure` 471-492), install `failed` without reasons (543-548), `installs disabled` (550-553).
- The model for a status set: `fetchedStatuses` and `fetchResult` (`BR:390-410`).
- Causes and notes: `failureOf` (413-425), `describeMember` (321-325, names each dependency row), `targetNotes` (327-352), `actionNotes` (373-381). `actionFacts` (354-371) gives every row of the cascade, so dependencies that need Partial are there.
- `BrowserResult` (`PB:128-143`) has no status field. A batch and the form need a typed outcome (installed, partial, needs-partial, unavailable, failed). Do not classify from texts.
- `offers` (`BR:107-126`) is the map of `displayName` and `fetchable` from the list loader. It does not decide which plugins offer an action; `detailItems` and `installScopes` do.

**Download before an install (remote):** `selectedHandler` `fetch` branch (`BR:199-207`) and `runFetch` (`595-618`), which returns `resultFor(selection, items)` with `canceled`. A fetch gets a `FetchControl`; see `PB:1461-1472`. `isMovable` (`BR:91-97`) says which sources can move between the offer and the install.

### Flags and rows of the typed install

`EXT/edge/handlers/plugin/install.ts:40-44, 66-103`: `--scope`, `--map-model`, `--partial`, `--local`, one `<plugin>@<marketplace>`. `parseMapModelArgs` is in `handlers/plugin/shared.ts:178-205`. The handler calls `installPlugin({ ..., applyDefaultEnabled: true, ...(mapModel && { mapModel: true }), ...(partial && { partial: true }) })` (`install.ts:105-120`). `scope` defaults to `"user"`.

`commandArgs` today (`shown-command.ts:27-34`); append the two flags after `--local`:

```typescript
return [
  ...(marketplace === undefined ? [] : [plugin + "@" + marketplace]),
  ...(scope === undefined ? [] : ["--scope " + scope]),
  ...(local === true ? ["--local"] : []),
].join(" ");
```

Row statuses to read: `installed`, `partially-installed`, `partially-available` (refused without consent), `unavailable`, `skipped`, `failed`, `disabled` with `installs disabled`.

### Retry (`BD/retry.ts`)

`retrySelection` (`retry.ts:108-149`) returns the stored selection while something is left. `isPending` (`78-96`) asks `canInstall` for an install:

```typescript
return (
  installScopes(markets, { name, marketplace }).includes(scope) &&
  // Base cannot use a marketplace that only Local declares.
  (local === true || own?.layer !== " (Local)") &&
  !(entry && isDeclared(entry, local))
);
```

The last line hides Retry for a plugin that is declared but not installed. Fix it here. For a batch, the analog of "only what is left" is the `unfinished`/`only` branch (`137-149`), which filters stored sources against the current lists. `Selection` (`browser-session.ts:11`) needs a batch member form with each member's flags.

`unreadMarket` (`102-112`) picks the markets that block an answer. `mayRetry` is set in `report` (`PB:1586`). Retry runs at `PB:1202-1226` (reads lists again, never uses the shown command), then `startAgain` (`1233-1257`) and `installAgain` (`1259-1278`), which compares `confirmedOffer` and reopens the form with `The offer changed. Check it again.` A form that reopens there must get the stored flags.

## Shared Patterns

- **Shown text:** `clean` and `safeProse` (`BD/browser-text.ts`), `shownText` (`shown-command.ts:42-44`) before storage. Callbacks hold records, never screen text.
- **Lists:** compare and order with `compareByNameThenScope` (`browser-list.ts:96-98`).
- **Gates:** every command goes through `runSelection` (`BR:269-278`), so the scope-roots and state-generation gates apply.
- **Module header:** each browser module starts with `/** @fileoverview ... */` and holds pure functions; `PB` keeps state.
- **Complexity:** cognitive 15 (ESLint and fallow). `PB` has 2991 lines, so new rules go to the new modules.
- **Coverage:** every new source file needs its `test/edge/browser/<name>.test.ts` at 100% direct coverage.

## Evidence Tools

| What | Where | Note |
| --- | --- | --- |
| allowance list with `due` phase | `tui-compare.mjs:291-296` | `Space select` is due 4 |
| apply a rule and the phase test | `tui-compare.mjs:315-346` | `context.phase >= rule.due` |
| `dropGutter` | `tui-compare.mjs:308-313` | removed when boxes ship |
| `hiddenTabs` | `tui-compare.mjs:351` | only Pending, due 7: the shape of a named list |
| `hiddenRows`, `omitRow` | `tui-compare.mjs:464-510` | two Partial/Map model rows are due 4 |
| `omitOffer` | `tui-compare.mjs:1041-1058`, called at 1175 | ends in this phase |
| `Selection checkbox` | `tui-compare.mjs:1177-1197` | ends with the column |
| phase guard | `currentPhase` `tui-compare.mjs:1784-1789`; `tui-scenarios.mjs:1724-1731` wants `current_phase: 3`; `checkRemovalForm` `tui-reference.mjs:113-114` | replace the phase numbers with a list of unshipped controls |
| fixtures with a `failure` | `tui-browser-cases.mjs:431, 620, 923-1003`; `seedFailure` `tui-reference.mjs:289-310`; `obstruct` `tui-reference.mjs:727-739`; `readFailure` `tui-scenarios.mjs:699` | one failure, the first operation only. A failure of one batch member needs more |
| result text | `seedResult` `tui-reference.mjs:221-275` | add a batch result |
| `rowFaults` | `tui-case-proof.mjs:158`, used at 506 | planted faults that the audit must catch |
| lock holder for a failure | `lockHeld` `tui-browser-cases.mjs:431` | |

## Cucumber

- Work row: `isWorkRow` (`features/lib/plugin-picker.ts:423-427`) matches `(?:Install|...)ing .*…` only. Add the form `Installing X: 1 of 3 done   Cancel ^X`, as the `Fetching` alternative does. `test/architecture/plugin-picker.test.ts` tests this driver.
- Steps during work: `features/step_definitions/plugin/operations.steps.ts:53-91` (`the user presses {string} while the browser works and sees {string}`, `... above its hints`, `waits until it says`).
- Local git host: `the git host holds the response body for the {git repository}` (`git-host.steps.ts:195-200`), `answers {int} for` (141), `receives these requests:` (598), `receives no request` (671). The held-download scenario is `fetch-many.feature:105-140`: hold, press, check the pending request, `Ctrl+X`, check the request ended.
- Publishing: `the git repository {string} holds these plugins:` (`plugin/publishing.steps.ts:107`), `the marketplace {string} offers these plugins from git repositories:` (354).
- Partial fixture: `the published plugin "demo" of the marketplace "fixtures" has an output style` (`partial-install.feature:25-48`), with checks of the installation record and staged skills.
- Model fixture: `... has these agents:` with a `model` column, and `--map-model` (`features/agent/frontmatter.feature:475-500`). It needs `pi-subagents`.
- Browser helpers: `clickPicker` (`plugin-picker.ts:652`), `turnWheel` (710), `holdPickerRead` (751), `features/lib/browser-install.ts:62, 183`.

## Unit Test Structure

- `test/edge/browser/plugin-browser.test.ts`: factories `plugin` 46-62, `market` 68-82, `outcome` 84-97, `delayedCommand` 99-106, `setup` 108-173 (records `calls`, fake `perform`, `press`), `openRoute` 3806, `pointerTargets` 3839-3912 and its loop `TUI-S83: a click on a ...` (every new control gets a row: checkbox, `[ ] Partial`, `Selected plugins`, batch action, batch Cancel), `TUI-S83: labels, gaps and headings take no click` 4190. `delayedInstall` 1076. No TUI-S87 test exists.
- `test/edge/browser/retry.test.ts`: `plugin` 22-37, `installed`/`disabled`/`remote` 39-44, `market` 46-61, `failed` 67. Table tests; `selection` and `install-form` tests follow this.
- `test/edge/browser/operation.test.ts`: `fetchWork` 34, `source` 25; the model for `batch.test.ts`.
- `test/edge/handlers/plugin/browse.test.ts`: `createMockActionHandlers` 104-157 (`strong-mock` handlers), `mount` 409, `seedOffer` 792, `confirmWith` 1332-1339 with a stub install handler that calls `notify` with a chosen row (1341-1360), `seedGitOffer` 1797, `fetchWith` 1805. Copy the stub-handler shape for each install status.

## No Analog Found

| File or part | Reason |
| --- | --- |
| the member loop with a stop between two plugins (`BD/batch.ts`) | the only loop with cancel is in the fetch orchestrator and aborts |
| a checkbox inside a form | forms have two-value choices only; combine `filterLines` and `buttons` |
| footer hints dropped by priority on a narrow terminal | hints branch on `wide` only |
| one command list for one message of several plugins | `commands` has always held one entry |

## Metadata

**Analog search scope:** `EXT/edge/`, `test/edge/`, `features/`, `scripts/tui-*`. All named paths are tracked source.
**Not run:** no test, script or npm command.
