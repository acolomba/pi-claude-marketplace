---
phase: 02-shared-workflow-directories
reviewed: 2026-12-19T19:08:00Z
depth: standard
files_reviewed: 49
files_reviewed_list:
  - docs/output-catalog.md
  - docs/workflows-compatibility.md
  - extensions/pi-claude-marketplace/bridges/workflows/index.ts
  - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-bindings.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/materialize-latest.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - features/plugin/update-dependencies.feature
  - features/step_definitions/plugin/installation.steps.ts
  - features/workflow/shared-folder-ownership.feature
  - features/workflow/shared-folder-reset.feature
  - features/workflow/shared-folder-unreadable-record.feature
  - test/bridges/workflows/stage.test.ts
  - test/orchestrators/marketplace/shared.test.ts
  - test/orchestrators/plugin/dependency-bindings.test.ts
  - test/orchestrators/plugin/dependency-move.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/materialize-latest.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/workflow-claims.test.ts
  - test/shared/errors.test.ts
findings:
  critical: 0
  warning: 1
  info: 6
  total: 7
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-19T19:08:00Z
**Depth:** standard
**Files Reviewed:** 49
**Status:** issues_found

## Summary

This is the third review. It tests the three fixes since `f1552283`. WR-06, WR-07, and WR-08 are fixed as they were reported, and I found no regression from the three commits.

One Warning is new to the reports: WR-09. It is the same fault as WR-07 at another plugin. The fix checks the workflow names of a plugin that an update changes, but not those of a plugin that an install or an update still has to install. The fault is older than these commits, and `previewInstall` is not in their diff.

Two Info findings are new. Neither comes from these commits.

Method: I read the production, documentation, and feature diffs in full, and the callers of the changed functions. I read the diffs of the reset, apply, swap, move, and materialize unit tests, and not the other unit test diffs. I ran 16 probe scenarios, some of them repeats, in the cucumber sandbox, which has its own home folder. They end in a failed step on purpose, and I read the results from the output. One never reached its `reset`, so it shows nothing. One probe also ran to its end on a scratch copy of `59fdfaca`, the commit on `main` where this branch starts. Three others could not run there, because their steps do not exist in it. The 20 focused unit test files pass under the project's isolated home, and so do all 154 scenarios in `features/workflow` and `features/plugin/update-dependencies.feature` (`adapter` profile). `npm run check` was not run, as the dispatch said.

Necessity was assessed against the project's rubric. Nothing met the evidence rule.

### Verdict on the earlier findings

| ID | Verdict | Evidence |
| --- | --- | --- |
| WR-06 | Fixed | The rebuild reads the other records with reset's reader. A probe reset a user scope that holds a plugin with a workflow, its dependency with a workflow, and a disabled plugin with a workflow, while the home project's record was of release 0.23.0. All three came back in the same state. When reset's reader cannot read the record either, the sweep refuses the scope under its lock, before the config write and every removal. |
| WR-07 | Fixed for the plugin that is updated and for a dependency that moves | `assertUpdateNamesFree` runs before any dependency moves, and `swapAfterSettle` keeps the reason of a refusal. A plugin that still has to be installed is not covered: WR-09. |
| WR-08 | Fixed | Both texts of `claimantResetAdvice` name `--keep-data`, and the scope in each is the claimant's. No other text that this phase added advises a reset without the flag. |

### What I tested for the named risk areas

**The tolerant reader.** It is passed to the install, the missing-dependency install, the enable, both disables, the catalog move, the dependency moves, and every undo. `updateCaller` (`dependency-bindings.ts:138-150`) does not pass it on, but the rebuild never reaches that function, because a catalog move of `apply` settles no dependencies (`update-flow.ts:1758-1761`). The uninstall and marketplace remove steps do not get it either. A swept scope has no record to plan them from. `apply` and the load cannot get the reader: the option is on the private `ApplyRunOptions` only, and only `createRebuildScopePass` takes it from a caller.

**The new refusal.** It does not run when the folders are distinct, when the scope's enabled records hold no workflow, or when an invalid config already stops the reset. A refused scope is not rebuilt. When both records cannot be read, each scope first reports its own file, so moving both files aside ends it.

**The earlier name check.** I found no false refusal. It takes the names from the same discovery as the staging, and it leaves out the names in the plugin's record. A resumed update passes, because the in-progress mark adds the new names to that record. Workflow names start with the plugin's name, so another plugin that moves or goes away in the same command cannot free one, except a plugin of the same name from another marketplace. The older name-conflict check refuses that case first.

**The reason on the rows.** A marketplace update and an `apply` take it from `typedUpdateFailReason`, as the direct update does.

## Narrative Findings (AI reviewer)

## Warnings

