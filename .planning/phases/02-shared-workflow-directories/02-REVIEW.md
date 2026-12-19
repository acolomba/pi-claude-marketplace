---
phase: 02-shared-workflow-directories
reviewed: 2026-12-19T14:38:52Z
depth: standard
files_reviewed: 118
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/workflows/publish.ts
  - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
  - extensions/pi-claude-marketplace/bridges/workflows/types.ts
  - extensions/pi-claude-marketplace/bridges/workflows/unstage.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-record.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
  - extensions/pi-claude-marketplace/persistence/scope-roots.ts
  - extensions/pi-claude-marketplace/persistence/workflow-dirs.ts
  - extensions/pi-claude-marketplace/platform/directory-identity.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - features/lib/pi-rpc.ts
  - features/lib/result-rows.ts
  - features/step_definitions/plugin/installation.steps.ts
  - features/step_definitions/scope-state.steps.ts
  - features/step_definitions/workflow/storage.steps.ts
  - features/support/world.ts
  - features/workflow/shared-folder-ownership.feature
  - features/workflow/shared-folder.feature
  - features/workflow/storage.feature
  - schema/claude-plugin.schema.json
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-parser.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixture-maps.ts
  - test/architecture/catalog-uat/fixtures/workflow-folder.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/json-output-docs.test.ts
  - test/architecture/no-probe-in-workflows-bridge.test.ts
  - test/architecture/notify-closed-set-locks.test.ts
  - test/architecture/pi-rpc-sandbox.test.ts
  - test/architecture/soft-dep-marker-policy.test.ts
  - test/architecture/wire-schema.test.ts
  - test/bridges/workflows/publish.test.ts
  - test/bridges/workflows/stage.test.ts
  - test/bridges/workflows/types.test.ts
  - test/bridges/workflows/unstage.test.ts
  - test/index.test.ts
  - test/integration/workflow-kind-inversion.test.ts
  - test/integration/workflow-shared-folder-race-child.ts
  - test/integration/workflow-shared-folder-race.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/shared.test.ts
  - test/orchestrators/plugin/enable-disable.messaging.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.messaging.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-planning.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/install.messaging.test.ts
  - test/orchestrators/plugin/prune.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/reinstall-record.test.ts
  - test/orchestrators/plugin/uninstall.messaging.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/apply-outcomes.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/orchestrators/reconcile/reconcile.messaging.test.ts
  - test/orchestrators/reset/legacy/earlier-state.test.ts
  - test/orchestrators/reset/reset.messaging.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/types.test.ts
  - test/orchestrators/workflow-claims.test.ts
  - test/persistence/scope-roots.test.ts
  - test/persistence/workflow-dirs.test.ts
  - test/platform/directory-identity.test.ts
  - test/shared/errors-bridges.test.ts
  - test/shared/errors.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
  - test/shared/notify-reasons.test.ts
findings:
  critical: 1
  warning: 5
  info: 7
  total: 13
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-19T14:38:52Z
**Depth:** standard
**Files Reviewed:** 118
**Status:** issues_found

## Summary

When Pi runs in the home folder, the phase does what it promises. Every command that places a workflow reaches the folder gate, and every command that removes one asks which names the other scope claims.

The gap is at the edges of that model. The claims come from the project of the current working folder, but the user's workflow folder belongs to the home project wherever Pi runs. So a user-scope command that runs in any other folder replaces or deletes a workflow that the home project claims (CR-01). The five warnings are two behavior changes for distinct folders (WR-03, WR-04), two failures that a retry cannot repair (WR-01, WR-02), and one wrong `distinct` answer (WR-05).

Method: I read every production source in scope. I read the publish, stage, unstage, claims, remove, shared, race, and RPC harness tests. I skimmed the diffs of the other tests and did not read them in full. CR-01, WR-01, WR-02, WR-03, and WR-05 were reproduced with throwaway scripts in a hermetic home. WR-04 was reproduced with an injected `link` error, not on a real device. 205 targeted tests (race, directory identity, workflow folders, claims, and the workflow bridge) pass. I did not run `npm run check`.

