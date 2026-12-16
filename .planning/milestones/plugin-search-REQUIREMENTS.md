# Requirements Archive: plugin-search Plugin Search

**Archived:** 2026-12-16
**Status:** SHIPPED
**Outcome:** 42 of 42 active requirements pass. SIDX-01 to SIDX-05 were retired when the maintainer dropped the search index (D-PS-10). The audit is in [plugin-search-MILESTONE-AUDIT.md](plugin-search-MILESTONE-AUDIT.md).

The next milestone writes a new `.planning/REQUIREMENTS.md`.

---

# Requirements: pi-claude-marketplace, milestone plugin-search (Plugin Search)

**Defined:** 2026-12-13
**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

**Milestone goal:** add `/claude:plugin search <term>... [--scope user|project]`, a fast search that uses no network, over the plugin names, display names, descriptions, and marketplace names of every marketplace catalog and every installed plugin.

**Evidence:** the 2026-12-13 handoff brief. Upstream (Claude Code 2.1.346): `claude plugin --help` lists no search subcommand, and the only search is type-to-filter in the `/plugin` panel, whose matched fields and ordering are not documented. A spike with MiniSearch 7.2.0 in a scratch directory: four fields (`name`, `description`, and a suffix-expanded copy of each for substring matches), boosts name 8, name substring 2, description 2, description substring 0.5, `prefix: true`, `combineWith: "AND"`. At 5,000 synthetic plugins: build 470 ms, serialize 195 ms (2.7 MB of JSON), `loadJSON` 150 ms, worst-case query 25 ms. MiniSearch has no phrase search, so a quoted phrase is an AND of its words plus a check that the phrase appears in the stored name or description. No domain research ran.

**Decisions:** a requirement that says "per discuss" depends on a question the owning phase answered in discuss and recorded as a decision (D-PS-01 to D-PS-15). The questions were: the exact grammar of a result row and whether it shows the description (SROW-01, SROW-03); the default row limit and how a cut list is reported (SRCH-09); the wording of a search with no match (SRCH-06); how an unreadable catalog is reported (SRCH-08); the order of equal matches (RANK-04); and the time budget and catalog size of the measurement (SPD-02).

**Starting design** (replaced on 2026-12-15 by a plain scan, SCAN-01): MiniSearch 7.2.0 (TypeScript, MIT, no dependencies) as a new runtime dependency. One index file per scope and marketplace under the scope's extension root, also held in memory. The `dropMarketplaceCache` call sites of `shared/completion-cache.ts` are the model for the rewrite and the drop. The design is open to refinement in discuss and plan; the requirements below are not.

**Review of 2026-12-15:** the maintainer reviewed the decision log (`.planning/milestones/plugin-search-DUBIOUS-CHOICES.md`) after Phases 1 to 4 and changed three things. Phases 5 and 6 carry them out.

- The index is removed. Measured on 2026-12-15 with the production modules: a scan of 5,000 plugins takes 2 to 3 ms; the index answers a rare term in 0.25 ms and a common term in 7 to 14 ms, and its load of 317 ms needs about 150 rare-term searches in one session to pay back. SIDX-01 to SIDX-05 are retired, and SCAN-01 to SCAN-03 replace them.
- A term also matches the display name and the marketplace name, as the filter of Claude Code's `/plugin` panel does (SMF-01 to SMF-03). Read from the Claude Code 2.1.322 binary on 2026-12-15: the panel tests the whole typed text, lowercased, as a substring of the name, the display name, the description, and, on Discover, the marketplace name. It has no fuzzy match, no tags, and no ranking.
- `list` and `search` read a plugin's status from the cache that the completions fill, and the next read after every command is right (SCACHE-01 to SCACHE-06). Each read checks the cache, so no command has to drop it (D-PS-14). SPD-01 and SPD-02 were opened again, in new words.

The new questions for the discuss steps, both settled: the longest term (SCAN-03, 256 characters, D-PS-12), and which files stamp the cache and its time limit (SCACHE-04, D-PS-14).

## v1 Requirements

