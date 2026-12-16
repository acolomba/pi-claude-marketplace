---
phase: 06-shared-status-cache
plan: 03
subsystem: cache
tags: [completion-cache, plugin-list, freshness, cucumber]

requires:
  - phase: 06-shared-status-cache
    provides: "06-01: PluginFact and pluginFactReader; 06-02: the contained path of the cache file"
provides:
  - "CompletionCache.openPluginFacts(request): the store of plugin facts in memory and in one file of format 9 for each scope and marketplace"
  - "readCatalogFacts(options): { manifest, factOf, save }, the one reader and writer of that store"
  - "/claude:plugin list takes the rows of plugins that are not installed from the store, except for a local-folder marketplace"
  - "features/plugin/status-freshness.feature with its first scenario"
affects: [06-04, 06-05, 06-06, 06-08, 06-10]

actuals:
  tokens: 21576
  tasks: 2
  commits: 2
plan_head_before: 2028ee32e0f3fee626ec812602bab0130921c306
plan_head_after: 43b58f9f8e1125ac9d55acc4bc4c4ec1b9323a5f

tech-stack:
  added: []
  patterns:
    - "A reader that finds cached facts by position looks at the check values before and after it loads the catalog"

key-files:
  created:
    - features/plugin/status-freshness.feature
  modified:
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - test/shared/completion-cache.test.ts
    - test/orchestrators/plugin/candidate-facts.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/edge/register.test.ts

key-decisions:
  - "PluginFacts has a fourth member, isCurrent(), which is the second look at the check values"
  - "A save merges the facts in memory and in the file, and keeps the oldest time"

patterns-established:
  - "Two cache instances in one test stand for two Pi processes"

requirements-completed: [SCACHE-01, SCACHE-02, SCACHE-04, SCACHE-05, SCMD-05]

coverage:
  - id: D1
    description: "A list of a cloned marketplace repeats its rows from the cache, in the same process and in a new one"
    requirement: SCACHE-02
    verification:
      - kind: unit
        ref: "list-flow.test.ts: SCACHE-02: a list of a cloned marketplace repeats its rows after a plugin's folder is gone, in a new process too; register.test.ts: a registered list leaves the facts that a list of another registration reads (SCACHE-01)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A changed check value, or an age over ten minutes, makes the list read the plugin files again"
    requirement: SCACHE-04
    verification:
      - kind: unit
        ref: "completion-cache.test.ts, describe openPluginFacts; candidate-facts.test.ts, describe readCatalogFacts"
        status: pass
      - kind: e2e
        ref: "features/plugin/status-freshness.feature, adapter profile: 1 scenario (1 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A cache that cannot be read or written gives the direct reads"
    requirement: SCACHE-05
    verification:
      - kind: unit
        ref: "completion-cache.test.ts and candidate-facts.test.ts: the cases titled SCACHE-05"
        status: pass
    human_judgment: false

duration: 33min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 03: Fact Store and List Summary

**`/claude:plugin list` now reads the files of a plugin that is not installed once, keeps the answer in memory and in one file per scope and marketplace, and uses it until a check value changes or ten minutes pass.**

## Performance

- **Duration:** about 33 min
- **Started:** 2026-12-15T23:06Z
- **Completed:** 2026-12-15T23:39Z
- **Tasks:** 2
- **Files:** 9 modified, 1 created

## Accomplishments

- `openPluginFacts` in `completion-cache.ts` holds the facts. The file has format 9 and a closed schema, so a file with anything unexpected is ignored and the next save replaces it.
- `readCatalogFacts` in `candidate-facts.ts` opens the store, loads the catalog, and looks at the check values again. When they changed in between, that run reads the plugin files and saves nothing.
- `list` uses it for each marketplace that is cloned or hosted. A local-folder marketplace gets direct reads and no cache file (D-PS-15).
- `getPluginIndex`, the completions, `search`, the browser, and the LLM tools are as they were.

`requirements-completed` copies the plan's list. This plan does its part of each; later plans finish those they share.

## Task Commits

1. **Task 1: A second list of a cloned marketplace prints its rows from the cache** - `542e0264` (feat)
2. **Task 2: The list shows a plugin as available right after it is fetched** - `43b58f9f` (test)

## The second look at the check values

The test is `SCACHE-04: a catalog replaced between the open and the load is read from its files`, in `candidate-facts.test.ts`. It replaces the catalog with one that has the two entries in the other order, after the store opened and before the catalog loads.

I ran it on a scratch copy with `if (store === undefined || !(await store.isCurrent()))` changed to `if (store === undefined)`. It was the only failure among 33 cases. The entry whose folder is missing read as `installable` 1.0.0, and the good entry read as `unavailable`: each showed the state of the other.

## The scenario without the check

On a scratch copy of the commit, the scenario passed unchanged. Then I changed one line of `serves` in `completion-cache.ts`:

