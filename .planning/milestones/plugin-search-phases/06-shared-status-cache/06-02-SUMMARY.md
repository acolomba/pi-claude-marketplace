---
phase: 06-shared-status-cache
plan: 02
subsystem: cache
tags: [completion-cache, containment, symlink, reset, marketplace]

requires:
  - phase: 06-shared-status-cache
    provides: "06-01: PluginFact in shared/completion-cache.ts"
provides:
  - "pluginCacheFile checks its path from the extension root, so a link at cache/ or cache/plugins/ is refused"
  - "reset drops the cache of each swept marketplace behind its own guard"
  - "The names file, its path member, and its cache operation are gone"
  - "features/plugin/linked-cache.feature with its first scenario, and two steps that later scenarios can use"
affects: [06-03, 06-04, 06-08, 06-10]

actuals:
  tokens: 12978
  tasks: 2
  commits: 2
plan_head_before: 991ea76d7b1e50ae0a7d6ab1549cdd6401606ca0
plan_head_after: 45e3fb1a08f177a2cc199d4bc45753d68a478c1b

tech-stack:
  added: []
  patterns:
    - "A path getter passes the extension root to assertPathInside when a folder between that root and the file can be a link"

key-files:
  created:
    - features/plugin/linked-cache.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/persistence/locations.ts
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - features/step_definitions/scope-state.steps.ts
    - test/orchestrators/marketplace/add.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/persistence/locations.test.ts
    - test/shared/completion-cache.test.ts

key-decisions:
  - "None beyond the plan's"

patterns-established:
  - "A test double of the cache is a real cache with only the drop replaced"

requirements-completed: [SCACHE-06, SCACHE-05]

coverage:
  - id: D1
    description: "A link at cache/ or cache/plugins/ is refused, and nothing behind it changes"
    requirement: SCACHE-06
    verification:
      - kind: unit
        ref: "test/persistence/locations.test.ts: plugin cache refuses a symlinked cache folder; plugin cache refuses a symlinked intermediate directory"
        status: pass
      - kind: e2e
        ref: "features/plugin/linked-cache.feature, adapter profile: 1 scenario (1 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A cache drop that fails stops neither a reset, a marketplace add, nor a marketplace remove"
    requirement: SCACHE-05
    verification:
      - kind: unit
        ref: "reset.test.ts: a cache drop that fails is logged and the reset goes on (SCACHE-05); add.test.ts and remove.test.ts: one case each of a failed drop"
        status: pass
    human_judgment: false

duration: 17min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 02: Contained Cache File Summary

**The path check of a marketplace's cache file now starts at the extension root, so a linked `cache/` folder is refused, and a cache drop that fails no longer stops a reset.**

## Performance

- **Duration:** about 17 min
- **Started:** 2026-12-15T22:31Z
- **Completed:** 2026-12-15T22:48Z
- **Tasks:** 2
- **Files:** 12 modified, 1 created

## Accomplishments

- `pluginCacheFile` refuses a link at `cache/`, at `cache/plugins/`, and at the file. Every caller of the getter that drops a cache has a `try` around it, so no command fails.
- `/claude:plugin marketplace remove` in a project with a linked `cache/` prints its normal `(removed)` row and leaves both files behind the link as they were.
- `reset` guards the drop of each marketplace by itself. A failure is one line in the debug log.
- No code of the extension names `marketplace-names.json`.

`requirements-completed` copies the plan's list. This plan does its part of both; later plans finish them.

## Task Commits

1. **Task 1: The commands drop only the plugin cache, and a failed drop never stops a reset** - `cfb783b5` (refactor)
2. **Task 2: A linked cache folder is refused, so nothing behind it changes** - `45e3fb1a` (fix)

## How the new tests failed before the change

