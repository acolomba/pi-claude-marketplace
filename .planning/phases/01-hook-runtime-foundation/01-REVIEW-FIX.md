---
phase: 01-hook-runtime-foundation
fixed_at: 2026-12-14T23:30:00Z
review_path: .planning/phases/01-hook-runtime-foundation/01-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-14T23:30:00Z
**Source review:** .planning/phases/01-hook-runtime-foundation/01-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 4 (WR-01, IN-02, IN-03, IN-04, chosen by the orchestrator)
- Fixed: 4
- Skipped: 0
- Out of scope, left unchanged: IN-01, IN-05, IN-06

## Fixed Issues

### WR-01: `apply`'s dependency install drops each non-root member's `{hook type mismatch}` (and `{orphan rewake}`)

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `test/orchestrators/reconcile/apply.test.ts`, `features/hook/handler-types.feature`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`
**Commit:** 4f6aa1d9
**Applied fix:** In `applyDependencyInstalls`, each member row now spreads `installedRowDegradation(member)` in place of the root-gated `installedRowDegradation(result)`. The root row is unchanged: the root member carries the same `ledgerDegradationSignals` of the root run. The `InstallMissingDependencyOutcome` doc comment no longer says that `apply.ts` reads the outcome-level signals. Added a unit case (three-plugin chain, mismatch on the non-root member) and a cucumber scenario in `features/hook/handler-types.feature`. Without the fix, both fail. Corrected the "only the row of the plugin that needs it" sentence in `docs/hooks-compatibility.md` and the "root member's row" prose of the MISS-01 entry in `docs/output-catalog.md`. That entry is prose only, so the catalog example bytes and counts do not change.
**Status:** fixed: requires human verification. This changes which rows show a reason. The marketplace add and update steps that install missing dependencies (`createScopeDependencyInstall`) run the same function, so their member rows change in the same way.

### IN-03: A mismatched-only group under an unusable matcher still makes the plugin `partially-available`

**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`, `test/domain/components/hooks/partition.test.ts`, `features/hook/handler-types.feature`, `docs/hooks-compatibility.md`
**Commit:** 0a60b36e
**Applied fix:** New helper `dropUnusableGroup`. Under a matcher that the bridge cannot use, it lists each type-mismatched handler as `mismatched`, in declaration order. It records the `group` drop only when the group has no mismatched handler, or when it has a handler of another type. A group made only of mismatched handlers now drops nothing. An empty group under an unusable matcher still drops, as before. The old test "drops a group for its matcher before it classifies the group's handlers" pinned the old behavior, so it was replaced. Added these unit cases: mismatch-only group under an unusable matcher, mixed group under an unusable matcher, mixed group under a usable matcher, and empty group under an unusable matcher. Added a cucumber scenario: a `prompt` hook on `PreCompact` under matcher `nightly` installs without `--partial` as `(installed) {hook type mismatch}`. Without the fix it fails, because the install asks for `--partial`. Added one sentence to the "Type mismatch" paragraph of `docs/hooks-compatibility.md`.
**Status:** fixed: requires human verification (logic change in the partition).

### IN-02: A code comment states an upstream refusal that the evidence does not show

**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/schema.ts`, `.planning/PROJECT.md`
**Commit:** 1896ecee
**Applied fix:** The schema comment now says that Claude Code's documents name a required field for each known handler type, so an entry without the field makes the hooks file malformed, as a `command` entry without `command` does. It cites HTYP-01 and D-RG1-02. In the D-RG1-02 row of `.planning/PROJECT.md`, "as Claude Code refuses such a file" now reads "as Claude Code's documents require the field". `docs/hooks-compatibility.md` claims no observed refusal ("as Claude Code requires them"), so it was not changed.

### IN-04: `ledgerHookReasons` says the update row uses it, but the update row does not

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts`
**Commit:** 84d9dcce
**Applied fix:** The doc comment now names the two enable rows, standalone and in `apply`, as the helper's readers. The other rows were not rewired.

## Out of scope (left as they are)

- **IN-01:** the reinstall row and import's install row never show `{hook type mismatch}`.
- **IN-05:** the type of `routeHookHandler`'s test seam, and its duplicated runnable check.
- **IN-06:** the `{pi pid}` token accepts any Pi that the scenario started.

## Verification

All checks ran in the main checkout of the `features/runtime-gaps` worktree (`/home/acolomba/src/pi-claude-marketplace-runtime-gaps`). No isolated git worktree was used: the orchestrator said to run every command from that directory, and a hand-made worktree has no `node_modules`.

- Each commit's pre-commit hook ran `npm run check:commit` and passed. That covers `check:static`, `test:unpaired`, and direct coverage of the staged pairs.
- `npm run test:coverage:direct -- test/orchestrators/reconcile/apply.test.ts`: passed (100% direct coverage).
- `npm run test:coverage:direct -- test/domain/components/hooks/partition.test.ts`: passed. The owner test ran 40 tests and all passed.
- Unit tests under `test/domain/**` and `test/bridges/hooks/**`: passed.
- `npm run fallow`, `npm run test:unpaired` (1079 of 1079 passed), and `npm run check:features` (2717 scenarios, 545 step definitions) all passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature`: 7 of 7 scenarios passed. Under the builtin profile, the file runs 0 scenarios.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/apply.feature features/plugin/install-dependencies.feature`: 134 of 134 scenarios passed.
- Each new scenario and the new apply unit case failed when the source of their fix was reverted in the working tree. The source was then restored.

---

_Fixed: 2026-12-14T23:30:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
