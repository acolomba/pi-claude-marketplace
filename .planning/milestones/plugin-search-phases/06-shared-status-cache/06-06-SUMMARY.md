---
phase: 06-shared-status-cache
plan: 06
subsystem: list
tags: [list, completions, plugin-facts, upgrades]

requires:
  - phase: 06-shared-status-cache
    provides: "06-01: PluginFact and pluginFactReader; 06-03: readCatalogFacts with factOf and save"
provides:
  - "Installed and folded rows of the list take their upgrade state from the fact of their catalog entry"
  - "ComposeInstalledListRowOptions.factOf, which the list and the completions fill"
  - "classifyPluginFact(fact): the status of a catalog entry that is not installed, for the completions"
affects: [06-07, 06-08, 06-10]

actuals:
  tokens: 19227
  tasks: 2
  commits: 2
plan_head_before: d447f889348f0968170106c3c231276feed8e04d
plan_head_after: a1a9648feb02a984af43a9e9342b6803b49655bb

tech-stack:
  added: []
  patterns:
    - "A caller passes a row function the fact function of the record's own catalog"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/plugin-state-classifier.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - test/orchestrators/plugin/list-installed-row.test.ts
    - test/orchestrators/plugin/plugin-state-classifier.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/candidate-facts.test.ts
    - test/orchestrators/plugin/git-source-probe.test.ts
    - test/integration/marketplace-add-seed-mirrors.test.ts

key-decisions:
  - "The switch from a fact to a completion status is in plugin-state-classifier.ts, because edge-deps.test.ts must not change and has no case of a failed fact"

patterns-established: []

requirements-completed: [SCACHE-01, SCACHE-02]

coverage:
  - id: D1
    description: "With a current cache, an installed row keeps its upgrade after the plugin's folder is gone, in a second cache instance"
    requirement: SCACHE-02
    verification:
      - kind: unit
        ref: "list-flow.test.ts: SCACHE-02: an installed plugin stays upgradable after its folder in the checkout is gone, in a new process"
        status: pass
    human_judgment: false
  - id: D2
    description: "A folded project row takes its fact from the project scope's clone and cache file"
    requirement: SCACHE-01
    verification:
      - kind: unit
        ref: "list-flow.test.ts: SCACHE-01: a folded project row takes its fact from the project scope's clone and cache file"
        status: pass
    human_judgment: false
  - id: D3
    description: "The completions read the same facts as the list, and no completion changes"
    requirement: SCACHE-01
    verification:
      - kind: unit
        ref: "edge-deps.test.ts and test/edge/completions, unchanged since 9f114ec6; plugin-state-classifier.test.ts, describe classifyPluginFact"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 06: Installed Rows and Completions From Facts Summary

**The row of an installed plugin now takes its upgrade state from the cached fact of its catalog entry, and the completions read the same facts as the list. The second classification of catalog entries is gone.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-16T00:34Z
- **Tasks:** 2
- **Files:** 13 modified

## Accomplishments

- `composeInstalledListRow` reads no file of the plugin's catalog version. It asks `factOf`, and a cold or failed fact falls back to the version of the entry.
- The version, the enabled state, and the MCP servers of an installed plugin still come from the install record on every run.
- A folded project row uses the clones and the cache file of the project scope.
- `probeManifestEntry`, the type `ManifestEntry` of `git-source-probe.ts`, and `candidateFor` are removed.
- The completions pass a reader with no cache. Their own index and its file are as they were.

## Task Commits

1. **Task 1: Installed rows and folded rows take their upgrade state from facts** - `963b4c93` (refactor)
2. **Task 2: Completions classify catalog entries through the same reader** - `a1a9648f` (refactor)

## From the deleted probe cases to the fact cases

The deleted cases were in `git-source-probe.test.ts`. Each fact case is in `candidate-facts.test.ts`.

| Deleted case | Fact case |
|---|---|
| classifies a cold GitHub entry as remote | reads github-plugin with no clone as not downloaded |
| classifies a cold git-subdir entry as remote | reads subdir-plugin with no clone as not downloaded |
| classifies a cold URL entry as remote | reads url-plugin with no clone as not downloaded |
| classifies a missing path entry as unavailable | reads a missing plugin folder as unavailable |
| classifies an existing path entry as available | reads an empty plugin folder as installable with the entry's version |
| classifies an unsafe path entry name as unavailable | turns a read that throws into a failed fact without the error text under adapter |
| classifies a warm corrupt mirror as unavailable | new: turns a clone whose commit cannot be read into a failed fact |
| classifies a warm installable git entry as available | new: MREC-03: a cloned plugin with an sse server is installable under adapter (a clone at a pinned commit); VER-01: a cloned plugin that declares no version has 12 characters of its commit |
| classifies a warm missing git-subdir as unavailable | VER-01: a git-subdir clone that lacks the folder is unavailable with no version |
| classifies a warm partially available git entry | new: names the unsupported kind of a partially available cloned plugin |
| flags binaries on a path entry for an official marketplace name | names binaries as unsupported for an official marketplace name |
| flags binaries on a warm git entry for an official marketplace name | new: names binaries of a cloned plugin as unsupported for an official marketplace name |
| classifies a path entry with an sse server as ... for adapter, builtin, none | MREC-03: a plugin whose server is {"type":"sse",...} is ... under adapter, builtin, none |
| classifies a warm git entry with an sse server as ... for adapter, builtin, none | new: MREC-03: a cloned plugin with an sse server is ... under adapter, builtin, none |
| keeps a cold git entry remote for adapter, builtin, none | the three cold cases above for adapter; MREC-03: a git source with no clone stays not downloaded under builtin, and new: under none |
| keeps an entry the resolver refuses unavailable for adapter, builtin, none | turns a read that throws into a failed fact without the error text under adapter, builtin, and new: none |

