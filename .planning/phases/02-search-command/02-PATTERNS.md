# Phase 2: Search Command - Pattern Map

**Mapped:** 2026-12-14
**Files analyzed:** 27 (6 new source/test/feature files, 21 changed)
**Analogs found:** 27 / 27

All paths below are git-tracked source. `E` = `extensions/pi-claude-marketplace`. RESEARCH.md already names the edits (Patterns 1-6, Pitfalls 1-10); this file adds the exact analog lines and the shape to copy.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/edge/handlers/plugin/search.ts` (new) | handler | request-response | `E/edge/handlers/plugin/list.ts` | exact |
| `test/edge/handlers/plugin/search.test.ts` (new) | test | request-response | `test/edge/handlers/plugin/list.test.ts` | exact |
| `E/orchestrators/plugin/search.ts` (new) | orchestrator | read-only batch | `E/orchestrators/plugin/list-flow.ts` `listPlugins` (834-918) | exact |
| `E/orchestrators/plugin/search.messaging.ts` (new) | config (CommandContext) | - | `E/orchestrators/plugin/list.messaging.ts` `LIST_CONTEXT` (56-71) | exact |
| `test/orchestrators/plugin/search.test.ts` (new) | test | file-I/O fixtures | `test/orchestrators/plugin/list-flow.test.ts` | exact |
| `E/domain/search-match.ts` (new) | pure domain | transform | `E/domain/commit-pin.ts` + `E/shared/compare-name-scope.ts` | role-match |
| `test/domain/search-match.test.ts` (new) | test | table-driven | `test/domain/commit-pin.test.ts` | exact |
| `E/shared/compare-name-scope.ts` | utility | transform | itself (split the name step out) | - |
| `E/orchestrators/plugin/list-flow.ts` | orchestrator | read-only | itself (`PluginListPayloadOptions` 157-185) | - |
| `E/orchestrators/plugin/list-orphan-fold.ts` | orchestrator leaf | transform | itself (`rowScope` 46-48: add `export`) | - |
| `E/shared/notification-types.ts` | type union | - | `ReconcileAppliedCascadeMessage` 1377-1396 | exact |
| `E/shared/notification-summary.ts` | closed switch | - | `reconcile-applied-cascade` arms 26-58, 157-173, 334-345, 448-460 | exact |
| `E/shared/notification-resolve.ts` | tally gate | - | `resolveEnvelope` 148-166 | exact |
| `E/shared/notification-present.ts` | presenter | - | `ReconcileAppliedPresentation` 60-65, 74-76, 132-134, 311-319 | exact |
| `E/shared/notification-grammar.ts` | body composer | - | `composeReconcileAppliedBody` 1043-1055 | role-match |
| `E/shared/notification-dispatch.ts` | dispatch | - | 103-117, 578-583, 695-703 | exact |
| `E/shared/notification-json.ts` | wire serializer | - | `wirePresentation` 96-106 | exact |
| `E/shared/notification-wire.ts` | TypeBox schema | - | `PLUGIN_ROW` 292-313, `RECONCILE_APPLIED_PAYLOAD` 403-411, union 872-909 | exact |
| `E/shared/notify-context.ts` | context emitter | - | `notifyReconcileAppliedWithContext` 154-179 | exact |
| `schema/claude-plugin.schema.json` | generated | - | `npm run schema:generate` | - |
| `docs/json-output.md` | doc | - | `kind:reconcile-applied-cascade` 260-275, jq list 83-87, "sixteen" 103 | exact |
| `test/architecture/{wire-schema,notify-closed-set-locks,json-output-docs,soft-dep-marker-policy}.test.ts` | arch locks | - | see Shared Pattern "Closed-set locks" | exact |
| `test/shared/notification-*.test.ts`, `notify-context.test.ts` | unit tests | - | the `reconcile-applied-cascade` cases | exact |
| `E/edge/{router,register,flag-catalog}.ts` + their tests | routing | - | existing verbs (RESEARCH Pattern 5 has line refs) | exact |
| `test/edge/register.test.ts` | test | - | `COMMAND_ARGUMENT_CASES` 3836-4074 | exact |
| `features/plugin/search.feature` (new) | behavioral | - | `features/plugin/list.feature`, `list-filters.feature` | exact |
| `features/lib/result-rows.ts`, `features/lib/path-marketplace.ts` | harness | - | themselves | - |

## Pattern Assignments

### `E/edge/handlers/plugin/search.ts` (handler)

**Analog:** `E/edge/handlers/plugin/list.ts`

Imports (15-22). Search needs `rejectUnknownFlag` from `./shared.ts` in place of `parseFlagNames`:
```typescript
import { listPlugins } from "../../../orchestrators/plugin/list-flow.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { parseFlagNames } from "../../flag-catalog.ts";

