---
phase: 04-documentation
plan: 03
subsystem: docs
tags: [planning, decisions, codebase-map, search]

requires:
  - phase: 03
    provides: the search command with its limit, status filters, timing script, and measurement record
provides:
  - the decision rows D-PS-04 to D-PS-09 and a new Last updated line in .planning/PROJECT.md
  - the NFR-5 line of AGENTS.md with `search` (D-PS-03), the same text as PROJECT.md
  - the search command and its index in six codebase map files
affects: [verify-work, milestone audit]

actuals:
  tokens: 7600
  tasks: 3
  commits: 4
plan_head_before: 5b1e7ed75690aa4994b2549b6bdf949d8025f7f9
plan_head_after: 912375e0bcf1f2b7d42b8e53726df5709aa6f587

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - AGENTS.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/CONCERNS.md

key-decisions:
  - "The search statements of each codebase map layer are one `Search` bullet beside the layer's other bullets, as the MCP bullets of the orchestrators layer are"
  - "D-PS-07 says the operator can reverse it until a release ships it, because P2-DC-19 rates the JSON form costly to change after that"
  - "D-PS-09 quotes the text output as it starts, `Error: A marketplace operation has failed.`"

requirements-completed: [SDOC-03]

duration: 45min
completed: 2026-12-14
status: complete
---

# Phase 4 Plan 03: Search Decisions, Network Rule, and Codebase Map Summary

**PROJECT.md records D-PS-04 to D-PS-09 (limit 20, file-based filters compose every match, time budgets with the measured medians of commit 497b6346, the row form, the count line, the failed-catalog row), AGENTS.md names `search` in NFR-5, and six codebase map files describe the search handler, its two passes over `list`'s row source, the match and index modules, the index store, the timing script, and the open T-01-02 cache risk.**

## Performance

- **Duration:** about 45 min
- **Completed:** 2026-12-14
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- Six decision rows, each one table line, each naming the autonomous run, its DUBIOUS-CHOICES entries, and the status `-- Locked (autonomous decision at the user's request, 2026-12-14)`. D-PS-06 holds the second run's machine, commit, and every median of `03-MEASUREMENT.md`.
- The NFR-5 bullet of AGENTS.md is now byte-equal to PROJECT.md's.
- ARCHITECTURE: a Search component row, a Search bullet in the edge, orchestrators, domain, and persistence layers, `### Search Request Path`, both caches in State Management, `search` in the subcommand list, and the search store and network rule in Architectural Constraints.
- STACK: a `minisearch` entry, and the search index files under `atomicWriteText`. INTEGRATIONS: `search` in the network policy, the index file, and the index store under Caching.
- STRUCTURE: the search files in the tree comment and the edge, orchestrators, domain, and persistence parts. TESTING: the timing script and its second-run medians. CONCERNS: T-01-02 as an open Known Bugs item.

## Task Commits

1. **Task 1: decision rows and the NFR-5 line** - `8fe43480` (docs)
2. **Task 2: ARCHITECTURE, STACK, INTEGRATIONS** - `802b2158` (docs), with the fix `912375e0` (docs)
3. **Task 3: STRUCTURE, TESTING, CONCERNS** - `12e6aab4` (docs)

## Check of D-PS-01 to D-PS-03

- **D-PS-01: true, unchanged.** `package.json` lists `"minisearch": "^7.2.0"` under `dependencies`, beside the caret ranges of `acorn` and `semver`. `package-lock.json` pins 7.2.0 with the integrity value that the row quotes. `domain/search-index.ts` is the only file under `extensions/` and `test/` that names `minisearch`. Neither `rule-packs/architecture.json`, `.fallowrc.json`, nor `eslint.config.js` names `minisearch`, `semver`, or `acorn`. The search ranks every candidate again with `rankMatch`, so the index only narrows.
- **D-PS-02: true, unchanged.** `rankMatch` folds the terms, the name, and the description with `toLowerCase` and tests each term as a substring of the name or the description. It counts name matches first, then whole-word matches. `compareSearchHits` orders by those counts, then `compareNames` of the plugin name, the marketplace, and the scope, project first. Its two last steps compare code units only when the collator calls two names equal, which leaves the row's tie order true. The index holds only `name` and `description` (`SearchEntry`). The upstream evidence was not checked again: it is not code.
- **D-PS-03: true, unchanged.** `eslint.config.js` does not name `orchestrators/plugin/search` in `NETWORK_SEAMS`, and the module header says that its only write is the index file. The index path is inside the containment root. The open T-01-02 gap of a linked `cache/` directory is now in CONCERNS.md. The sentence "The AGENTS.md copy of the constraint changes in Phase 4 (SDOC-03)" is still true after Task 1.

