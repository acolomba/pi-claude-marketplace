---
phase: 10-skill-frontmatter-hooks
plan: 01
subsystem: hooks
tags: [hooks, routing, origin, refactor]
status: complete
requires: []
provides:
  - "`RoutingEntry.origin`, a required field typed `{ readonly kind: \"plugin\" }` (D-RG10-03)"
  - "`PLUGIN_HOOK_ORIGIN`, the frozen plugin origin, exported from `bridges/hooks/routing-state.ts`"
  - "`pushGroupHandlers` sets `origin: PLUGIN_HOOK_ORIGIN` on each flattened plugin hook"
affects: [10-03, 10-08, 10-09]
tech-stack:
  added: []
  patterns:
    - "the origin of a routed hook travels inside the entry, so the spread of `dedupeHooks` keeps the first copy's origin"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/routing-state.test.ts
    - "16 more hooks test files (the scripted insertion; list below)"
key-decisions:
  - "D-RG10-03 applied in part: every routed hook entry carries a required `origin`, and the flatten of a plugin's hooks sets the plugin origin; the member type stays inline until the overlay adds the skill arm"
requirements-completed: []  # FMRUN-06 stays open until the skill hooks run
duration: 12min
completed: 2026-12-20
actuals:
  tokens: 9193
  tasks: 1
  commits: 1
plan_head_before: 7de59442aba373bc2c93fb9b8bc1208f35143a00
plan_head_after: 135555334eb6391c8ad4c026f53961b2ffe4832e
---

# Phase 10 Plan 01: Hook Origin Summary

**Every routed hook entry now carries a required `origin`, set to the frozen plugin origin `{ kind: "plugin" }` by the flatten, so a later plan can route a skill's hooks beside the plugin's own; no hook changes how it runs, orders, or dedupes.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 1 of 1
- **Files modified:** 21 (2 source, 19 test)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 13555533 | refactor(hooks): carry the origin of each routed hook |

## Task 1: the origin field (13555533)

- `routing-state.ts`: `RoutingEntry` gains `readonly origin: { readonly kind: "plugin" }`, with a doc comment that names D-RG10-03 and why the field lives in the entry. `PLUGIN_HOOK_ORIGIN: RoutingEntry["origin"] = Object.freeze({ kind: "plugin" })`.
- `event-router.ts`: `pushGroupHandlers` pushes `origin: PLUGIN_HOOK_ORIGIN` right after `declarationIndex`.
- `dispatch.ts` is unchanged: `dedupeHooks` (`{ ...first, handlerDecl: entry.handlerDecl }`) keeps the first copy's origin.

### Scripted test edit

The script (`10-01-insert-origin.cjs`, kept in the session scratch directory, never committed) parses each file that `git grep -lzE '^\s*declarationIndex[:,]' -- test/bridges/hooks test/architecture` lists with `ts.createSourceFile`, and inserts `origin: PLUGIN_HOOK_ORIGIN,` after each `declarationIndex` property (plain or shorthand) that starts its line, whose object literal also holds `claudeEvent` and `handlerDecl`, and that is not a direct call argument. It adds the constant to the file's value import from `routing-state.ts`, or adds that import in its sorted place. Prettier then ran over the 19 files; ESLint passed on them with no fix.

Script count, matching the plan's measurement at 0db1e4f2 exactly (60 in 19 files):

| File | Inserted |
|------|---------:|
| test/bridges/hooks/routing-state.test.ts | 15 |
| test/bridges/hooks/dispatch.test.ts | 8 (5 after the typecheck) |
| test/bridges/hooks/spawn-helpers.test.ts | 7 |
| test/bridges/hooks/hook-env.test.ts | 6 |
| test/bridges/hooks/event-router.test.ts | 5 |
| test/architecture/hooks-if-field.test.ts | 5 |
| test/bridges/hooks/dispatch-exec.test.ts | 2 |
| test/architecture/hooks-async-rewake.test.ts | 1 |
| test/bridges/hooks/async-rewake/registry.test.ts | 1 |
| test/bridges/hooks/event-adapters.test.ts | 1 |
| test/bridges/hooks/handler-router.test.ts | 1 |
| test/bridges/hooks/idle-notification.test.ts | 1 |
| test/bridges/hooks/model-switch.test.ts | 1 |
| test/bridges/hooks/observed-subagent.test.ts | 1 |
| test/bridges/hooks/on-failure.test.ts | 1 |
| test/bridges/hooks/runtime.test.ts | 1 |
| test/bridges/hooks/settle.test.ts | 1 |
| test/bridges/hooks/subagent-lifecycle.test.ts | 1 |
| test/bridges/hooks/subagent-start.test.ts | 1 |
| **total** | **60 (57 after the typecheck)** |