import { withParsedArgs } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";
```

Core shape (38-80): one `withParsedArgs(parseArgs, USAGE, async (parsed, ctx, run) => { ... })`; each rejection is `notifyUsageError(ctx, run, { message, usage: USAGE }); return;`; the empty-name check (64-70) is the template for `Search term must not be empty.`; delegation spreads optional fields:
```typescript
    await listPlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
```
The full search body is RESEARCH "Code Examples 3"; no-term message is `search requires at least one <term>.` (CONTEXT, settled).

### `test/edge/handlers/plugin/search.test.ts`

**Analog:** `test/edge/handlers/plugin/list.test.ts`

Imports (lines 97-114 of the file; excerpt of the relevant ones):
```typescript
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import {
  createMachineNotificationBoundary,
  createNotificationBoundary,
} from "../../notification-boundary.ts";
import { buildInstalledPluginRecord, mergeMarketplaceIntoState } from "../marketplace-seed.ts";
```

Hermetic workspace + NFR-5 trap (145-156): `createHermeticEnvironment(t, label)` gives `{cwd, agentDir}`; `t.mock.method(https, "request", (): never => { throw ... })`; every case asserts `transportCalls() === 0`.

Group C (header 42-51): the orchestrator is reached by direct import, so delegation is asserted as the emitted row set, not as a call. A delegating case states `cwd` once (`list.test.ts:431-448`):
```typescript
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: workspace.cwd,
      reads: 1,
    });
    const listHandler = makeListHandler();
    await listHandler(args, ctx, runWithNothingLoaded());
    assert.deepStrictEqual(projectListing(notifications), expectedBlocks);
    assert.strictEqual(workspace.transportCalls(), 0);
    verifyBoundary();
```

Usage error (708-757): table of `{args, expectedSentence, label, summary}`, boundary with NO `cwd` so a workflow that ran would fail:
```typescript
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    ...
    assert.deepStrictEqual(notifications, [
      { message: `${expectedSentence}\n\n${LIST_USAGE}`, severity: "error" },
    ]);
```
Search rows to add: `""` (no term), `'""'` and `"'   '"` and `review ""` (blank term), `--frobnicate` (unknown flag, `Unknown flag: "--frobnicate".` -- the wording `rejectUnknownFlag` emits, not list's).

### `E/orchestrators/plugin/search.ts` (orchestrator)

**Analog:** `E/orchestrators/plugin/list-flow.ts` `listPlugins` (834-918)

Payload call (859-862) -- the search passes `select` and the terms-bound selector:
```typescript
    const marketplaces: Plural<MarketplaceRows<ListMsg>> = await loadPluginListPayload({
      ...opts,
      mcpImplementation: run.softDeps.mcpImplementation,
    });
