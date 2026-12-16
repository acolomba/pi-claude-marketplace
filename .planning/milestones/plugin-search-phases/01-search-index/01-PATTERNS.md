# Phase 1: Search Index - Pattern Map

**Mapped:** 2026-12-14
**Files analyzed:** 17 (3 new modules/tests pairs counted individually)
**Analogs found:** 16 / 17 (no analog: the `ignoreExports` entry)

All paths below are under `extensions/pi-claude-marketplace/` unless they start with `test/`, `.fallowrc.json`, `package*.json`, or `.planning/`. All analogs are git-tracked source.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `domain/search-index.ts` (new) | utility (pure index) | transform | `domain/manifest-cache.ts` (module header style, factory returning methods) | role-match |
| `persistence/search-index-io.ts` (new) | store (file + memory) | file-I/O + stat-stamped cache | `domain/manifest-cache.ts` (stamp, WR-01) + `shared/completion-cache.ts` (typebox envelope, file+memory, `hookDebugLog`) | role-match |
| `test/domain/search-index.test.ts` (new) | test | transform | `test/domain/manifest-cache.test.ts` | role-match |
| `test/persistence/search-index-io.test.ts` (new) | test | file-I/O | `test/shared/completion-cache.test.ts`, `test/persistence/agents-index-io.test.ts` | role-match |
| `persistence/locations.ts` (mod) | config (path bundle) | request-response | `pluginCacheFile` in the same file | exact |
| `test/persistence/locations.test.ts` (mod) | test | file-I/O | its own `pluginCacheFile` cases | exact |
| `orchestrators/marketplace/add.ts` `settleAddedMarketplace` (mod) | orchestrator | event-driven post-save | existing completion-cache `try` in same function | exact |
| `orchestrators/marketplace/update.ts` `snapshot.changed` (mod) | orchestrator | event-driven | existing `try` in same branch | exact |
| `orchestrators/marketplace/remove.ts` `runPostRemoveCleanup` (mod) | orchestrator | event-driven | existing `try` in same function | exact |
| `orchestrators/reset/reset.ts` `dropCompletionCaches` (mod) | orchestrator | batch | same function | exact |
| `orchestrators/plugin/update-flow.ts` `syncMarketplaceBySwap`/`refreshFramed`/`syncOnce` (mod) | orchestrator | request-response | same functions | exact |
| tests of the five call sites + `test/orchestrators/plugin/install-flow-cascade-context.test.ts` (mod) | test | | existing cache-drop cases | exact |
| `package.json`, `package-lock.json` (mod) | config | | `dependencies` block, lines 8-14 | exact |
| `.fallowrc.json` (mod, temporary) | config | | none in tree or history | no analog |
| `.planning/PROJECT.md` (mod) | docs | | D-NBC-13 / D-PFL-01 rows (lines 2816-2817) | exact |

## Pattern Assignments

### `domain/search-index.ts` (utility, transform)

**Analog:** `domain/manifest-cache.ts` (134 lines). `domain/manifest.ts` is the third-party-package analog (imports `typebox`, `typebox/compile`). Imports in `domain/manifest.ts:8-20`:
```ts
import { readFile } from "node:fs/promises";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";
import { InvalidMarketplaceManifestError } from "../shared/errors.ts";

import { PLUGIN_ENTRY_SCHEMA } from "./components/plugin.ts";
```
Order: builtin, external, parent (`../`), sibling, type-only last, blank line between groups, alphabetized. `import MiniSearch from "minisearch";` goes in the external group; `import type { AsPlainObject, Options } from "minisearch";` in the type group.

**Header comment style** (`domain/manifest-cache.ts:1-36`): file path line, one paragraph of rationale, `Decisions:` list citing durable IDs (`D-NN`, `CACHE-02`, `WR-01`), and a `Residual risk (accepted)` paragraph. Copy this shape and cite SIDX-01, D-PS-01, P1-DC-02, P1-DC-09. No Phase or Plan references.

