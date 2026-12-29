---
phase: 04-secrets-file-and-lifecycle
plan: 02
subsystem: plugin-options
tags: [userConfig, uninstall, prune, pluginConfigs, notifications, state-lock]
requires:
  - "persistence/config-write-back.ts, transaction/with-state-guard.ts, and orchestrators/reconcile/config-setting.ts of the earlier phases"
provides:
  - "deleteSavedOptions({ cwd, scope, pluginIds }): the one place that decides on and deletes saved options"
  - "optionDeleteLines and withOptionDeleteReason: the sentences and the reason of the row"
  - "deletePluginOptions in persistence/config-write-back.ts"
  - "the member deleteSavedOptions of UninstallTransaction, which uninstall and prune call"
affects: [marketplace remove, secrets file, documentation]
actuals:
  tokens: 25070
  tasks: 3
  commits: 3
plan_head_before: 17179d0a0a559c707ee9d001c62c78c85a8c87d2
plan_head_after: 8d3195d10ac60fc9ded03970e9a6439ef7a9bedd
tech-stack:
  added: []
  patterns:
    - "Judge once without the lock and again under it, so an answer that changes nothing takes no lock and makes no folder"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
    - test/orchestrators/plugin/option-delete.test.ts
    - test/orchestrators/plugin/option-delete.messaging.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - features/plugin/uninstall.feature
    - features/plugin/prune.feature
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/persistence/config-write-back.test.ts
key-decisions:
  - "A scope that has the plugin comes before every other answer, also before a file that cannot be read"
  - "The rule is judged once before the lock and again under it"
requirements-completed: []
duration: 24min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 02: Uninstall and Prune Delete Saved Options Summary

**`uninstall` and `prune` delete the `pluginConfigs` entry of a plugin with its last installation, keep it while the other scope has the plugin or cannot be read, and say why when the options stay.**

## Accomplishments

- The deletion runs after the uninstall is saved and its lock released. It takes the lock of the user scope once, reads both scopes again under it, and makes one atomic write.
- An entry stays while the other scope records the plugin, also as disabled, or declares it in one of its two config files.
- When a file of the other scope cannot be read, the entry stays. The row gets `{unreadable}` and is a warning, and a sentence names the file and the entry to remove by hand.
- When the deletion fails, for example because another process holds the lock, the row gets the reason and a sentence says that the options may still be there.
- A deletion in the project scope says that another project needs the options again. A deletion in the user scope says nothing.
- `prune` and `uninstall --prune` apply the rule to each member that went. `--keep-data` keeps the data folder only.
- `apply`, a load, a preview, and a failed or rolled-back removal delete nothing.

## Task Commits

1. **Task 1: an uninstall deletes the saved options** - `8885b81` (feat)
2. **Task 2: the result says when they stay or may still be there** - `c5ad4bb` (feat)
3. **Task 3: `--keep-data`, `--prune`, and `prune`** - `8d3195d` (feat)

The hook was green for each commit. The first try of the second commit was refused, see Deviations.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| Uninstalling from the project scope deletes the options and says so | before the code: the result had no `advisories` |
| Uninstalling from the user scope deletes the options and says nothing | before the code: `pluginConfigs` still held `demo@fixtures` |
| The outline on the user scope that still has the plugin (3 rows, guard) | with the check of the other scope taken out of `judge`: the result said "Deleted the saved options of demo@fixtures. ..." in each row |
| Uninstalling with no saved options changes no byte (guard) | with the filter on existing entries taken out of `readStore`: the result said that options were deleted |
| The project's `state.json`, `claude-plugins.json`, or `claude-plugins.local.json` cannot be read (3 scenarios) | before the code: severity `info`, not `warning`, and no `advisories` |
| Another process holds the lock of the user scope | before the code: severity `info`, not `warning`, and no `advisories` |
| Pruning deletes the options of each dependency that it removes | before the code: the result had no `advisories` |
| Uninstalling with `--prune` (guard) | with the members taken out of the call: the sentence named `app@tools` alone |
| Uninstalling with `--keep-data` (guard) | with the deletion switched off under `--keep-data`: the result had no `advisories` |