```
Emission: `notifyWithContext(ctx, run, LIST_CONTEXT, marketplaces, undefined, "plural");` (871) becomes `notifySearchWithContext(ctx, run, SEARCH_CONTEXT, { matches, failed })`.

Error arm (872-917): list catches into a synthetic `(list)` failed row. P2-DC-15 lets the search either mirror it (if the flat kind carries a failed block) or let the throw reach `notifyCommandError`. Unit-test whichever is chosen.

Option shape to extend (157-185): `PluginListPayloadOptions` (`ctx`, `cwd`, `scope?`, `marketplace?`, filters, `mcpImplementation`). Add `select?` per RESEARCH Pattern 1. `ListPluginsOptions extends Omit<PluginListPayloadOptions, "mcpImplementation"> { readonly run: NotificationRun }` (192-198) is the template for `SearchPluginsOptions` (`ctx`, `run`, `cwd`, `terms`, `scope?`).

Flatten: RESEARCH "Code Examples 2"; `rowScope` from `list-orphan-fold.ts:46-48`:
```typescript
function rowScope(row: PluginNotificationMessage, marketplaceScope: Scope): Scope {
  return isScopeBearingListRow(row) ? (row.scope ?? marketplaceScope) : marketplaceScope;
}
```
Must stay out of `NETWORK_SEAMS`: import only `persistence/search-index-io.ts`, `domain/search-match.ts`, `list-flow.ts`, `list-orphan-fold.ts`, and the notify modules.

### `E/orchestrators/plugin/search.messaging.ts`

**Analog:** `list.messaging.ts:56-71` -- copy the row-policy map (CONTEXT: search uses list's policies). Prefer `rowPolicies: LIST_CONTEXT.rowPolicies` over a literal copy to avoid a `fallow dupes` group, if `ListStatus` export allows; otherwise copy:
```typescript
export const LIST_CONTEXT = {
  Messaging: { label: "Plugin list" },
  rowPolicies: {
    installed: { markers: true, contentReasons: true },
    available: { markers: false, contentReasons: true },
    ...
    remote: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<ListStatus>;
```
Search: `Messaging: { label: "Plugin search" }`. The marker-policy test (below) requires the `SEARCH_CONTEXT` declaration be enrolled.

### `test/orchestrators/plugin/search.test.ts`

**Analog:** `test/orchestrators/plugin/list-flow.test.ts`

- `makeCtx` (145-187): strict `mock<ExtensionContext>` (`exactParams: true`), `when(() => ctx.mode).thenReturn("tui").once()`, `ctx.ui` once, `ui.notify` once recording `{message, severity}`; run from `runWithSoftDeps({ piSubagentsLoaded: false, mcpImplementation: "none", workflowEngineLoaded: false })`. `verify(ctx); verify(ui);` at the end.
- `withHermeticHome` (189-193): `withHermeticEnvironment("plug-list-", ({ cwd, home }) => fn({ cwd, home }))`.
- `seedMarketplace(opts)` (226-394): writes `<scopeRoot>/marketplaces/<mp>/.claude-plugin/marketplace.json`, creates `installablePluginDirs`, builds installed records with `buildInstalledPluginRecord`, writes the record via `mergeMarketplaceIntoState(locations.extensionRoot, mpName, record)`. `manifestPathOverride` to a missing file gives the failed catalog; `source` gives a git source for `(remote)`.
- Exact-body assertion (440-494):
```typescript
    const userRoot = path.join(home, ".pi", "agent");
    await seedMarketplace({
      scope: "user", scopeRoot: userRoot, cwd, mpName: "mp1",
      manifest: { name: "mp1", plugins: [
          { name: "alpha", source: "./alpha", version: "1.0.0" }, ... ] },
      installed: { alpha: { version: "1.0.0" } },
      installablePluginDirs: ["alpha", "beta"],
    });
    const { ctx, run, notifications, ui } = makeCtx({ recordTally: true });
    await listPlugins({ ctx, run, cwd, scope: "user" });
    assert.deepStrictEqual(notifications, [{ message: [ "● mp1 [user]", ... , "", "Plugin list: 3 successes" ].join("\n") }]);
```
Project scope root is `path.join(cwd, ".pi")`. `seedMarketplace` is file-local: if search.test.ts needs it too, move it to a shared test support module rather than copy (fallow dupes), or seed with the smaller `writeMarketplaceManifest` + `mergeMarketplaceIntoState` pair of `list.test.ts:96-110`.

### `E/domain/search-match.ts` + test

**Analogs:** `E/domain/commit-pin.ts` (header comment 1-6, module-level regex constants 8-21, one-line JSDoc citing the decision ID on each export 23-30); `E/shared/compare-name-scope.ts` (whole file, 22 lines):
```typescript
export function compareByNameThenScope(a: Sortable, b: Sortable): number {
  const byName = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  if (byName !== 0) {
    return byName;
  }
  if (a.scope === b.scope) {
    return 0;
  }
  return a.scope === "project" ? -1 : 1;
}
```
Extract `export function compareNames(a: string, b: string): number` from line 12 and call it there. Body for `search-match.ts`: RESEARCH "Code Examples 1".

Test (`test/domain/commit-pin.test.ts:1-31`) -- `describe` per export, table `for ... of [ ... ] satisfies ReadonlyArray<...>`, arrange/act/assert comments:
```typescript
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { isCommitIdRef } from "../../extensions/pi-claude-marketplace/domain/commit-pin.ts";

describe("isCommitIdRef", () => {
  for (const { ref, commitId } of [
    { ref: "0123...", commitId: true },
    ...
  ]) {
    test(`reads ${JSON.stringify(ref)} as a commit id: ${commitId}`, () => {
      // arrange
      const expectedCommitId = commitId;
      // act
      const read = isCommitIdRef(ref);
      // assert
      assert.strictEqual(read, expectedCommitId);
    });
  }
});
```
`compareNames` also needs a case in `test/shared/compare-name-scope.test.ts`.

### The `plugin-search` kind (closed sets)

Analog throughout: `reconcile-applied-cascade`.

**Type** (`notification-types.ts:1377-1396`):
```typescript
export interface ReconcileAppliedCascadeMessage {
  readonly kind: "reconcile-applied-cascade";
  readonly marketplaces: readonly MarketplaceNotificationMessage[];
  readonly label?: string;
  readonly cardinality?: "single" | "plural";
}
export type NotificationMessage = ... | ReconcileAppliedCascadeMessage;
```

**Summary** (`notification-summary.ts`): add to `StandaloneKind` (26-35) and `isInfoKind` (44-58); severity arm (162-163) `return cascadeSeverity(message);`; summary arm (339-344) `return buildSummaryLineForCascade(message.marketplaces, severity);`; reload arm (454-459) -- search returns `false`. Search passes its failed blocks (and, if severity needs it, the info rows) where reconcile passes `message.marketplaces`.

**Resolve tally gate** (`notification-resolve.ts:153-158`):
```typescript
  const tally =
    message.kind === undefined ||
    message.kind === "cascade" ||
    message.kind === "reconcile-applied-cascade"
      ? resolveTally(message)
      : undefined;
```
Add `"plugin-search"`; `resolveTally` reads `message.tally` (`{verb: "matched", count}`) per RESEARCH Pattern 3.

**Presentation** (`notification-present.ts:60-65, 74-76, 132-134, 311-319`):
```typescript
export interface ReconcileAppliedPresentation {
  readonly kind: "reconcile-applied-cascade";
  readonly envelope: ResolvedEnvelope;
  readonly marketplaces: readonly ResolvedMarketplace[];
}
...
    case "reconcile-applied-cascade":
      return presentReconcileApplied(run, message, CENTRAL_ROW_POLICY);
...
export function presentReconcileApplied(run, message, rowPolicies): ReconcileAppliedPresentation {
  const marketplaces = resolveRows(message.marketplaces, run.softDeps, rowPolicies);
  const envelope = resolveEnvelope(message);
  return { kind: "reconcile-applied-cascade", envelope, marketplaces };
}
```
Search: `presentNotification`'s arm passes `CENTRAL_ROW_POLICY` (same as reconcile); the context emitter passes `SEARCH_CONTEXT.rowPolicies`.

**Grammar** (`notification-grammar.ts:1052-1055`):
```typescript
export function composeReconcileAppliedBody(marketplaces: readonly ResolvedMarketplace[]): string {
  const blocks = marketplaces.map((mp) => composeMarketplaceBlock(mp));
  return blocks.length === 0 ? "(no marketplaces)" : blocks.join("\n\n");
}
```
`composePluginSearchBody` uses the empty case `${label}: nothing matched.` (Pitfall 9) and the shared row helpers extracted from `formatPluginRow` (459-476) and `composePluginLines` (1184-1210) -- refactor, not copy (Pitfall 4).

**Dispatch** (`notification-dispatch.ts`): `isStructuredOutcome` (103-117) add `case "plugin-search":` before `return true;`; `formatPresentationBody` (582-583) add an arm; emitter (695-703):
```typescript
export function emitReconcileAppliedContextCascade(
  ctx: NotificationContext,
  run: NotificationRun,
  message: ReconcileAppliedCascadeMessage,
  rowPolicies: RowPolicyMap,
): void {
  emitPresentation(ctx, run, presentReconcileApplied(run, message, rowPolicies));
}
```

**JSON** (`notification-json.ts:99-106`):
```typescript
    case "reconcile-applied-cascade":
      return {
        schemaVersion: 1,
        kind: "reconcile-applied-cascade",
        ...wireEnvelope(presentation.envelope, origin),
        ...wireTallyField(presentation.envelope),
        marketplaces: toWireMarketplaces(presentation.marketplaces),
      };
```
Search adds `plugins: <rows>.map(... { ...wireRow(row, block), marketplace, scope })` (RESEARCH Pattern 4).

**Wire** (`notification-wire.ts:292-313` `PLUGIN_ROW`, `403-411`):
```typescript
const RECONCILE_APPLIED_PAYLOAD = Type.Object(
  {
    ...ENVELOPE_FIELDS,
    kind: Type.Literal("reconcile-applied-cascade"),
    tally: Type.Optional(TALLY),
    marketplaces: Type.Array(MARKETPLACE_BLOCK),
  },
  { additionalProperties: false },
);
```
Add `PLUGIN_SEARCH_PAYLOAD` with `plugins: Type.Array(SEARCH_ROW)`. Position in the `NOTIFICATION_PAYLOAD_SCHEMA` union (872-909): RESEARCH says "last"; the union already ends with the inline `internal-error` object, so "last" means the slot the planner picks, and `wire-schema.test.ts:75-114` must list it in that same order.

**Context emitter** (`notify-context.ts:154-179`):
```typescript
export function notifyReconcileAppliedWithContext<Status extends ..., Msg extends ...>(
  ctx, run, context: CommandContext<Status>,
  message: Omit<ReconcileAppliedCascadeMessage, "marketplaces"> & { readonly marketplaces: readonly MarketplaceRows<Msg>[] },
): void {
  const labeled: ReconcileAppliedCascadeMessage = {
    ...message,
    label: context.Messaging.label,
    cardinality: "plural",
  };
  emitReconcileAppliedContextCascade(ctx, run, labeled, context.rowPolicies);
}
```

**Unit tests to mirror** (each has a `reconcile-applied-cascade` case to copy): `test/shared/notification-resolve.test.ts:481-505` (table row `{name, message, expectedEnvelope}`), `test/shared/notification-json.test.ts:1726-1757` (`toWirePayload(presentation, {kind:"command", commandId, invocationId:"test-run"})` deep-equals the payload), `test/shared/notification-present.test.ts:317-364`, `test/shared/notify-context.test.ts:59, 410, 534, 577`, plus `notification-summary`, `notification-types`, `notification-wire`, `notification-dispatch` tests (grep `reconcile-applied-cascade`).

## Shared Patterns

### Closed-set locks (all in the commit that adds the kind; Pitfall 1)
- `test/architecture/wire-schema.test.ts:75-114` ordered kind list; `117-126` `assert.strictEqual(memberCount, 25);` -> 26.
- `test/architecture/notify-closed-set-locks.test.ts:217-231` `NOTIFICATION_KIND_ENROLLMENT` add `"plugin-search": true`; `305-311` count `10` -> `11`.
- `test/architecture/json-output-docs.test.ts:439-456` outcome-kind loop add `"plugin-search"`.
- `test/architecture/soft-dep-marker-policy.test.ts`: import `SEARCH_CONTEXT`; `DECLARED_MARKERS` (88-96 shape: `"SEARCH_CONTEXT (plugin/search.messaging.ts)": SEARCH_CONTEXT.rowPolicies,`) and a `MARKER_POLICY_TABLE` entry like 260-268 with list's rows.
- `docs/json-output.md`: jq `outcome` list (83-87), "The sixteen kinds" (103) -> seventeen, and a section copied from 260-275:
```markdown
#### reconcile-applied-cascade

<one paragraph>

<!-- fields: kind:reconcile-applied-cascade -->

<!-- use: common-fields -->

<!-- use: structured-summary -->

| Field path     | Type                                      | Presence | Meaning                                 |
| -------------- | ----------------------------------------- | -------- | --------------------------------------- |
| `marketplaces` | [Marketplace block](#marketplace-block)[] | required | Reconciled marketplace and plugin rows. |
| `tally`        | [Tally](#tally)                           | optional | Counts for a plural result.             |

<!-- /fields -->
```
  The search row needs its own `<!-- fields: search-row -->` block next to `### Plugin row` (`<!-- fields: plugin-row -->`, line 641) and `### Marketplace block` (623-625). Regenerate with `npm run schema:generate`. Markdown is formatted by mdformat, not prettier.

### Usage errors
`notifyUsageError(ctx, run, { message, usage: USAGE })` from `shared/notification-dispatch.ts`; rendered as `${message}\n\n${USAGE}` with severity `error`.

### NFR-5 proof in tests
`t.mock.method(https, "request", throw)` + `transportCalls() === 0` (handler test); `Then the git host receives no request` (cucumber).

## `test/edge/register.test.ts` `COMMAND_ARGUMENT_CASES`

The array (3836-3994) has no declared type; members are `{ verb, aliases?, operand, usage, surplus?, unknown?, hostReads? }`, destructured with defaults at 4009-4017. The loop (4018-4040) generates four cases per spelling:
```typescript
    for (const { kind, invalid, diagnostic } of [
      { kind: "unknown flag", invalid: "--bogus", diagnostic: unknown ?? 'Unknown flag: "--bogus".' },
      { kind: "surplus positional", invalid: "surplus", diagnostic: surplus ?? "Too many arguments." },
      { kind: "empty double-quoted surplus", invalid: '""', diagnostic: surplus ?? "Too many arguments." },
      { kind: "empty single-quoted surplus", invalid: "''", diagnostic: surplus ?? "Too many arguments." },
    ]) {
```
and runs `registration.handler(`${spelling} ${operand} ${invalid}`, ctx)` expecting `${diagnostic}\n\nUsage: /claude:plugin ${usage}`. Add a field (e.g. `variadic: true`) to the search entry, destructure it with default `false`, and `.filter((c) => !(variadic && c.kind === "surplus positional"))` the inner array. Search entry: `{ verb: "search", operand: "review", usage: "search <term>... [--scope user|project]", surplus: "Search term must not be empty.", variadic: true }`. The coverage test (3996-4007) forces the entry. The empty-scope loop (4076-4100) runs `search review --scope "" project`, which `parseArgs` rejects first, so it needs nothing; `search` must not join `SCOPELESS_VERBS` (3825).

## Cucumber

### Fixture scenarios to copy

Two marketplaces, both scopes, installed plugin, git-source `(remote)`, no network -- `features/plugin/list.feature:51-116` (and `list-filters.feature:6-51` as a Background):
```gherkin
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kilo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the user has run "/claude:plugin install kilo@extras --scope user"
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 8           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | extras           | user              | kilo@extras | kilo  | installed |         | user    | 1.0.0   |
      ...
      | tools            | project           | ghp@tools   | ghp   | remote    |         |         |         |
    Then the git host receives no request
```
Descriptions with zero harness change: `Given the marketplace "tools" publishes this manifest:` with a docstring (list.feature:79-93) after `offers these plugins:` created the directories.

- Plugin dropped from catalog (`{not in manifest}`): install it, then re-run `offers these plugins:` / `publishes this manifest:` without it (list.feature:76-93 re-publishes the same way).
- Unreadable catalog: `Given the manifest of the marketplace "other" is no longer valid json` (install-dependencies.feature:342; step publishing.steps.ts:394).
- Terminal text: `When the user runs "/claude:plugin browse" in pi's terminal` / `Then pi's terminal shows this result of the command:` + docstring (browse.feature:193-198).
- JSON mode: `When the user runs "/claude:plugin bootstrap" in pi's json mode` / `Then the command reports these results:` table `| kind | severity | needs reload |` (bootstrap.feature:27-32).
- Generation refusal: one `| search demo |` row in `state-generation-refusal.feature` Examples (40-64); usage block there and in `help.feature` (13, 21, 39, 47) byte-for-byte.

### `features/lib/result-rows.ts` arms to extend
- `MarketplaceBlocksResult`/`hasMarketplaceBlocks` (33-40) stay cascade-only; add a `plugin-search` arm before `requireMarketplaceBlocks` in:
  - `pluginRowRecords` (110-124), after the `background-update` arm (118-120):
    ```typescript
      if (result.kind === "background-update") {
        return result.plugins.map((row) => fieldRecord(flatten(row, tokens)));
      }
    ```
  - `marketplaceRowRecords` (131-149): `plugin-search` -> `result.marketplaces.map((block) => fieldRecord(flatten(block, tokens)))` (failed blocks have no plugins).
  - `resultsRowRecords` (158-175): the `!hasMarketplaceBlocks(result)` `assert.fail` at 171-175 would reject a search result; add an arm.
- `ROW_FIELDS` (25) already covers `plugins` and `marketplaces`.

### `features/lib/path-marketplace.ts` (if the description column is chosen)
`OfferedPlugin` (25-33), `readOfferedPlugins` (43-47), `manifestText` (142-152):
```typescript
export function readOfferedPlugins(table: DataTable): OfferedPlugin[] {
  requireColumns(table, ["name", "version"]);
  return table.hashes().map((row) => ({ name: String(row.name), version: String(row.version) }));
}
...
    plugins: plugins.map((plugin) => ({
      name: plugin.name,
      source: `./plugins/${plugin.name}`,
      version: plugin.version,
    })),
```
`requireColumns` (36-41) compares the header exactly, so accepting an optional `description` column needs either a second accepted header or a header-aware check; add `...(plugin.description !== undefined && { description: plugin.description })` to `manifestText`. The `cucumber` skill governs which option.

## No Analog Found

None. The flat cross-marketplace row (`plugin@marketplace [scope]` at column 0) has no existing renderer; it is built from helpers extracted out of `formatPluginRow`/`composePluginLines`, not from a copy.

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{edge,orchestrators,domain,shared}`, `test/{edge,orchestrators,domain,shared,architecture}`, `features/{plugin,lib}`, `docs/json-output.md`
**Files scanned:** ~30
**Pattern extraction date:** 2026-12-14
