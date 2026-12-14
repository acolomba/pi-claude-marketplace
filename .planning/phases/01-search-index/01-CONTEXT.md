# Phase 1: Search Index - Context

**Gathered:** 2026-12-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Each marketplace catalog that a scope records gets a search index of its plugin names and descriptions: a file under the scope's extension root, and a copy in memory. `marketplace add` and `marketplace update` write the file, `marketplace remove` and `reset` delete it, and a query brings a stale or missing index up to date before it answers. The phase also adds the search library as a runtime dependency and records that decision.

Out of this phase: the `search` command, term and quote parsing, the final match check and the ranking, the rows, the flags, the cucumber scenarios (Phases 2 and 3), and the README, CHANGELOG, AGENTS.md, and `.planning/codebase/` text (Phase 4).

Requirements: SIDX-01, SIDX-02, SIDX-03, SIDX-04, SIDX-05, SPD-01.

</domain>

<decisions>
## Implementation Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P1-DC-NN`).

### Library and dependency
- **D-PS-01:** MiniSearch is the search library. `package.json` gains `"minisearch": "^7.2.0"` under `dependencies`, a caret range like the other dependencies, and `package-lock.json` pins it. This phase adds the D-PS-01 row to Key Decisions in `.planning/PROJECT.md` (this milestone's prefix is `D-PS-`). The operator decided on 2026-12-13 to use an established TypeScript library; the brief proposed MiniSearch 7.2.0. Registry facts on 2026-12-13: MIT, no dependencies, no install script, ESM and CJS builds with types. The researcher checks who publishes it and whether it has provenance, and records the lockfile integrity. — **Reversibility:** reversible until a release ships it (P1-DC-01, P1-DC-03).
- Exactly one module imports `minisearch`. No fallow rule-pack rule is added for it: `semver` and `acorn` have none either (P1-DC-11).

### What the index is for
- The index is a candidate filter, not a ranker (P1-DC-02). For a list of terms it returns every plugin that can match, and it may return some that do not. Phase 2 checks each candidate against the text and ranks it by fixed classes. Measured on 2026-12-13: MiniSearch score boosts do not keep "name beats description" inside one index, and scores from two indexes of different sizes do not compare, so a score cannot carry RANK-01 to RANK-03.
- **The contract:** a term is any string, and it may hold spaces or punctuation (Phase 2 passes a quoted phrase as one term). For any list of terms, the candidates include every plugin whose lowercased name or lowercased description contains each lowercased term as a substring. A unit test proves this against a plain scan on a fixture with the hard cases: one-letter terms, terms of punctuation only, hyphenated terms, phrases with spaces, mixed case, non-ASCII letters, a term inside a longer word, and a word longer than 64 characters.
- Each candidate carries its scope, its marketplace, the plugin name as the catalog spells it, and the description as the catalog spells it (absent when the entry has none). Phase 2 needs nothing else to check a term, so it reads no catalog for the check.
- The index reads a plugin's name and description from its catalog entry only, through `loadMarketplaceManifest` (the one manifest seam). It never reads `tags`, `keywords`, or a plugin's own `plugin.json` (SIDX-01, SPD-01, P1-DC-04).

### Index layout
- Two indexed fields, `name` and `description`. Text is lowercased, then split with MiniSearch's default word splitter. At index time each word is stored with all of its endings of 2 or more characters, so a word-prefix query finds a term inside a word. At query time a word is used as typed, lowercased, with prefix matching, and a plugin must hold every word (in either field).
- A query word shorter than 2 characters is not sent to the index. When no word is left (a term of punctuation only, or one letter), every plugin of that index is a candidate.
- A word longer than 64 characters is stored whole, without its endings, so a hostile catalog cannot make the index grow with the square of a word's length. A plugin that holds such a word is always a candidate, which keeps the contract (P1-DC-09).
- The brief's spike used four fields and score boosts. This layout replaces it, because scores are not used.

### File and format stamp
- Path: `<extensionRoot>/cache/search/<marketplace>.json`, from a new `ScopedLocations` getter (the planner names it; `searchIndexFile` is the suggestion) that runs `assertSafeName` and `assertPathInside` like `pluginCacheFile` (NFR-10). `cacheDir` already means "can be deleted at any time and is rebuilt".
- Content: `schemaVersion: 1`, the catalog's stamp (`size` and `mtimeMs` of the record's `manifestPath`), the list of names and descriptions in catalog order, and the saved MiniSearch index, whose document ids are positions in that list. A compiled typebox schema validates the envelope; `MiniSearch.loadJS` runs in a `try`.
- A saved MiniSearch 7.2.0 index holds only its own `serializationVersion` (2), and `loadJS` throws on another value. It does not hold the field list or the word rules, and it loads without error under different options (checked 2026-12-13). So any change to the fields, the word rules, or the envelope raises `schemaVersion`; a comment at the literal says so (P1-DC-06).
- Writes go through `atomicWriteText(path, JSON.stringify(envelope))` (NFR-1): one line, with no indentation. `atomicWriteJson` indents, and that makes this file about three times larger (1.47 MB against 0.46 MB at 300 plugins, P1-DC-16). No state lock is taken: the file is a cache, the write is atomic, and the last writer wins, as for the completion cache.
- `STATE_SCHEMA_VERSION` does not change. The index rebuilds itself, so no scope needs `reset` (P1-DC-10).