### WR-09: A taken workflow name of a plugin that must be installed is found only after the dependencies moved

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:988-1034` (`previewInstall`)
**Issue:** Before a plan moves anything, `previewInstall` checks each plugin that the plan will install: the resolution, the name conflicts, the workflow folder, and the agent files. It does not check whether a workflow name is taken. So the refusal comes from the install itself, after the moves.

Reproduced, with distinct folders:

1. **Update.** `widget` 1.0.0 needs `zcore@^1.0.0`. Version 2.0.0 needs `zcore@^2.0.0` and a new dependency, `extra`, which has the workflow `bye`. The user has a file `extra:bye.json`. After `update widget`, the rows are `widget (failed) {dependency failed}`, `zcore (updated)` 1.0.0 to 2.0.0, and `extra (failed) {workflow name taken}`. `widget` stays at 1.0.0 beside `zcore` 2.0.0, which its range does not admit. An `apply` after that moves `widget` to 2.0.0 and disables it with `{dependency unsatisfied}`.
2. **Install.** `zcore` 1.0.0 is installed. `widget` needs `zcore@^2.0.0` and has the workflow `bye`. The user has a file `widget:bye.json`. `install widget` fails, and `zcore` is at 2.0.0.

When `extra` has an agent whose file is taken, in place of the workflow, the first case moves nothing. That is the behavior that the workflow name should have too.

**Fix:** Check the workflow names in `previewInstall` too, after the agent files. `unownedWorkflowNames` is now exported for this kind of check. Leave out the names that a disabled record of the plugin still holds, as `previousWorkflowNamesOf` does, so a re-enable is not refused:

```ts
const [taken] = await unownedWorkflowNames(locations, generatedNames.workflows, previousNames);
if (taken !== undefined) {
  throw new WorkflowTargetOccupiedError(
    taken,
    await workflowHolderOf(taken, {
      cwd: opts.cwd,
      scope: opts.scope,
      state: removePluginRecord(preview, opts.marketplace, opts.plugin),
      relate: opts.relateWorkflowDirs,
      readClaims: opts.readWorkflowClaims,
    }),
  );
}
```

`previousWorkflowNamesOf` reads a ledger context today. Give it the state, the marketplace, and the plugin, so both callers can use it. Add the two cases above as scenarios beside the new one in `features/plugin/update-dependencies.feature`.

## Info

### IN-04: The install undo removes by name, without the check that the bridge's own reversal has

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1674-1710`
**Issue:** Still present. The commit's own reversal compares device and inode before it unlinks. The ledger undo after a later phase failure unlinks `stagedWorkflowNames` by name. If the user replaced the file while the package manager ran, the undo deletes the user's file. D-SI-02 states this limit.
**Fix:** Keep the placed device and inode with the name and compare them in the undo.

### IN-05: `finishCommit` repeats the abort cleanup

**File:** `extensions/pi-claude-marketplace/bridges/workflows/stage.ts:645-647`
**Issue:** Still present. It makes the same `cleanupStaging` call as `abortPreparedWorkflows`.
**Fix:** Call `cleanupStaging` directly at its one call site, or share one helper.

### IN-06: A project removal can delete the user's new file when the project's own file was already gone

**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:262-309`
**Issue:** Still present. It needs a file deleted by hand and two processes: the project removal reads the user's records before the user install saves its record.
**Fix:** None required.

### IN-08: The records of a project that Pi does not trust can still decide a user command there

**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:403-436`
**Issue:** Still present, from reading the code. A repository can carry a `.pi/workflows` link and a `state.json`. While the folders are shared or uncertain, a user command in that folder reads that record without asking whether Pi trusts the project. A user `reset` there is now refused too when the record cannot be read and the user has a plugin with workflows. Only names are read, and the same command works from another folder.
**Fix:** None required for this phase.

### IN-09: Reset counts workflow names of a record from before 0.22.0, whose files were in another folder

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:273-285`
**Issue:** Releases before 0.22.0 saved a project's workflows in `projects/<key>/saved`, so the same plugin could be installed at user scope and in the home project without a clash. The home project's old record still counts as a claim on the user's file. A user `reset` from another folder then keeps the user's own file, removes the plugin, and cannot install it again: `(failed) {workflow name taken}`, "already installed by the project in your home folder".

I reproduced that row with a record of release 0.23.0 that names the same plugin. That an older record gives the same result is from reading the code. The page documents the row for a project that does hold the name. The plugin stays declared. After a reset of the home project, `apply` should install it again, which I did not run. A `reset` with no `--scope` in the home folder sweeps the project first, so it should not meet the problem.
**Fix:** None required. If it matters, do not count a name whose file is in the former folder.

### IN-10: A project `reset` loses its plugins while the user scope's record is of an earlier release or cannot be read

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:530`, `:564`
**Issue:** Not from this phase: with a user record of release 0.23.0, the same probe gives the same row on `59fdfaca`. The case of broken JSON was reproduced on this branch only. A project install looks up marketplaces in the user scope's record with the strict reader. So `reset --scope project` in any project, with the user's record of release 0.23.0 or with broken JSON, sweeps the scope and then reports `plain (failed) {unreadable}`, also for a plugin without workflows. The plugin stays declared.

It matters here because the new text of `docs/workflows-compatibility.md:330` says that a record of an earlier release "does not stop" a reset, and that with no `--scope` "the other scope is still reset". When the user's record is the broken one, that other scope is the project, and its plugins do not come back until the user's record is repaired.
**Fix:** Track it apart from this phase. Either read the user's marketplaces with reset's reader in the rebuild, or refuse the project before its sweep. Until then, narrow the two sentences on the page to what they cover, the workflow names.

---

_Reviewed: 2026-12-19T19:08:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
