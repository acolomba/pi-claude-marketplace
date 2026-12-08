---
phase: 02-reset-for-earlier-releases
plan: 06
subsystem: reset
tags: [reset, sweep, earlier-releases, rst-05, rst-06, rst-07]
requires:
  - "readEarlierState, configFromEarlierState, EarlierStateView (orchestrators/reset/legacy/earlier-state.ts)"
  - "readLegacyMcpJson, removeLegacyMcpJsonEntries (orchestrators/reset/legacy/mcp-json.ts)"
  - "isPreTenAgentFile (orchestrators/reset/legacy/agent-marker.ts)"
  - "removeFormerWorkflows (orchestrators/reset/legacy/former-workflows.ts)"
  - "the config-written outcome kind (orchestrators/reconcile/apply-outcomes.ts)"
provides:
  - "SweepResult = { kind: \"swept\"; view: EarlierStateView } | { kind: \"untouched\" }"
  - "a sweep that reads state.json with reset's tolerant reader and writes the missing claude-plugins.json from the records before its first removal"
  - "removeRecordedWorkflows(locations, names: readonly string[])"
  - "the legacy mcp.json read and removal, the former-directory workflow removal, and the pre-0.10 agent removal in the sweep"
affects: [the reset earlier-release and upgrade scenarios that build on the wired sweep]
actuals:
  tokens: 18300
  tasks: 3
  commits: 3
plan_head_before: eeb84e1e63f3f1ed1528c77cda43ba0a8d311b9d
plan_head_after: 9007db3a1c7a43aedfbddd09578ecda77197c0a0
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/02-reset-for-earlier-releases/02-06-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts
    - test/orchestrators/reset/sweep.test.ts
    - test/orchestrators/reset/sweep-removals.test.ts
    - test/orchestrators/reset/reset.test.ts
    - features/plugin/reset-recovery.feature
key-decisions:
  - "RST-06: the sweep writes claude-plugins.json only when the base config is absent and the local one is not invalid, and only from a non-empty projection; with no projection it keeps the old invalid-layer and layer-gap check before any removal"
  - "RST-07 / LAYER-06: after the write the sweep reads the merged config again, and a layer gap that remains leaves the scope untouched with the written config kept"
  - "RST-05 / D-NBC-05: the legacy mcp.json is read after the no-projection config check and before the config write, so an mcp.json that does not parse refuses the scope with no write and no removal; the no-root path reads it the same way"
  - "the missing-config refusal and its remedy are gone, and failureRow always classifies its reason, since no caller passed one any more"
patterns-established: []
requirements-completed: [RST-05, RST-06]
duration: 40min
completed: 2026-12-06
status: complete
---

# Phase 2 Plan 06: Wire the Earlier-Release Reset Summary

**`reset` now reads `state.json` with its own tolerant reader, writes the missing `claude-plugins.json` from an earlier release's records before its first removal, and removes the marked `mcp.json` entries, the former-directory workflow envelopes, and the pre-0.10 agent files.**

## Performance

- **Duration:** about 40 min
- **Completed:** 2026-12-06
- **Tasks:** 3
- **Files modified:** 11

## Accomplishments

- `sweep.ts` reads the records with `readEarlierState`; the current state loader and `ExtensionState` are gone from it. A record the reader refuses (for example a schema version this release does not read) reaches the outer catch and gives one `state.json` row whose cause ends with the reader's remedy. Nothing is written or removed.
- When `claude-plugins.json` is absent, the local config is not invalid, and `configFromEarlierState` gives a non-empty projection, `writeConfigFromRecords` writes it with `saveConfig` and pushes one `config-written` row before the first removal. A failed write pushes one `claude-plugins.json` row and stops. After the write, the merged config is read again, and a layer gap that remains returns `untouched` with the config kept.
- The legacy `mcp.json` is read before the config write and before any removal, in both the locked path and the no-root path. Its marked entries leave right after the `mcp-adapter.json` entries, and its comments-dropped notice reaches `options.mcpConfigNotices`. The recorded workflow names leave the current saved directory and then the former saved directory.
- `removeRecordedWorkflows` takes the names; the reader already gives each name once. `removeIfOwnedAgent` also removes a file that `isPreTenAgentFile` claims.
- `reset.ts` walks the swept view's arrays, reads the rebuilt maps with `ownValue`, and gives a removed plugin with no recorded version an uninstalled row with no `version` member.
- `reset-recovery.feature`: the record refusal's cause chain carries the remedy; a new scenario proves the written config (`name`/`source` only, plugin entry `{}`) and the rebuild that installs `demo`; another proves that an unreadable record with no base config writes no config and changes nothing.

