# Phase 1: Reset Command - Pattern Map

**Mapped:** 2026-12-05
**Files analyzed:** 27 (9 new, 18 modified, tests and features included)
**Analogs found:** 27 / 27 (every path below is git-tracked source)

`E` = `extensions/pi-claude-marketplace`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `E/orchestrators/reset/reset.ts` (new) | orchestrator | request-response, per-scope fan-out | `E/orchestrators/reconcile/apply.ts` (`applyReconcileWithReader` 2240, `reportScopePasses` 2364, `createApplyReconcile` 2404) | exact |
| `E/orchestrators/reset/sweep.ts` (+ optional `sweep-shared-files.ts`, `sweep-extension-root.ts`) (new) | orchestrator leaf | file-I/O, locked removal | `E/orchestrators/mcp/agent-grants-step.ts` 51-68 (lock) + `E/orchestrators/reconcile/autoapply-setting.ts` 182-204 (lock, then `loadState` with refusal) | role-match |
| `E/orchestrators/reset/reset.messaging.ts` (new) | messaging | transform | `E/orchestrators/reconcile/reconcile.messaging.ts` 137-157 (`RECONCILE_APPLIED_CONTEXT`) | exact |
| `E/edge/handlers/plugin/reset.ts` (new) | edge handler | request-response | `E/edge/handlers/plugin/apply.ts` (injected dep) + `prune.ts` (consumed flag) | exact |
| `E/bridges/mcp/unstage.ts` (mod: `unstageAllOwnedMcpServers`) | bridge | file-I/O | same file, `unstageMcpServers` 220-250, `writeUnstageTargets` ~170-214 | exact |
| `E/orchestrators/reconcile/apply.ts` (mod: `createApplyScopePass`, report export) | orchestrator | request-response | same file `createApplyReconcile` / `reportScopePasses` | exact |
| `E/orchestrators/reconcile/read-pass.ts` (mod: context param on `notifyScopeOutcomes` 643-659) | orchestrator helper | transform | itself | exact |
| `E/orchestrators/plugin/install-flow-ledger.ts` (mod: `honorDeclaredDisabled`, ~917-920) | orchestrator ledger | CRUD | itself (DFEN-04 arm) | exact |
| `E/shared/notification-types.ts` (mod: widen `ReconcilePendingEmptyMessage.command` ~1336-1395) | type vocab | - | itself | exact |
| `E/shared/notification-grammar.ts` (mod: `renderReconcilePendingEmpty` 911-920) | renderer | transform | itself | exact |
| `E/edge/flag-catalog.ts` (mod: `CatalogVerb` 52, `CATALOG` ~200-207, reset `--keep-data` entry near 107) | config | - | `KEEP_DATA_FLAG_ENTRY` 107, `uninstall:`/`prune:` rows 200-201 | exact |
| `E/edge/router.ts` (mod: `SubcommandHandlers` ~64-67, `TOP_LEVEL_SUBCOMMANDS` 92, `SPELLINGS_BEFORE_RELOAD` 158, `USAGE_LINES_BEFORE_RELOAD` 161-172, `TOP_LEVEL_VERB_ROUTES` 280) | route | - | `apply` entries at those lines | exact |
| `E/edge/register.ts` (mod: handlers object ~145-192, `COMMAND_DESCRIPTION`) | wiring | - | `makeApplyHandler` import line 72 | exact |
| `E/edge/types.ts` (mod: `EdgeDeps.resetScopes`) | type | - | `applyReconcile` member 55-56 | exact |
| `E/index.ts` (mod: compose reset at ~149, pass at ~377) | composition root | - | `createApplyReconcile({ loadState })` 149, `applyReconcile,` 377 | exact |
| `test/orchestrators/reset/{reset,sweep,reset.messaging}.test.ts` (new) | test | - | `test/orchestrators/reconcile/{apply,mcp-migration,reconcile.messaging}.test.ts` | exact |
| `test/edge/handlers/plugin/reset.test.ts` (new) | test | - | `test/edge/handlers/plugin/apply.test.ts` (strong-mock) + `prune.test.ts` | exact |
| `test/bridges/mcp/unstage.test.ts`, `test/orchestrators/reconcile/{apply,read-pass}.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`, `test/shared/notification-grammar.test.ts` (mod) | test | - | themselves | exact |
| Verb-pin gates (mod): `test/architecture/flag-catalog-drift.test.ts` (~95, ~188, ~274), `test/edge/router.test.ts` (~110, ~134, ~297), `test/edge/register.test.ts` (~172, ~195, ~3788), `test/edge/flag-catalog.test.ts` (~68), `test/edge/completions/provider.test.ts` (~268) | test | - | existing `apply`/`prune` rows | exact |
| `features/plugin/reset.feature` (new) | behavioral | - | `features/plugin/apply.feature` | exact |
| `features/step_definitions/plugin/reset.steps.ts` (new, only if needed) | step defs | - | `features/step_definitions/plugin/prune.steps.ts` | role-match |
| `features/step_definitions/config.steps.ts` (mod: config-only byte steps) | step defs | file-I/O | same file `scopeBytes` 60-65 and "...bytes of the {word} scope are unchanged" 251-258 | exact |
| `features/plugin/help.feature`, `features/plugin/usage-errors.feature` (mod) | behavioral | - | `prune` rows (usage-errors 88, 102, 135) | exact |

