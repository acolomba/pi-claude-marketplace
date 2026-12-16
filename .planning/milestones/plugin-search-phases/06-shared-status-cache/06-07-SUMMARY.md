---
phase: 06-shared-status-cache
plan: 07
subsystem: search
tags: [search, browse, llm-tools, status-cache, cucumber]

requires:
  - phase: 06-shared-status-cache
    provides: "06-03: PluginListPayloadOptions.completionCache and the fact store; 06-06: installed rows from facts"
provides:
  - "SearchPluginsOptions.completionCache and makeSearchHandler(completionCache?)"
  - "makeBrowseHandler(handlers, completionCache?)"
  - "registerListPluginsTool(pi, completionCache?, probe?) and registerClaudeMarketplaceTools(pi, completionCache)"
  - "features/plugin/status-freshness.feature with three scenarios"
affects: [06-08, 06-09, 06-10]

actuals:
  tokens: 13582
  tasks: 3
  commits: 3
plan_head_before: bd3e7b1803498a67a4ae59cf6bb74637a6fa23cf
plan_head_after: 00ff5cdc08e40e8b13f5f6e734aa380249b72189

tech-stack:
  added: []
  patterns:
    - "A registered surface has a wiring case that looks for the cache file after one run"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/tools.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/plugin/status-freshness.feature
    - test/orchestrators/plugin/search.test.ts
    - test/edge/handlers/plugin/search.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/handlers/tools.test.ts
    - test/edge/register.test.ts
    - test/index.test.ts

key-decisions:
  - "The cache is an optional parameter of each handler and a required one of registerClaudeMarketplaceTools"

patterns-established: []

requirements-completed: [SCACHE-01, SPD-01, SCMD-05]

coverage:
  - id: D1
    description: "With a current cache, a search repeats its rows and tally after the plugins' folders are gone, in a second cache instance"
    requirement: SPD-01
    verification:
      - kind: unit
        ref: "search.test.ts: the two cases titled SPD-01 / SCACHE-02"
        status: pass
    human_judgment: false
  - id: D2
    description: "A search with a limit of one stores the fact of the row it shows and of no other match"
    requirement: SPD-01
    verification:
      - kind: unit
        ref: "search.test.ts: SPD-01: a search with a limit of one keeps the fact of the row it shows and of no other match"
        status: pass
    human_judgment: false
  - id: D3
    description: "The browser and the plugin list tool take their rows from the same cache"
    requirement: SCACHE-01
    verification:
      - kind: unit
        ref: "browse.test.ts, tools.test.ts, and register.test.ts: the cases with SCACHE-01 in the title; index.test.ts: constructs one runtime, completion cache, ..."
        status: pass
    human_judgment: false
  - id: D4
    description: "A search right after a fetch, and right after the update of another plugin, shows the new row"
    requirement: SCMD-05
    verification:
      - kind: e2e
        ref: "features/plugin/status-freshness.feature, adapter profile: 3 scenarios (3 passed)"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 07: Search, Browser, and Tool From the Cache Summary

**`search`, the plugin browser, and the plugin list tool for the model now read plugin states from the cache that `list` uses, and two scenarios show that a search is right immediately after a fetch or an update.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-16T01:16Z
- **Tasks:** 3
- **Files:** 14 modified

## Accomplishments

- A search passes the cache to both of its row loads. The first load composes no row, so it reads no cache file.
- A search with no filter keeps facts only for the rows that it shows.
- `index.ts` still makes one cache, and passes it to the commands and the tools.
- No rank, limit, filter, or printed text changed. `search.feature`, `browse.feature`, and `model-tools.feature` are unchanged since `9f114ec6` and pass.

## Task Commits

1. **Task 1: The registered search takes its rows from the cached facts** - `5fea9653` (feat)
2. **Task 2: The browser and the plugin list tool take their rows from the same cache** - `676dc4dd` (feat)
3. **Task 3: Two scenarios search right after another command changed a row** - `00ff5cdc` (test)

## Production callers of `loadPluginListPayload`

| Caller | Cache that it passes |
|---|---|
| `listPlugins` in `list-flow.ts` | the cache of `makeListHandler`, which `register.ts` gives `deps.completionCache` |
| `createSearchPlugins` in `search.ts`, both loads | the cache of `makeSearchHandler`, also `deps.completionCache` |
| `makePluginLoader` in `browse.ts` | the cache of `makeBrowseHandler`, also `deps.completionCache` |
| `loadToolPluginPayload` in `tools.ts` | the parameter of `registerClaudeMarketplaceTools`, which `index.ts` gives `completionCache` |

`deps.completionCache` is the same object that `index.ts` makes.

## The scenarios without the check

I ran the feature file on scratch copies made with `git archive`. All three scenarios passed on an unchanged copy of `00ff5cdc`, and on a copy of `9f114ec6` with the new feature file added. Then I changed one line of `serves` in `completion-cache.ts`, in the first copy only:

