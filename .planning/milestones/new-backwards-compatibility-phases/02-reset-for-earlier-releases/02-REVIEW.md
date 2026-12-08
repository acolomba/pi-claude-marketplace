---
phase: 02-reset-for-earlier-releases
reviewed: 2026-12-06T06:38:04Z
depth: standard
files_reviewed: 29
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/marker.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - features/lib/earlier-version-state.ts
  - features/lib/former-saved-workflows.ts
  - features/plugin/reset-earlier-releases.feature
  - features/plugin/reset-recovery.feature
  - features/plugin/reset-upgrade.feature
  - features/step_definitions/plugin/installation.steps.ts
  - features/step_definitions/plugin/reset.steps.ts
  - features/support/world.ts
  - test/orchestrators/reconcile/apply-outcomes.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/orchestrators/reset/legacy/agent-marker.test.ts
  - test/orchestrators/reset/legacy/earlier-state.test.ts
  - test/orchestrators/reset/legacy/former-workflows.test.ts
  - test/orchestrators/reset/legacy/mcp-json.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/orchestrators/reset/sweep.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 2
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-06T06:38:04Z
**Depth:** standard
**Files Reviewed:** 29
**Status:** issues_found

## Summary

Reviewed the diff since `0c2d4784`: the four modules under `orchestrators/reset/legacy/`, the sweep wiring that writes `claude-plugins.json` from earlier records before the first removal, the `config-written` outcome in the cascade, and the scenarios and unit tests. The 181 reset unit tests pass (`node --test test/orchestrators/reset/`, hermetic homes).

I traced the reader against `persistence/migrate-config.ts` and `persistence/state-io.ts`. Its entry rules (D-BG-801/802/803, FIX-02, UAT-01) match `buildConfigFromState`. I checked the state path, the agent prefix and marker, and the `mcp.json` marker shape against the `v0.1.0` and `v0.19.2` tags. Releases before 0.20 wrote no `keptOverride` into `mcp.json`, so dropping marked entries loses no user override. Every path is contained: the former-directory paths go through `formerWorkflowArtifactPath`, which runs `assertSafeName`, walks from the engine home, and refuses a symlink, and the config write goes through `saveConfig`. I found no BLOCKER.

There are three warnings:
- A refusal remedy is wrong in the common case.
- The sweep claims "read everything before the first write", but `mcp-adapter.json` is checked only after the config write.
- The one write that is meant to be permanent, the config write, does not check that the lock is still held and does not check again that the file is still absent.

The info items cover two legacy checks that the code already does elsewhere (one of them has a scenario that would pass without the new code), a stale `mcp.json` snapshot, and how earlier source text is projected.

The two accepted points were not raised again: there is no containment check on `mcp.json` itself, and a scope with no extension root runs its marker-checked removals unlocked. Note that `mcp.json` is now also rewritten on that unlocked path (`sweep.ts:132-136`). I found no concrete data-loss path there beyond the one IN-03 describes.

## Warnings

### WR-01: The state-refusal remedy tells the user to write claude-plugins.json by hand even when it already exists

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:43-44` (used at `:75`, `:158`, `:167`); reached unconditionally from `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:146`
**Issue:** `REMEDY` ("write claude-plugins.json by hand, or move state.json aside, then run /claude:plugin reset again") is appended to every refusal. `sweepLocked` calls `readEarlierState` before it looks at the config, so the remedy also appears when a valid base config already exists. `features/plugin/reset-recovery.feature:16-34` shows this: the config is present, and the row still reads `...; write claude-plugins.json by hand, or move state.json aside...`. In that case, writing the config by hand changes nothing, because the next reset reads and refuses the same `state.json`. Only the second remedy works, so a user who follows the first one stays stuck.
**Fix:** Word the remedy based on the base config's status. For example, pass it into `readEarlierState`:
```ts
// sweep.ts
const config = await loadMergedScopeConfig(locations);
const view =
  (await readEarlierState(locations.stateJsonPath, {
    configMissing: config.base.status === "absent",
  })) ?? EMPTY_VIEW;