**Factory returning methods** (`domain/manifest-cache.ts:75-81`):
```ts
export function createManifestCache(load: ManifestLoader): {
  load(manifestPath: string): Promise<unknown>;
} {
  const entries = new Map<string, ManifestCacheEntry>();

  return {
    async load(manifestPath: string): Promise<unknown> {
```
Same idea for the index value: an exported function returns an object literal with `candidates(terms)` (fallow does not flag methods on a returned literal; classes get `unused-class-member`). Exported functions need explicit return types; use `interface` for object types and export every interface named by an exported signature (private-type-leak).

**Differs:** pure (no `stat`, no I/O). It is the only importer of `minisearch`. Word rules (lowercase whole text, split on `/[\n\r\p{Z}\p{P}]+/u`, drop empty, endings by code points, 64-code-point cap) come from RESEARCH.md "Code Examples"; there is no repo analog for them.

**Error handling:** none thrown by the pure module except where `loadJS` throws; the loader function converts to a typed failure or returns `undefined` for "rebuild". Typed error classes live in `shared/errors.ts` (`extends Error`, set `this.name`); do not add one unless needed.

---

### `persistence/search-index-io.ts` (store, file-I/O)

**Analogs:** `domain/manifest-cache.ts` (stamp compare and WR-01 re-stat), `shared/completion-cache.ts` (typebox envelope, atomic write, `hookDebugLog`, ENOENT-silent unlink), `domain/manifest.ts:151-175` (factory plus process-wide instance).

**Imports** (`shared/completion-cache.ts:50-53`, same layer-relative style from `persistence/` becomes `../shared/...`):
```ts
import { Compile } from "typebox/compile";

import { atomicWriteJson } from "./atomic-json.ts";
import { hookDebugLog } from "./debug-log.ts";
```
Also needs `import Type from "typebox";` (as `domain/manifest.ts:10`). `persistence/` may import `domain/`, `shared/`, and sibling `state-io.ts`; it may not import `orchestrators/`.

**Envelope schema and validator** (`shared/completion-cache.ts:93,118`):
```ts
  schemaVersion: Type.Literal(8),
...
const PLUGIN_INDEX_VALIDATOR = Compile(PLUGIN_INDEX_CACHE_SCHEMA);
```
Bump comment explaining that a schemaVersion mismatch drops and rebuilds is at `completion-cache.ts:60-70`. Mirror it at the new literal (P1-DC-06).

**Stamp and WR-01 pattern** (`domain/manifest-cache.ts:81-92` and `109-124`): stat before; on stat failure the natural error propagates and nothing is cached (D-02); after the load, stat again, and keep nothing when the stamps differ (store: answer from the fresh build, write nothing):
```ts
let st: ManifestCacheStat;
try { st = await stat(manifestPath); } catch { return load(manifestPath); }
const hit = entries.get(manifestPath);
if (hit?.mtimeMs === st.mtimeMs && hit.size === st.size) { ... }
...
keyStat = await stat(manifestPath);   // WR-01: re-stat AFTER the load
```
**Differs:** the store keys its `Map` by the absolute index file path and holds `manifestPath` in the entry (Pitfall 9); a stat failure here must reject with the reader's own error, not fall through.

**Never-reject entry points** (`orchestrators/marketplace/add.ts:1385-1403`, model for `refresh` and `drop` bodies):
```ts
  try {
    await completionCache.invalidateMarketplaceNames(...);
    await completionCache.dropMarketplaceCache(await locations.pluginCacheFile(name), locations.scope, name);
  } catch (err) {
    hookDebugLog(`completion-cache invalidation after add failed: ${errorMessage(err)}`);
  }
```
The whole body of `refresh`/`drop` goes in one `try` so an `assertSafeName` failure from the getter is logged and swallowed (Pitfall 11). Where `errorMessage` is imported from is whatever `completion-cache.ts` uses; check its import block before copying.

**Atomic write:** `atomicWriteJson(filePath, value): Promise<Buffer>` (`shared/atomic-json.ts:27`), `atomicWriteText(filePath, text): Promise<void>` (`:43`). Used at `completion-cache.ts:338,350`. It indents with two spaces; RESEARCH Open Question 1 asks the operator about `atomicWriteText(path, JSON.stringify(envelope))`. Do not pick silently.

