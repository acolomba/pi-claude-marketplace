---
phase: 01-reset-command
plan: 04
subsystem: orchestrators/reset
status: complete
tags: [reset, orchestrator, notification]
requires: []
provides:
  - createResetScopes (orchestrators/reset/reset.ts)
  - RESET_APPLIED_CONTEXT (orchestrators/reset/reset.messaging.ts)
  - "Reset: nothing to change." (renderReconcilePendingEmpty)
affects:
  - plan 01-05 composes createResetScopes in index.ts and removes the fallow markers
tech-stack:
  added: []
  patterns:
    - factory with every collaborator injected as a port (createApplyReconcile shape)
    - APPLYTHROW-01 report-then-rethrow mirror
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/reset.messaging.test.ts
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - test/shared/notification-grammar.test.ts
    - test/architecture/soft-dep-marker-policy.test.ts
decisions:
  - "Reset reuses RECONCILE_APPLIED_CONTEXT.rowPolicies by reference under the label Reset (D-NBC-01)."
  - "A marketplace row is any PerEntryOutcome whose kind starts with mp-, narrowed by a type guard over Extract<PerEntryOutcome, { kind: `mp-${string}` }>."
metrics:
  duration: ~55 min
  completed: 2026-12-05
actuals:
  tokens: 9600
  tasks: 3
  commits: 3
plan_head_before: 6b865f1cdd0f1cbe2a1f3b3a2f31af04907a2ff3
plan_head_after: c05a81323d30a0c8aa812739ffa65aeaf64cc263
---

# Phase 01 Plan 04: Reset Orchestrator Summary

`createResetScopes` runs each scope (project first) through the sweep, the routing and completion cache drops, a built-in MCP resync, and the rebuild. Then it adds `uninstalled`/`removed` rows for records the reset removed for good and sends one cascade labelled `Reset`. A run with no row sends `Reset: nothing to change.` instead.

## What was built

- `orchestrators/reset/reset.messaging.ts`: `RESET_APPLIED_CONTEXT = { Messaging: { label: "Reset" }, rowPolicies: RECONCILE_APPLIED_CONTEXT.rowPolicies }`. One owner keeps the row rules.
- `orchestrators/reset/reset.ts`: `createResetScopes(composition)`, with the ports and option shape from the plan's `<interfaces>`, written inline. Private helpers derive the types with `Parameters<...>`, so fallow reports no private-type leak. The steps per scope:
  1. `sweepScope(locationsFor(scope, cwd), { keepData, outcomes, mcpConfigNotices })`. An `undefined` result skips the rest of the scope, and the next scope still runs (D-NBC-05, RST-08).
  2. `removePluginConfigFromCache` runs for each swept plugin, then `rebuildRoutingTables()` runs once. `dropMarketplaceCache` runs for each swept marketplace, then `invalidateMarketplaceNames` runs once.
  3. The built-in resync runs, then `rebuildScope(...)` with the one transport context of the run.
  4. Inside `runScopeIsolated`, `loadState(extensionRoot, { persistMigration: false })` reads the scope again. Then each plugin or marketplace that was recorded before the sweep, is not recorded after, and is named by no row of the scope gets an `uninstalled` row (with the pre-sweep version) or a `removed` row (RST-07).
  - After the last scope, a second resync runs, then `reportPasses(..., { context: RESET_APPLIED_CONTEXT, mcpConfigNotices })`. If no cascade was sent, `notify(..., { kind: "reconcile-pending-empty", command: "reset" })` runs.
  - A throw in the scope loop calls `reportPasses` once with the rows gathered so far, then rethrows the same error (APPLYTHROW-01). A resync failure goes to `hookDebugLog("MCP built-in resync skipped: ...", "mcp")` (NFR-2).
- `ReconcilePendingEmptyMessage.command` now accepts `"reset"`, and `renderReconcilePendingEmpty("reset")` returns `Reset: nothing to change.`. The wire-schema gate passes unchanged.

## Verification

