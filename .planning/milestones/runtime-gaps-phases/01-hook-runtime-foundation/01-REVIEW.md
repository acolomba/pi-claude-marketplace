---
phase: 01-hook-runtime-foundation
reviewed: 2026-12-14T22:26:59Z
depth: standard
iteration: 2
files_reviewed: 10
files_reviewed_list:
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/domain/components/hooks/partition.test.ts
  - features/hook/handler-types.feature
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
findings:
  critical: 0
  warning: 0
  info: 7
  total: 7
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report (iteration 2)

**Reviewed:** 2026-12-14T22:26:59Z
**Depth:** standard
**Files Reviewed:** 10
**Status:** issues_found

## Summary

This pass reviews the four fix commits after `ce36a4be` (4f6aa1d9, 0a60b36e, 1896ecee, 84d9dcce). I read `git diff ce36a4be HEAD` for each file in scope. I also traced the code the fixes reach: `install-cascade.ts` (`recordMaterializedMember`, `buildMemberPhase`), `install-outcome.ts` (`ledgerDegradationSignals`), `reconcile/notify.ts` (`dependencyInstallRows`), `createScopeDependencyInstall`, `hooks-resolution.ts` (`recordHooksConfig`), `info.ts` (`projectDroppedHookEntries`), and `docs/research/claude-hook-handler-types.md`. I ran `node --test test/domain/components/hooks/partition.test.ts` (40 of 40 pass) and the new apply case together with its orphan-rewake neighbour, filtered by name (2 of 2 pass, hermetic scopes).

All four fixes are correct. None is re-opened.

- **WR-01.** The root row does not change. The cascade records the root member from the same `InstallLedgerSummary` that becomes `run.root` (`install-cascade.ts:1320-1326`). So `ledgerDegradationSignals(member)` for the root equals `ledgerDegradationSignals(outcome.root)` (`install-flow-dependency-ledger.ts:418`). `marketplace add`, `marketplace update`, the background pass, and reset's rebuild all reach the same `applyDependencyInstalls`, either through `createScopeDependencyInstall` (`apply.ts:2615-2649`, rows from `dependencyInstallRows`, `notify.ts:1429`) or through the rebuild pass. Their member rows now match `/claude:plugin install`'s cascade member rows (`install-cascade.messaging.ts:250-259`). That parity is the intended result. No existing unit test or scenario pins the old root-only output. The tests of those callers use fakes for the step, and a search of `test/` and `features/` finds no `dependency installed` row that expects a non-root member to be clean.
- **IN-03.** Every combination behaves as intended. A mismatch-only group under an unusable matcher gives no drop and one `mismatched` entry per handler. A mixed group gives one `group` drop plus its mismatched handlers. An empty group still drops. The usable-matcher path is untouched (`partitionHandlers`). `mismatched` keeps declaration order. Each handler is recorded once: a mismatched handler goes to `mismatched`, and any other handler is covered by the one `group` entry, as before. `recordHooksConfig` (`hooks-resolution.ts:221-229`) adds `hooks` to `unsupported` only when `dropped` is non-empty. So a mismatch-only group no longer asks for `--partial`, and the new scenario at `handler-types.feature:87` shows this end to end.
- **IN-02 / IN-04.** The new wording is true against the code and the evidence file. The callers of `ledgerHookReasons` are exactly `enable-disable.ts:3270` and `reconcile/notify.ts:1053`.

The new findings are all Info. The fix left the root-level signals on `InstallMissingDependencyOutcome` with no production reader (IN-07). It also left one doc comment in `apply.ts` that now says the opposite of the code (IN-08). Two of the three signals whose rows changed, and the `marketplace add` / `update` rows, have no test (IN-09). The empty-group drop that the fix kept contradicts the fix's own rationale (IN-10). IN-01, IN-05, and IN-06 from the first pass are still open, as intended.

## Resolved in the fix pass