**Factory plus singleton in one file:** `domain/manifest.ts:151` is
```ts
const manifestCache = createManifestCache(loadMarketplaceManifestUncached);
```
(factory in `manifest-cache.ts`, singleton in `manifest.ts`). Single-file alternative needs the marker below.

**Accepted unused-export marker** (real examples):
- `persistence/config-merge.ts:99`:
  `// fallow-ignore-next-line unused-export -- loadMergedScopeConfig below composes it in production, and the planner and config tests build merged configs with it.`
  above `export function mergeScopeConfigs(...)` at line 100.
- `platform/git-process.ts:1228`:
  `// fallow-ignore-next-line unused-export -- NODE_GIT_PROCESS below composes it in production, and the module test composes it with a fake launcher and host.`
  above `export function createGitProcess(...)` at line 1229.
Form: marker on the line directly above the `export`, ` -- ` then a reason naming the production composer and the test use. Use this on `createSearchIndexStore` if the singleton lives in the same file.

---

### `persistence/locations.ts` (config, request-response) and `test/persistence/locations.test.ts`

**Analog:** `pluginCacheFile`.

Interface declaration (`persistence/locations.ts:201-208`):
```ts
  /**
   * D-03: returns `<cacheDir>/plugins/<marketplace>.json` after
   * `assertSafeName` + `assertPathInside` containment checks. ...
   */
  pluginCacheFile(marketplace: string): Promise<string>;
```
Implementation (`:423-432`):
```ts
    async pluginCacheFile(marketplace: string): Promise<string> {
      assertSafeName(marketplace, `pluginCacheFile marketplace name "${marketplace}"`);
      const candidate = path.join(cacheDir, "plugins", `${marketplace}.json`);
      await assertPathInside(cacheDir, candidate, `pluginCacheFile(${marketplace})`);
      return candidate;
    },
```
New `searchIndexFile` copies this with `"search"` and labels `searchIndexFile ...`. Add it to the interface and to the frozen bundle object beside `pluginCacheFile`.

**Test cases to extend** (`test/persistence/locations.test.ts`):
- line 51: `"pluginCacheFile",` in the `as const` list of method names that the bundle checks (add `"searchIndexFile"` here; this list drives a bundle-shape test).
- lines 420-432: symlinked intermediate-directory case table, entry shape `{ title, parentFor, linkSegments, childSegments, invoke, label }`. Add an entry with `linkSegments: ["search"]`, `childSegments: ["search", "market.json"]`.
- lines 594-610: unsafe-name table, entry shape `{ title, safeName, unsafeName, invoke, expectedSafePath, expectedErrorName, expectedErrorMessage }`; the message reads `pluginCacheFile marketplace name "${name}" "${name}" must not contain path separators.` so the new message reads `searchIndexFile marketplace name ...`.

---

### Call sites (orchestrators)

Each call goes after the existing completion-cache step, uses the store's never-reject entry, and needs no new `try`. Shown lines are the insertion anchors.

