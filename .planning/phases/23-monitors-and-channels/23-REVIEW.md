---
phase: 23-monitors-and-channels
reviewed: 2027-01-01T20:32:14Z
depth: standard
files_reviewed: 43
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/channels.ts
  - extensions/pi-claude-marketplace/domain/components/plugin.ts
  - extensions/pi-claude-marketplace/domain/installed-manifest.ts
  - extensions/pi-claude-marketplace/domain/monitors.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/unsupported-components.ts
  - extensions/pi-claude-marketplace/edge/session-events.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/channels.ts
  - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/monitors.ts
  - extensions/pi-claude-marketplace/orchestrators/session-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/platform/channel-protocol.ts
  - extensions/pi-claude-marketplace/platform/monitor-process.ts
  - extensions/pi-claude-marketplace/platform/process-run.ts
  - features/lib/mcp-stub-server.ts
  - features/mcp-server/channels.feature
  - features/monitor/lifecycle.feature
  - features/step_definitions/mcp-server/channels.steps.ts
  - features/step_definitions/monitor.steps.ts
  - test/domain/channels.test.ts
  - test/domain/components/plugin.test.ts
  - test/domain/installed-manifest.test.ts
  - test/domain/monitors.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/unsupported-components.test.ts
  - test/edge/session-events.test.ts
  - test/index.test.ts
  - test/orchestrators/channels.test.ts
  - test/orchestrators/mcp/runtime-servers.test.ts
  - test/orchestrators/monitors.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/session-plugins.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/persistence/config-io.test.ts
  - test/platform/channel-protocol.test.ts
  - test/platform/monitor-process.test.ts
  - test/platform/process-run.test.ts
findings:
  critical: 4
  warning: 1
  info: 0
  total: 5
  necessity: 0
status: issues_found
---

# Phase 23 Code Review Report

**Reviewed:** 2027-01-01T20:32:14Z
**Depth:** standard
**Files Reviewed:** 43
**Status:** issues_found

## Summary

This review covers the original staged changes under `extensions`, `test` and `features` against `ee9513fdc` (diff hash `a2a323f033157ca483fa8f5c95aa975f07a113b0`). Concurrent fixes need a separate review. The primary risk is that a project server can inherit a user's permission to start model turns. I traced configuration and subscription behavior against pi-mcp-adapter 7.0.1. The coordinator owns full checks and Cucumber runs.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A project server can inherit a user channel grant

**Classification:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/channels.ts:65-89`

**Issue:** The check looks at the two `mcp-adapter.json` files and the extension's in-memory registry. The adapter also merges the project's `.mcp.json`, configured ancestor files and their imports after the user's definition (pi-mcp-adapter 7.0.1, `config.ts:642-670,905-977,1150-1179`). A trusted project's server approved for tools can replace the user's server under the same key. The user marker still matches on disk. The adapter connects by key (`index.ts:1351-1369`), so the replacement's notifications start turns under the user plugin's identity. D-CPL23-02 forbids this substitution. A custom `--mcp-config` can also replace the user file the extension checked.

**Fix:** Establish the effective server's provenance before subscribing. If provenance is unavailable, refuse ambiguous keys across all applicable project sources, imports and configuration overrides. Test a trusted project with an approved tool server in `cwd/.mcp.json` sharing the user channel key and verify its message starts no turn.

### CR-02: Removing one plugin leaves its channel subscription open

**Classification:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/channels.ts:134-151`, `extensions/pi-claude-marketplace/platform/channel-protocol.ts:111-130`

**Issue:** With two approved plugins, disabling or uninstalling one deletes its key from `active` but retains its adapter watch while the other key exists. Late messages get ignored, yet the removed server stays connected. Each watch pins an active operation until closed (pi-mcp-adapter `runtime-protocol.ts:249-257,303-314`), which prevents idle disconnection (`server-manager.ts:2245`). This violates the plan's requirement to release observers on plugin removal.

**Fix:** Keep each protocol session or watch by key and close it when its owner leaves. Dispose the namespace once the last watch ends. Test two owners, remove one and assert its watch closes immediately while the other still delivers.

### CR-03: Valid linked manifests lose their monitors and channels at startup

**Classification:** BLOCKER

**File:** `extensions/pi-claude-marketplace/domain/installed-manifest.ts:31-42,50-55`, `extensions/pi-claude-marketplace/orchestrators/monitors.ts:115-118`, `extensions/pi-claude-marketplace/orchestrators/channels.ts:49-54`

**Issue:** An unpinned path plugin can link its manifest to a sibling file in its own marketplace. The resolver permits that boundary at `extensions/pi-claude-marketplace/domain/plugin-resolver.ts:601` and counts valid inline monitors as supported. The session readers receive only the plugin root and use the stricter copy boundary. They silently drop the same manifest, so the monitor never starts and approved channel declarations disappear.

**Fix:** Derive the manifest boundary from the verified installation source and pass it to both session readers. Keep pinned copies and separate monitor files confined to their plugin directory. Test the same linked manifest through resolution and session discovery.

### CR-04: The session test does not detect missing cleanup

**Classification:** BLOCKER

**File:** `test/edge/session-events.test.ts:9-30`

**Issue:** The test promises to verify refresh after commands and shutdown. It seeds no plugin and checks only listener names and calls to the wrapped function. A wrapper that simply returns the original function and a shutdown listener that does nothing would pass. Removing the call to `channels.stopOthers` would leave a disabled channel able to start turns.

**Fix:** Seed an enabled user plugin with consent and a controllable adapter watch. Disable it inside the wrapped command and assert the watch closes and late input starts no turn. With a fresh watch, assert shutdown also closes it. Include a command that changes state and then throws to exercise cleanup in `finally`.

## Warnings

### WR-01: The labeled monitor queue can cut a Unicode character in half

**Classification:** WARNING

**File:** `extensions/pi-claude-marketplace/orchestrators/monitors.ts:47-49`

**Issue:** The process reader removes a trailing high surrogate at its line limit. The queue adds a label and slices again at a different offset. An emoji with one UTF-16 code unit left after the label produces an unpaired surrogate in the model message.

**Fix:** Trim a trailing high surrogate after the final slice. Test the final message with a character spanning the remaining queue budget.

---

_Reviewed: 2027-01-01T20:32:14Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_

## Resolution in 60c94c3e8

The findings above describe the initial staged implementation. The committed version addresses all five.

- CR-01. The channel selector checks project and ancestor server keys, including argument-only overrides. Project imports and alternate adapter configs prevent subscription when the user marker cannot prove ownership. The collision and channel tests exercise each case.
- CR-02. Removing a single channel closes its watch immediately. A second channel remains active. The protocol tests exercise removal, repeated close and late delivery.
- CR-03. Session discovery reuses the recorded installation boundary. Linked manifests inside the owning marketplace work for in-place installs. Separate monitor files remain inside the plugin. Three new reader cases failed before this fix.
- CR-04. The event test seeds a user grant and server and checks that removal closes the watch and registration. It then calls shutdown with no live watch. The channel and protocol tests cover delivery and late messages separately. The real Pi monitor scenarios exercise shutdown with a live process.
- WR-01. The monitor queue preserves complete Unicode characters at its limit. A regression test covers the boundary.

The affected pairs passed direct coverage. Fallow reported no findings in the reviewed changes. Commit hooks passed after a clean lint run with a larger heap and a fixture rename to comply with the vocabulary guard.