Each temporary change was put back before the commit.

## Checks

- `npm run test:cucumber:profile -- --profile adapter` over `uninstall`, `prune`, `apply`, and `state-lock`: 155 scenarios passed.
- `npm run test:coverage:direct --` over the six changed sources: exit 0, full coverage.
- `npx tsc --noEmit`, `npm run lint`, `npm run fallow`, and `npm run check:features`: exit 0.
- Not run: the `builtin` profile and `npm run check:merge`. They belong to the gates after the merge.

## Deviations from Plan

1. **Three scenarios and not one outline for the files that cannot be read.** No step writes an arbitrary broken file: `state.json` has its own step, and the config files have another. An outline over the two config files alone would have two rows, below the minimum of three. A new step would have changed a file outside the list of this plan. All three files are covered, and no gate refuses the uninstall for any of them.
2. **A scope that has the plugin comes before a file that cannot be read.** The action of Task 1 says that an unreadable file of the other scope makes all plugins undecided. When the record already shows the plugin there, the answer is known, so the options stay and nothing is said. The unit rows of this plan and the plan for the secrets file expect the same.
3. **[Rule 3 - Blocking] A helper for the `advisories` member.** `npm run fallow` refused the second commit, because one more condition put `runUninstallOutcome` one point over the limit for cognitive complexity. `optionAdvisories` in `uninstall.ts` holds the condition now, and `prune.ts` uses it too.

The commits change only files of the plan's list. `package-lock.json` showed as modified when the worktree was made. It was put back with `git checkout`, and no commit holds it.

## Questionable decisions

1. **An uninstall in the project scope with a user's `claude-plugins.json` that cannot be read.** The user reads that the options "were kept", with that file named, and not that they "may not have been deleted". The file belongs to the other scope, and it can declare the plugin, so the rule for the other scope decides. The plan's own assumption points to the other sentence. A change is one condition in `judge` and its unit rows.
2. **The same case warns when the plugin never had options.** Nobody can know that while the file cannot be read. The alternative is silence, which can leave values behind unseen. A change is one condition.
3. **The rule is judged before the lock too.** The user sees no `{lock held}` when there is nothing to delete, and no folder is made. The alternative reads the files once, under the lock only, and warns about a held lock for each uninstall. A change removes one call.
4. **A link with no target counts as a file that cannot be read**, also at the extension folder of a scope. The options stay. The alternative takes it as a missing file and deletes. A change is one condition.
5. **An entry that is no object is deleted like any other.** Only a `pluginConfigs` that is no object is refused, as `{unreadable}`. A change is one check.
6. **An empty `pluginConfigs` goes with its last entry.** Claude Code leaves an empty object. From the plan. A change is one line.
7. **A plugin that its own scope records or declares again keeps its options.** D-PO4-06 names the other scope only. This protects a plugin that another process installed at the same moment. From the plan. A change is one condition.
8. **Nothing is said when the options stay for the other scope.** The user can wonder why the entry is still there. The alternative is one more sentence for each such uninstall. From the plan. A change is one sentence and one list in the outcome.
9. **The values of a plugin that `apply` uninstalled stay for good.** A later `uninstall` of that plugin finds no installation, fails as today, and deletes nothing, so the user removes the entry by hand. From the plan. A change needs a new path for a plugin with no record.

## For the next plans

- OPTLIFE-01 stays open. The removal of a marketplace and the secrets file are still to come.
- `deleteSavedOptions` never throws. Call it after the save, with the lock released, and with at least one id. It does no work for an empty list, but callers skip the call.
- `optionDeleteLines` gives an empty list when there is nothing to say. Leave `advisories` out then, or results without options change. `optionAdvisories` in `uninstall.ts` does this, but `uninstall.ts` is a ledger, and no marketplace ledger may import it. `marketplace/remove.ts` needs its own line for it.
- `withOptionDeleteReason` takes a row with the status `uninstalled` only.
- A plugin with saved options in `features/` now gets `advisories` when a project uninstall removes it.
- Two rows with a reason change the summary line to "Some plugin operations need attention."

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four new files exist, and the three commits are ancestors of `HEAD`.