```text
-      entry?.stamp === stamp &&
+      entry !== undefined &&
```

The scenario failed at its result table, and the ten steps before it passed. The row had the status `remote` where `available` was expected, and no version where `1.0.0` was expected. The copy is deleted.

## Check values and the test that proves each

Each line of the code was changed on a scratch copy, and the named test failed. The exact-text case is `writes one file of format 9 that holds the time, the check values, and the facts`. The other names are the end of the title `D-PS-14: serves no fact from memory / file after ...`, unless the full title is given. All are in `completion-cache.test.ts`.

| Check value | Test case |
|---|---|
| Catalog file as a whole | the catalog was replaced by a file of the same size; the catalog grew in place; the catalog got another modification time |
| Catalog file and clones folder: inode, size, modification time, change time | the exact-text case proves each of the four |
| Clones folder | a clone was added; the clones folder was removed; `... after a clone was removed`; `serves a fact from ... only until the clones folder appears` |
| Path of the catalog | the record names another path to the catalog |
| Marketplace root | the record names another root |
| Source | the record names another source |
| MCP implementation | another MCP implementation is active |
| Age of at most ten minutes | `SCACHE-04: serves / refuses an entry from ... that is ...`: ten minutes old, one millisecond over, and from a later time |

Nothing tests the change time alone by behavior. Two changes inside one clock tick have the same change time, so such a test could fail at random.

## Checks

| Check | Exit code |
|---|---|
| Unit tests of the six files that the plan names (702 tests) | 0 |
| Direct coverage of `completion-cache.ts`, `candidate-facts.ts`, `list-flow.ts`, `edge/handlers/plugin/list.ts`, `edge/register.ts` | 0 each |
| `npx tsc --noEmit`, ESLint on the nine files, `npm run fallow` | 0 each |
| Cucumber, adapter profile, `list.feature` and `list-filters.feature` (27 scenarios) | 0 |
| Cucumber, adapter profile, `status-freshness.feature` (1 scenario, 11 steps) | 0 |
| `npm run check:features` | 0 |
| Guards: one format literal 9, one `makeListHandler(deps.completionCache)`, no `loadMarketplaceManifest(` in `list-flow.ts`, gate files and list features unchanged since `9f114ec6`, one scenario | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, Task 1 | 1 on the first try, then 0 |
| The commit hook with `check:commit`, Task 2 | 0 |

The first try of the Task 1 commit failed on `partial-vocabulary-guard.test.ts`. It bans the word `unsupported` in double quotes, which was once a status. The expected file text in my test spelled that field of a fact as JSON. The test now builds the same text with `JSON.stringify` from an object. I did not change the guard. After that edit, I ran the cache test and the guard again (142 tests, exit 0), and the hook ran the direct coverage of the staged pairs again.

28 changes to the code were tried on a scratch copy, each of which had to fail a test. 27 did. The one that passed made a save merge only the file and not the memory, so I added the case `a later save keeps the facts in memory when the file is gone`, and it fails that change. These runs came before the `JSON.stringify` edit.

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the builtin profile.

## Deviations from Plan

1. **`PluginFacts` has a fourth member, `isCurrent()`.** The plan's contract lists three members, and its steps ask the store whether the check values still hold. This member answers that.
2. **`pluginFactReader` is no longer exported.** `readCatalogFacts` is now its only user, and `npm run fallow` reports the export as unused. Its test cases now reach it through `readCatalogFacts` with no cache, with the same expected facts. Plan 06-06 uses it from `edge-deps.ts`, so that plan must export it again.
3. **The code of `readCatalogFacts` was written shortly before its tests**, and not after. The changed-code runs above stand in for the first failure. The store was tests first: its tests failed with `cache.openPluginFacts is not a function`.

## Choices the plan did not settle

- A save merges the facts in memory, the facts in the file, and the new ones, and keeps the oldest time. So two Pi processes keep each other's facts, and a save never extends the ten minutes. It costs one more file read for each save that adds facts.
- Because of that second read, a list with a broken cache file writes two debug lines and not one.
- The debug lines have the tag `cache` and name the file without its folder, such as `plugin cache read failed for tools.json: ...`.
- The schema of a fact refuses extra fields, so a later field needs a new format number.
- The shape of the file is checked only by its schema. A fact that has the right shape and a false content is served until a check value changes.

## Notes for later plans

- `partial-vocabulary-guard.test.ts` reads the extension, the tests, and `docs/output-catalog.md`. A text there that shows a resolved fact as JSON would fail it.
- The stamp in the file holds absolute paths of the machine and the recorded source of the marketplace. `state.json` in the same extension folder holds the same values.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

`features/plugin/status-freshness.feature` exists, and commits `542e0264` and `43b58f9f` are in the branch.
