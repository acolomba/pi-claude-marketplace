---
phase: 02-shared-workflow-directories
fixed_at: 2026-12-19T20:05:14Z
review_path: .planning/phases/02-shared-workflow-directories/02-REVIEW.md
iteration: 3
findings_in_scope: 1
fixed: 1
skipped: 0
status: all_fixed
---

# Phase 02: Code Review Fix Report

## Iteration 3

**Fixed at:** 2026-12-19T20:05:14Z
**Source review:** .planning/phases/02-shared-workflow-directories/02-REVIEW.md
**Iteration:** 3

**Summary:**

- Findings in scope: 1 (WR-09)
- Fixed: 1
- Skipped: 0
- Also done: the older reset advice that did not name `--keep-data`, the documentation part of IN-10, and one missing reason on an import row
- Not in scope, still open: IN-04, IN-05, IN-06, IN-08, IN-09, and the code part of IN-10

### WR-09: An install refused for a taken workflow name still moves the plugin's dependencies

**Status:** fixed: requires human verification
**Commit:** e1d35bb4
**Files modified:** `orchestrators/plugin/install-outcome.ts` and its test, a comment in `bridges/workflows/stage.ts`, `features/plugin/{install,update}-dependencies.feature`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/workflows-compatibility.md`
**Applied fix:** `previewInstall` checks the generated workflow names after the agent files, through the bridge's `unownedWorkflowNames`. A taken name fails with the reason and the holder that the install gives, before any dependency moves. The preview and the ledger share two helpers: `previousWorkflowNamesOf` says which names the plugin's own record still owns, and `takenWorkflowHolderOf` names the holder. The check at commit stays.

### Advice text: the second reset keeps the data

**Status:** fixed
**Commit:** 68495726
**Files modified:** `orchestrators/reset/legacy/earlier-state.ts`, its test, `test/orchestrators/reset/sweep.test.ts`, the catalog fixture and contract test, `features/plugin/reset-recovery.feature`, `features/workflow/shared-folder-reset.feature`, `features/step_definitions/plugin/installation.steps.ts`, `docs/output-catalog.md`
**Applied fix:** the advice now ends with "then run /claude:plugin reset again with --keep-data". A new scenario follows it: the user moves the file aside and runs that reset, the plugin is installed again, and its data file is still there.

### Import row: the reason of a refused placement

**Status:** fixed
**Commit:** 0da14468
**Files modified:** `orchestrators/import/execute.ts`, its test, `features/plugin/import.feature`
**Applied fix:** the row takes the reason of a `WorkflowPlacementRefusedError`. Not a review finding: the check of the callers of `previewInstall` found it. `docs/output-catalog.md` already lists these reasons for import rows, and the rows of `install` and `apply` already had them. Import showed the cause and no reason, also before WR-09 was fixed.

### IN-10, documentation only

**Status:** documentation fixed, code unchanged
**Commit:** 08234144
**Files modified:** `docs/workflows-compatibility.md`
**Applied fix:** the two sentences now speak only of the check of the workflow names. A new paragraph says that a project reset also needs the user scope's `state.json`, what happens while that file cannot be used, and how to get the plugins back. Throwaway scenarios measured each statement, for a record of release 0.23.0 and for broken JSON, and for the way out.

### Decisions

- The install scenario is in `features/plugin/install-dependencies.feature`, beside the same case for an agent file, because `update-dependencies.feature` covers updates only. The update scenario is in `update-dependencies.feature`.
- With `import`, when the workflow name of a new dependency is taken, the report now has one row: the plugin that needs it, `{dependency failed}`, with the dependency named in the cause. Before, the dependency had its own row with `{workflow name taken}`, because the failure came after the moves. Every other refusal before a move already reads this way in `import` and `apply`.
- With `apply`, a refused install moves nothing. A later step of the same `apply` can still move the dependency to the catalog's version, as it does for any installed plugin.

### Known limits

- A disabled dependency that the plan would enable again is not checked before the moves. The preview never covered those.
- A name that is taken after the check and before the commit still fails late, with the dependencies moved.

### Changed existing scenarios and tests

- WR-09: none. No scenario or test stated the late result.
- Advice text: the `cause:` text changed in two scenarios of `reset-recovery.feature` and one of `shared-folder-reset.feature`, in `earlier-state.test.ts`, `sweep.test.ts`, and the catalog fixture. The pinned byte total in `catalog-contract.test.ts` grew by 17, the length of the added words.

### Verification

Everything ran in this checkout, `/home/acolomba/src/pi-claude-marketplace-scope-isolation`. No isolated worktree was created, as the dispatch said.

- WR-09: with the new call taken out, both new scenarios and two of the three new unit tests failed. The third guards against a false refusal. It failed when the check ignored the names of the plugin's own record.
- Advice text: with the old text, the four scenarios that hold it and the unit tests of the refusal failed.
- Import row: without the fix, the new scenario and the new unit test failed.
- The commit hook passed on all three code commits. The first two attempts at the advice commit failed it: the new scenario had taken the tag of the next one, and the catalog's byte total was not yet updated.
- The full `npm run check` ran once, on 68495726, the last commit: npm exit code 0. `adapter` profile 2779 of 2779 scenarios passed, `builtin` profile 249 of 249.

## Iteration 2

**Fixed at:** 2026-12-19T18:51:30Z
**Source review:** .planning/phases/02-shared-workflow-directories/02-REVIEW.md
**Iteration:** 2

**Summary:**

- Findings in scope: 3 (WR-06, WR-07, WR-08)
- Fixed: 3
- Skipped: 0
- Not in scope, still open: IN-04, IN-05, IN-06, IN-08

### WR-06: A user `reset` outside the home folder deletes a plugin with workflows and cannot install it again

**Status:** fixed: requires human verification
**Commit:** d87eaf77
**Files modified:** `orchestrators/reset/{sweep,reset}.ts`, `orchestrators/workflow-claims.ts`, `orchestrators/reconcile/{apply,apply-outcomes}.ts`, `orchestrators/marketplace/shared.ts`, `orchestrators/types.ts`, `orchestrators/plugin/{install-flow-cascade-context,install-flow-ledger,install-flow-dependency-ledger,install-flow-results,install-cascade,dependency-bindings,dependency-move,enable-disable,update-flow}.ts`, comments in `install-outcome.ts` and `update-swap.ts`, `shared/{errors,notification-types,notify-reasons}.ts`, their tests, `features/workflow/shared-folder-reset.feature` (new), `features/step_definitions/plugin/installation.steps.ts`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/output-catalog.md`, `docs/workflows-compatibility.md`
**Applied fix:** the rebuild of a reset reads the other claimants' records with reset's own reader, `readOtherScopeClaims`. `reset.ts` passes the function in, so nothing outside `orchestrators/reset/` imports `orchestrators/reset/legacy/`. Every placement and removal of the rebuild gets it, and every other command keeps the strict reader. When that reader cannot read a record either, the sweep refuses a scope that has an enabled plugin with workflows. It does so under the lock and before the first write or removal, so nothing changes and the scope is not rebuilt. The scope gets one failed row with `{unreadable}`, and the other scope of the same reset still runs.

