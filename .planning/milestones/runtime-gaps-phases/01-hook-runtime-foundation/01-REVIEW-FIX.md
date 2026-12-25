---
phase: 01-hook-runtime-foundation
fixed_at: 2026-12-14T23:59:00Z
review_path: .planning/phases/01-hook-runtime-foundation/01-REVIEW.md
iteration: 2
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-14T23:59:00Z
**Source review:** .planning/phases/01-hook-runtime-foundation/01-REVIEW.md
**Iteration:** 2

The frontmatter counts are those of iteration 2. Iteration 1 is kept below as it was.

## Iteration 2

**Summary:**

- Findings in scope: 4 (IN-07, IN-08, IN-09, IN-10, chosen by the orchestrator)
- Fixed: 4
- Skipped: 0
- Out of scope, left open on purpose: IN-01, IN-05, IN-06

No fix in this iteration changes what a user sees. IN-07 removes fields that no production code read, IN-08 and IN-10 change comments and a test title, and IN-09 adds tests.

### Fixed Issues

#### IN-08: The doc comment of `applyDependencyInstalls` still says the degradation signals ride only the root's row

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`
**Commit:** 4ac1f1fd
**Applied fix:** The comment now says that `postCommitWarnings` rides only the root member's row, and that every member carries its own ledger run's `installedRowDegradation` signals.

#### IN-07: The root-level signals on `InstallMissingDependencyOutcome` have no production reader after WR-01

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts`, `test/orchestrators/plugin/install-flow-dependency-ledger.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`
**Commit:** 2e2cd36d
**Applied fix:** Removed the `& Pick<LedgerDegradationSignals, "orphanRewake" | "hookTypeMismatch" | "degradedKinds">` from the `installed` arm, the `...ledgerDegradationSignals(outcome.root)` spread, and the two imports that the removal left unused. The type's doc comment now says that the arm carries no signal of its own and each member carries its own. The two tests now assert the signals on the members (`[["dep@mp", true, undefined]]` for the hook type mismatch and orphan rewake, `[["secrets-vault@mp", true]]` for the orphan rewake). Their titles changed to match. The `ledgerDegradationSignals` doc comment now names its two projections, `installedPluginOutcome` and each cascade member's record in `install-cascade.ts`. The member-level signals are unchanged.
**Reader trace:** `fallow dead-code --trace` on the type shows two importers, `install-flow.ts` (a re-export) and `operations.ts` (`createDependencyInstallOperation`). `rg` finds one production caller of that operation, `apply.ts:823` (`applyDependencyInstalls`), which reads only `result.members`, `result.postCommitWarnings`, the MCP notices, and the staging warnings. The other `installedRowDegradation(result)` sites (`apply.ts:730`, `:2337`) take a `PluginInstalledOutcome` and a `PluginUpdateOutcome`. `codegraph explore` found no other reader. `test/architecture/compat-01-no-expansion.test.ts` pins the key sets of `InstallPluginOutcome` only, so it did not change. `npm run typecheck` passed with no other edit, and no test double builds the `installed` arm with a root-level signal. The type-aware `--symbol-impact` run could not start: its companion package is not installed, and the sandbox refused to download it.

#### IN-09: Two of the three signals whose rows changed, and the `marketplace add` / `update` rows, have no test

**Files modified:** `test/orchestrators/reconcile/apply.test.ts`
**Commit:** edc41757
**Applied fix:** Two unit cases next to the hook-type-mismatch case, with the same three-plugin chain (`deploy-kit` -> `secrets-vault` -> `crypto-core`). Each asserts the whole notification. With an orphan rewake on `crypto-core`, its row reads `{dependency installed, orphan rewake}` at info, and `secrets-vault`'s row stays `{dependency installed}`. With a malformed skill on `crypto-core`, its row reads `{dependency installed, malformed skill}`, and the notification is `warning` with the "A plugin operation needs attention." header and `Reconcile: 1 warning, 1 success`. All three cases, the first fix's included, fail when the member spread is gated on the root key again (checked in the working tree, then restored with `git checkout`). The fixture has no malformed-command option, so only `{malformed skill}` is pinned. Both kinds go through the same `degradedKinds` field.
**`marketplace add` / `update`:** Nothing added there. `test/orchestrators/marketplace/add.test.ts` (around line 7985) and `test/orchestrators/marketplace/update.test.ts` (around lines 7168, 7309, 7562) both pass a fake `ScopeDependencyInstallFn` at that seam. Neither reaches `applyDependencyInstalls` with real row building. In production both commands get the real step from `createScopeDependencyInstall` (`apply.ts:2616`), whose own unit cases are in `apply.test.ts` (`describe("createScopeDependencyInstall")`). The optional sentence for `docs/hooks-compatibility.md:385` was not added.

#### IN-10: An empty group under an unusable matcher still asks for `--partial`, against the new rule's own rationale

