# Phase 2: Search and Navigation - Pattern Map

**Mapped:** 2026-12-23
**Files analyzed:** 42 (20 new, 22 modified)
**Analogs found:** 40 / 42. Two have only a partial analog (see "No close analog").

Line numbers are for the tree at `d4de5fdc`. Plans 2 to 5 all edit `plugin-browser.ts`, so find a function by its name once an earlier plan has landed. The prototype's rules are in 02-RESEARCH.md and are not repeated here.

Short paths used below: `BR` = `extensions/pi-claude-marketplace/edge/browser`, `EXT` = `extensions/pi-claude-marketplace`.

## File Classification

### Production

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `BR/browser-text.ts` | new | utility | transform | Moved from `BR/plugin-browser.ts:147-179`. File shape: `BR/marketplace-source.ts` | exact (move) |
| `BR/info-rows.ts` | new | utility | transform | Moved from `BR/plugin-browser.ts:189-245`. New lines: `EXT/shared/notification-grammar.ts:848-897` | exact (move) |
| `BR/browser-list.ts` | new | service | transform | `BR/plugin-browser.ts:247-294`, `EXT/orchestrators/plugin/search.ts:96-111` | role-match |
| `BR/viewport.ts` | new | utility | transform | `BR/plugin-browser.ts:1168-1196` and `1279-1312` | exact (move and extend) |
| `BR/text-editor.ts` | new | component state | event-driven | `EXT/bridges/hooks/event-router.ts:719-752` (state in a closure) | partial |
| `BR/pointer.ts` | new | component state | event-driven | Same, plus `plugin-browser.ts:867-900` (input guards) | partial |
| `BR/plugin-browser.ts` | modify | component | event-driven | itself | exact |
| `EXT/edge/handlers/plugin/browse.ts` | modify | handler | request-response | itself; `EXT/orchestrators/plugin/search.ts:121-132` for `select` | exact |

### Unit tests

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `test/edge/browser/browser-text.test.ts` | new | test | transform | `test/edge/browser/marketplace-source.test.ts` | exact |
| `test/edge/browser/info-rows.test.ts` | new | test | transform | same | exact |
| `test/edge/browser/browser-list.test.ts` | new | test | transform | `test/domain/search-match.test.ts:15-67` | exact |
| `test/edge/browser/viewport.test.ts` | new | test | transform | `test/edge/browser/marketplace-source.test.ts` | exact |
| `test/edge/browser/text-editor.test.ts` | new | test | event-driven | `test/edge/browser/plugin-browser.test.ts:18-141` | role-match |
| `test/edge/browser/pointer.test.ts` | new | test | event-driven | same | role-match |
| `test/edge/browser/plugin-browser.test.ts` | modify | test | event-driven | itself | exact |
| `test/edge/handlers/plugin/browse.test.ts` | modify | test | request-response | itself, `mount` at 395-468 | exact |
| `test/architecture/plugin-picker.test.ts` | modify | test | event-driven | itself, 38-96 and 241-267 | exact |

`test/architecture/plugin-picker.test.ts` is missing from the list in 02-RESEARCH.md. It tests the picker driver with a fake terminal, so a change to `pressPickerKey` or a new driver helper belongs there too.

### Behavioral tests and support

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `features/plugin/tui/search.feature` | new | test | event-driven | `features/plugin/tui/browse.feature:132-180` | exact |
| `features/plugin/tui/filters.feature` | new | test | event-driven | same | exact |
| `features/plugin/tui/text-editing.feature` | new | test | event-driven | `features/plugin/tui/navigation.feature` | exact |
| `features/plugin/tui/pointer.feature` | new | test | event-driven | `features/plugin/tui/terminal.feature:36-70` | role-match |
| `features/plugin/tui/view-state.feature` | new | test | event-driven | `features/plugin/tui/navigation.feature` | exact |
| `features/plugin/tui/plugin-info.feature` | new | test | event-driven | `browse.feature:132-180`, `features/plugin/options.feature:73` | exact |
| `features/plugin/tui/{browse,terminal}.feature` | modify | test | event-driven | themselves | exact |
| `features/step_definitions/plugin/picker-input.steps.ts` | new | test | event-driven | `features/step_definitions/plugin/picker.steps.ts:269-278, 350-356, 395-410` | exact |
| `features/step_definitions/plugin/picker.steps.ts` | modify | test | event-driven | itself | exact |
| `features/lib/plugin-picker.ts` | modify | utility | streaming | itself | exact |
| `features/lib/path-marketplace.ts` | modify | utility | file I/O | itself, `readOfferedPluginsWithDescriptions` at 96-103 | exact |
| `features/step_definitions/marketplace/publishing.steps.ts` | modify | test | file I/O | itself, 197-202 | exact |

