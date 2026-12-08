---
phase: 01-reset-command
reviewed: 2026-12-06T01:47:46Z
depth: standard
files_reviewed: 46
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/prune.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/types.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - features/plugin/help.feature
  - features/plugin/reset-recovery.feature
  - features/plugin/reset-removal.feature
  - features/plugin/reset.feature
  - features/plugin/state-lock.feature
  - features/plugin/usage-errors.feature
  - features/step_definitions/config.steps.ts
  - features/step_definitions/plugin/reset.steps.ts
  - features/support/world.ts
  - test/architecture/flag-catalog-drift.test.ts
  - test/architecture/soft-dep-marker-policy.test.ts
  - test/bridges/mcp/unstage.test.ts
  - test/e2e/import-command.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/reset.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/types.test.ts
  - test/index.test.ts
  - test/integration/standalone-prune.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/read-pass.test.ts
  - test/orchestrators/reset/reset.messaging.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/shared/notification-grammar.test.ts
findings:
  critical: 1
  warning: 3
  info: 4
  total: 8
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-06T01:47:46Z
**Depth:** standard
**Files Reviewed:** 46
**Status:** issues_found

## Summary

I reviewed the changes since `0b413675`: the `/claude:plugin reset` command (edge handler, router, flag catalog), the sweep (`orchestrators/reset/sweep.ts`, `sweep-removals.ts`), the rebuild through apply's step code (`createRebuildScopePass`, `applyDeclaredDisabledInstalls`, `reportApplyPasses`), the `honorDeclaredDisabled` install option, `unstageAllOwnedMcpServers`, and the cucumber scenarios and step definitions.

The rebuild wiring is sound. It writes no config: installs run in orchestrated mode, `writeOrchestratedDeclarations` writes only when `stampDisabled` is true, and MIG-01 writes nothing over the empty state the sweep leaves. Lock ordering is correct: the sweep's lock is released before apply's per-step locks are taken. `honorDeclaredDisabled` lands a declared-disabled root disabled and writes nothing.

The main problem is NFR-10. The sweep treats the extension root as a trusted boundary and never checks whether it is a symbolic link. A project that ships `.pi/pi-claude-marketplace` as a link makes `reset` empty the link's target directory. I reproduced this in a scratch directory: a link to a sibling directory lost its files and its `.git` folder. Separately, the cascade misreports in three cases: phantom `(installed)` rows when the config stops the read pass, data deletion reported as "nothing to change", and leftover owned files when the extension root is missing.

## Critical Issues

### CR-01: Sweep follows a symbolic-link extension root and empties its target (NFR-10, data loss)

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:65-70`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:255-267,346-363`
**Issue:** `clearExtensionRoot` calls `childrenRemoval(locations.extensionRoot, locations.extensionRoot, kept)`. Its guard is `assertPathInside(extensionRoot, extensionRoot)`, and `createPathSafetyGuard` trusts the boundary itself: it lstats only the segments *below* `parent`, and here there are none. Each child check is also `assertPathInside(extensionRoot, child)`, so it never inspects the root either. `pathExists` and `lockfile.lock(..., { realpath: false })` both follow the link. Nothing refuses an extension root that is a symbolic link.

For the project scope, the extension root is `<cwd>/.pi/pi-claude-marketplace`, a path a cloned repository can commit as a symbolic link, such as `-> ../..` or `-> ../../<sibling>`. Plain `/claude:plugin reset` (no `--scope`) includes the project scope. The sweep reads the link target's (absent) `state.json` as empty, passes the config check, and then `rm -rf`s every child of the target except `.state-lock`, `git-neutral`, `state.json`, and `data`. I reproduced this in the scratchpad with `sweepScope(locationsFor("project", repo))`, where `repo/.pi/pi-claude-marketplace -> ../../victim`: `victim/important.txt` and `victim/.git/` were deleted, and the sweep returned success with no row. This is a deletion outside the NFR-10 roots. It is not the accepted case of a link *child* (where only the link itself is unlinked): here the root itself is the link, so its whole target is emptied.
**Fix:** Refuse the scope before taking the lock when the extension root (or anything between the scope anchor and it) is a symbolic link. Check from the scope root down, so the extension-root segment is lstat'ed:
```ts
// sweep.ts, in sweepScope before withExistingScopeLock
await assertPathInside(locations.scopeRoot, locations.extensionRoot, "reset sweep");
// project scope: also refuse a linked `.pi`
if (locations.scope === "project") {
  await assertPathInside(path.dirname(locations.scopeRoot), locations.scopeRoot, "reset sweep");
}
```
Let the `SymlinkRefusedError` fall into the existing catch, which returns `failureRow(...)` and `undefined`, so the scope changes nothing. Add a sweep unit test and a cucumber scenario with a linked `.pi/pi-claude-marketplace` whose target keeps its bytes.

## Warnings

