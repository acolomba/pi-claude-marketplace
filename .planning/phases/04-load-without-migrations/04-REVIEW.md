---
phase: 04-load-without-migrations
reviewed: 2026-12-06T20:17:09Z
depth: standard
files_reviewed: 43
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
  - extensions/pi-claude-marketplace/bridges/mcp/index.ts
  - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
  - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
  - extensions/pi-claude-marketplace/bridges/mcp/types.ts
  - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune-rollback.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-mcp.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - features/lib/pi-runtime.ts
  - features/lib/run-tokens.ts
  - features/mcp-server/legacy-entries.feature
  - features/mcp-server/options.feature
  - features/plugin/configuration.feature
  - features/plugin/missing-config.feature
  - features/plugin/subagent-child.feature
  - features/step_definitions/config.steps.ts
  - features/step_definitions/mcp-configuration.steps.ts
findings:
  critical: 0
  warning: 3
  info: 6
  total: 9
  necessity: 1
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-06T20:17:09Z
**Depth:** standard (with cross-file checks along caller chains)
**Files Reviewed:** 43
**Status:** issues_found

## Summary

Scope: the 43 source, feature, and step files in the phase's list, diffed against `c55c144d`. Deleted modules, tests, and features (RMV-02, RMV-03) were checked for consumers that still need them. Callers of the changed seams were traced into `apply.ts`, `index.ts`, the edge handlers, `reset`, `import`, and the bridges.

**D-NBC-06 guard (`plan.ts::plansRemovalWithoutBaseConfig`).** The predicate is correct. `buildUninstallBucket` and `diffMarketplaces` read no verdict. `declaredKeys` is filled before any branch that reads the verdict (`plan.ts:501`). `withMarketplaceSourceRepairs` only adds to `marketplacesToAdd`. So deciding on `firstPlan` is sound. These paths are consistent with each other:

- The read pass (load, autoapply load, `apply`) checks CFG-03, then LAYER-06, then the plan, then the guard.
- `pending` checks CFG-03, then the state read, then LAYER-06, then the guard.
- The `autoapply on|off` base write calls `planReconcile` with no verdict. The removal buckets do not use the verdict, so this is equivalent.

Generation interaction: `loadState` throws `StateGenerationError` for any other generation, so a scope of another generation never reaches the guard. The load also skips such scopes earlier.

Two paths still matter:

- The D-PL2-09 dependency-install step drops the guard's row without a word (WR-01).
- The accepted write-back path can still remove records later (IN-01). This path is a recorded decision.

**MCP bridge.** These parts touch only `mcp-adapter.json`:

- stage, commit, and replace
- rollback
- unstage, including the reset loop
- the update swap
- the prune snapshot

The stage's `rewritesTarget` gate was removed. That is safe: past the AS-8 no-op, `newKeys.length > 0 || ours > 0` always holds. The comments notice gating is therefore unchanged.

- **Rollback and undo:** these are symmetric. The single `PriorFile` is recorded before `atomicWriteJson`.
- **Atomicity (NFR-1):** `atomicWriteJson` writes the file, and `writeFileAtomic` restores it.
- **Containment (NFR-10):** every path comes from `locations`.
- **Collision walk:** it still reads `mcp.json`, tolerates an invalid file (`collision-slots.ts:111-115`), and exempts the plugin's own marked entries.

**MCP load step.**

- `runMcpLoadStep` routes a throw through `runScopeIsolated(..., "mcp-adapter.json")`, and the scope keeps going.
- Notices go out through `notifyMcpConfigNotices` in the load, `apply`, and reset, so nothing is lost.
- The child still injects the no-op step.

**Wire and schema.** No producer or consumer of `mcp-migration`, `leftover-removed`, `McpMigration*`, `McpUnstagePartialError`, `MigrateConfigSaveError`, or `removeLegacyMcpEntries` remains in `extensions/`, `test/`, `features/`, `schema/`, or `docs/json-output.md`. `docs/output-catalog.md` still has them, as planned for DOC-03.

**Remaining defects.**

- A silently dropped guard row on a non-reconcile caller (WR-01).
- Production comments that now state behavior that no longer exists (WR-02).
- Leftovers of the two-file model in the MCP stage and the notice types (WR-03, necessity).
- Several Info items.

## Warnings

