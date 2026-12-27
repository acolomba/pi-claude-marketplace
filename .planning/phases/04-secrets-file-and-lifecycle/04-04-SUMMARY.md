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
  tokens: 9033
  tasks: 2
  commits: 2
plan_head_before: b831551cae81c897145ed0ebadb5c433aba11a8b
plan_head_after: 605950495ef94191053cdcd67d23f8dc0b797324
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
  - "After a partial removal, a plugin that the scope's config still declares keeps its saved options"
requirements-completed: []
duration: 25min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 04: Marketplace Remove Deletes Saved Options Summary

**`marketplace remove` deletes the `pluginConfigs` entries of the plugins that it uninstalled as the last installation, names those plugins in its result, and warns on the rows of plugins whose options stay or may still be there.**

## Accomplishments

- A named removal calls `deleteSavedOptions` once, after its state is saved, its lock released, and its cleanup done. Only the plugins that this removal uninstalled go into the call.
- The result says "The removal also deleted the saved options of ...", in both scopes. In project scope it adds the step for another project.
- When a file of the other scope cannot be read, or the deletion fails, the row of each such plugin gets the reason and is a warning, and a sentence says what to do. This holds for a clean and for a partial removal.
- A removal that `apply` or a load runs, a refused removal, and a removal whose state could not be saved delete nothing.
- A removal without saved options has the same result as before.

## Task Commits

1. **Task 1: a removed marketplace takes the saved options of its plugins with it** - `98dbe58` (feat)
2. **Task 2: a partial removal, and options that stay or may still be there** - `6059504` (feat)

The hook was green for both commits at the first try.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| Removing a marketplace deletes the saved options and says so | the result had no `advisories` |
| Removing it from the project scope says that another project needs the options again | the result had no `advisories` |
| Removing it keeps the options of a plugin that the other scope still has | the result had no `advisories` |
| Removing it keeps the options and warns while a config of the project scope cannot be read | severity `info`, not `warning`, and no `summary` |

The step on the result stands before the step on the file, so the first three stopped there and not at the entries.

The unit row on orchestrated mode was seen to fail with the check of the mode taken out of the helper. The change was put back before the commit.

## Checks

- `npm run test:cucumber:profile -- --profile adapter` over `marketplace/remove`, `marketplace/state-lock`, and `plugin/apply`: 161 scenarios passed.
- `npm run test:coverage:direct --` over both changed sources: exit 0, full coverage.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features`: exit 0.
- Not run: the `builtin` profile and `npm run check:merge`. They belong to the gates after the merge.

## Deviations from Plan

1. **A partial removal keeps the options of an uninstalled plugin that the config still declares.** The plan says that the options of the uninstalled plugin go. They go only when no config of the scope declares the plugin, because a partial removal writes no config (MR-7) and `deleteSavedOptions` keeps the options of a plugin that its own scope declares. A plugin that the user installed by name is declared, so in practice only the options of dependencies go here. Two unit rows show both cases. See the first questionable decision.
2. **The unit row on a failed state save does not prove the place of the call.** The plugins are still recorded then, so `deleteSavedOptions` would keep the options even if the call stood in the `finally`. The row proves the result, and two separate rules protect it.

The commits change only files of the plan's list. `package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **After a partial removal, the options of an uninstalled plugin can stay for good.** The first removal uninstalls `alpha`, fails for `beta`, and keeps the options of `alpha`, because the config still declares it. The second removal succeeds and takes `alpha` out of the config, but it did not uninstall `alpha`, so its options stay, and nothing says so. A run of this case confirmed it. I kept it, because `apply` between the two removals installs `alpha` again, and because no removal may delete the options of a plugin that it did not uninstall. The alternatives: do not count the scope's own declarations after a removal, or let a full removal also delete the options of the plugins whose declarations it sweeps. Each is a small change in `judge` or in `remove.ts` with its unit rows. The second one amends the prohibition of this plan. With the secrets file, the same path leaves a secret behind, so this is worth a decision before the phase ends.
2. **The sentence says "also deleted" and names the plugins.** Claude Code says "also deletes ... where it can" and names none. From the plan. A change is one sentence.
3. **A removal in user scope says that it deleted options, and an uninstall in user scope says nothing.** Both are Claude Code's behavior. From the plan. A change is one condition.
4. **Nothing is said about options that stay for the other scope or for the other layer.** The user can wonder why the entry is still there. `uninstall` does the same. A change is one more sentence.
5. **The mode decides inside the helper.** In orchestrated mode, the helper answers with an outcome that lists nothing, so both results share one path. The alternative is an outcome that can be missing, with a check in each of them. There is no difference for the user.

## For the next plans

- OPTLIFE-01 stays open. The secrets file is still to come. When `deleteSavedOptions` also deletes secrets, the removal follows with no change of its own, but the sentences of `removalOptionLines` and the lines on kept entries name only `pluginConfigs` and `claude-plugins.json`.
- The output catalog and the documents need the new sentence, in both scopes, and a removal row with `{unreadable}` or `{lock held}`.
- `marketplace remove` has its own `optionAdvisories`, because no marketplace ledger may import `uninstall.ts`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The five changed files exist, and both commits are ancestors of `HEAD`.
