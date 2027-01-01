---
phase: 05-plugin-names-manifest-and-catalog
plan: "02"
subsystem: domain
tags: [marketplace-json, catalog, entry, invalid-manifest, cause]

requires:
  - phase: 05-01
    provides: Test catalogs that name an owner
provides:
  - entryFault, the one check of the fields of a catalog entry
  - A stub with ENTRY_FAULT in the place of each refused entry
  - A cause line on the unavailable row of an install and on the skipped row of an update
affects: [05-03, 05-05]

actuals:
  tokens: 57637
  tasks: 3
  commits: 3
plan_head_before: 420e016b47a610acd3fad21ba0293b21636edf9d
plan_head_after: 7b6a899ad33f95b7b7eba752917a542162897345

tech-stack:
  added: []
  patterns:
    - "A rule of a manifest field is one pair (field, rule) in a table, and firstFault walks the table"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/plugin.ts
    - extensions/pi-claude-marketplace/domain/manifest.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
    - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
    - docs/output-catalog.md
    - parity/marketplaces.json

key-decisions:
  - "D-CPL5-08: a field with a wrong value refuses one plugin and not the catalog, and the user reads the field and the rule"

requirements-completed: []

coverage:
  - id: D1
    description: "A catalog with one bad entry loads, names the field and the rule, and installs the other plugins"
    requirement: PMNF-04
    verification:
      - kind: e2e
        ref: "features/plugin/list.feature#An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install"
        status: pass
      - kind: unit
        ref: "test/domain/components/plugin.test.ts#entryFault"
        status: pass
    human_judgment: false
  - id: D2
    description: "An installed plugin whose entry turns invalid keeps running, and update skips it with the cause"
    requirement: PMNF-04
    verification:
      - kind: e2e
        ref: "features/plugin/pending.feature#An installed plugin whose entry turns invalid keeps running and is no pending change"
        status: pass
    human_judgment: false
  - id: D3
    description: "Prune keeps the dependencies of such a plugin"
    requirement: PMNF-04
    verification:
      - kind: e2e
        ref: "features/plugin/prune.feature#Pruning keeps the dependency of an installed plugin whose marketplace entry turned invalid"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/dependency-index.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Claude Code refuses an entry for exactly the fields of the table"
    verification: []
    human_judgment: true
    rationale: "The table comes from probes of Claude Code 2.1.358 on 2026-12-27. No test of this repository runs Claude Code."

duration: 69 min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 02: A Catalog Entry That Is Refused Alone Summary

**One bad entry of `marketplace.json` makes only its own plugin unavailable. `info`, `install`, and `update` name the field and the rule, and an installed plugin keeps running with its dependencies.**

## Performance

- **Duration:** 69 min, of which a large part was the commit hooks under memory pressure
- **Started:** 2026-12-28T01:33:45Z
- **Tasks:** 3
- **Files modified:** 56

## Accomplishments

- `entryFault` checks every field of the plan's table, in its order. `null` is wrong everywhere, and an unknown key refuses nothing.
- The reader puts a stub in the place of a refused entry, and the rest of the catalog works.
- The rows of a refused install and of a skipped update have a `cause:` line. A refused `hooks` source and conflicting manifests get one too.
- `prune` reads a plugin with a refused entry from its installed copy.

## Task Commits

1. **Task 1: An entry with a wrong strict, from the catalog to list, info, and install** - `461e9b5` (feat)
2. **Task 2: Every field of the table, and a plugin that is installed already** - `23e3adb` (feat)
3. **Task 3: The output catalog, the ledger, and the documents** - `7b6a899` (docs)

## How each scenario failed before the change

**Task 1**, 140 scenarios, 8 failed on the unchanged program:

| Scenario | How it failed |
| --- | --- |
| The new outline in `list.feature`, three rows | `list` gave `review-bot` as `available` 1.0.0, not `unavailable`, `invalid manifest` |
| `reserved-names.feature`, `__proto__` | The reason was `unsupported source` |
| `sources.feature`, conflicting manifests | The row had no cause columns |
| `sources.feature`, `./../x.json` | The row had no cause columns |
| `configuration.feature`, `./extra/hooks.json` | The row had no cause columns |
| `handler-types.feature`, the wrong `url` | The row had no cause columns |

**Task 2**, 167 scenarios, 10 failed on the state after task 1:

| Scenario | How it failed |
| --- | --- |
| The outline, `defaultEnabled` and `description` | `marketplace add` failed for the whole catalog |
| The outline, `author`, `homepage`, and `tags` | The plugin was `available` 1.0.0 |
| The outline, `settings` | The plugin was `partially-available`, `unsupported component` |
| The outline, `skills` | The reason was `unsupported source`, with a version |
| `search.feature`, the display name | The row was `(available)` 1.0.0 |
| `pending.feature`, the installed plugin | `pending` and the reload passed. The skipped row of `update` had no cause |
| `prune.feature`, the dependency | `prune` failed: kind `cascade`, severity `error` |

- The row for `strict` passed already, because task 1 made it work.
- With the stub and without the change of `dependency-index.ts`, the prune scenario failed in the other way: kind `cascade`, needs reload `true`. So `prune` removed `lib`.
- "Info lists the commands of an unavailable plugin from its command paths" passed before and after. Its setup changed, because the reader now refuses `"skills": 42`.

## Results of the checks