**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`, `test/domain/components/hooks/partition.test.ts`
**Commit:** 02fd76fd
**Applied fix:** The behavior did not change. The comment in `dropUnusableGroup` now states the rule exactly: an unusable matcher drops its group unless the group has at least one handler and every handler is a type mismatch. It also says that a group with no mismatched handler, an empty one included, still drops as it did before the rule. The empty-group test is now titled "D-RG1-02: drops an empty group under an unusable matcher, as any group with no mismatched handler drops". The sentence at `docs/hooks-compatibility.md:637` was not changed. It sits in the "Type mismatch" paragraph, which covers groups that hold a mismatched handler, so it says nothing false about an empty group.

### Verification (iteration 2)

All checks ran in the `features/runtime-gaps` worktree (`/home/acolomba/src/pi-claude-marketplace-runtime-gaps`). No isolated git worktree was used, because the orchestrator said to run every command from that directory, and a hand-made worktree has no `node_modules`.

- Each of the four commits' pre-commit hook ran `npm run check:commit` and passed: `check:static` plus `test:unpaired`, and direct coverage of the staged pairs. That covers `apply.ts`, `install-flow-dependency-ledger.ts`, `install-outcome.ts`, `install-flow-ledger.ts`, and `partition.ts`.
- `npm run test:coverage:direct -- test/orchestrators/plugin/install-flow-dependency-ledger.test.ts`: passed.
- `npm run test:coverage:direct -- test/domain/components/hooks/partition.test.ts`: passed. The owner test ran 40 tests, and all passed.
- `node --test --test-name-pattern 'SURF-05: an orphan-rewake hook on the missing dependency'` on `install-flow-ledger.test.ts`: 1 of 1 passed.
- `node --test --test-name-pattern 'closure member other than the missing dependency'` on `apply.test.ts`: 3 of 3 passed. With the member spread gated on the root key: 0 of 3 passed.
- `npm run typecheck`, `npm run fallow`: passed.
- `npm run test:unpaired`: 1079 of 1079 passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature features/plugin/install-dependencies.feature`: 78 of 78 scenarios passed (1026 steps).

## Iteration 1

**Fixed at:** 2026-12-14T23:30:00Z

**Summary:**

- Findings in scope: 4 (WR-01, IN-02, IN-03, IN-04, chosen by the orchestrator)
- Fixed: 4
- Skipped: 0
- Out of scope, left unchanged: IN-01, IN-05, IN-06

### Fixed Issues

#### WR-01: `apply`'s dependency install drops each non-root member's `{hook type mismatch}` (and `{orphan rewake}`)

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `test/orchestrators/reconcile/apply.test.ts`, `features/hook/handler-types.feature`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`
**Commit:** 4f6aa1d9
**Applied fix:** In `applyDependencyInstalls`, each member row now spreads `installedRowDegradation(member)` in place of the root-gated `installedRowDegradation(result)`. The root row is unchanged: the root member carries the same `ledgerDegradationSignals` of the root run. The `InstallMissingDependencyOutcome` doc comment no longer says that `apply.ts` reads the outcome-level signals. Added a unit case (three-plugin chain, mismatch on the non-root member) and a cucumber scenario in `features/hook/handler-types.feature`. Without the fix, both fail. Corrected the "only the row of the plugin that needs it" sentence in `docs/hooks-compatibility.md` and the "root member's row" prose of the MISS-01 entry in `docs/output-catalog.md`. That entry is prose only, so the catalog example bytes and counts do not change.
**Status:** fixed: requires human verification. This changes which rows show a reason. The marketplace add and update steps that install missing dependencies (`createScopeDependencyInstall`) run the same function, so their member rows change in the same way.

#### IN-03: A mismatched-only group under an unusable matcher still makes the plugin `partially-available`

**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`, `test/domain/components/hooks/partition.test.ts`, `features/hook/handler-types.feature`, `docs/hooks-compatibility.md`
**Commit:** 0a60b36e
**Applied fix:** New helper `dropUnusableGroup`. Under a matcher that the bridge cannot use, it lists each type-mismatched handler as `mismatched`, in declaration order. It records the `group` drop only when the group has no mismatched handler, or when it has a handler of another type. A group made only of mismatched handlers now drops nothing. An empty group under an unusable matcher still drops, as before. The old test "drops a group for its matcher before it classifies the group's handlers" pinned the old behavior, so it was replaced. Added these unit cases: mismatch-only group under an unusable matcher, mixed group under an unusable matcher, mixed group under a usable matcher, and empty group under an unusable matcher. Added a cucumber scenario: a `prompt` hook on `PreCompact` under matcher `nightly` installs without `--partial` as `(installed) {hook type mismatch}`. Without the fix it fails, because the install asks for `--partial`. Added one sentence to the "Type mismatch" paragraph of `docs/hooks-compatibility.md`.
**Status:** fixed: requires human verification (logic change in the partition).

#### IN-02: A code comment states an upstream refusal that the evidence does not show

**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/schema.ts`, `.planning/PROJECT.md`
**Commit:** 1896ecee
**Applied fix:** The schema comment now says that Claude Code's documents name a required field for each known handler type, so an entry without the field makes the hooks file malformed, as a `command` entry without `command` does. It cites HTYP-01 and D-RG1-02. In the D-RG1-02 row of `.planning/PROJECT.md`, "as Claude Code refuses such a file" now reads "as Claude Code's documents require the field". `docs/hooks-compatibility.md` claims no observed refusal ("as Claude Code requires them"), so it was not changed.

#### IN-04: `ledgerHookReasons` says the update row uses it, but the update row does not

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts`
**Commit:** 84d9dcce
**Applied fix:** The doc comment now names the two enable rows, standalone and in `apply`, as the helper's readers. The other rows were not rewired.

### Out of scope (left as they are)

- **IN-01:** the reinstall row and import's install row never show `{hook type mismatch}`.
- **IN-05:** the type of `routeHookHandler`'s test seam, and its duplicated runnable check.
- **IN-06:** the `{pi pid}` token accepts any Pi that the scenario started.

### Verification (iteration 1)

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

_Fixed: 2026-12-14T23:59:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