### WR-07: An update refused for a taken workflow name still moves its dependencies, and its row then gives no reason

**Status:** fixed: requires human verification
**Commit:** 6594d9f4
**Files modified:** `bridges/workflows/{stage,index}.ts`, `orchestrators/plugin/{update-swap,materialize-latest}.ts`, their tests, `features/plugin/update-dependencies.feature`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/workflows-compatibility.md`
**Applied fix:** `assertUpdateNamesFree` checks the new workflow names after the agent targets, before any dependency moves. It asks the bridge's existing probe, now exported as `unownedWorkflowNames`, so the rule has one copy. The checks in the swap and at commit stay. If a name is taken while the dependencies move, the row keeps the reason of the refusal.

### WR-08: The new refusal tells the user to run a reset that deletes the data of every plugin in that scope

**Status:** fixed
**Commit:** bf0aa161
**Files modified:** `shared/errors.ts`, the five unit test files that hold the text, the three `features/workflow/shared-folder-{ownership,unreadable-record,reset}.feature` files, `.planning/PROJECT.md`, `docs/output-catalog.md`, `docs/workflows-compatibility.md`
**Applied fix:** the advised resets name `--keep-data`. The scenario that follows the advice runs the command as the text gives it.

### Decisions

**WR-06**

- The refused row is labeled `state.json` of the scope that was being reset, as every refused scope is, although the unreadable file belongs to the other side. The cause names the right record.
- The cause ends with "Then reset this scope again."
- The way out is proven by scenario. `reset` of the unreadable scope refuses too and tells the user to move its `state.json` aside. After that the first reset works, and the plugin is installed with its workflow.
- A scope with no enabled plugin with workflows resets as before, as decided. One gap follows from that. If the catalog has since given a plugin its first workflow, or the config enables a plugin whose record was disabled, the rebuild refuses that plugin after the sweep removed it.
- A project plugin with workflows that is reset in the home folder is still refused with `{workflow folder shared}` in the rebuild. That is the known behavior of IN-07.

**WR-07**

- The same check judges a dependency that has to move. A dependency whose own new workflow name is taken now blocks the whole plan before anything moves, as an occupied agent file does. No scenario covers that case on its own.
- A name that another process takes while the dependencies move still leaves the moved dependencies in place. The row then reads `{workflow name taken}`.

**WR-08**

- No other text that this phase added advises a `reset` without the flag. One older text does: "move state.json aside, then run /claude:plugin reset again" in `orchestrators/reset/legacy/earlier-state.ts`. It is not from this phase and stays as it is.

### Changed existing scenarios and tests

- No existing scenario stated the old rule that a reset keeps the workflow files while the other record cannot be read.
- `test/orchestrators/reset/sweep.test.ts`: the table of kept files lost its row for a `state.json` that cannot be read. A refusal test for both scopes replaces it.
- `test/orchestrators/plugin/install-cascade.test.ts`: the test of a cascade member's undo is now a loop of two cases.
- `test/orchestrators/marketplace/shared.test.ts`: the test of kept workflows also passes a claims reader and expects it to be used.
- `test/orchestrators/reset/reset.test.ts` and `test/orchestrators/plugin/{install-flow-cascade-context,dependency-bindings}.test.ts`: the expected options hold the claims reader.
- The `cause:` text with the advised reset changed in `shared-folder-ownership.feature` and `shared-folder-unreadable-record.feature`, and in the unit tests of errors, enable-disable, uninstall, and apply.

### Verification

Everything ran in this checkout, `/home/acolomba/src/pi-claude-marketplace-scope-isolation`. No isolated worktree was created, as the dispatch said.

- WR-06: five of the six new scenarios failed against the old code. The sixth guards a scope without workflows, whose behavior does not change. Each place that passes the reader on was taken out by hand, and a unit test failed or a whole-object test covers it.
- WR-07: with the two changes taken out, the new scenario and three unit tests failed.
- WR-08: with the old text, 13 of 16 scenarios in two features and four unit tests failed.
- The pre-commit hook passed on all three commits.
- The full `npm run check` ran once, on bf0aa161, the last commit: npm exit code 0. `adapter` profile 2775 of 2775 scenarios passed, `builtin` profile 249 of 249.

## Iteration 1

**Fixed at:** 2026-12-19T17:30:59Z
**Source review:** .planning/phases/02-shared-workflow-directories/02-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 10 (CR-01, WR-01 to WR-05, IN-01, IN-02, IN-03, IN-07)
- Fixed: 10. Part A: CR-01, WR-02, WR-03, IN-01. Part B: WR-01, WR-04, WR-05, IN-02, IN-03, IN-07.
- Skipped: 0
- Not in scope, still open: IN-04, IN-05, IN-06

### Fixed Issues

#### CR-01: From any folder but home, a user command replaces or deletes a workflow the home project claims

**Status:** fixed: requires human verification
**Commit:** 51969c33
**Files modified:** `persistence/workflow-dirs.ts`, `orchestrators/workflow-claims.ts`, `shared/errors.ts`, `shared/errors-bridges.ts`, their tests, `features/workflow/shared-folder-ownership.feature`, three step files, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/TESTING.md`, `docs/output-catalog.md`, `docs/workflows-compatibility.md`
**Applied fix:** `userWorkflowFolderProject(cwd)` names the project whose `.pi` folder holds the user's workflow folder. Every user-scope check reads that project's enabled records too, whatever folder Pi runs in. Refusals name it as "the project in your home folder". Three new scenarios run from a second project folder with the variable unset: uninstall, enable, and update at user scope.

