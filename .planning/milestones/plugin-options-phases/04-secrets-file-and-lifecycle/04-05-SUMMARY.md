---
phase: 04-secrets-file-and-lifecycle
plan: 05
subsystem: plugin-options
tags: [userConfig, sensitive, secrets, notifications, load-warnings, info, configure]
requires:
  - "loadSecretsFile and the refusal of the cause store, from plan 04-03"
  - "The reason `secret` of a held-back server, from plan 04-01"
provides:
  - "OPTION_STORE_FILES, OptionStoreFile, and correctSavedOptions(file) in shared/option-remedies.ts"
  - "The member file of a refusal with the cause store, and of an option state unreadable"
  - "One sentence and one way out for each file that cannot be read, in the load warning, in info, and in the option list"
affects: [04-07, 04-08, 04-09]
actuals:
  tokens: 18783
  tasks: 2
  commits: 2
plan_head_before: e940102f3261f31e11b3b3f3870029fbd2ee33ee
plan_head_after: 9e65515e028b838eb0bc6d363adf179c5390f98f
tech-stack:
  added: []
  patterns:
    - "A refusal carries the file that is at fault, so no text guesses it from the reason"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/option-remedies.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/domain/option-state.ts
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - features/plugin/options.feature
    - features/plugin/configure.feature
    - features/hook/options.feature
    - docs/output-catalog.md
key-decisions:
  - "A refusal of the cause store names its file, and every text about it takes the file from there"
requirements-completed: []
duration: 40min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 05: Texts Name the File at Fault Summary

**A load, `info`, and the option list now name `claude-plugins.secrets.json` when that file cannot be read, with one sentence and one way out for each file that is at fault.**

## Accomplishments

- `correctSavedOptions(file)` takes the place of the constant `CORRECT_SAVED_OPTIONS`, which named `claude-plugins.json` for both files.
- The warning row of a load names each file that cannot be read with the options that wait for it, then each saved value that does not fit, and then the ways out in the same order. `claude-plugins.json` comes before the secrets file.
- The note of `info` has the same sentences. Its options, and those of `configure <plugin>`, show a sensitive option as set, not set, not usable, or with the reason why the secrets cannot be read.
- The end of the option list names each file that an option waits for, once.
- A plugin without a sensitive option gets no row for a broken secrets file, and only the hooks that need a sensitive option wait.
- The JSON output and its schema did not change.

## Task Commits

1. **Task 1: a load names the file that the user must correct** - `dbfa05e` (feat)
2. **Task 2: the option list and info show the state of a sensitive option** - `9e65515` (feat)

The hook was green for both commits at the first try.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| `plugin/options.feature`, "Every reload warns about secrets that cannot be read and names the file to correct", all three rows | the second cause line was "Correct the user's claude-plugins.json, and then run /reload." |
| `plugin/options.feature`, "A reload names both files while neither can be read" | the chain had one sentence for all keys and one way out, both for `claude-plugins.json` |
| `plugin/configure.feature`, "The option list says that the secrets cannot be read" | the last line was "Correct the user's claude-plugins.json, and then run /reload." |

Guards, and one scenario more, each seen to fail with its rule switched off once. Every such change was put back before the commit.

| Scenario | Rule switched off | How it failed |
|----------|-------------------|---------------|
| `hook/options.feature`, "Only the hooks that need a sensitive option wait while the secrets file cannot be read" | `resolveInto` refused every option while the secrets file cannot be read | the row said "The saved values of token, mode cannot be read" and not "token". The steps on the hooks' runs did not get their turn |
| `plugin/options.feature`, "Info shows the state of a sensitive option and never its value" | `isSaved`, which `standingOf` asks, read only `claude-plugins.json` | `token` and `pin` were both `not-set` and not `set` and `not-usable` |
| `plugin/options.feature`, "Info names the file that cannot be read and each value of the other file that does not fit" | `refusalSentences` left out the values while a file cannot be read, as before this plan | the sentence about `count` was missing |
| unit row "no row and no debug line repeats a piece of a broken secrets file" | the reader of the secrets file wrote the error that it caught | the debug line held "Unexpected token 'd'" with the start of the dummy secret |

## No text holds a piece of the secrets file

