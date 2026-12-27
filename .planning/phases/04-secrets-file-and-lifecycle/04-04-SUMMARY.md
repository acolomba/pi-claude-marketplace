---
phase: 04-secrets-file-and-lifecycle
plan: 04
subsystem: plugin-options
tags: [userConfig, marketplace-remove, pluginConfigs, notifications]
requires:
  - "deleteSavedOptions, optionDeleteLines, and withOptionDeleteReason of 04-02"
provides:
  - "marketplace remove deletes the saved options of the plugins that it uninstalled"
  - "removalOptionLines: the sentences of a removal"
affects: [secrets file, documentation]
actuals:
  tokens: 13672
  tasks: 2
  commits: 4
plan_head_before: b831551cae81c897145ed0ebadb5c433aba11a8b
plan_head_after: d91364a62f9b47cc30775c17e481fabdc730ade7
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
    - features/marketplace/remove.feature
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/plugin/option-delete.messaging.test.ts
key-decisions:
  - "A partial removal keeps the options of a plugin that the config still declares, and the removal that succeeds later deletes them (D-PO4-06, amended)"
requirements-completed: []
duration: 25min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 04: Marketplace Remove Deletes Saved Options Summary

**`marketplace remove` deletes the `pluginConfigs` entries of the plugins that it uninstalled as the last installation, names those plugins in its result, and warns on the rows of plugins whose options stay or may still be there.**

## Accomplishments

- A named removal calls `deleteSavedOptions` once, after its state is saved, its lock released, and its cleanup done. The call gets the plugins that this removal uninstalled and the plugins whose declarations it took out of the config.
- So a removal that succeeds after a partial one also deletes the options of the plugin that the first one uninstalled.
- The result says "The removal also deleted the saved options of ...", in both scopes. In project scope it adds the step for another project.
- When a file of the other scope cannot be read, or the deletion fails, the row of each such plugin gets the reason and is a warning, and a sentence says what to do. This holds for a clean and for a partial removal. When such a plugin has no row in the result, the marketplace row is the warning.
- A removal that `apply` or a load runs, a refused removal, and a removal whose state could not be saved delete nothing.
- A removal without saved options has the same result as before.

## Task Commits

1. **Task 1: a removed marketplace takes the saved options of its plugins with it** - `98dbe58` (feat)
2. **Task 2: a partial removal, and options that stay or may still be there** - `6059504` (feat)

3. **The amended rule: options that a partial removal kept** - `d91364a` (fix)

The hook was green for each commit at the first try.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| Removing a marketplace deletes the saved options and says so | the result had no `advisories` |
| Removing it from the project scope says that another project needs the options again | the result had no `advisories` |
| Removing it keeps the options of a plugin that the other scope still has | the result had no `advisories` |
| Removing it keeps the options and warns while a config of the project scope cannot be read | severity `info`, not `warning`, and no `summary` |
| Removing it again after a removal that failed in part deletes the options of the plugin that the first removal uninstalled | the second result had no `advisories` |

The step on the result stands before the step on the file, so the first three stopped there and not at the entries.

The unit row on orchestrated mode was seen to fail with the check of the mode taken out of the helper. The change was put back before the commit.

## Checks

- `npm run test:cucumber:profile -- --profile adapter` over `marketplace/remove`, `marketplace/state-lock`, `plugin/apply`, and `workflow/shared-folder-unreadable-record`: 172 scenarios passed.
- `npm run test:coverage:direct --` over both changed sources: exit 0, full coverage.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features`: exit 0. The hook ran them again for the last commit.
- Not run: the `builtin` profile and `npm run check:merge`. They belong to the gates after the merge.

## Deviations from Plan

1. **A partial removal keeps the options of an uninstalled plugin that the config still declares.** The plan says that the options of the uninstalled plugin go. They go only when no config of the scope declares the plugin, because a partial removal writes no config (MR-7) and `deleteSavedOptions` keeps the options of a plugin that its own scope declares. A plugin that the user installed by name is declared, so in practice only the options of dependencies go here. Two unit rows show both cases. The removal that succeeds later deletes the rest, see the settled decision.
2. **The unit row on a failed state save does not prove the place of the call.** The plugins are still recorded then, so `deleteSavedOptions` would keep the options even if the call stood in the `finally`. The row proves the result, and two separate rules protect it.

3. **One more commit after the first report.** The coordinator amended D-PO4-06 and the prohibition of this plan. The commit `d91364a` holds that rule.

The commits change only files of the plan's list. `package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **Settled: options that a partial removal kept.** The first removal uninstalls `alpha`, fails for `beta`, and writes no config, so the options of `alpha` stay for its declaration. The coordinator decided that a removal that succeeds and writes the config also covers each plugin of the marketplace whose declaration it takes out. The keep rules stay: a plugin that the other scope or the other layer still has, and a file that cannot be read, keep the options.
2. **The sentence says "also deleted" and names the plugins.** Claude Code says "also deletes ... where it can" and names none. From the plan. A change is one sentence.
3. **A removal in user scope says that it deleted options, and an uninstall in user scope says nothing.** Both are Claude Code's behavior. From the plan. A change is one condition.
4. **Nothing is said about options that stay for the other scope or for the other layer.** The user can wonder why the entry is still there. `uninstall` does the same. A change is one more sentence.
5. **The mode decides inside the helper.** In orchestrated mode, the helper answers with an outcome that lists nothing, so both results share one path. The alternative is an outcome that can be missing, with a check in each of them. There is no difference for the user.

6. **The marketplace row carries the warning for a plugin with no row.** The user reads "A marketplace operation needs attention." when the options of a plugin that an earlier removal uninstalled stay or may still be there. No reason stands on that row, because a removed marketplace has none. Without it, the sentence would stand under a result that says all is well. A change is one condition.
7. **A declared plugin that was never installed loses its options too.** The amended rule goes by the declaration. A change is one more check of the records.

## For the next plans

- OPTLIFE-01 stays open. The secrets file is still to come. When `deleteSavedOptions` also deletes secrets, the removal follows with no change of its own, but the sentences of `removalOptionLines` and the lines on kept entries name only `pluginConfigs` and `claude-plugins.json`.
- The output catalog and the documents need the new sentence, in both scopes, and a removal row with `{unreadable}` or `{lock held}`.
- `marketplace remove` has its own `optionAdvisories`, because no marketplace ledger may import `uninstall.ts`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The five changed files exist, and the three commits are ancestors of `HEAD`.