### Search command (SRCH)

- [x] **SRCH-01**: User can run `/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]`. With no `--scope`, it searches both scopes. A search with no term is a usage error.
- [x] **SRCH-02**: A plugin matches when every term appears in its name or its description, ignoring case, as a whole word or as a substring. SMF-01 and SMF-02 add the display name and the marketplace name.
- [x] **SRCH-03**: A quoted term matches a string with spaces as an exact phrase.
- [x] **SRCH-04**: The search covers every marketplace catalog that the consulted scopes record and every installed plugin, merged by marketplace, scope, and name.
- [x] **SRCH-05**: An installed plugin that the catalog dropped still shows, with its `{not in manifest}` reason as in `list`.
- [x] **SRCH-06**: A search with no match reports one info line and no rows. The wording is per discuss.
- [x] **SRCH-07**: `search` never touches the network. A git-source plugin with no clone shows as `(remote)`, as in `list`.
- [x] **SRCH-08**: A marketplace whose catalog cannot be read is reported and does not hide the results of the other marketplaces. The form of the report is per discuss.
- [x] **SRCH-09**: A search shows at most a default number of rows, and `--limit <n>` sets another number. A cut list says how many matches it left out. The default and the wording are per discuss.
- [x] **SRCH-10**: The status filters of `list` (`--installed`, `--available`, `--unavailable`, `--partial`, `--remote`) keep only the matches with that status. Two filters keep the matches of either one, as in `list`.

### Ranking (RANK)

- [x] **RANK-01**: The results are one flat list, best match first, across all marketplaces and both scopes.
- [x] **RANK-02**: A match in the name ranks above a match in the description.
- [x] **RANK-03**: A whole-word match ranks above a substring match.
- [x] **RANK-04**: Equal matches have a fixed order, so the same search over the same catalogs prints the same list. The order is per discuss.

### Result rows (SROW)

- [x] **SROW-01**: Each row names the plugin as `plugin@marketplace` and carries the glyph, scope, status, version, and reasons of a `list` row. The exact grammar is per discuss.
- [x] **SROW-02**: A row's status, version, and reasons equal what `list` shows for the same plugin in the same scope.
- [x] **SROW-03**: Whether a row shows the plugin's description, as a `list` row does, is per discuss.
- [x] **SROW-04**: In `json` and `rpc` modes, the JSON strategy carries the same rows in rank order.
- [x] **SROW-05**: `docs/output-catalog.md` documents the new row form and each output of `search`.

### Index (SIDX)

Retired on 2026-12-15 by the review. Phase 5 removes the index (SCAN-01). The lines stay as the record of what Phase 1 built.

- [x] **SIDX-01**: An established TypeScript search library indexes plugin names and descriptions, and only those two fields.
- [x] **SIDX-02**: The index is one file per scope and marketplace under the scope's extension root, written atomically, and also held in memory.
- [x] **SIDX-03**: `marketplace add`, `marketplace update`, and `marketplace remove`, and every command that runs their code, rewrite or drop the marketplace's index.
- [x] **SIDX-04**: Each search compares the catalog's size and modification time with the index, so a change that another Pi process or a hand edit made rebuilds the index.
- [x] **SIDX-05**: A missing, unreadable, or older-format index file is rebuilt and never fails the search. `reset` removes the index with the other derived files.

### Speed (SPD)

- [x] **SPD-01** (new words on 2026-12-15): A search reads the files of no plugin that it does not show while the status cache is current, with any status filter. With no status filter, or with `--installed` alone, it composes only the rows it shows; with another status filter it composes the rows of all hits from the cache (D-PS-05, D-PS-13). A marketplace from a local folder is the exception: its files are read each time (D-PS-15). Before: "A search queries the index first and composes rows only for the hits it shows. It resolves no other plugin on disk." Phase 3 met that rule only with no status filter or with `--installed` alone (D-PS-05).
- [x] **SPD-02** (new words on 2026-12-15): A recorded measurement shows that a search meets a time budget on a large catalog. The budgets are 150 ms for a narrow search and 300 ms for a one-letter search on 5,000 plugins (D-PS-06, kept by the review). The measurement ran again after Phases 5 and 6. With a current status cache, a one-letter search with `--available` has a budget of 150 ms, and a narrow one has 300 ms (D-PS-06).