Necessity was assessed against the project's rubric. Nothing met the evidence rule.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: From any folder but home, a user command replaces or deletes a workflow the home project claims

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:242-254` (reached through `:81`, `:118`, and `:210`)
**Issue:** `otherScopeRecords` loads `locationsFor("project", cwd)`, and each gate first returns early when `workflowDirsRelation(cwd)` is `distinct`. With `PI_CODING_AGENT_DIR` unset, the user's saved folder is `~/.pi/workflows/saved`, which is the home project's folder wherever Pi runs. In `~/work` the relation is `distinct`, so nobody reads the home project's claims.

Reproduced. Start state: the user's `demo` is disabled, and the home project's enabled `demo` holds `demo:hello`. The project copy was placed while the two folders were distinct, as an earlier release or a run with `PI_CODING_AGENT_DIR` set leaves it. Then, from `~/work`:

1. `enable --scope user` succeeded and changed `demo:hello.json` from the project's text to the user's text.
2. `uninstall --scope user` deleted the file. The home project's enabled record still claims it.

By the same code path, `update`, `reinstall`, `marketplace remove`, and `reset --scope user` have the same gap. A user install from `~/work` is refused, because publishing never replaces a file, but its cause says "a file this extension did not install", which is false.

The precondition is a home project record from before this phase or from a run with the variable set. The load warning of WISO-05 exists for exactly those records. This breaks the phase goal that no command of either scope replaces or deletes a file the other scope's records claim.

**Fix:** For the user scope, also read the claims of the project that owns the user workflow folder, whatever the working folder is:

```ts
// The project whose .pi/workflows is the user's workflow folder, or undefined
// when that folder is not a project's (PI_CODING_AGENT_DIR is set elsewhere).
const owner = path.dirname(workflowsHomeDir); // ~/.pi when the variable is unset
// For scope "user", the claims are the union of the enabled records of
// locationsFor("project", cwd) when that relation is not distinct, and of
// <owner>/pi-claude-marketplace/state.json when <owner> is a ".pi" folder
// other than the current project's and not the user scope root.
```

Apply it in `assertWorkflowFolderFree`, `assertSoleWorkflowClaimant`, `workflowHolderOf`, and `workflowKeepFor`, before the early return for `distinct`. Keep the fail-closed rule for an unreadable record. Add a cucumber scenario that runs `uninstall --scope user` and `enable --scope user` from a second project folder; `usePiWithAgentDirVariableUnset("a second project folder")` already exists.

## Warnings

### WR-01: An update whose new workflow name is taken changes the plugin, and its advised repair fails every time

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:1700-1711`
**Issue:** Prepare already finds the taken name (`handles.workflows.result.unownedNames`), and `markUpdateInProgress` reads that list at `:869`, but only to leave the name out of the record. The refusal comes later, in the phase 3a commit, after the other components were replaced.

Reproduced: version 2.0.0 adds a workflow whose name a user's file holds. The row reads `(failed) {workflow name taken}`. The prompt already has the 2.0.0 text, while the record stays at 1.0.0 with `installable: false` and the note `update-in-progress`. The message advises `/claude:plugin reinstall demo@mp`, which fails the same way on every run while the name stays taken. This contradicts the CONTEXT rule that a refusal changes nothing.

**Fix:** Refuse before the intent mark. The existing `catch` aborts the handles, so nothing changes:

```ts
await assertAgentCommitTargets(handles.agents, { force: policy.overwrite });
const taken = handles.workflows.result.unownedNames[0];
if (taken !== undefined) {
  throw new WorkflowTargetOccupiedError(taken, await workflowHolderOf(taken, holderContext));
}
await markUpdateInProgress(args, preflight, handles, generatedNames.workflows);
```

`holderContext` stands for the context that the commit's refusal builds today. Keep the commit-time check for a file that appears in between. `update-swap.test.ts` and the catalog pin the present aggregate error, so both need an update.

### WR-02: A removal while the other scope's record is unreadable leaves a live workflow that no command can remove

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:212-224`, used at `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts:524-540`
**Issue:** When claims are unreadable, `workflowKeepFor` keeps every name and the removal goes on, so the record that owned the file is dropped. Placement refuses in the same state. Reproduced:

- **Uninstall.** With a corrupt project `state.json`, `uninstall --scope user` at home prints `(uninstalled) {workflow kept}`, the same row as a file the project really claims. The workflow stays live. After the project record is repaired, `install --scope user` fails with `workflow "demo:hello" is a file this extension did not install`, which is false and names no location. The user has to delete the file by hand.
- **Disable.** `disable` in that state leaves the command live under a disabled record. A later `uninstall` prints a plain `(uninstalled)` and leaves the file.
- **Untrusted project.** An untrusted project with a dangling `.pi/workflows` link and a broken `.pi/pi-claude-marketplace/state.json` makes `uninstall --scope user`, run there, orphan the user's own workflow. So an untrusted repository decides the outcome of a user command.

This is not "safe to retry" (NFR-3). The D-SI-02 row in `PROJECT.md` describes the leftover file, so it is a recorded decision. The false cause and the untrusted-project case are not recorded.

**Fix:** Refuse `uninstall`, `disable`, `prune`, and `marketplace remove` with `WorkflowClaimsUnreadableError` (`{unreadable}`) before any change, as placement and the dependency guard do. Reset must still work over a broken record, so there keep the file and say on the row that the other scope's record could not be read. If D-SI-02 stays as written, at least give that case its own reason and make the later install's cause true.

### WR-03: With distinct folders, uninstall and reset no longer remove a disabled record's workflow files

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts:530-532`, `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:89-92`
**Issue:** The rule "a disabled record holds no file" returns before any check of the folders, so it also applies when the folders are distinct. An enable that stops between the workflow placement and the state save leaves a disabled record with its file on disk. The packages phase, which can run a package manager for minutes, sits in that window.