#### WR-02: A removal while the other scope's record is unreadable leaves a live workflow that no command can remove

**Status:** fixed: requires human verification
**Commit:** 90e62ac2
**Files modified:** `orchestrators/workflow-claims.ts`, `orchestrators/marketplace/{shared,remove}.ts`, `orchestrators/plugin/{enable-disable,install-cascade,install-flow-ledger,uninstall,uninstall.messaging}.ts`, `orchestrators/reconcile/{apply,apply-outcomes,notify}.ts`, `shared/{errors,errors-bridges,notification-types,notify-reasons}.ts`, their tests, `features/workflow/shared-folder-unreadable-record.feature` (new), `features/workflow/shared-folder-ownership.feature`, `.planning/PROJECT.md`, `.planning/codebase/{ARCHITECTURE,TESTING}.md`, `docs/output-catalog.md`, `docs/workflows-compatibility.md`
**Applied fix:** uninstall, disable, prune, `uninstall --prune`, marketplace remove, and the same steps of `apply` refuse an enabled plugin with workflows with `{unreadable}` before the first change. The cause names the installation record and the `reset` to run. An undo and `reset` never refuse. The text for an unknown holder is now `workflow "X" already exists, and no installation record this command could read claims it`.

#### WR-03: With distinct folders, uninstall and reset no longer remove a disabled record's workflow files