1. `orchestrators/marketplace/add.ts:1375-1403` `settleAddedMarketplace(args: {locations, name, completionCache, gitOps?})`: the cache `try` ends at line 1403 (`hookDebugLog(...completion-cache invalidation after add failed...)`). Add `await searchIndexStore.refresh(locations, name);` after it. `settleAddedMarketplaces` (`orchestrators/plugin/install-flow-cascade-context.ts:269-279`) already calls `seam.settle({ locations, name: marketplace, completionCache })`, so the install route needs no source change.
2. `orchestrators/marketplace/update.ts:1011-1027` inside `if (snapshot.changed) { try { await args.completionCache.dropMarketplaceCache(await locations.pluginCacheFile(name), scope, name); } catch (err) { hookDebugLog(`post-update cache drop failed: ...`) } }`. Add `await searchIndexStore.refresh(locations, name);` after the `try`, still inside the `if`.
3. `orchestrators/marketplace/remove.ts:1202-1220` `runPostRemoveCleanup`: after the cache `try` (`hookDebugLog("post-remove cache invalidation failed: ...")`), add `await searchIndexStore.drop(locations, name);`.
4. `orchestrators/reset/reset.ts:200-214` `dropCompletionCaches` (not wrapped in `try`): inside the loop, after `completionCache.dropMarketplaceCache(pluginCachePath, scope, name)`, add `await searchIndexStore.drop(locations, name);` with the same `// eslint-disable-next-line no-await-in-loop -- each cache drop follows the sweep that removed its files` comment the two neighbors carry (`no-await-in-loop` is an error here, every site needs a reasoned disable).
5. `orchestrators/plugin/update-flow.ts`: `syncMarketplaceBySwap` (`:279-315`) ends with `logKeptSync(mpName, swapped);` and returns `Promise<void>`; `refreshFramed` (`:224-239`) returns `Promise<void>` from `withExistingScopeLock(locations, () => refresh())`; `syncOnce` (`:346`) loads state, then reaches the sync. Change `syncMarketplaceBySwap` to return `swapped.kind === "replaced"` (kinds `current | replaced | kept-stale | kept-in-use`, `clone-swap.ts:156-160`), pass it through `refreshFramed`, and call `await searchIndexStore.refresh(locations, mpName)` in `syncOnce` after the lock is released. Trace callers of `refreshFramed` and `syncMarketplaceBySwap` first (project rule: trace callers before modifying a function). `update-flow.ts` is already in `NETWORK_SEAMS`, and `persistence/` is outside BLOCK F, so no lint exemption is needed.

**Network seam rule:** `orchestrators/marketplace/{add,update,remove}.ts` and `reset.ts`: `remove.ts` and `reset/` are not in `NETWORK_SEAMS`; importing `persistence/search-index-io.ts` is fine because it names no git surface.

### Existing test cases to sit beside (cache-drop assertions)

- `test/orchestrators/marketplace/add.test.ts:296-308`: a recording `CompletionCache` wrapper (`record({ kind: "plugins", cachePath, scope, marketplace })` then delegates); the add test asserts the recorded invalidations.
- `test/orchestrators/marketplace/update.test.ts:2698` (also 5126, 5529, 6281): `const completionCache = createCompletionCache(); const drop = testContext.mock.method(completionCache, "dropMarketplaceCache");` then runs `updateMarketplace({ completionCache, ctx, run, name, scope: "project", cwd, gitOps })` and asserts `drop` call counts (changed vs unchanged vs failed).
- `test/orchestrators/marketplace/remove.test.ts:97-106, 383-418, 534-550`: `recordingCompletionCache(invalidations)` and a variant that makes the drop throw (`failedInvalidations`, ~line 1190), proving the cleanup is swallowed.
- `test/orchestrators/reset/reset.test.ts:183-200`: harness `completionCache` stub with `dropMarketplaceCache: (pluginCachePath, scope, marketplace) => { log.push(`cache drop ${pluginCachePath} ${scope} ${marketplace}`); return Promise.resolve(); }`. Reset tests assert on this `log`; the index drop is a file effect, so assert on the temp scope's `cache/search/<name>.json` instead, or log through whatever the store seam exposes.
- `test/orchestrators/plugin/update-flow.test.ts:2535`: `createCaseDir("update-sync-replaced-log-")` is the existing `replaced` sync case; add the index-file assertion there. `withHermeticHome` is also used in this file; defined at `test/orchestrators/plugin/install-flow-fixture.ts:121` (`withHermeticHome<T>(fn: (owner: InstallTestOwner) => Promise<T>)`, wraps `withHermeticEnvironment("install-", ...)`).
- `test/orchestrators/plugin/install-flow-cascade-context.test.ts:375-395`: the settle seam test:
```ts
  const seam: MarketplaceAddSeam = {
    ...DEFAULT_MARKETPLACE_ADD,
    settle: ({ name }) => { settled.push(name); return Promise.resolve(); },
  };
  const locations = locationsFor("project", "/project");
  await settleAddedMarketplaces([...], seam, locations, createCompletionCache());
  assert.deepStrictEqual(settled, ["first", "second"]);
```
This fakes `settle`, so it proves only the loop. To prove the install route reaches the index, add a case that uses `DEFAULT_MARKETPLACE_ADD.settle` (real `settleAddedMarketplace`) over a hermetic scope and checks the index file.

