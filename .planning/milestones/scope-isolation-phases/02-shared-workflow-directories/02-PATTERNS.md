# Phase 2: Shared Workflow Directories - Pattern Map

**Mapped:** 2026-12-18
**Files analyzed:** 22 (new + modified, from 02-CONTEXT.md and 02-RESEARCH.md "Recommended layout" and "Integration points")
**Analogs found:** 22 / 22 (paths are relative to `extensions/pi-claude-marketplace/` unless they start with `test/`, `features/`, `docs/`, or `schema/`; all analogs are git-tracked)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `persistence/workflow-dirs.ts` (NEW) | utility (relation probe) | request-response, read-only fs | `persistence/scope-roots.ts` | exact |
| `platform/directory-identity.ts` (MOD: optional shared `relationOfIdentities`) | utility | transform | private `relationOf` in `persistence/scope-roots.ts:30-40` | exact |
| `orchestrators/workflow-claims.ts` (NEW) | service (cross-scope read + policy) | file-I/O read | `orchestrators/scope-roots.ts` (probe helpers) + `persistence/state-io.ts` `loadState` | role-match |
| `bridges/workflows/publish.ts` (NEW, optional leaf) | utility | file-I/O | commit loop in `bridges/workflows/stage.ts:435-475` | role-match |
| `bridges/workflows/stage.ts` (MOD) | bridge | file-I/O | itself (commit + rollback loop) | exact |
| `bridges/workflows/unstage.ts` (MOD: `keep`, `keptNames`) | bridge | file-I/O | itself `unstagePluginWorkflows` 64-128 | exact |
| `bridges/workflows/types.ts` (MOD) | model | - | itself | exact |
| `shared/errors-bridges.ts` (MOD `WorkflowTargetOccupiedError`) | model (error) | - | itself 250-263 | exact |
| `shared/errors.ts` (NEW `WorkflowFolderSharedError`, `WorkflowDirsChangedError`) | model (error) | - | `ScopeRootsChangedError` `shared/errors.ts:1838-1847` | exact |
| `orchestrators/plugin/install-outcome.ts` (MOD gate) | orchestrator | request-response | `assertNoCrossPluginConflicts` call site (~1207) | exact |
| `orchestrators/plugin/update-swap.ts` (MOD gate, filter) | orchestrator | request-response | `assertNamesFree` (1491/1511), `prepareUpdateHandles` 450-461 | exact |
| `orchestrators/marketplace/shared.ts` (MOD `cascadeUnstagePlugin` `workflowKeep?`) | orchestrator | CRUD (delete) | itself 524-640 | exact |
| `orchestrators/reset/sweep.ts`, `sweep-removals.ts` (MOD) | orchestrator | batch delete | `recheckScopeRoots` `sweep.ts:219-228`; `removeRecordedWorkflows` `sweep-removals.ts:41-57` | exact |
| `orchestrators/reconcile/load.ts` (MOD option + warning) | orchestrator | event-driven | `scopeRoots` option + `scope-roots-shared` warning in `createLoadReconcile` (~348-367) | exact |
| `orchestrators/plugin/info.ts` (MOD note) | orchestrator | request-response | `advisoryFields(...)` notes (~2004/2270) | exact |
| `index.ts` (MOD compute relation) | entry | event-driven | `loadScopeRoots` (~102, ~329) | exact |
| `shared/notification-{types,resolve,grammar,json,wire,dispatch}.ts`, `notify-reasons.ts` (MOD new kinds/reason) | shared vocabulary | transform | `scope-roots-refused`/`scope-roots-shared` arms (types ~1750-1772, grammar `scopeRootsSharedText` ~1519 + `SCOPE_ROOTS_WAY_OUT`, dispatch `notifyScopeRootsShared` ~398) | exact |
| `orchestrators/plugin/install.messaging.ts` + update/enable/apply/reinstall classifiers (MOD) | messaging | transform | `runtimeFailureReasons` `StateLockHeldError -> "lock held"` (~163-172) | exact |
| `schema/claude-plugin.schema.json`, `docs/json-output.md`, `docs/output-catalog.md` | config/docs | - | the Phase 1 scope-roots entries | exact |
| `features/lib/pi-rpc.ts`, `features/support/world.ts` (MOD: variable-unset sandbox) | test harness | - | `resolveRpcSandbox` (300-336), `rpcChildEnvironment` (~370), `usePiAtHome()` (world.ts 1059-1066) | exact |
| `test/persistence/workflow-dirs.test.ts` (NEW) | test | - | `test/persistence/scope-roots.test.ts` | exact |
| `features/workflow/shared-folder*.feature` (NEW) + steps | test (cucumber) | - | `features/plugin/shared-scope-roots*.feature`; `features/workflow/collisions.feature`, `lifecycle.feature`, `storage.feature` | exact |