Reproduced with distinct folders: `uninstall` then prints `(uninstalled)` and leaves the file. The next `install` fails with `{workflow name taken}` and "a file this extension did not install". Before this phase, uninstall removed the file by its recorded name, so this is a WISO-06 regression. Reset drops the same names, also for the former `projects/<key>/saved` folder, where no other scope has a claim.

**Fix:** Skip a disabled record's names only when the relation is not `distinct`. When it is `distinct`, unstage the recorded names as before. In reset, carry the disabled names in a separate list, always remove them from the former folder, and remove them from the current folder when the relation is `distinct`.

### WR-04: A hard link refused with EACCES or EXDEV now fails every workflow install

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/workflows/publish.ts:24-31,52-54`
**Issue:** `publishWithoutReplace` falls back to a rename only for five codes. It throws `EACCES` and `EXDEV`, and the comment says a rename would fail the same way. That is not so for two systems:

- Android's SELinux policy refuses `link(2)` for apps with `EACCES`, while a rename works. Pi documents Termux as a supported platform (`node_modules/@earendil-works/pi-coding-agent/docs/termux.md`).
- AFS refuses a hard link between two directories with `EXDEV`, while a rename works.

Every install, enable, and update of a plugin with workflows fails there. Before this phase the plain rename worked, so this is a WISO-06 regression. I confirmed the code path with an injected `link` error. The platform behavior is from my own knowledge and was not tested on a device.

**Fix:** Fall back on every `link` failure except `EEXIST`. A target that really cannot be written then fails in the rename with its own error:

```ts
} catch (error: unknown) {
  if (isErrnoException(error) && error.code === "EEXIST") {
    throw error;
  }
}
```

Remove `NO_HARD_LINK_CODES`, and change the `publish.test.ts` case that pins `EXDEV` as passed through.

### WR-05: A missing folder is compared by path text, so one folder can read as two until it exists

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/platform/directory-identity.ts:74,106-112`
**Issue:** When either side is missing, `sameDirectory` compares strings. Two real paths to one folder, such as a bind mount, then read as `distinct`.

Reproduced in a user namespace with the working folder a bind mount of `HOME`: `workflowDirsRelation` answers `distinct` while `saved/` is missing and `shared` once it exists. So the first project install places its workflow in the user's folder, and only later commands are refused. The scope roots check uses the same module and has the same gap, less often, because the user root normally exists. A case-insensitive volume with two spellings could do the same; I did not test that.

**Fix:** In `resolveFrom`, when `tail` is not empty, also read `dev` and `ino` of the nearest existing parent and return them with the tail. Compare two missing folders by parent identity plus tail. For one missing and one existing folder, keep today's path comparison, which covers the folder made between the two checks.

## Info

### IN-01: The refusal's advice does not work for a project plugin that is already installed

**File:** `extensions/pi-claude-marketplace/shared/errors.ts:1873`
**Issue:** On `update` or `reinstall` of an enabled project plugin, the message says "Install it with --scope user". That install is then refused with `{workflow name taken}`, because the project record claims the names. The load warning gives the right order: uninstall at project scope, then install at user scope.
**Fix:** Use the load warning's advice on the update and reinstall paths.

### IN-02: A target that is already gone counts as a failed rollback

**File:** `extensions/pi-claude-marketplace/bridges/workflows/stage.ts:440-465`
**Issue:** When the placed file vanished before the reversal, `unpublishLinked` fails with `ENOENT`, and `reversePlaced` reports it as the commit's own leftover ("failed to roll back workflow placement"). Nothing was left.
**Fix:** Treat `ENOENT` on `to` as taken back.

### IN-03: The retry in `resolveMissing` has no limit

**File:** `extensions/pi-claude-marketplace/platform/directory-identity.ts:47-63`
**Issue:** An entry that `lstat` sees and `realpath` does not resolve is tried again with no counter. I know of no stable state that loops, so this needs a folder that appears and disappears at the right moments. A file system that answers inconsistently would loop forever during `resources_discover`.
**Fix:** Retry once, then answer `uncertain`.

