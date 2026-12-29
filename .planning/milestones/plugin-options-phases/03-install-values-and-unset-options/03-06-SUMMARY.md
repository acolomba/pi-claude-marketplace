---
phase: 03-install-values-and-unset-options
plan: 06
subsystem: plugin-options
tags: [userConfig, configure, completion, terminal-menu, scope-roots]
requires:
  - "domain/user-config.ts: unsavableOptionsOf, the one rule for a key that configure cannot save"
  - "orchestrators/plugin/option-list.ts: the list that configure prints for a line with only a plugin"
provides:
  - "orchestrators/edge-deps.ts: configurableOptions of LocationsResolverLike, and the type ConfigurableKeys"
  - "edge/completions/data.ts: getOptionKeyCompletions"
  - "edge/completions/provider.ts: the completion branch of configure"
affects: [configure, tab completion, documentation]
actuals:
  tokens: 12143
  tasks: 2
  commits: 2
plan_head_before: 2311677d25968985dec9a21df14e49ae0e00f514
plan_head_after: 7ce1f12a0bed8b422bbed4e14eda8a05449e9015
tech-stack:
  added: []
  patterns:
    - "A completion of a line that can hold typed values keeps the text before the cursor's word byte for byte"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - extensions/pi-claude-marketplace/edge/completions/data.ts
    - test/orchestrators/edge-deps.test.ts
    - test/edge/completions/provider.test.ts
    - test/edge/completions/data.test.ts
    - test/architecture/flag-catalog-drift.test.ts
    - features/plugin/command-completion.feature
key-decisions:
  - "Completion offers no key that is sensitive in the record of either scope, because configure refuses such a pair"
  - "Completion leaves out a plugin whose recorded options do not parse"
requirements-completed: []
duration: 26min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 06: Completion of configure Summary

**Tab after `/claude:plugin configure` offers the installed plugins that declare options, then their keys as `KEY=` without the keys that stand on the line, and it keeps every typed value as it is. Enter after the plugin shows its options.**

## Performance

- **Duration:** about 26 minutes, from the setup of the worktree to the commit of this summary
- **Completed:** 2026-12-27
- **Tasks:** 2, in 2 commits
- **Files:** 8, all in the plan's `files_modified`

## Accomplishments

- A user completes the plugin and then each key, and types only the values (D-PO3-07).
- A sensitive key is in no completion item, also when only one of two scopes declares it as sensitive (T-03-21).
- A quoted value with two spaces stays as typed (T-03-20).
- Enter after `configure <plugin>@<marketplace>` runs the line (D-CMR-01).
- Completion reads the install records only. It reads no saved value, no catalog, and no network.

## Task Commits

1. **Task 1: Plugins with options, then their keys** - `4277297` (feat)
2. **Task 2: The typed text stays, and Enter lists the options** - `7ce1f12` (feat)

## Names for the next plans

```ts
// orchestrators/edge-deps.ts
type ConfigurableKeys = ReadonlyMap<string, boolean>; // key -> whether configure can save it, in declaration order
configurableOptions(scope: Scope): Promise<ReadonlyMap<string, ConfigurableKeys>>; // by "<plugin>@<marketplace>"

// edge/completions/data.ts
getOptionKeyCompletions(ref, currentPrefix, typedKeys: ReadonlySet<string>, resolver): Promise<AutocompleteItem[]>;
```

- For 03-07: no document names this completion yet. The PRD rows TC-6 and TC-10 do not name `configure`. Completion offers only its plugins that declare options, not every installed plugin.
- For Phase 4: when `unsavableOptionsOf` stops naming a sensitive key, completion offers it with no change here. The completed line is visible text, so Phase 4 must decide whether a secret may be typed there at all.
- The branch of `configure` stands before the flag branches in `getArgumentCompletions`. A quoted value can hold `--scope`, and the flag branches would complete it.

## How the scenarios failed before the code