## Pattern Assignments

### `persistence/workflow-dirs.ts` (NEW) — copy `persistence/scope-roots.ts` whole

Header comment, imports and signature (scope-roots.ts lines 1-63):
```ts
import path from "node:path";

import { directoryIdentity, sameDirectory } from "../platform/directory-identity.ts";
import { errorMessage } from "../shared/errors.ts";

import { locationsFor } from "./locations.ts";

import type { DirectoryIdentity } from "../platform/directory-identity.ts";

export type ScopeRootsRelation =
  | { readonly kind: "distinct" }
  | { readonly kind: "shared" }
  | { readonly kind: "uncertain"; readonly reason: string };

export async function scopeRootsRelation(
  cwd: string,
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<ScopeRootsRelation> {
  try {
    const [user, project] = await Promise.all([
      identify(path.resolve(locationsFor("user", cwd).scopeRoot)),
      identify(path.resolve(locationsFor("project", cwd).scopeRoot)),
    ]);
    return relationOf(user, project);
  } catch (error: unknown) {
    return { kind: "uncertain", reason: errorMessage(error) };
  }
}
```
Swap `.scopeRoot` for `.workflowsSavedDir` (missing `saved/` is handled by the missing-leaf walk; two missing paths with one canonical are `same`, directory-identity.ts:97-114).

**Dupes rule:** `relationOf` (scope-roots.ts:30-40) must not be copied — fallow `dupes` fails on every clone group. Export one generic `relationOf(user, project, label)` (label replaces "scope root" in the reason) from `directory-identity.ts` or `scope-roots.ts`, and use it from both. Consider whether the relation type itself is shared (`ScopeRootsRelation` shape is identical).

### `orchestrators/workflow-claims.ts` (NEW)
- Reads the other scope's `state.json` via `loadState` (persistence/state-io.ts), read-only, no lock (saveState is atomic). Unreadable / other generation -> fail closed (throw / treat as claimed). Reset must not import this for its read: reset uses `orchestrators/reset/legacy/earlier-state.ts` `readEarlierState` (RMV-07 boundary: only `orchestrators/reset/` may import `legacy/`).
- Holder resolution must also look at this scope's own state (same-scope collision; `assertNoCrossPluginConflicts` in `orchestrators/plugin/shared.ts:1562-1580` does not cover workflows).
- Stays outside `NETWORK_SEAMS`; no `platform/git` import (BLOCK F).
- Injectable reader parameter (DI over test seams, CONVENTIONS), default = `loadState`.

### `shared/errors.ts` new errors — copy `ScopeRootsChangedError` (1838-1847)
```ts
export class ScopeRootsChangedError extends Error {
  readonly relation: "shared" | "uncertain";
  constructor(relation: "shared" | "uncertain") {
    super(
      "the project and user scopes became one store while the reset ran, so nothing was changed",
    );
    this.name = "ScopeRootsChangedError";
    this.relation = relation;
  }
}
```
`WorkflowFolderSharedError` adds readonly `workflowNames`; `WorkflowDirsChangedError` mirrors this. Doc comment cites D-SI-02 / WISO-NN. No absolute path in messages.

### `shared/errors-bridges.ts` `WorkflowTargetOccupiedError` (250-263) — current shape to change
```ts
export class WorkflowTargetOccupiedError extends Error {
  readonly targetPath: string;
  constructor(targetPath: string) {
    super(`Cannot replace workflow target with non-previous content at ${targetPath}`);
    this.name = "WorkflowTargetOccupiedError";
    this.targetPath = targetPath;
  }
}
```
Replace `targetPath` with `name` + holder (`{ scope } | "not installed by this extension"`). Callers/tests naming `targetPath`: `test/bridges/workflows/stage.test.ts`, `test/shared/errors-bridges.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`.

