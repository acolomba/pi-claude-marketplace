---
phase: 06-shared-status-cache
plan: 05
subsystem: testing
tags: [completion-cache, unit-tests, mutation]

requires:
  - phase: 06-shared-status-cache
    provides: "06-03: the fact store in the same cache file; 06-04: a failed drop after an install goes to the debug log only"
provides:
  - "The proof of each command's cache drop, on the cache file itself"
  - "No command test uses the row index of the completions, so 06-08 can remove it without these seven files"
affects: [06-08]

actuals:
  tokens: 17602
  tasks: 2
  commits: 2
plan_head_before: 138b3c4f9e6959fee84be1776070f99fc6534da4
plan_head_after: 882a8682097a10a709d8bc3dedf8184c6f1344e0

tech-stack:
  added: []
  patterns:
    - "A test of a cache drop writes a short text to the cache path and looks at the file after the command"

key-files:
  created: []
  modified:
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/bootstrap.test.ts
    - test/edge/register.test.ts

key-decisions:
  - "The text that a test writes to the cache file is not a valid cache, so the proof does not depend on the format"

patterns-established: []

requirements-completed: [SCACHE-03]

coverage:
  - id: D1
    description: "marketplace update, bootstrap, install, update, uninstall, and apply remove the cache file of the changed marketplace and keep the others"
    requirement: SCACHE-03
    verification:
      - kind: unit
        ref: "the 11 changed cases in the six files under test/orchestrators/"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of seven registered commands drops its one marketplace through the cache of its registration"
    requirement: SCACHE-03
    verification:
      - kind: unit
        ref: "register.test.ts: runs registered bootstrap through the supplied lifecycle cache and the real add, and the six cases titled 'a registered ... drops the cache of its marketplace, ...'"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 05: Cache Drop Tests Summary

**The tests of the commands now look at the cache file on disk before and after the command. They no longer read the row index of the completions, which 06-08 replaces.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-16T00:04Z
- **Completed:** 2026-12-16T00:34Z
- **Tasks:** 2
- **Files:** 7 modified, all tests

## Accomplishments

- 20 cases changed: 11 in the six orchestrator files and 9 in `register.test.ts`. No source file changed.
- `getPluginIndex` is left in three test files: `test/shared/completion-cache.test.ts` and the two under `test/edge/completions/`.
- The seven cases of registered commands check the exact list of arguments of the drop.

## Task Commits

1. **Task 1: The command tests look at the cache file before and after the command** - `522f655e` (test)
2. **Task 2: The registered commands drop through the cache that their registration was given** - `882a8682` (test)

## How I showed that the cases can fail

I unpacked commit `882a8682` into a scratch folder, changed the source there, and ran the test files. Unchanged, all 1,494 tests of the seven files passed. The folder is deleted.

### `dropMarketplaceCache` does nothing

27 tests failed. 15 of them are the changed cases that expect a removed file:

- `drops a changed target after persistence and before its plugin cascade`
- `all-target update drops the cache files of changed targets in project-before-user order and keeps the file of an unchanged one`
- `successful update finalizes routes before dropping only its captured cache target`
- `WR-06: a plugin whose declaration is deleted is uninstalled while its marketplace stays recorded, and the next pass has nothing to change`
- `D-03-INV :: uninstall invalidates plugin cache for the target marketplace`
- `preservation bypasses the data path while retiring routes, caches and the last clone`
- `D-03-INV :: install invalidates plugin cache for the target marketplace`
- `D-PL8-19: adds the canonical marketplace, whose autoupdate is on by default, on a clean user scope`
- `runs registered bootstrap through the supplied lifecycle cache and the real add`
- `a registered marketplace add drops the cache of its marketplace, and the next completion offers the added plugin`
- `a registered marketplace remove drops the cache of its marketplace, and a completion reads its catalog once it is recorded again`
- `a registered marketplace update drops the cache of its marketplace, and the next completion reads the catalog`
- `a registered install drops the cache of its marketplace, and the next completions show the plugin as installed`
- `a registered reinstall drops the cache of its marketplace, and the next completion still shows the plugin as installed`
- `a registered uninstall drops the cache of its marketplace, and the next completions show the plugin as available`

The changed case `retry proof: uninstall: a refused cache drop leaves the cache file and the retry reports not installed` failed too, because its schedule expects the attempt to remove the file. The other 11 are unchanged cases, all of them `retry proof: uninstall: ...`:

- `a clone-scan failure is swallowed and the retry converges without a scan`
- `a hooks cascade refusal persists the shrunken record and the retry converges`
- `a hooks refusal on a shared clone retries without reclaiming the surviving clone`
- `an invalid config aborts before any mutation and the retry uninstalls`
- `a normalized cascade rejection mutates nothing and the retry uninstalls once`
- `a refused clone reclaim orphans the last-referenced clone across the retry`
- `a refused config write-back keeps the record and the retry deletes the entry`
- `a refused data-dir path escape propagates after the commit and the retry reports not installed`
- `a refused data-dir removal keeps the directory and the retry converges`
- `a refused state save leaves the swept config diverged and the retry converges it`
- `foreign agent content preserves the whole record and the retry converges`