### IN-04: The install undo removes by name, without the check that the bridge's own reversal has

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1670-1705`
**Issue:** The commit's own reversal compares device and inode before it unlinks. The ledger undo after a later phase failure unlinks `stagedWorkflowNames` by name. If the user replaced the file while the package manager ran, the undo deletes the user's file. Deleting by recorded name is older than this phase, and another install cannot place over an existing file, so this is only an uneven guarantee.
**Fix:** Keep the placed device and inode with the name and compare them in the undo.

### IN-05: `finishCommit` repeats the abort cleanup

**File:** `extensions/pi-claude-marketplace/bridges/workflows/stage.ts:635`
**Issue:** It holds the same staging cleanup and leak handling as `abortPreparedWorkflows`.
**Fix:** Call one shared helper.

### IN-06: A project removal can delete the user's new file when the project's own file was already gone

**File:** `extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts:199-224`
**Issue:** A user install saves its record only after the packages phase. If the project's claimed file was deleted by hand, the user install can place its own file at that name. A project uninstall in another process then reads the user's old records, finds no claim, and deletes the new file. It needs a hand-deleted file and two processes, so it is unlikely.
**Fix:** None required. An inode check at removal would need the inode in the record.

### IN-07: At home, an unscoped reset drops an earlier release's project plugin

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:287-345`
**Issue:** The sweep removes a project plugin that has workflows, and the rebuild then refuses it because the folders are one. This follows from WISO-01 and the row says so, but the plugin's other components are gone too.
**Fix:** None required in code. State it in the reset section of the docs.

## Answers to the ten questions

1. **Is every place, move, and delete path gated?** Yes when Pi runs at home. Install, cascade, enable, import, `apply`, and autoapply pass through the gate in `runInstallLedgerBody`. Update, reinstall, convergence, and autoupdate pass `assertNamesFree` and the check under the lock in `markUpdateInProgress`. Uninstall, prune, disable, marketplace remove, and the cascade undo go through `cascadeUnstagePlugin` with `keepFor`. Reset uses `workflowKeepFor`. No when a user-scope command runs anywhere else: CR-01.
2. **Rollback and the publish fallback.** Sound where hard links work. The ledger undo is by name (IN-04). With the rename fallback, a file that appears between the check and the rename can be replaced, and `renameBack` can move a foreign file. The code documents that limit. The list of codes that reach the fallback is too short (WR-04).
3. **The window between the check and the commit.** It exists, because the two scopes have two locks. Publishing never replaces a file, so the window cannot overwrite one. The remaining case is IN-06.
4. **Update with a taken new name.** A defect. The other components are replaced first and the advised repair fails: WR-01.
5. **Fail-closed on unreadable claims.** Placement is right and recoverable. Removal is not recoverable, and its row and later cause are partly untrue: WR-02.
6. **Reason tokens on `(uninstalled)` rows of `apply`.** Confirmed as intended. Only `data kept` (reset with `--keep-data`) and `workflow kept` can appear. The row builder sets no other reason (`orchestrators/reconcile/notify.ts:1495-1503,1578-1606`).
7. **`directory-identity.ts`.** The walk up ends at the root. The retry has no limit (IN-03). Text comparison of missing folders gives a wrong `distinct` (WR-05), which also affects the scope roots check. `~/.pi` and `~/.pi/agent` correctly stay two folders.
8. **Lifecycle and trust.** No throw passes `resources_discover` or `session_start`: the relation read, the reconcile, and the warning each have their own `catch`. The load warning reads project records only for a trusted project with distinct scope roots. One exception to "reads no untrusted record": while the folders are shared or uncertain, a user-scope command reads the project's `state.json` for claims without asking Pi about trust. It takes only names, but WR-02 shows that it can change the outcome.
9. **Absolute paths in output.** The three new refusals and the load warning name plugins, workflows, and scopes only. Leak lines go through `redactAbsolutePaths` (`shared/notification-summary.ts:404`). Not confirmed: whether the cause line of a direct install can show a leak text from `stage.ts`, such as "failed to roll back workflow placement" with its path. That text is older than this phase.
10. **Tests.** The tests I read are hermetic. The race child checks that its home is temporary before any command, and the RPC sandbox keeps `HOME` in the sandbox when the variable is unset. I found no test that fails to prove its title. "A project workflow placed from home shows in another project" passes with and without the change, which `02-16-SUMMARY.md` records. No scenario runs a user-scope command from a second folder (CR-01), and no case covers a disabled record with a file on disk over distinct folders (WR-03).

---

_Reviewed: 2026-12-19T14:38:52Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