The broken file of the tests holds `dummy-value-7` without quotes, because the message of `JSON.parse` repeats such a text.

- **JSON:** the reload scenarios compare the whole cause chain, and the `info` scenarios look for the dummy value in every result.
- **Terminal:** the scenario of the option list compares the whole text.
- **Debug log:** the unit row above reads the file with the real reader and the debug log on, and looks at the rows and at every debug line.

## Checks

| Check | Result |
|-------|--------|
| adapter profile: `plugin/options`, `plugin/configure` | 80 scenarios passed |
| adapter profile: `hook/options`, `skill/options` | 46 scenarios passed |
| adapter profile: `slash-command/options` | 6 scenarios passed |
| builtin profile: `plugin/options`, `mcp-server/saved-options` | 21 scenarios passed |
| `npm run test:coverage:direct --` over the nine changed sources | no shortfall |
| `test/architecture/**/*.test.ts` | 1128 passed |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| Commit hook `npm run check:commit`, both commits | passed |

The feature files ran at most two at a time, so the closing run is split. Not run: `npm run check:merge` and `npm run check`, which belong to the gates after the merge.

## Deviations from Plan

1. **`option-remedies.ts` also exports the list `OPTION_STORE_FILES`.** The row and the option list both name the files in one order, and the type comes from the list. The plan had the type alone.
2. **One scenario more in `features/plugin/options.feature`.** "Info names the file that cannot be read and each value of the other file that does not fit" shows the fourth state of a sensitive option in `info`, which no scenario of the plan did. So that file has four new scenarios and not three.
3. **The hook scenario is not a pure guard.** It also compares the warning row of the reload, and the way out in that row was wrong before Task 1. The rule on the hooks held before.
4. **`test/domain/option-values.test.ts` changed, and it is not in the plan's list.** It proves for the compiler that a refusal of the cause `store` names its file. No file of plan 04-06 changed.
5. **The two catalog counts rose by one, and the pinned byte count by 300**, for the new block. `test/architecture/catalog-uat/catalog-contract.test.ts` holds both.

`package-lock.json` showed as modified when the worktree was made. It was put back with `git checkout`, and no commit holds it.

## Questionable decisions

1. **A row about a file that cannot be read also names the values that do not fit.** From the plan. The user sees every fault at once. Before, one file held every value, so there was nothing else to name. The alternative names the file first and the values after the next reload. A change is one condition in `refusalSentences` and one in `optionFaultOf`.
2. **Such a row can name `configure` as a way out while a file cannot be read.** It is the way out of the value, and it stands after the line on the file. `configure` can refuse until the user corrected the file, so the order matters. The alternative leaves the line out until the file can be read. A change is one condition in `optionFaultOf`.
3. **The option list does not name `configure` while the secrets file cannot be read, also when the plugin has other options.** From the plan, because a save is refused then (D-PO4-01). The alternative names it after the file. A change is one line in `pluginOptionStep`.
4. **With two files at fault, the end of the option list has two lines with no empty line between them.** The plan shows the text for one file only. The alternative is an empty line between them, as between the lists. A change is one separator.
5. **The JSON output has no field for the file.** From the plan. The reason names it as text. The alternative is a public field, which touches the schema and `docs/json-output.md`.

## For the next plans

- `RefusedOption` is a union now. Its arm `store` has `file`, and the arms `value` and `length` have none.
- A value in the secrets file that does not fit still gets the way out "Remove ... from the entry ... in the user's claude-plugins.json". Plan 04-08 corrects it. It needs to know the file of a refusal with the cause `value`, which the union does not carry yet.
- `pluginOptionStep` still leaves out the command for a plugin with only sensitive options, and the catalog says so. Plan 04-07 or 04-08 changes both when `configure` can save a secret.
- The three catalog tests count 395 blocks, 414 presentations, and 76,656 bytes now. A neighbor plan that adds a block has to add to these numbers in the merge.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-04-13 and T-04-14 have their mitigations: the fixed reasons with the checks above, and the unit rows for each file alone, for both, and for a file together with values that do not fit.

## Self-Check: PASSED

Both commits are ancestors of `HEAD`, every changed file exists, and the closing checks ran on the committed tree.
