---
phase: 06-shared-status-cache
plan: 01
subsystem: list
tags: [list, search, plugin-facts, catalog-cache, timing]

requires:
  - phase: 05-plain-scan-and-match-fields
    provides: "the two-pass search over loadPluginListPayload, with no search index"
provides:
  - "The measurement: 5,000 rows composed from facts inside the real search, three runs, all under 150 ms"
  - "PluginFact: what the plugin files of one catalog entry say, as a row needs it (D-PS-13)"
  - "pluginFactReader(source): the one function that turns a catalog entry's plugin files into a fact"
  - "availableRowMessage(entry, fact, declaredEnabled): a plain function that reads no file"
  - "createManifestCache keeps a catalog only when it did not change during its read"
affects: [06-03 (the cache that holds the facts), 06-06 (installed rows), 06-10 (measurement record)]

actuals:
  tokens: 14349
  tasks: 3
  commits: 2
plan_head_before: a961b4dc36765702d9377756f6e2b15e3a234549
plan_head_after: c97a8e8f5857b91456890e6ef121074183cd2bf8

tech-stack:
  added: []
  patterns:
    - "Reading a plugin's files (a fact) is apart from composing its row (a pure function)"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
    - test/orchestrators/plugin/candidate-facts.test.ts
  modified:
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-row.ts
    - test/orchestrators/plugin/list-candidate-row.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/plugin-state-classifier.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/domain/manifest-cache.ts
    - test/domain/manifest-cache.test.ts

key-decisions:
  - "The stop rule did not apply, so the phase goes on"
  - "An explicit enabled opinion of the user, true or false, still removes the installs-disabled claim, because no row may change"

patterns-established:
  - "A row function takes a PluginFact and returns no promise"

requirements-completed: [SPD-02, SCACHE-01, SCACHE-02, SCACHE-04]

coverage:
  - id: D1
    description: "A search with a status filter composes 5,000 rows from facts within 150 ms at the median"
    requirement: SPD-02
    verification:
      - kind: other
        ref: "facts-spike.mjs, three runs: medians 90.9, 89.7, and 81.9 ms; exit 0 each"
        status: pass
    human_judgment: false
  - id: D2
    description: "The row of a plugin that is not installed comes from one fact, and no row changes"
    requirement: SCACHE-02
    verification:
      - kind: unit
        ref: "node --test candidate-facts, list-candidate-row, list-flow, plugin-state-classifier, search: 232 tests, 0 fail; direct coverage of the four sources exit 0"
        status: pass
      - kind: e2e
        ref: "features/plugin/list.feature and list-filters.feature, adapter profile: 27 scenarios passed, with no change under features/"
        status: pass
    human_judgment: false
  - id: D3
    description: "A catalog that changes while it is read goes to its caller and is read again by the next one"
    requirement: SCACHE-04
    verification:
      - kind: unit
        ref: "node --test manifest-cache.test.ts manifest.test.ts: 50 tests, 0 fail; the two new cases failed before the change"
        status: pass
    human_judgment: false

duration: 16min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 01: Rows From Facts Summary

**A search with a status filter composes 5,000 rows from facts in 82 to 91 ms at the median, and the rows of plugins that are not installed now come from one fact for each catalog entry, with no change in any output.**

## Performance

- **Duration:** about 16 min
- **Started:** 2026-12-15T21:57Z
- **Completed:** 2026-12-15T22:13Z
- **Tasks:** 3
- **Files modified:** 9

## The measurement (Task 1)

Script: the planning script `facts-spike.mjs`, read first and run unchanged, with a fresh empty folder for each run. Machine: Intel(R) Xeon(R) CPU E5-2680 0 @ 2.70GHz x 28, Node v26.15.0. The load is the 1, 5, and 15 minute average that the script printed. The executor ran nothing else during the runs. Just before run 1, one other Node process, which the executor did not start, used about 1.5 CPUs.

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Load | 2.5 3.0 4.0 | 2.5 3.0 4.0 | 2.4 3.0 4.0 |
| Tally line | `Plugin search: 5000 matched, 4980 not shown` | the same | the same |
| Read and parse the facts file, median (min, max) ms | 8.4 (5.8, 35.0) | 8.0 (5.3, 11.9) | 8.1 (5.9, 25.8) |
| Compose the rows from facts, median (min, max) ms | 6.8 (4.3, 16.0) | 5.5 (4.5, 10.2) | 5.1 (4.4, 8.3) |
| `search e --available`, median (min, max) ms | 90.9 (81.4, 170.0) | 89.7 (76.2, 131.0) | 81.9 (74.6, 131.5) |
| Last line and exit code | `GO: at most 150 ms`, 0 | `GO: at most 150 ms`, 0 | `GO: at most 150 ms`, 0 |

The stop rule did not apply: the median of the whole search was at most 150 ms in all three runs. It was also below 110 ms in all three, the point from which the plan calls the margin thin.

The script is a prediction, not the real command. The planning prototype took 10 to 45 ms more than this script, so the real median can be near 92 to 136 ms. The real command is measured at the end of the phase.

## Accomplishments

- `pluginFactReader` reads a catalog entry's plugin files and returns a fact: not downloaded, failed with one of five closed reasons, or resolved with its state, unsupported kinds, notes, and version.
- `availableRowMessage` takes the entry, the fact, and the user's `enabled` opinion. It reads no file and returns no promise.
- `createManifestCache` keeps a catalog only when its size and modification time are the same before and after the load.

`requirements-completed` copies the plan's list. This plan does the first part of each of the four; the later plans finish them.

## Task Commits

1. **Task 1: Measure 5,000 rows composed from facts** - no commit, as planned
2. **Task 2: Rows come from one fact per catalog entry** - `27f00968` (refactor)
3. **Task 3: A catalog that changes while it is read is not kept** - `c97a8e8f` (fix)