// earlier-state.ts
const remedy = configMissing
  ? "write claude-plugins.json by hand, or move state.json aside, then run /claude:plugin reset again"
  : "move state.json aside, then run /claude:plugin reset again";
```
Then update the two `reset-recovery.feature` rows and the unit test that asserts the remedy text.

### WR-02: The sweep's claim that it reads every file before its first write is false: mcp-adapter.json is checked only after claude-plugins.json is written

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:157-158`, `:164-177`, `:248-251`
**Issue:** The comment at `:157-158` says "every file the sweep reads is read before its first write". The doc of `removeOwnedMcpEntries` (`:248-251`) says a malformed `mcp-adapter.json` "refuses the scope before any other file changes". After this phase, neither is true when the base config is absent. `writeConfigFromRecords` runs first (`:164-167`). Only then does `unstageAllOwnedMcpServers` read `mcp-adapter.json` and refuse an unreadable file or a malformed owned marker (`bridges/mcp/unstage.ts:287-299`). The test `sweep.test.ts:538` ("a removal that fails after the write keeps the written config") confirms that order. The `mcp.json` read was moved ahead of the write to fail closed, but the adapter check was not. So one bad entry in `mcp-adapter.json` refuses the scope *after* a permanent, user-owned file has been created. The agents-directory listing and the workflow-name containment checks also run after the write. CONTEXT accepts that the written config stays if a later removal fails. But a refusal that the sweep could detect before writing should not leave a write behind, and the comments now describe a guarantee the code does not give.
**Fix:** Validate the adapter file before `writeConfigFromRecords`, the same way `readLegacyMcp` is moved up. That means: read it with `readMcpConfigDoc(locations.mcpAdapterJsonPath, ADAPTER_SERVER_KEYS)` and run `assertOwnedMarkersReadable` for each marked owner. A small exported `checkOwnedMcpServers(locations)` next to `unstageAllOwnedMcpServers` keeps the bridge as the owner. Refuse with the `mcp-adapter.json` row before any write. If the order is kept on purpose, correct both comments to say the config write comes before the adapter check.

### WR-03: The config write does not check that the lock is still held and does not check again that the file is absent, so it can overwrite a user-owned claude-plugins.json

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:149-167`, `:231-246`
**Issue:** The decision to write comes from `config.base.status === "absent"`, read at `:149`. `readLegacyMcp` then runs, and `saveConfig` writes later at `:238`. `saveConfig` overwrites whatever is at the path through a tmp file and a rename; it does not create the file exclusively. The scope lock does not cover hand edits or tools outside the extension. It also does not cover another Pi process after a lock compromise, because `assertLockHeld` is called only before the `state.json` removal (`:184`). The `withExistingScopeLock` doc says "the state guards call it before they save". This is the sweep's one save that is meant to be permanent, and it skips that call. If a `claude-plugins.json` appears in that window, the reset silently replaces it with the projection. That breaks the phase rule "config never changed once it exists" (RST-07). The window is small, but the loss would be the user's own declarations.
**Fix:** Call `assertLockHeld()` and check for absence again right before the write. Pass `assertLockHeld` into `writeConfigFromRecords`:
```ts
assertLockHeld();
if ((await loadConfig(locations.baseConfigJsonPath)).status !== "absent") {
  return UNTOUCHED; // the user's config now exists; leave it to the rebuild's read pass
}
await saveConfig(locations.baseConfigJsonPath, projection, locations.scopeRoot);
```
The best fix makes the commit create the file exclusively: write the tmp file, then `link(tmp, target)`, which fails with `EEXIST`, then remove the tmp file. That needs a create-only sibling of `atomicWriteJson` in `shared/atomic-json.ts`.

## Info

### IN-01: Already-defended-elsewhere: removeFormerWorkflows repeats what the step before it already did, and its scenario does not depend on it

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:179-180`; `extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts:21-39`; `features/plugin/reset-upgrade.feature:46-69`
**Category:** necessity
**Issue:** Step 3, `removeRecordedWorkflows`, calls `unstagePluginWorkflows`. For each recorded name, that function already unlinks `locations.formerWorkflowArtifactPath(name)` (`bridges/workflows/unstage.ts:112-114`). Any failure or containment refusal there stops the sweep before step 4 (`runSteps`, `sweep.ts:198-204`). So step 4 never finds a file to remove today. The scenario "Reset removes the workflow files that an earlier release saved in the former directory" and the sweep unit test `sweep.test.ts:915` would both pass with step 4 deleted. They do not meet the project rule that a behavioral change ships with a scenario that fails without it. The module makes sense once a later phase (RMV-06/07) removes the bridge's former-directory unlink. It is Info because that removal is planned but not yet shown in the repository.
**Fix:** Keep the module, but record in STATE.md that the bridge's former-directory unlink is to be removed, and that the scenario becomes load-bearing only then. Otherwise, drop step 4 until that phase.