### Scripts and documents

| File | New? | Role | Data flow | Closest analog | Match |
| --- | --- | --- | --- | --- | --- |
| `scripts/tui-compare.mjs` | modify | test tool | batch | itself: 252-386, 1456-1572, 2025-2069 | exact |
| `scripts/tui-scenarios.mjs` | modify | test tool | batch | itself: 17-30, 247-331, 731-843, 1094-1123 | exact |
| `scripts/tui-browser-cases.mjs` | modify | config | batch | itself: 245-277, 355-380, 701-758 | exact |
| `scripts/tui-case-proof.mjs` | modify | test tool | event-driven | itself: 152-212, 268-306, 361-372 | exact |
| `scripts/tui-browser-evidence.json` | modify | generated data | batch | Written only by `tui-case-audit.mjs --record-selected` | exact |
| `scripts/tui-verify.mjs` | modify | test tool | event-driven | itself: 43-96 | exact |
| `02-CASES.md`, `01-CASES.md` (138-162) | new, modify | document | - | `.planning/phases/01-persistent-browser-and-first-install/01-CASES.md` | exact |
| `docs/interactive-tui-harness.md`, `README.md:443-462`, `README.es.md`, `CHANGELOG.md` | modify | document | - | themselves; follow the `readme` and `changelog` skills | exact |

A new file under `scripts/` that nothing imports needs an entry in `supportEntry`, `.fallowrc.json:3-11`.

## Pattern Assignments

### `BR/browser-text.ts` and `BR/info-rows.ts` (utility, transform)

**File shape:** `BR/marketplace-source.ts:1-7`. One `@fileoverview` line, value imports, module constants, private helpers, then the exports with a return type.

```typescript
/** @fileoverview Public labels for the marketplace browser. */
import { isScpGitAddress } from "../../domain/git-url.ts";
import { isGitHubOwnerRepo, sourceLogical, type ParsedSource } from "../../domain/source.ts";
import { GITHUB_ORIGIN } from "../../shared/github-base-url.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

const hidden = "[redacted source]";
```

**Move without changes:** `plugin-browser.ts:147-179` (`clean`, `cut`, `safeProse`, `proseRows`). Keep the comments on `safeProse`, because they explain the leading-mark rule.

```typescript
export function clean(value: string): string {
  return value.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, " ").trim();
}
```

`DocumentLine` (107), `cleanLine` (164), `marks` (30-40), `caption` (185) and `id` (202) are used on both sides of the split. Give each one owner. Import `PluginEntry`, `Detail` and other entry types from `plugin-browser.ts` with `import type`, last in the import list.

**Info lines to extend:** `plugin-browser.ts:214-227`.

```typescript
const support: DocumentLine[] = kinds(info).map((kind) => kind + " · supported");
if (mode === "blocked") {
  for (const reason of info.reasons ?? []) {
    support.push({ inspection: "⊘ " + clean(reason) });
  }
}

for (const note of info.notes ?? []) {
  support.push(clean(note));
}
```

`{ inspection }` marks a line that may start with a reserved glyph. A plain string goes through `safeProse`. A new reason line needs the object form, and a dependency or companion line must be a plain cleaned string.

**How the typed Info reads the same fields:** `EXT/shared/notification-grammar.ts:872-897`. Copy the guards, not the wording. `requires` exists only when `componentsResolved` is true. `dependencies` exists on both arms.