## Pattern Assignments

### `E/edge/handlers/plugin/reset.ts`
**Analog:** `E/edge/handlers/plugin/apply.ts` (lines 13-42) for the injected-deps shape; `prune.ts` (lines 1-53) for a consumed flag. `withScopeOnlyArgs` rejects every flag except `--scope`, so reset needs prune's `extractLocalFlag(..., { consumeLongFlags: passThroughFlagNames("reset") })` + `withParsedArgs` form to accept `--keep-data`:
```ts
const USAGE = "Usage: /claude:plugin prune [--scope user|project] [--dry-run]";
const CONSUMED_FLAGS = { consumeLongFlags: passThroughFlagNames("prune") };
...
  const scanned = extractLocalFlag(args, { ctx, run, usage: USAGE }, CONSUMED_FLAGS);
  if (scanned === undefined) { return; }
  if (scanned.local) {
    notifyUsageError(ctx, run, { message: `Unknown flag: "${SCOPE_TARGET_FLAG}".`, usage: USAGE });
    return;
  }
  await withParsedArgs(parseArgs, USAGE, async (parsed, parsedCtx, parsedRun): Promise<void> => {
    if (parsed.positional.length > 0) {
      notifyUsageError(parsedCtx, parsedRun, { message: "Too many arguments.", usage: USAGE });
      return;
    }
    await prune({ ctx: parsedCtx, run: parsedRun, cwd: parsedCtx.cwd,
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
      ...(scanned.consumedFlags.has(DRY_RUN_FLAG) && { dryRun: true }) });
  })(scanned.residualArgs, ctx, run);
```
Replace `prune(...)` with `deps.resetScopes(...)` (apply.ts pattern: `ResetHandlerDeps { completionCache; resetScopes: EdgeDeps["resetScopes"] }`, plus `hooksRouting`), and `DRY_RUN_FLAG` with `KEEP_DATA_FLAG` -> `keepData: true`. Header comment: "takes no lock; the orchestrator takes its own per-scope locks (CR-01)", as apply.ts 10-11.

### `E/orchestrators/reset/sweep.ts`
**Lock analog:** `E/orchestrators/mcp/agent-grants-step.ts` 51-68:
```ts
await withExistingScopeLock(locations, async (assertLockHeld) => { ... });
} catch (error: unknown) {
  const reason = error instanceof StateLockHeldError ? "its state lock is held" : errorMessage(error);
```
**Lock + state read + refusal analog:** `E/orchestrators/reconcile/autoapply-setting.ts` 185-197:
```ts
return withExistingScopeLock(loc, async (): Promise<WriteOutcome> => {
  ...
  let state: ExtensionState;
  try { state = await loadState(loc.extensionRoot); }
  catch (error) { return { kind: "state-unreadable", error }; }
```
Reset: do NOT `mkdir` the extension root first (autoapply does, line 184); check `existsSync(extensionRoot)` and skip the sweep when absent. Pass `persistMigration: false` to `loadState`. Return a discriminated outcome (`refused` lock-held / state-unreadable / config-invalid / adapter-unreadable vs `swept` with inventory), never throw for an expected refusal.