Because the process-wide store holds memory across tests, call-site tests must use their own temp scope and assert on files (RESEARCH Pitfall 9).

---

### `test/domain/search-index.test.ts` and `test/persistence/search-index-io.test.ts`

**Analog:** `test/domain/manifest-cache.test.ts` (imports at lines 1-11, temp dir helper at 13-24, case at 26-45) and `test/shared/completion-cache.test.ts` (imports 1-13).

Imports and temp-dir pattern (`test/domain/manifest-cache.test.ts:1-24`):
```ts
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { createManifestCache, type ManifestLoader } from "../../extensions/pi-claude-marketplace/domain/manifest-cache.ts";

async function createManifestFile(t: TestContext, contents = "{}") {
  const directory = await mkdtemp(path.join(tmpdir(), "manifest-cache-"));
  t.after(async () => { await rm(directory, { force: true, recursive: true }); });
  ...
}
```
Case shape: title is a behavior sentence; `// arrange`, `// act`, `// assert` comments; `t.mock.fn<ManifestLoader>(...)` for counting; new store per case (`createManifestCache(load)`) for a cold start. Use the same for the store: `createSearchIndexStore(...)` per case; two stores over one temp directory model two Pi processes. Rewriting the catalog with a changed stamp uses `utimes` (imported in that test file) to force a new mtime.

**Failing writes / corrupt files:** `test/shared/completion-cache.test.ts` imports `chmod, unlink, writeFile` and writes exact file bytes into a temp `directory` before calling the cache; use `chmod` on the directory for the failed-save case and `writeFile` of garbage or a wrong `schemaVersion` for the rebuild case. Look at the `chmod` cases in that file (grep `chmod`) to copy the platform guard.

**Hermetic home:** the unit test run is wrapped by `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <file>`, which isolates the Pi home. For tests that touch the user scope without a temp scope root, use `withHermeticHome` (`test/orchestrators/plugin/install-flow-fixture.ts:121`) or build `locationsFor("project", <tempDir>)` as the cascade-context test does. Never use the real `~/.pi/agent`.

**Source-test pairing:** one test file per source file at the mirrored path (`test/domain/search-index.test.ts`, `test/persistence/search-index-io.test.ts`); `npm run test:coverage:direct -- <source>` must be 100% lines, functions, and branches per pair.

**Contract test:** no analog; RESEARCH "Validation Architecture" lists the fixture rows (one letter, punctuation only, hyphen, phrase with spaces, mixed case, non-ASCII, emoji, term inside a word, 65+ code-point word) and the plain-scan oracle that must not use production serializers.

---

### `package.json`, `package-lock.json`

**Analog:** `package.json:8-14`:
```json
  "dependencies": {
    "acorn": "^8.16.0",
    "proper-lockfile": "^4.1.2",
    "semver": "^7.8.5",
    "strip-json-comments": "^5.0.3",
    "write-file-atomic": "^8.0.0"
  },
```
Insert `"minisearch": "^7.2.0",` alphabetically between `"acorn"` and `"proper-lockfile"`. Keep caret ranges. Run `npm install --save --ignore-scripts minisearch@^7.2.0` (the executor, not this mapping). Verify the lock diff changes only the `node_modules/minisearch` entry and the root `dependencies` list, and that `integrity` equals `sha512-dqT2XBYUOZOiC5t2HRnwADjhNS2cecp9u+TJRiJ1Qp/f5qjkeT5APcGPjHw+bz89Ms8Jp+cG4AlE+QZ/QnDglg==` (RESEARCH). Staging either file makes `check:commit` run every source-test pair.

---

### `.fallowrc.json` (temporary `entry` and `ignoreExports`)