### `bridges/workflows/stage.ts` commit (435-475) and `publish.ts`
Current commit and rollback:
```ts
await displacePreviousTargets(prepared, displaced);
await assertTargetsUnoccupied(prepared._renamePairs);
for (const pair of prepared._renamePairs) {
  // eslint-disable-next-line no-await-in-loop -- TR-01: one rename at a time so rollback knows which landed
  await rename(pair.from, pair.to);
  completedRenames.push(pair);
}
...
for (const pair of [...completedRenames].reverse()) {
  try {
    // eslint-disable-next-line no-await-in-loop -- rollback walks completed renames in reverse
    await rename(pair.to, pair.from);
  } catch (rollbackErr) {
    stillPlaced.push({ ...pair, reason: errorMessage(rollbackErr) });
  }
}
```
Change: publish via `publishWithoutReplace(from, to, link = fs.link)` (EEXIST -> typed occupancy error; no-hard-link errnos -> today's check+rename fallback; EXDEV -> today's failure). **Rollback must `unlink(pair.to)`, not `rename(to, from)`** — rename between two links of one inode is a no-op success (RESEARCH Pitfall 1). Displacement restore `rename(move.to, move.from)` (~473) stays. Keep the `no-await-in-loop` reasoned disables. `fs.link`/`unlink` are not rule-pack banned.

### `bridges/workflows/unstage.ts` (64-128)
Inside the loop over `input.previousWorkflowNames`, before `workflowArtifactPath`: `if (input.keep?.has(name)) { kept.push(name); continue; }`. Return `keptNames: Object.freeze(kept)` beside `removedNames`. Preserve the PI-14 deferred `refusal ??=` and WLIF-03 accumulate pattern unchanged.

### `orchestrators/marketplace/shared.ts` `cascadeUnstagePlugin` (524-640, workflows slot 602-617)
Optional trailing `workflowKeep?: ReadonlySet<string>`, passed to `unstagePluginWorkflows({ ..., keep })`. Existing callers stay valid (uninstall.ts:1467, enable-disable.ts:981/1833, install-cascade.ts:1379 undo passes nothing, marketplace/remove.ts:1291, prune.ts:215/314, operations.ts:84).

### `orchestrators/plugin/install-outcome.ts`
Gate after `generatedNames = await discoverGeneratedNames(plugin, installable)` (~1193), beside `assertNoCrossPluginConflicts` (~1207), before any bridge phase (NFR-3). Same check in `previewInstall` (971-1006). Recheck at the top of `runInstallLedgerBody` (under the lock). `workflowsPhase` (1537-1590): pass `previousWorkflowNames` filtered by other-scope claims so a foreign name reaches `assertTargetsUnoccupied` (WISO-03). Undo (1591-1625) unchanged.

### `orchestrators/plugin/update-swap.ts`
`assertNamesFree`/`assertUpdateNamesFree` (1491, 1511): add `cwd` to the `Pick<...>` (`ThreePhaseArgsBase` 223-297 holds it), apply the install gate. `prepareUpdateHandles` (450-461): filter `record.resources.workflows` by claims. Recheck in `markUpdateInProgress`.

### `orchestrators/reset/sweep.ts` / `sweep-removals.ts` — copy `recheckScopeRoots` (sweep.ts:219-228)
```ts
async function recheckScopeRoots(cwd: string, relate: RelateScopeRoots): Promise<void> {
  const relation = await relate(cwd);
  if (relation.kind !== "distinct") {
    throw new ScopeRootsChangedError(relation.kind);
  }
}
```
For workflows reset does not refuse: under the lock, compute the relation and, when not distinct, the keep set from the other scope via `readEarlierState`; pass to `removeRecordedWorkflows(locations, names, keep)` (sweep-removals.ts:41-57). Each sweep reads the other scope's claims at its own start (Pitfall: never compute once for both). Injected `relate` parameter like `RelateScopeRoots`.