**Removal helpers to call, not re-implement:**
- Workflows: `unstagePluginWorkflows({ locations, previousWorkflowNames })` — `E/bridges/workflows/unstage.ts` 81; unlinks by name, ENOENT-tolerant, raises the first `PathContainmentError` after the loop.
- Agents: `isOwnedAgentFile(path): Promise<{ok:true}|{ok:false;reason}>` — `E/bridges/agents/marker.ts` 55; remove only on `ok:true` (note: ENOENT also returns ok, harmless for a listed file).
- MCP: new `unstageAllOwnedMcpServers` (below).
- Loops: sequential `await` in loops needs `// eslint-disable-next-line no-await-in-loop -- <reason>` as `bridges/workflows/unstage.ts` 100-111 does.
- Order (RESEARCH Pattern 2): validate everything first, then workflows, agents, mcp-adapter.json, extension-root children (keep `.state-lock`, `git-neutral`, `data/_shared`, `data` when keepData), `state.json` last, then `hooksRouting.rebuildRoutingTables()` and completion-cache invalidation.

### `E/bridges/mcp/unstage.ts` (add `unstageAllOwnedMcpServers`)
**Analog:** same file. `unstageMcpServers` 220-250 builds targets via `readUnstageTarget` (89+) and writes through `writeUnstageTargets`, which composes with `withPluginServersKeepingChoices` for `mcp-adapter.json` (185) and writes with `atomicWriteJson` (187). Owner predicate is per-plugin `isOwnedBy(entry, plugin, mp)` (`bridges/mcp/marker.ts` 211); for "any owner" use `markerOwnerOf(value) !== undefined` (marker.ts 205). Partition logic: `partitionServers` in `bridges/mcp/adapter-doc.ts` 286; keptOverride restore via `keptOverrideOf` (marker.ts 217) / `restoredOverrideNames` (adapter-doc 316). Keep the "file with nothing to remove is not rewritten" invariant (unstage.ts 238-240 comment, D-04). Read via `readMcpConfigDoc` (adapter-doc 186).

### `E/orchestrators/reset/reset.messaging.ts`
**Analog:** `E/orchestrators/reconcile/reconcile.messaging.ts` 137-157:
```ts
export const RECONCILE_APPLIED_CONTEXT = {
  Messaging: { label: "Reconcile" },
  rowPolicies: { installed: {...}, "partially-installed": {...}, uninstalled: {...}, disabled: {...},
    failed: {...}, updated: {...}, skipped: {...}, "partially-upgradable": {...} },
} as const satisfies CommandContext<ReconcileAppliedStatus>;
```
`RESET_APPLIED_CONTEXT` = spread the same `rowPolicies`, `Messaging: { label: "Reset" }`. Test analog `test/orchestrators/reconcile/reconcile.messaging.test.ts` 1-40 (`resolveRows` + `composePluginLines` + `runWithNothingLoaded`).