- "Tab offers only the installed plugins with options after configure": the menu was `demo@fixtures`, `other@fixtures`, and the line stayed `/claude:plugin configure`.
- "Tab offers the option keys of a plugin and leaves out sensitive ones": no menu of keys. Pi completed a file name, and the line was `/claude:plugin configure demo@fixtures .pi/`.
- "Enter after the plugin of configure lists its options": the wait for `Options for demo@fixtures:` timed out after 20 seconds, because the line only waited.
- "Tab leaves out a key that stands on the line and keeps the typed value": the menu was `mode=`, `model=`.

## Checks

| Check | Result |
| ----- | ------ |
| `command-completion.feature` and `configure.feature`, profile `adapter` | 55 scenarios passed |
| Direct coverage of the 3 changed source files | complete |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| `npm run lint -- --concurrency 1`, once with a cold cache during Task 1 | exit 0 |
| Commit hook with `check:commit` | green for both commits |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] A key that is sensitive in one scope only**
- **Found during:** Task 1
- **Issue:** The plan's `configurableOptions` gives only the keys that can be saved. When the project's record declares a key as sensitive and the user's record does not, the union of both offers it. `configure` checks a pair against both records and refuses it, so completion would lead the user to type a secret into the line.
- **Fix:** The method gives every key with whether `configure` can save it, so the return type is `ReadonlyMap<string, ConfigurableKeys>` in place of a list. The merge offers a key only when each record that declares it allows it. A unit row covers both orders of the scopes.
- **Commit:** `4277297`

### Differences from the plan's text

- Both scenarios of Task 1 and the new one of Task 2 press Escape before Tab. The menu opens while the text is typed, and Tab then inserts its first row. Without Escape, the first scenario passed before the code.
- `configure --scope ` offered `user` and `project` before. It now offers nothing, because `configure` refuses the flag (D-PO3-07).
- The code has no separate check for a word that holds `=` or an open quote: a key holds no `=` and no quote, so nothing matches. Unit rows cover both cases.

## Questionable decisions

1. **A plugin whose options are all sensitive is offered after `configure`, and no key follows it.** The user sees the plugin in the menu. Why: the list is of use for it. Alternative: leave it out until secrets can be saved. Cost: one condition.
2. **A plugin in both scopes gets the keys of both records, the project's first.** Why: `configure` accepts a key that one of the records declares. Alternative: the keys of one scope. Cost: small.
3. **A plugin whose recorded options do not parse is not offered.** Why: it has no known key, `configure` refuses it as unreadable, and the load already warns about it. Alternative: offer it, so that Enter shows the reason. Cost: one condition.
4. **A word that names a key without `=` hides that key too.** With `configure demo@fixtures mode `, the menu leaves out `mode=`. Why: the key stands on the line, and the line is refused in each case. Alternative: count only words with `=`. Cost: one condition.
5. **After a trailing space the menu of keys opens, and Enter there inserts the first key.** A user who types a space after the plugin and presses Enter gets `url=` and not the list. Why: this is the rule of TC-10 for a typed space, and it holds for `autoapply` and the others. Alternative: an exception for `configure`. Cost: one condition in `runsAsTyped`, and a change of TC-10.
6. **Tab at a value can still offer file names.** That is Pi's own completion for a forced request, as before. Why: it helps with an option of the type `file` or `directory`. It changes only the path under the cursor. Alternative: suppress it for `configure`. Cost: a branch in `terminal-menu.ts`.
7. **Completion offers no choice and no `true` or `false` after `KEY=`.** Why: 03-CONTEXT.md defers the completion of choices. Cost: a new member of the resolver and a branch.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations of the plan are in place. T-03-20: each item is the typed text up to the cursor's word, byte for byte, and then the word; a scenario and unit rows have two spaces inside a quoted value. T-03-21: a sensitive key is in no item, for one scope and for two. T-03-SC: no package was installed.

## Self-Check: PASSED

- `4277297` and `7ce1f12` are ancestors of HEAD, and they change only the 8 files of the plan's list.
- `edge/completions/` imports nothing from `domain/`, `persistence/`, or `transaction/`. Its one new import is `edge/args.ts`.