### Staying current
- One operation brings an index up to date and returns it (SIDX-04, SIDX-05). In order: read the catalog's size and modification time; use the memory copy when its stamp is equal; else use the file when it validates, its stamp is equal, and it loads; else rebuild from the catalog, save the file, and keep the copy in memory.
- The stamp must describe the bytes that were indexed. Follow the WR-01 rule of `domain/manifest-cache.ts`: read the catalog's stat again after the load, and when the two differ, answer from the fresh build and keep nothing.
- A missing, unreadable, corrupt, or older-format index file is never an error: it is rebuilt. A save that fails (read-only disk, no space) goes to the debug log, and the query still answers from memory (P1-DC-08).
- A memory copy with an equal stamp is used without a look at the file. If someone deletes the index file while Pi runs, Pi writes it again when the catalog changes or a new process starts (P1-DC-07).
- A catalog that cannot be read is the caller's to report. The operation keeps nothing and throws the reader's own error. Phase 2 turns it into the SRCH-08 report.
- Same-size rewrites within the file system's time resolution can keep a stale index. `domain/manifest-cache.ts` accepts the same limit; content hashing is not added.

### Who writes and who deletes (SIDX-03)
- `marketplace add`: after the state save, in `settleAddedMarketplace`, build and save the index, whatever memory or the disk held before.
- `marketplace update`: where the completion cache is dropped today (the `snapshot.changed` branch after the state save), build and save the index. An update that leaves the catalog's content unchanged writes nothing; if it still replaced the catalog file, the next query sees the new modification time and rebuilds (P1-DC-14).
- `marketplace remove`: in the post-remove cleanup, delete the file and the memory copy.
- `reset`: the sweep already removes `cache/` with the extension root. `reset` also drops the memory copy of each swept marketplace, where it drops the completion caches, so the rebuild's `marketplace add` writes a fresh file even for a path-source catalog whose stamp did not change.
- `plugin update`: its marketplace sync (PUP-2) replaces the checkout of a `github` or `url` marketplace through `refreshCloneBySwap` and reaches none of the four places above. After the sync releases the scope lock, and only when the swap replaced the checkout, build and save the index (P1-DC-17).
- The eager steps take the scope's locations and the marketplace name, and read the record's catalog path from `state.json` themselves, so no existing signature gains a field. A record that is missing or a `state.json` that does not load means: log and return (P1-DC-18).
- The memory copy is keyed by the absolute path of the index file, and its entry also holds the catalog path that built it. A copy built from another catalog path is not used.
- These steps never fail their command. Each one catches its own failure and writes it to the debug log, as the completion-cache steps do. The store's eager entry points do not reject, so the call sites need no new `try`.
- The researcher maps every route that adds or replaces a catalog: the standalone commands, an install that adds the marketplace to its scope, the marketplace sync of `plugin update` (`refreshCloneBySwap`), the hosted catalog refresh, `apply` and autoapply, `import`, `reset`'s rebuild, and the background autoupdate. The plan names the fewest call sites that cover all of them: five (add's settle, update's changed branch, remove's cleanup, reset's cache drop, and the `plugin update` sync). A test proves each call site, and one more proves the install route that settles through its own seam. A route that only calls `addMarketplace`, `updateMarketplace`, or `removeMarketplace` gets no test of its own: the research route map shows that it reaches a tested call site (P1-DC-20).
- Before the phase closes, one run under Pi's real loader shows that an add writes the index file. The eager steps swallow their errors, so a loader failure of the new package would show nowhere else. The run is a check, not a committed test; Phase 2's search scenarios are the committed proof (P1-DC-19).