```text
-      entry?.stamp === stamp &&
+      entry !== undefined &&
```

All three failed at their result table, and the other 31 steps passed.

| Scenario | Expected row | Row without the check |
|---|---|---|
| The list after a fetch | `ghp`, available, 1.0.0 | `ghp`, remote, no version |
| The search for available plugins after a fetch | `ghp`, available, 1.0.0 | no row |
| The search after the update of another plugin | `linter`, available, 2.0.0 | `linter`, available, 1.0.0 |

The worktree never held this changed line. The copies are deleted.

## Runs on changed code

The new search cases failed before the source change, because the rows came from the missing folders or no cache file existed.

After the commits, I broke each step of the wiring in the scratch copy and ran the five unit test files. The unchanged copy passed (528 tests).

| Change | Cases that failed |
|---|---|
| The search passes no cache to the row source | 5: the three new search cases, the handler case, and the registered search |
| The search composes every hit and not the first ones | 7: the new case with a limit of one, and six older cases |
| The search handler passes no cache | 2: the handler case and the registered search |
| The loader of the browser passes no cache | 2: the browser case and the registered browser |
| The tool passes no cache | 2: the tool case and the registered tool |
| `register.ts` gives the search, the browser, or the tool no cache | 1 each: the registered case of that surface |

## Checks

| Check | Exit code |
|---|---|
| Task 1 unit tests, four files (464 tests) | 0 |
| Direct coverage of `search.ts`, `operations.ts`, `edge/handlers/plugin/search.ts`, `register.ts` | 0 each |
| Task 1 `tsc`, ESLint, `npm run fallow` | 0 each |
| Cucumber, adapter profile, `search.feature` (54 scenarios) | 0 |
| Task 2 unit tests, four files (492 tests) | 0 |
| Direct coverage of `browse.ts`, `tools.ts`, `register.ts`, `index.ts` | 0 each |
| Task 2 `tsc` | 0 |
| Task 2 ESLint | 1 on the first run (a missing blank line), then 0 |
| Task 2 `npm run fallow` | 1 twice, then 0 |
| Cucumber, adapter profile, `browse.feature` and `model-tools.feature` (24 scenarios) | 0 |
| Cucumber, adapter profile, `status-freshness.feature` (3 scenarios, 34 steps) | 0 |
| `npm run check:features` | 0 |
| Guards: one `makeSearchHandler(deps.completionCache)`, no `writes no file`, one `registerClaudeMarketplaceTools(pi, completionCache)`, nine `deps.completionCache`, three scenarios, unchanged features and gate files | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 on the last run each |
| The commit hook with `check:commit`, all three commits | 0 |

`fallow` failed because my option for the marketplace source raised the complexity of a seed function in `tools.test.ts` from 15 to 16. The choice of the source is now in a function of its own, `recordedSourceOf`. The browser and tool scenarios ran before this edit, the blank line, and a rewrap of the header comment of `browse.ts`. No production statement changed after them. The full set of four Task 2 test files also ran before these edits. After them I ran `tools.test.ts` and `register.test.ts` again, then the coverage of `tools.ts`, and the hook ran the coverage of all the staged pairs.

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the `builtin` profile.

## Deviations from Plan

1. **Two wiring cases are new in `register.test.ts`**, for the registered browser and the registered tool. The plan checks that wiring with `grep` only. Without them, a `register.ts` that passes no cache to the browser passes every test.
2. **The registered case of `list` is now a table of `list` and `search`.** The plan asked for one new case like it. A table avoids a copy of the same setup, which moved to `seedFactsMarketplace`.
3. **The seed helper of `browse.test.ts` has no source option.** It already takes the function that writes the record, and the new case passes one that sets a url source.
4. **The picker steps of an older browser case moved to a helper, `renderPluginRows`.** The new case uses them twice. The expected rows of the older case are unchanged.

## Choices the plan did not settle

- The unit cases with removed folders cover no filter and `--available`. The other filters go through the same two loads with the same option, and no case of their own proves it.
- The case of the local folder (D-PS-15) with a cache is proven for the search in `search.test.ts`. For the browser and the tool it rests on the check in the row source, which `list-flow.test.ts` covers. Neither has a case of its own.
- The title of the older case that compares the tree before and after a search now names the local folder, the cache, and D-PS-15.
- No new case proves that the tool refuses before it reads the cache. The older refusal cases allow one read of the working directory, and the load of the rows would need a second one.
- In Task 1, I removed the cache from the search line of `register.ts` in the worktree for one test run, to see the new case fail, and put it back before the commit.

## Notes for later plans

- `.planning/codebase/ARCHITECTURE.md` still says in several places that the search writes no file. This plan does not change it.
- The header of `tools.ts` still calls both tools read-only. A new sentence says that the plugin list tool can write the status cache.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Commits `5fea9653`, `676dc4dd`, and `00ff5cdc` are in the branch, and together they hold the 14 files above.
