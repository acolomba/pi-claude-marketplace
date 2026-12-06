---
phase: 04-load-without-migrations
verified: 2026-12-06T21:00:00Z
status: passed
score: 4/4 must-haves verified
covered_files:
  - ".planning/phases/04-load-without-migrations/04-01-PLAN.md"
  - ".planning/phases/04-load-without-migrations/04-01-SUMMARY.md"
  - ".planning/phases/04-load-without-migrations/04-02-PLAN.md"
  - ".planning/phases/04-load-without-migrations/04-02-SUMMARY.md"
  - ".planning/phases/04-load-without-migrations/04-03-PLAN.md"
  - ".planning/phases/04-load-without-migrations/04-03-SUMMARY.md"
  - ".planning/phases/04-load-without-migrations/04-04-PLAN.md"
  - ".planning/phases/04-load-without-migrations/04-04-SUMMARY.md"
  - ".planning/phases/04-load-without-migrations/04-05-PLAN.md"
  - ".planning/phases/04-load-without-migrations/04-05-SUMMARY.md"
  - "extensions/pi-claude-marketplace/bridges/mcp/stage.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts"
  - "features/mcp-server/legacy-entries.feature"
  - "features/plugin/missing-config.feature"
covered_digest: "v4:sha256:8a8c4dd4cf018712e673864d84644d35fe8dfef4af040668d7f905ca53a58c69"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 4: Load Without Migrations Verification Report

**Phase Goal:** A load, `apply`, `pending`, and `autoapply` migrate nothing: no code outside `reset` writes `claude-plugins.json` from state, the load-time move from `mcp.json` to `mcp-adapter.json` and its notice are gone, and install, update, and uninstall no longer read `mcp.json`.
**Verified:** 2026-12-06
**Status:** passed
**Re-verification:** No, initial verification (HEAD ed2ffbc5, includes the review-fix commits)

## Goal Achievement

### Observable Truths (ROADMAP Success Criteria)

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | A load, `apply`, `pending`, or `autoapply` in a scope with a `state.json` and no `claude-plugins.json` writes no `claude-plugins.json` (RMV-02) | VERIFIED | `persistence/migrate-config.ts` is gone and no `migrateFirstRunConfig`, `buildConfigFromState`, `MigrateConfigSaveError`, or `mergedViewForPlanning` name remains in `extensions/`, `test/`, `features/`. The only config writer left in `orchestrators/reconcile/` is `autoapply-setting.ts` (`writeAutoapplyConfig`, the explicit `autoapply on\|off`), guarded by `plansRemovalWithoutBaseConfig` (`autoapply-setting.ts:211`). `features/plugin/missing-config.feature` passes 9/9 on the adapter profile: its load, autoapply load, `pending`, `apply`, and `autoapply on` scenarios each assert `claude-plugins.json` "does not exist" and the files of the scope unchanged. The guard keeps CFG-03 semantics (`plan.ts:1083`, called from `read-pass.ts:385` and `pending.ts:456`), so removal of MIG-01 cannot turn a missing base config into a mass uninstall. |
| 2 | A load in a scope whose `mcp.json` holds an entry the extension marked moves nothing, prints no move notice, and leaves `mcp.json` and `mcp-adapter.json` byte-identical (RMV-03) | VERIFIED | `orchestrators/reconcile/mcp-migration.ts` is gone. The per-scope MCP step in `read-pass.ts` (`runMcpLoadStep`, `read-pass.ts:449`) is the option hold-back alone (`withholdUnreadableOptionServers`), with the pi-subagents child still injecting the no-op step. `legacy-entries.feature` "A load leaves a release 0.19.2 mcp.json ..." (user scope, beside a user-owned server) asserts `the session reports no results` and byte-exact `mcp.json` and `mcp-adapter.json`. It passes on both the adapter and builtin profiles (4/4 each). |
| 3 | Installing, updating, and uninstalling a plugin with MCP servers leave a marked entry in `mcp.json` byte-identical, and the servers still reach `mcp-adapter.json` or Pi's built-in MCP (RMV-03) | VERIFIED | `bridges/mcp/legacy.ts` is gone. `stage.ts`, `unstage.ts`, `update-swap.ts`, and `prune-rollback.ts` read and write `mcp-adapter.json` only (comments at `stage.ts:20`, `unstage.ts:17`, `prune-rollback.ts:433`, `update-swap.ts:1282`; no `mcpJsonPath` use remains in the bridge or the swap). The remaining `mcpJsonPath` users are `reset/sweep.ts` and `info-mcp-status.ts` (the accepted BLT-04/05 read). `legacy-entries.feature` has install, uninstall, update, and load scenarios; each asserts the seeded release 0.19.2 `mcp.json` byte-identical, and the install scenario asserts the server `plugin_demo_srv_` in `mcp-adapter.json` (adapter) or the built-in registration (builtin). 4/4 pass on each profile. |
| 4 | `persistence/migrate-config.ts`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, and the `notifyMcpMigration` family are gone with their unit tests, integration tests, and feature scenarios, and `npm run check` passes (RMV-02, RMV-03) | VERIFIED | All three modules and their tests (`test/persistence/migrate-config.test.ts`, `test/orchestrators/reconcile/mcp-migration.test.ts`, `test/bridges/mcp/legacy.test.ts`, `test/architecture/mcp-migration-notice.test.ts`) and features (`config-migration.feature`, `legacy-move.feature`) do not exist. `grep` over `extensions test features schema docs/json-output.md scripts eslint.config.js .fallowrc.json rule-packs` for `notifyMcpMigration`, `mcp-migration`, `McpMigration*`, `migrateMcpEntries`, `leftover-removed`, `McpUnstagePartialError`, `removeLegacyMcpEntries`, and `bridges/mcp/legacy` finds only reset's own local `removeLegacyMcpEntries` function in `reset/sweep.ts` (reset, so allowed). Wire schema and `docs/json-output.md` no longer name the kinds. `npm run check` was run green by the caller on this source tree (not re-run, per instruction). |