The step from a fact to a status is proven by the five cases of `describe("classifyPluginFact")` in `plugin-state-classifier.test.ts`.

## Runs on changed code

The two new list cases failed on the code before Task 1. The rows of the fold case already matched there, and the case failed because the project cache file did not exist.

After both commits, I changed the source in a scratch copy and ran `list-flow`, `list-installed-row`, and `edge-deps`. The unchanged copy passed. A first round ran on an incomplete copy where every file failed to load, so I discarded it. The copies are deleted.

| Change | Cases that failed |
|---|---|
| Installed rows read the plugin files and not the cache | the new upgradable case, the new fold case |
| The fold reads with the user scope's locations | the new fold case |
| A disabled record asks for a fact | D-P6-22 / ENBL-04: classifies a disabled record without reading its MCP verdict or a fact |
| A cold or failed fact counts as a partial resolution | the new case of the failed fact, and seven older cases |

## Checks

| Check | Exit code |
|---|---|
| Task 1 unit tests of the six files that the plan names (333 tests) | 0 |
| Direct coverage of the four Task 1 sources | 0 each |
| Task 1 ESLint | 1 on the first run (eight parameters in one function), then 0 |
| Cucumber, adapter profile, Task 1 (35 scenarios) | 0 |
| Task 2 unit tests of the six files that the plan names, with `plugin-state-classifier.test.ts` and the vocabulary guard (686 tests) | 0 |
| `marketplace-add-seed-mirrors.test.ts`, after `install-test-peers.mjs` (6 tests) | 0 |
| Direct coverage of `edge-deps.ts` | 1 on the first Task 2 run, then 0 |
| Direct coverage of `git-source-probe.ts`, `candidate-facts.ts`, `plugin-state-classifier.ts` | 0 each |
| Cucumber, adapter profile, Task 2 (51 scenarios) | 0 |
| `npx tsc --noEmit` and `npm run fallow`, both tasks; ESLint, Task 2 | 0 each |
| Guards: the removed names, the unchanged resolver and completion tests, the unchanged list features | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, Task 1 | 1 on the first try, then 0 |
| The commit hook with `check:commit`, Task 2 | 0 |

The first try of the Task 1 commit failed on `partial-vocabulary-guard.test.ts`, which bans the word `unsupported` in double quotes. My type named that field in a `Pick`. The type is now written out as two properties. The guard is unchanged. After that edit, I ran the type check, the guard, and the two nearest unit test files again. The hook then ran the static checks, the unpaired tests, and the coverage of the staged pairs. The Task 1 scenarios ran before this edit and before the parameter change in `edge-deps.ts`. The list scenarios ran again in Task 2. `list-filters.feature` did not.

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the `builtin` profile.

## Deviations from Plan

1. **The switch on the kind of a fact is in `plugin-state-classifier.ts` and not in `edge-deps.ts`.** The plan says that `edge-deps.test.ts` covers every completion status, but it has no case of a failed read. With the switch in `edge-deps.ts`, direct coverage was 25 of 26 branches, and the plan forbids a change of that test file. The exported function is `classifyPluginFact`. Its five cases are in `plugin-state-classifier.test.ts`, so Task 2 changes that file too.
2. **Task 1 also changes `candidate-facts.ts`**, to export `pluginFactReader` again, as the orchestrator asked. `list-flow.ts` uses it too, for a catalog that cannot be read.
3. **Two fact cases for the MCP implementation `none` are new.** The plan expected a twin for each of them, but there was none.
4. **`classifyInstalledPluginRow` takes the options of the marketplace as one object.** A separate `factOf` was an eighth parameter, and ESLint allows seven.

## Choices the plan did not settle

- The completions now read the marketplace name from the record, as the list does. The old call for plugins that are not installed used the key of the record in `state.json`. The two differ only in a state file that someone edited by hand.
- The integration test reads the fact with the real record (`mp` and its source). Before, it passed the name `third-party` and no source.
- The cases of `pluginFactReader` still go through `readCatalogFacts` with no cache, as 06-03 left them.
- In `list-installed-row.test.ts`, a wrapper adds the fact function to each case, because the record and the implementation differ per case. The case of the disabled record now has a catalog entry with a newer version. Without one, no code would ask for a fact.
- The header of `git-source-probe.ts` names its callers in a few words, not as a complete list.

## Notes for later plans

- `fetch.ts` still maps its own read of an entry to a row after a download, and `info.ts` composes its own rows. Neither reads facts. This plan covers `list`, `search`, and the completions only.
- The header of `edge-deps.ts` still says that the resolver closes over `resolveStrict`. That is true only through the fact reader. 06-08 changes this file.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Commits `963b4c93` and `a1a9648f` are in the branch, and together they hold the 13 files above.