### WR-01: A config that stops the read pass reports every existing record as "(installed) dependency installed"

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:103-105`, `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:84-105,218-223`
**Issue:** When `configStopsReadPass(config)` is true (an invalid layer or a layer gap), `sweepLocked` removes nothing and returns `emptyState()`. `resetScope` treats that like a completed sweep and still runs the rebuild. There, `openScopePass` pushes only the `invalid-block` config rows (no `plugin` key) and returns `undefined`. `resetScope` then reloads the state, which still holds every original record, and `pushDependencyRows` adds a `plugin-installed` row with `dependencyInstalled: true` for each record that no row names. That is all of them. The cascade claims the reset installed every plugin as a dependency, with the `/reload` hint, when nothing was touched. The sweep unit test (`sweep.test.ts:285-300`) checks only the sweep's return value, and no reset-level test or scenario covers this path.
**Fix:** Distinguish "removed nothing on purpose" from "swept". For example, return a discriminated result such as `{ kind: "swept"; state } | { kind: "untouched" } | undefined`. On `untouched`, skip `pushUnreportedRows`, or skip the post-rebuild state read entirely. Add a reset test with recorded plugins and an unparseable `claude-plugins.json` that asserts the cascade holds only the config row.

### WR-02: Plugin data deleted without a record is reported as "Reset: nothing to change."

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:268-274`, `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:113-138,308-312`
**Issue:** Without `--keep-data`, the sweep deletes every child of `data/` except `_shared`. That includes the data an earlier `uninstall --keep-data` kept for plugins that no longer have a record. Removed rows come only from `swept.marketplaces` (`pushRemovedRows`), so deleting record-less data produces no row. In a scope with no records and no declarations, the run has no rows, and `resetScopes` prints `Reset: nothing to change.` after it has irreversibly deleted user-kept plugin data, clones, and caches. That contradicts the tri-state severity model (output must reflect what was carried out), and it hides the destructive half of the command.
**Fix:** Have `clearExtensionRoot` report what it removed under `data/` (for example, the `<mp>/<plugin>` directories it deleted). Push a row per deleted data directory, or one summary row, so the run is never reported as empty after a deletion. At minimum, do not print "nothing to change" when the sweep removed any entry.

### WR-03: A scope with no extension root keeps its owned agent files and marked `mcp-adapter.json` entries

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:63-67`
**Issue:** When `<scopeRoot>/pi-claude-marketplace/` is missing, `sweepScope` returns `emptyState()` and skips every removal. The marker-based removals do not depend on records: `removeOwnedAgents` (agent marker) and `removeOwnedMcpEntries` (`_piClaudeMarketplace` marker). The most likely way to reach this state is a user who deleted the extension folder by hand, the manual reset this command replaces. Such a user keeps generated agents that pi-subagents still loads, and marked MCP entries that pi-mcp-adapter still starts, for plugins the config no longer declares. The rebuild only overwrites the ones it reinstalls. RST-02 requires removing every artifact the current build writes for the scope, and D-NBC's identification rule is marker-based so that it works on scopes with missing records.
**Fix:** With no extension root, still run the marker-based steps (agents, `mcp-adapter.json`). Either create the root and take the lock (`withScopeLock` does the `mkdir`), or run those two steps without the lock and document why. Return an empty state afterwards so the rebuild proceeds. Add a sweep test that deletes the extension root of a populated scope and checks that the agents and adapter entries are removed.

## Info

### IN-01: The lock is checked only before `state.json` is removed

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:107-117`
**Issue:** `assertLockHeld()` runs only in the last step. If proper-lockfile reports the lock compromised (`stale: 10_000`, `update: 2_000`) during a long recursive removal, such as large `sources/` or `plugin-clones/` trees, the sweep keeps deleting while another process may already hold the lock and write into the same tree. `state.json` survives, so the scope converges on the next run, but the other process's operation can be damaged.
**Fix:** Call `assertLockHeld()` before each step in the loop (and optionally per child in `removeListed`), so a lost lock stops the deletion at once.

### IN-02: `removedNames` from `unstageAllOwnedMcpServers` has no production consumer

**File:** `extensions/pi-claude-marketplace/bridges/mcp/unstage.ts:307-337`
**Issue:** The function builds and freezes `removedNames`, but its only caller, `sweep.ts:140-141`, reads only `notices`. The field is exercised only by `test/bridges/mcp/unstage.test.ts`.
**Fix:** Drop the field and its assertions, or use it (for example, for the WR-02 removal report).

### IN-03: A throw in a scope skips the closing built-in MCP resync

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:239-249,306-307`
**Issue:** Each scope's resync runs after its sweep and *before* its rebuild. The resync that registers rebuilt servers runs only after `resetEachScope` returns. If the rebuild throws (APPLYTHROW-01), the cascade is sent and the error is rethrown, but the servers of a scope that already rebuilt stay unregistered with Pi's built-in MCP until `/reload`. The code comment acknowledges this.
**Fix:** Run the final `resyncBuiltin(run)` in a `finally` around `resetEachScope`. `resyncBuiltin` already swallows its own errors, so this is cheap.

### IN-04: A transient read-pass failure in the rebuild reports every swept plugin as uninstalled

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:113-138`
**Issue:** If the rebuild's read pass fails after a completed sweep (for example, a lock taken by another process in the window between the sweep and the rebuild), `pushRemovedRows` emits `plugin-uninstalled` and `mp-removed` rows for every swept entry. Its doc comment calls these "removed for good", but the config still declares them and the next `reset` or `apply` brings them back. The rows are accurate about the disk, but they read as permanent removals beside a single `state.json` failure row.
**Fix:** When the scope's rows contain a read-pass `invalid-block`, skip `pushRemovedRows` for declared entries, or mark them with the failure's reason so the user knows to rerun.

---

_Reviewed: 2026-12-06T01:47:46Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