**Status:** fixed: requires human verification
**Commit:** 1a5ad416
**Files modified:** `orchestrators/workflow-claims.ts`, `orchestrators/marketplace/shared.ts`, `orchestrators/plugin/{enable-disable,install-cascade,install-flow-ledger}.ts`, `orchestrators/reset/sweep.ts`, `persistence/workflow-dirs.ts`, `platform/workflow-home.ts`, their tests, `features/workflow/storage.feature`, `features/step_definitions/workflow/storage.steps.ts`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/workflows-compatibility.md`
**Applied fix:** a removal of a disabled record, and reset, delete the files at its workflow names when the folders are distinct and no enabled record claims the name. A project whose saved folder is `~/.pi/workflows/saved` still deletes none. Reset also removes the disabled names from the former `projects/<key>/saved` folder. The race test is unchanged and green. With the exception taken out, its third test failed in round 7; the exception was then restored.

#### IN-01: The refusal's advice does not work for a project plugin that is already installed

**Status:** fixed
**Commit:** 248d0c36
**Files modified:** `shared/errors.ts`, `orchestrators/workflow-claims.ts`, `orchestrators/plugin/{update-swap,install-outcome}.ts`, their tests, `features/workflow/shared-folder.feature`, `.planning/PROJECT.md`, `docs/workflows-compatibility.md`
**Applied fix:** on update and reinstall, the refusal ends with "Uninstall it at project scope, then install it at user scope." The reinstall scenario now also follows that advice to the end.

#### WR-01: An update whose new workflow name is taken changes the plugin, and its advised repair fails every time

**Status:** fixed: requires human verification
**Commit:** d5b75fdb
**Files modified:** `orchestrators/plugin/update-swap.ts`, `bridges/workflows/{stage,types}.ts` (comments only), `test/orchestrators/plugin/{update-swap,update-flow}.test.ts`, `test/bridges/workflows/stage.test.ts`, `features/workflow/shared-folder-ownership.feature`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/output-catalog.md`, `docs/workflows-compatibility.md`
**Applied fix:** the update checks its new workflow names after staging and before it marks the record. A taken name refuses the update there. The record, every component, and the other file stay as they were, and the staged files are removed. The row has only the refusal; it claims no replaced part and does not advise `reinstall`. The commit keeps its own check for a name that is taken later, and that row keeps its text.

#### WR-04: A hard link refused with EACCES or EXDEV now fails every workflow install

**Status:** fixed: requires human verification
**Commit:** 8752994d, and c319d647 (three more tests)
**Files modified:** `bridges/workflows/publish.ts`, `test/bridges/workflows/publish.test.ts`, `test/orchestrators/plugin/{install-flow-ledger,reinstall-flow}.test.ts`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `docs/workflows-compatibility.md`
**Applied fix:** every failure of `link` except EEXIST now leads to the check and the rename. If the rename fails too, its own error is the one shown.

