# Requirements Archive: plugin-search Plugin Search

**Archived:** 2026-12-15
**Status:** SHIPPED
**Outcome:** 32 of 33 requirements pass in full. SPD-01 passes in part: a search with `--available`, `--unavailable`, `--partial`, or `--remote` composes every match (D-PS-05). The audit is in [plugin-search-MILESTONE-AUDIT.md](plugin-search-MILESTONE-AUDIT.md).

The next milestone writes a new `.planning/REQUIREMENTS.md`.

---

# Requirements: pi-claude-marketplace, milestone plugin-search (Plugin Search)

**Defined:** 2026-12-13
**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

**Milestone goal:** add `/claude:plugin search <term>... [--scope user|project]`, a fast search that uses no network, over the plugin names and descriptions of every marketplace catalog and every installed plugin.

**Evidence:** the 2026-12-13 handoff brief. Upstream (Claude Code 2.1.346): `claude plugin --help` lists no search subcommand, and the only search is type-to-filter in the `/plugin` panel, whose matched fields and ordering are not documented. A spike with MiniSearch 7.2.0 in a scratch directory: four fields (`name`, `description`, and a suffix-expanded copy of each for substring matches), boosts name 8, name substring 2, description 2, description substring 0.5, `prefix: true`, `combineWith: "AND"`. At 5,000 synthetic plugins: build 470 ms, serialize 195 ms (2.7 MB of JSON), `loadJSON` 150 ms, worst-case query 25 ms. MiniSearch has no phrase search, so a quoted phrase is an AND of its words plus a check that the phrase appears in the stored name or description. No domain research ran.

**Open decisions:** a requirement that says "per discuss" depends on a question the owning phase answers in discuss and records as a decision. The open questions are: the exact grammar of a result row and whether it shows the description (SROW-01, SROW-03); the default row limit and how a cut list is reported (SRCH-09); the wording of a search with no match (SRCH-06); how an unreadable catalog is reported (SRCH-08); the order of equal matches (RANK-04); and the time budget and catalog size of the measurement (SPD-02).

**Starting design:** MiniSearch 7.2.0 (TypeScript, MIT, no dependencies) as a new runtime dependency. One index file per scope and marketplace under the scope's extension root, also held in memory. The `dropMarketplaceCache` call sites of `shared/completion-cache.ts` are the model for the rewrite and the drop. The design is open to refinement in discuss and plan; the requirements below are not.

## v1 Requirements

### Search command (SRCH)

- [x] **SRCH-01**: User can run `/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]`. With no `--scope`, it searches both scopes. A search with no term is a usage error.
- [x] **SRCH-02**: A plugin matches when every term appears in its name or its description, ignoring case, as a whole word or as a substring.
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

- [x] **SIDX-01**: An established TypeScript search library indexes plugin names and descriptions, and only those two fields.
- [x] **SIDX-02**: The index is one file per scope and marketplace under the scope's extension root, written atomically, and also held in memory.
- [x] **SIDX-03**: `marketplace add`, `marketplace update`, and `marketplace remove`, and every command that runs their code, rewrite or drop the marketplace's index.
- [x] **SIDX-04**: Each search compares the catalog's size and modification time with the index, so a change that another Pi process or a hand edit made rebuilds the index.
- [x] **SIDX-05**: A missing, unreadable, or older-format index file is rebuilt and never fails the search. `reset` removes the index with the other derived files.

### Speed (SPD)

- [x] **SPD-01**: A search queries the index first and composes rows only for the hits it shows. It resolves no other plugin on disk.
- [x] **SPD-02**: A recorded measurement shows that a search meets a time budget on a large catalog. The budget and the catalog size are per discuss.

### Command surface (SCMD)

- [x] **SCMD-01**: `/claude:plugin help` lists `search`, and `/claude:plugin help search` shows its usage.
- [x] **SCMD-02**: The completions offer `search` and each of its flags, and the flag catalog is their one source.
- [x] **SCMD-03**: In a scope of another generation, `search` refuses with the `reset` remedy, as every command except `reset`, `help`, and `reload` does.
- [x] **SCMD-04**: Cucumber scenarios under `features/plugin/` cover the matching, the ranking, the merge with installed plugins, the filters, the limit, the search with no match, and the absence of network requests. Each fails without the change.

### Documentation (SDOC)

- [x] **SDOC-01**: `README.md` and its translations document `search`.
- [x] **SDOC-02**: `CHANGELOG.md` records the command.
- [x] **SDOC-03**: Decision rows record `search` as a Pi-side addition to Claude Code's command set, its place in the NFR-5 list of commands that use no network, and the new runtime dependency. `AGENTS.md` and `.planning/codebase/` describe the result.

## Future Requirements

### Search command

- **SRCH-F1**: User can limit a search to one marketplace, as `list <marketplace>` does. Left out on 2026-12-13 when the requirements were scoped.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Type-to-filter in `browse` | Decided 2026-12-13: the command only. The maintainer will rewrite the browse TUI after this work. |
| An LLM tool for search | Decided 2026-12-13: not in this milestone. The two read-only tools stay as they are. |
| Indexing `tags` or `keywords` | Decided 2026-12-13: names and descriptions only, although upstream defines both fields. |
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
| SIDX-01 | Phase 1 | Complete |
| SIDX-02 | Phase 1 | Complete |
| SIDX-03 | Phase 1 | Complete |
| SIDX-04 | Phase 1 | Complete |
| SIDX-05 | Phase 1 | Complete |
| SPD-01 | Phase 1 | Complete |
| SPD-02 | Phase 3 | Complete |
| SCMD-01 | Phase 3 | Complete |
| SCMD-02 | Phase 3 | Complete |
| SCMD-03 | Phase 2 | Complete |
| SCMD-04 | Phase 3 | Complete |
| SDOC-01 | Phase 4 | Complete |
| SDOC-02 | Phase 4 | Complete |
| SDOC-03 | Phase 4 | Complete |

**Coverage:**

- v1 requirements: 33 total
- Mapped to phases: 33
- Unmapped: 0

---

*Requirements defined: 2026-12-13*
*Last updated: 2026-12-13 after the roadmap mapped every requirement to a phase*