## Task Commits

1. **Task 1: Write the missing claude-plugins.json from the earlier records, then sweep and rebuild** - `47021b46` (feat)
2. **Task 2: Remove the marked mcp.json entries and the former-directory workflows in the sweep** - `562b4a71` (feat)
3. **Task 3: Take the pre-0.10 agent marker in the sweep and drop the last temporary markers** - `9007db3a` (feat)

## Verification

- The three owner tests pass (`sweep.test.ts` 35, `sweep-removals.test.ts` 13, `reset.test.ts` with the two new cases), each under a hermetic home through `scripts/isolated-pi-home.mjs`.
- `npm run test:coverage:direct` reports 100% direct coverage for `sweep.ts`, `sweep-removals.ts`, and `reset.ts`.
- `reset-recovery.feature` passes under the adapter profile (10 scenarios); `npm run check:features` exits 0.
- `npx fallow dead-code` exits 0, and `grep -rh 'consumed once the reset sweep calls it' extensions test features` finds nothing.
- Every commit hook ran `npm run check:commit` and passed.
- `npm run check` on the combined tree: exit 0 (static checks, unpaired, integration, cucumber adapter 2548 scenarios and builtin 267 scenarios, all passed, and direct coverage over every pair).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's LAYER-06 case would not leave a layer gap**
- **Found during:** Task 1 (Test 6)
- **Issue:** The plan seeds a local config that declares `q@other`, whose marketplace nothing declares. `findLayerMarketplaceGaps` reports only a key whose marketplace the other layer declares; a marketplace no layer declares is a dangling reference the planner reports, so the sweep would run to `swept`.
- **Fix:** The case seeds a local config that declares `p@mp`. The projection leaves `p@mp` to the local layer (FIX-02) and writes `mp` with no plugins to the base config, so the local key names a marketplace only the base layer declares: a real gap after the write. The test pins the written config, the one `config-written` row, `untouched`, and every other byte.
- **Files modified:** test/orchestrators/reset/sweep.test.ts
- **Commit:** 47021b46

**2. [Rule 2 - Coverage] Extra cases the 100% gate and the own-key read need**
- **Found during:** Tasks 1 and 2
- **Issue:** The `?? EMPTY_VIEW` arm of the locked path (an extension root with no `state.json`), the no-root refusal of an unparseable `mcp.json`, and a failed `mcp.json` rewrite had no case; the `ownValue` reads had no case that a plain index would fail.
- **Fix:** Added "an extension root with no state.json sweeps with an empty view and writes no config", "a scope with no extension root and an mcp.json that does not parse removes nothing", "an mcp.json that cannot be rewritten stops the sweep with one row and keeps state.json", and, in `reset.test.ts`, "a removed marketplace named like a prototype member still gets its rows".
- **Files modified:** test/orchestrators/reset/sweep.test.ts, test/orchestrators/reset/reset.test.ts
- **Commits:** 47021b46, 562b4a71

**3. [Scope] No edit to `bridges/agents/marker.ts` or STATE.md**
- The 02-03 SUMMARY lists no marker above `GENERATED_AGENT_PREFIX`, so `bridges/agents/marker.ts` is unchanged. No wave-1 SUMMARY lists a `code-duplication` marker, so there is no clone note to record; the orchestrator owns STATE.md.

## Fallow markers

Deleted (each was line 1 of its file):

- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-06)` (Task 1)
- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)` (Task 2)
- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)` (Task 2)
- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)` (Task 3)

Code-duplication markers recorded for a later phase: none. No wave-1 plan added one.

## Clone notes

None. No wave-1 SUMMARY lists a `code-duplication` marker against a module a later phase deletes, so STATE.md needs no `[new-backwards-compatibility]` clone bullet from this plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All eleven modified files exist and are committed.
- Commits `47021b46`, `562b4a71`, and `9007db3a` are ancestors of HEAD.