### `E/orchestrators/reset/reset.ts`
**Analog:** `E/orchestrators/reconcile/apply.ts`: `applyReconcileWithReader` (2240; try/catch reporting partial rows on throw, APPLYTHROW-01), `applyScopes` (2281, writes into caller-owned `ScopePassAccumulators`), `reportScopePasses` 2364-2397:
```ts
if (!notifyScopePasses(opts.ctx, opts.run, accumulators)) { return false; }
const outcomes = accumulators.outcomes;
surfacePostCommitWarnings(opts, outcomes);
surfaceCascadeStagingDiagnostics(opts.ctx, opts.run, stagingDiagnosticsOf(outcomes));
surfaceMcpConfigNotices(opts, outcomes);
return true;
```
Factory form `createX(composition)` returning the operation, as `createApplyReconcile` 2404. Reset receives `applyScopePass`, `resyncBuiltin`, `sweep` by injection and never names `gitOps` (stays out of `NETWORK_SEAMS`, BLOCK F). Must not import a plugin/marketplace ledger module directly (BLOCK C `PLUGIN_LEDGERS`/`MARKETPLACE_LEDGERS`); the declared-disabled install goes through an injected `installPlugin`. Removed rows: `{ kind: "plugin-uninstalled", ... }` and `{ kind: "mp-removed", ... }` merged into `accumulators.outcomes` (rendered by `orchestrators/reconcile/notify.ts::buildReconcileAppliedCascade`). Empty run: `reconcile-pending-empty` with `command: "reset"`.

### `E/orchestrators/reconcile/read-pass.ts` 643-659
```ts
export function notifyScopeOutcomes(ctx, run, outcomes): boolean {
  if (outcomes.length === 0) { return false; }
  notifyReconcileAppliedWithContext(ctx, run, RECONCILE_APPLIED_CONTEXT, buildReconcileAppliedCascade(outcomes));
  return true;
}
```
Add a trailing defaulted `context = RECONCILE_APPLIED_CONTEXT` parameter (defaulted-last-param DI convention, CONVENTIONS "Dependency injection").

### `E/orchestrators/plugin/install-flow-ledger.ts` ~917-920
```ts
const landedDisabled =
  opts.applyDefaultEnabled === true &&
  declaredEnabled === undefined &&
  !installed.root.resolved.defaultEnabled;
```
Add the `opts.honorDeclaredDisabled === true && declaredEnabled === false` arm; keep the config write-back keyed to the DFEN-04 arm only (RST-07: no config write).

### `E/shared/notification-grammar.ts` 911-920
```ts
switch (command) {
  case "pending": return "Pending: /claude:plugin apply has nothing to change.";
  case "apply": return "Apply: nothing to change.";
}
```
Add `case "reset": return "Reset: nothing to change.";` after widening the union in `notification-types.ts` (missing arm fails TS7030 under `noImplicitReturns`).

### `E/edge/flag-catalog.ts`
Reuse `KEEP_DATA_FLAG_ENTRY` shape (line 107) for a reset-specific entry with the same `name` (`--keep-data`) and reset help text; add `"reset"` to `CatalogVerb` (52) and `reset: [<scope entry>, RESET_KEEP_DATA_FLAG_ENTRY]` beside `prune: [DRY_RUN_FLAG_ENTRY]` (201) / `apply: []` (207). Check how `apply` gets `--scope` (scope-only verbs) before adding a scope entry.

### `E/edge/router.ts`, `register.ts`, `types.ts`, `index.ts`
Copy each `apply` line: router 64-67 (`pluginApply` naming note: strong-mock reserves `apply`; `reset` is not reserved, but keep `pluginReset` for symmetry with the route table), 92-104, 158, 172 (`"  reset [--scope user|project] [--keep-data]"`), 280 (`["reset", { commandId: "plugin reset", handler: "pluginReset" }]`); register 72 import + handlers object; types 55-56 (`readonly resetScopes: (opts: ResetOptions) => Promise<void>;`); index 149 and 377.

## Test Patterns

### `test/edge/handlers/plugin/reset.test.ts`
**Analog:** `test/edge/handlers/plugin/apply.test.ts` 1-60. Header comment states the strict-mock contract; imports `mock, verify, when` from `strong-mock`, `createNotificationBoundary(0, { value: CWD, reads: 1 })` from `test/edge/notification-boundary.ts`, `runWithNothingLoaded()` from `test/shared/notification-run-seeds.ts`; delegating cases end in `verify()`; rejection cases build the dep as a mock with no expectation (throws on any call). AAA comments (`// arrange`, `// act`, `// assert`).