**No analog:** `.fallowrc.json` has no `ignoreExports` key today (`grep` empty), and `git log --all -p -S'ignoreExports' -- .fallowrc.json` shows no past `"ignoreExports"` line in the file. The only specification is `.planning/codebase/CONVENTIONS.md` ("Frozen exports a later phase consumes"): the module becomes an `entry` and each export is named in a per-file entry `{ "file": ..., "exports": [...] }`. Today's `entry` is
```json
  "entry": ["extensions/pi-claude-marketplace/index.ts"],
```
(line 2). RESEARCH Pitfall 8: the repo sets `"includeEntryExports": true`, so `entry` alone does not hide exports; the `ignoreExports` list is needed too. Verify the exact key placement against `node_modules/.bin/fallow` config schema (`fallow://schema/config`) before writing it; do not guess the nesting. Prefer landing the dependency, domain module, store, and one production call site in a single commit chain order that never leaves dead code, and use this entry only if a commit would otherwise fail `fallow dead-code`; the last plan removes it.

---

### `.planning/PROJECT.md` (D-PS-01 row)

**Analog:** the rows at lines 2816 (D-NBC-13) and 2817 (D-PFL-01) of the Key Decisions table; new row goes after 2817, before the blank line and `## Evolution`. Format: `| **D-ID (milestone, context, decision date; reversibility): title**: what | why | -- Locked (...) |`. The trailing `_Last updated: ..._` lines end near line 3164 (`_Last updated: 2026-12-13 when the plugin-search milestone started._`); add one in that style. Prefix `gsd-tools windows append --description` with `[plugin-search]` if recording a window (AGENTS.md).

## Shared Patterns

### Never-reject post-commit cache step
**Source:** `orchestrators/marketplace/add.ts:1385-1403`, `update.ts:1011-1027`, `remove.ts:1214-1220`
**Apply to:** `refresh` and `drop` of the store (so call sites add no `try`).
One `try` around the whole body, `catch (err) { hookDebugLog(`...: ${errorMessage(err)}`); }`. Comments explain that the durable state save already succeeded and a second notify would double severity routing. No `console.*`, no `ctx.ui.notify` (fallow rule pack).

### Path containment (NFR-10)
**Source:** `persistence/locations.ts:423-432`. `assertSafeName` plus `assertPathInside(cacheDir, candidate, label)`. Store never builds an index path by hand.

### Atomic write (NFR-1)
**Source:** `shared/atomic-json.ts:27,43`. Never import `write-file-atomic` elsewhere (fallow `write-file-atomic-chokepoint`).

### Typebox envelope validation
**Source:** `shared/completion-cache.ts:93,118` and `domain/manifest.ts:8-12`. `Type.Literal(N)` schemaVersion, `Compile(schema)` once at module level, `.Check` before use; mismatch means rebuild.

### Layering
`domain/` imports `shared/` only (may import npm packages: `semver`, `acorn`, `strip-json-comments`). `persistence/` may import `domain/`, `shared/`, `platform/pi-api.ts`. `.fallowrc.json` `boundaries` zones enforce it. `orchestrators/` may import `persistence/`.

### Complexity and style
ESLint `sonarjs/cognitive-complexity` 15 plus fallow `maxCognitive` 15 / `maxCyclomatic` 20, both must pass; `curly: all`; blank line after each block-like statement; explicit return types on exports; comments cite durable IDs, never Phase/Plan numbers; no comment on trivial code.

## No Analog Found

| File | Role | Reason |
|---|---|---|
| `.fallowrc.json` `ignoreExports` entry | config | The key exists nowhere in the tree or in git history of this file; use the CONVENTIONS.md description and the fallow config schema. |
| MiniSearch word rules and query | utility | No existing full-text index; use RESEARCH.md "Code Examples". |

## Metadata

**Analog search scope:** `domain/`, `persistence/`, `shared/`, `orchestrators/{marketplace,plugin,reset}/`, `test/{domain,persistence,shared,orchestrators}`, `.fallowrc.json`, `package.json`, `.planning/PROJECT.md`.
**Pattern extraction date:** 2026-12-14