```typescript
if (requires !== undefined && requires.length > 0) {
  const entries = requires.map(({ companion, missing }) =>
    missing ? `${companion} (missing)` : companion,
  );
```

For MCP support, `mcpEntryText` (848-852) shows that `entry.unsupportedFeature !== undefined` is the test for a server that is left out.

**Note that names the unset options:** `EXT/orchestrators/plugin/info.ts`, `unsetOptionNotes`. Its text is `required option "k" has no default, so it is not set`, or the plural `required options ... have no default, so they are not set`. The rule that drops the `options not set` token must recognize both.

---

### `BR/browser-list.ts` (service, transform)

**Match and rank:** `EXT/orchestrators/plugin/search.ts:105-110`.

```typescript
return candidates
  .filter(({ installed }) => (installed ? mode.rankInstalled : mode.rankNotInstalled))
  .flatMap(({ name, displayName, description }) => {
    const rank = rankMatch(opts.terms, { name, displayName, description, marketplace });
    return rank === undefined ? [] : [{ name, marketplace, scope, rank }];
  });
```

Then `.sort(compareSearchHits)`. Terms come from `tokenizeArgs(query).map(({ value }) => value)` (`EXT/edge/args.ts:75`).

**Order without a search, and the status rules:** `plugin-browser.ts:247-294`. Move `sortedPlugins`, `offer` and `currentRows` here.

```typescript
function sortedPlugins(a: PluginEntry, b: PluginEntry): number {
  return compareByNameThenScope(a, b) || compareNames(a.marketplace, b.marketplace);
}
```

**Stable key:** `JSON.stringify([...])` over the parts, as in `search.ts:86-89` (`selectionKey`) and `plugin-browser.ts:290`. Do not copy `marketKey` (328-330), which joins with `:`.

**One comparator call per pair:** `compare-name-scope.ts:7-14` builds one collator at module load. Do not call `localeCompare`.

**A large list:** `search.ts:124-128` pushes hits one at a time, because a spread of a very large list into one call overflows the stack.

---

### `BR/viewport.ts` (utility, transform)

**Window of whole rows:** `plugin-browser.ts:1284-1311`. It reads `item.description` for every item between offset and cursor. In the new module the height comes from a callback.

```typescript
const size = (item: Item) => (item.description ? 2 : 1);
pos.offset = Math.min(pos.offset, pos.cursor);
let used = size(at(this.items, pos.cursor));
for (let index = pos.cursor - 1; index >= pos.offset; index--) {
  used += size(at(this.items, index));
  if (used > room) {
    pos.offset = index + 1;
    break;
  }
}
```

**Scrollbar geometry and drawing:** `plugin-browser.ts:1188-1195`. The formula already equals the prototype's. Export the numbers, and let both `list` and `document` draw from them, so fallow finds no clone.

```typescript
const size = Math.max(1, Math.floor(((room - 2) * room) / rows.length));
const start = 1 + Math.round((offset / this.documentEnd) * (room - 2 - size));
```

**Range text:** `"\u2013"` between the numbers (1310). `documentEnd`, `infoSize` and `capacity` (370-373) are set while drawing and read by `move` (941-962). Moving them into one viewport value removes that dependency on the last frame.

---

### `BR/text-editor.ts` and `BR/pointer.ts` (component state, event-driven)

No text editor and no pointer handler exists in the repository. Use these pieces.

**State behind a small interface:** `EXT/bridges/hooks/event-router.ts:719-752`. A factory holds `let` state and returns named transitions. `PluginBrowser` (352-379) is the one class of this layer, with `private readonly` fields and an options object. Either form fits. Keep one per module.

```typescript
function createRunPhaseTracker(): RunPhaseTracker {
  let phase: RunPhase = "idle";
  let steerWaits = false;
  return {
    turnStarted: () => {
      phase = "turn";
    },
```

**A key table instead of branches:** `plugin-browser.ts:944-952`. This keeps both complexity gates green.