### `orchestrators/reconcile/load.ts`, `index.ts`, `orchestrators/plugin/info.ts`
- Copy how `scopeRoots: ScopeRootsRelation` is a required `LoadReconcileOptions` field and is computed once in `index.ts` per `resources_discover` (~102/329) with a throw-as-uncertain wrapper; add `workflowDirs`.
- Load warning only for a project record with placed workflows while not distinct; a refused warning is debug-logged and the load continues (NFR-2), as the `scope-roots-shared` warning does.
- `info`: append one sentence to the installed row's `notes` (`advisoryFields`, ~2004/2270) — use the existing free-text notes channel, not a new kind (research discretion answer). Network-free.

### Notification vocabulary — copy the Phase 1 scope-roots arms
Touch list (RESEARCH lines 413-424): append to the tail of `Reason` in `notification-types.ts` (order is the OUT-08 contract), group in `notify-reasons.ts`, wire map in `notification-wire.ts`; for a raw kind: surface type beside `ScopeRootsSharedSurface`, `notification-resolve.ts`, text builder beside `scopeRootsSharedText` plus a `WORKFLOW_FOLDER_WAY_OUT` constant like `SCOPE_ROOTS_WAY_OUT` (never mentions `PI_CODING_AGENT_DIR`; folders named in words), `notification-json.ts`, `isRawOutcome` + `notifyWorkflowFolderShared` beside `notifyScopeRootsShared` in `notification-dispatch.ts`. Keep `formatRawSurface` under cyclomatic 20 with a discriminating guard as Phase 1 did. Update schema, docs, and the architecture tests (`compat-01-no-expansion`, `notify-closed-set-locks`, `catalog-uat/*` + new fixture `fixtures/workflow-folder.ts`, `json-output-docs`, `wire-schema`) and counts.

### Harness: `features/lib/pi-rpc.ts`, `features/support/world.ts`
Add `RpcSandbox` flag (e.g. `agentDirVariable?: "unset"`); `resolveRpcSandbox` (300-336) must copy it into its return; `rpcChildEnvironment` (~370) omits `PI_CODING_AGENT_DIR` when set. New world method beside `usePiAtHome()` (1059-1066) and a step "pi runs in the home folder with the variable unset". Add a case to `test/architecture/pi-rpc-sandbox.test.ts`. Without this a scenario cannot fail without the change (Pitfall).

### Tests
- `test/persistence/workflow-dirs.test.ts`: mirror `test/persistence/scope-roots.test.ts` (injected `identify`, real tmp dirs; run via `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`). Cases: same path, missing `saved/`, linked `.pi`, linked `.pi/workflows`, dangling link -> uncertain, distinct with variable set.
- Cucumber: structure after `features/plugin/shared-scope-roots*.feature`; reuse `features/lib/workflow-files.ts` and `features/lib/companions.ts`; assert bytes and both `state.json` records after each step; include distinct-directory controls.
- Every new source file needs its paired test (100% direct coverage, source/test pairing gate).

## Shared Patterns

- **Never-throwing relation, fail closed:** `persistence/scope-roots.ts`; every caller treats `uncertain` like `shared`.
- **Recheck under the lock:** `recheckScopeRoots` in `orchestrators/reset/sweep.ts`.
- **Typed errors:** `extends Error`, `this.name`, readonly structured fields, doc comment with D-SI-02 / WISO IDs; narrow by `instanceof`.
- **Output:** only through `shared/notification-dispatch.ts` (IL-2); orchestrators stamp reasons, grammar is a dumb renderer.
- **DI:** pass `identify`, `relate`, state reader, `link` as defaulted parameters; no `_setXForTest`.
- **Loops with await:** reasoned `eslint-disable-next-line no-await-in-loop -- <reason>`.
- **Boundaries:** reset-only `legacy/` import (RMV-07); new orchestrator modules outside `NETWORK_SEAMS`; no cross-bridge imports.

## No Analog Found

| File | Reason |
|---|---|
| none fully | `publishWithoutReplace` (hard-link publish with errno fallback) has no in-repo precedent for `fs.link`; use RESEARCH Pattern 4 code and its `[ASSUMED]` errno list |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{persistence,platform,orchestrators,bridges/workflows,shared}`, `features/`, `test/persistence/`
**Files scanned:** ~12 read directly; line refs otherwise taken from 02-RESEARCH.md (verified there this session)
**Pattern extraction date:** 2026-12-18