| Check | Result |
| --- | --- |
| Verify command of task 1, on the last commit | exit 0, 145 scenarios passed |
| Verify command of task 2, on the last commit | exit 0, 167 scenarios passed |
| Verify command of task 3 | exit 0, `Parity gate passed.`, `Feature gate passed: 3890 scenarios` |
| `info`, `install`, `update`, `enable`, `import`, `uninstall`, and `marketplace/update` features | 266 scenarios passed, on the program of task 2 |
| Unit tests of `orchestrators`, `edge`, `domain`, `shared`, and `bridges` | passed, on the program of task 2 |
| `npm run check:static`, fallow included | passed in the hook of each commit |
| ESLint with an empty cache | passed on the last commit, in parts; then `npm run lint` exit 0 with that cache |

Task 3 changes no file of the program, so the results of task 2 hold for the last commit.

Direct coverage is 100% of lines, functions, and branches for each changed source: `domain/components/plugin.ts`, `domain/manifest.ts`, `domain/plugin-resolver.ts`, `orchestrators/types.ts`, `shared/errors.ts`, `shared/notification-grammar.ts`, `shared/notification-resolve.ts`, `shared/notification-types.ts`, `shared/probe-classifiers.ts`, and in `orchestrators/plugin/` the files `dependency-index.ts`, `fetch.ts`, `info.ts`, `install.messaging.ts`, `update-preflight.ts`, and `update-row.ts`.

Each `grep` criterion of the three tasks gives the expected number. `test/domain/components/plugin.test.ts` names each field of the table and each field that refuses nothing. No page under `docs/`, except the dated reports, says that a wrong `strict` is ignored or that an unavailable row has no cause.

**A trial with a temporary feature file**, which is not committed, ran 12 commands on an installed `app` whose entry got `"description": 5`:

| Command | Result |
| --- | --- |
| `list` | `app` 1.0.0 `(installed)`, or `(disabled)` when it is off |
| `pending`, `apply` | nothing to change |
| `info` | the installed row, `{invalid manifest}`, the recorded skill, and the note. A disabled row keeps its note and drops the reason |
| `update app@tools` | `(skipped) {no longer installable}` with the cause, a warning |
| `update` of the scope | the same row at severity `info` |
| `reinstall` | `(skipped) {no longer installable}`, no cause |
| `enable` | `(failed)`, and its cause names the field |
| `disable`, `uninstall` | work as before |

## The ledger

The row of the Marketplaces page: 38 open and 30 shipped before, 37 open and 31 shipped after. `marketplace.behavior.strict-that-is-not-a-boolean` is shipped. `marketplace.field.plugins` stays open.

## Callers that were traced

- `entryFault` is called by `refuseFaultyEntries` only, once for each entry at each load of a catalog.
- `entryDefect` is asked by `preflightStages` and by `buildBlock` in `info.ts`.
- `entryFaultOf` is read by `entryDefect` and by `readCatalogDeclarations`.
- `constraintCauseFor` serves the rows of `update`, `marketplace update`, the background update, and `apply`.

## Decisions Made

- `requirements-completed` is empty. `requirements.ready-ids` with the path of the plan blocks PMNF-04, because later plans name it too. With the short form `05-02` of the plan's text, the tool finds no plan and calls the ID ready, so that answer does not count.
- The tests of the note classifiers cover `mcpServers`, `hooks`, and `userConfig`, as the plan says, and `lspServers` too.

## Deviations from Plan

None in the program: the tasks were done as the plan says. The comments above `constraintCauseFor` and in `dependency-index.ts` also name the refused entry, so that they stay true.

## Issues Encountered

- The kernel killed `npm run lint` twice for lack of memory, once in the hook of task 1 and once alone. No commit was made then. ESLint then ran over the same paths in parts, with the same configuration and cache, and the hook passed with the full cache.
- One scenario, "Pi's JSON mode gives the number of matches the limit leaves out (SRCH-09)", timed out once under load, before any change of task 2. It passed in every later run.
- The hook of task 3 ran in the gVisor wrapper, as the plan says.

## For later plans

- **Order of the checks:** `source`, then `ENTRY_RULES`, then `AUTHOR_RULES`, then `sharedFault`. The first wrong field counts.
- **Fields of both places:** rows 9 to 19 of the plan's table stand in `SHARED_RULES`, `EXPERIMENTAL_RULES`, and the private function `sharedFault(fields)` of `domain/components/plugin.ts`. A check of `plugin.json` can call `sharedFault`.
- **A stub** holds `name`, `source: { source: "unsupported" }`, `dependencies` when the author wrote the key, and the fault under `ENTRY_FAULT`. The sentinel source can stand once in `domain/manifest.ts` and once in `test/domain/manifest.test.ts` (`refusedEntry`). Another test builds the stub with `source: {}`.
- **`refusal`** on `PluginShapeErrorShape` and `PluginUpdateSkippedOutcome` becomes the cause of the row. `constraintCauseFor` keeps its name.
- **Pinned numbers of the catalog tests:** 380 states, `PRESENTED.length` 398, and `EXPECTED_UTF8_BYTES` 73_082.
- An item that is no object, and an entry whose `name` is no text, still refuse the whole catalog.
- The new bullet in `CHANGELOG.md` has no pull request number yet.

## Known Stubs

None. The word "stub" above names the object that stands for a refused entry.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Self-Check: PASSED

The commits `461e9b5`, `23e3adb`, and `7b6a899` are ancestors of the branch head, and STATE.md and ROADMAP.md are unchanged.