### Decided autonomously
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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `extensions/pi-claude-marketplace/shared/completion-cache.ts`: the behavior model. One plugin index per scope and marketplace, a memory `Map` owned by a factory, a file with a `schemaVersion` literal validated by a compiled typebox schema, and `dropMarketplaceCache` (memory plus `unlink`, `ENOENT` silent).
- `extensions/pi-claude-marketplace/domain/manifest-cache.ts`: the stamp model. An entry is keyed by `(mtimeMs, size)`, a stat failure is a pure miss, and the key is taken after the load (WR-01).
- `extensions/pi-claude-marketplace/domain/manifest.ts`: `loadMarketplaceManifest(manifestPath)` returns the validated catalog, memoized per process by size and modification time. `PLUGIN_ENTRY_SCHEMA` in `domain/components/plugin.ts` gives each entry a required `name` and an optional `description`.
- `extensions/pi-claude-marketplace/shared/atomic-json.ts`: `atomicWriteText` (the index file) and `atomicWriteJson`.
- `extensions/pi-claude-marketplace/persistence/locations.ts`: `cacheDir`, and `pluginCacheFile(marketplace)` as the model for the new getter.
- `extensions/pi-claude-marketplace/shared/debug-log.ts`: `hookDebugLog` for the failures that no command reports.

### Established Patterns
- Layer imports: `domain/` may import `shared/` and `platform/`; `persistence/` may import `domain/`, `shared/`, and `platform/` (`.fallowrc.json` boundaries and BLOCK C of `eslint.config.js`).
- Every source file has a paired test with 100% direct coverage (`.agents/skills/typescript-unit-tests/SKILL.md`). `fallow dead-code` fails on an export that no production module uses; the accepted markers are in `.planning/codebase/CONVENTIONS.md`.
- A cache step after a state save never fails its command: it catches and calls `hookDebugLog`.
- Any test that touches the user scope runs under `withHermeticHome` or a temporary `PI_CODING_AGENT_DIR`. No test reads or writes the real `~/.pi/agent`.

### Integration Points
- `settleAddedMarketplace` in `orchestrators/marketplace/add.ts` (near line 1375): the post-commit step of every add.
- The `snapshot.changed` branch in `orchestrators/marketplace/update.ts` (near line 1010).
- `runPostRemoveCleanup` in `orchestrators/marketplace/remove.ts` (near line 1202).
- `dropCompletionCaches` in `orchestrators/reset/reset.ts` (near line 200); `sweep-removals.ts` removes every child of the extension root except the data tree.
- A marketplace record's `manifestPath` in `state.json` names the catalog file for clone, path, and hosted sources alike.

</code_context>

<specifics>
## Specific Ideas

- Measured on 2026-12-13 (Node 26, MiniSearch 7.2.0, the layout above, synthetic catalogs). 300 plugins: build 72 ms, save 205 ms, file 0.48 MB, load 50 ms, query 1 to 4 ms. 5,000 plugins: build 1,052 ms, save 1,363 ms, file 6.8 MB, load 574 ms, query 13 to 35 ms. The two largest catalogs on the operator's machine hold 255 and 316 plugins.
- A plain scan of the same lists takes 0.05 to 0.5 ms at 300 plugins and 0.2 to 2.9 ms at 5,000. The operator's decision keeps the library. Because the index only filters, removing it later would be a deletion that changes no search result (P1-DC-01).

</specifics>

<deferred>
## Deferred Ideas

- Phase 2: term and quote parsing, the text check, the rank classes, the tie order, the merge with installed records, and the SRCH-08 report of an unreadable catalog.
- Phase 3: the measured time budget of SPD-02. The numbers above are the starting point.
- Phase 4: `.planning/codebase/STACK.md` names the new dependency, and ARCHITECTURE.md names the two modules.

</deferred>
