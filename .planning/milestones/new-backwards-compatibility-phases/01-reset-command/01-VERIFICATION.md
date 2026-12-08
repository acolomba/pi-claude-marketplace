---
phase: 01-reset-command
verified: 2026-12-06T03:00:00Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/01-reset-command/01-01-PLAN.md"
  - ".planning/phases/01-reset-command/01-01-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-02-PLAN.md"
  - ".planning/phases/01-reset-command/01-02-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-03-PLAN.md"
  - ".planning/phases/01-reset-command/01-03-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-04-PLAN.md"
  - ".planning/phases/01-reset-command/01-04-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-05-PLAN.md"
  - ".planning/phases/01-reset-command/01-05-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-06-PLAN.md"
  - ".planning/phases/01-reset-command/01-06-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-07-PLAN.md"
  - ".planning/phases/01-reset-command/01-07-SUMMARY.md"
  - ".planning/phases/01-reset-command/01-08-PLAN.md"
  - ".planning/phases/01-reset-command/01-08-SUMMARY.md"
  - "extensions/pi-claude-marketplace/bridges/mcp/unstage.ts"
  - "extensions/pi-claude-marketplace/edge/flag-catalog.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts"
  - "extensions/pi-claude-marketplace/edge/router.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts"
  - "features/plugin/reset-recovery.feature"
  - "features/plugin/reset-removal.feature"
  - "features/plugin/reset.feature"
covered_digest: "v4:sha256:718e04e6e42db0685f3379c29936c0aaa91e80952207d3006d0fe14b80e676ed"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: Reset Command Verification Report

**Phase Goal:** A user can run `/claude:plugin reset` to delete every artifact the extension created in a scope and rebuild the scope from its effective configuration, with the safety `apply` has: the config never changes, a failure partway converges on the next run, and a held lock changes nothing.
**Verified:** 2026-12-06
**Status:** passed
**Re-verification:** No (initial verification). HEAD 0cc7ad5c, which includes the review fixes d40d583f, f0e82ec4, ff44e102, 27237a4e, and 51a7c6df.

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | `reset` with no flags runs project then user; `--scope` limits it; help and completions list `reset`, `--scope`, `--keep-data` (RST-01) | VERIFIED | `orchestrators/reset/reset.ts` sets `scopes = ["project","user"]` or `[opts.scope]`; the test "with no scope the project scope sweeps and rebuilds before the user scope" passes. Router has `reset` in `TOP_LEVEL_SUBCOMMANDS`, the verb route table, the usage lines (`reset [--scope user\|project] [--keep-data]`) and `SPELLINGS_BEFORE_RELOAD`. `flag-catalog.ts` has a `reset` verb with its own `--keep-data` entry (`complete: true`). Completion tests "TC-3 offers the scope and keep-data flags for reset" pass. Cucumber: `help.feature`, `usage-errors.feature` (5 reset rows), `reset.feature` "Reset completes its flags", and the two-scope and `--scope user` scenarios pass. |
| 2 | After `reset` the scope holds none of the extension's artifacts; the user's own agents, MCP entries, and workflows are untouched (RST-02) | VERIFIED | `sweep.ts` runs, in the order D-NBC-05 fixes, the marked `mcp-adapter.json` entries (`unstageAllOwnedMcpServers`, which checks every owner's markers before the first write), the saved workflows by recorded name, the marked agent files (`isOwnedAgentFile`), the children of the extension root (state, clones, staged resources, caches, `agents-index.json`; the lock, `git-neutral`, and `data/` kept), and `state.json` last. The built-in MCP registrations go through `resyncBuiltin` after the sweep. Scenarios in `reset-removal.feature` assert the user's `mine.md`, an unmarked prefix-named agent file, the user's own adapter server (exact file text), and the user's own saved workflow all survive. The built-in registration scenario (RST-02) asserts the `plugin_` server of a no-longer-declared plugin is unregistered. NFR-10: every child removal goes through `assertPathInside`, and a linked extension root or `.pi` refuses the scope (CR-01 fix, with a unit test and a scenario). |
| 3 | `reset` then adds every declared marketplace and installs every declared plugin with dependencies, at the catalog's current version unless pinned; `enabled: false` installs disabled; one cascade with a row per marketplace and plugin, then the `/reload` hint (RST-03, RST-07) | VERIFIED | `createRebuildScopePass` in `reconcile/apply.ts` runs `applyScopes` (apply's own step code) with `installAsDeclared: true`; no second install path exists. `install-flow-ledger.ts` `landingVerdict` honours a declared `enabled: false` without a config stamp. `reportApplyPasses` sends one cascade under the `Reset` label. Missing dependency rows were added by `pushDependencyRows` (51a7c6df). Scenarios pass for the current version, a pinned git plugin, an unpinned git plugin, dependencies, declared disabled, a bare entry with `defaultEnabled: false` (installed enabled, no config write), both scopes in one cascade, removed rows, json mode, the terminal output with the `/reload` hint, and `Reset: nothing to change.` |
| 4 | Plugin data is deleted by default and kept with `--keep-data`; typed option values follow the RST-04 decision | VERIFIED | `clearExtensionRoot(locations, keepData)` keeps `data/` whole with `--keep-data` and otherwise deletes every child of `data/` except `_shared`. D-NBC-02 in PROJECT.md answers RST-04: no typed values exist, so `--keep-data` covers the data tree only. Scenarios: "deletes the plugin data and keeps the shared data", "--keep-data keeps the data of a plugin the config no longer declares", "--keep-data keeps the data of a plugin it installs again". |
| 5 | Both configs are byte-identical after any `reset`; a failure partway leaves them so and a second `reset` or `apply` converges; a held lock changes nothing (RST-07, RST-08) | VERIFIED | The sweep reads config only through `loadMergedScopeConfig`, so the MIG-01 first-run write never runs. The rebuild passes no `applyDefaultEnabled` stamp, so `writeOrchestratedDeclarations` writes nothing. `sweepScope` takes `withExistingScopeLock` (`retries: 0`) before reading `state.json`; a held lock yields one `lock held` row and removes nothing. `state.json` goes last, so a sweep that stops partway converges on the next run. Scenarios: "Reset leaves both configs of the scope as they were" (bytes remembered, then compared), "A reset that cannot clear the extension folder fails, keeps both configs, and the next reset completes", "A reset whose rebuild cannot install a plugin keeps both configs", "The next reset installs a plugin that a failed reset could not install", "Apply installs a plugin that a failed reset could not install", the state-lock scenarios for project and user scope (files unchanged), and "A reset whose project scope is locked still resets the user scope". |