## Codebase map frontmatter

The keys `last_mapped_commit` (`5960d1c02ed242faa6accd4c1ff5da8c84f2accd`) and `last_mapped_at` (`2026-10-05`) of the six changed map files were left as they were. These files were changed by hand at 2026-12-14, after that mapping run, so a later mapping run must not read the frontmatter as the date of their content. Only the `**Analysis Date:**` line and the closing analysis or audit line moved to 2026-12-14. The `<!-- refreshed: 2026-10-05 -->` comment of ARCHITECTURE.md also stays.

## Verify results

- Task 1: nine D-PS rows on consecutive lines `1`; six new rows with entries and status `1`; D-PS-06 holds the commit, medians, and record name `1`; `_Last updated:` count `110`; last line names D-PS-04 to D-PS-09 `1`; AGENTS.md line `1`; NFR-5 lines equal `1`; pre-commit exit 0.
- Task 2: `### Search Request Path` `1`; ARCHITECTURE names `5`; `reinstall/list/search/info` `1`; `is the sole exception` `0`; STACK `3`; INTEGRATIONS `3` (also after the fix); old date lines `0`; pre-commit exit 0.
- Task 3: STRUCTURE `4`; TESTING `3`; CONCERNS `3`; old date lines `0`; CONVENTIONS.md unchanged `1`; `integration-suite-charter.test.ts` under `isolated-pi-home.mjs`: tests 3, pass 3, fail 0; pre-commit exit 0.

## Decisions Made

- Each layer of ARCHITECTURE.md gets its search statements as one `Search` bullet after the layer's existing bullets, the form of the orchestrators layer's MCP bullets. The plan named the content, not the place.
- The Search Request Path has five steps: dispatch and checks, first pass, the choice of hits, second pass, and the notification.
- D-PS-06 copies the machine as the record writes it (`Intel(R) Xeon(R) CPU E5-2680 0 @ 2.70GHz x 28`, `linux 7.3.4-200.fc44.x86_64`), and writes `14,547.5` with a comma, as the plan's gate asks.
- D-PS-07's rationale says the operator can reverse it "until a release ships it", because the JSON form becomes a public contract then (P2-DC-19).
- The Global state constraint names `searchIndexStore` as a holder of process-lifetime memory copies, beside the completion cache.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Untrue planned sentence] D-PS-09 quoted the output without its label**
- **Found during:** Task 1
- **Issue:** The plan said the output starts with `A marketplace operation has failed.`. The text output starts with `Error: A marketplace operation has failed.` (`features/plugin/search.feature`, line 279). The JSON `summary` field holds the sentence without the label.
- **Fix:** D-PS-09 quotes `Error: A marketplace operation has failed.`.
- **Commit:** `8fe43480`

**2. [Rule 1 - Untrue planned sentence] the refresh callers had no conditions**
- **Found during:** Task 2
- **Issue:** The plan said `refresh` runs after `marketplace update` and after plugin update's marketplace sync. `marketplace/update.ts` runs it only when the catalog changed (`snapshot.changed`), and `plugin/update-flow.ts` only when the sync replaced the checkout (`kind === "replaced"`).
- **Fix:** ARCHITECTURE.md (persistence layer) names both conditions in `802b2158`. The INTEGRATIONS.md Caching bullet first named the callers without them; `912375e0` adds the conditions.
- **Commits:** `802b2158`, `912375e0`

**3. [Rule 1 - Untrue planned sentence] "a pattern that three getters share"**
- **Found during:** Task 3
- **Issue:** The plan's CONCERNS fix approach said the change touches a pattern that three getters share. Only `pluginCacheFile` and `searchIndexFile` run `assertPathInside` from the cache directory. `marketplaceNamesCacheFile` is a plain path with no check (`persistence/locations.ts`, line 281).
- **Fix:** The Files bullet says so, and the fix approach says "a pattern that the cache paths share".
- **Commit:** `12e6aab4`

**4. [Rule 1 - Precision] the edge check order**
- **Found during:** Task 2
- **Issue:** The plan lists the `--scope` check first. The handler does not check it itself: `withParsedArgs` runs `parseArgs`, which refuses a bad `--scope` value before the handler's own checks.
- **Fix:** The edge bullet says "a bad `--scope` value (through `parseArgs`)".
- **Commit:** `802b2158`

Commit `912375e0` is a fourth commit. The plan planned three, one per task.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The orchestrator runs `npm run check` after the wave. These commits change no build input.

## Self-Check: PASSED

- FOUND: every modified file of `key-files`.
- FOUND: commits `8fe43480`, `802b2158`, `12e6aab4`, `912375e0` are ancestors of HEAD.