### Plain scan (SCAN)

- [x] **SCAN-01**: The search finds its matches by reading the entries of each catalog, with no index: no search library, no index file, and no command that writes or drops one. `minisearch` leaves `package.json` and `package-lock.json`.
- [x] **SCAN-02**: The change keeps every result. For the same terms, flags, and catalogs, a search prints the same rows in the same order with the same count as before the change.
- [x] **SCAN-03**: A term longer than a fixed number of characters is a usage error. The number is per discuss.

### Match fields (SMF)

- [x] **SMF-01**: A term also matches a plugin's display name, the `displayName` of its catalog entry. Such a match ranks as a match in the name.
- [x] **SMF-02**: A term also matches the name of the plugin's marketplace. Such a match ranks below a match in the description.
- [x] **SMF-03**: The D-PS-02 decision row states the filter of Claude Code's `/plugin` panel as read from the 2.1.322 binary on 2026-12-15, and the two differences that stay: several terms, and the ranking.

### Status cache (SCACHE)

- [x] **SCACHE-01**: `list`, `search`, and the completions read a plugin's status from one cache for each scope and marketplace, held in memory and in a file. The code that fills the cache sits below the edge layer.
- [x] **SCACHE-02**: The cache holds what a row needs from the plugin's files (its state, unsupported kinds, reasons, and version, D-PS-13), so `list` and `search` print a plugin's row with no read of the plugin's files while the cache is current. A marketplace from a local folder is not cached for them (D-PS-15). Each command prints the same rows as before the change.
- [x] **SCACHE-03**: After every command that can change a plugin's row, the next read is right, in the same Pi process and in another one. Each read checks the cache, so no command has to drop it (D-PS-14). The commands: `install`, `uninstall`, `update`, `reinstall`, `enable`, `disable`, `fetch`, `prune`, `import`, `apply`, `reset`, a load with `autoapply`, the background autoupdate, and `marketplace add`, `remove`, `update`, and `autoupdate`, with the dependency plugins that each one installs, moves, or removes. For each command, a test shows that the next read is fresh.
- [x] **SCACHE-04**: A change that no command of the extension made shows at once when it changes a file that the cache is stamped with, and within the cache's time limit otherwise. The cache is stamped with the catalog file, the root folder of the marketplace, the folder of the plugin clones, the marketplace record, and the MCP implementation, and the limit is ten minutes (D-PS-14).
- [x] **SCACHE-05**: A cache file that is missing, unreadable, or of another format is rebuilt and never fails a command.
- [x] **SCACHE-06**: No cache file is written or removed outside the scope's extension root when `cache/` or a folder under it is a link (threat T-01-02 of Phase 1).

### Command surface (SCMD)

- [x] **SCMD-01**: `/claude:plugin help` lists `search`, and `/claude:plugin help search` shows its usage.
- [x] **SCMD-02**: The completions offer `search` and each of its flags, and the flag catalog is their one source.
- [x] **SCMD-03**: In a scope of another generation, `search` refuses with the `reset` remedy, as every command except `reset`, `help`, and `reload` does.
- [x] **SCMD-04**: Cucumber scenarios under `features/plugin/` cover the matching, the ranking, the merge with installed plugins, the filters, the limit, the search with no match, and the absence of network requests. Each fails without the change.
- [x] **SCMD-05**: Cucumber scenarios under `features/` cover the display-name match, the marketplace-name match, the term that is too long, and a `list` and a `search` after a command that changes a status. Each fails without the change.

### Documentation (SDOC)