| ID | Finding | Closed by | Verification |
| --- | --- | --- | --- |
| WR-01 | `apply`'s dependency install dropped each non-root member's `{hook type mismatch}` / `{orphan rewake}` | 4f6aa1d9 | `apply.ts:869` spreads `installedRowDegradation(member)`. The root's signals are the same summary's (`install-cascade.ts:1320-1326`). The unit case `apply.test.ts:6211` and the scenario `handler-types.feature:162` both compare whole rows, and both fail without the fix: the non-root row loses its reason. |
| IN-02 | Schema comment claimed an upstream refusal that the evidence does not show | 1896ecee | `schema.ts:38-41` now derives the rule from the documents and cites D-RG1-02. This matches `docs/research/claude-hook-handler-types.md:84-86`. |
| IN-03 | A mismatch-only group under an unusable matcher made the plugin `partially-available` | 0a60b36e | `partition.ts:112-133` (`dropUnusableGroup`), and see the Summary. Without the fix, the unit cases at `partition.test.ts:550` and `:578` fail, and so does the scenario at `handler-types.feature:87` (the install asks for `--partial`). |
| IN-04 | `ledgerHookReasons` doc comment named the update row as a reader | 84d9dcce | `shared.ts:212-217` names the two enable rows, and those are its only two callers. |

## Info

### IN-01: The reinstall row and import's install row never show `{hook type mismatch}` (standing, not in the fix scope)

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts:199-226`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:765-780`
**Issue:** `reinstalledRowFromOutcome` builds its reasons from the current-copy, malformed, dropped, and stale signals only. The non-enable branch of import's `installedRow` carries no ledger signal. A reinstall re-stages the hooks through `commitUpdateHooks`, which writes the debug line (`update-swap.ts:1155`), but the row the user sees stays clean. Both gaps are recorded (01-07 summary, Questionable decision 4; 01-09 summary, item 5), and `docs/hooks-compatibility.md:385` names them. The phase's intent is that the row of whichever command stages the plugin reports the mismatch.
**Fix:** When the maintainer takes this up, carry `hookTypeMismatch` on `ReinstallReinstalledOutcome` from the re-resolved candidate, as `swapPluginUpdate` does (`update-swap.ts:1747`), and push `ledgerHookReasons(outcome)` ahead of `malformed`. Carry `ledgerDegradationSignals` on import's install outcome the same way.

### IN-05: `routeHookHandler`'s test seam has the command executor's type, and its runnable check repeats the one in `handler-types.ts` (standing, not in the fix scope)

**File:** `extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:61-63, 80`
**Issue:** The `executors` parameter is typed `Record<RunnableHandlerType, typeof dispatchHookExec>`. That type includes the command lane's sixth parameter, `deps: SpawnDeps`. So the first non-command type (Phases 11 to 14) must change this type, although `HandlerSpec.execute` already declares the right one (`HandlerExecutor`). `isRunnable` repeats the `RUNNABLE_HANDLER_TYPES.some(...)` check from `handler-types.ts:70`.
**Fix:** Type the seam as `Readonly<Record<RunnableHandlerType, HandlerExecutor>>`. Optionally make `handler-types.ts` the only owner of the runnable check. That adds an export, so it should land with the check's second caller.

### IN-06: The `{pi pid}` token accepts the pid of any Pi the scenario started, so no scenario pins which Pi's pid a hook gets (standing, not in the fix scope)

**File:** `features/lib/hook-run-tokens.ts:66-69`, `features/support/world.ts:477`
**Issue:** `projectPiPid` maps `CLAUDE_PID` to `{pi pid}` when the value is any pid in `startedPis()`. So the HVAR-01 rule that a pi-subagents child gets its own pid has no behavioral pin. The unit test `hook-env.test.ts` asserts `String(process.pid)`, which covers today's one-expression implementation.
**Fix:** No change is needed for this phase. If the child rule ever becomes more than one expression, record which Pi ran each turn and compare against that pid.