### `test/orchestrators/reset/sweep.test.ts` / `reset.test.ts`
**Analog:** `test/orchestrators/reconcile/mcp-migration.test.ts` (real temp dirs: `mkdir/readFile/rm/stat/symlink/writeFile` from `node:fs/promises`, `describe/test` from `node:test`) and `test/orchestrators/reconcile/apply.test.ts`. Hermetic home required: `withHermeticHome` (used in `test/orchestrators/marketplace/list.test.ts`, `autoupdate.test.ts`) or a temp `PI_CODING_AGENT_DIR`. Lock-held case: hold the lock with `proper-lockfile` only via the guard helpers the existing `with-state-guard` tests use; assert byte equality before/after.

### `features/plugin/reset.feature`
**Analog:** `features/plugin/apply.feature` 1-40: Background publishes a dir-source marketplace with a plugin table; scenarios use `Given a config in scope project and layer base, with these plugins:`, `When the user runs "/claude:plugin apply --scope project"`, `Then the result has these fields:` (`kind reconcile-applied-cascade`, `tally label Reconcile` -> `Reset`), `Then the result lists these plugins:`, `Then the installation record of the project scope holds these plugins:`. MCP choices: steps in `features/step_definitions/mcp-server/lifecycle.steps.ts`; saved workflow files: `features/step_definitions/workflow/storage.steps.ts` ("the saved workflows directory of the project holds these files:"). Lock held: see `features/plugin/state-lock.feature`.

### `features/step_definitions/config.steps.ts`
Existing pair to copy (60-65, 251-258):
```ts
async function scopeBytes(world, scope): Promise<ScopeBytes> {
  return { config: await readFile(path.join(world.scopeRoot(scope), "claude-plugins.json")),
           state: await recordBytes(world, scope) };
}
Then("the config and installation record bytes of the {word} scope are unchanged", async function (this: ScenarioWorld, scope: string) {
  const remembered = this.rememberedScopeBytes.get(scope);
  assert.ok(remembered !== undefined, `the ${scope} scope bytes were not remembered`);
  assert.deepStrictEqual(await scopeBytes(this, scope), remembered);
});
```
Add a config-only remember/unchanged pair covering both `claude-plugins.json` and `claude-plugins.local.json` (absent file = remembered absence), via `CONFIG_FILES` (52-55).

### `features/plugin/usage-errors.feature`
Copy the `prune` rows at 88 (unknown flag), 102 (`--local`), 135 (`Too many arguments.`) with the reset usage line.

## Shared Patterns

- **Output:** only through `notifyReconcileAppliedWithContext` / `notify` / `notifyUsageError` (`shared/notification-dispatch.ts`); one cascade per run plus apply's three trailing surfaces. No `ctx.ui.notify` elsewhere (fallow `notify-chokepoint`).
- **Lock:** `withExistingScopeLock` (`transaction/with-state-guard.ts`), `retries: 0`, not re-entrant: release before calling the apply pass. `StateLockHeldError` carries the shared lock-held message.
- **Atomic writes:** `atomicWriteJson` (`shared/atomic-json.ts`) only; containment via `ScopedLocations` getters / `assertPathInside` (`shared/path-safety.ts`).
- **Errors:** typed classes in `shared/errors.ts`, narrow by `instanceof`.
- **Imports:** builtin / external / internal / parent / sibling, then `import type` last, alphabetized, blank lines between groups; `.ts` extensions.
- **Complexity:** both `sonarjs/cognitive-complexity` 15 and fallow `maxCognitive` 15 / `maxCyclomatic` 20; split `sweep.ts` if needed.
- **Comments:** cite decision IDs (D-NBC-01, RST-0x), no phase/plan refs.

## No Analog Found

None. The removed-row merge and declared-disabled install step are new logic, but each composes existing outcome kinds (`plugin-uninstalled`, `mp-removed`, `plugin-disabled` shape at `apply.ts` ~605-640).

## Metadata

**Search scope:** `E/edge`, `E/orchestrators/{reconcile,mcp,plugin}`, `E/bridges/{mcp,agents,workflows}`, `E/shared`, `test/edge`, `test/orchestrators/reconcile`, `features/plugin`, `features/step_definitions`.
**Pattern extraction date:** 2026-12-05