### IN-02: Already-defended-elsewhere: isPreTenAgentFile repeats a check isOwnedAgentFile still does, and reads each prefixed file twice

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:116-120`; `extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts:20-34`
**Category:** necessity
**Issue:** `isOwnedAgentFile` still accepts `GENERATED_AGENT_MARKER_LEGACY` (`bridges/agents/marker.ts:39`, `:74-77`), which is the same text as `PRE_TEN_AGENT_MARKER`. So the `|| isPreTenAgentFile(...)` branch never claims a file that the first check missed. For every prefixed user file without a marker, the code reads the file twice. RMV-05 (Phase 5) removes the bridge constant, which makes the branch live, so this is a planned overlap.
**Fix:** None needed now. Make sure Phase 5's RMV-05 plan names this branch as the one that takes over pre-0.10 recognition.

### IN-03: The legacy mcp.json is written back from a snapshot taken before the config write and the adapter rewrites

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:159`, `:178`; `extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts:72-85`
**Issue:** `readLegacyMcp` parses `mcp.json` before `writeConfigFromRecords` and before each owner's write to `mcp-adapter.json`. `removeLegacyMcpJsonEntries` then writes `withoutMarkedEntries(snapshot)` without reading the file again. The scope lock covers the extension's own writers but not Pi or the user, and on the no-root path no lock is held at all. An edit to `mcp.json` made inside that window is lost. Reading early was right for fail-closed, but the write should start from the current bytes.
**Fix:** Keep the early read for refusal. In `removeLegacyMcpEntries`, read again with `readLegacyMcpJson` just before the write, and write from that fresh document. If the fresh read now refuses, report it as the step's failure.

### IN-04: Earlier source text is projected verbatim, which reclassifies a pre-hosted `.json` git URL as a hosted catalog after the clone is gone

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:207-212`; `test/orchestrators/reset/legacy/earlier-state.test.ts:307`
**Issue:** `sourceText` writes `raw` as written. A `url` record whose raw is `https://host/x.json` was a git source when it was recorded (`state-io.ts:536-549`, `revalidateStoredUrlSource`). As config text, the same string parses as a hosted manifest. The rebuild then downloads a catalog instead of cloning, after the sweep has already removed the clone and the record. `migrate-config.ts` makes the same projection, so this matches the spec. The difference is that MIG-01 never deleted the record, and reset does. Separately, the reader refuses an `unknown`-kind source with no `raw`, where MIG-01 writes the source as a JSON string. That is the stricter, fail-closed choice that CONTEXT allows, but it differs from the "same rules" wording.
**Fix:** Record the reclassification as a known limitation in the phase notes, or refuse that shape with the same remedy as other unprojectable sources. Then the user can move `state.json` aside knowingly instead of losing the clone to a different source kind.

---

_Reviewed: 2026-12-06T06:38:04Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