**Score:** 4/4 truths verified (0 behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `orchestrators/reconcile/plan.ts` `plansRemovalWithoutBaseConfig` | D-NBC-06 fail-safe predicate | VERIFIED | Pure; base `absent` and (uninstall or marketplace removal) |
| `orchestrators/reconcile/read-pass.ts` | Guard after the plan, MCP load step isolation | VERIFIED | Guard at 385, step runner at 449, throws become a failed row naming `state.json` or `mcp-adapter.json` |
| `orchestrators/reconcile/pending.ts` | Same guard, lists the block | VERIFIED | `pending.ts:456` |
| `orchestrators/reconcile/autoapply-setting.ts` | Refuses base write over undeclared records | VERIFIED | `base-config-missing` outcome, scenario passes |
| `bridges/mcp/{stage,unstage,types,index}.ts`, `update-swap.ts`, `prune-rollback.ts` | `mcp-adapter.json` only | VERIFIED | No `mcp.json` read or write of the extension's entries |
| `shared/notification-*.ts`, schema, `docs/json-output.md` | `mcp-migration` and `leftover-removed` kinds removed | VERIFIED | No producer or consumer remains |
| `orchestrators/reconcile/option-withhold.ts` | Kept (D-PG10-25) | VERIFIED | Wired through `runMcpLoadStep` and the startup call in `option-withhold.ts:106` |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| load / apply / autoapply load | guard row | `readScopeLocked` -> `plansRemovalWithoutBaseConfig` | WIRED | Scenarios 1, 2, 4 |
| `pending` | guard row | `pending.ts:456` | WIRED | Scenario 3 |
| `autoapply on` | refusal | `autoapply-setting.ts:211` | WIRED | Scenario 5, plus the no-record scenario that still writes |
| dependency-install step (`marketplace add --local`, update, bootstrap) | guard row | `createScopeDependencyInstall` pushes `invalidOutcomes` | WIRED | Review fix WR-01, scenario "Adding a marketplace to the local config ..." passes |
| load step throw | failed row | `runMcpLoadStep` -> `readPassFailureOutcome` | WIRED | Review fix IN-02, unit tests pass |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Missing-config scenarios (adapter) | `node scripts/cucumber.mjs --profile adapter features/plugin/missing-config.feature` | 9 scenarios, 118 steps passed | PASS |
| Legacy-entries scenarios (adapter) | same, `features/mcp-server/legacy-entries.feature` | 4 scenarios, 54 steps passed | PASS |
| Legacy-entries scenarios (builtin) | `--profile builtin` | 4 scenarios, 54 steps passed | PASS |
| Subagent-child load (no MCP file written) | adapter, `features/plugin/subagent-child.feature` | 21 scenarios, 272 steps passed | PASS |
| Reconcile and MCP bridge unit tests | `node --test` over read-pass, pending, plan, autoapply-setting, stage, unstage, update-swap, prune-rollback | 782 tests, 0 failures | PASS |

### Probe Execution

Step 7c: SKIPPED (no probes declared by the phase).

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| RMV-02 | 04-01 | No code outside `reset` writes `claude-plugins.json` from state; first-run migration leaves the load, `apply`, `pending`, `autoapply` | SATISFIED | Truth 1 and 4 |
| RMV-03 | 04-02, 04-03, 04-04, 04-05 | Load-time move and notice gone; install, update, uninstall no longer read `mcp.json` | SATISFIED | Truths 2, 3, 4. The collision walk and `info`'s override read of the user's own `mcp.json` remain by locked decision, and they do not read the extension's marked entries as install input. |

No orphaned requirements: REQUIREMENTS.md maps only RMV-02 and RMV-03 to Phase 4.

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` in changed source or feature files. The review's WR-01, WR-02, WR-03, IN-02, IN-03, and IN-06 are closed by commits `b3799f47`, `c2db67c8`, `14e35b2b`, `86137bf9`, `c8920199`, `d910d1d0`; WR-01 has a failing-without-fix scenario.

| Item | Severity | Status |
| ---- | -------- | ------ |
| IN-01: an install with no base config writes a one-entry config, after which `apply` may remove other records | Info | Accepted, logged decision (D-NBC-06) |
| IN-04: RMV-03 text says "no longer read `mcp.json`" while the collision walk and `info` still read it | Info | Accepted, logged decision |
| IN-05: AMIG IDs left in comments of files no plan touched | Info | Accepted (Phase 6 or DOC-03) |
| `docs/output-catalog.md`, `docs/mcp-compatibility.md`, `AGENTS.md`, `.planning/codebase/` still describe the removed behavior | Info | Accepted (documentation phase, DOC-03) |

### Human Verification Required

None. Every truth has behavioral evidence (cucumber scenarios on both profiles where the behavior differs).

### Gaps Summary

No gaps. Housekeeping for the orchestrator, not a verification failure: `.planning/REQUIREMENTS.md` still shows RMV-02 and RMV-03 unchecked and "Pending" in the traceability table, and the ROADMAP Phase 4 list line is unchecked; phase completion should tick them.

---

_Verified: 2026-12-06_
_Verifier: Claude (gsd-verifier)_