**Score:** 5/5 truths verified (0 behavior-unverified; every behavior-dependent truth has a passing cucumber scenario, run below).

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `orchestrators/reset/sweep.ts`, `sweep-removals.ts` | VERIFIED | 226 and 200 lines, substantive, wired from `index.ts` (`sweepScope`) and `reset.ts` |
| `orchestrators/reset/reset.ts`, `reset.messaging.ts` | VERIFIED | `createResetScopes` composed in `index.ts` and passed in `EdgeDeps.resetScopes` |
| `edge/handlers/plugin/reset.ts` | VERIFIED | `makeResetHandler` registered as `pluginReset` in `edge/register.ts` and routed in `edge/router.ts` |
| `reconcile/apply.ts` `createRebuildScopePass`, `reportApplyPasses` | VERIFIED | Both exported and consumed by `index.ts` |
| `install-flow-ledger.ts` `honorDeclaredDisabled` | VERIFIED | Set only by the rebuild (`installAsDeclared`, `apply.ts:613`) |
| `bridges/mcp/unstage.ts` `unstageAllOwnedMcpServers` | VERIFIED | Consumed by `sweep.ts`; `removedNames` has no production reader (IN-01-class info, left on purpose) |
| PROJECT.md D-NBC-01..05 and the NFR-5 amendment | VERIFIED | Rows present at PROJECT.md lines 2721-2725; NFR-5 text names `reset` |
| `features/plugin/reset.feature`, `reset-removal.feature`, `reset-recovery.feature`, reset rows in `state-lock.feature`, `help.feature`, `usage-errors.feature` | VERIFIED | Run below |

### Key Links

| From | To | Status |
| --- | --- | --- |
| `index.ts` | `createResetScopes` with `sweepScope`, `createRebuildScopePass`, `reportApplyPasses`, `resyncBuiltinRegistrations` | WIRED |
| `edge/router.ts` `reset` | `pluginReset` handler -> `deps.resetScopes` | WIRED |
| `reset.ts` | `sweepScope` -> `rebuildScope` -> `reportPasses` (one cascade) | WIRED |
| Rebuild | apply's `applyScopes`, no config write | WIRED |

