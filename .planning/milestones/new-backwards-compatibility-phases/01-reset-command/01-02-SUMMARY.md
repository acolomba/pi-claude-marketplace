---
phase: 01-reset-command
plan: 02
subsystem: reconcile
status: complete
tags: [reset, reconcile, apply, install, defaultEnabled]
requires: []
provides:
  - createRebuildScopePass (orchestrators/reconcile/apply.ts)
  - reportApplyPasses (orchestrators/reconcile/apply.ts)
  - notifyScopeOutcomes / notifyScopePasses optional context parameter (orchestrators/reconcile/read-pass.ts)
  - InstallPluginOptions.honorDeclaredDisabled (orchestrators/plugin/install-flow-ledger.ts)
affects:
  - plan 01-04 (reset.ts ports match these signatures)
  - plan 01-05 (index.ts composes the rebuild pass and report, deletes the fallow markers)
tech-stack:
  added: []
  patterns:
    - defaulted-last-parameter for the cascade context
    - planner reuse for the declared-disabled install selection
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
decisions:
  - "The declared-disabled step selects its installs by handing planReconcile the scope's declared-disabled entries re-declared enabled and taking pluginsToInstall, so key parsing, the declared-marketplace check, the recorded-name claim, and the no-record rule stay the planner's (D-04)."
  - "Every rebuild install passes honorDeclaredDisabled (the conditional spread keys on installAsDeclared); it has no effect on an entry that is not declared enabled: false."
  - "Under the rebuild a landed-disabled row carries no DFEN-04 reasons or enableHint, because the stamp is off there and only a declared disable can land disabled."
metrics:
  duration: ~95m
  completed: 2026-12-05
  tasks: 3
  files: 6
estimate:
  tokens: 150000
  tasks: 3
actuals:
  tokens: 13900
  tasks: 3
  commits: 3
plan_head_before: 6b865f1cdd0f1cbe2a1f3b3a2f31af04907a2ff3
plan_head_after: 448cd995dcf7ef735f72e61a998de5b1a6d1f0c4
requirements: [RST-03, RST-07]
---

# Phase 01 Plan 02: Rebuild pass, labelled report, and declared-disabled installs Summary

`reset` can now run `apply`'s per-scope step code for one scope as an install-as-declared rebuild: bare entries install enabled, `enabled: false` entries come back disabled, no config file is written, and the caller reports the pass under its own label through the exported `reportApplyPasses`. The `apply` command is unchanged.

## What was built

- **`createRebuildScopePass(composition)`** (`apply.ts`): returns `(opts, scope, accumulators)`. It runs `applyScopes` for one scope with `installAsDeclared: true` into the caller's accumulators, sends no notification, and lets a throw reach the caller (APPLYTHROW-01). The deferred-pin restore is built by a shared `deferredPinRestore` helper that `createApplyReconcile` uses too.
- **`reportApplyPasses(opts, accumulators, { context, mcpConfigNotices })`** (`apply.ts`): replaces the private `reportScopePasses`. It sends the migration notice, the cascade under `context`, the post-commit warnings, the staging diagnostics, and the MCP config notices with the caller's notices first. It returns false and sends nothing else when no outcome exists. `apply` calls it with `APPLY_REPORT` (`RECONCILE_APPLIED_CONTEXT`, no extra notices).
- **`notifyScopeOutcomes` / `notifyScopePasses`** (`read-pass.ts`): trailing `context` parameter, defaulted to `RECONCILE_APPLIED_CONTEXT`.
- **`ApplyRunOptions.installAsDeclared`** (private): `applyPluginInstalls` passes `applyDefaultEnabled: opts.installAsDeclared !== true`, so the rebuild never stamps (RST-07).
- **`InstallPluginOptions.honorDeclaredDisabled`** (`install-flow-ledger.ts`): `landingVerdict` splits DFEN-04's single verdict into `stampDisabled` (writes the config: the non-orchestrated plugin patch and `writeOrchestratedDeclarations`) and `landedDisabled` (`stampDisabled` or a declared `enabled: false` under the option; drives the disable cascade, the hooks hydration skip, the row, and the outcome).
- **`applyDeclaredDisabledInstalls`** (`apply.ts`, private): runs only under `installAsDeclared`, after the config installs and before the toggle refresh. It installs each declared-disabled, unrecorded plugin through the same `applyPluginInstalls` loop. A landed install triggers `refreshTogglePlan` (D-09-07). Its read is isolated with `runScopeIsolated` (WR-01).
- **`pushInstallOutcomes`** (`apply.ts`, private): the one install-result-to-rows fold both install steps use (moved dependencies, clone note, `(disabled)`, `(installed)`, failure rows). The DFEN-04 `reasons` and `enableHint` come from `INSTALLS_DISABLED_CAUSE` and are left out under the rebuild.

## Tests