| Test | Failure |
|---|---|
| `a cache drop that fails is logged and the reset goes on (SCACHE-05)` | `resetScopes` rejected with `Error: cache drop denied`, thrown from `dropCompletionCaches`. The reset stopped before the second drop and the rebuild. The other 25 cases passed. |
| `plugin cache refuses a symlinked cache folder` | `symlinkError instanceof SymlinkRefusedError` was false: the getter followed the link and threw nothing. |
| `plugin cache refuses a symlinked intermediate directory` | The getter threw, but the error named `.../cache` as the parent and not the extension root. |
| Scenario `Removing a marketplace leaves the files behind a linked cache folder alone` | The last step failed: `plugins/fixtures.json` behind the link was gone. `marketplace-names.json` was still there, because Task 1 had already removed the call that deletes it. The nine steps before it passed. |

## Test cases that changed their title or went

| Old title | Now | Reason |
|---|---|---|
| add: D-03-INV :: add invalidates marketplace-names cache for the new scope | D-03-INV :: add removes the plugin cache file of the new marketplace and keeps the other cache files | It seeds and checks the plugin cache file |
| add: invalidates names before the plugin index only after the add is durable | drops the plugin cache once and only after the add is durable | There is one drop |
| add: swallows each cache hygiene failure without rewriting the durable add (2 subtests) | swallows a failed cache drop without rewriting the durable add | One failure point is left |
| add: keeps a committed path add successful when marketplace-name cache cleanup fails | keeps a committed path add successful when the plugin cache path holds a directory | The directory is at the plugin cache path |
| remove: continues data hygiene after names invalidation fails; continues data hygiene after plugins invalidation fails | continues data hygiene after the plugin cache drop fails | One failure point is left |
| cache: invalidating marketplace names removes the named cache file; ignores a missing marketplace names cache during invalidation; propagates a non-ENOENT marketplace names unlink error | deleted | The operation is gone |

New: the reset case, and the table row `plugin cache refuses a symlinked cache folder`. The other cases of the three command tests keep their titles.

## Checks

| Check | Exit code |
|---|---|
| Unit tests of Task 1 (335 tests) | 0 |
| Direct coverage of `add.ts`, `remove.ts`, `reset.ts` | 0 each |
| Unit tests of Task 2 (594 tests, six files) | 0 |
| Direct coverage of `locations.ts`, `completion-cache.ts`, `orchestrators/plugin/shared.ts` | 0 each |
| Cucumber, adapter profile, `linked-cache.feature` (1 scenario, 10 steps) | 1 before the getter change, 0 after |
| `npx tsc --noEmit`, ESLint on the changed files, `npm run fallow`, for both tasks | 0 each |
| `npm run check:features` | 0 |
| Guards: no name of the names file in `extensions/`, no removed member in `test/`, no check that starts at `cacheDir`, two linked-folder rows, one reset case | the expected value each |
| Extra: ten more test files that reach the cache path through other commands and the completions (1,706 tests) | 0 |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, both commits | 0 each |

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the builtin profile. The new scenario has no MCP server, so it runs under the adapter profile only.

## Deviations from Plan

None. The plan was executed as written.

## Choices the plan did not settle

- The debug line of a failed reset drop is `post-reset cache drop failed: <error>`. It does not name the marketplace, like the same line of `marketplace update`. The path errors name it.
- The `Then` step lists files and no folders, as the plan's table has them. A new empty folder behind the link would not show.
- The `Given` step checks its setup by reading the folder through the link and comparing it with the table. So the table must be sorted by name, and a wrong column name fails there.
- The link in the scenario is relative (`../elsewhere`), as a repository would commit it.
- When the getter refuses, the drop does not run, so a memory entry of that marketplace stays. Nothing can read it: each reader takes its path from the same getter first.

## Notes for later plans

- A link at the extension root itself (`.pi/pi-claude-marketplace`) is still followed, because `assertPathInside` trusts its parent. The research names this limit in its section 8. It is the same for every path below that root.
- `CONCERNS.md` still lists T-01-02 and the names file. A later plan of the phase removes the entry.
- Until later plans land, an `apply` or `import` install in a scope with a linked `cache/` adds the line `completion cache refresh deferred`, and the completions offer nothing there. The plan states both.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

`features/plugin/linked-cache.feature` exists, and commits `cfb783b5` and `45e3fb1a` are in the branch.
