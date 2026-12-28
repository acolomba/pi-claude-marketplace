---
phase: 03-install-values-and-unset-options
plan: 05
subsystem: plugin-options
tags: [userConfig, info, option-values, json-output, output-catalog]
requires:
  - "domain/option-state.ts: optionStatesOf"
  - "shared/notification-grammar.ts: optionWords"
  - "shared/notification-types.ts: PluginOptionState"
  - "persistence/saved-options.ts: readSavedOptions"
provides:
  - "shared/notification-types.ts: PluginInfoRowBase.options"
  - "The JSON field options of an info row, with the objects of the option list"
  - "The line options: of info, after dependencies: and before the first note:"
  - "orchestrators/plugin/info.ts: createGetPluginInfo takes readSaved, which it calls once for each command"
affects: [info, json output, documentation]
actuals:
  tokens: 27259
  tasks: 2
  commits: 2
plan_head_before: 2311677d25968985dec9a21df14e49ae0e00f514
plan_head_after: 1a565abed2573041ef2a1b9ee4712b0e0f8b9f6f
tech-stack:
  added: []
  patterns:
    - "The builders of a row that is not installed carry the declared options beside the row, and one consumer adds the states"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
    - features/plugin/options.feature
key-decisions:
  - "An option whose saved values cannot be read shows the reason in its brackets, as in the list of configure"
  - "info reads the saved values once for each command, before it builds a block"
requirements-completed: []
duration: 40min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 05: The options of info Summary

**`/claude:plugin info` shows on one `options:` line, and in the new JSON field `options`, which options a plugin has and which of them are set, before and after the install, in the words of the list of `configure`.**

## Performance

- **Duration:** about 40 minutes
- **Completed:** 2026-12-27
- **Tasks:** 2, in 2 commits
- **Files:** the 18 files of the plan's `files_modified`, and no other

## Accomplishments

- An installed plugin shows the options of its record. A disabled one, one that its marketplace no longer lists, and one with different options in two scopes do too (D-PO3-06).
- A plugin that is not installed shows the options that its files declare. A value that the user saved before counts.
- The note on unset required options is gone, with `unsetOptionNotes`. The notes on refused values stay (D-PO1-08).
- A plugin without options, one whose files are not read, and a record whose options do not parse have the output of before.

## Task Commits

1. **Task 1: The options of an installed plugin** - `710617c` (feat)
2. **Task 2: The options of a plugin that is not installed** - `1a565ab` (feat)

## Names for the next plans

- `PluginInfoRowBase.options` holds `PluginOptionState` objects. The schema has one constant for such an object, `PLUGIN_OPTION` in `shared/notification-wire.ts`. The list and `info` both use it.
- `optionWords` in `shared/notification-grammar.ts` gives the words of both texts.
- For 03-07: `docs/env-vars.md` and the other documents do not name the `options:` line yet. The output catalog and `docs/json-output.md` do.
- For Phase 4: `info` gets every state from `optionStatesOf`, so a change of `standingOf` for secrets reaches it without a change in `info.ts`.
- The catalog has 394 states and 76,356 pinned bytes.

## How the scenarios failed before the code

Task 1:

- "Info names each refused option of a plugin (D-PO1-08)": the field `plugin options` was missing.
- "Info shows an option with a saved value as set (D-PO3-06)": the field `plugin options` was missing.
- "Info in pi's terminal shows the options on one line (D-PO3-06)": the text had `note: required option "token" has no default, so it is not set` in place of the `options:` line.

Task 2:

- "Info shows the options of a plugin that is not installed (D-PO3-06)": the field was missing, and the row had the old note.
- "Info of a plugin that is not installed counts a value that the user saved before (D-PO3-06)": the same. The old note called the option not set although it had a saved value.

The two guards were seen to fail with the rule for an empty list switched off once:

- "Info of a plugin without options has no options line (D-PO3-06)": the text had an empty `options:` line.
- "Info shows a plugin whose recorded options do not parse as unreadable (D-PG10-25)": the result had an empty field `plugin options`.