The four changed cases that do not expect a removed file passed, as they must.

### One command at a time, and the other cases

| Change to the source | Changed cases that failed |
|---|---|
| `marketplace update` never drops | the first two above, and the registered update |
| `marketplace update` drops after its cascade | `drops a changed target after persistence and before its plugin cascade` |
| `marketplace add` never drops | the bootstrap case, the registered bootstrap, the registered add |
| `marketplace remove` never drops | the registered remove |
| `install` never drops | the install case, the registered install |
| `update` and `reinstall` (one shared function) never drop | the update case, the registered reinstall |
| `uninstall` never drops | the four uninstall and apply cases, the registered uninstall |
| `marketplace update` also drops when nothing changed | `leaves the cache file in place when a marketplace refresh has no effect`, and the all-target case |
| `uninstall` drops before it looks for the plugin | `RECON-03: a plugin uninstall whose target resolution meets a half-written state file ...` |
| A drop removes every file in its folder | every changed case that has the file of another marketplace |
| The registration gives its commands another cache | the seven registered commands |
| All caches share one memory | `keeps supplied lifecycle completion-cache hits isolated between registrations` |
| A failed lookup rejects | `a failed argument completion lookup offers no completion instead of rejecting (NFR-2)` |

"The four uninstall and apply cases" are the D-03-INV case, the case of the kept data, the refused drop, and the WR-06 case.

## Assertions that are gone

| Assertion | Where | Reason |
|---|---|---|
| The rows after the command are the rebuilt ones, and the count of rebuilds | the cases that expect a removed file | The plan replaces them with the state of the file. 06-08 removes the index. |
| The rows after the command are the old ones | the no-effect refresh, the all-target update, RECON-03, the unrelated marketplaces | Replaced by the same text in the file |
| A second cache instance keeps its own rows after another instance ran the command | update, all-target, apply, bootstrap, and the registered commands | D-PS-14 ends this on purpose. The isolation of the memory itself stays proven by the case of two registrations and in `completion-cache.test.ts`. |
| The made-up row of the unrelated marketplace in the completions | the registered remove, update, install, uninstall | That marketplace has no catalog on disk, so it offers nothing. Its file is checked instead. |
| `pre-test: rebuild invoked on first read` | install, uninstall | It checked the setup of the old index |

No removed assertion was about a notification, a state, a config, or an order of events.

## Two proofs that are weaker

1. **Memory.** The old cases warmed the memory of the index, so they also showed that a command clears it. The new ones prove the file and the arguments of the drop. That a drop clears the memory is proven in `completion-cache.test.ts` (`dropping one plugin index removes disk and memory state`, `a drop removes the facts of one marketplace from memory and disk`). In the registered cases, nothing warms the memory, so the completions after the command show the new state but do not depend on the drop.
2. **The failed lookup.** The old case made a cache read reject later. The new one makes `process.cwd()` throw at once, so the test no longer fails when `completionsOrNone` returns the promise without `await`. I tried that change: the suite passed, and ESLint failed with `@typescript-eslint/return-await` and `sonarjs/no-try-promise`. So lint guards it, not this test.

## Checks

| Check | Exit code |
|---|---|
| Unit tests of the six orchestrator files (1,144 tests) | 0 |
| Unit tests of `register.test.ts` (350 tests) | 0 |
| Direct coverage of `marketplace/update.ts`, `plugin/update-flow.ts`, `reconcile/apply.ts`, `plugin/uninstall.ts`, `plugin/install-flow-ledger.ts`, `plugin/bootstrap.ts`, `edge/register.ts` | 0 each |
| `npx tsc --noEmit`, ESLint on the changed files, `npm run fallow`, for each task | 0 each |
| `getPluginIndex` in `test/orchestrators` and `register.test.ts` | no match |
| `SKIP=npm-check pre-commit run --files ...`, twice for each commit | 0 each |
| The commit hook with `check:commit`, both commits | 0 each |

The first run of Task 1 failed on two leftovers of my edit: an assertion on a removed variable in `uninstall.test.ts` and an unused import in `bootstrap.test.ts`. The table shows the runs after I fixed them.

Not run: `npm run check`, as the plan says. Also not run: the cucumber suite, because no source and no feature file changed.

## Deviations from Plan

None in the changes. The plan asks for one changed copy, where the drop does nothing. I also ran the changes in the table above, because the task asked for a proof for each case.

## Choices the plan did not settle

- The text in each file is a word such as `stale` or `unrelated`, not a valid cache.
- The registered bootstrap case keeps its title, because it is still true. The case has no second cache now.
- The marketplace of the registered remove case is recorded again before the completion, as before, and its title says so. Without that step, the completion would have nothing to offer.
- In six registered cases, the names `owner` and `peer` are gone, because only one registration is left.
- The isolation case looks at `install` completions, not `uninstall` ones, because the missing plugin folder changes only those.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Commits `522f655e` and `882a8682` are in the branch, and together they hold the seven test files only.
