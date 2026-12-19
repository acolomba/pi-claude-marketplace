---
phase: 02-shared-workflow-directories
reviewed: 2026-12-19T17:41:17Z
depth: standard
files_reviewed: 55
files_reviewed_list:
  - docs/output-catalog.md
  - docs/workflows-compatibility.md
  - extensions/pi-claude-marketplace/bridges/workflows/publish.ts
  - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
  - extensions/pi-claude-marketplace/bridges/workflows/types.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
  - extensions/pi-claude-marketplace/persistence/workflow-dirs.ts
  - extensions/pi-claude-marketplace/platform/directory-identity.ts
  - extensions/pi-claude-marketplace/platform/workflow-home.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - features/step_definitions/config.steps.ts
  - features/step_definitions/scope-state.steps.ts
  - features/step_definitions/workflow/storage.steps.ts
  - features/workflow/shared-folder-ownership.feature
  - features/workflow/shared-folder-unreadable-record.feature
  - features/workflow/shared-folder.feature
  - features/workflow/storage.feature
  - test/bridges/workflows/publish.test.ts
  - test/bridges/workflows/stage.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/shared.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/types.test.ts
  - test/orchestrators/workflow-claims.test.ts
  - test/persistence/scope-roots.test.ts
  - test/persistence/workflow-dirs.test.ts
  - test/platform/directory-identity.test.ts
  - test/platform/workflow-home.test.ts
  - test/shared/errors-bridges.test.ts
  - test/shared/errors.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-19T17:41:17Z
**Depth:** standard
**Files Reviewed:** 55
**Status:** issues_found

## Summary

This is the second review. It tests the ten fixes since `efd10254`. Nine hold. WR-01 holds for the plugin itself, and one path around it is still open (WR-07).

The fixes brought two new problems. `reset` at user scope, run outside the home folder, now deletes a plugin with workflows and cannot install it again while the home project's record is of an earlier release (WR-06). And the new refusal tells the user to run a `reset` that deletes the data of every plugin in that scope (WR-08).

I found no path where a command replaces or deletes a file that a readable record claims.

Method: I read the production diff in full, plus the callers of the changed functions, and the diffs of the feature and step files. I did not read the changed unit tests in full. Probe scenarios ran in the cucumber sandbox, which has its own home folder. For WR-06, one probe also ran on a scratch copy of `efd10254`. The focused unit and integration tests pass (claims, folder identity, publish, stage, update swap, uninstall, prune, enable, marketplace remove, reset, race), and so do all 123 scenarios under `features/workflow` (`adapter` profile). `npm run check` was not run, as the dispatch said.

Necessity was assessed against the project's rubric. Nothing met the evidence rule.

### Verdict on the earlier findings

| ID | Verdict | Evidence |
| --- | --- | --- |
| CR-01 | Fixed | Every user-scope path goes through `otherClaims` (`workflow-claims.ts:380`), which adds the home project: install, enable, import, `apply`, update, reinstall, uninstall, disable, prune, marketplace remove, undo, and reset. The folders are compared by identity, so a linked home is one project. With the agent folder variable set, no owner is added, as it should be. Reset has a new fault: WR-06. |
| WR-01 | Fixed for the plugin | The refusal runs before the intent mark, and every staged handle is aborted. The record is unchanged (read back in a probe). Open part: WR-07. |
| WR-02 | Fixed | `planWorkflowRemoval` runs before the first removal in `cascadeUnstagePlugin` (`marketplace/shared.ts:559`). Uninstall throws before its save and before its config write. Disable saves nothing. A refused prune member keeps its record and its dependencies. Marketplace remove keeps its record, clone, and config. The advice is faulty: WR-08. |
| WR-03 | Fixed | `leftoverWorkflowsOf` deletes only with distinct folders, outside the default user folder for a project, and at a name that no enabled record of either scope or of the home project claims. An unreadable record answers no name. |
| WR-04 | Fixed | Only EEXIST stops the fallback. When the rename fails too, its error is shown. |
| WR-05 | Fixed | Two missing folders compare by the parent's device and inode plus the missing part. I found no false `shared`: `~/.pi` and `~/.pi/agent` stay two folders, also when neither exists. The letter-case limit is documented. |
| IN-01 | Fixed | Update and reinstall give the uninstall-then-install advice, and the scenario follows it to the end. |
| IN-02 | Fixed | A target that is gone counts as taken back. One that cannot be looked up is still reported. |
| IN-03 | Fixed | One retry, then `uncertain`. |
| IN-07 | Fixed | The workflow page states it, and a scenario shows it. |