### WR-01: The dependency-install step of `marketplace update` / `marketplace add --local` / bootstrap drops the D-NBC-06 row and silently installs nothing

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:2621-2627` (the `createScopeDependencyInstall` function)

**Issue:** `installMissingDependencies` calls `readPlainPlanForScope`, which now ends in the D-NBC-06 guard (`read-pass.ts:384-397`). When the guard fires, the call returns `{ plan: undefined, invalidOutcomes: [<claude-plugins.json {not found}>] }` and does not throw. `runScopeIsolated` only catches throws. The function reads `read.plan?.pluginsToDependencyInstall ?? []` and never looks at `read.invalidOutcomes`. So the step installs nothing and returns no row. The same silent drop already happened for CFG-03 and LAYER-06 rows.

This phase adds a new way to reach it. Before Phase 4, `readScopeLocked` ran `migrateFirstRunConfig` first. That call wrote `claude-plugins.json` from state, and the step went ahead.

Failure scenario:

1. A scope has records and no `claude-plugins.json`. Either the user deleted it, or the declarations sit in the local file and one record is undeclared.
2. The user runs `/claude:plugin marketplace update M`. That command calls the step through `edge/handlers/marketplace/update.ts:68`. So do `marketplace add --local` and the bootstrap path.
3. The update's autoupdate cascade lands a version that needs a new dependency.
4. The dependency is not installed, and the command output says nothing about why.
5. The next load or `apply` stops the scope on the guard row. The user never learns that the earlier command skipped work.

**Fix:** Forward the read pass's stop rows into the step's outcomes. `dependencyInstallRows` already projects `invalid-block` rows:

```ts
await runScopeIsolated(request.scope, outcomes, async () => {
  read = await readPlainPlanForScope(reader, request.scope, request.cwd);
});
outcomes.push(...read.invalidOutcomes);
```

Then add a cucumber scenario: `marketplace update` on a scope with no base config and an undeclared record reports the `claude-plugins.json (failed) {not found}` row.

### WR-02: Production comments still describe the removed migration and the `mcp.json` writes

**File:**

- `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:2349`
- `extensions/pi-claude-marketplace/shared/session-env.ts:93-97`
- `extensions/pi-claude-marketplace/shared/session-env.ts:114-118`
- `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:429`
- `extensions/pi-claude-marketplace/shared/atomic-json.ts:16`

**Issue:** Per the typescript-style skill, a comment that misleads is a WARNING.

- **`apply.ts:2349`:** the doc of `applyReconcileWithReader` still says the read pass runs "(migrate -> load -> plan)". MIG-01 is gone, and the read pass now ends in the D-NBC-06 guard.
- **`session-env.ts:95-96` and `:116-118`:** these say legacy `mcp.json` entries are ones "that the reload migration has not moved yet, until a reinstall, an update or the migration rewrites them". After RMV-03, none of the three rewrites them. Only `reset` removes them. So the `PARTIAL_MARKER_TAIL` guard is not a temporary state. It lasts until reset, and RMV-06 has to judge it on that basis.
- **`remove.ts:429`:** the `eslint-disable-next-line no-await-in-loop` reason says each unstage "rewrites the shared agents index and mcp.json". The unstage no longer touches `mcp.json`. It rewrites `mcp-adapter.json`. The reason still justifies the disable, because of the shared agents index, but it names the wrong file.
- **`atomic-json.ts:16`:** this lists `mcp.json` among the files written under `withStateGuard`. That is now true only for reset.

**Fix:**

- `apply.ts:2349`: change "(migrate -> load -> plan)" to "(load -> plan -> D-NBC-06 guard)".
- `session-env.ts`: say the entries are "legacy `mcp.json` entries an earlier release wrote, which stay until `/claude:plugin reset` removes them (RMV-03)".
- `remove.ts:429`: change `mcp.json` to `mcp-adapter.json`.
- `atomic-json.ts:16`: change `mcp.json` to `mcp-adapter.json`.

### WR-03: Generality without instantiation — two-file restore machinery and an `mcp.json` notice file that no stage or unstage produces any more

**File:**

- `extensions/pi-claude-marketplace/bridges/mcp/stage.ts:96-105` and `:725-743` (`PriorFile[]`, `restoreFiles`)
- `extensions/pi-claude-marketplace/shared/notification-types.ts:1433` (`McpOverrideRestoredNotice.file`)

**Category:** necessity

**Issue:** Both are provable from the repo.

- **`stage.ts`:** `written: PriorFile[]` is filled only by `writeIfChanged`, which runs once per replace (`stage.ts:686`, the only call). So `written` holds at most one file. Code that lists several files is still in place: the reverse-order loop, `[...written].reverse()`, the per-file leak list, and its `eslint-disable no-await-in-loop` "restored in reverse write order". It used to order `mcp.json` before `mcp-adapter.json`. Now there is never a second file to order.
- **`McpOverrideRestoredNotice.file`:** this still allows `"mcp.json"`. Its only producers are `stage.ts:322` and `unstage.ts:130`, and both write `"mcp-adapter.json"`. Reset's `orchestrators/reset/legacy/mcp-json.ts:84` produces only `comments-dropped`.

**Fix:**

- In `stage.ts`, keep one optional `PriorFile` in `McpReplacementInternals` in place of an array. Make `restoreFiles` a single `restoreFile` call that returns zero or one leak. That also drops the `no-await-in-loop` disable.
- Narrow `McpOverrideRestoredNotice.file` to `"mcp-adapter.json"`.

## Info

### IN-01: Records can still be removed with no base config through the accepted write-back path, and nothing regenerates the config now

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:384` (guard on `outcome.base.status === "absent"` only); `persistence/config-write-back.ts` (`writePluginConfigEntry`, `writeMarketplaceConfigEntry`)

