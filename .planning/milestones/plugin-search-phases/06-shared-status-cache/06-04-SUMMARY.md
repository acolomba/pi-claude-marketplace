---
phase: 06-shared-status-cache
plan: 04
subsystem: install
tags: [completion-cache, install, debug-log, cucumber]

requires:
  - phase: 06-shared-status-cache
    provides: "06-02: pluginCacheFile refuses a linked cache folder, and the two steps of linked-cache.feature"
provides:
  - "A cache drop that fails after an install goes to the debug log only, in every mode"
  - "A scenario of apply in a project with a linked cache folder"
affects: [06-08, 06-10]

actuals:
  tokens: 4148
  tasks: 1
  commits: 1
plan_head_before: 7aa95ebb4217de544e851852d9d930fe9c07a12d
plan_head_after: 2b9f0df0c51695240cb33b6a2e7d103c365b3299

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - features/plugin/linked-cache.feature

key-decisions:
  - "The debug line keeps the default tag hooks, as the same line of uninstall and update does"

patterns-established: []

requirements-completed: [SCACHE-05, SCACHE-06]

coverage:
  - id: D1
    description: "An orchestrated install whose cache drop fails reports no warning for it and writes one debug line"
    requirement: SCACHE-05
    verification:
      - kind: unit
        ref: "install-flow-results.test.ts: SCACHE-05: collects every orchestrated maintenance warning in order and only logs a failed cache drop; install-flow-ledger.test.ts: retry proof: install: completion-cache maintenance failure stays installed and retry is idempotent"
        status: pass
    human_judgment: false
  - id: D2
    description: "Apply in a project with a linked cache folder prints one result with no warning and leaves the files behind the link alone"
    requirement: SCACHE-06
    verification:
      - kind: e2e
        ref: "features/plugin/linked-cache.feature, adapter profile: 2 scenarios (2 passed)"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 04: Failed Cache Drop After an Install Summary

**When the cache file of a marketplace cannot be removed after an install, `apply`, `import`, and the install of a missing dependency no longer print a warning. The failure is one line in the debug log.**

## Performance

- **Duration:** about 9 min
- **Started:** 2026-12-15T23:38Z
- **Completed:** 2026-12-15T23:47Z
- **Tasks:** 1
- **Files:** 10 modified

## Accomplishments

- In `collectPostCommitWarnings`, the `catch` of the cache drop calls `hookDebugLog` and adds nothing to the returned warnings. The line reads `install: completion-cache drop failed for <plugin>@<marketplace>: <error>`.
- The other five warnings of that function and their order are as before.
- Six files that named the old warning no longer name it. Their diffs touch comments and prose only.
- `linked-cache.feature` has a second scenario, which runs `apply` in a project whose `cache/` is a link.

## Task Commits

1. **Task 1: A failed cache drop after an install stays in the debug log** - `2b9f0df0` (fix)

## How the proofs failed before the change

| Proof | Failure |
|---|---|
| `install-flow-results.test.ts`, the case with every failure | The returned list held one line too many: `Plugin "app" installed; completion cache refresh deferred: cache locked` |
| `install-flow-ledger.test.ts`, the retry case | The outcome held `postCommitWarnings` with `Plugin "hello" installed; completion cache refresh deferred: cache maintenance denied` |
| The scenario | `the command reports these results` failed: after the expected row came a second result of the kind `diagnostic`, with the severity `warning`, the header `1 post-install warning surfaced from reconcile installs.`, and the refused link `cache -> ../elsewhere` in its line |

The steps of the scenario before that one passed, and the three after it were skipped. So on this tree the scenario did not show the files behind the link as changed. The plan records that it fails that way on the code of `9f114ec6`. I did not repeat that run.

## Checks

| Check | Exit code |
|---|---|
| Unit tests of the five files that the plan names (713 tests) | 0 |
| Direct coverage of `install-flow-results.ts` and `install-flow-ledger.ts` | 0 each |
| Cucumber, adapter profile, `linked-cache.feature` (2 scenarios, 23 steps, all passed) | 0 |
| `npx tsc --noEmit`, ESLint on the eight `.ts` files, `npm run fallow`, `npm run check:features` | 0 each |
| Guards: no `cache refresh deferred` in `extensions`, no `plugin index` in `install-flow-results.ts`, two scenarios | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, twice | 0 each |
| The commit hook with `check:commit` | 0 |

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the builtin profile.

## Deviations from Plan

None in behavior. Two small additions to the tests:

1. The case with every failure also checks the text of the cache's debug line, because a count of five lines alone does not show that one of them is for the cache. Its title now names SCACHE-05 and the logged drop.
2. The scenario also checks the installation record, so that version 1.0.0 is proved by the record and not only by the printed row.

## Choices the plan did not settle

- The debug line has the default tag `hooks`, because the same lines of `uninstall` and `update` have it. The lines that 06-03 added to the cache itself have the tag `cache`.
- In `install-outcome.ts`, I also took `dropMarketplaceCache` out of the sentence about the side effects behind the listed warnings, because it is no longer one of them.
- Where a removed item left a ragged line, I wrapped the rest of that sentence again. The words are the same.

## Found and left alone

- The lists in `install-outcome.ts` and `install-flow-ledger.ts` leave out the frontmatter warnings, which `collectPostCommitWarnings` also returns. They name a "PI-13 deps note", but a text search found that note only in comments. The plan limits the edits to the cache item, so both lists stay as they are otherwise.
- `import` and the install of a missing dependency have no scenario of their own for this. Both use the function that the unit case covers.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The scenario is in `features/plugin/linked-cache.feature`, and commit `2b9f0df0` is in the branch.