```typescript
const deltas: Record<string, number> = {
  down: 1,
  up: -1,
  pageDown: step,
  pageUp: -step,
  home: -Infinity,
  end: Infinity,
};
const delta = deltas[key] ?? 0;
```

**Staged dispatch:** `handleInput` → `navigate` → `select` → `move` (867-962). Each stage handles its keys or passes the key on.

**Cells, never `length`:** `labelFor` (300-317) and `itemLines` (1262-1278) use `visibleWidth` and `cut`.

**Theme:** the browser takes `Pick<Theme, "fg" | "inverse" | "bold">` (84). The caret uses `theme.inverse`. For a terminal without inverse, see `body`, case `remove` (1225-1232): it compares the styled text with the plain text and draws `❯` when they are equal.

---

### `BR/plugin-browser.ts` (component, event-driven)

| Change | Where | Existing pattern to keep |
| --- | --- | --- |
| Pointer entry point | next to `handleInput` (867) | The same guards in the same order: `closed`, then `undersized()`, `writing`, `reading`, an unpresented notice. End with `requestRender()` when still open |
| Typed text before `parseKey` | 872-880 | `key === undefined` returns today. Ask the editor before it |
| Undersized check | 863-866 | Reads the live `terminal` size as well as the last rendered one, so it also covers a release that arrives before the next frame |
| Focus by id | `restoreSelection` (336-345), `restoreList` (780-818), `Position` (119-123) | `restoreSelection` already takes a `matches` callback and clamps to the old index. Pass the kept id |
| Page change | `push` (401), `back` (406) | Both clear `items` first. Clear the pointer targets in the same place |
| Control rows | `render` (1407-1448) | Header and title are pushed to `lines`, then `body(page, bottom - lines.length)` gets the space that is left |
| Hints | `hint` (1313-1338), `footer` (1339-1368) | The `wide = this.width >= 70` pair for each label |
| Empty text | `empty` (1243-1261) | Move to `browser-list.ts` with the query and scope cases |
| New page kind for Filters | `Page` (113-118), `actions` (670), `title` (993), `body` (1197) | Exhaustive `switch` on `page.kind` with no `default`, so a missing arm fails the type check |

**Checkbox and choice rows:** `choice(name, selected)` (296-298) gives `(x) ` and `( ) `, and an item with `choice: true` answers Left, Right and Space (920). The Filters checkboxes need `[x] ` and `[ ] `.

**Burst input:** the tab branch of `navigate` (905-908) empties `items` so a second key cannot run the old row. The list model replaces this with an answer from the current query, so the unit test at `plugin-browser.test.ts:1358-1370` stays as it is: `right`, `enter` with no frame between them must still call nothing on an empty tab.

---

### `EXT/edge/handlers/plugin/browse.ts` (handler, request-response)

**`select`:** add it to the `loadPluginListPayload` call at 84-90. Shape from `search.ts:121-132`. The search returns an empty set to compose no row. The browser must return every candidate name.

**Entry mapping:** 117-126. `displayName` becomes a required member of `PluginEntry`, set here from the map.

**Overlay object:** 527-539. Each member forwards to the browser.

```typescript
return {
  capturesViewportInput: browser.capturesViewportInput,
  render: (width: number) => browser.render(width),
  handleInput: (key: string) => {
    browser.handleInput(key);
  },
```

`handleMouse` returns its result, so write it as an expression, as `render` is.

---

### Unit tests

**Pure modules:** `test/edge/browser/marketplace-source.test.ts:60-72`. A typed table, one `test` per row, and the three comments.

```typescript
for (const [index, [source, expected]] of sources.entries()) {
  test("shows " + expected + " for a " + source.kind + " source " + String(index), () => {
    // arrange
    const input = { ...source };

    // act
    const label = marketplaceSource(input);

    // assert
    assert.equal(label, expected);
```

`test/domain/search-match.test.ts:15-17` shows a small `fieldsOf` builder, and its titles start with the requirement ID.

**Browser tests:** `plugin-browser.test.ts:18-141`. Reuse `plugin`, `installed`, `market`, `outcome` and `setup`. Two points matter for this phase:

- `key` renders before and after each input. For a burst, call `view.browser.handleInput` directly, as the test at 1358-1370 does.
- `plugin()` spreads `overrides`, and a spread runs a getter once. The counting getter for PBC-07 must be put on the finished entry with `Object.defineProperty`, and `market()` must keep that object. No test in the repository counts property reads yet.

**Raw reports in `handleInput`:** the tests at 1332-1344 and 1372-1383 send SGR bytes to `handleInput` and expect no change. Pi never sends them there. Keep both tests, and send a `TuiMouseEvent` to `handleMouse` in the new ones.

**Handler tests:** `browse.test.ts:395-468`. `mount` runs the real factory with `mock` for the UI and gives `screen`, `press`, `choose` and `close`. Its `view` is the overlay object, so `view.handleMouse?.(event)` tests the new member. `createHermeticScope` (43-46) comes first in every test.

**Driver tests:** `test/architecture/plugin-picker.test.ts:241-256`. A fake terminal gets a list of redraws, and the test checks the inputs that were sent and the final screen.

---

### Feature files

**Shape:** `features/plugin/tui/browse.feature:132-180`. The manifest step already covers remote, partial, unavailable and `displayName` entries, because it writes the text as given.

```gherkin
  Scenario: Browse separates addable plugins from installed and unavailable records
    Given the marketplace "extras" is published as a dir source
    ...
    Given the marketplace "extras" publishes this manifest:
      """
      { "name": "extras", "owner": { "name": "features" }, "plugins": [ ... ] }
      """
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
```

House rules seen in every file: a two-line description under `Feature:`, every step starts with its own keyword (no `And`), `\u2013` is written as an escape in ranges, and each scenario ends with `the plugin picker is closed without a duplicate notice`.

**Resize and no hidden action:** `terminal.feature:36-70`. It remembers both scopes' bytes, sends keys to the small terminal, recovers, and compares the bytes. Use the same frame for a canceled pointer press on Uninstall.

**A plugin with an unset option needs no new step.** The step `the published plugin {string} of the marketplace {string} has the file {string} with this text:` (`features/step_definitions/plugin/publishing.steps.ts:542-549`) already replaces `.claude-plugin/plugin.json`. The scenario at `features/plugin/options.feature:73` has a required option without a default. This corrects a gap listed in 02-RESEARCH.md and closes its assumption A3.

---

### `features/lib/plugin-picker.ts` and `picker-input.steps.ts`

**Keys:** one map at `plugin-picker.ts:24-37`. A second copy is at `scripts/tui-scenarios.mjs:17-30`, which already imports from this module (line 11). Export the map here and delete the copy. `tui-browser-cases.mjs:245-266` holds case steps, not key names, so it stays.

**Send and wait:** `send` (191-217) marks the output, writes, and waits for a complete frame. `pressPickerKey` (236-259) also waits for a changed screen, except when `canKeepText` (226-233) allows the same text. A step for text, a paste or a pointer action that changes the screen uses `send` in the same way. An action that must change nothing uses `sendIgnoredInput` (335-338) and then compares the screen, because that helper does not compare anything itself.

**Reading cells:** `readPickerFrame` (64-76) replays the events in a new terminal. `pickerMarkers` (85-105) shows the cell walk. A caret reader, a scrollbar reader and a control-row reader follow this form.

```typescript
return readPickerFrame(events, (terminal) => {
  const buffer = terminal.buffer.active;
  const markers: PickerMarker[] = [];
  for (let y = 0; y < terminal.rows; y++) {
    const line = buffer.getLine(buffer.baseY + y);
    assert.ok(line);
```

`readButtons` (110-134) shows the check of `isInverse()` for each cell. A missing cue in a terminal without inverse has its own variant there (`RemovalCue`).

**Rows without controls:** `currentPickerScreen` (168-175) cuts `slice(3, -2)`. Leave the control and search rows out here, in one place, and give new readers for them. `scripts/tui-verify.mjs:48` uses the same function, so its row lists also stay valid. Only its explicit control checks are new.