**Issue:** The guard keys only on the base file being absent. Here is the sequence:

1. A scope has records and no `claude-plugins.json`.
2. The user runs a write-back command such as `install x@M`, `marketplace add M3`, or `enable`.
3. The command creates `claude-plugins.json` holding only its own entry.
4. From then on the guard no longer fires.
5. The next `apply`, or a load with `autoapply` on, uninstalls every other record and removes every other marketplace.

CONTEXT records this as accepted and defers it. One thing changed with MIG-01's removal, though. Before, any load between the deletion and the write-back command regenerated the full base config. Now nothing does, so the exposure window has no end. The guard's failure row does not mention the hazard either.

**Fix:** No code change is required by the decision. When the deferred item comes back, use the same predicate (`plansRemovalWithoutBaseConfig` over the projected config) in the write-back helpers. They should warn, or refuse, when they would create a base config over undeclared records. Consider also adding one sentence to `composeMissingBaseConfigCause`: an install or marketplace add before the repair declares a new, partial config.

### IN-02: A failed MCP load step names `mcp-adapter.json` even when the failure is the scope's state lock or `state.json`

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:448-456` (`runMcpLoadStep`); `orchestrators/reconcile/option-withhold.ts:85-93`

**Issue:** The hold-back takes the scope's state lock, and it reads `tx.state` through `withLockedStateTransaction`. Another process can take that lock between the read pass and the step. When that happens the row reads `mcp-adapter.json [scope] (failed) {lock held}`. A `state.json` that turned unparseable in between gives `mcp-adapter.json ... {unparseable}`. In both cases the row names the wrong file. The NFR-2 isolation still holds, so this is only an attribution problem.

**Fix:** In `runMcpLoadStep`, pick the basename by error class. `StateLockHeldError` and a cause that is a `SyntaxError` from `loadState` map to `state.json`. Anything else maps to `mcp-adapter.json`. Alternatively, accept the current wording and record that in the `runMcpLoadStep` doc.

### IN-03: `docs/json-output.md` still lists `mcp.json` for `left-unchanged`, and nothing produces that any more

**File:** `docs/json-output.md:813`

**Issue:** The `file` row says "`mcp-adapter.json`, or `mcp.json` for `comments-dropped` and `left-unchanged`". The only producer of an `mcp.json` `left-unchanged` notice was the deleted `removeLegacyMcpEntries`. Now the only `mcp.json` notice is reset's `comments-dropped` (`reset/legacy/mcp-json.ts:84`). The schema enum can stay. The prose overstates what can be emitted.

**Fix:** Change the row to "`mcp-adapter.json`, or `mcp.json` for a `comments-dropped` notice from `reset`".

### IN-04: The RMV-03 requirement text conflicts with the locked collision-walk decision

**File:** `.planning/REQUIREMENTS.md:39`; `extensions/pi-claude-marketplace/bridges/mcp/stage.ts:21-27`

**Issue:** RMV-03 says install, update, and uninstall "no longer read `mcp.json`". The stage still reads every Pi `mcp.json` (`<agentDir>/mcp.json`, `<cwd>/.pi/mcp.json`) in the AFILE-05 / MC-4 collision walk (`collision-slots.ts:93,101`). 04-05 records this as an orchestrator decision. A verifier that reads the requirement literally will find a gap.

**Fix:** Amend RMV-03, or add a D-NBC note, to say the extension's own entries are no longer read or written there, and that the collision walk still reads the user's servers.

### IN-05: Production comments still cite the retired AMIG IDs

**File:**

- `extensions/pi-claude-marketplace/bridges/mcp/marker.ts:196,202`
- `extensions/pi-claude-marketplace/domain/mcp-server-features.ts:424,548`
- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts:8`
- `extensions/pi-claude-marketplace/shared/notification-mcp.ts:56` (AMIG-03)