## Narrative Findings (AI reviewer)

## Warnings

### WR-06: A user `reset` outside the home folder deletes a plugin with workflows and cannot install it again

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:232-246` (the rebuild), `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:219-226`, `extensions/pi-claude-marketplace/shared/errors.ts:1909-1919`
**Issue:** The sweep reads the home project's claims with reset's own reader, which accepts an earlier release's record. The rebuild reads the same claims through `loadState`, which refuses it. So the sweep removes the plugin, and then the rebuild refuses to install it. The CR-01 fix introduced this, because before it no command outside the home folder read that record.

Reproduced, with `PI_CODING_AGENT_DIR` unset:

1. `demo`, which has a workflow, is installed at user scope. The home project has a `state.json` of release 0.23.0. It holds only a marketplace and no plugin.
2. From another project folder, the user runs `/claude:plugin reset --scope user`. A `reset` with no `--scope` gives the same row.
3. The row reads `demo (failed) {unreadable}`, with the cause "this plugin was not changed". That is false: the user record now holds no plugins.

The same probe on `efd10254` leaves `demo` installed. This is a likely upgrade path, because release 0.24.0 tells the user to run `reset`, and the home project is a separate scope that still waits for its own.

The plugin is still declared, so after this reset a load in the home folder shows it as `will install`. It can come back once the home project has been reset too.

There is no such way back when the home record is broken JSON. Reproduced: the reset drops the user record and leaves the workflow file live. After the broken record is moved aside, `apply` fails with `{workflow name taken}`, and no command removes the file. D-SI-02 accepts the leftover file, but `docs/workflows-compatibility.md:330` says that reset "still works" there and shows `{workflow kept}`. In the usual case, where the config declares the plugin, the row is `(failed) {unreadable}`, and nothing says that a file stayed.

**Fix:** Let the rebuild read the claims as the sweep does. The ledger has the option already: `InstallLedgerOptions.readWorkflowClaims`. Pass `readOtherScopeClaims` from `sweep.ts` through `rebuildScope` and the install steps. That closes the case of an earlier release.

```ts
// reset.ts, rebuildScope: the step code forwards this to each install.
readWorkflowClaims: readOtherScopeClaims,
```

For a record that reset's reader refuses too, the simplest repair is to refuse the scope before the first removal when it has enabled plugins with workflows. That changes the D-SI-02 rule that a reset never refuses, so it needs a decision. If the rule stays, correct the cause text and the page. Add a scenario that runs `reset --scope user` from a second project folder while the home project's record is rewritten as release 0.23.0 wrote it.

### WR-07: An update refused for a taken workflow name still moves its dependencies, and its row then gives no reason

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:1635-1651` (`assertUpdateNamesFree`), `extensions/pi-claude-marketplace/orchestrators/plugin/materialize-latest.ts:226-235`
**Issue:** The new check runs in the swap, after the dependencies moved. An occupied agent file is checked before that, in `assertUpdateNamesFree` (D-PL4-04). A workflow name is not, although the answer is known at that point.

Reproduced with distinct folders: `app` 1.0.0 needs `lib@^1.0.0`. Version 2.0.0 needs `lib@^2.0.0` and adds the workflow `bye`. The user has a file `app:bye.json`. After `update app`:

- `lib` is at 2.0.0, and `app` stays at 1.0.0, so the pair no longer fits the range that `app` 1.0.0 declared.
- The row of `app` is `(failed)` with an empty reason list, because `swapAfterSettle` sets `reasons: []`. D-SI-02 says that the row reads `{workflow name taken}`.

The late dependency move is older than the fixes, and the fix report names it. The missing reason is not in the report.

**Fix:** Check the new names next to the agent targets, and keep the check in the swap for a name that is taken later:

```ts
const names = await assertNamesFree(args, preflight);
await assertAgentTargetsFree(args.locations, args, names.agents);
// New helper: throws WorkflowTargetOccupiedError for the first name in `names.workflows`
// that the plugin's record does not hold and whose saved file exists.
await assertWorkflowTargetsFree(args, preflight, names.workflows);
```

In `swapAfterSettle`, keep the reason of a refused placement: `reasons: err instanceof WorkflowPlacementRefusedError ? [err.reason] : []`. Add a scenario where the update also needs a dependency move.

### WR-08: The new refusal tells the user to run a reset that deletes the data of every plugin in that scope

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/shared/errors.ts:1921-1925`
**Issue:** `claimantResetAdvice` names `/claude:plugin reset --scope <scope>` without `--keep-data`. That reset deletes the data folder of every plugin in the scope and asks for no confirmation (D-NBC-02). Failure path: one user-scope command is refused because of the project's record, the user follows the cause line, and the project's other plugins lose their data.

Release 0.24.0 had this fault in the generation warning and in the command refusals. #363 fixed it there: `shared/state-generation-remedy.ts` names `--keep-data` "so a user who follows it keeps every plugin's data". The new text brings it back, and it can show on install, update, reinstall, enable, uninstall, disable, prune, marketplace remove, and `apply`.

**Fix:**

```ts
function claimantResetAdvice(claimant: WorkflowClaimant): string {
  return claimant === "home project"
    ? "In your home folder, run /claude:plugin reset --scope project --keep-data"
    : `Run /claude:plugin reset --scope ${claimant} --keep-data`;
}
```

The same text is in `features/workflow/shared-folder-ownership.feature`, `features/workflow/shared-folder-unreadable-record.feature`, and four unit tests.

## Info

### IN-04: The install undo removes by name, without the check that the bridge's own reversal has

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1673-1709`
**Issue:** Still present. The commit's own reversal compares device and inode before it unlinks. The ledger undo after a later phase failure unlinks `stagedWorkflowNames` by name. If the user replaced the file while the package manager ran, the undo deletes the user's file. D-SI-02 now states this limit ("when a later install phase fails, the files go by name").
**Fix:** Keep the placed device and inode with the name and compare them in the undo.

### IN-05: `finishCommit` repeats the abort cleanup

**File:** `extensions/pi-claude-marketplace/bridges/workflows/stage.ts:643-645`
**Issue:** Still present. It makes the same `cleanupStaging` call as `abortPreparedWorkflows`.
**Fix:** Call `cleanupStaging` directly at its one call site, or share one helper.

### IN-06: A project removal can delete the user's new file when the project's own file was already gone

**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:262-287`
**Issue:** Still present. It needs a file deleted by hand and two processes: the project removal reads the user's records before the user install saves its record.
**Fix:** None required.

### IN-08: The records of a project that Pi does not trust can still decide a user command there

**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:380-420`
**Issue:** From reading the code, not reproduced. A repository can carry a `.pi/workflows` link and a `state.json`. While the folders are shared or uncertain, a user command in that folder reads that record without asking whether Pi trusts the project. With broken JSON, `uninstall`, `disable`, and `update` of a plugin with workflows at user scope are refused there. With a valid record that claims `demo:hello`, `uninstall --scope user` drops the user's record and leaves the workflow live with `{workflow kept}`. Only names are read, and the same command works from another folder.
**Fix:** None required for this phase. Consider refusing a removal while the relation is `uncertain` and Pi does not trust the project.

---

_Reviewed: 2026-12-19T17:41:17Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