**Coordinates:** `pickerMarkers` returns one-based cells. SGR reports are one-based too. `TuiMouseEvent` is zero-based.

**Steps:** `picker.steps.ts:269-278`.

```typescript
When(
  "the user presses {string} in the plugin browser",
  async function (this: PickerWorld, keys: string) {
    for (const key of keys.split(" ")) {
      // Each key acts on the frame left by its predecessor.

      await pressPickerKey(this.requireTuiSession(), key, this.removalCue);
    }
  },
);
```

`PickerWorld` (46-60) extends `ScenarioWorld` in the step file. State that only the new steps need goes in an interface of the new file.

---

### `features/lib/path-marketplace.ts` and `marketplace/publishing.steps.ts`

`writeMarketplace` (171-179) writes the plugin folders and the manifest for any `OfferedPlugin[]`. A step for many plugins only builds the array and calls the local `offer`, as `publishing.steps.ts:197-202` does.

```typescript
Given(
  "the marketplace {string} offers these plugins with descriptions:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    await offer(this, name, readOfferedPluginsWithDescriptions(table));
  },
);
```

The pinned runner reads the same text. Add a matching branch to `readOffer` (`scripts/tui-scenarios.mjs:39-60`).

---

### `scripts/tui-compare.mjs`

| Edit | Where | Pattern |
| --- | --- | --- |
| Restage a label | `controls`, 255-283 | `{ due, label, find, replacement?, line, before? }`. A rule is a literal text at a known row |
| Restage a row | `hiddenRows`, 338-357 | `[due, "    exact row text"]`. The match is on the whole row, so a Scope row with another choice needs its own entry |
| Expiry | `context.phase >= rule.due` in `applyControl` (300) and `omitRow` (361) | The per-control switch from 02-RESEARCH.md must reach both places |
| Expected lengths | `lengths`, 1465-1572 | Every case ID with its number of transitions. It is separate from the generator on purpose |
| Self-test | `stagedControls`, 2025-2069 | It asserts that no staged label remains in the approved frame. Remove `type to search`, `Scope \^S`, `Filters \^F` and `⌕ Search` from that pattern as each one ships |
| Self-test phases | 2200, 2336, 2405, 2523, 2559, 2589, 2653 | Literal `phase: 1`. Check each one after the restaging |

`currentPhase` (1456-1461) returns `Infinity` for an unknown milestone, so no later work can inherit an allowance. Keep that.

### `scripts/tui-scenarios.mjs`

- **Hidden rows:** the `hidden` set in `sharedRows` (263-285) matches whole rows with the default text. A scenario that changes scope, filters or search shows other text, such as `( ) All  (x) Project` or a typed query. The new rule must match the kind of row, not its value, and it must equal the rule in `currentPickerScreen`.
- **Text rewrites:** 299-303 and 325-330 turn the pin's sentences into the old ones. Remove the `See Installed.` rewrite when the sentence changes.
- **Fixture:** `populatePlugins` (247-260) creates one plugin per scope only when a marketplace has a Local record. Extend that condition for the same marketplace in both scopes. Existing scenarios rely on the current result, so run all of them after the change.
- **Step dispatch:** the `for` loop of `replay` (1047-1085) and `ignoredInput` (823-843). A step that no branch knows falls through to `checkEffect`, which asserts.
- **Compact header:** `checkTerminal` (809-814) expects `1/6` on the pin. That stays.
- **Guard and count:** 1094-1112.

### `scripts/tui-browser-cases.mjs`

A visual case is one `route` call (268-277) with key names, and a branch row links it to a scenario (701-758).

```javascript
route("E3", catalog([tools(user)], []), "X Ignore I Exit"),
```

```javascript
["browse", "An empty marketplace offers no install action", [["E3", [], 5, "lost row"]]],
```

The branch row holds the file, the exact title, and for each example the case ID, the example values, the one-based step number and the fault. The key `Secondary` (263) shows a raw mouse report with `unchanged: true`. `small` (337-351) shows how to add a resize with `restore`. Sizes and themes come from `viewports` and `appearances` (655-662). Do not write them into a case.

