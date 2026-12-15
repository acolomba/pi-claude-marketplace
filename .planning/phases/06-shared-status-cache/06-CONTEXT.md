# Phase 6: Shared Status Cache - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

`list`, `search`, the plugin browser, the LLM tools, and the completions learn what a plugin's files say from one cache for each scope and marketplace. After any command, the next read is right, in the same Pi process and in another one.

- **Cache.** The slow part of a row, the result of reading a catalog entry's plugin files, is kept in memory and in a file.
- **Freshness.** Each read checks the cache against the files it was built from.
- **Containment.** No cache file is written or removed outside the scope's extension root.
- **Speed.** A search with a status filter gets a budget, and the timing script runs again.
- **Documents.** This phase brings every document in line.

Out of this phase: showing the display name in a row (backlog DISPLAYNAME-01); any change to the rows of `list` or `search`; the version bump.

Requirements: SCACHE-01 to SCACHE-06, SPD-01, SPD-02, SCMD-05, SDOC-04.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked on 2026-12-15 for one status cache behind `search`, `list`, and the completions, with a correct lifecycle for all commands. The rest is settled here without a prompt and logged as P6-DC entries. Evidence for each: `06-RESEARCH.md`.

### Decision rows (written to `.planning/PROJECT.md` in this phase)

- **D-PS-13 (P6-DC-01): the cache holds what a row needs from plugin files, not the finished row.** For each catalog entry it holds one fact: not downloaded, failed with its reason, or resolved with its state, unsupported kinds, notes, and version. In code it remembers the result of `resolveListCandidate`. Today's row functions compose each row from the fact, the install record, and the config, which they read fresh on every run. This changes the answer the maintainer gave on 2026-12-15 ("the cache holds the whole row"); the maintainer was told on the same day. Reason: a whole row also depends on `state.json` and the two config files, so each install, enable, or disable would empty the cache, and the next filtered search on 5,000 plugins would take about 14.5 s. SCACHE-02's "holds what a row needs" is read as "holds what a row needs from the plugin's files".
- **D-PS-14 (P6-DC-02): the cache is checked on every read, also in memory.** An entry serves a read only while these are unchanged: the catalog file and the `plugin-clones/` folder of the scope (inode, size, modification time, and change time, in nanoseconds), the marketplace record's manifest path, root, and source, and the active MCP implementation. The check values are taken before the plugin files are read, so a change during the read costs a second read and never shows an old row. The 10-minute limit stays, measured from the time of the check values. No command's correctness depends on a drop call; the drop calls that exist stay.
- **D-PS-15 (P6-DC-03): a marketplace added from a local folder is not cached for `list`, `search`, the browser, and the LLM tools.** Its files are the user's own and can change with an edit or a `git pull`, which no check value shows. Its rows are composed on every run, as before. The completions keep the 10-minute limit for it, as before.

### Fill

- Facts are added one entry at a time, only for the rows that a run composes. A search with no status filter, or with `--installed` alone, on an empty cache composes only the rows it shows, so the 150 ms and 300 ms budgets must hold with no cache.
- The fill lives in `orchestrators/plugin/`, outside `NETWORK_SEAMS`, and imports no ledger and not `list-flow.ts`.
- The cache is a collaborator passed from `index.ts` to every reader. A caller that passes none gets today's direct reads.
- Two processes with different MCP implementations must not serve each other's facts. One file that they rewrite in turn is accepted, as today.

### Failures

- A cache read, write, or removal that fails never fails the command. It goes to the debug log, and the command reads the plugin files (SCACHE-05).
- **P6-DC-04:** a catalog that cannot be read stores nothing. `list` and `search` report it on every run, and the completions offer nothing for it. The stored failure row (`_loadError`) goes, so a repaired catalog works at once.
- The file format version rises, so an older file is rebuilt.

### Containment (SCACHE-06)

- The path check of `pluginCacheFile` starts at the extension root, so a `cache/` folder or a folder under it that is a link is refused. The command then runs without the cache (P6-DC-05).
- The removal of `marketplace-names.json` goes: nothing writes that file, and its path has no check. Confirm first that no code reads or writes it.

### Budget (SPD-02, P6-DC-06)

- `search e --available` on 5,000 plugins with a current cache: 150 ms at the median. The run on an empty cache and `list` on a current cache are recorded with no budget.
- The timing script declares its catalog as a `file://` git marketplace in `claude-plugins.json` and runs `apply`, which clones it, because D-PS-15 leaves a local folder out and `marketplace add` refuses a `file://` address (D-SG-17). The plain searches are measured the same way.
- The first plan measures the composition of 5,000 rows from facts before the rest is built. Research assumes 15 to 40 ms. If the median with a current cache cannot meet 150 ms, the plan stops and reports the numbers.

### Proof of freshness (SCACHE-03, SCMD-05)

- For each command that SCACHE-03 names, a test shows that the next read is fresh, with a second cache instance standing for another Pi process. The command matrix of `06-RESEARCH.md` section 2 is the checklist.
- A `list` scenario and a `search` scenario after a status change pass on today's code, because those commands read no cache today. Each must fail when the check of the cache is removed, and the SUMMARY records that run (P6-DC-07). Completion scenarios that fail on today's code cover three real gaps: the uninstall completion after an install that added a dependency from another marketplace, the install completion after `plugin update` refreshed the catalog, and the `update --partial` completion after `enable`.

### The agent's discretion

- Names of modules and types, the on-disk shape of a fact, and whether facts of entries with no git source survive a change of `plugin-clones/`.
- Whether the existing `CompletionCache` type keeps its name. About 60 test files use it; keep the change to them small.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md`, `### Phase 6`; `.planning/REQUIREMENTS.md` (SCACHE, SPD, SCMD-05, SDOC-04)
- `06-RESEARCH.md` in this folder: the row inputs, the command matrix, the check values and their probe, the design comparison, the pitfalls, and gaps G1 to G11
- `.planning/PROJECT.md`: D-PS-02 to D-PS-12, NFR-1, NFR-2, NFR-5, NFR-10
- `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`, `test/live-uat/search-timing.mjs`
- `.planning/codebase/CONCERNS.md`: T-01-02

</canonical_refs>

<specifics>
## Specific Ideas

- Maintainer, 2026-12-15: "let's make sure search uses that same plugin status cache, the cache is invalidated from updates etc if i'm not mistaken. make sure its lifecycle is correct for all commands. add to this milestone to get it done"
- Maintainer, 2026-12-15: "and yes list needs to use the cache too, for instance"

</specifics>

<deferred>
## Deferred Ideas

- None beyond the backlog entries of Phase 5.

</deferred>