- `apply.test.ts`: `createRebuildScopePass` cases (bare `defaultEnabled: false` entry installs enabled with config bytes kept and no notification; declared-disabled unrecorded plugin returns disabled with one plain row; recorded declared-disabled plugin left alone; uninstallable declared-disabled plugin reports `not in manifest`; declared-disabled dependency ends disabled; `apply` leaves an unrecorded declared-disabled plugin uninstalled) and `reportApplyPasses` cases (label `Reset` plus notice order; empty pass reports nothing). The export census now lists the two new exports.
- `read-pass.test.ts`: a caller's context labels the cascade, for both senders.
- `install-flow-ledger.test.ts`: orchestrated install with `honorDeclaredDisabled` lands disabled with both config files byte-identical (base, and `--local` with both layers), and a bare entry lands enabled without the stamp request. A temporary mutation of `landingVerdict` (`||` to `&&`) turned two of the three cases red before it was reverted.
- Direct coverage is 100% for `apply.ts`, `read-pass.ts`, and `install-flow-ledger.ts`. The ENBL-05 gate (`test/architecture/disabled-state-classification.test.ts`) passes. `fallow dupes`, `fallow health`, and `fallow dead-code` are clean.

## Fallow markers added

Both carry `// fallow-ignore-next-line unused-export -- consumed once index.ts composes the reset command (D-NBC-01)`; plan 01-05 deletes them.

| File | Line | Export |
|------|------|--------|
| `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts` | 2481 | `reportApplyPasses` |
| `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts` | 2576 | `createRebuildScopePass` |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Shared deferred-pin restore helper**
- **Found during:** Task 1
- **Issue:** The copied `composition.restoreDeferredPin ?? (...)` construction in `createRebuildScopePass` left one branch and one function uncovered (direct coverage 406/407 branches).
- **Fix:** Extracted `deferredPinRestore(composition, runOpts)`, used by both factories, so the existing apply tests cover it.
- **Commit:** 285f4ceb

**2. [Rule 3 - Blocking] `APPLY_REPORT` declared before use**
- **Found during:** Task 1 commit hook
- **Issue:** `@typescript-eslint/no-use-before-define` failed the first commit attempt (no commit was made).
- **Fix:** Moved the constant above `ApplyRunOptions`.
- **Commit:** 285f4ceb

**3. [Design choice within the task] Planner reuse for the declared-disabled selection**
- **Found during:** Task 3
- **Issue:** The plan's selection rule ("key declared not enabled, no record") skips what the planner does for a key: malformed-key and dangling-reference handling, conflicted marketplace claims, and the recorded-name claim (`recordedByDeclared`). `parsePluginKey` is private to `plan.ts`, which this plan does not own.
- **Fix:** `declaredDisabledInstalls` loads the merged config with `loadMergedScopeConfig`, filters with `isDeclaredEnabled`, re-declares those entries enabled, and takes `planReconcile(...).pluginsToInstall`. The entry's `source` carries into `configSource`, so `local: true` follows the plan's rule.
- **Commit:** 448cd995

**4. [Design choice within the task] One install loop for both steps**
- **Found during:** Task 3
- **Fix:** Instead of a second loop, `applyPluginInstalls` now takes the install list and passes `honorDeclaredDisabled: true` whenever `installAsDeclared` is set. For an entry that is not declared `enabled: false` the option has no effect.
- **Commit:** 448cd995

### TDD commit split

The tasks are `tdd="true"`, but RED and GREEN were not committed separately: the commit hook runs typecheck and the paired tests, so a failing-test commit cannot pass it, and the project forbids `--no-verify`. Each task is one commit with its tests. For Task 2 the RED evidence was a deliberate mutation run, as noted above.

### Behavior worth a reviewer's look

- **Declared-disabled dependency holds its dependent down.** In the Task 3 dependency case (`deploy-kit@mp` bare, `secrets-vault@mp` `enabled: false`), the rebuild installs `deploy-kit` and its dependency, the refreshed toggle plan disables `secrets-vault`, and LOAD-01 then holds `deploy-kit` down (`plugin-dependency-disabled`, `{dependency unsatisfied}`). This is `apply`'s existing rule for the same config, not something this plan added, but it is the user-visible outcome of a reset over such a config.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-01-02 is mitigated as planned: the rebuild sets no stamp, `stampDisabled` alone gates every config write, and the tests compare the bytes of both config files. T-01-04 is kept: failed installs still go through `installFailedOutcomes`.

## Notes for the orchestrator

- The session scratchpad is shared with sibling executors: a sibling overwrote this plan's first commit-message file (`scratchpad/msg1.txt`) mid-run. That commit attempt had already failed on lint, so nothing wrong landed; later messages used `scratchpad/plan-01-02/`.
- `commits: 3` counts the task commits; the SUMMARY commit follows them.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts (createRebuildScopePass, reportApplyPasses, honorDeclaredDisabled: true)
- FOUND: extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts (RECONCILE_APPLIED_CONTEXT default context)
- FOUND: extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts (honorDeclaredDisabled x3)
- FOUND: 285f4ceb, 2022648a, 448cd995 on HEAD