### `scripts/tui-case-proof.mjs`

A fault changes one observation after the real action. Most new faults need one `case` in `alterRows` (152-212).

```javascript
case "lost focus":
  result[selected] = result[selected].replace("❯", " ");
  break;
```

A fault for a cell, such as a caret or a scrollbar thumb, replaces `tui.snapshot` and adds an `output` event, as `forgeMarker` (223-234) does. Call `observe(before, after)` so the audit sees a real change. `inject` restores both methods after the step (361-372).

Edit scenario text before you record evidence. The ledger's fingerprint includes the title, the step number and the step text.

## Shared Patterns

### Safe text
**Source:** `plugin-browser.ts:147-179`. **Apply to:** every drawn string in `BR/`.
`clean` first, then `safeProse` for prose, then `cut` or `proseRows`. The scoped record stays in the callback, never the label (comment at 351).

### Imports
**Source:** `plugin-browser.ts:1-18`. **Apply to:** all new `.ts` files.
Built-in, then package, then parent, then sibling, then `import type` last, with a blank line between groups, `.ts` extensions and relative paths.

### A value that must exist
**Source:** `at`, `plugin-browser.ts:141-145`. **Apply to:** `BR/` modules.
`assert.ok(item !== undefined, "...")` from `node:assert/strict`, not `!` and not `as`. Give the function one owner once it is used in more than one module.

### Stale results
**Source:** `epoch` in `inspect` (417-449), `back` (406-416) and `dispose` (383-386). **Apply to:** a pointer action that opens a plugin.
It must go through the same `run` callback as Enter, so the epoch check covers it.

### Types that force every case
**Source:** `COMPONENT_KIND_NAMES`, `notification-grammar.ts:767-787`, and the `switch` in `actions` (670-700). **Apply to:** statuses in Filters, page kinds, component kinds in Info.
A new optional member compiles everywhere without an error. Make a new member required (`displayName: string | undefined`), or derive the list from the type.

### Exports
A module lands in the plan that first uses it, because fallow fails on an unused export in the production graph. No `fallow-ignore` marker is needed for these files.

### Comments and titles
Cite `TUI-Sxx`, `D-PBT-xx`, `PBN-xx` or `PBC-xx` only. No comment on trivial code.

## No Close Analog

| File | Role | Data flow | Reason | Use instead |
| --- | --- | --- | --- | --- |
| `BR/text-editor.ts` | component state | event-driven | No editor, caret or cut ring in the repository | 02-RESEARCH.md, sections T and "Text editor", and the pin's behavior. Production must not import the pin |
| `BR/pointer.ts` | component state | event-driven | No mouse handler in the repository | 02-RESEARCH.md, "Pi's component contract" and rules 19 to 24 |
| Counting test for PBC-07 | test | event-driven | No test counts property reads | 02-RESEARCH.md, "Scale" |

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| One exported key map in `features/lib/plugin-picker.ts`, imported by `tui-scenarios.mjs` | A copy in each file | Low. One import |
| Each shared helper (`at`, `caption`, `marks`) moves to one of the new modules | A copy in each module, or a `browser-types.ts` | Low. Internal layout |
| Use the existing file step for a plugin with an unset option | A new step in `path-marketplace.ts` | Low. Fixture text only |
| Extend `test/architecture/plugin-picker.test.ts` for the new driver helpers | Rely on the scenarios alone | Low. Test code only |

## Metadata

**Analog search scope:** `EXT/edge`, `EXT/domain`, `EXT/orchestrators/plugin`, `EXT/shared`, `EXT/bridges/hooks`, `test/edge`, `test/domain`, `test/architecture`, `features/lib`, `features/step_definitions`, `features/plugin/tui`, `scripts`
**Files read or searched for excerpts:** about 35
**Tracked-source check:** all named analogs are tracked source. None is a generated mirror.
**Pattern extraction date:** 2026-12-23
