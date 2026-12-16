---
phase: 06-shared-status-cache
plan: 08
subsystem: completions
tags: [completion-cache, completions, freshness, cucumber]

requires:
  - phase: 06-shared-status-cache
    provides: "06-02: the contained path of the cache file; 06-03: readCatalogFacts and the fact store; 06-05: command tests without the row index; 06-06: installed rows from facts and classifyPluginFact"
provides:
  - "LocationsResolverLike.pluginRows(scope, marketplace, completionCache): the completion rows of one marketplace, composed from the facts on each lookup"
  - "PluginIndexRow in orchestrators/edge-deps.ts, without a version"
  - "CompletionCache with two members, openPluginFacts and dropMarketplaceCache, and one file format"
  - "Four completion scenarios in status-freshness.feature and one in linked-cache.feature"
affects: [06-09, 06-10]

actuals:
  tokens: 45665
  tasks: 2
  commits: 2
plan_head_before: fbd865684564cfe54c06491fa52c51e6b04cae98
plan_head_after: 88c78a93b93430a3b4f2afff130a4a86298a59af

tech-stack:
  added: []
  patterns:
    - "A Given step that asks for a completion asserts that it has no suggestions, so only the request after the change is compared"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - extensions/pi-claude-marketplace/edge/completions/data.ts
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - test/orchestrators/edge-deps.test.ts
    - test/edge/completions/data.test.ts
    - test/edge/completions/provider.test.ts
    - test/architecture/flag-catalog-drift.test.ts
    - test/shared/completion-cache.test.ts
    - features/plugin/status-freshness.feature
    - features/plugin/linked-cache.feature
    - features/step_definitions/completion.steps.ts

key-decisions:
  - "pluginRows never rejects: one catch around its body gives no rows and one debug-log line"

patterns-established: []

requirements-completed: [SCACHE-01, SCACHE-03, SCACHE-05, SCACHE-06, SCMD-05]

coverage:
  - id: D1
    description: "Completion takes each plugin's state from the facts that list and search use, with the same statuses as before"
    requirement: SCACHE-01
    verification:
      - kind: unit
        ref: "edge-deps.test.ts, describe pluginRows; data.test.ts and provider.test.ts: the cases with SCACHE-01 in the title"
        status: pass
    human_judgment: false
  - id: D2
    description: "A completion right after an install, an enable, or an update shows the new state"
    requirement: SCACHE-03
    verification:
      - kind: e2e
        ref: "features/plugin/status-freshness.feature, adapter profile: 7 scenarios (7 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A catalog that cannot be read offers nothing and stores nothing, and its repair shows at once"
    requirement: SCACHE-05
    verification:
      - kind: unit
        ref: "edge-deps.test.ts: SCACHE-05 / TC-8: a broken catalog gives no rows and stores nothing, and its repair gives them at once"
        status: pass
      - kind: e2e
        ref: "status-freshness.feature: Install completion offers the plugins of a catalog right after the catalog is repaired"
        status: pass
    human_judgment: false
  - id: D4
    description: "With a linked cache folder, completion offers the plugins and writes nothing behind the link"
    requirement: SCACHE-06
    verification:
      - kind: e2e
        ref: "features/plugin/linked-cache.feature, adapter profile: 3 scenarios (3 passed)"
        status: pass
    human_judgment: false

duration: 35min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 08: Completions From the Cached Facts Summary

**Tab completion now reads the same cached facts as `list` and `search` and composes its rows on each lookup. The old completion index is gone.**

## Performance

- **Duration:** about 35 min
- **Started:** 2026-12-16T01:48Z
- **Completed:** 2026-12-16T02:23Z
- **Tasks:** 2
- **Files:** 11 modified

## Accomplishments

- `pluginRows` in `edge-deps.ts` loads the state, reads the catalog and its facts through `readCatalogFacts`, and composes the rows. It keeps no row.
- The three walks in `data.ts` call it with the cache of the registration.
- `getPluginIndex`, `invalidateMarketplaceCache`, `ManifestSoftFailError`, and file format 8 with its `_loadError` row are removed.
- A failed lookup of one marketplace gives no rows and one debug-log line. `completionsOrNone` in `edge/register.ts` stays as the outer guard, unchanged.
- The headers of `edge-deps.ts` and `completion-cache.ts` describe the code as it is now. `resolveStrict` is no longer named in the first.

## Task Commits

1. **Task 1: Completion composes its rows from the facts, and the old index is gone** - `8102a7ab` (fix)
2. **Task 2: Scenarios ask for a completion right after a change, and fail on the old code** - `88c78a93` (test)

## The new scenarios on the old code

I ran both features on two scratch copies, with this plan's three feature files on top. The worktree never held the old code, and the copies are deleted.

On `fbd86568`, the commit before Task 1, the five new scenarios failed and the other five passed:

| Scenario | Expected | On the old code |
|---|---|---|
| Uninstall completion after an install added a dependency | `lib@other`, `app@tools` | `app@tools` only |
| Partial update completion after an enable | `app@tools` | no suggestion |
| Install completion after the update of another plugin | `fresh@tools` | no suggestion |
| Install completion after the catalog is repaired | `app@tools` | no suggestion |
| Install completion behind a linked cache folder | `demo@fixtures` | the request threw `SymlinkRefusedError` |

The last one failed at its `When` step and not at its completion set. Since 06-02, the path check refuses the link, and the old walk asked for the path outside any guard. In Pi, `completionsOrNone` turned that into no completion at all.

On a copy with the extension code of `9f114ec6`, the same five failed, and so did the two older linked-cache scenarios. The completion behind the link was offered there. The scenario failed because `plugins/fixtures.json` of format 8 appeared behind the link.

## The duplication marker in `data.ts`

It is gone. `npm run fallow` passes without it, so the two shorter walks are no longer a reported clone group.

## A refused path and the memory entry

06-02 left one condition: when `pluginCacheFile` refuses a path, the drop does not run and the memory entry stays. It still holds that no reader can reach that entry without the getter. `openStore` in `candidate-facts.ts` is the only caller of `openPluginFacts`, and it takes the path from the getter in the same expression. If the link is removed later, the entry serves only under equal check values, as any other entry.

## Runs on changed code

I changed the source in a scratch copy and ran the four unit test files. The unchanged copy passed.

| Change | Cases that failed |
|---|---|
| Rows are remembered between two lookups | the new install record, the repaired catalog |
| The facts are not saved | both cases of a second cache, the repaired catalog |
| No cache is passed to the fact reader | the same three |
| A local folder gets no cache | the local-folder case, the repaired catalog |
| The catch rethrows, or logs nothing | the broken catalog, the broken state |
| A marketplace with no record writes a log line | the case with no record |
| Installed entries are not skipped in the catalog | 24 cases |
| The MCP implementation is no check value | one cache for two implementations, and three cache cases |
| The drop keeps the memory, keeps the file, or rejects for a missing file | one or two drop cases each |
| One walk passes another cache | the case of that walk |

## Checks

| Check | Exit code |
|---|---|
| Task 1 unit tests of the six files that the plan names (720 tests) | 0 |
| Direct coverage of `edge-deps.ts`, `data.ts`, `completion-cache.ts` | 0 each |
| `npx tsc --noEmit` | 2 on the first run (two unused names in tests), then 0 |
| ESLint on the changed files, `npm run fallow`, both tasks; `npm run test:corresponding`, Task 1 | 0 each |
| Cucumber, adapter profile, the five features of Task 1 (49 scenarios) | 0 |
| Cucumber, adapter profile, the two features of Task 2 (10 scenarios, 117 steps) | 0 |
| `npm run check:features` | 0 |
| Guards: no removed name, no `plugin index` in the three sources, no `_loadError`, three `resolver.pluginRows(`, one `readCatalogFacts(`, unchanged features and gate files, 7 and 3 scenarios | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, both commits | 0 each |

After the full Task 1 runs, I made two log assertions in `edge-deps.test.ts` stricter. I ran that file again (41 tests, exit 0), and the hook ran the coverage of the staged pairs again.

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, the `builtin` profile, and a new timing of a key press.

## Deviations from Plan

1. **The linked-cache scenario fails at its request on the commit before Task 1**, and not at its completion set. I added the run on the code of `9f114ec6` for that reason. See above.
2. **The source was written before the first run of the new unit cases**, so I have no failing run of them from before the change. The changed-code runs above stand in for it.
3. **`seedResolver` in `data.test.ts` and `provider.test.ts` lost its label and its promise**, because both served only the temporary cache folder. So most cases there change by one line. No expected candidate list changed outside the two cases that named the old index.
4. **The unused `mode` field of one table in `provider.test.ts` is gone.** Only the folder label read it.

## Choices the plan did not settle

- The test of the passed cache is a table of `install`, `uninstall`, and `info` in `data.test.ts`, one mode for each walk. `fetch` shares the walk of `uninstall`.
- The log line reads `<marketplace> in the <scope> scope offers no plugin: <error>`.
- The constant of the ten minutes is now `PLUGIN_FACTS_TTL_MS`.
- The helper for a catalog entry that is not installed is now one line in `pluginRows`.
- The feature description of `status-freshness.feature` now names completions.

## Notes for later plans

- `update.ts` and `uninstall.ts` still say "plugin index" in one comment each. 06-09 names both.
- `.planning/codebase/ARCHITECTURE.md` still describes the completion index with `schemaVersion` 7.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Commits `8102a7ab` and `88c78a93` are in the branch, and together they hold the 11 files above.
