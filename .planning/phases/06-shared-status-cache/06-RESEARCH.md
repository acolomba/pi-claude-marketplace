# Phase 6: Shared Status Cache - Research

**Researched:** 2026-12-15
**Domain:** row cache of `/claude:plugin list`, `search`, and the completions; cache invalidation across commands and Pi processes; containment of the cache folder
**Confidence:** HIGH for the code facts (read this session, with line numbers); MEDIUM for the design numbers (estimated from probes, not from the real row code on a full catalog)

## Summary

Today the plugin index of `shared/completion-cache.ts` serves only the completions. It holds `{name, status, version?}` per scope and marketplace, in memory and in a file, for 10 minutes. A memory hit stats no file, so a change that another Pi process makes shows only after the 10 minutes. `list` and `search` read no cache. They compose every row from `state.json`, the catalog, the config files, and the plugin files. Composing one row that is not installed costs about 2.9 ms on the timing catalog, so `search e --available` takes about 14.5 s on 5,000 plugins.

The drop calls are incomplete. Seven sites drop the plugin index. No drop runs after `enable`, `disable`, `fetch`, the clone cleanup, the dependency members of another marketplace, the dependency slices of an update, or the marketplace sync of `plugin update`. A stamp on the right files makes most drops unnecessary. The probes show that every write the extension makes to a row input changes either a stamped file (atomic rename: new inode and new mtime) or the mtime of the `plugin-clones/` folder (every clone, swap, and removal there is a rename or an entry change). A hand edit inside a clone or a checkout changes no stamp. Only the time limit catches it.

**Primary recommendation:** cache the file-derived part of each catalog entry (design C below), not the whole row. Key it by plugin scope and marketplace, stamp it with the catalog file, the `plugin-clones/` folder, the record identity, and the MCP implementation, and compose rows from it on every run. Rows then read `state.json` and the config fresh, so `install`, `uninstall`, `enable`, and `disable` need no drop at all, and an install does not empty a 5,000-plugin cache. Keep path-source marketplaces out of the `list` and `search` cache (D-PS-15), and move the timing catalog to a cloned marketplace, or the filtered-search budget cannot be met. Fix T-01-02 by starting the containment walk of `pluginCacheFile` at the extension root.

## User Constraints

No `06-CONTEXT.md` exists yet. The phase folder does not exist. The constraints below come from `.planning/ROADMAP.md` (Phase 6) and `.planning/REQUIREMENTS.md`. The caller's draft notes (`phase6-context-notes.md`) are hypotheses; this research confirms or refutes each one (see "Check of the draft notes").

### From the roadmap (verbatim)

- "The cache exists as the plugin index of `shared/completion-cache.ts`: name, status, and version for each scope and marketplace, in memory and in a file, 10 minutes at most, stamped with the active MCP implementation. The code that fills it is in `edge/completions/data.ts`, which an orchestrator may not import, so the fill moves down a layer. The maintainer accepted on 2026-12-15 that the cache holds the whole row, and that a change made outside the extension's commands can show late, within the time limit. `list` must print the same rows as before. The linked `cache/` folder (T-01-02) is fixed here for every cache file. The timing script runs again, and D-PS-05 and D-PS-06 are updated."
- Open questions for discuss: "SCACHE-04 (the files that stamp the cache, and its time limit); SPD-02 (the budget of a search with a status filter)."
- Depends on Phase 5 (plain scan). Phase 5 is being executed now in this worktree. `orchestrators/plugin/operations.ts:219` already reads `export const searchPlugins = createSearchPlugins();` (no store) [VERIFIED: read this session].

### Deferred (out of scope, from Phase 5 context)