#### WR-05: A missing folder is compared by path text, so one folder can read as two until it exists

**Status:** fixed: requires human verification
**Commit:** 9e74882c
**Files modified:** `platform/directory-identity.ts`, `test/platform/directory-identity.test.ts`, `test/persistence/{scope-roots,workflow-dirs}.test.ts`, `.planning/PROJECT.md` (D-SI-01 and D-SI-02), `.planning/codebase/ARCHITECTURE.md`
**Applied fix:** two missing folders are one when their nearest existing parents have one device and inode and the missing parts are equal. Equal real paths still count as one folder while either folder is missing, which keeps the two faults of 0b8245cd fixed. The scope roots had the same gap, and the same change closes it.

#### IN-02: A target that is already gone counts as a failed rollback

**Status:** fixed: requires human verification
**Commit:** 98f4f075
**Files modified:** `bridges/workflows/stage.ts`, `test/bridges/workflows/stage.test.ts`
**Applied fix:** when a placed file cannot be taken back and nothing is at its target, it counts as taken back. A target that cannot be looked up is still reported.

#### IN-03: The retry in `resolveMissing` has no limit

**Status:** fixed: requires human verification
**Commit:** 3001c619
**Files modified:** `platform/directory-identity.ts`, `test/platform/directory-identity.test.ts`, `.planning/codebase/ARCHITECTURE.md`
**Applied fix:** a folder is resolved again once. If it still does not resolve, the answer is `uncertain` with the reason "changed during the check".

#### IN-07: At home, an unscoped reset drops an earlier release's project plugin

**Status:** fixed
**Commit:** a44a17e3
**Files modified:** `docs/workflows-compatibility.md`, `features/workflow/shared-folder.feature`
**Applied fix:** confirmed with a new scenario, then documented. The page says that the reset removes the whole plugin and that its rebuild is refused, and how to get the plugin back at user scope.

### Decisions

**CR-01**

- When the current project and the home project both claim a name, the text names the home project.
- If the identity of the home project's folder cannot be told, it counts as another project, and its records are read.
- `WorkflowClaimsUnreadableError` now has the field `claimant` in place of `scope`.

**WR-02**

- The cause says that `reset` "repairs it or says what stops it". Reset repairs a record of an earlier release. For invalid JSON or an unknown schema, it refuses and tells the user to move `state.json` aside, so "reset repairs it" alone would be false.
- The cause says "this plugin was not changed", not "nothing was changed", because other plugins of the same command can change.
- In a multi-plugin command, only the refused plugin fails. A refused prune member is a warning row, as every failed member of that command is.

**WR-03**

- A disabled record is never refused when claims cannot be read; its files stay. The WR-02 decision covers enabled records only.
- A name that another enabled plugin of the same scope claims also stays. The same plugin name from two marketplaces can give the same workflow name.
- An undo never touches the names of a disabled record. Otherwise a refused enable could delete the user's own file that caused the refusal.
- As before this phase, a file that the user saved by hand at a disabled plugin's workflow name is deleted with that plugin, because nothing tells it from a leftover.
- One small race stays open. A user uninstall of a disabled plugin, run outside the home folder, can meet a placement by the home project while `PI_CODING_AGENT_DIR` is set in that other process. The requested exception covers only the project side.

**IN-01**

- Enable of a disabled project plugin keeps the install advice. A disabled record holds no name, so the user install works at once.

**WR-01**

- "Nothing changes" is true of the plugin itself. If the update first moved dependencies, those moves stay.
- The code that left taken names out of the record before the swap could no longer run, so it is gone. If another process takes a name after the check and Pi stops before the update ends, the record can hold that name.
- A refused update can leave an empty staging parent folder, but no staged file.

**WR-04**

- The tests inject the link errors. Nothing was run on Android or AFS.
- The check and the rename are two steps. Where hard links are refused, a file that appears between them can still be replaced. That limit existed before and now applies to more systems.

**WR-05**

