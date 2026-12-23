# Roadmap Archive: plugin-search Plugin Search

**Archived:** 2026-12-16
**Status:** completed on branch `features/plugin-search`, PR [#374](https://github.com/acolomba/pi-claude-marketplace/pull/374)

## Milestone: plugin-search -- Plugin Search (completed 2026-12-16)

**Milestone goal:** Add `/claude:plugin search <term>... [--scope user|project]`,
a fast search that uses no network, over the names, display names,
descriptions, and marketplace names of every plugin in every marketplace
catalog and of every installed plugin.

Inputs: `.planning/PROJECT.md` (Current Milestone) and
`.planning/REQUIREMENTS.md` (33 requirements: SRCH-01..10, RANK-01..04,
SROW-01..05, SIDX-01..05, SPD-01..02, SCMD-01..04, SDOC-01..03). No research
ran: the evidence is the 2026-12-13 handoff brief and the MiniSearch 7.2.0
spike that REQUIREMENTS.md summarizes.

On 2026-12-15 the maintainer reviewed the decision log after Phases 1 to 4
and added Phases 5 and 6 (14 new requirements: SCAN-01..03, SMF-01..03,
SCACHE-01..06, SCMD-05, SDOC-04). SIDX-01..05 are retired, and SPD-01 and
SPD-02 are open again. The evidence is in REQUIREMENTS.md (Review of
2026-12-15).

### Order and gates

Phases run in numeric order, one at a time, because each one builds on the
code of the one before it. The index comes first, because the command stands
on it: Phase 1 builds the index, keeps it current, and gives the query that
reads the index before anything else (SPD-01). Phase 2 builds the command that
a user sees: the matching, the ranking, the new result row, the merge with
installed plugins, and the reports for a search with no match and for a
catalog that cannot be read. Phase 3 adds the status filters and the row
limit, completes the command line, `help`, and the completions, measures the
speed on a large catalog, and closes the scenario set (SCMD-04).
Documentation is last.

Phases 5 and 6 come from the review of 2026-12-15 and run after Phase 4, in
order. Phase 5 removes the index, so the search scans each catalog, and adds
the two match fields of upstream's filter. Phase 6 moves the plugin status
cache below the edge layer, makes `list` and `search` read it, and checks
that the next read after every command is right. Each of the two phases
updates the documents that its change makes wrong, and Phase 6 checks the
whole set (SDOC-04). The milestone is audited and closed again after Phase 6.

SRCH-01 is the whole command line, so it maps to Phase 3, where its last flag
lands. Phase 2 runs the command with its terms and `--scope` only.

| Phase | Main code area | Open questions its discuss step answers | Research flag |
| --- | --- | --- | --- |
| 1 | a new index module and its tests; `package.json` and `package-lock.json` (the new runtime dependency); the `dropMarketplaceCache` call sites in `orchestrators/marketplace/add.ts`, `update.ts`, and `remove.ts`, and the commands that run their code; `orchestrators/reset/` | none of REQUIREMENTS.md's; the library (MiniSearch 7.2.0 is the starting design), the index file's name and format stamp, and the layer of the index module | light |
| 2 | `edge/router.ts`; a new search handler under `edge/handlers/plugin/`; a new search orchestrator; the row classification it shares with `list`; the notification family (the new result row and its JSON strategy); `features/plugin/` | SROW-01 and SROW-03 (the row grammar, and whether a row shows the description); SRCH-06 (the wording of a search with no match); SRCH-08 (how an unreadable catalog is reported); RANK-04 (the order of equal matches) | light (what the `/plugin` panel's filter matches and how it orders, for the decision record) |
| 3 | `edge/flag-catalog.ts`; the search handler and orchestrator; `edge/completions/`; a speed measurement; `features/plugin/` | SRCH-09 (the default row limit, and how a cut list says what it left out); SPD-02 (the time budget and the catalog size) | no |
| 4 | `docs/output-catalog.md`, `README.md`, `README.*.md`, `CHANGELOG.md`, `.planning/PROJECT.md`, `AGENTS.md`, `.planning/codebase/` | none | no |
| 5 | `domain/search-index.ts` and `persistence/search-index-io.ts` (removed, with their tests and their call sites in the marketplace commands, plugin update, and `reset`); `package.json` and `package-lock.json`; `orchestrators/plugin/search.ts`; `domain/search-match.ts`; the catalog entry schema (`displayName`); the search handler; `features/plugin/`; the documents that name the index | SCAN-03 (the longest term) | no (the upstream filter was read on 2026-12-15) |
| 6 | `shared/completion-cache.ts` and the cache fill in `edge/completions/data.ts`; `orchestrators/plugin/list-flow.ts` and its row modules; `orchestrators/plugin/search.ts`; every orchestrator that changes a plugin's row; `persistence/locations.ts` (the cache folder); `test/live-uat/search-timing.mjs`; `features/` | SCACHE-04 (the stamped files and the time limit); SPD-02 (the budget of a search with a status filter) | yes (which commands change a row, and which of them drop the cache today) |

### Milestone rules

- **Green gate.** Every phase leaves `npm run check` green on the combined
  tree. A new source file comes with its paired test, and direct coverage
  stays at 100% for each pair. Phase 5 removes the runtime
  dependency that Phase 1 added.
- **Behavioral tests.** A change to `/claude:plugin` behavior that a user can
  see comes with a cucumber scenario under `features/` that fails without the
  change (AGENTS.md). Phase 1 changes no output, so unit tests prove its
  rules. Phases 2 and 3 add their scenarios under `features/plugin/`, and
  SCMD-04, in Phase 3, checks the whole set.
- **No network (NFR-5).** `search` reads local files only: each catalog,
  `state.json`, the config files, and what the shown rows need. A scenario shows that the git host receives no request.
- **Containment and atomic writes (NFR-10, NFR-1).** The search keeps no index
  file (Phase 5). The status cache of Phase 6 is the one file that it writes.
  It sits under
  `<scopeRoot>/pi-claude-marketplace/` and is written through
  `shared/atomic-json.ts`.
- **Upstream parity.** Claude Code 2.1.346 has no search subcommand. Its only
  search is the type-to-filter of the `/plugin` panel. `search` is a Pi-side
  addition, like `browse` and `fetch`, and not a divergence, but it still
  needs a recorded decision.
- **Open questions.** The six "per discuss" questions of REQUIREMENTS.md are
  answered in the discuss step of the phase that owns the requirement (see the
  table) and recorded in PROJECT.md as decisions. This roadmap decides none of
  them.
- **Decision rows.** Each discuss step records its decisions when it makes
  them: Phase 1 the runtime dependency, Phase 2 the Pi-side addition and the
  NFR-5 entry. Phase 4 checks their wording (SDOC-03).
- **Out of scope.** Type-to-filter in `browse`, an LLM tool for search,
  indexing `tags` or `keywords`, a network refresh before a search, and a
  search of one marketplace (SRCH-F1).
- **Release.** The version bump offer belongs to the pull request step, not
  to a phase.

- [x] **Phase 1: Search Index** - Each recorded catalog has a current index of plugin names and descriptions, and a query reads the index before anything else (completed 2026-12-14)
- [x] **Phase 2: Search Command** - A user runs `/claude:plugin search <term>...` and reads one ranked list from every catalog and every installed plugin (completed 2026-12-14)
- [x] **Phase 3: Filters, Limit, and Speed** - The status filters and a row limit narrow a search, `help` and the completions show the full command line, and a measurement shows the speed (completed 2026-12-14)
- [x] **Phase 4: Documentation** - The output catalog, the READMEs, the CHANGELOG, the decision rows, `AGENTS.md`, and the codebase map describe `search` (completed 2026-12-14)
- [x] **Phase 5: Plain Scan and Match Fields** - The search scans each catalog with no index and no search library, and a term also matches the display name and the marketplace name (completed 2026-12-15)
- [x] **Phase 6: Shared Status Cache** - `list` and `search` read a plugin's status from one cache, which checks itself on every read, so it is right after every command (completed 2026-12-16)

## Phase Details

### Phase 1: Search Index

**Goal**: Each marketplace catalog that a scope records has a search index of its plugin names and descriptions, in a file under the scope's extension root and in memory. The index stays current with the catalog, and a query reads the index before anything else, with no network and with no plugin resolved on disk.
**Depends on**: Nothing (first phase)
**Requirements**: SIDX-01, SIDX-02, SIDX-03, SIDX-04, SIDX-05, SPD-01
**Open questions**: None of REQUIREMENTS.md's. The discuss step confirms the library (MiniSearch 7.2.0 is the starting design), names the index file and its format stamp, and places the index module in the layers. It records the new runtime dependency as a decision.
**Research flag**: Light. Check how a saved MiniSearch 7.2.0 index records its version and options, for the older-format rule of SIDX-05.
**Notes**: `shared/completion-cache.ts` is the model. It already keeps one plugin index per scope and marketplace, in memory and in a file with a schema version, and its `dropMarketplaceCache` call sites in `marketplace add`, `update`, and `remove` show where this index is rewritten or dropped. The spike settings in REQUIREMENTS.md are the starting point. The index holds names and descriptions only, never `tags` or `keywords`. `reset`'s sweep already clears the extension root, so the SIDX-05 removal may need only a test. The query returns its hits as keys, and Phase 2 composes rows from those hits alone.
**Success Criteria** (what must be TRUE):
  1. After `marketplace add`, the scope's extension root holds one index file for that marketplace, written atomically, and the index holds each plugin's name and description and no other field (SIDX-01, SIDX-02).
  2. `marketplace update` rewrites that index, and `marketplace remove` deletes it. Every command that runs their code leaves the same result, such as an install that adds the marketplace to its scope, the marketplace sync of `plugin update`, `apply` and autoapply, `import`, `reset`'s rebuild, and the background autoupdate (SIDX-03).
  3. When another Pi process or a hand edit changes a catalog, the next query sees a new size or modification time and rebuilds that index before it answers. A missing, unreadable, or older-format index file is rebuilt the same way, and the query still answers. `reset` removes every index file with the other derived files (SIDX-04, SIDX-05).
  4. A query answers from the index files and each catalog's size and modification time alone, with no network. It returns each hit as marketplace, scope, and plugin name, and it opens no plugin directory and resolves no plugin, so a caller composes a row only for a hit it shows (SPD-01).
**Plans**: 5/5 plans complete in 4 waves

- [x] 01-01-PLAN.md — MiniSearch, the index modules, and the `marketplace add` writer (wave 1)
- [x] 01-02-PLAN.md — Word rules for any term, the memory copy, and the staleness checks (wave 2)
- [x] 01-03-PLAN.md — The `marketplace update` and `plugin update` writers (wave 2)
- [x] 01-04-PLAN.md — `drop` in `marketplace remove` and `reset`, and the catalog-only proof (wave 3)
- [x] 01-05-PLAN.md — The check under real Pi and the phase gate (wave 4)

### Phase 2: Search Command

**Goal**: A user runs `/claude:plugin search <term>... [--scope user|project]` and reads one ranked list of the plugins that match, from every catalog that the consulted scopes record and from every installed plugin, in every output mode, with no network.
**Depends on**: Phase 1
**Requirements**: SRCH-02, SRCH-03, SRCH-04, SRCH-05, SRCH-06, SRCH-07, SRCH-08, RANK-01, RANK-02, RANK-03, RANK-04, SROW-01, SROW-02, SROW-03, SROW-04, SCMD-03
**Open questions**: The row grammar, and whether a row shows the plugin's description (SROW-01, SROW-03); the wording of a search with no match (SRCH-06); how a catalog that cannot be read is reported (SRCH-08); the order of equal matches (RANK-04). The discuss step also records `search` as a Pi-side addition to Claude Code's command set, and its entry in the NFR-5 list of commands that use no network.
**Research flag**: Light. Check with `.agents/skills/claude-code-compat-research` what the type-to-filter of Claude Code's `/plugin` panel matches and how it orders its results. The docs do not say, but the installed binary may. This is evidence for the decision record and an input to the row and tie-order questions.
**Notes**: The new result row names the plugin as `plugin@marketplace`, because `list` names the marketplace once above its plugins, and a search list mixes marketplaces. Status, version, and reasons come from the classification that `list` uses, so the two commands never disagree (SROW-02). The rows go through the notification chokepoint, so the JSON strategy carries them too (IL-2). MiniSearch has no phrase search, so a quoted phrase is an AND of its words plus a check that the phrase appears in the stored name or description. An installed plugin that its catalog dropped is in no index, so the search must also match the scope's installed records. BLOCK F in `eslint.config.js` gates every new orchestrator module from its first commit, so the search orchestrator stays out of `NETWORK_SEAMS`. This phase parses the terms and `--scope`; Phase 3 adds the filter and limit flags.
**Success Criteria** (what must be TRUE):
  1. `/claude:plugin search <term>...` lists every plugin whose name or description holds each term, ignoring case, as a whole word or as a substring, and a quoted term matches only that exact phrase. The search covers every catalog that the consulted scopes record and every installed plugin, with one row per marketplace, scope, and name. An installed plugin that its catalog dropped still shows, with `{not in manifest}` as in `list` (SRCH-02, SRCH-03, SRCH-04, SRCH-05).
  2. The rows make one flat list across all marketplaces and both scopes, best match first: a match in the name ranks above a match in the description, and a whole word ranks above a substring. Equal matches follow the order that discuss fixes, so the same search over the same catalogs prints the same list (RANK-01, RANK-02, RANK-03, RANK-04).
  3. Each row names the plugin as `plugin@marketplace` and carries the glyph, scope, status, version, and reasons that `list` shows for the same plugin in the same scope, in the grammar that discuss fixes, with or without the description as discuss decides. In `json` and `rpc` modes, the JSON strategy carries the same rows in rank order (SROW-01, SROW-02, SROW-03, SROW-04).
  4. A search with no match prints one info line and no rows. A catalog that cannot be read is reported, and the other marketplaces still show their matches. A search sends no network request, and a git-source plugin with no clone shows as `(remote)`, as in `list` (SRCH-06, SRCH-07, SRCH-08).
  5. In a scope of another generation, `search` refuses with the `reset` remedy, as every command except `reset`, `help`, and `reload` does. Each behavior of this phase has a cucumber scenario under `features/plugin/` that fails without the change (SCMD-03).
**Plans**: 4/4 plans complete in 3 waves

- [x] 02-01-PLAN.md — A selection on `list`'s row source, and the match and rank module (wave 1)
- [x] 02-02-PLAN.md — The `plugin-search` output kind: text, JSON, schema, and docs (wave 1)
- [x] 02-03-PLAN.md — The `search` command end to end, with its first scenarios and decision rows (wave 2)
- [x] 02-04-PLAN.md — The remaining scenarios for match, rank, output forms, and failed catalogs (wave 3)

### Phase 3: Filters, Limit, and Speed

**Goal**: A user narrows a search with the status filters of `list` and with a row limit, and `help` and the completions show the full command line. A recorded measurement shows that a search on a large catalog stays within its time budget.
**Depends on**: Phase 2
**Requirements**: SRCH-01, SRCH-09, SRCH-10, SPD-02, SCMD-01, SCMD-02, SCMD-04
**Open questions**: The default row limit, and how a cut list says how many matches it left out (SRCH-09); the time budget and the catalog size of the measurement (SPD-02).
**Research flag**: None.
**Notes**: The filters reuse the flag entries and status buckets of `list` in `edge/flag-catalog.ts`. The limit applies after the ranking and the filters, and the search composes rows only for the rows it shows (the SPD-01 contract from Phase 1). The spike measured 5,000 synthetic plugins: build 470 ms, `loadJSON` 150 ms, worst-case query 25 ms. The measurement runs the whole search through the command, and the plan decides where it is recorded. If the search misses the budget, this phase changes the index or the query until it meets the budget. SCMD-04 closes here: the scenarios of Phases 2 and 3 together cover each behavior it lists.
**Success Criteria** (what must be TRUE):
  1. `/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]` runs as written. With no `--scope`, it searches both scopes, and a search with no term is a usage error (SRCH-01).
  2. Each status filter keeps only the matches with that status, and two filters keep the matches of either one, as in `list` (SRCH-10).
  3. A search shows at most the default number of rows, and `--limit <n>` sets another number. A cut list says how many matches it left out, in the wording that discuss fixes, and the search composes rows only for the rows it shows (SRCH-09).
  4. `/claude:plugin help` lists `search`, and `/claude:plugin help search` shows its usage. The completions offer `search` and each of its flags, and the flag catalog is their one source (SCMD-01, SCMD-02).
  5. A recorded measurement shows that a search meets the agreed time budget on a catalog of the agreed size. Cucumber scenarios under `features/plugin/` cover the matching, the ranking, the merge with installed plugins, the filters, the limit, the search with no match, and the absence of network requests, and each one fails without the change (SPD-02, SCMD-04).
**Plans**: 7/7 plans complete in 4 waves

- [x] 03-01-PLAN.md — The row source names its row candidates for each selection (wave 1)
- [x] 03-02-PLAN.md — The `not shown` count of a cut search: text, JSON, schema, and docs (wave 1)
- [x] 03-03-PLAN.md — The row limit in the search, with rows composed only for the rows shown (wave 2)
- [x] 03-04-PLAN.md — The status filters and `--limit` on the command line (wave 3)
- [x] 03-05-PLAN.md — `help search` and the help usage lines (wave 4)
- [x] 03-06-PLAN.md — The timing script and the recorded measurement (wave 4)
- [x] 03-07-PLAN.md — No completion after `--limit` (wave 4)

### Phase 4: Documentation

**Goal**: The output catalog, the READMEs, the CHANGELOG, the recorded decisions, `AGENTS.md`, and the codebase map describe `search` and its index as they stand.
**Depends on**: Phase 3
**Requirements**: SROW-05, SDOC-01, SDOC-02, SDOC-03
**Open questions**: None.
**Research flag**: None.
**Notes**: The `readme` and `changelog` skills govern the writing, and every `README.*.md` translation stays in step with `README.md`. The decision rows are recorded when each discuss step makes them (Phase 1 and Phase 2); this phase checks their wording and adds what is missing. The NFR-5 constraint text in PROJECT.md and `AGENTS.md` names `search` beside `list`. The version bump offer belongs to the pull request step.
**Success Criteria** (what must be TRUE):
  1. `docs/output-catalog.md` documents the new result row and each output of `search`: the ranked rows, the line for a search with no match, the report of an unreadable catalog, the note of a cut list, and the usage error (SROW-05).
  2. `README.md` and each `README.*.md` translation document `search`: its terms and quoted phrases, its flags, and that it uses no network (SDOC-01).
  3. `CHANGELOG.md` records the command (SDOC-02).
  4. PROJECT.md holds decision rows for `search` as a Pi-side addition to Claude Code's command set, for its place in the NFR-5 list of commands that use no network, and for the new runtime dependency. The NFR-5 text in PROJECT.md and `AGENTS.md` names `search`, and `AGENTS.md` and `.planning/codebase/` describe the index and the command (SDOC-03).
**Plans**: 3/3 plans complete in 1 wave

- [x] 04-01-PLAN.md — The search section of the output catalog, with its fixtures (wave 1)
- [x] 04-02-PLAN.md — The READMEs, the CHANGELOG entry, and the live-UAT guide (wave 1)
- [x] 04-03-PLAN.md — The decision rows, the NFR-5 line of AGENTS.md, and the codebase map (wave 1)

### Phase 5: Plain Scan and Match Fields

**Goal**: A search finds its matches by scanning the entries of each catalog, with no index file and no search library, prints the same results as before, and also matches a term against a plugin's display name and its marketplace's name.
**Depends on**: Phase 4
**Requirements**: SCAN-01, SCAN-02, SCAN-03, SMF-01, SMF-02, SMF-03
**Open questions**: SCAN-03 (the longest term that a search accepts).
**Research flag**: None. The upstream filter was read from the Claude Code 2.1.322 binary on 2026-12-15, and REQUIREMENTS.md records it.
**Notes**: The removal is a deletion: the `minisearch` dependency, `domain/search-index.ts`, `persistence/search-index-io.ts`, the `searchIndexFile` path, the refresh and drop calls in `marketplace add`, `update`, and `remove`, in plugin update's marketplace sync, and in `reset`, and their tests. The match and the rank already come from `domain/search-match.ts`, so the results do not change (SCAN-02). The extension reads no `displayName` today. A match in the display name ranks as a name match, and a match in the marketplace name ranks below a description match. A row does not show the display name; `list` and `info` do not either, and that gap goes to the backlog. This phase corrects the documents that name the index or MiniSearch (`AGENTS.md`, `.planning/codebase/`, the D-PS-01 row, the READMEs and the CHANGELOG entry if they name it), so that the tree is consistent when the phase ends.
**Success Criteria** (what must be TRUE):
  1. `package.json` and `package-lock.json` do not list `minisearch`, no module imports it, and no command reads, writes, or removes a search index file (SCAN-01).
  2. Every search scenario and unit test that Phases 2 and 3 added still passes with its expected rows, order, and counts unchanged, apart from the tests of the removed modules (SCAN-02).
  3. A term that is longer than the limit is refused with a usage error and the usage text, and a scenario shows it (SCAN-03).
  4. `search <term>` lists a plugin whose `displayName` holds the term, ranked with the name matches, and a plugin whose marketplace name holds the term, ranked below the description matches. Scenarios show both (SMF-01, SMF-02).
  5. The D-PS-02 row in PROJECT.md states the upstream filter as read on 2026-12-15, and a new decision row records the removal of the index and reverses D-PS-01 (SMF-03).
**Plans**: 6/6 plans complete in 5 waves

- [x] 05-01-PLAN.md — The search scans with no saved data, and the marketplace and update commands stop writing it (wave 1)
- [x] 05-02-PLAN.md — A term of more than 256 code points is refused (wave 1)
- [x] 05-03-PLAN.md — The two index modules, the library, and the index path are removed (wave 2)
- [x] 05-04-PLAN.md — A term matches the display name (wave 3)
- [x] 05-05-PLAN.md — A term matches the marketplace name, ranked below a description match (wave 4)
- [x] 05-06-PLAN.md — The decision rows, the codebase map, the timing script, the READMEs, and the CHANGELOG entry (wave 5)

### Phase 6: Shared Status Cache

**Goal**: `list`, `search`, and the completions compose a plugin's row from one cache of plugin facts for each scope and marketplace, the next read after every command is right, and a search with a status filter meets a time budget.
**Depends on**: Phase 5
**Requirements**: SCACHE-01, SCACHE-02, SCACHE-03, SCACHE-04, SCACHE-05, SCACHE-06, SPD-01, SPD-02, SCMD-05, SDOC-04
**Open questions**: none. SCACHE-04 (the files that stamp the cache, and its time limit) is settled by D-PS-14, and SPD-02 (the budget of a search with a status filter) by D-PS-06.
**Research flag**: Yes. Research lists every command and background step that can change a plugin's status, version, reasons, or description in a scope and marketplace, and says for each one whether it drops the cache today. A first look on 2026-12-15 found no cache call in `fetch`, `enable`, `disable`, and the cleanup of unused plugin clones.
**Notes**: Before this phase, the cache was the plugin index of `shared/completion-cache.ts`: name, status, and version for each scope and marketplace, in memory and in a file, 10 minutes at most, stamped with the active MCP implementation. The code that filled it was in `edge/completions/data.ts`, which an orchestrator may not import, so the fill moved down a layer. The maintainer accepted on 2026-12-15 that the cache holds the whole row; the discuss step changed this to what a row needs from the plugin's files (D-PS-13, P6-DC-01). The maintainer also accepted that a change made outside the extension's commands can show late, within the time limit. `list` must print the same rows as before. The linked `cache/` folder (T-01-02) is fixed here for every cache file. The timing script runs again, and D-PS-05 and D-PS-06 are updated.
**Success Criteria** (what must be TRUE):
  1. One module below the edge layer fills the cache, and `list`, `search`, and the completions all read a plugin's status through it (SCACHE-01).
  2. With a current cache, `list` and `search`, with any status filter, read no file of a plugin they print or count, and their rows equal the rows before the change. A marketplace from a local folder is the exception, because its files are read each time, D-PS-15 (SCACHE-02, SPD-01).
  3. For each command that SCACHE-03 names, a test shows that a `list` or a `search` right after the command prints the new status (SCACHE-03).
  4. A catalog that changed on disk, a cache file that does not load, and a cache of another format each give a fresh read with no error (SCACHE-04, SCACHE-05).
  5. With `cache/` or a folder under it replaced by a link, no command writes or removes a file outside the scope's extension root (SCACHE-06).
  6. The timing script's recorded run meets the budgets, with a budget for a search with a status filter (SPD-02).
  7. Scenarios cover a `list` and a `search` after a status change, and the documents describe the search and the cache as they stand (SCMD-05, SDOC-04).
**Plans**: 10/10 plans complete in 8 waves

- [x] 06-01-PLAN.md — The speed of 5,000 rows composed from facts is measured, and the rows of plugins that are not installed come from facts (wave 1)
- [x] 06-02-PLAN.md — A linked cache folder is refused, and the removal of the unused file of marketplace names is gone (wave 2)
- [x] 06-03-PLAN.md — `list` keeps the facts in a cache, in memory and in a file, that checks itself on every read (wave 3)
- [x] 06-04-PLAN.md — A failed cache removal after an install goes to the debug log only (wave 3)
- [x] 06-05-PLAN.md — The tests of the commands check the cache file and not the index of the completions (wave 4)
- [x] 06-06-PLAN.md — The rows of installed plugins take the state of the catalog version from the facts (wave 4)
- [x] 06-07-PLAN.md — The search, the browser, and the LLM tool read the cache (wave 5)
- [x] 06-08-PLAN.md — The completions read the facts, and their own index is removed (wave 6)
- [x] 06-09-PLAN.md — After each command, two Pi processes list the new rows (wave 7)
- [x] 06-10-PLAN.md — The timing run, the decision rows, the codebase map, the READMEs, and the CHANGELOG entry (wave 8)

## Progress

| Phase | Plans Complete | Status | Completed |
| --- | --- | --- | --- |
| 1. Search Index | 5/5 | Complete    | 2026-12-14 |
| 2. Search Command | 4/4 | Complete    | 2026-12-14 |
| 3. Filters, Limit, and Speed | 7/7 | Complete    | 2026-12-14 |
| 4. Documentation | 3/3 | Complete    | 2026-12-14 |
| 5. Plain Scan and Match Fields | 6/6 | Complete    | 2026-12-15 |
| 6. Shared Status Cache | 10/10 | Complete    | 2026-12-16 |
