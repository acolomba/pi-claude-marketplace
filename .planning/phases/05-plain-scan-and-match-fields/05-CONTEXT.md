# Phase 5: Plain Scan and Match Fields - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

The search loses its index and gains two match fields.

- **Scan.** `search` finds its candidates by reading the entries of each catalog, which the catalog loader already holds. `minisearch`, the index modules, the index file path, and every refresh and drop call go.
- **Fields.** A term also matches a plugin's display name (the `displayName` of its catalog entry) and the name of the plugin's marketplace.
- **Cap.** A term that is too long is a usage error.
- **Documents.** This phase corrects every document that the change makes wrong.

Out of this phase: the plugin status cache and the speed of a search with a status filter (Phase 6); showing the display name in a row of `search`, `list`, or `info` (backlog); fuzzy matching, tags, and keywords (the maintainer decided against them on 2026-12-15); the version bump.

Requirements: SCAN-01, SCAN-02, SCAN-03, SMF-01, SMF-02, SMF-03.

</domain>

<decisions>
## Implementation Decisions

The maintainer made the first three decisions on 2026-12-15, in the review of `.planning/DUBIOUS-CHOICES.md` (section "Review outcomes"). The rest are settled here without a prompt and logged as P5-DC entries.

### Decision rows (written to `.planning/PROJECT.md` in this phase)

- **D-PS-10 (maintainer, 2026-12-15): the search scans; the index and MiniSearch are removed.** It reverses D-PS-01. The D-PS-01 row stays and gains a note that D-PS-10 reversed it. Evidence, measured on 2026-12-15 with the production modules on synthetic catalogs, median of 15 runs: a scan takes 0.3 ms at 300 plugins, 2 to 3 ms at 5,000, and 25 to 40 ms at 50,000. The index answers a rare term in 0.2, 0.25, and 2 ms and a common term in 1, 7 to 14, and 130 to 220 ms. Its load takes 46, 317, and 3,200 ms, once in each Pi process, before the file read and the checksum. About 150 rare-term searches in one session pay the load back. The largest real catalog holds 316 plugins.
- **D-PS-11 (maintainer, 2026-12-15): a term also matches the display name and the marketplace name.** This follows the filter of Claude Code's `/plugin` panel. A display-name match ranks as a name match. A marketplace-name match ranks below a description match.
- **D-PS-12 (settled here, P5-DC-01): a term has at most 256 code points.** A longer term is a usage error.
- **D-PS-02:** this row is corrected (SMF-03). Its sentence "Upstream's match rules and order are not documented and could not be read from the binary" is replaced by the evidence below.

### Upstream evidence for D-PS-02 and D-PS-11

Read on 2026-12-15 from the source text inside the Claude Code 2.1.322 binary (the binary that the VS Code extension bundles; the installed 2.1.346 binary is compiled and holds no source text). The docs (read the same day) say only "you can type to search" on Discover and "Type to filter by name or description" on Installed. The changelog entries for 2.1.339 to 2.1.347 name no change to the plugin filter. Confidence: high for 2.1.322, medium-high for 2.1.346.

- The filter lowercases the whole typed text and tests it as a substring. A space is part of the text. There is no fuzzy match and no relevance rank.
- Discover tests `entry.name`, `entry.displayName`, `entry.description`, the plugin's marketplace name and label, and the names under which other marketplaces list the same plugin.
- Installed tests `name`, `displayName`, and `description`.
- Neither tests `tags`, `keywords`, or `category`.
- The filter keeps the list's order: suggested plugins first, then install count, then name.
- `displayName` is an optional string. Claude Code 2.1.322 declares it in the plugin manifest schema as the "Human-readable name shown in UI" that "falls back to `name` when omitted", and the panel's filter reads it from the catalog entry (`entry.displayName`). 15 of the 316 entries of `claude-plugins-official` carry one.

Differences that stay, both decided by the maintainer on 2026-12-13: several terms are ANDed, and the results are ranked. The names under which other marketplaces list a plugin belong to upstream's plugin directory, which this extension does not have.

### The scan (SCAN-01, SCAN-02)

- A catalog entry that is not installed is a candidate whenever it is in the catalog. The index only ever narrowed the candidates, and `rankMatch` of `domain/search-match.ts` decided every match and every rank. So the rows, the order, and the counts do not change.
- Remove: `domain/search-index.ts`, `persistence/search-index-io.ts`, their tests, `ScopedLocations.searchIndexFile` and its tests, the `searchIndexStore` binding in `orchestrators/plugin/operations.ts`, the store parameter of `createSearchPlugins`, the `refresh` calls in `orchestrators/marketplace/add.ts`, `orchestrators/marketplace/update.ts`, and `orchestrators/plugin/update-flow.ts`, the `drop` calls in `orchestrators/marketplace/remove.ts` and `orchestrators/reset/reset.ts`, and `minisearch` in `package.json` and `package-lock.json`.
- The scenarios that ran a search after `marketplace update`, `marketplace remove`, and `reset` stay. They now show that a search reads the current catalog.
- No code removes an index file that an earlier build of this branch wrote. No release shipped the index, and `reset` removes the whole extension root (P5-DC-04).
- The search then writes no file. D-PS-03 and the architecture text say so.