- Owner tests pass: `reset.test.ts` (14 cases), `reset.messaging.test.ts` (2), and `notification-grammar.test.ts` with the new `reset` row.
- Direct coverage is 100% for `reset.ts`, `reset.messaging.ts`, and `notification-grammar.ts`.
- `test/architecture/wire-schema.test.ts`, `soft-dep-marker-policy.test.ts`, `notify-closed-set-locks.test.ts`, and `catalog-uat/catalog-contract.test.ts` pass.
- `npm run check:commit` passed in the hook of each of the 3 commits.
- Acceptance greps: `createResetScopes` 1, `label: "Reset"` 1, git surface or `saveConfig` 0, `plugin-uninstalled` 1, `runScopeIsolated` 2, `"reset"` in types 1, `Reset: nothing to change.` in grammar 1, and `command: "reset"` in `reset.ts` 1.

## TDD Gate Compliance

- Task 1 (tracer): the implementation came before its test, so no separate RED run was recorded. The tracer gate re-ran `<verify>` end to end (owner tests and direct coverage), and it passed before expansion.
- Task 2: RED ran on the node:test owner run. 9 cases failed on their assertions (the missing `load` step in the logs, the missing removed rows, the resync rejection), then went GREEN after the implementation.
- Task 3: RED had 2 target failures on assertions: the grammar row `reset` rendered `undefined`, and the empty run sent no notification. Both went GREEN after the change.
- The repository's commit hook runs the paired tests and typecheck, so a failing-test-only commit cannot land. RED was therefore run locally and not committed. Each task is one `feat` commit.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Registered RESET_APPLIED_CONTEXT in the SC-5 marker-policy gate**
- **Found during:** Task 1
- **Issue:** `test/architecture/soft-dep-marker-policy.test.ts` scans the extension for `satisfies CommandContext<` and requires each context in its `DECLARED_MARKERS` table. Without an entry, the new context makes the gate (and the commit hook) red.
- **Fix:** Added `"RESET_APPLIED_CONTEXT (reset/reset.messaging.ts)"` to `DECLARED_MARKERS` and the independent literal row (the same policies as apply's applied context).
- **Files modified:** test/architecture/soft-dep-marker-policy.test.ts
- **Commit:** 1de1dd75

**2. [Rule 3 - Blocking] Moved two Task 2 cases into Task 1**
- **Found during:** Task 1
- **Issue:** The Task 1 code already holds the `opts.scope === undefined` branch and the refused-sweep branch. Direct coverage below 100% fails the commit hook.
- **Fix:** Task 1 also added the cases "with no scope the project scope ... before the user scope" and "a refused project sweep ...", which are Task 2 Tests 1 and 2.
- **Commit:** 1de1dd75

**3. [Process] Commit message transport**
- The worktree sandbox refused a heredoc commit and a message file under the git dir. Each message was written to the session scratchpad and passed with `git commit -F <file> -- <paths>`.

### Notes

- In the Task 2 commit, the hook failed once on `test/architecture/ssh-git-host.test.ts` ("fails a reset, naming the pid, while a held probe still runs"). That test exercises `features/lib/ssh-git-host` and does not touch this plan's code. It passed when run alone, and the retried commit passed the whole hook. This is a timing flake (the known concurrent-process flake cluster).
- `test/orchestrators/reset/reset.test.ts` imports `pluginRecord` and `marketplaceRecord` from `test/orchestrators/scope-state-seeds.ts`. That module's header still names only its two earlier consumers. Its text was not changed, because the file is outside this plan.

## Fallow markers added

Plan 01-05 deletes both markers once `index.ts` composes the reset command. `npx fallow dead-code` reported these two unused files and no unused export:

| File | Line | Marker |
|------|------|--------|
| extensions/pi-claude-marketplace/orchestrators/reset/reset.ts | 1 | `// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)` |
| extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts | 1 | `// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)` |

## Known Stubs

None. The ports are real seams that plans 01-02, 01-03, and 01-05 fill. They are not placeholder data.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
- FOUND: extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
- FOUND: test/orchestrators/reset/reset.test.ts
- FOUND: test/orchestrators/reset/reset.messaging.test.ts
- FOUND: 1de1dd75, f22f526b, c05a8132 (ancestors of HEAD)