### Data-Flow Trace

Cascade rows come from the real outcomes that `applyScopes` accumulates, from the sweep's `invalid-block` failure rows, and from `pushDependencyRows` / `pushRemovedRows`, which read the state before and after the rebuild. No static or hollow data.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Reset unit tests, handler, MCP unstage | `node --test test/orchestrators/reset/ test/edge/handlers/plugin/reset.test.ts test/bridges/mcp/unstage.test.ts` | 108 tests, 108 pass | PASS |
| Reset behavioral scenarios | `node scripts/cucumber.mjs --profile adapter features/plugin/reset.feature reset-removal.feature reset-recovery.feature` | 33 scenarios, 466 steps, all pass | PASS |
| Lock, help, usage-error scenarios (reset rows) | same runner on `state-lock.feature help.feature usage-errors.feature` | 143 scenarios, 861 steps, all pass | PASS |

`npm run check` was not run here; the orchestrator owns it and it is treated as passing.

### Review Findings

| Finding | State |
| --- | --- |
| CR-01 symbolic-link extension root | Fixed (f0e82ec4): `sweepScope` checks `assertPathInside(sweepBoundary, extensionRoot)` before the lock; unit test and scenario pass |
| WR-01 config that stops the read pass | Fixed (d40d583f): `SweepResult` has `swept`/`untouched`; `untouched` reports only the config row |
| WR-03 no extension root keeps owned files | Fixed (ff44e102): `sweepWithoutRoot` runs the marker-checked adapter and agent removals |
| IN-03 later scope throws skips closing resync | Fixed (27237a4e): the closing resync runs in a `finally` |
| Missing dependency rows | Fixed (51a7c6df): `pushDependencyRows` |
| WR-02, IN-01, IN-02, IN-04 | Deliberately left; see warnings |

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| RST-01 | SATISFIED | Truth 1 |
| RST-02 | SATISFIED | Truth 2 |
| RST-03 | SATISFIED | Truth 3 |
| RST-04 | SATISFIED | Truth 4; answer recorded as D-NBC-02 |
| RST-07 | SATISFIED | Truths 3 and 5 |
| RST-08 | SATISFIED | Truth 5 |

No orphans: RST-05 and RST-06 are mapped to Phase 2 in REQUIREMENTS.md.

### Anti-Patterns Found

None. No TBD, FIXME, XXX, TODO, or HACK marker exists in the new files.

### Warnings (non-blocking; no must-have is failed)

1. **WR-02, accepted:** deleting the `data/` of a plugin that has no record reports no row, so a scope whose only change is that deletion prints `Reset: nothing to change.`. The data tree is not a marketplace or plugin row under RST-07, so this is a reporting gap, not a goal failure.
2. **IN-01, accepted:** `assertLockHeld()` runs only before `state.json` is removed, so a lock lost during a long removal is detected late. `state.json` survives, so the next run converges.
3. **IN-04, accepted:** a read-pass failure after a completed sweep shows `uninstalled` and `removed` rows for entries the config still declares. The next `reset` or `apply` restores them.
4. **Decision-record drift:** D-NBC-05 in PROJECT.md says "a scope with no extension root has nothing to remove" and "the lock is taken first". After the WR-03 fix, such a scope still loses its marked agent files and adapter entries, without the lock, and the NFR-10 symbolic-link refusal (CR-01) is not mentioned. Update the row (Phase 7 is the documentation phase, but the row is a recorded decision).
5. **Tracking:** REQUIREMENTS.md still lists RST-01..04, 07, 08 as `Pending`, and the ROADMAP phase checkbox is unchecked. The orchestrator's phase-complete step should update both.

### Human Verification Required

None. Every behavior-dependent truth (cancellation, rollback, ordering, lock) has a passing cucumber scenario that runs a real Pi with the harness.

### Gaps Summary

No gaps. All five success criteria hold in the code on HEAD 0cc7ad5c, and the targeted unit and behavioral suites pass.

---

_Verified: 2026-12-06_
_Verifier: Claude (gsd-verifier)_