## Moved test cases

Every old case was in `test/orchestrators/plugin/list-candidate-row.test.ts`. "Facts" is `candidate-facts.test.ts`; "Row" is `list-candidate-row.test.ts`, both in `test/orchestrators/plugin/`.

| Old title | New title and file |
|---|---|
| composes the complete available candidate projection | Facts: reads an empty plugin folder as installable with the entry's version. Row: the same title |
| appends installs-disabled to a partially available row | Facts: names the unsupported kind of a partially available plugin and no version when none is declared. Row: the same title |
| keeps a user-enabled partial row free of the author default | Row: the same title (the files are those of the case above) |
| composes structural unavailability without an installs-disabled claim | Facts: reads a missing plugin folder as unavailable. Row: the same title |
| VER-02: an available path row shows the version its plugin.json declares over the entry's | Facts: VER-02: an installable path plugin has the version of its plugin.json over the entry's. Row: VER-02: an available row shows the fact's version over the entry's |
| VER-02: a partially available path row shows the version its plugin.json declares | Facts: VER-02: a partially available path plugin has the version of its plugin.json. Row: VER-02: a partially available row shows the fact's version over the entry's |
| VER-02: an unavailable path row keeps the entry version | Facts: VER-02: an unavailable path plugin has no version, also when the entry names one. Row: VER-02: an unavailable row keeps the entry version |
| classifies a thrown candidate probe without leaking the error | Facts: turns a read that throws into a failed fact without the error text under adapter. Row: shows the reason of a failed read without an installs-disabled claim |
| resolves a warm git mirror into an available row | Facts: VER-01: a cloned plugin that declares no version has 12 characters of its commit |
| VER-01: a warm git mirror shows the version its plugin.json declares over the entry's | Facts: VER-01: a cloned plugin has the version of its plugin.json over the entry's |
| VER-01: a warm git-subdir mirror that lacks the subdir keeps the entry version | Facts: VER-01: a git-subdir clone that lacks the folder is unavailable with no version. Row: VER-02: an unavailable row keeps the entry version |
| composes a cold (url, github, subdir) row without materializing it, 3 cases | Facts: reads (url, github, subdir)-plugin with no clone as not downloaded, 3 cases. Row: appends installs-disabled to the row of a plugin that is not downloaded; composes a bare remote row for a plugin that is not downloaded |
| flags binaries as unsupported for an official marketplace name | Facts: names binaries as unsupported for an official marketplace name. Row: flags binaries as an unsupported component |
| MREC-03: a candidate whose server is ... lists as ... under ..., 5 cases | Facts: MREC-03: a plugin whose server is ... is ... under ..., 5 cases |
| MREC-03: a cold git candidate stays remote under Pi's built-in MCP | Facts: MREC-03: a git source with no clone stays not downloaded under Pi's built-in MCP |
| MREC-03: a probe failure stays unavailable under Pi's built-in MCP | Facts: turns a read that throws into a failed fact without the error text under builtin |

New row cases with no old one: appends installs-disabled to an available row; VER-02: a row whose fact has no version shows the entry's.

## Checks

| Check | Exit code |
|---|---|
| Task 1 script, three runs | 0, 0, 0 |
| Unit tests of Task 2 (232 tests) | 0 |
| Direct coverage of `candidate-facts.ts`, `list-candidate-row.ts`, `list-flow.ts`, `plugin-state-classifier.ts` | 0 each |
| Cucumber, adapter profile, `list.feature` and `list-filters.feature` (27 scenarios) | 0 |
| Unit tests of Task 3 before the change (the 2 new cases failed, the 13 old ones passed) | not captured |
| Unit tests of Task 3 after the change (50 tests) | 0 |
| Direct coverage of `manifest-cache.ts` | 0 |
| `npx tsc --noEmit`, ESLint on the changed files, `npm run fallow`, for both tasks | 0 each |
| `npm run test:corresponding` (run again after both commits) | 0 |
| Guards: no file read in the row function, one reader, one fact type, list tests and `features/` unchanged since 9f114ec6, 15 catalog cache tests, no old case changed | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, both commits | 0 each |

Not run, as the plan says: `npm run check`. Also not run: the cucumber suite under the `builtin` profile, and the live timing script.

## Deviations from Plan

**1. The user's own opinion never adds the `installs disabled` claim.** The plan says that a row carries the claim "when the entry or the user's opinion says so". In the code (`rowClaimsInstallDisabled`), an explicit `enabled` of the user removes the claim, also when it is `false`. The code stays as it is, because no row may change. A row case that I first wrote from the plan's words failed and was corrected.

**2. The row tests have no `describe`.** The plan asks for one. The old file had none, and the `typescript-unit-tests` skill puts the cases of a module with one entry point at the top level. `candidate-facts.test.ts` has the `describe` that the plan asks for, because a later plan adds a second entry point to it.

## Choices the plan did not settle

- `PluginFact` has `readonly` fields and arrays.
- The fact of a thrown read is tested under both `adapter` and `builtin` in one loop, which takes over two old cases.
- In `manifest-cache.ts`, an entry stored earlier for another state of the file stays in memory when a later read is not kept. It serves only a file with that earlier size and time, which is the limit that the header already accepts.

## Left undone

Two comments name `availableRowMessage` as a reader of plugin files: the header of `orchestrators/plugin/git-source-probe.ts` and the comment at `orchestrators/edge-deps.ts` line 184. `candidate-facts.ts` does that read now. Both files are outside this plan, and later plans of the phase change them.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The two created files exist, and commits `27f00968` and `c97a8e8f` are in the branch.