- [x] **SDOC-01**: `README.md` and its translations document `search`.
- [x] **SDOC-02**: `CHANGELOG.md` records the command.
- [x] **SDOC-03**: Decision rows record `search` as a Pi-side addition to Claude Code's command set, its place in the NFR-5 list of commands that use no network, and the new runtime dependency. `AGENTS.md` and `.planning/codebase/` describe the result.
- [x] **SDOC-04**: The output catalog, the READMEs, the CHANGELOG entry, the decision rows, `AGENTS.md`, and `.planning/codebase/` describe the search and the cache as Phases 5 and 6 leave them. The D-PS-01 row is marked as reversed.

## Future Requirements

### Search command

- **SRCH-F1**: User can limit a search to one marketplace, as `list <marketplace>` does. Left out on 2026-12-13 when the requirements were scoped.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Type-to-filter in `browse` | Decided 2026-12-13: the command only. The maintainer will rewrite the browse TUI after this work. |
| An LLM tool for search | Decided 2026-12-13: not in this milestone. The two read-only tools stay as they are. |
| Matching `tags` or `keywords` | Decided 2026-12-13: not matched, although upstream defines both fields. Kept on 2026-12-15, when the display name and the marketplace name were added. |
| A network refresh before a search | `search` is in the NFR-5 list of commands that use no network. `marketplace update` refreshes a catalog. |

## Traceability

| Requirement | Phase | Status |
| ----------- | ----- | ------ |
| SRCH-01 | Phase 3 | Complete |
| SRCH-02 | Phase 2 | Complete |
| SRCH-03 | Phase 2 | Complete |
| SRCH-04 | Phase 2 | Complete |
| SRCH-05 | Phase 2 | Complete |
| SRCH-06 | Phase 2 | Complete |
| SRCH-07 | Phase 2 | Complete |
| SRCH-08 | Phase 2 | Complete |
| SRCH-09 | Phase 3 | Complete |
| SRCH-10 | Phase 3 | Complete |
| RANK-01 | Phase 2 | Complete |
| RANK-02 | Phase 2 | Complete |
| RANK-03 | Phase 2 | Complete |
| RANK-04 | Phase 2 | Complete |
| SROW-01 | Phase 2 | Complete |
| SROW-02 | Phase 2 | Complete |
| SROW-03 | Phase 2 | Complete |
| SROW-04 | Phase 2 | Complete |
| SROW-05 | Phase 4 | Complete |
| SIDX-01 | Phase 1 | Retired (Phase 5) |
| SIDX-02 | Phase 1 | Retired (Phase 5) |
| SIDX-03 | Phase 1 | Retired (Phase 5) |
| SIDX-04 | Phase 1 | Retired (Phase 5) |
| SIDX-05 | Phase 1 | Retired (Phase 5) |
| SPD-01 | Phase 6 | Complete |
| SPD-02 | Phase 6 | Complete |
| SCMD-01 | Phase 3 | Complete |
| SCMD-02 | Phase 3 | Complete |
| SCMD-03 | Phase 2 | Complete |
| SCMD-04 | Phase 3 | Complete |
| SDOC-01 | Phase 4 | Complete |
| SDOC-02 | Phase 4 | Complete |
| SDOC-03 | Phase 4 | Complete |
| SCAN-01 | Phase 5 | Complete |
| SCAN-02 | Phase 5 | Complete |
| SCAN-03 | Phase 5 | Complete |
| SMF-01 | Phase 5 | Complete |
| SMF-02 | Phase 5 | Complete |
| SMF-03 | Phase 5 | Complete |
| SCACHE-01 | Phase 6 | Complete |
| SCACHE-02 | Phase 6 | Complete |
| SCACHE-03 | Phase 6 | Complete |
| SCACHE-04 | Phase 6 | Complete |
| SCACHE-05 | Phase 6 | Complete |
| SCACHE-06 | Phase 6 | Complete |
| SCMD-05 | Phase 6 | Complete |
| SDOC-04 | Phase 6 | Complete |

**Coverage:**

- v1 requirements: 47 total (5 retired)
- Mapped to phases: 47
- Unmapped: 0

---

*Requirements defined: 2026-12-13*
*Last updated: 2026-12-15 after the review of the decision log added Phases 5 and 6*