- Known limit: on a file system that ignores letter case, or that treats two Unicode spellings as one name, two missing parts that differ only in that way read as two folders until the folder exists. The code comment and the D-SI-01 row state the letter case.
- A scenario would need a mount, which the suite cannot make. A manual run with a bind mount in a user namespace answered `distinct` before the change and `shared` after it, for the workflow folders and for the scope roots.

**IN-02**

- The test for "gone" is whether anything is at the target, not the error code, because a failed rename gives ENOENT for either path.

**IN-07**

- The scenario showed one thing the finding does not say. The project's `claude-plugins.json` still declares the plugin after the reset, so `pending` keeps showing it as still to install. `uninstall --scope project` does not help, because it answers `{not installed}`. The page tells the user to delete the entry.
- The README stays as it is. It does not describe this case, and it points to the workflow page.

### Changed existing scenarios and tests

- `features/workflow/shared-folder-ownership.feature`: the `cause:` text changes in the two scenarios with an unreadable project record (user install, user update). The scenario about a hand-saved file has the new unknown-holder text and a new title.
- No existing scenario stated that a removal keeps the files while the records cannot be read. Only unit tests did, in the uninstall and enable-disable tests; refusal tests replace them.
- `features/workflow/shared-folder.feature`: the update and reinstall rows have the new advice. The reinstall scenario also adds the marketplace to the user scope, so that it can follow the advice.
- `test/orchestrators/marketplace/shared.test.ts`: the test that a disabled record loses no workflow file is replaced by two tests for distinct folders.
- `test/orchestrators/reconcile/{apply,notify}.test.ts`: new refusal cases.
- `features/workflow/shared-folder-ownership.feature`: "A user update cannot take a new workflow name the project placed" now expects only the refusal in the `cause:` line, and no replaced parts.
- `test/orchestrators/plugin/{update-swap,update-flow}.test.ts`: nine tests of the late refusal took the name before the update. They now take it after the record is marked, which is the race that is left. One test about the marked record is replaced by one that shows that a taken name is never recorded.
- `test/bridges/workflows/stage.test.ts`: one assertion still had the unknown-holder text from before part A and failed since 90e62ac2, because the hook runs only the staged pairs. It is corrected in d5b75fdb. The case of a linked target that cannot be taken back now also runs with a folder that cannot be looked up.
- `test/bridges/workflows/publish.test.ts`: the cases that expected EXDEV and an error with no code to be passed on now expect the rename.
- `test/orchestrators/plugin/{install-flow-ledger,reinstall-flow}.test.ts`: three tests that make a placement fail with a link error now refuse the rename too. The first full check found them.
- `test/platform/directory-identity.test.ts`: the expected values of a missing folder have the device, the inode, and the missing part.

### Verification

Everything ran in this checkout, `/home/acolomba/src/pi-claude-marketplace-scope-isolation`. No isolated worktree was created, as the dispatch said.

Part A:

- Each finding had at least one scenario that failed before its fix: 3 for CR-01, 9 for WR-02, 2 for WR-03, and 2 for IN-01.
- The pre-commit hook passed on all four commits: static checks, unpaired tests, and direct coverage of the staged pairs.
- On its final commit, 248d0c36, `test/index.test.ts` and `test/integration/workflow-shared-folder-race.test.ts` passed (64 tests), and the cucumber files under `features/workflow`, `features/plugin`, and `features/marketplace` passed under the `adapter` profile (1962 scenarios). The `builtin` profile did not run.

Part B:

- Each code fix has a test that failed when the fix was taken out by hand: two scenarios and three unit tests for WR-01, four unit tests for WR-04, three for WR-05, two for IN-02, and one for IN-03.
- The pre-commit hook passed on all seven commits.
- The full `npm run check` ran twice, in this checkout.
  - On a44a17e3: npm exit code 1. All scenarios passed (2768 `adapter`, 249 `builtin`), but direct coverage failed on three tests in `install-flow-ledger.test.ts` and `reinstall-flow.test.ts`. They made a placement fail with a link error, which WR-04 now survives. Commit c319d647 corrects the tests.
  - On c319d647, the last commit: npm exit code 0. `adapter` profile 2768 of 2768 scenarios passed, `builtin` profile 249 of 249.

---

_Fixed: 2026-12-19T17:30:59Z_
_Fixer: Claude (gsd-code-fixer), parts A and B_
_Iteration: 1_