Display name in rows, fuzzy matching, tags, keywords, the version bump.

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
|----|-------------|------------------|
| SCACHE-01 | `list`, `search`, completions read status from one cache per scope and marketplace, memory and file; fill below edge | §5 design C; §7 instance threading; §9 layer rules |
| SCACHE-02 | Cache holds what a row needs; `list`/`search` read no plugin file while current; same rows as before | §1 row inputs; §5 (C composes rows with today's functions, so rows stay equal) |
| SCACHE-03 | Every row-changing command drops the cache; a test per command shows the next read is fresh | §2 matrix; gaps G3 to G8; stamps make the drop non-load-bearing |
| SCACHE-04 | Stamped files show at once; others within the time limit | §3 stamps and probe |
| SCACHE-05 | Missing, unreadable, other-format file is rebuilt, never fails a command | §6, pitfalls P6 and P7 |
| SCACHE-06 | No cache write or removal outside the extension root when `cache/` or a subfolder is a link | §8 probe and fix |
| SPD-01 | Search composes only shown hits with any filter; reads no other plugin's files while current | §5 |
| SPD-02 | Recorded measurement meets budgets; filtered-search budget per discuss | §4 (timing catalog is path-source), §5 numbers |
| SCMD-05 | Scenarios for display-name, marketplace-name, long term, and `list`/`search` after a status change; each fails without the change | Open question Q1 (a `list` scenario cannot fail on the old code) |
| SDOC-04 | Documents describe search and cache as Phases 5 and 6 leave them | Validation map |
</phase_requirements>

## Project Constraints (from AGENTS.md and the codebase map)

- Do not commit to `main`. Merge, do not rebase. Commit format per `.agents/skills/committing/SKILL.md`.
- `npm run check` green on the combined tree at every GSD gate. New source files come with a paired test and 100% direct coverage.
- A user-visible `/claude:plugin` change ships with a cucumber scenario that fails without the change.
- NFR-1: disk writes atomic through `shared/atomic-json.ts` (the rule pack bans `write-file-atomic` elsewhere).
- NFR-5: `list` and `search` stay network-free; the new module stays outside `NETWORK_SEAMS`.
- NFR-10: no write outside `<scopeRoot>/pi-claude-marketplace/` and the other listed roots.
- IL-2: no stdout/stderr; failures of the cache go to `hookDebugLog`.
- Layer rules: edge may not import persistence (ESLint BLOCK C, fallow zones); shared may import only platform.
- Two complexity ceilings: ESLint cognitive 15, fallow cognitive 15 and cyclomatic 20.
- Dependency injection over module-global test seams (CONVENTIONS.md).
- Before deleting an "unused" export, run the `fallow` skill's command.
- Fail closed on corrupt data for real state (`MEMORY.md`), but the cache is optimization-only (`locations.ts:100-105`: "every file inside this directory is rebuildable").

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|---|---|---|---|
| Cache file I/O, stamps, memory map | `shared/` (today `shared/completion-cache.ts`) or `persistence/` | - | Pure file I/O over paths the caller gives; edge needs its type, and edge may import shared but not persistence |
| Filling entries (resolving catalog entries) | `orchestrators/plugin/` (new leaf beside `list-candidate-row.ts`) | `orchestrators/edge-deps.ts` (completion side) | Needs `persistence/` and `domain/`; edge may not import them |
| Composing rows from entries | `orchestrators/plugin/list-flow.ts` and its row modules | - | Rows must stay byte-equal to today's |
| Completion statuses | `edge/completions/data.ts` reading through the resolver seam | `orchestrators/edge-deps.ts` | Edge keeps the bucketing; the fill moves down |
| Path containment of cache files | `persistence/locations.ts` | `shared/path-safety.ts` | The getter is the chokepoint for every cache path |
| Cache instance lifetime | `index.ts` (one per extension load) | `edge/register.ts` threading | Matches today's `createCompletionCache()` at `index.ts:126` |

## 1. Inputs of a row

All rows come from `loadPluginListPayload` (`list-flow.ts:814-918`). It loads both scopes' `state.json` and merged config (`list-flow.ts:820-827`), then one catalog per marketplace record (`loadMarketplaceManifestSoftly`, `list-flow.ts:577-594`). [VERIFIED: read this session]

### Installed row (`composeInstalledListRow`, `list-installed-row.ts:245-332`)

| Field | Source | Where |
|---|---|---|
| `name` | record key in the plugin scope's `state.json` | `list-flow.ts:461` |
| `status` | `isRecordedButDisabled(record)` → `disabled`; else `classifyInstalledRecord({enabled, compatibility: effective.unsupported}, candidate)` | `list-installed-row.ts:209-223`, `plugin-state-classifier.ts` |
| `effective` (MCP verdict) | record's `mcpServerConfigs`, `mcpBundle`, compatibility, plus the active MCP implementation; a containment lstat walk of `sources/<mp>`, the marketplace root, and `record.resolvedSource` | `mcp-verdict-read.ts:37-46`, `recorded-servers.ts:42-60, 170-211` |
| upgrade candidate | `resolveListCandidate(catalogEntry, mpRecord context, pluginScope locations)` (reads plugin files or the `plugin-clones/` mirror), skipped by `holdsListedDirectoryPin(entry source, mp name, record.resolvedSha)`; version compared with `record.version` | `list-installed-row.ts:128-161` |
| `version` | `record.version` (not the candidate's) | `list-installed-row.ts:269, 289, 300, 311, 325` |
| `description` | catalog entry `description` via `lookupDeclaredPlugin` | `list-installed-row.ts:261-262` |
| `reasons` | `not in manifest` (catalog lacks the name); unsupported kinds (record or candidate); `unreadable` last when `unreadableUserConfigOf(record)` | `list-installed-row.ts:97-107, 233-242, 283-319` |
| `dependencies` | `record.resources.agents`, `recordMcpDependency(recorded, record)`, `record.resources.workflows` | `list-installed-row.ts:61-82` |
| `scope` field | present only when `pluginScope !== marketplaceScope` (the fold) | `list-installed-row.ts:259-260` |
| `severity`, `needsReload` | constants | `list-installed-row.ts:273-274, 329-330` |

A failed catalog read gives `lookup = unverified`, so the row keeps its bare form (`list-flow.ts:554-560`).

### Not-installed row (`availableRowMessage`, `list-candidate-row.ts:128-161`)

| Field | Source | Where |
|---|---|---|
| `status` / bucket | `resolveListCandidate`: `cold` → `remote`; else `resolutionFor(resolved, mcpImplementation)` → `available`, `partially-available`, `unavailable`; a throw → `unavailable` with `narrowProbeError` | `list-candidate-row.ts:141-160` |
| `version` | the tree's declared version (`plugin.json`, then the entry, pinned), or the sha version of a warm git mirror; the entry's `version` when cold or on a throw | `list-candidate-version.ts:51-101`, `list-candidate-row.ts:44-53` |
| `description` | catalog entry | `list-candidate-row.ts:51` |
| `reasons` | narrowed unsupported kinds; narrowed resolver notes; `installs disabled` when `rowClaimsInstallDisabled(entry, declaredEnabled)` | `list-candidate-row.ts:55-107`, `unsupported-components.ts:207-212` |
| `declaredEnabled` | the plugin scope's merged config, key `<plugin>@<marketplace>`, field `enabled` | `list-flow.ts:516` |

`resolveListCandidate` reads: for a non-git source, the plugin tree under the marketplace root (`resolveStrict`, `resolveDeclaredPluginVersion`); for `url`, `git-subdir`, `github`, the presence of `plugin-clones/<key>` and the mirror's HEAD, then the tree (`list-candidate-version.ts:59-100`, `git-source-probe.ts`). [VERIFIED]

### Block-level inputs (not row content)

- Which candidates a block offers: names installed in the same record are skipped; in the both-scopes view, the user block skips names folded from a project clone (`excludeFromAvailable`, `list-flow.ts:487-498`, `computeOrphanFold` `652-699`).
- The header: catalog read success, `assertRecordedMarketplaceName` (`list-flow.ts:583`), and `autoupdate` from config (`list-flow.ts:857-862`).
- Status filters and the search `select` hook apply at read time (`list-flow.ts:247-299, 378-395`).

### Answers to the specific questions

- **Pi's own `mcp.json` files, `mcp-adapter.json`, the agents index:** no row reads them. No row module imports `builtin-overrides`, `mcpAdapterJsonPath`, or `loadAgentsIndex`; those are imported only by bridges, `prune-rollback.ts`, `option-withhold.ts`, `reset/sweep.ts` (grep this session). [VERIFIED]
- **Companion extension presence:** only through the MCP implementation, a process fact: `mcpImplementation: activeMcpImplementation(adapterLoaded, hasLoadedBuiltinMcp(commands))` (`platform/pi-api.ts:396`). The `{requires pi-subagents}` marker is composed at render time from the run snapshot, not stored in the row (`list-flow.ts:24-32`). [VERIFIED for the implementation; the marker claim rests on that header comment]
- **Other process facts:** the scope roots (`PI_CODING_AGENT_DIR`, `cwd`, `locations.ts:243-244`). No row code reads `process.env` or the platform (grep). [VERIFIED]
- **Can one plugin's row depend on another plugin's record?** Not its content. `effectiveMcpCompatibility(source.record, recorded, active)` takes one record (`mcp-verdict-read.ts:45`). Two indirect links exist: (a) block composition (installed names and folded names hide candidate rows); (b) a `plugin-clones/` mirror is keyed by URL, so two catalog entries with the same URL share it, and the clone cleanup keeps a mirror only while some record of the scope uses it (`clone-gc.ts` header). So installing or uninstalling plugin X can change the row of plugin Y in another marketplace of the same scope. [VERIFIED]

### Where the completion row differs from the list row

- Completions build their index only from same-scope records (`marketplaceScope: scope`, `edge-deps.ts:150-158`); they do not model the fold.
- Completions never check the catalog's name against the record (`edge-deps.ts:255` has no `assertRecordedMarketplaceName`); `list` shows such a catalog as `(failed)`.
- The list row cannot give the completion status by itself: `composeRecordRow` maps both `partially-installed` and `partially-installed-upgradable` to `status: "partially-installed"` (`list-installed-row.ts:283-293`), and completions need `partially-installed-upgradable` (`data.ts:97-101`). A whole-row cache must also store the classification.
- Candidate `version`: completions store `entry.version` (`edge-deps.ts:194`); list shows the resolved version (`list-candidate-row.ts:154`). Completions never read it (see §6).

## 2. The command matrix

"Stamp sees it" means the change rewrites a file that a stamp of design A or C would watch: `state.json`, a config file, the catalog file, or the `plugin-clones/` folder entries. "Plugin files only" means it changes something no proposed stamp watches.

| Command / step | Row inputs it changes | Scopes and marketplaces | Files changed | Drops the plugin index today |
|---|---|---|---|---|
| `install` (standalone) | records; config declaration; `plugin-clones/` (git sources); may add a marketplace record to the target scope | target scope; root marketplace; dependency marketplaces (cross-marketplace when the catalog allows it, `manifest.ts:33`) | `state.json`, config, `plugin-clones/` | root marketplace only: `install-flow-results.ts:208` (via `install-flow-ledger.ts:1364`); added marketplaces: `add.ts:1391` via `settleAddedMarketplaces` |
| missing-dependency install (apply step, `marketplace add` D-PL2-09, background) | same as install | target scope; root and its closure | same | root only: `install-flow-dependency-ledger.ts:399` |
| dependency installs of a cascade | records of closure members | closure members' marketplaces | `state.json`, `plugin-clones/` | **no call** for members outside the root marketplace (install-cascade.ts has no cache reference) |
| `uninstall` | records, config, `plugin-clones/` (clone cleanup), pruned dependencies | plugin scope; each removed member's marketplace; any marketplace whose fetched mirror the cleanup removes | `state.json`, config, `plugin-clones/` | each removed member: `uninstall.ts:1288` via `finalizePrunedMembers` `uninstall.ts:1134-1160` |
| `update` (plugin swap) | record version/sha; new copy in `plugin-clones/`; cleanup | plugin scope; plugin's marketplace | `state.json`, `plugin-clones/` | per swapped plugin: `update-swap.ts:1706, 1858-1873` |
| `update` marketplace sync (PUP-2) | catalog and checkout replaced by swap | plugin scope; the synced marketplace | catalog (new checkout) | **no call** (`update-flow.ts:365-389`; only the search index refresh, which Phase 5 removes) |
| `update` dependency slices | installs and re-enables closure members | dependency marketplaces | `state.json`, `plugin-clones/` | **no call** (`install-flow-dependency-ledger.ts:623-695` settles marketplace adds only) |
| dependency moves | moved record via update's swap | moved plugin's marketplace | `state.json`, `plugin-clones/` | yes, via `update-swap.ts:1706` (`dependency-move.ts:160` passes the cache) |
| `reinstall` | record, staged files | plugin scope and marketplace | `state.json`, `plugin-clones/` | yes, `materialize-latest.ts:143, 215` → `update-swap.ts:1706` |
| `enable` / `disable` (standalone) | `record.enabled`, re-materialize, config `enabled`, cascades to dependencies or dependents | plugin scope; members' marketplaces | `state.json`, config | **no call** (`enable-disable.ts` has 0 cache references; `register.ts:170-171` passes no cache) |
| `fetch` | `plugin-clones/` mirror or copy | fetched scope; every marketplace of that scope listing the URL | `plugin-clones/` only | **no call** (`fetch.ts` 0 references; "fetch persists NO state", header) |
| `prune` | removes unused dependency records, cleanup | scope; members' marketplaces | `state.json`, `plugin-clones/` | yes, per removed member: `prune.ts:358-366` → `runPostUninstallCleanup` |
| plugin clone cleanup (clone GC) | removes `plugin-clones/` entries no record uses, including `fetch`-warmed mirrors | scope; any marketplace | `plugin-clones/` only | **no call of its own** (`clone-gc.ts`); callers drop only their own marketplace |
| `import` | marketplace adds + installs | target scope | `state.json`, config, catalog, `plugin-clones/` | through add (`add.ts:1391`) and install (root) |
| `bootstrap` | marketplace adds + installs | user scope | same | through add and install (`bootstrap.ts:125`) |
| `apply` | all of the above steps | per scope | all | uninstall, remove, add, install, converge: yes; enable, disable, dependency-disable steps: **no call** (`apply.ts:1044, 1199` `createEnableOperation(opts.hooksRouting)`) |
| load with `autoapply` | = `apply` | per scope | all | = apply (`load.ts:199-206`) |
| `reset` | deletes the derived files, then rebuilds through apply's steps | each reset scope | everything | yes, every swept marketplace and the names file: `reset.ts:205-220, 266` (not in a try/catch) |
| background autoupdate | marketplace update, plugin updates, missing dependencies | user/project scopes with autoupdate | catalog, `state.json`, `plugin-clones/` | through marketplace update (if changed), swaps, and missing-dependency root drop (`background-pass.ts:210`) |
| `marketplace add` | new record, catalog, config | scope; that marketplace | `state.json`, config, catalog | yes: `add.ts:1387-1395` |
| `marketplace remove` | record, plugins, config, cleanup | scope; that marketplace | all | yes: `remove.ts:1217-1218` |
| `marketplace update` | catalog swap; plugin cascade | scope; that marketplace | catalog, `state.json` | only `if (snapshot.changed)`: `update.ts:1011-1025` |
| `marketplace autoupdate` (setting) | config `autoupdate` (header marker only) | scope | config | no call (no row change) |
| `autoapply` (setting) | config `autoapply` | scope | config | no call (no row change) |
| session-start agent grants step | agent files, agents index | scope | not row inputs | no call (none needed) |
| option hold-back step | `mcp-adapter.json` `disabled` flags; reads `state.json` under the lock without saving | scope | not row inputs | no call (none needed) |
| MCP implementation switch (adapter loaded/unloaded, `builtin:mcp`) | process fact | all | none | stamp field `mcpImplementation` (`completion-cache.ts:96-98`) |
| hand edit of `claude-plugins.json` | `installs disabled` reason of candidates | scope | config | n/a (only a stamp sees it) |
| `git pull` / edit in a path marketplace | catalog and plugin files | that marketplace | catalog (maybe), plugin files | n/a (only the catalog stamp sees a catalog edit) |

[VERIFIED: each "no call" by grep of `completionCache`/`dropMarketplaceCache` in the file, and each call by reading the line. The cross-marketplace dependency claim rests on the drop site using the root's `installCtx.marketplace` and on `domain/dependency-closure.ts:179, 424`.]

## 3. The stamps

### Probe (`/tmp/claude-1000/s/148827282301/scratchpad/p6probe/mtime.mjs`, run on tmpfs and on xfs)

Output on xfs (`/var/tmp`), mtime in ns:

```
file before                                1797343488287911194 ino=143207139 size=2
root before                                1797343488288911216 ino=143207137 size=45
file after atomic same-size                1797343488306911614 ino=143207140 size=2
root after atomic                          1797343488306911614 ino=143207137 size=45
clones dir before in-place edit            1797343488289911238 ino=151803148 size=17
clones dir after in-place edit             1797343488289911238 ino=151803148 size=17
mirror dir after in-place edit             1797343488289911238 ino=160068709 size=25
clones dir after swap                      1797343488341912388 ino=151803148 size=17
clones dir after new entry                 1797343488363912874 ino=151803148 size=28
clones dir after removal                   1797343488380913250 ino=151803148 size=17
mirror before deep write                   1797343488397913625 ino=168534272 size=39
mirror after deep write                    1797343488397913625 ino=168534272 size=39
catalog in-place rewrite restored mtime    1797343488414000034 ino=143207139 size=4 (was 1797343488413.914)
```

Findings [VERIFIED by the probe]:

1. An atomic rename write gives the file a new inode and a new mtime, even at the same size. The parent folder's mtime changes too.
2. A swap (live → backup, staging → live) inside `plugin-clones/`, a new entry, and a removed entry each change the `plugin-clones/` folder's mtime.
3. A write deep inside a clone changes neither `plugin-clones/` nor the clone's own top folder. **A clone's content can change without its parent changing**, but only by a hand edit or a tool outside the extension.
4. xfs reused a freed inode at once (`ino=143207139` came back for another file). An inode alone is not unique; combine it with mtime in ns and size.
5. `utimes` can restore an mtime only to about the millisecond, so a stamp in ns catches most forged restores.

All extension writes under `plugin-clones/` stage and rename: the copy fill runs in staging (`clone-cache.ts:533-560`), mirrors refresh by swap (`clone-cache.ts:970-984`), promotion is a rename (`clone-cache.ts:105-109`). A marketplace refresh is a swap of `sources/<mp>` (`update.ts:481-499`, `update-flow.ts:296-318`); the hosted catalog is staged and renamed (`hosted-catalog.ts:100-109`). [VERIFIED by reading]

### Recommended stamp set

Read each with `stat(path, { bigint: true })`, keep `{ino, size, mtimeNs, ctimeNs}`, and record "absent" for ENOENT.

| Stamp | Design A needs it | Design C needs it | Catches |
|---|---|---|---|
| catalog file (`mp.manifestPath`) | yes | yes | marketplace add/update/sync, catalog edits, hosted refresh |
| `plugin-clones/` folder of the plugin scope | yes | yes (git-source entries) | fetch, clone cleanup, git-source install/update/uninstall, mirror refresh |
| record identity: `manifestPath`, `marketplaceRoot`, source (as part of the key or header) | yes | yes | remove + re-add with another source |
| active MCP implementation | yes | yes | adapter or `builtin:mcp` switch |
| `state.json` of the scope | yes | **no** | every record change |
| `claude-plugins.json`, `claude-plugins.local.json` | yes | **no** | `enabled` of candidates |
| the cache file itself | only while some drop is load-bearing | no | another process's drop |

Do not stamp `extensionRoot`: the state lock (`.state-lock`, `locations.ts:248`) is created and removed there on every locked command, so its mtime moves without any row change. [ASSUMED: proper-lockfile creates `<file>.lock` beside the lock file; not probed]

Cost: six bigint stats took 0.9 ms median (`p6probe/parse.mjs`). [VERIFIED by probe]

Take the stamps **before** reading the inputs and store them with what was composed. A change between the stat and the read then costs one extra rebuild, never a stale serve. `domain/manifest-cache.ts:28-31` does the opposite (stat after the loader returns, WR-01); do not copy that order for the row cache.

**Time limit:** keep `PLUGIN_INDEX_TTL_MS` (10 minutes, `completion-cache.ts:152`: `const PLUGIN_INDEX_TTL_MS = 10 * 60 * 1000;`) as the safety net for hand edits inside owned trees. Measure it from the time the stamps were taken, so adding rows does not extend it.

## 4. Marketplaces from a local folder

- **The field:** the marketplace record's `source.kind === "path"`. `recorded-servers.ts:156-161` already uses it: `function isPathMarketplace(source: unknown): boolean { return (typeof source === "object" && source !== null && "kind" in source && source.kind === "path"); }` with the comment "A `dir` or `file` marketplace, whose root is the user's own directory." The source kinds are `"path" | "github" | "url" | "git-subdir" | "npm" | "hosted" | "unknown"` (`domain/source.ts:28-99`). For a marketplace, `github` and `url` are cloned into `sources/<mp>`, `hosted` is downloaded. [VERIFIED]
- **Other trees the extension does not own:** none found under the owned roots. `assertPathInside` refuses every link from its parent down (`path-containment.ts:104-145`), so a linked clone under `plugin-clones/` is refused, not followed, by `pluginCloneDir`. The plugin root of a path source inside a path marketplace is the user's folder. Package installs write `node_modules` into plugin roots in place (D-PL9-10), but no row input reads it. [ASSUMED for the last point: `resolveStrict` was not traced for `node_modules`]
- **Conflict with the measurement:** the timing catalog is "one path-source marketplace of 5,000 plugins in the user scope" (`test/live-uat/search-timing.mjs:13`, `03-MEASUREMENT.md`). If path marketplaces stay out of the `list`/`search` cache (draft D-PS-15), `search e --available` stays near 14.5 s on that catalog and no filtered budget can be met. The script must build a cloned marketplace (for example a `git init` of the catalog folder added as a `file://` URL, which `domain/git-url.ts:23` accepts: "or a local file:// address with no host"), or the decision must change. See decision D2.

## 5. The design

### Numbers used

- Composing one not-installed row: about 2.9 ms (`search e --available`: 14,547.5 ms for about 4,990 rows, `03-MEASUREMENT.md`). [VERIFIED from the record; measured before Phase 5]
- A cache file of 5,000 rows (about 850 KB): write 5.2 ms, read + `JSON.parse` + TypeBox check 7.5 ms (median of 15, `p6probe/parse.mjs`). [VERIFIED by probe, synthetic rows]
- Six bigint stats: 0.9 ms. [VERIFIED by probe]
- Today's unfiltered budgets hold with no cache: `search e` 89.0 ms, `search quartz relay` 37.5 ms (later run, `03-MEASUREMENT.md`).

### Comparison

| Criterion | A: whole rows, entry filled and dropped as a whole | B: whole rows, added one at a time | C: file-derived facts per catalog entry; rows composed each run |
|---|---|---|---|
| Same rows as today | Yes, if the classification is stored too (list row loses `partially-installed-upgradable`) and the fold re-adds the `scope` field | Same as A | Yes by construction: the row functions run as today; only `resolveListCandidate` is memoized |
| Unfiltered search, empty cache | Must not fill (14 s); composes ≤ limit rows as today; budget met | Composes ≤ limit rows and stores them (+ a small write); met | Same as B; met |
| Filtered search, current cache | Read file + filter: about 10-20 ms + render | Same | Read file + compose 5,000 candidate rows from facts (pure) + installed rows: estimated 15-40 ms [ASSUMED] |
| Filtered search, empty cache | Fills the whole entry: about 14.5 s (recorded, not budgeted) | Composes matches: about 14.5 s for `e` | Same as B |
| `list`, current cache | Fast | Fast | Fast (installed rows add a small lstat walk each) |
| Cost after one install | Any `state.json` or config write of the scope empties every entry of that scope: the next filtered search recomposes all (about 14.5 s on 5,000) | Same as A | Path-source install in a cloned marketplace: nothing lost. Git-source install: `plugin-clones/` moves, so the git-source facts of that scope are recomputed |
| Invalidation code | 5 file stamps + implementation; plus new drops if any input stays unstamped | Same + merge rules for partial entries | 2 file stamps + identity + implementation; no new drop calls |
| Completion speed | Stats per lookup, then read rows | Same | Stats, then statuses from facts and records (pure); `state.json` is already read per lookup today (`data.ts:267-277`) |
| Code size | Large: a persisted TypeBox schema for 9 row variants (`dependencies`, `reasons`, `severity`, `needsReload`), kept in step with `notification-types.ts` | Larger | Small: a closed fact shape (`cold` / `failed` + reason / `resolved` + state, reasons, version) per implementation |
| Fits SCACHE-02 wording | Literally | Literally | Holds the parts that come from plugin files; status is derived at read time from facts + record + config (wording tweak, decision D1) |

**Recommendation: C.** It keeps rows equal without a second row schema, it makes `install`, `uninstall`, `enable`, and `disable` free (their changes are in `state.json` and config, which rows read fresh), and it covers `fetch` and the clone cleanup through the `plugin-clones/` stamp, so gaps G3 to G8 close without new drop calls. Its risk is the interpretation of SCACHE-02 and success criterion 2: installed rows still lstat the path down to the plugin root (`recorded-servers.ts:202-211`). That is a path check, not a file read, and it runs only for installed plugins.

Refinement (optional): keep the facts of non-git entries when only `plugin-clones/` moved. Each fact carries `git: true|false`; a `plugin-clones/` change drops only `git: true` facts.

## 6. Completions

- **Use of `PluginIndexRow.version`:** none. No file under `edge/completions/` reads `.version` (grep: the only `.version` reads in `edge/` are `edge/browser/plugin-browser.ts:384` and `edge/handlers/tools.ts:350`, both on list payload rows). The cache writes it (`completion-cache.ts:354-362`) and nothing reads it. Taking the version from `list`'s row would change nothing a user sees. [VERIFIED]
- **Statuses:** `PluginIndexRow.status` is one of `"installed" | "upgradable" | "partially-installed" | "partially-installed-upgradable" | "partially-upgradable" | "available" | "partially-available" | "unavailable" | "remote"` (`completion-cache.ts:124-138`). A disabled record maps to `"installed"` (`edge-deps.ts:129-131`).
- **TC-8 (poison):** `rebuildPluginIndex` turns every rebuild error into `ManifestSoftFailError` (`data.ts:286-305`; `edge-deps.ts:303-318`), and the cache writes `{ _loadError }` and serves `[]` for up to 10 minutes (`completion-cache.ts:304-344`). A fixed catalog is not seen until then unless a command drops.
- **TC-9:** a `state.json` that does not load leaves its scope out (`data.ts:267-277`). The rebuild arm "any other throw → propagate" (`completion-cache.ts:346-347`) is reached only by a failed `atomicWriteJson`; `pluginCachePath` throws before `getPluginIndex` (`data.ts:396, 458, 514`). `completionsOrNone` in `register.ts:111` turns any rejection into no completion.
- **Fit with `list`/`search`:** never store a failed catalog in the shared cache. `list` and `search` must report `(failed)` on every run (D-PS-09), and completions must offer nothing for it. Both follow from "a failed catalog read stores nothing". The poison file can go: the manifest cache already keeps a failed parse in memory keyed by `(mtimeMs, size)` (`manifest-cache.ts:1-35`), so a broken catalog costs a stat per lookup. With design C, a catalog whose name does not match its record (`list-flow.ts:583`) would also give completions no rows, which is new (today completions offer them). See decision D6.

## 7. Where the instance lives

- Created once per extension load: `const completionCache = createCompletionCache();` (`index.ts:126`). Passed to `createUpdateOperations` (`index.ts:139`), `createScopeDependencyInstall` (`index.ts:172-175`), `loadReconcile` (`index.ts:240`), `createBackgroundPass` (`index.ts:379`), and `registerClaudePluginCommand` as `deps.completionCache` (`index.ts:394`). [VERIFIED]
- In `register.ts:163-205` it reaches reinstall, install, uninstall, prune, bootstrap, apply, reset, import, marketplace add/remove/update, and the completion provider (`register.ts:250-258`).
- **No access today:** `list` (`makeListHandler()`, `register.ts:172`), `search` (`makeSearchHandler()`, `register.ts:185`; binds the module-level `searchPlugins`, `operations.ts:219`), `browse` (`makeBrowseHandler(...)`, `register.ts:173`, wraps `loadPluginListPayload`), `fetch`, `enable`, `disable` (`register.ts:170-171, 181`), `info`, and the LLM tools (`registerClaudeMarketplaceTools(pi)`, `register.ts:296-299`, calling `loadPluginListPayload` at `tools.ts:443`).
- Recommendation: add an optional cache port to `PluginListPayloadOptions` and pass the same instance from `index.ts` through the list, search, browse, and tool factories. Do not make a module-level instance: it would survive `/reload` differently from today's per-load instance, and the conventions prefer injection.
- Note: the memory key is `${scope}::${marketplace}` (`completion-cache.ts:175-177`) with no cwd; key the memory map by the cache file path instead.

## 8. The linked cache folder (T-01-02)

- **Getters:** `pluginCacheFile` checks `assertPathInside(cacheDir, candidate, …)` (`locations.ts:430-439`); `searchIndexFile` the same (`locations.ts:441-446`, removed by Phase 5); `marketplaceNamesCacheFile` is a plain string `path.join(cacheDir, "marketplace-names.json")` (`locations.ts:281`) with no check.
- **Why the link passes:** the walk starts at the parent and lstats only the segments below it (`path-containment.ts:125-142`), so `cache/` itself is never checked.
- **Writes and removals that can leave the root:** `atomicWriteJson` (it runs `mkdir(path.dirname(filePath), { recursive: true })` first, `atomic-json.ts:27-32`) for the plugin index and the poison row (`completion-cache.ts:338, 350`); `unlink` in `dropMarketplaceCache` (`completion-cache.ts:403-419`) from add, remove, update, uninstall, install, update-swap, reset; `unlink` of `marketplace-names.json` (`completion-cache.ts:377-387`) from add, remove, reset. Reads (`readFile`) follow the link too. No code writes `marketplace-names.json` any more (grep). [VERIFIED]
- **Probe** (`p6probe/link.mjs`, temp HOME and agent dir):

```
walk from cacheDir (today) -> PASSES (write would leave the root)
walk from extensionRoot -> SymlinkRefusedError pluginCacheFile(mp) contains symlink /tmp/p6l-qbRRhM/pi-claude-marketplace/cache -> /tmp/p6l-qbRRhM/outside (parent: /tmp/p6l-qbRRhM/pi-claude-marketplace, target: /tmp/p6l-qbRRhM/pi-claude-marketplace/cache/plugins/mp.json).
```

- **Smallest fix:** in `pluginCacheFile` (and any new cache getter), call `assertPathInside(extensionRoot, candidate, …)` instead of `assertPathInside(cacheDir, …)`. That lstats `cache`, `cache/plugins`, and the leaf. For the names file, either delete the unlink (no writer exists; recommended) or turn it into a checked async getter. Starting at `extensionRoot` keeps links above the root (macOS `/var`) trusted.
- **No link-resolving helper exists in `shared/`.** `shared/path-safety.ts` exports only `assertPathInside` (lstat walk, refuses links). `realpath` appears only in `bridges/hooks/index.ts` and `bridges/hooks/stage.ts`. The draft's "realpath the deepest existing ancestor" is not needed.
- **Not covered:** `extensionRoot` itself being a link (for the project scope, `.pi/pi-claude-marketplace`). Every state write shares that exposure; it is outside T-01-02.
- **Behavior on refusal:** the getter throws `SymlinkRefusedError`. For a cache, the command should skip the cache (compose rows, write nothing) and log it, not fail. Decision D5.

## Architecture Patterns

### Data flow (design C)

```
/claude:plugin list | search | completion lookup
        |
        v
load both scopes' state.json + merged config      (fresh every run)
        |
        v
for each marketplace record (scope S, name M):
   catalog <- loadMarketplaceManifest (manifest-cache: stat, memory hit)
        |
        +-- path-source marketplace? --yes--> compose rows directly (today's code)   [list/search]
        |                                      completions: facts with TTL only
        no
        v
   stamps <- stat(catalog), stat(S/plugin-clones), identity, MCP impl   (BEFORE any read)
   facts  <- memory entry if stamps equal and within TTL
             else file entry if stamps equal and within TTL
             else empty entry with these stamps
        |
        v
   compose rows with today's functions; resolveListCandidate(entry) goes through facts:
        hit  -> projected candidate
        miss -> resolveListCandidate (reads plugin files) -> project -> add to facts (dirty)
        |
        v
   status filters / search select / fold applied as today
        |
        v
after the run: write dirty entries (atomicWriteJson, try/catch -> hookDebugLog)
```

### Recommended structure

```
extensions/pi-claude-marketplace/
├── shared/completion-cache.ts        # keep the CompletionCache name and its drop methods (60 test files use it);
│                                     # replace getPluginIndex/PluginIndexRow with a stamped facts entry API
├── orchestrators/plugin/
│   ├── candidate-facts.ts            # NEW: stamps for (scope, record), fact projection, memo-backed resolveListCandidate
│   ├── list-candidate-row.ts         # takes the memo-backed resolver (optional param, default direct)
│   ├── list-installed-row.ts         # same for upgradeCandidate
│   └── list-flow.ts                  # optional cache port in PluginListPayloadOptions; flush at the end
├── orchestrators/edge-deps.ts        # completion statuses from the same facts
└── persistence/locations.ts          # pluginCacheFile walk from extensionRoot
```

### Anti-patterns to avoid

- **Stamping after the read.** A change between read and stat pairs old content with a new key.
- **Writing the cache from a failed or refused read.** It hides `(failed)` and fights SCACHE-05.
- **Stamping `extensionRoot`.** The lock folder moves its mtime.
- **Caching path-source marketplaces for `list`/`search`.** Plugin developers edit those trees and expect `list` to show the fix at once.
- **A module-level cache instance** bound in `operations.ts` the way `searchIndexStore` was.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---|---|---|---|
| Atomic cache write | `writeFile` + `rename` | `atomicWriteJson` (`shared/atomic-json.ts`) | Rule pack `write-file-atomic-chokepoint`; NFR-1 |
| Containment | a new realpath helper | `assertPathInside` with `extensionRoot` as parent | Same chokepoint as every other path (D-15) |
| Catalog read cache | a second catalog memo | `loadMarketplaceManifest` (`manifest-cache.ts`) | Already stat-keyed, negative-cached |
| Cache file validation | hand checks | TypeBox `Compile` (as `completion-cache.ts:92-118`) | Existing pattern; drop-and-rebuild on mismatch |
| Row composition | a cached copy of the row | today's `composeInstalledListRow` / `availableRowMessage` | Rows must stay equal; one source |

## Common Pitfalls

### P1: The list row is not enough for completions
`partially-installed-upgradable` renders as `partially-installed` (`list-installed-row.ts:283-293`). Design A must store the classification too.

### P2: The fold
User blocks show project records with `scope: "project"` and hide folded names from candidates (`list-flow.ts:652-699, 487-498`). Cache per plugin scope; add the `scope` field and the exclusion at read time.

### P3: Races
Today a completion fill in flight can store old rows after an install dropped the entry (`completion-cache.ts:326-365`), and another process's drop is never seen by a memory hit (`completion-cache.ts:290-297`). Stamps checked on every hit, taken before the read, fix both: a late write carries old stamps, so the next read rejects it. A drop that no stamp backs stays racy; with design C no correctness depends on a drop.

### P4: Two processes with different MCP implementations
They rewrite one shared file in turn (`completion-cache.ts:86-90`). Store facts per implementation (three small projections) or accept the churn.

### P5: Partial entries across processes
Two processes add different facts; the last writer wins. Merge only facts whose stamps are equal; a lost fact costs time, not correctness.

### P6: A cache failure must not fail the command
Wrap reads, writes, unlinks, and the containment refusal in try/catch with `hookDebugLog` (SCACHE-05). Note `reset.ts:212-219` drops outside any try/catch today.

### P7: Schema bump
`schemaVersion: Type.Literal(8)` (`completion-cache.ts:93`) must move to 9 so old files rebuild.

### P8: Layer and lint rules
- Edge may not import `persistence/` (BLOCK C; fallow `edge` allow list: `orchestrators, domain, shared, platform`). Shared may import only `platform` (fallow `shared` allow list). The fill must live in `orchestrators/`.
- BLOCK F: the new module stays outside `NETWORK_SEAMS`; it must not name `gitOps`, `DEFAULT_GIT_OPS`, `DEFAULT_GITHUB_SSH_OPS`, or `refreshCloneBySwap`.
- `PLUGIN_LEDGERS`: ledgers import only the `CompletionCache` type, as today. Do not make the fill module import `list-flow.ts` (cycle with the list row modules and `edge-deps.ts`).
- Both complexity ceilings (15); 100% direct coverage per pair; `fallow dupes` on code that mirrors `edge-deps.ts` classification.

### P9: Tests that assert today's cache calls
About 60 test files reference `CompletionCache` (grep); the heaviest: `test/shared/completion-cache.test.ts` (108 refs), `test/orchestrators/marketplace/update.test.ts` (163), `remove.test.ts` (52), `test/edge/register.test.ts` (53), `update-flow.test.ts` (52), `reinstall-flow.test.ts` (31), `apply.test.ts` (32), `add.test.ts` (25), `uninstall.test.ts` (23). Keep `dropMarketplaceCache`, `invalidateMarketplaceCache`, and the factory name to limit churn; `getPluginIndex` changes touch `data.test.ts`, `provider.test.ts`, `edge-deps.test.ts`, and the cache test.

### P10: Phase 5 runs in the same files
Phase 5 removes `searchIndexStore` from `add.ts`, `update.ts`, `remove.ts`, `update-flow.ts`, `reset.ts`, and changes `search.ts` and `operations.ts`. Plan on top of the merged Phase 5 tree; line numbers in this report may shift.

## Code Examples

Stamp read (pattern; values from the probe):

```typescript
// Source: Node fs API; pattern recommended by this research.
import { stat } from "node:fs/promises";

type FileStamp = "absent" | { ino: string; size: string; mtimeNs: string; ctimeNs: string };

async function stampOf(filePath: string): Promise<FileStamp> {
  try {
    const st = await stat(filePath, { bigint: true });
    return { ino: String(st.ino), size: String(st.size), mtimeNs: String(st.mtimeNs), ctimeNs: String(st.ctimeNs) };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return "absent";
    }
    throw err;
  }
}
```

Containment fix (one line in `locations.ts:437`):

```typescript
// Today:  await assertPathInside(cacheDir, candidate, `pluginCacheFile(${marketplace})`);
await assertPathInside(extensionRoot, candidate, `pluginCacheFile(${marketplace})`);
```

Fact shape for design C [ASSUMED: names are proposals]:

```typescript
type CandidateFact =
  | { readonly kind: "cold" }
  | { readonly kind: "failed"; readonly reason: ListReason }       // from narrowProbeError
  | {
      readonly kind: "resolved";
      readonly version?: string;
      readonly state: "installable" | "partially-available" | "unavailable";
      readonly unsupported: readonly string[];                      // of resolutionFor(resolved, impl)
      readonly notes: readonly string[];                            // unavailable only
    };
```

`upgradeCandidate` treats `failed` like today's `.catch(() => undefined)` (`list-installed-row.ts:151`); `availableRowMessage` turns it into `probeFailureRow`.

## Check of the draft notes

| Statement | Verdict | Evidence |
|---|---|---|
| `PluginIndexRow {name, status(9), version?}`, key `scope::marketplace`, file `pluginCacheFile(mp)`, schemaVersion 8, TTL 10 min, stamp `mcpImplementation`, poison `_loadError` | Confirmed | `completion-cache.ts:92-138, 152, 175-177, 331-337` |
| A memory hit is served with no stat | Confirmed | `completion-cache.ts:290-297` |
| Fill is `loadManifestForMarketplace` in `edge-deps.ts`, already below edge | Partly: the row building is below edge (`edge-deps.ts:236-319`); the cache calls and the rebuild wrapper are in edge (`data.ts:286-305, 398, 460, 516`) | read |
| Only `data.ts` calls `getPluginIndex` | Confirmed | grep |
| `scopeField` only when scopes differ; fold composes project records with `marketplaceScope: "user"` | Confirmed | `list-installed-row.ts:259-260`, `list-flow.ts:678-687` |
| Completions use `entry.version` for candidates; list the resolved one | Confirmed, and completions never read it | `edge-deps.ts:194`, `list-candidate-row.ts:154`, grep |
| Drops in add/remove/update, uninstall, install-flow-results, update-swap, reset | Confirmed, plus missing-dependency install (`install-flow-dependency-ledger.ts:399`) and prune (through uninstall cleanup) | §2 |
| None in fetch, enable-disable, clone-gc, update-cascade, materialize-latest, install-cascade, install-disable-cascade | Confirmed for all but `materialize-latest`, which drops through `swapPluginUpdate` (`materialize-latest.ts:143, 215` → `update-swap.ts:1706`) | grep and read |
| Row inputs 1-6 | Confirmed; also add: record fields (`enabled`, `version`, `resolvedSha`, `resolvedSource`, `resources`, `mcpServerConfigs`, `mcpBundle`, compatibility, `userConfig`), record identity, scope roots | §1 |
| Input 7, Pi's own `mcp.json` | Refuted: no row module reads it | §1 |
| D-PS-13: completions derive `{name,status,version}` from the whole list row | Refuted as stated: the list row loses `partially-installed-upgradable`; store the classification too, or use design C | P1 |
| D-PS-14 stamp set | Incomplete: add the `plugin-clones/` folder; without it, fetch and the clone cleanup need drops that races can undo. `state.json` and config are not needed under design C | §3 |
| D-PS-15 own trees only | Sound, but it conflicts with the path-source timing catalog | §4 |
| SCACHE-06 via realpath | Simpler: walk from `extensionRoot` with the existing guard | §8 |
| Cold search must not fill the whole cache | Agreed; B and C store only what they compose | §5 |

## Gaps in today's cache lifecycle

- **G1** A memory hit never stats a file, so another process's change shows after up to 10 minutes (`completion-cache.ts:290-297`).
- **G2** A fill in flight can store pre-change rows after a drop in the same process (`completion-cache.ts:326-365`).
- **G3** `enable` and `disable`, standalone and as apply steps, drop nothing (`enable-disable.ts`; `apply.ts:1044, 1199`).
- **G4** `fetch` drops nothing (`fetch.ts`).
- **G5** The clone cleanup removes `fetch`-warmed mirrors of any marketplace in the scope (`clone-gc.ts` header: "A mirror no installed plugin's URL shares, such as one `fetch` warmed for a plugin that is not installed, is not live."); callers drop only their own marketplace.
- **G6** Install cascades drop only the root marketplace (`install-flow-results.ts:208`, `install-flow-dependency-ledger.ts:399`); cross-marketplace members stay stale.
- **G7** The dependency slices of `update` drop nothing (`install-flow-dependency-ledger.ts:623-695`).
- **G8** `plugin update`'s marketplace sync replaces the catalog and drops nothing (`update-flow.ts:365-389`).
- **G9** The TC-8 poison hides a fixed catalog for up to 10 minutes.
- **G10** `marketplace-names.json` is unlinked through an unchecked path, and nothing writes it any more (`locations.ts:281`).
- **G11** `pluginCacheFile` follows a link at `cache/` (T-01-02, §8).

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|---|---|---|
| A1 | Composing 5,000 candidate rows from facts takes 15-40 ms | §5 | Filtered budget at 150 ms could be tight; measure in a Wave 0 spike |
| A2 | The lock folder changes `extensionRoot` mtime | §3 | Only matters if someone stamps `extensionRoot` |
| A3 | No row input reads `node_modules` written by package installs | §4 | A package install in place would need a stamp |
| A4 | The marketplace submodule step (D-SG-39) runs in staging before the swap | §3 | An in-place fill would change plugin files without a catalog change |
| A5 | A `file://` git marketplace works for the timing script | §4 | The script would need another way to build an owned tree |
| A6 | The 2.9 ms per row from Phase 3 still holds after Phase 5 | §5 | Cold numbers shift; budgets are for the current cache |

## Open Questions (RESOLVED)

Each question is settled in `06-CONTEXT.md`: D1 in D-PS-13, D2 in D-PS-15, D3 in D-PS-14, and the rest under Failures, Containment, and Budget.

1. **D1 Design.** A, B, or C. *Recommendation: C.* SCACHE-02 then reads "the cache holds what a row needs from plugin files; status is derived from it and the record each run", and SCACHE-03 reads as the observable "after each command, the next read shows the new row", met by stamps; the existing drop calls stay.
2. **D2 Local-folder marketplaces and the timing catalog.** *Recommendation:* keep path marketplaces out of the `list`/`search` cache (completions keep today's 10-minute behavior), and change `search-timing.mjs` to add the catalog as a cloned `file://` marketplace. The alternative is to cache path marketplaces too and accept up to 10 minutes of staleness for plugin developers.
3. **D3 Stamps and time limit (SCACHE-04).** *Recommendation:* catalog file, `plugin-clones/` folder, record identity, MCP implementation (design C; add `state.json` and both config files only for A/B); `{ino, size, mtimeNs, ctimeNs}` taken before the read; time limit 10 minutes from the stamp time.
4. **D4 Filtered budget (SPD-02).** *Recommendation:* 150 ms median for `search e --available` on 5,000 plugins with a current cache; record the cold run and `list` on a current cache without a budget.
5. **D5 Linked cache folder.** *Recommendation:* walk from `extensionRoot`; on refusal, the command runs without the cache and logs it (does not fail). Delete the `marketplace-names.json` unlink.
6. **D6 Failed catalogs and completions.** *Recommendation:* store nothing for a failed catalog; drop the poison file; completions offer nothing for a catalog `list` shows as failed, including a name mismatch (new).
7. **D7 Browse and LLM tools.** *Recommendation:* pass the same cache to them (one optional field); cheap and consistent.
8. **Q1 SCMD-05 "fails without the change".** A scenario of `list` or `search` after a status change passes on the old code, because those commands read no cache today. Options: (a) define "the change" for these scenarios as "the stamp or drop that keeps the cache fresh" and show the failure by removing it; (b) add completion scenarios that fail today: `uninstall <dep>` completion after a cross-marketplace dependency install (G6), `install` completion after `plugin update` synced a catalog with a new entry (G8), `update --partial` completion after `enable` (G3). The cucumber completion adapter reads the cache file written in the test process (`features/lib/plugin-completions.ts:30-37` makes a fresh `createCompletionCache()` per call), so these show the cross-process staleness. *Recommendation:* (b) for completions plus (a) for `list`/`search`.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|---|---|---|---|---|
| Node | all | ✓ | v26.15.0 (CI runs 24) | - |
| npm | scripts | ✓ | 11.21.3 | - |
| git | timing script if it builds a `file://` marketplace; cucumber | ✓ | 2.56.1 | keep path catalog (no filtered budget) |

No new npm package. No network.

## Validation Architecture

### Test framework

| Property | Value |
|---|---|
| Framework | `node:test` (unit and integration), cucumber (`features/`) |
| Config | `package.json` scripts; `scripts/isolated-pi-home.mjs` isolates HOME |
| Quick run | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/completion-cache.test.ts test/orchestrators/plugin/list-flow.test.ts` |
| Full suite | `npm run check` |

### Requirement → test map

| Req | Behavior | Type | Command | Exists? |
|---|---|---|---|---|
| SCACHE-01 | list, search, completions read one cache; fill below edge | unit | `--test test/orchestrators/plugin/candidate-facts.test.ts test/orchestrators/edge-deps.test.ts` | ❌ new file |
| SCACHE-02 | rows equal with a current cache; no plugin file read on a hit | unit (fake resolver counting calls) + existing list tests | `--test test/orchestrators/plugin/list-flow.test.ts` | partly |
| SCACHE-03 | per command, next `list`/`search`/completion is fresh | unit per command (two cache instances = two processes) + cucumber | orchestrator tests; `npm run test:cucumber:profile -- features/plugin/…` | ❌ |
| SCACHE-04 | catalog change, `plugin-clones/` change, implementation switch → fresh; TTL fallback | unit with injected clock | `--test test/shared/completion-cache.test.ts` | partly (TTL exists) |
| SCACHE-05 | missing, corrupt, other-schema file → rebuild, no error; write failure logged | unit | same | partly |
| SCACHE-06 | linked `cache/` or `cache/plugins` → no write or unlink outside | unit with real temp dirs | `--test test/persistence/locations.test.ts` | ❌ case |
| SPD-01 | with a current cache, a filtered search composes no plugin files | unit (resolver spy) | `--test test/orchestrators/plugin/search.test.ts` | ❌ case |
| SPD-02 | budgets met | manual, operator script | `PI_CODING_AGENT_DIR=… node test/live-uat/search-timing.mjs` | script exists; needs a filtered row and an owned catalog |
| SCMD-05 | scenarios | cucumber | `npm run test:cucumber` | ❌ |
| SDOC-04 | documents | review + `test:architecture` doc checks | `npm run test:unpaired` | - |

### Sampling rate

- Per task commit: the pre-commit hook (`npm run check:commit`) plus the quick run above.
- Per wave merge: `npm run check`.
- Phase gate: `npm run check` green, then the timing script on the operator's machine.

### Wave 0 gaps

- [ ] A spike that times composing 5,000 rows from facts (A1).
- [ ] `test/orchestrators/plugin/candidate-facts.test.ts` (new pair).
- [ ] A two-instance helper that shares one cache file to stand for two processes.
- [ ] The timing script's owned (`file://`) catalog, if D2 is accepted.

## Security Domain

| ASVS category | Applies | Control |
|---|---|---|
| V2, V3, V4 | no | - |
| V5 Input validation | yes | TypeBox check of every cache file; drop and rebuild on mismatch |
| V6 Cryptography | no | - |
| V12 Files | yes | `assertPathInside` from `extensionRoot` (T-01-02); atomic writes |

| Threat | STRIDE | Mitigation |
|---|---|---|
| Linked `cache/` writes or deletes outside the scope | Tampering | Walk from `extensionRoot` (§8) |
| A repository ships a forged project cache file | Spoofing (wrong status shown) | Stamps include inode and ns mtime of the user's own files; a shipped file never matches; schema check |
| A cache failure hides a failed catalog | Repudiation of errors | Never store failed reads; `list`/`search` read the catalog each run |

## Package Legitimacy Audit

No package is installed in this phase. **Removed:** none. **Flagged:** none.

## Sources

### Primary (HIGH)
- Code read this session: `shared/completion-cache.ts`, `edge/completions/data.ts`, `orchestrators/edge-deps.ts`, `orchestrators/plugin/{list-flow,list-installed-row,list-candidate-row,list-candidate-version,plugin-state-classifier,mcp-verdict-read,install-flow-results,install-flow-ledger,install-flow-dependency-ledger,update-swap,update-flow,clone-gc,clone-cache,fetch,enable-disable,prune,uninstall}.ts`, `orchestrators/mcp/recorded-servers.ts`, `orchestrators/marketplace/{add,remove,update}.ts`, `orchestrators/reset/reset.ts`, `persistence/locations.ts`, `shared/{path-safety,path-containment,atomic-json}.ts`, `domain/{source,manifest-cache}.ts`, `index.ts`, `edge/register.ts`, `.fallowrc.json`.
- Probes: `/tmp/claude-1000/s/148827282301/scratchpad/p6probe/mtime.mjs`, `parse.mjs`, `link.mjs`.
- Records: `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`, `.planning/phases/05-plain-scan-and-match-fields/05-CONTEXT.md`, `.planning/codebase/CONCERNS.md`.

### Secondary / tertiary
- None. No web source was needed.

## Metadata

**Confidence breakdown:**
- Row inputs and command matrix: HIGH (read with line numbers).
- Stamps: HIGH for Linux tmpfs and xfs (probe); MEDIUM for macOS and Windows (not probed).
- Design numbers: MEDIUM (synthetic probe plus the Phase 3 record).

**Research date:** 2026-12-15
**Valid until:** the Phase 5 merge (line numbers will shift); design findings stay valid about 30 days.