**Issue:** These comments anchor the behavior they describe to requirement IDs that belong to the removed move and its notice. 04-05 left them on purpose. They will mislead anyone tracing those IDs. RMV-07 (Phase 6) will also look for legacy names outside `reset`.

**Fix:** Re-anchor each one to the requirement that still owns the behavior:

- marker ownership: AG-5 / MC-5 / RST-05
- unenforced tool rules: ANAME-07
- `printable`: D-PL3-14 / AFILE-04

Do this in Phase 6 or in DOC-03.

### IN-06: Hand-wrapped comment lines

**File:**

- `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:561` (about 110 characters)
- `extensions/pi-claude-marketplace/bridges/mcp/stage.ts:692` (over 100 characters)
- `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1519-1521` ("A restore that cannot" / "write throws" broken mid-sentence)
- `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:555-556` ("becomes a" / "failed" split)

**Issue:** Prettier does not reflow comments. These blocks were edited by hand and left past the 100-column print width or broken in odd places.

**Fix:** Reflow each block to 100 columns.

## Fixes

Applied on 2026-12-06.

| Finding | Status  | Commit     | Change                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------- | ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| WR-01   | fixed   | `b3799f47` | `createScopeDependencyInstall` pushes the read pass's stop rows into its outcomes, and `dependencyInstallRows` now also projects `layer-marketplace-gap`, so CFG-03, LAYER-06, and D-NBC-06 stops all reach the step's rows. Unit tests in `apply.test.ts` and `notify.test.ts`; the scenario `features/plugin/missing-config.feature` "Adding a marketplace to the local config with no base config..." fails without the fix (severity `info`, no row). |
| WR-02   | fixed   | `c2db67c8` | The four comments the finding lists, plus `bridges/mcp/marker.ts` (the marker is on `mcp-adapter.json` entries) and `bridges/mcp/types.ts` (`RawMcpDoc` no longer describes `mcp.json`).                                                                                                                                                                                                              |
| WR-03   | fixed   | `14e35b2b` | `stage.ts` keeps one optional `PriorFile`; `restoreFile` returns zero or one leak; the loop and its `no-await-in-loop` disable are gone. `McpOverrideRestoredNotice.file` is `"mcp-adapter.json"`. The notice never reaches the wire, so the schema and `docs/json-output.md` did not change. Two stage tests keep direct coverage at 100%.                                                         |
| IN-02   | fixed   | `86137bf9` | `runMcpLoadStep` names `state.json` for a `StateLockHeldError` or an error whose cause is a `SyntaxError` (an unparseable `state.json`), and `mcp-adapter.json` otherwise. `runScopeIsolated` lost its now-unused `basename` parameter. Unit tests drive the real hold-back with the lock held and with `state.json` broken.                                                                       |
| IN-03   | fixed   | `c8920199` | Verified that only reset's `comments-dropped` notice names `mcp.json`; the `file` row now says so.                                                                                                                                                                                                                                                                                                     |
| IN-06   | fixed   | `d910d1d0` | Rewrapped the named blocks (the `read-pass.ts` ones were rewritten in `86137bf9`, `stage.ts:692` in `14e35b2b`), plus the `stage.ts` header, `adapter-doc.ts` `withPluginServers`, and a `notification-json.ts` block from this phase.                                                                                                                                                              |
| IN-01   | skipped | --         | Out of scope by request; the accepted D-NBC-06 decision stands.                                                                                                                                                                                                                                                                                                                                        |
| IN-04   | skipped | --         | Out of scope by request (requirement wording).                                                                                                                                                                                                                                                                                                                                                         |
| IN-05   | skipped | --         | Out of scope by request (Phase 6 or DOC-03).                                                                                                                                                                                                                                                                                                                                                           |

---

_Reviewed: 2026-12-06T20:17:09Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