### IN-07: The root-level signals on `InstallMissingDependencyOutcome` have no production reader after WR-01

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts:150-168, 418`
**Issue:** `apply.ts:869` was the only production reader of the `installed` arm's `orphanRewake` / `hookTypeMismatch` / `degradedKinds`. After the fix, it reads `member` instead. `createDependencyInstallOperation` has no other caller (`apply.ts:822` is the only one). The arm still spreads `ledgerDegradationSignals(outcome.root)` at line 418, and the type still declares the three fields, so the data is computed and then thrown away. Two unit tests keep the data alive: `test/orchestrators/plugin/install-flow-dependency-ledger.test.ts:243-250` and `test/orchestrators/plugin/install-flow-ledger.test.ts:17759-17798`. Nothing breaks today, and the doc comment (lines 153-158) is honest that `apply.ts` reads the members. The risk is the misleading contract. An outcome-level `hookTypeMismatch: true` looks like a verdict for the whole cascade, but it describes the root only. A future consumer that reads it would bring back the WR-01 defect. The project rule says to remove what a change makes unused (`AGENTS.md`, "Surgical Changes"), and the WR-01 change made these fields unused. The `ledgerDegradationSignals` doc comment also still lists this outcome as a projection, under the wrong file name (`install-outcome.ts:1848-1851` says `install-flow.ts`).
**Fix:** Drop the `& Pick<LedgerDegradationSignals, ...>` from the `installed` arm and the spread at line 418. Change the two tests to assert `outcome.members[i].hookTypeMismatch` / `.orphanRewake`; the first test already asserts the member value. Then correct the `ledgerDegradationSignals` doc comment. If the maintainer prefers to keep the fields, rename or document them as root-only, so that no reader takes them for the cascade's verdict.

### IN-08: The doc comment of `applyDependencyInstalls` still says the degradation signals ride only the root's row

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:804-806`
**Issue:** The comment says: "`postCommitWarnings` and the root ledger run's `installedRowDegradation` signals ride only the member whose key equals the entry's root key". Since 4f6aa1d9, line 869 spreads `installedRowDegradation(member)` for every member, so the comment says the opposite of the code it documents. The fix removed the inline comment at the old call site but missed this function-level one. The `postCommitWarnings` half is still true.
**Fix:** Change the comment to: "`postCommitWarnings` rides only the member whose key equals the entry's root key; every member carries its own ledger run's `installedRowDegradation` signals".

### IN-09: Two of the three signals whose rows changed, and the `marketplace add` / `update` rows, have no test

**File:** `test/orchestrators/reconcile/apply.test.ts:6211-6272`, `docs/hooks-compatibility.md:385`
**Issue:** The one-line change at `apply.ts:869` changes three signals on non-root member rows: `{hook type mismatch}`, `{orphan rewake}`, and `{malformed skill}` / `{malformed command}`. The malformed signal also raises the row, and the whole notification, from `info` to `warning`. Only the first is pinned, by the unit case at line 6211 and the scenario at `handler-types.feature:162`. A later change could put the old root gate back on `degradedKinds` alone. That would turn a non-root member's malformed-skill row back into a clean `info` row, and every test would still pass. The same change reaches the dependency rows of `marketplace add`, `marketplace update`, the background pass, and reset's rebuild through `createScopeDependencyInstall`. No test covers those rows with a member signal. The carrier list at `docs/hooks-compatibility.md:385` does not name those commands. One scenario that fails without the change already exists, so this does not break the project's rule on behavioral tests.
**Fix:** Extend the new apply case, or add a sibling, with a non-root member that has `skill: "malformed"`, and assert `{dependency installed, malformed skill}` at `warning` on that member's row only. Optionally add to the sentence at `hooks-compatibility.md:385` that the dependency rows of `marketplace add` and `marketplace update` follow `apply`'s rows.

### IN-10: An empty group under an unusable matcher still asks for `--partial`, against the new rule's own rationale

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:128-132`, `test/domain/components/hooks/partition.test.ts:634-648`, `docs/hooks-compatibility.md:637`
**Issue:** The comment at lines 128-129 says a group that holds nothing besides mismatched handlers "loses nothing that --partial would have to accept". An empty group (`hooks: []`) loses nothing either, but the `mismatches === 0` arm drops it. A drop adds `{unsupported hooks}` and asks for `--partial`. Under a usable matcher, the same empty group drops nothing (`partitionHandlers` returns `undefined` and records nothing). The new test at line 634 pins the drop. Its title gives no requirement ID and no reason, so the behavior now looks deliberate without a record behind it. The doc sentence at `hooks-compatibility.md:637` ("a partial-partition drop only when it also holds a handler of another type") does not cover the empty case. This behavior predates the fix and needs a hand-written hooks file, so it is a corner case.
**Fix:** Pick one rule and record it. To drop only a group that would lose a non-mismatched handler, use `if (mismatches < group.hooks.length)`, which skips the empty group, and flip the test. To keep the current behavior, state the reason in the test title and in the code comment, for example "an unusable matcher drops its group unless every handler is a type mismatch".

---

_Reviewed: 2026-12-14T22:26:59Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
_Iteration: 2_
