# Phase 1: Search Index - Research

**Researched:** 2026-12-14
**Domain:** an on-disk and in-memory search index (MiniSearch 7.2.0) for marketplace catalogs, kept current by the marketplace lifecycle code
**Confidence:** HIGH for the route map, the MiniSearch behavior, and the gates. MEDIUM for how Pi's loader resolves the new dependency at run time.

## Summary

The phase adds one npm dependency (MiniSearch 7.2.0), two new modules (`domain/search-index.ts` and `persistence/search-index-io.ts`), one new `ScopedLocations` getter, and calls into the store from a few places in the marketplace code. The locked design in CONTEXT.md holds up against the package source and the repository. Research found four points that the plan must handle on purpose:

1. **One route is not covered by the four anchor places in CONTEXT.md.** The marketplace sync of `plugin update` (PUP-2, `syncMarketplaceBySwap` in `orchestrators/plugin/update-flow.ts`) replaces a github or url catalog by re-clone and swap. It calls neither `settleAddedMarketplace` nor the `snapshot.changed` branch of `marketplace update`. It needs its own call. Every other route (install that adds a marketplace, `apply`, autoapply, `import`, bootstrap, reset's rebuild, the hosted catalog refresh, and the background autoupdate) reaches one of the four anchors. See the route map below.
2. **MiniSearch has three behaviors that break the contract if the code does not handle them.** (a) An empty query, or a query whose words were all dropped, returns zero results, not all documents. (b) The default splitter gives empty strings at the start and end of a text, and MiniSearch indexes the empty string when `processTerm` returns it in an array. (c) The default `combineWith` is `OR`. The code must return every position itself when no word is left, drop empty tokens, and set `combineWith: "AND"`.
3. **`atomicWriteJson` pretty-prints with two spaces.** The file is about three times larger than the size that CONTEXT.md measured: 1.47 MB instead of 0.46 MB at 300 plugins, and 17.8 MB instead of 6.6 MB at 5,000. CONTEXT.md locks `atomicWriteJson`. `atomicWriteText(path, JSON.stringify(envelope))` is the same atomic writer without the indentation. This is an open question for the operator. The plan should not change it silently.
4. **Fallow runs on every commit, and it fails on an unused file, export, or dependency.** The dependency, the domain module, the store, and a production call site are a chain. A commit that lands only the start of the chain fails `fallow dead-code`, unless `.fallowrc.json` temporarily makes the new module an `entry` and lists its exports under `ignoreExports`. The last plan removes those temporary lines.

**Primary recommendation:** Build the index as CONTEXT.md describes, with these points: every word as a suffix list (2 to 64 code points), a set of "always candidate" positions for longer words, and a query that is a combination object with `combineWith: "AND"`, `prefix: true`, and identity `tokenize` and `processTerm`. Give the store two eager entries that never reject, `refresh(locations, marketplace)` and `drop(locations, marketplace)`. Each reads what it needs itself, so a call site is one line. Call them from the four anchors and from the PUP-2 sync when the swap result is `replaced`.

## Architectural Responsibility Map

This project has no browser, server, or database tiers. It is a Pi extension with fixed layers. The map uses those layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Build, save, load, and query a MiniSearch index (pure) | `domain/` (`domain/search-index.ts`) | -- | Pure work on values. `domain/` already imports npm packages (`semver`, `acorn`, `strip-json-comments`). This is the one `minisearch` importer. |
| Index file path for a scope and marketplace | `persistence/locations.ts` | `domain/name.ts` (`assertSafeName`), `shared/path-safety.ts` | `ScopedLocations` is the single source of every writable path (NFR-10). |
| File and memory store, stamp check, rebuild, drop | `persistence/` (`persistence/search-index-io.ts`) | `domain/manifest.ts` (catalog read), `shared/atomic-json.ts`, `shared/debug-log.ts` | `persistence/` may import `domain/`, so no rebuild callback is needed (P1-DC-05). |
| Keeping the index current after add, update, remove, reset, and the PUP-2 sync | `orchestrators/` | -- | The lifecycle code already owns the post-commit cache steps. |
| Reporting an unreadable catalog | Phase 2 (`search` command) | -- | Out of scope. The store throws the reader's own error from its query entry. |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `minisearch` | 7.2.0 (range `^7.2.0`) | In-memory full-text index with prefix search and JSON save and load | Locked by D-PS-01. MIT, no dependencies, ESM and CJS builds with types. [VERIFIED: npm registry, `npm view minisearch`] |

### Supporting (already in the repository)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `typebox` (peer, aliased by Pi) | Pi's copy | Compiled schema for the index file envelope | Validating the file before `loadJS`, as `shared/completion-cache.ts` does. [VERIFIED: Pi loader aliases `typebox`, `node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/loader.js:43-89`] |
| `write-file-atomic` (through `shared/atomic-json.ts`) | 8.0.0 | Atomic writes (NFR-1) | Every index file write. [VERIFIED: `node_modules/write-file-atomic/package.json:3` `"version": "8.0.0"`] |

### Alternatives Considered
None. D-PS-01 locks the library.

**Installation (the executor runs this, not the researcher):**
```bash
npm install --save --ignore-scripts minisearch@^7.2.0
```
After it runs, check that `package.json` has `"minisearch": "^7.2.0"` under `dependencies` and that `git diff package-lock.json` changes only the `node_modules/minisearch` entry and the root `dependencies` list. A past npm version rewrote one unrelated bin path in the lockfile. [ASSUMED: from the operator's memory note "package-lock.json npm-install drift"]

**Version verification (run on 2026-12-14):** `npm view minisearch version` gives `7.2.0`. The `latest` dist-tag is `7.2.0`. It was published on 2025-09-16T12:42:12.453Z. [VERIFIED: npm registry]

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| minisearch | npm | package created 2018-09-17; 7.2.0 published 2025-09-16 | 7,583,488 per week | github.com/lucaong/minisearch | [OK] | Approved |

Facts from `npm view` and the legitimacy check on 2026-12-14 [VERIFIED: npm registry; `gsd-tools query package-legitimacy check --ecosystem npm minisearch` returned `OK`]:
- License MIT. `dependencies` is `{}`.
- No `preinstall`, `install`, or `postinstall` script. The only lifecycle script is `prepublishOnly`, which does not run on install.
- Publisher and sole maintainer: `lucaong`. Repository: `https://github.com/lucaong/minisearch.git`. `gitHead` is null.
- `dist.signatures` is present (the npm registry signature). `dist.attestations` is absent, so the release has **no npm provenance attestation**. CONTEXT.md asked for this check. The result is a fact to record in the D-PS-01 row, not a blocker.
- Integrity for the lockfile: `sha512-dqT2XBYUOZOiC5t2HRnwADjhNS2cecp9u+TJRiJ1Qp/f5qjkeT5APcGPjHw+bz89Ms8Jp+cG4AlE+QZ/QnDglg==`. shasum `3dc30e41e9464b3836553b6d969b656614f8f359`. 37 files, 826,513 bytes unpacked. After `npm install`, the `integrity` field of `node_modules/minisearch` in `package-lock.json` must equal this value.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P1-DC-NN`).

#### Library and dependency
- **D-PS-01:** MiniSearch is the search library. `package.json` gains `"minisearch": "^7.2.0"` under `dependencies`, a caret range like the other dependencies, and `package-lock.json` pins it. This phase adds the D-PS-01 row to Key Decisions in `.planning/PROJECT.md` (this milestone's prefix is `D-PS-`). The operator decided on 2026-12-13 to use an established TypeScript library; the brief proposed MiniSearch 7.2.0. Registry facts on 2026-12-13: MIT, no dependencies, no install script, ESM and CJS builds with types. The researcher checks who publishes it and whether it has provenance, and records the lockfile integrity. — **Reversibility:** reversible until a release ships it (P1-DC-01, P1-DC-03).
- Exactly one module imports `minisearch`. No fallow rule-pack rule is added for it: `semver` and `acorn` have none either (P1-DC-11).

#### What the index is for
- The index is a candidate filter, not a ranker (P1-DC-02). For a list of terms it returns every plugin that can match, and it may return some that do not. Phase 2 checks each candidate against the text and ranks it by fixed classes. Measured on 2026-12-13: MiniSearch score boosts do not keep "name beats description" inside one index, and scores from two indexes of different sizes do not compare, so a score cannot carry RANK-01 to RANK-03.
- **The contract:** a term is any string, and it may hold spaces or punctuation (Phase 2 passes a quoted phrase as one term). For any list of terms, the candidates include every plugin whose lowercased name or lowercased description contains each lowercased term as a substring. A unit test proves this against a plain scan on a fixture with the hard cases: one-letter terms, terms of punctuation only, hyphenated terms, phrases with spaces, mixed case, non-ASCII letters, a term inside a longer word, and a word longer than 64 characters.
- Each candidate carries its scope, its marketplace, the plugin name as the catalog spells it, and the description as the catalog spells it (absent when the entry has none). Phase 2 needs nothing else to check a term, so it reads no catalog for the check.
- The index reads a plugin's name and description from its catalog entry only, through `loadMarketplaceManifest` (the one manifest seam). It never reads `tags`, `keywords`, or a plugin's own `plugin.json` (SIDX-01, SPD-01, P1-DC-04).

#### Index layout
- Two indexed fields, `name` and `description`. Text is lowercased, then split with MiniSearch's default word splitter. At index time each word is stored with all of its endings of 2 or more characters, so a word-prefix query finds a term inside a word. At query time a word is used as typed, lowercased, with prefix matching, and a plugin must hold every word (in either field).
- A query word shorter than 2 characters is not sent to the index. When no word is left (a term of punctuation only, or one letter), every plugin of that index is a candidate.
- A word longer than 64 characters is stored whole, without its endings, so a hostile catalog cannot make the index grow with the square of a word's length. A plugin that holds such a word is always a candidate, which keeps the contract (P1-DC-09).
- The brief's spike used four fields and score boosts. This layout replaces it, because scores are not used.

#### File and format stamp
- Path: `<extensionRoot>/cache/search/<marketplace>.json`, from a new `ScopedLocations` getter (the planner names it; `searchIndexFile` is the suggestion) that runs `assertSafeName` and `assertPathInside` like `pluginCacheFile` (NFR-10). `cacheDir` already means "can be deleted at any time and is rebuilt".
- Content: `schemaVersion: 1`, the catalog's stamp (`size` and `mtimeMs` of the record's `manifestPath`), the list of names and descriptions in catalog order, and the saved MiniSearch index, whose document ids are positions in that list. A compiled typebox schema validates the envelope; `MiniSearch.loadJS` runs in a `try`.
- A saved MiniSearch 7.2.0 index holds only its own `serializationVersion` (2), and `loadJS` throws on another value. It does not hold the field list or the word rules, and it loads without error under different options (checked 2026-12-13). So any change to the fields, the word rules, or the envelope raises `schemaVersion`; a comment at the literal says so (P1-DC-06).
- Writes go through `atomicWriteJson` (NFR-1). No state lock is taken: the file is a cache, the write is atomic, and the last writer wins, as for the completion cache.
- `STATE_SCHEMA_VERSION` does not change. The index rebuilds itself, so no scope needs `reset` (P1-DC-10).

#### Staying current
- One operation brings an index up to date and returns it (SIDX-04, SIDX-05). In order: read the catalog's size and modification time; use the memory copy when its stamp is equal; else use the file when it validates, its stamp is equal, and it loads; else rebuild from the catalog, save the file, and keep the copy in memory.
- The stamp must describe the bytes that were indexed. Follow the WR-01 rule of `domain/manifest-cache.ts`: read the catalog's stat again after the load, and when the two differ, answer from the fresh build and keep nothing.
- A missing, unreadable, corrupt, or older-format index file is never an error: it is rebuilt. A save that fails (read-only disk, no space) goes to the debug log, and the query still answers from memory (P1-DC-08).
- A memory copy with an equal stamp is used without a look at the file. If someone deletes the index file while Pi runs, Pi writes it again when the catalog changes or a new process starts (P1-DC-07).
- A catalog that cannot be read is the caller's to report. The operation keeps nothing and throws the reader's own error. Phase 2 turns it into the SRCH-08 report.
- Same-size rewrites within the file system's time resolution can keep a stale index. `domain/manifest-cache.ts` accepts the same limit; content hashing is not added.

#### Who writes and who deletes (SIDX-03)
- `marketplace add`: after the state save, in `settleAddedMarketplace`, build and save the index, whatever memory or the disk held before.
- `marketplace update`: where the completion cache is dropped today (the `snapshot.changed` branch after the state save), build and save the index. An update that leaves the catalog's content unchanged writes nothing; if it still replaced the catalog file, the next query sees the new modification time and rebuilds (P1-DC-14).
- `marketplace remove`: in the post-remove cleanup, delete the file and the memory copy.
- `reset`: the sweep already removes `cache/` with the extension root. `reset` also drops the memory copy of each swept marketplace, where it drops the completion caches, so the rebuild's `marketplace add` writes a fresh file even for a path-source catalog whose stamp did not change.
- These steps never fail their command. Each one catches its own failure and writes it to the debug log, as the completion-cache steps do. The store's eager entry points do not reject, so the call sites need no new `try`.
- The researcher maps every route that adds or replaces a catalog: the standalone commands, an install that adds the marketplace to its scope, the marketplace sync of `plugin update` (`refreshCloneBySwap`), the hosted catalog refresh, `apply` and autoapply, `import`, `reset`'s rebuild, and the background autoupdate. The plan names the fewest call sites that cover all of them, and a test proves each route.

#### Decided autonomously
- [Module layout] Q: "Which layers hold the index?" → Selected: "`domain/search-index.ts` for the pure index (build, save, load, candidates; the one `minisearch` importer) and `persistence/search-index-io.ts` for the file and memory store, which imports `domain/`" — the completion cache sits in `shared/` and needs a rebuild callback because `shared/` cannot import `domain/`; here no callback is needed (P1-DC-05).
- [Module layout] Q: "Who owns the memory copies?" → Selected: "A factory that owns its own `Map` (tests build a fresh store, as `createManifestCache` allows), plus one process-wide store in the module, as `domain/manifest.ts` keeps `manifestCache`. Call sites import the store's functions" — threading a second object beside `completionCache` through every marketplace and plugin operation would touch dozens of files (P1-DC-13).
- [Exports] Q: "What about an export that only Phase 2 consumes?" → Selected: "Avoid it where the design allows: the returned index value carries its own `candidates` method. Where an export has no production consumer until Phase 2, use the `ignoreExports` rule of `.planning/codebase/CONVENTIONS.md`, and Phase 2 removes the entry" — a config line that the next phase deletes.
- [Tests] Q: "Does this phase need a cucumber scenario?" → Selected: "No. No user can see the index until `search` exists. Unit tests cover the pure index, the store, the new path getter, and each call site, with 100% direct coverage for each pair. Phases 2 and 3 prove the index through `search` scenarios" (P1-DC-15).
- [Tests] Q: "How do store tests model two Pi processes?" → Selected: "Two store instances over one temporary directory" — real temporary directories, as the project's tests do.

### Claude's Discretion
- Function, type, and file names within the two modules, and whether the store is one file or two, within the complexity ceilings.
- How MiniSearch receives the word rules (`processTerm`, `tokenize`, `extractField`, or a query object), as long as the contract test passes.
- The exact shape of the envelope beyond the fields named above.
- Plan decomposition. The dependency and its decision row, the pure index, the store with the path getter, and the call sites have disjoint files.

### Deferred Ideas (OUT OF SCOPE)
- Phase 2: term and quote parsing, the text check, the rank classes, the tie order, the merge with installed records, and the SRCH-08 report of an unreadable catalog.
- Phase 3: the measured time budget of SPD-02. The numbers above are the starting point.
- Phase 4: `.planning/codebase/STACK.md` names the new dependency, and ARCHITECTURE.md names the two modules.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SIDX-01 | An established TypeScript search library indexes plugin names and descriptions, and only those two fields. | MiniSearch facts below (fields option, splitter, `processTerm` arrays, query combination). Catalog entry fields: `name` required, `description` optional (`domain/components/plugin.ts:20`, `:68-70`). The contract test design in Validation Architecture. |
| SIDX-02 | The index is one file per scope and marketplace under the scope's extension root, written atomically, and also held in memory. | Path getter modeled on `pluginCacheFile` (`persistence/locations.ts:423-432`). `atomicWriteJson` facts (`shared/atomic-json.ts`). Memory key recommendation (Pitfall 9). |
| SIDX-03 | `marketplace add`, `marketplace update`, and `marketplace remove`, and every command that runs their code, rewrite or drop the marketplace's index. | Route map below. Five call sites cover every route: the four anchors plus the PUP-2 sync. |
| SIDX-04 | Each search compares the catalog's size and modification time with the index, so a change that another Pi process or a hand edit made rebuilds the index. | Stamp model of `domain/manifest-cache.ts` (WR-01). Store algorithm in Code Examples. Two-store test design. |
| SIDX-05 | A missing, unreadable, or older-format index file is rebuilt and never fails the search. `reset` removes the index with the other derived files. | `loadJS` failure modes (verified). typebox `schemaVersion` literal. `clearExtensionRoot` removes `cache/` (`orchestrators/reset/sweep-removals.ts:79-99`). Memory drop at `dropCompletionCaches` (`orchestrators/reset/reset.ts:200-214`). |
| SPD-01 | A search queries the index first and composes rows only for the hits it shows. It resolves no other plugin on disk. | The index carries name and description per candidate, read only through `loadMarketplaceManifest`. Phase 1 proves the index side (no plugin directory read, no `tags` or `keywords`). The row side is Phase 2 and 3. |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

These come from `AGENTS.md` (project and home) and the `.planning/codebase/*.md` files it includes. The planner must check each plan against them.

- **Git:** do not commit to `main`. Work on `features/plugin-search`. Do not rebase or rewrite history. Do not skip hooks with `--no-verify`. Commit messages follow `.agents/skills/committing/SKILL.md`.
- **Build verification:** the pre-commit hook runs `npm run check:commit` when a staged file is a build input. A hook pass is not a full verdict. GSD gates (each wave's post-merge gate, the phase gate) run `npm run check` on the combined tree. Read `.agents/skills/local-verification/SKILL.md` when planning checks.
- **Staging `package.json` or `package-lock.json` makes `check:commit` run every source-test pair**, not only the staged ones. The dependency commit is slow. [VERIFIED: package.json scripts, read this session before the summary]
- **Behavioral tests:** a user-visible change to `/claude:plugin` ships with a cucumber scenario. This phase has no user-visible change (P1-DC-15), so no scenario.
- **Atomic writes (NFR-1):** every disk mutation goes through `atomicWriteJson` or `atomicWriteText` in `shared/atomic-json.ts`. The fallow rule `write-file-atomic-chokepoint` bans `write-file-atomic` elsewhere.
- **Containment (NFR-10):** writes only under `<scopeRoot>/pi-claude-marketplace/` and the other listed roots. The index lives under `<extensionRoot>/cache/search/`, which is inside the extension root.
- **Network (NFR-5):** the index code uses no network. `domain/` and `orchestrators/` modules are default-deny for `platform/git` (ESLint BLOCK F). `persistence/` is outside BLOCK F, and the store names no git surface. `update-flow.ts` is already a network seam, so a store call there adds nothing.
- **Recovery (NFR-2, NFR-3):** no fix may need a Pi restart. Every step is safe to retry. A missing or corrupt index file rebuilds itself.
- **Output channel (IL-2, OBS-01):** no `console.*` and no `process.stdout`/`stderr`. Failures that no command reports go to `hookDebugLog` in `shared/debug-log.ts`.
- **No telemetry (IL-4), English only (IL-1).**
- **Scope model (SC-1):** two scopes, `user` and `project`. The index is per scope and marketplace.
- **Quality bar (NFR-6):** `npm run check` stays green: typecheck, ESLint (`--max-warnings 0`), fallow (dead code, health, duplication, rule pack, boundaries), Prettier, source-test pairing, unit tests, integration tests, cucumber, and 100% direct line, function, and branch coverage for every pair.
- **Complexity:** ESLint `sonarjs/cognitive-complexity` 15 and fallow `maxCognitive: 15`, `maxCyclomatic: 20`. Both must pass. No `health.thresholdOverrides`.
- **Dead code:** fallow fails on an unused file, export, dependency, or class member. Accepted suppressions are listed in CONVENTIONS.md: `fallow-ignore-next-line unused-export -- <reason>` on an export that outside its own module only a test uses, and `ignoreExports` entries for an export that only a later phase consumes.
- **Style:** explicit return types on exports. `interface` for object types. No `| undefined` inside a type alias; use optional members. `as` and `!` only with a reason. Comments cite durable IDs (D-PS-01, SIDX-04, NFR-1, WR-01), never phase or plan numbers.
- **Tests:** one test file per source file at the mirrored path. Real temporary directories. Any test that touches the user scope runs under `withHermeticHome` or a temporary `PI_CODING_AGENT_DIR`. Cases are independent, titled as behavior sentences, and use `// arrange`, `// act`, `// assert`. No export for tests, no reset hook, no test mode.
- **Versioning:** offer a version bump before the PR. Not a Phase 1 task.
- **PROJECT.md decision rows:** when a decision amends a constraint, add its ID to the constraint and put the detail in the row. D-PS-01 adds a runtime dependency. It amends no listed constraint, so it needs only its row.

## Route Map for SIDX-03

Every route that adds, replaces, or removes a catalog, and the place where it ends. Line numbers were read in this session. [VERIFIED: each file and line read with Read or sed this session]

### Anchor A: `settleAddedMarketplace` (`orchestrators/marketplace/add.ts:1375`)

The settle runs after the state commit. Its signature today:
```ts
export async function settleAddedMarketplace(args: {
  readonly locations: ScopedLocations;
  readonly name: string;
  readonly completionCache: CompletionCache;
  readonly gitOps?: GitOps | undefined;
}): Promise<void> {
```
It receives no `manifestPath`. Routes that reach it:

| Route | Path to Anchor A |
|-------|------------------|
| Standalone `marketplace add` | `addMarketplace` (add.ts:1712) to `runAddOutcome` (add.ts:1746), settle at add.ts:1813 |
| `apply` and autoapply, marketplace add step | `applyMarketplaceAdds` (`orchestrators/reconcile/apply.ts:355-385`) to `addMarketplace` |
| `reset`'s rebuild | `createRebuildScopePass` (apply.ts:2575-2592) to `applyScopes` to `applyPlan` (apply.ts:1327-1336) to `applyMarketplaceAdds` to `addMarketplace` |
| `import` | `addOnePlannedMarketplace` (`orchestrators/import/execute.ts:1441-1460`) and `settleRecordedMarketplace` (execute.ts:1751-1786) to `addMarketplace` |
| Bootstrap (install of a plugin from a marketplace not yet added) | `orchestrators/plugin/bootstrap.ts:138` `await addMarketplace(addOptions);` |
| Install that adds the marketplace to the target scope (D-MF-04) | `resolveTargetScopeMarketplace` (`orchestrators/plugin/install-outcome.ts:712-749`) records through `addMarketplaceToState`. `DEFAULT_MARKETPLACE_ADD = { record: addMarketplaceToState, settle: settleAddedMarketplace }` (install-outcome.ts:575-578). After the save, `settleAddedMarketplaces` (`orchestrators/plugin/install-flow-cascade-context.ts:269-279`) calls `seam.settle({ locations, name: marketplace, completionCache })` for each committed add. It is called from `install-flow-ledger.ts:1179` and `install-flow-dependency-ledger.ts:388` and `:681`. |

Two arms do not settle, and they need nothing:
- The `"unchanged"` arm of `runAddOutcome` (add.ts:1790) returns before the settle. The catalog did not change, so a lazy query sees an equal stamp or rebuilds.
- An add that `discardingUnsavedAdds` (install-flow-cascade-context.ts:188-223) throws away was never saved, and its clone is removed. Nothing to index.

### Anchor B: the `snapshot.changed` branch (`orchestrators/marketplace/update.ts:1011`)

`changed` is a content comparison, not a stamp: `const changed = !isDeepStrictEqual(baseline, JSON.parse(document.comparisonJson));` (update.ts:613). The baseline is the parsed `lastSuccessfulManifest` of the record. Key order does not matter. `lastUpdatedAt` is stamped on every refresh and is not the signal. The branch runs after the state save and before the plugin cascade. It already wraps the completion-cache drop in a `try` with `hookDebugLog`.

| Route | Path to Anchor B |
|-------|------------------|
| Standalone `marketplace update <name>` and `marketplace update` (all) | `updateMarketplace` (update.ts:284) and `updateAllMarketplaces` (update.ts:325) to `refreshOneMarketplace` (update.ts:944-1033) |
| Hosted catalog refresh | `refreshHostedCatalog` (`orchestrators/marketplace/hosted-catalog.ts:85-120`), called only from update.ts:596 inside `refreshRecord`, then the same `changed` test |
| Background autoupdate (D-PL8-01) | `updateOneMarketplace` (`orchestrators/marketplace/background-pass.ts:200-234`) calls `deps.updateMarketplace`, which `index.ts:381` binds to the real `updateMarketplace` |

A kept checkout (`kept-stale`, `kept-in-use`) returns at update.ts:1001, before the branch. The catalog file did not change, so nothing is needed.

`RefreshSnapshot` (update.ts:685-697) has `{autoupdate, plugins, changed, kept?}` and no `manifestPath`.

### Anchor C: `runPostRemoveCleanup` (`orchestrators/marketplace/remove.ts:1202`)

It drops the completion caches in a `try` with `hookDebugLog` (remove.ts:1214-1220). It runs after the lock, from `runRemoveOutcome` at remove.ts:1362. It also runs when the record survives (LAYER-03) or some plugins failed. Dropping the index then is harmless: the next query rebuilds it.

| Route | Path to Anchor C |
|-------|------------------|
| Standalone `marketplace remove` | `removeMarketplace` (remove.ts:1266) to `runRemoveOutcome` |
| `apply` and autoapply, marketplace remove step | `applyMarketplaceRemoves` (apply.ts:237) to `removeMarketplace` |

### Anchor D: `reset` (`orchestrators/reset/reset.ts:200` and `orchestrators/reset/sweep-removals.ts:79`)

- The file: `clearExtensionRoot` (sweep-removals.ts:79-99) removes every child of the extension root except `.state-lock`, the git neutral directory, `state.json`, and `data`. `cache/` and so `cache/search/` go with it. No new code is needed for the file.
- The memory copy: `dropCompletionCaches` (reset.ts:200-214) loops over `swept.marketplaces` and is **not** wrapped in a `try`. It is called from `sweepForRebuild` (reset.ts:260) when `result.kind === "swept"`. The store's `drop` call goes in that loop and must never reject (Pitfall 11).
- The rebuild then reaches Anchor A through `addMarketplace`.

### Anchor E (new): the PUP-2 sync of `plugin update` (`orchestrators/plugin/update-flow.ts:279-387`)

This route is **not** covered by A to D:
- `makeSyncCloneOnce` (update-flow.ts:340) builds `syncOnce` (update-flow.ts:346). For a `github` or `url` source it runs `refreshFramed` (update-flow.ts:224-239), which holds the scope lock and runs `syncMarketplaceBySwap` (update-flow.ts:279-315).
- `syncMarketplaceBySwap` calls `refreshCloneBySwap` (`orchestrators/marketplace/clone-swap.ts:640`), logs a kept result, and returns `void`. It drops no cache and does not touch `lastSuccessfulManifest`.
- Path and hosted sources are no-ops here (update-flow.ts:378-380).
- `syncOnce` is called once per target at update-flow.ts:555.
- `CloneSwapResult` kinds are `current | replaced | kept-stale | kept-in-use` (clone-swap.ts:156-160).

**Recommendation:** make `syncMarketplaceBySwap` return `swapped.kind` (or a boolean "replaced"), let `refreshFramed` pass it back, and in `syncOnce`, after `refreshFramed` returns and the lock is released, call the store's eager `refresh(locations, mpName)` when the kind is `replaced`. `syncOnce` already has `scope`, `mpName`, `locations`, and the record `mp` with `mp.manifestPath` (update-flow.ts:355-356). Without this call the index is still correct, because the next query sees the new stamp and rebuilds. The call makes the eager write match `marketplace update`, which SIDX-03 asks for ("every command that runs their code"). [VERIFIED: update-flow.ts read this session]

### Routes that need no call

| Route | Why no call |
|-------|-------------|
| `marketplace autoupdate on/off` | Writes only config (WR-05 comment in `orchestrators/marketplace/autoupdate.ts`). The catalog does not change. |
| `enable` (`orchestrators/plugin/enable-disable.ts:459`, `:1058`) | Runs `runInstallLedger` with `allowExistingRecord: true` on existing records. No marketplace is added. |
| `update-preflight` tag copy (`orchestrators/plugin/update-preflight.ts:560-575`) | Writes a plugin clone keyed by URL and commit, not the catalog. Line 782 only reads the catalog. |
| Per-plugin `dropMarketplaceCache` calls (`install-flow-results.ts:208`, `uninstall.ts:1288`, `update-swap.ts:1860`) | They refresh plugin status rows of the completion cache. The search index holds no status. |

### Summary: five call sites

| # | File | Place | Store call |
|---|------|-------|-----------|
| 1 | `orchestrators/marketplace/add.ts` | `settleAddedMarketplace`, after the completion-cache `try` | `refresh(locations, name)` |
| 2 | `orchestrators/marketplace/update.ts` | inside `if (snapshot.changed)`, after the existing `try` | `refresh(locations, name)` |
| 3 | `orchestrators/marketplace/remove.ts` | `runPostRemoveCleanup`, after the completion-cache `try` | `drop(locations, name)` |
| 4 | `orchestrators/reset/reset.ts` | `dropCompletionCaches` loop | `drop(locations, name)` (memory and file; the file is already gone, ENOENT is silent) |
| 5 | `orchestrators/plugin/update-flow.ts` | `syncOnce`, after `refreshFramed`, when the swap replaced the checkout | `refresh(locations, mpName)` |

Because the eager entries take `(locations, marketplace)`, none of the four existing signatures (`settleAddedMarketplace`, `RefreshSnapshot`, `runPostRemoveCleanup`, `dropCompletionCaches`) needs a new field. `refresh` reads `state.json` itself through `loadState(locations.extensionRoot)` to find the record's `manifestPath`. `persistence/search-index-io.ts` may import `persistence/state-io.ts` (same layer). If the record is missing (for example, `loadState` throws `StateGenerationError`), `refresh` logs and returns.

The alternative is to pass `manifestPath` into each entry. That changes `settleAddedMarketplace`'s argument type, its `MarketplaceAddSeam` type, `settleAddedMarketplaces`, and `RefreshSnapshot`. It saves one `state.json` read per call. The recommendation is the `(locations, marketplace)` form.

## Architecture Patterns

### System Architecture Diagram

```
 lifecycle commands                             Phase 2 search (later)
 (add / update / remove / reset / PUP-2)                 |
        |                                                v
        | after the state save               store.open(locations, marketplace, manifestPath)
        v                                                |
 store.refresh / store.drop  (never reject)              |
        |                                                |
        v                                                v
 +-------------------------- persistence/search-index-io.ts ---------------------------+
 |  stat(manifestPath) --> memory Map (key = index file path)                           |
 |     stamp equal? --yes--> return the memory copy                                     |
 |     no --> read <extensionRoot>/cache/search/<mp>.json                               |
 |             typebox check + stamp equal + loadJS ok? --yes--> keep in memory, return |
 |             no --> loadMarketplaceManifest(manifestPath) --> domain build            |
 |                    stat again (WR-01): differs? --> return the fresh build, keep none|
 |                    equal --> atomicWriteJson (failure -> hookDebugLog), keep, return |
 +---------------------------------------+---------------------------------------------+
                                         |
                                         v
 +------------------------------ domain/search-index.ts --------------------------------+
 |  entries (name, description) in catalog order --> MiniSearch (ids = positions)       |
 |  words: lowercase text, split, drop "", endings of 2+ code points, long words whole  |
 |  candidates(terms) --> positions --> { name, description } (+ scope, marketplace)     |
 +--------------------------------------------------------------------------------------+
```

### Recommended Project Structure
```
extensions/pi-claude-marketplace/
├── domain/search-index.ts           # pure: build, toEnvelope data, fromSaved, candidates; the one minisearch importer
├── persistence/search-index-io.ts   # store factory + process-wide store: open, refresh, drop
└── persistence/locations.ts         # + searchIndexFile(marketplace)
test/
├── domain/search-index.test.ts      # contract test against a plain scan, load failures
├── persistence/search-index-io.test.ts  # stamp, file, memory, two stores over one temp dir
└── persistence/locations.test.ts    # + getter cases (safe name, containment)
```
Call-site tests extend the existing files: `test/orchestrators/marketplace/{add,update,remove}.test.ts`, `test/orchestrators/reset/reset.test.ts`, `test/orchestrators/plugin/update-flow.test.ts`, and for the install route `test/orchestrators/plugin/install-flow-cascade-context.test.ts`.

### Pattern 1: Pure index in `domain/`, store in `persistence/`

**What:** `domain/search-index.ts` exports a builder and a loader that both return one value type. That value carries a `candidates(terms)` method and the data to save. The store owns files, stamps, and memory.

**Why the method on a returned object:** fallow does not report an unused method of an object literal that an exported function returns. Phase 2 is the first production caller of `candidates`, and no `ignoreExports` entry is needed for it. [VERIFIED: fallow 3.51.0 probe this session; a method on an object literal returned by an exported factory was not reported, and an unused class method was reported as `unused-class-member`]

Do not use a class for the index value. An unused class method is reported.

### Pattern 2: Factory plus process-wide store in one file

CONTEXT.md locks a factory that owns a `Map` plus one process-wide store (P1-DC-13). In one file, the exported factory has no production importer outside its module, so fallow reports it as `unused-export`. [VERIFIED: fallow probe; an export used only inside its own module was reported]

Use the accepted marker, as `platform/git-process.ts:1228` and `persistence/config-merge.ts:99` do:
```ts
// fallow-ignore-next-line unused-export -- searchIndexStore below composes it in production, and the store test composes it over temporary directories.
export function createSearchIndexStore(...): SearchIndexStore { ... }

export const searchIndexStore: SearchIndexStore = createSearchIndexStore(...);
```
The other choice is two files, like `domain/manifest-cache.ts` (factory) and `domain/manifest.ts` (singleton). Then no marker is needed, but there is one more source-test pair. Either is inside Claude's discretion.

Call sites use `searchIndexStore.refresh(...)` and `searchIndexStore.drop(...)`. The Phase 2 query entry (`open`) is a member of the same object, so it needs no `ignoreExports` entry either.

The interface types (`SearchIndexStore`, the index value type, the candidate type) must be exported. A non-exported interface in an exported signature is a `private-type-leak` error. With `private-type-leaks` on, an exported interface that an imported signature names was not reported as an unused type. [VERIFIED: fallow probe with the repository's rule setting]

### Pattern 3: Eager entries that never reject

Model them on `settleAddedMarketplace`'s `try` blocks. The whole body of `refresh` and `drop` sits in one `try`, and the `catch` calls `hookDebugLog`. This covers `assertSafeName` failures of the getter too (Pitfall 11).

### Anti-Patterns to Avoid
- **Relying on MiniSearch scores:** the index only filters (P1-DC-02). Use the result ids only.
- **Storing MiniSearch options in the file:** they are code. `toJSON()` does not store them anyway. Any change raises `schemaVersion`.
- **Calling `miniSearch.search("")` or a query with no words:** it returns zero results. Return every position yourself.
- **Keying the memory copy by `scope::marketplace` alone:** see Pitfall 9.
- **Comparing the saved index bytes in a test:** the test skill says build expected values without the production serializer. Assert the envelope fields you own and assert behavior after a reload (candidates equal to a plain scan).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Prefix lookup over many words | A custom trie or radix tree | MiniSearch (D-PS-01) | Locked. Its radix tree also gives `toJSON` and `loadJS`. |
| Atomic file write | `writeFile` plus `rename` | `atomicWriteJson` or `atomicWriteText` (`shared/atomic-json.ts`) | NFR-1 chokepoint. write-file-atomic fsyncs, queues writes to one path, and writes the temp file in the same directory. [VERIFIED: `node_modules/write-file-atomic/lib/index.js:80-160`] |
| Path containment | String checks | `assertSafeName` plus `assertPathInside` in the getter | NFR-10. `assertPathInside` also refuses a symlink in any component (`shared/path-containment.ts:147-176`). |
| Catalog reading | `JSON.parse(readFile(manifestPath))` | `loadMarketplaceManifest(manifestPath)` (`domain/manifest.ts:163`) | The one manifest seam. It validates and memoizes by stamp. |
| File envelope check | Hand-written `typeof` checks | A compiled typebox schema (`Compile` from `typebox/compile`), as `shared/completion-cache.ts` does | Project pattern. |
| Debug logging | Anything else | `hookDebugLog` | OBS-01. |

## Runtime State Inventory

Not a rename or migration phase. The phase adds a new derived file. For completeness:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | None existing. New files `<extensionRoot>/cache/search/<marketplace>.json` appear on first add, update, or query. | None. A missing file rebuilds. |
| Live service config | None. | None. |
| OS-registered state | None. | None. |
| Secrets/env vars | None. | None. |
| Build artifacts | `node_modules/minisearch` after `npm install`. | The executor installs it. CI uses `npm ci --ignore-scripts`. |

## MiniSearch 7.2.0 Facts

Read from the installed package in the scratch spike directory (`dist/es/index.js`, `dist/es/index.d.ts`, `package.json`) and checked with probe scripts run from outside that directory. [VERIFIED: package source read and probes run this session]

**Package shape**
- `package.json`: `"type": "module"`, `"types": "./dist/es/index.d.ts"`, `"sideEffects": false`, and `exports["."]` = `{"require":"./dist/cjs/index.cjs","import":"./dist/es/index.js","default":"./dist/es/index.js"}`. The CJS build ends with `module.exports = MiniSearch;`.
- The type file exports `{ type AsPlainObject, ..., type Options, type Query, type QueryCombination, type SearchOptions, type SearchResult, ..., MiniSearch as default }`.
- So the import is `import MiniSearch from "minisearch";` plus `import type { AsPlainObject, Options } from "minisearch";`. Under `module: NodeNext` the `import` condition has no `types` entry, so TypeScript falls back to the top-level `types` file next to it. [ASSUMED until the first `npm run typecheck`]

**Splitting and case**
- Default tokenizer: `(text) => text.split(SPACE_OR_PUNCTUATION)` with `const SPACE_OR_PUNCTUATION = /[\n\r\p{Z}\p{P}]+/u;` (dist/es/index.js:2002). Default `processTerm`: `processTerm: (term) => term.toLowerCase(),` (index.js:1941).
- It splits on newline, carriage return, Unicode separators (`\p{Z}`), and punctuation (`\p{P}`). It does **not** split on a tab or on symbols (`\p{S}`). Probe results: `"c++"`, `"a+b"`, `"$x"`, `"<y>"`, `"a=b"`, `"a|b"`, `"a~b"`, `"a^b"`, and `` "a`b" `` each stay one token, and `"a\tb"` stays one token.
- A text that starts or ends with a separator gives empty strings: `" lead ... "` split to `["", "lead", ..., ""]`.
- `MiniSearch.getDefault('tokenize')` is typed `any`. Write the splitter in the module with the same regex instead, so it is typed and both build and query share it.

**Indexing**
- `add()` indexes every element of an array that `processTerm` returns, with no filter for empty strings. A probe confirmed that `""` was indexed. A falsy non-array return skips the token. A field whose value is `null` or `undefined` is skipped.
- A duplicate id throws `MiniSearch: duplicate ID 0`. Numeric ids work, including `0`, and come back as numbers after a save and load.

**Querying**
- `executeQuery` (index.js:1555-1573): for a combination object, `const options = { ...searchOptions, ...query, queries: undefined };` and each sub-query runs with those options. For a string, `const options = { tokenize, processTerm, ...globalSearchOptions, ...searchOptions };`, then `searchTokenize(query).flatMap((term) => searchProcessTerm(term)).filter((term) => !!term)`. So `tokenize` and `processTerm` given in the query object override the index-time ones.
- Default search options: `combineWith: OR` (index.js:1951-1952). Set `combineWith: "AND"`.
- `prefix: true` returns the exact term and every longer term that starts with it (index.js:1585-1600).
- `combineResults([])` returns an empty `Map`. An empty word list gives **zero** results. The spike's query `"-"` missed all 300 plugins for this reason. `MiniSearch.wildcard` (index.js:1878, `Symbol('*')`) returns every document, but it is simpler to return all positions without calling MiniSearch.
- A probe of `{ queries: [...words], combineWith: "AND", prefix: true, tokenize: (s) => [s], processTerm: (s) => s }` gave the expected AND of prefix matches.

**Saving and loading**
- `toJSON()` (index.js:1681-1701) returns `documentCount`, `nextId`, `documentIds`, `fieldIds`, `fieldLength`, `averageFieldLength`, `storedFields`, `dirtCount`, `index`, and `serializationVersion: 2`. It stores no options.
- Loading throws `'MiniSearch: cannot deserialize an index created with an incompatible version'` unless `serializationVersion` is 1 or 2.
- `loadJS(js, options)` throws `MiniSearch: option "fields" must be provided` without `fields`. It loads with no error under different options and with an empty index. A value of `index: 5` throws `TypeError: index is not iterable`.
- In the type file `loadJS` is marked `@ignore` but is public: `static loadJS<T = any>(js: AsPlainObject, options: Options<T>): MiniSearch<T>`. `loadJSON(string, options)` is the documented form. Because the store parses the whole envelope with `JSON.parse` first, `loadJS` avoids a second parse. Pass the type argument explicitly (`MiniSearch.loadJS<IndexedEntry>(...)`), because the style guide says to pass it when the generic is only in the return type.

**Measured cost** (Node v26.15.0, synthetic catalogs, this layout)

| Plugins | Build | Save (CONTEXT, compact) | File compact | File with `atomicWriteJson` (2-space) | Load | Query |
|---------|-------|------|------|------|------|------|
| 300 | 72 to 81 ms | 205 to 217 ms | 0.46 to 0.52 MB | **1.47 MB** | 42 to 50 ms | 1 to 4 ms |
| 5,000 | 1,052 ms | 1,363 ms | 6.6 to 6.8 MB | **17.8 MB** | 574 ms | 13 to 35 ms |

[VERIFIED: the 2-space numbers come from `/tmp/claude-1000/s/148827282301/scratchpad/research-scripts/size.mjs`, run this session. The other numbers are from CONTEXT.md and the earlier spike run.] A hosted catalog is capped at 5 MB (`platform/hosted-manifest-fetch.ts:18` `const MAX_CATALOG_BYTES = 5 * 1024 * 1024;`); git and path catalogs have no cap.

## Common Pitfalls

### Pitfall 1: An empty word list returns nothing
**What goes wrong:** a term of punctuation only (`"-"`) or one letter leaves no word, and MiniSearch returns zero results. The contract says every plugin is a candidate.
**How to avoid:** in `candidates`, collect the words of all terms first. If the list is empty, return every position. Otherwise query MiniSearch and add the "always" positions (Pitfall 4).
**Warning signs:** the contract test's punctuation-only or one-letter rows fail.

### Pitfall 2: Empty strings are indexed
**What goes wrong:** the splitter returns `""` at the edges, and an array from `processTerm` is indexed as is.
**How to avoid:** drop empty tokens before making endings. Return no endings for an empty token. (Returning `null` from `processTerm` also skips it.)

### Pitfall 3: Different length units at index time and query time
**What goes wrong:** `"x😀".length` is 3 code units but 2 code points. If the index makes endings by code points (so `"😀"` alone, 1 code point, is not stored) and the query measures "2 or more" by code units (`"😀"` is 2 units, so it is sent), the query finds nothing. The contract fails.
**How to avoid:** measure with one unit everywhere: the 2-character minimum for endings, the 2-character minimum for query words, and the 64-character long-word limit. Use code points (`Array.from(word)`) in all three places. Put a non-ASCII and an emoji row in the contract test.

### Pitfall 4: Long words and the "always candidate" set
**What goes wrong:** a word over 64 code points is stored whole. A term found in the middle of that word matches no stored prefix.
**How to avoid:** when building (and when loading), record the positions whose name or description holds a word over 64 code points. `candidates` adds them to every non-empty result. Recompute the set from the entries on load, or store it in the envelope. Both are fine. Recomputing keeps the envelope smaller and needs no extra schema field.

### Pitfall 5: Lowercase before splitting, in both places
**What goes wrong:** `toLowerCase` depends on context for some letters (Greek final sigma) and can change length (`"İ".toLowerCase()` is 2 code units). If the text is split first and each token lowercased, or the query is lowercased per word, the result can differ from the plain scan's `name.toLowerCase().includes(term.toLowerCase())`.
**How to avoid:** lowercase the whole text, then split. Lowercase the whole term, then split. The contract test's scan lowercases whole strings.

### Pitfall 6: `combineWith` is OR by default
**How to avoid:** set `combineWith: "AND"` in the query combination object. A wrong setting still passes a superset test, so add a case that checks that a plugin holding only one of two words is not returned.

### Pitfall 7: The saved index loads under the wrong options
**What goes wrong:** `loadJS` accepts an index built with other fields or word rules.
**How to avoid:** the envelope's `schemaVersion: 1` is a typebox literal. A comment at the literal says that any change to the fields, the word rules, or the envelope raises it (P1-DC-06). `loadJS` runs inside a `try`, and a throw means "rebuild".

### Pitfall 8: Fallow fails a commit that lands half the chain
**What goes wrong:** each commit runs `check:commit`, which runs fallow. A new module with no production importer is `unused-file`. Its exports are `unused-export`. `minisearch` with no production import is `unused-dependency`, and with only a test import it is a `test-only-dependencies` error.
**How to avoid:** either land the chain in one commit, or follow the CONVENTIONS.md rule for exports a later step consumes: make the new module an `entry` in `.fallowrc.json` and list its exports under `ignoreExports` (`{ "file": ..., "exports": [...] }`), then remove both in the plan that adds the production caller. A probe confirmed that `ignoreExports` hides an unused export of a reachable module. Because the repository sets `"includeEntryExports": true`, an `entry` alone is not enough; it needs the `ignoreExports` list too. [VERIFIED: fallow 3.51.0 probe this session; `.fallowrc.json` read]
**Warning signs:** `npm run fallow` lists the new file under "Unused files" or "Unused dependencies".

### Pitfall 9: Memory copies collide across temp directories and re-adds
**What goes wrong:** the process-wide store lives for the whole test process. Many tests use the same scope and marketplace names in different temporary homes. With a `scope::marketplace` key, and a stamp of only size and modification time, one test can read another test's index. A path-source re-add that points at a different catalog file of equal size and time has the same risk in production.
**How to avoid:** key the memory `Map` by the absolute index file path, and keep `manifestPath` in the memory entry and compare it with the stamp. Call-site tests then assert on files in their own temporary scope, not on shared memory.

### Pitfall 10: `atomicWriteJson` makes the file three times larger
**What goes wrong:** `atomicWriteJson` writes `JSON.stringify(value, null, 2) + "\n"`. The MiniSearch index is deeply nested, so indentation dominates: 1.47 MB at 300 plugins, 17.8 MB at 5,000.
**How to avoid:** this is an open question for the operator (see Open Questions). `atomicWriteText(filePath, JSON.stringify(envelope))` is the same NFR-1 writer without indentation. Until the operator decides, follow CONTEXT.md and use `atomicWriteJson`.

### Pitfall 11: A drop that rejects breaks `reset`
**What goes wrong:** `dropCompletionCaches` (reset.ts:200-214) has no `try`. `swept.marketplaces` comes from reset's tolerant reader of an earlier `state.json`, so a name may fail `assertSafeName` in the getter.
**How to avoid:** `drop` and `refresh` catch every error, including the getter's, and call `hookDebugLog`. A unit test calls `drop` with an unsafe name and expects it to resolve.

### Pitfall 12: A silent failure under Pi's real loader
**What goes wrong:** Pi loads the extension with jiti 2.7.0 (`dist/core/extensions/loader.js:499-512`). In a Node build it passes only an `alias` map for Pi's own packages and `typebox` (loader.js:43-89). `minisearch` resolves from the extension's own `node_modules`. If the default import resolved to the wrong value under jiti, `new MiniSearch(...)` would throw inside `refresh`, which swallows errors. Every add would then log and write no file, and no test that runs under plain Node would notice.
**How to avoid:** the repository already imports a CJS package's default export the same way (`import writeFileAtomic from "write-file-atomic";` at `shared/atomic-json.ts:4`, whose `module.exports = writeFile`), and jiti's `interopDefault` defaults to `true` (jiti `lib/types.d.ts:160-169`). So the risk is low. Still, the phase gate should include one check under real Pi: launch Pi with the extension and a temporary `PI_CODING_AGENT_DIR`, add a path marketplace, and confirm that `<extensionRoot>/cache/search/<name>.json` exists. The cucumber harness already launches real Pi with `--extension` (`features/lib/pi-rpc.ts:385`), so a step-free check there, or a manual check recorded in VERIFICATION.md, both work. [ASSUMED: that jiti resolves the `import` or `require` condition to a working default. Not run this session.]

### Pitfall 13: Catalog entries that lose their description
**What goes wrong:** `normalizeDependencyEntries` (`domain/manifest.ts:61-101`) replaces an entry whose `dependencies` are invalid with a stub `{ name, source: { source: "unsupported" }, dependencies }`. The stub has no `description`, so the index has no description for that plugin. An entry with invalid dependencies and no name is dropped.
**How to avoid:** accept it. The index reads only through `loadMarketplaceManifest`, as locked. Note it in the store's doc comment or in Phase 2.

### Pitfall 14: Duplicate plugin names in one catalog
`PLUGIN_ENTRY_SCHEMA` does not reject duplicate names, and `lookupDeclaredPlugin` (`domain/manifest-lookup.ts:54-60`) takes the first. Positions as ids keep both entries in the index. Phase 2 decides how to show them.

### Pitfall 15: Same size and same modification time
A rewrite of the catalog with the same size within the file system's time resolution keeps the old index. `domain/manifest-cache.ts` accepts the same limit. CONTEXT.md accepts it too. Do not add hashing.

## Code Examples

These are skeletons for the planner. Names inside the two modules are Claude's discretion. Values quoted from the repository appear in the verbatim quotes above. `"search"` as the directory name and `schemaVersion: 1` come from CONTEXT.md. [CITED: 01-CONTEXT.md]

### The path getter (model: `pluginCacheFile`)
Verbatim model, `persistence/locations.ts:273` and `:423-432`:
```ts
const cacheDir = path.join(extensionRoot, "cache");
...
async pluginCacheFile(marketplace: string): Promise<string> {
  assertSafeName(marketplace, `pluginCacheFile marketplace name "${marketplace}"`);
  const candidate = path.join(cacheDir, "plugins", `${marketplace}.json`);
  await assertPathInside(cacheDir, candidate, `pluginCacheFile(${marketplace})`);
  return candidate;
}
```
The new getter changes `"plugins"` to `"search"` and the labels to `searchIndexFile`. It is declared in the `ScopedLocations` interface (next to `pluginCacheFile` at locations.ts:201-208) and added to the frozen bundle.

### The word rules (domain)
```ts
// Source: MiniSearch dist/es/index.js:2002 (the default splitter, copied so it is typed).
const WORD_SPLITTER = /[\n\r\p{Z}\p{P}]+/u;
const MIN_WORD = 2;
const MAX_EXPANDED_WORD = 64;

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(WORD_SPLITTER).filter((word) => word.length > 0);
}

function endingsOf(word: string): string[] {
  const points = Array.from(word);
  if (points.length > MAX_EXPANDED_WORD) {
    return [word];
  }
  const endings: string[] = [];
  for (let start = 0; points.length - start >= MIN_WORD; start += 1) {
    endings.push(points.slice(start).join(""));
  }
  return endings;
}
```
Index options: `fields: ["name", "description"]`, `tokenize: wordsOf`, `processTerm: endingsOf` (the text arrives lowercased already). The documents are `{ id: position, name, description }`. Leave `description` out when the entry has none (exact optional property types).

### The query (domain)
```ts
// Source: MiniSearch executeQuery, dist/es/index.js:1555-1573 (query options override index options).
function candidatePositions(index: MiniSearch, terms: readonly string[], all: readonly number[], always: ReadonlySet<number>): number[] {
  const words = terms.flatMap((term) => wordsOf(term)).filter((word) => Array.from(word).length >= MIN_WORD);
  if (words.length === 0) {
    return [...all];
  }
  const hits = new Set<number>(index.search({
    queries: words,
    combineWith: "AND",
    prefix: true,
    tokenize: (word: string) => [word],
    processTerm: (word: string) => word,
  }).map((result) => result.id as number));
  for (const position of always) {
    hits.add(position);
  }
  return all.filter((position) => hits.has(position));
}
```
Check the exact `search()` overload in the type file before writing it; the object form is a `QueryCombination`. Returning positions in catalog order keeps the output stable.

### The store's open algorithm (persistence)
```ts
// Model: domain/manifest-cache.ts (stamp taken around the load, WR-01) and shared/completion-cache.ts (file + memory).
async function open(indexFile: string, manifestPath: string): Promise<SearchIndex> {
  const before = await stat(manifestPath);          // throws the reader's error: caller reports it (SRCH-08)
  const kept = memory.get(indexFile);
  if (kept !== undefined && sameStamp(kept, manifestPath, before)) {
    return kept.index;
  }
  const saved = await readSaved(indexFile);         // undefined on ENOENT, bad JSON, schema miss, or loadJS throw
  if (saved !== undefined && sameStamp(saved, manifestPath, before)) {
    memory.set(indexFile, saved);
    return saved.index;
  }
  return rebuild(indexFile, manifestPath, before);
}

async function rebuild(...): Promise<SearchIndex> {
  memory.delete(indexFile);
  const manifest = await loadMarketplaceManifest(manifestPath); // throws the reader's error
  const built = buildSearchIndex(manifest.plugins);
  const after = await stat(manifestPath);
  if (!equalStamp(before, after)) {
    return built;                                    // WR-01: keep nothing
  }
  try {
    await atomicWriteJson(indexFile, envelopeOf(built, after));
  } catch (err) {
    hookDebugLog(`search index save failed: ${errorMessage(err)}`);  // P1-DC-08
  }
  memory.set(indexFile, { manifestPath, stamp: after, index: built });
  return built;
}
```
`refresh(locations, marketplace)` runs `rebuild` without looking at memory or the file (CONTEXT: "whatever memory or the disk held before"), inside one `try` with `hookDebugLog`. `drop(locations, marketplace)` deletes the memory entry and unlinks the file, silent on `ENOENT`, inside one `try`.

Where to take `stat` from: the store must read the file system. Following the test rule against hidden dependencies, the factory takes the file operations it needs (or the store tests use real files in a temporary directory, which the project prefers). `loadMarketplaceManifest` memoizes by stamp in a process singleton (`domain/manifest.ts:151`). That is fine, because the store compares stamps itself.

### The envelope schema (persistence)
Model: `shared/completion-cache.ts`, which uses `import Type from "typebox"`, `Compile` from `typebox/compile`, and a literal `schemaVersion`. Suggested shape:
```ts
// Raise schemaVersion whenever the indexed fields, the word rules, or this envelope change:
// a saved MiniSearch index loads without error under other options (P1-DC-06).
const SEARCH_INDEX_FILE_SCHEMA = Type.Object({
  schemaVersion: Type.Literal(1),
  stamp: Type.Object({ size: Type.Number(), mtimeMs: Type.Number() }),
  entries: Type.Array(Type.Object({ name: Type.String(), description: Type.Optional(Type.String()) })),
  index: Type.Unknown(),   // MiniSearch's own format; loadJS checks it inside a try
});
```
Check that `index.documentCount` equals `entries.length` after the load, or treat a mismatch as "rebuild". A hand-edited file could otherwise point ids past the end of `entries`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Spike with four fields and score boosts | Two fields, suffix endings, no scores (candidate filter) | CONTEXT.md, 2026-12-13 | Ranking moves to Phase 2. |
| MiniSearch `serializationVersion` 1 | 2 (7.x) | MiniSearch 7.0 | `loadJS` reads 1 and 2 and throws on others. |

**Deprecated/outdated:** none relevant.

## Decision Row Format (D-PS-01)

The Key Decisions table is at `.planning/PROJECT.md:2122` onward. Its columns are `Decision | Rationale | Outcome`. The newest rows are at lines 2816 (D-NBC-13) and 2817 (D-PFL-01). The `## Evolution` heading follows at line 2819. Shape of D-NBC-13 (line 2816), verbatim start and end:

```
| **D-NBC-13 (new-backwards-compatibility, PR #353 review, user decision 2026-12-08; amends RMV-07, reversible; RMV-07): one import zone replaces the legacy name lists**: A BLOCK C zone of ... are gone. | The lists named code that no longer exists, ... Reversibility: reversible, because the rule is one zone. | -- Locked (user decision 2026-12-08) |
```

So the D-PS-01 row has this form:
`| **D-PS-01 (plugin-search, Phase 1, operator decision 2026-12-13; reversible until a release ships it): MiniSearch is the search library**: <what: the range, the one importer, no rule-pack rule> | <why: operator chose an established library; registry facts: MIT, no dependencies, no install script, publisher lucaong, no npm provenance attestation, lockfile integrity sha512-dqT2...; candidate filter only (P1-DC-02); residual: P1-DC-01 measurement> | -- Locked (operator decision 2026-12-13) |`

Add the row after line 2817 and before the blank line and `## Evolution`. The file also has `_Last updated: ..._` lines at the end; the newest is line 3164 (`_Last updated: 2026-12-13 when the plugin-search milestone started._`). Add one more line in that style. The NFR-5 and other constraint lines do not change. [VERIFIED: `.planning/PROJECT.md` lines grepped and read this session]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `import MiniSearch from "minisearch"` and the type imports typecheck under `module: NodeNext` through the top-level `types` field. | MiniSearch Facts | Low. The first `npm run typecheck` shows it. The fix is an import form change. |
| A2 | Pi's jiti loader resolves `minisearch` from the extension's `node_modules` and gives a working default export. | Pitfall 12 | Medium impact, low chance. The eager steps swallow errors, so a failure is silent. The phase gate check under real Pi closes it. |
| A3 | When a user installs the extension through Pi (`pi install npm:...`), npm installs `dependencies`, so `minisearch` is present. | Standard Stack | Low. Every existing runtime dependency (`semver`, `acorn`, `write-file-atomic`) relies on the same thing. |
| A4 | `npm install` changes only the minisearch lines of `package-lock.json`. | Standard Stack | Low. Review the diff. |
| A5 | Fallow does not report the exported interface types of the store and the index once a production module imports a function that names them. | Pattern 2 | Low. The probe showed this; the repository run confirms it. |

## Open Questions

1. **Pretty-printed index files (Pitfall 10).**
   - What we know: `atomicWriteJson` indents with two spaces. The file is 1.47 MB at 300 plugins and 17.8 MB at 5,000, about three times the compact size. CONTEXT.md measured the compact size and locks `atomicWriteJson`.
   - What's unclear: whether the operator accepts the size, or wants `atomicWriteText(path, JSON.stringify(envelope))`, which is also atomic (NFR-1) and already exported.
   - Recommendation: keep `atomicWriteJson` as locked, and have the planner put this question to the operator (or record it as a new dubious choice). Changing it later is a one-line change and needs no `schemaVersion` bump, because the parsed content is the same.

2. **Store entry signatures.**
   - What we know: the existing settle and snapshot types carry no `manifestPath`.
   - Recommendation: eager entries take `(locations, marketplace)` and read `state.json` themselves. The Phase 2 query entry can take the record's `manifestPath` directly, because Phase 2 already holds the records.

3. **Phase-gate proof under real Pi (Pitfall 12).**
   - Recommendation: add one verification step to the last plan: a run under real Pi with a temporary `PI_CODING_AGENT_DIR` that adds a path marketplace and checks that the index file exists. No committed cucumber scenario (P1-DC-15).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | everything | yes | v26.15.0 (CI uses 24) | -- |
| npm | dependency install | yes | 11.21.3 | -- |
| npm registry access | `npm install minisearch` | yes (`npm view` worked this session) | -- | -- |
| git | existing tests | yes | 2.56.1 | -- |
| fallow | `npm run fallow` | yes (`node_modules/.bin/fallow`) | 3.51.0 | -- |
| `minisearch` in the repository's `node_modules` | build and tests | no (not installed yet) | -- | The executor installs it in the first plan. |

Note: `npx --no fallow --version` printed npm's version (11.21.3), not fallow's. Use `node_modules/.bin/fallow --version`. [VERIFIED: this session]

**Missing dependencies with no fallback:** none.
**Missing dependencies with fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (built in), Node v26.15.0 locally, Node 24 in CI |
| Config file | none; scripts in `package.json`; `scripts/isolated-pi-home.mjs` isolates the Pi home |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| Pair coverage command | `npm run test:coverage:direct -- <source-path>` (100% lines, functions, branches for the pair alone; it runs `--experimental-test-coverage --test-coverage-include=<source>`, `scripts/test-coverage-direct.mjs:516-529`) |
| Full suite command | `npm run check` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SIDX-01 | Candidates are a superset of a plain lowercase substring scan over name and description, for every term list in a fixture with the hard cases (one letter, punctuation only, hyphen, phrase with spaces, mixed case, non-ASCII, emoji, term inside a word, word over 64 code points). | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-index.test.ts` | no, Wave 0 |
| SIDX-01 | A plugin that holds only one of two words is not a candidate (AND, not OR). A term only in `tags` or `keywords` gives no candidate. | unit | same | no, Wave 0 |
| SIDX-01 | Each candidate carries the name and description as the catalog spells them; description absent when the entry has none. | unit | same | no, Wave 0 |
| SIDX-01 | A saved index loads back and gives the same candidates. A bad `serializationVersion` or a missing index field makes the load fail cleanly. | unit | same | no, Wave 0 |
| SIDX-02 | `searchIndexFile(name)` returns `<extensionRoot>/cache/search/<name>.json`, refuses an unsafe name, and refuses a symlinked component. | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/locations.test.ts` | file exists; cases are new |
| SIDX-02 | `refresh` writes the envelope (`schemaVersion: 1`, the stamp, the entries) and keeps a memory copy; a later `open` returns it without reading the file. | unit (real temp dir) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts` | no, Wave 0 |
| SIDX-04 | Store A builds; the catalog is rewritten (new size or time); store A's next `open` rebuilds. Store B (a second instance over the same directory) reads A's file when the stamp is equal, and rebuilds when it is not. | unit (two stores, one temp dir) | same | no, Wave 0 |
| SIDX-04 | WR-01: when the catalog changes between the two stats, `open` answers from the fresh build and keeps nothing (no file, no memory). | unit (injected stat or a catalog rewritten during the load) | same | no, Wave 0 |
| SIDX-05 | A missing, non-JSON, wrong-`schemaVersion`, or `loadJS`-failing file is rebuilt, and `open` resolves. A failed save (read-only directory) still answers and logs. An unreadable catalog makes `open` reject with the reader's error and keep nothing. | unit | same | no, Wave 0 |
| SIDX-05 | `drop` removes the file and the memory copy, is silent when the file is gone, and resolves for an unsafe name. | unit | same | no, Wave 0 |
| SIDX-05 | `reset` removes `cache/search/` with the extension root and drops the memory copy of each swept marketplace. | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/reset.test.ts` | file exists; cases are new |
| SIDX-03 | `marketplace add` (standalone and orchestrated) leaves an index file for the added marketplace. | unit (call site) | `... --test test/orchestrators/marketplace/add.test.ts` | file exists; cases are new |
| SIDX-03 | An install that adds the marketplace to its scope leaves an index file (settle through `settleAddedMarketplaces`). | unit (call site) | `... --test test/orchestrators/plugin/install-flow-cascade-context.test.ts` | file exists; cases are new |
| SIDX-03 | `marketplace update` with a changed catalog rewrites the index; with an unchanged catalog writes nothing. | unit (call site) | `... --test test/orchestrators/marketplace/update.test.ts` | file exists; cases are new |
| SIDX-03 | `marketplace remove` deletes the index file. | unit (call site) | `... --test test/orchestrators/marketplace/remove.test.ts` | file exists; cases are new |
| SIDX-03 | The PUP-2 sync that replaces a checkout rewrites the index; a `current` or kept result does not. | unit (call site) | `... --test test/orchestrators/plugin/update-flow.test.ts` | file exists; cases are new |
| SIDX-03 | `apply`, autoapply, `import`, bootstrap, the hosted refresh, and the background autoupdate reach the call sites above. | covered by the route map; one case per route is optional where the route is a direct call into `addMarketplace`, `updateMarketplace`, or `removeMarketplace` | -- | CONTEXT asks for "a test proves each route"; the planner decides whether a direct call needs its own case |
| SPD-01 | Building and querying reads only the catalog: a catalog whose plugin source directories do not exist builds and answers; no plugin directory is read. | unit | `test/persistence/search-index-io.test.ts` | no, Wave 0 |

Each new or changed source file must also pass `npm run test:coverage:direct -- <source-path>` at 100%.

### Sampling Rate
- **Per task commit:** the pre-commit hook runs `npm run check:commit` (static checks, unpaired tests, direct coverage of staged pairs; all pairs when `package.json` or `package-lock.json` is staged).
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green, plus the real-Pi check of Open Question 3, before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/domain/search-index.test.ts`: the contract test against a plain scan, AND behavior, round trip, load failures.
- [ ] `test/persistence/search-index-io.test.ts`: stamp, file, memory, two stores, WR-01, failed save, drop.
- [ ] New cases in `test/persistence/locations.test.ts` for the getter.
- [ ] Framework install: none. `minisearch` itself is installed by the first plan.

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so it is on.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | no | -- |
| V5 Input Validation | yes | Catalog: `loadMarketplaceManifest` validates with typebox. Index file: compiled typebox envelope schema, `loadJS` in a `try`, `documentCount` equal to `entries.length`. Marketplace name: `assertSafeName`. |
| V6 Cryptography | no | No hashing is added (same limit as `manifest-cache.ts`). |
| V12 Files and Resources | yes | `assertPathInside` in the getter (traversal and symlink refusal); atomic writes (NFR-1); the file is inside the extension root (NFR-10). |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A hostile catalog with very long words makes the index grow with the square of word length | Denial of service | Words over 64 code points are stored whole (P1-DC-09). |
| A hostile catalog with very many plugins makes the build slow and the file large | Denial of service | Accepted. Hosted catalogs are capped at 5 MB; git and path catalogs are the user's own choice. Phase 3 measures the budget (SPD-02). |
| A marketplace name with `..`, `/`, or control characters writes outside the cache | Tampering | `assertSafeName` plus `assertPathInside` in the getter. |
| A symlink placed at `cache/search` redirects the write | Tampering | `assertPathInside` walks every component with `lstat` and refuses a symlink (`shared/path-containment.ts:147-176`). |
| A hand-edited index file with a matching stamp shows false names or descriptions | Tampering, spoofing | Accepted residual: writing that file needs write access to the user's own extension root, which already allows worse. The schema and count checks stop malformed files. |
| A corrupt index file crashes the command | Denial of service | Any read, parse, schema, or `loadJS` failure means "rebuild" (SIDX-05). |
| An index write failure breaks a lifecycle command | Denial of service | Eager entries never reject (P1-DC-08). |

## Sources

### Primary (HIGH confidence)
- MiniSearch 7.2.0 package source (`dist/es/index.js`, `dist/es/index.d.ts`, `dist/cjs/index.cjs`, `package.json`) in the scratch spike directory, read and probed this session.
- npm registry (`npm view minisearch`, dist-tags, `dist.signatures`, `dist.attestations`, scripts) and the `gsd-tools` package-legitimacy check, this session.
- Repository files read this session: `orchestrators/marketplace/{add,update,remove,shared,hosted-catalog,clone-swap,background-pass,autoupdate}.ts`, `orchestrators/reset/{reset,sweep-removals}.ts`, `orchestrators/reconcile/apply.ts`, `orchestrators/import/execute.ts`, `orchestrators/plugin/{bootstrap,install-outcome,install-flow-cascade-context,install-flow-ledger,install-flow-dependency-ledger,carried-marketplace-adds,enable-disable,update-flow,update-preflight}.ts`, `persistence/{locations,state-io}.ts`, `domain/{manifest,manifest-cache,manifest-lookup,name}.ts`, `domain/components/plugin.ts`, `shared/{completion-cache,atomic-json,path-safety,path-containment}.ts`, `.fallowrc.json`, `rule-packs/architecture.json`, `package.json`, `tsconfig.json`, `scripts/check-corresponding-tests.mjs`, `scripts/test-coverage-direct.mjs`, `.planning/PROJECT.md` (Key Decisions rows), the Pi loader (`dist/core/extensions/loader.js`) and jiti 2.7.0 `lib/types.d.ts`.
- fallow 3.51.0 probes in `/tmp/claude-1000/s/148827282301/scratchpad/fallow-probe/`.

### Secondary (MEDIUM confidence)
- Project skills: `typescript-unit-tests` (SKILL, `rules/pairing-and-design.md`, `rules/boundaries.md`, `rules/cases.md`), `local-verification`, `committing`, `typescript-style` (`rules/types.md`), `fallow`.

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Registry facts and package source checked this session.
- Route map: HIGH. Every route traced in the source.
- Architecture and gates: HIGH. Fallow behavior checked with probes on the repository's fallow version and rules.
- Pi run-time loading: MEDIUM. Strong precedent (`write-file-atomic`), not run.
- Pitfalls: HIGH for MiniSearch behavior (probed); MEDIUM for file-size impact (measured on synthetic data).

**Research date:** 2026-12-14
**Valid until:** 2027-01-13 (stable library; re-check `npm view minisearch` if a new release appears)