## Checks

| Check | Result |
| ----- | ------ |
| `options`, `info`, `configure`, `shared-scope-roots`, and `reinstall` features, profile `adapter` | 155 scenarios passed |
| `options.feature`, profile `builtin` | 4 scenarios passed |
| The scenarios on `info` in `features/skill/hooks.feature` | 2 passed |
| Direct coverage of the changed source files | complete |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| `npm run schema:generate` after the last commit | no change |
| Commit hook with `check:commit` | green for each of the 2 commits |

The first try of the second commit failed on one missing blank line in a test. No commit was made then.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A fourth scenario held the old note**
- **Found during:** Task 1
- **Issue:** "A plugin that an earlier release recorded as partial for an unset option shows as fully installed (D-PO3-01)" compares an `info` result with the note. The plan does not name it.
- **Fix:** It has the field `plugin options` in place of the note, in the commit that changes the result.
- **Commit:** `710617c`

**2. [Rule 1 - Bug] A second pinned count**
- **Found during:** Task 1
- **Issue:** `catalog-wire.test.ts` also pins the number of presented messages, 412.
- **Fix:** It is 413.
- **Commit:** `710617c`

### Differences from the plan's text

- `composeResolvedComponents` gives the options that the files declare, and `withDeclaredOptions` adds the states at the one consumer of the rows that are not installed. The plan puts `optionStatesOf` into `composeResolvedComponents`. That needs one more parameter in nine functions, and two of them have seven parameters, the limit of ESLint.
- `createGetPluginInfo` has a fifth parameter, `readSaved`, with the real reader as its default. The unit row "one run reads the saved values once" needs it. `relateWorkflowDirs` has the same form.
- The commit of Task 1 held one more unit test, on the note for one option of a plugin that is not installed, because that note still existed. Task 2 removed the test with the note.

## Questionable decisions

1. **When the saved values cannot be read, each option shows the whole reason in its brackets.**
   - What the user sees: the reason once for each option on the `options:` line, and once more in the note. For a plugin with many options, the line is long.
   - Why: D-PO3-06 asks for the words of the list, and the list shows the reason in place of the state (D-PO3-05).
   - Alternative: the word `unreadable` on the line, with the reason only in the note. Cost to change: one text in `appendOptionsLine`, two unit tests, and one sentence of the output catalog.
2. **A saved value that does not fit gives no reason in the text while the plugin is not installed.**
   - What the user sees: `not usable`. The JSON field holds the reason.
   - Why: the plan says so. The note of D-PO1-08 belongs to an installation record.
   - Alternative: the same note for a plugin that is not installed. Cost to change: small, one call.
3. **A record whose options do not parse gets no field, and no text says that the options are missing.**
   - What the user sees: the reason `{unreadable}` on the row, as before.
   - Why: nobody can list options that do not parse, and the load names the fault and the way out (D-PG10-25).
   - Alternative: a note with the same text as the load. Cost to change: one text and one scenario.
4. **All options stand on one line that does not wrap.**
   - What the user sees: a long line for a plugin with many options.
   - Why: skills and commands have the same form, and D-PO3-06 asks for one line.
   - Alternative: one line for each option, as in the list. Cost to change: the text and the catalog states.
5. **The JSON field is `options`, with the objects of the list.**
   - What the user sees: a script reads one form for both commands.
   - Why: the plan names it so. Cost to change: high after a release, because scripts read it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigation of T-03-26 is in place. The row takes the objects of `optionStatesOf`, a type test and two schema tests show that an option of an info row has no member for a value or a default, and two scenarios check that no result contains the saved value.

## Self-Check: PASSED

- `710617c` and `1a565ab` are ancestors of HEAD.
- `info.ts` contains `optionStatesOf`, `docs/output-catalog.md` contains `installed-with-options`, and `options.feature` contains `D-PO3-06`.
- No file under `extensions`, `test`, `features`, or `docs` holds the old note.