### Red run

The first red run of `test/bridges/hooks/event-router.test.ts` passed all 352 cases: the five inserted lines there sit in inputs, and no case compared a full flattened entry. As step 4 of the plan says, one case was added first: "names the plugin as the origin of each flattened hook (D-RG10-03)". It seeds one cached plugin with a `PreToolUse` and a `Stop` hook, runs `rebuildRoutingTables`, and asserts that the origins of both buckets deep-equal `[[{ kind: "plugin" }], [{ kind: "plugin" }]]`.

Red (before the `pushGroupHandlers` edit): `✖ names the plugin as the origin of each flattened hook (D-RG10-03)`, actual `[ [ undefined ], [ undefined ] ]`.

Green (after it): the verify command passed 2572 of 2572 cases across every `test/bridges/hooks/*.test.ts`, `async-rewake/registry.test.ts`, and the two architecture files. `npm run typecheck`, `npm run lint`, and `npm run fallow` exited 0, and the commit hook's `npm run check:commit` passed.

### Verify gates

- `grep -rhE '^\s*origin: PLUGIN_HOOK_ORIGIN,$' test/bridges/hooks test/architecture | wc -l` = 57 (the plan's gate said 60; see Deviations).
- `pushGroupHandlers` sets the field once (`grep -cF 'origin: PLUGIN_HOOK_ORIGIN'` over non-comment lines of `event-router.ts` = 1).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Three inserted lines removed for TS2353; count gate 57, not 60**
- **Found during:** Task 1, step 5 (typecheck)
- **Issue:** `test/bridges/hooks/dispatch.test.ts` lines 164, 458, and 491 (at the time) are `ExecutorCall` entry projections (they hold `claudeEvent` and `handlerDecl` beside `ifPredicateKind`), not `RoutingEntry` literals. The typecheck reported TS2353 (excess `origin`) at each.
- **Fix:** As step 5 of the plan says, the three inserted lines were deleted: the return literal of `recordExecutorCall` and the two expected entries of the mutation-order case. No TS2741 (missing `origin`) appeared anywhere, so no line was added by hand.
- **Final count:** 57 inserted lines in 19 files (dispatch.test.ts 5). The count gate of the task's `<verify>` was run with 57.
- **Commit:** 13555533

**2. [Plan fallback] Added the router case for the red run**
- **Found during:** Task 1, step 4
- **Issue:** No existing case failed in the red run, so the plan's fallback applied.
- **Fix:** The new case above, in `test/bridges/hooks/event-router.test.ts` (one more line of test file beyond the scripted insertion).
- **Commit:** 13555533

## Known Stubs

None. Nothing reads `origin` yet; the skill arm and its readers come with the overlay and the environment rule.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The AST rule that picks the literals: an object literal that holds `claudeEvent` and `handlerDecl` and is not a direct call argument. It skips the override objects passed to the test entry builders (`createRoutingEntry`, `hookEntry`), whose own return literal gets the field instead. The typecheck proves that every `RoutingEntry` literal has the field. Recorded as 10.15.
- The three `ExecutorCall` projections in `dispatch.test.ts` lost the inserted field, as the plan's TS2353 rule says. The other option was to add `origin: entry.origin` to the projection, so the dispatch tests would also check which copy's origin a deduped hook keeps. That check matters when 10-08 decides the environment rule for a skill copy and a plugin copy that dedupe together. Recorded as 10.16.

## What the next plans must know

- `RoutingEntry["origin"]` is still the inline `{ readonly kind: "plugin" }`; the overlay (10-03) widens it to the named `HookOrigin` with the skill arm. Every test builder already passes `PLUGIN_HOOK_ORIGIN`.
- `recordExecutorCall` in `dispatch.test.ts` does not project `origin`. A test of the dedupe's origin choice needs that projection, or its own assertion on the bucket entries.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts (contains `PLUGIN_HOOK_ORIGIN`)
- FOUND: extensions/pi-claude-marketplace/bridges/hooks/event-router.ts (contains `origin: PLUGIN_HOOK_ORIGIN`)
- FOUND: commit 13555533 is an ancestor of HEAD