### The match fields (SMF-01, SMF-02)

- **Display name.** The catalog entry schema gains an optional string `displayName`. The plugin manifest schema does not, because upstream reads the field from the catalog entry (P5-DC-03). For each term, the name class is the best of the name and the display name: a whole-word match in either is a whole-word name match, and a substring match in either is a substring name match.
- **Marketplace name.** The name is the marketplace's recorded name, the one after `@` in the row. A term that matches only there makes the plugin match and gives it no name credit and no whole-word credit.
- **Rank.** The rank key gains a third number, the count of terms that match in the name, the display name, or the description. It compares after the two existing numbers, larger first. So a plugin that a term reaches only through its marketplace name sorts below a plugin that the same term reaches through its description. The order of every earlier result stays (P5-DC-02).
- **An installed plugin that its catalog dropped** has no entry, so it matches by its name and by its marketplace name.
- **The second pass.** The search ranks each composed row again. That rank reads the same fields as the first pass, so the display name must reach it.
- A row prints as before. It shows no display name.

### The cap (SCAN-03)

- A term of more than 256 code points is refused before the search runs, after the blank-term check, with the message `Search term too long: at most 256 characters.` and `SEARCH_USAGE`. The phrase inside quotes is one term.
- The cap closes the slow shape of P2-DC-60 (a term of 100,000 characters over a long text).

### Help and documents

- `SEARCH_HELP` says which four fields a term can match.
- `docs/output-catalog.md` gains the new usage error, with its fixture.
- `README.md` and each `README.*.md` name the four fields. The `readme` skill governs.
- The CHANGELOG entry of the command names the four fields. It stays one entry. The `changelog` skill governs.
- `.planning/codebase/STACK.md`, `ARCHITECTURE.md`, and the other files of the codebase map lose every sentence about the index, the store, the index file, and MiniSearch, and describe the scan.
- `AGENTS.md` is generated from the codebase map and PROJECT.md for the parts it includes; correct what names the index.
- `.planning/PROJECT.md`: rows D-PS-10, D-PS-11, D-PS-12; the note on D-PS-01; the corrected D-PS-02; D-PS-05 and D-PS-06 where they name the index. The 500 ms and 1,500 ms budgets of D-PS-06 covered the load and the rebuild of the index, and they go (maintainer, 2026-12-15).
- `test/live-uat/search-timing.mjs` and the live-UAT guide: remove what reads or names the index, and the two budgets above. Phase 6 measures again, so this phase records no new measurement (P5-DC-05).

### Behavioral tests

- New scenarios in `features/plugin/search.feature`: a match by display name that ranks with the name matches; a match by marketplace name that ranks below a description match; a term that is too long.
- Where a fixture's marketplace name holds a term of an existing scenario, the new rule adds rows. Rename the fixture marketplace in that scenario so that its expected rows stay, and say so in the summary. Do not remove an expectation.

### Claude's Discretion

- The names of the new rank field and of the schema constant.
- Whether the cap check lives in the handler or in a small pure function beside the other checks.
- The order of the plans, as long as the index removal lands with unchanged search results before the match fields change them.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets

- `domain/search-match.ts`: `rankMatch(terms, name, description)` and `compareSearchHits`. They already decide every match and rank.
- `orchestrators/plugin/search.ts`: `createSearchPlugins(store, loadRows)`, `proposedCandidates`, `candidateHits`, `rankedRows`.
- `edge/handlers/plugin/search.ts`: the ordered input checks and `SEARCH_USAGE`; `edge/handlers/plugin/help.ts`: `SEARCH_HELP`.
- `domain/components/plugin.ts`: `PLUGIN_ENTRY_SCHEMA`.

### Established Patterns

- A usage error prints its message and the usage text through `notifyUsageError`.
- A removed module takes its paired test with it; `npm run test:corresponding` checks the pairs.
- A dependency change stages `package.json` and `package-lock.json`, which makes the commit hook run every pair.

### Integration Points

- The files that name the index today: `domain/search-index.ts`, `persistence/search-index-io.ts`, `persistence/locations.ts`, `orchestrators/marketplace/{add,remove,update}.ts`, `orchestrators/plugin/{operations,search,update-flow}.ts`, `orchestrators/reset/reset.ts`, and their tests, with `test/orchestrators/plugin/install-flow-cascade-context.test.ts` and `test/domain/submodule-selection.test.ts`.
- `test/architecture/` holds gates that name source files; a removed file may be named there.

</code_context>

<specifics>
## Specific Ideas

- The maintainer's words on 2026-12-15: drop the index ("yes"), add the display-name and marketplace-name matches for parity ("yes"), no typo tolerance.
- `search official` then lists every plugin of `claude-plugins-official`, 20 at a time, by name. Upstream's filter does the same.

</specifics>

<deferred>
## Deferred Ideas

- Show the display name in the rows of `search`, `list`, and `info`, as upstream's panel does. Backlog.
- An error for a quote left open, in the argument parser that every command shares (P2-DC-46). Backlog.
- Remove terminal control characters from catalog text in every command's output (P2-DC-16). Backlog.

</deferred>
