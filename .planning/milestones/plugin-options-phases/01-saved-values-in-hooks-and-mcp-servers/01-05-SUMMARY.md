---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 05
subsystem: orchestrators
tags: [configure, user-config, scopes, tab-completion, config-write-back]

requires:
  - "01-01: the store in pluginConfigs, the option rules, and readSavedOptions"
  - "01-04: the configure command, its rows, and the locked write of one config setting"
provides:
  - "configure judges each value against every installed version of the plugin and shows one row for each scope"
  - "configure of a disabled plugin saves the value and asks for no reload"
  - "configure names the member of claude-plugins.json that cannot be read, before it judges a pair"
  - "savedOptionsIn(config): the saved values in a config that is loaded already"
  - "Tab completion of the plugin of configure, and a required argument count for each verb in runsAsTyped"
  - "The step 'the {string} file of the {word} scope holds this {string} member:'"
affects: [load rows, option list, option keys in tab completion, uninstall of saved values]

actuals:
  tokens: 15900
  tasks: 3
  commits: 3
plan_head_before: e8973464b83d7b5cf7ec05b096b06561a67ef928
plan_head_after: d2a25b8af1f08d6afa63833addee7c0511282d62

tech-stack:
  added: []
  patterns:
    - "A check and the write that follows it use one loaded config"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/persistence/saved-options.ts
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - extensions/pi-claude-marketplace/edge/completions/data.ts
    - features/plugin/configure.feature
    - features/plugin/configuration.feature
    - features/plugin/command-completion.feature
    - features/plugin/shared-scope-roots.feature
    - features/step_definitions/config.steps.ts

key-decisions:
  - "The saved JSON type is that of the first record that declares the key, the user scope's first, unless that value does not fit the other record; then the typed text is saved"
  - "A refused pair gives one failed row, in the first scope whose record refuses it"
  - "Unreadable saved values are reported before unreadable record options and before the pairs"

patterns-established:
  - "runsAsTyped reads REQUIRED_ARG_COUNTS, the number of arguments that a verb needs"

requirements-completed: [OPTCMD-03, OPTST-05, OPTST-03]

coverage:
  - id: D1
    description: "A plugin in both scopes gets one value and one row for each scope, and a value that one version refuses saves nothing"
    requirement: "OPTCMD-03"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure shows one row for each scope that has the plugin (D-PO1-07)"
        status: pass
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure refuses a value that one of two installed versions does not accept (D-PO1-07)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A disabled plugin takes values and its row has no reload line"
    requirement: "OPTCMD-03"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure of a disabled plugin saves the value and asks for no reload (D-PO1-07)"
        status: pass
    human_judgment: false
  - id: D3
    description: "configure changes no file while the saved values cannot be read, and names the member"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure changes no file while the saved values cannot be read (D-PO1-07)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/configure.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "No other command drops a saved option value"
    requirement: "OPTST-03"
    verification:
      - kind: e2e
        ref: "features/plugin/configuration.feature#A command that writes the user's config keeps the saved options in it (D-PO1-01)"
        status: pass
      - kind: e2e
        ref: "features/plugin/configuration.feature#Apply keeps the saved options in the user's config (D-PO1-01)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Tab inserts the plugin of configure, and Enter after the plugin alone runs nothing"
    requirement: "OPTCMD-03"
    verification:
      - kind: e2e
        ref: "features/plugin/command-completion.feature#Enter after the plugin of configure does not run the command (D-PO1-07)"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 05: configure in both scopes Summary

**`configure` judges each value against the user's and the project's version of a plugin, saves it for both or for neither, and refuses while the saved values cannot be read. Tab completion offers the installed plugins.**

## Performance

- **Duration:** about 45 min
- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 15, this file not counted

## Accomplishments

- A plugin that both scopes hold gets one saved value and one `(configured)` row for each scope. When one version refuses the value, nothing is saved, and the row stands in the scope of that version.
- A disabled plugin gets its row with no `/reload` line. With one enabled and one disabled installation, the line is there.
- When `pluginConfigs`, the entry of the plugin, or its `options` is no object, the command names that member and leaves the file byte for byte. The check reads the same loaded config that the write changes.
- Tab after `configure` offers the installed plugins of both scopes. Enter after the plugin alone leaves the line in the editor.
- Scenarios pin that the other commands keep `pluginConfigs`, with an undeclared key and the entry of another plugin in it.

## Task Commits

1. **Task 1: one value for both scopes** - `9261df7` (feat)
2. **Task 2: saved values that cannot be read** - `b33fedd` (feat)
3. **Task 3: completion and the guards** - `d2a25b8` (feat)

Each commit passed the hook with `npm run check:commit`. The environment sets `SKIP=trufflehog`, so the hook left out its TruffleHog step. Nothing of this plan is held.

## Checks

| Check | Result |
| ----- | ------ |
| The three scenarios of task 1 before the code | all failed: one row, no refusal, a reload line |
| The outline of task 2 before the code | all three rows failed: `{invalid options}` in place of `{unreadable}` |
| The two completion scenarios before the code | both failed |
| `configure.feature` (adapter), after task 2 | passed, 24 scenarios |
| `command-completion`, `configuration`, `shared-scope-roots`, `hook/options`, `autoapply` (adapter), after the last code change | passed, 127 scenarios |
| Unit tests and direct coverage of the five changed source modules | passed, full coverage |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| Held patches 1 and 2 of plan 04 applied for a moment: `tsc` and `npm run test:unpaired` | passed; the patches are out again |
| `npm run check`, `npm run check:merge`, the `builtin` profile | not run, as the plan leaves them to the phase |

**Guards.** These passed before their code, as the plan says: "Configure saves an option although another saved value does not fit", the outline and the `apply` scenario in `configuration.feature`, and the new row in `shared-scope-roots.feature`. To see that the outline can fail, the writer was changed for one run so that it dropped `pluginConfigs` after the setup. The rows of nine commands failed. `reset` and `apply` passed, because neither writes the config in these scenarios. So these two show only that the member is still there after the command.

## Deviations from Plan

**1. The outline of task 2 types a value that does not fit.** The plan expects the writer's error to name no member. It does name it since plan 04, so an outline with a fitting value passed before the change. The outline now types `mode=slow count=9`, which failed before, because the pairs were judged first. The unit test covers each member with a fitting and with a refused value.

**2. `apply` has a scenario of its own.** `apply` needs a plugin that the config declares and no record holds. In the shared setup of the outline, that would give every other row a pending change.

**3. The outline runs the command as setup and then reloads pi.** The results of the commands differ in every field. The setup step already fails on any result that is no `info`, and the reload adds that a load keeps the member too.

**4. Two rows of `configure` have no tally.** The plan says to use the form for several rows. That form adds a tally line, and the catalog's text has none, so the command always uses the form for one operation.

**5. `configuredRow` got a fourth parameter with a default** (`needsReload = true`), so the held catalog fixture compiles as it is.

## Issues Encountered

None.

## Questionable decisions

- **Two records declare one key with two types.** The first record that declares the key gives the JSON type, the user scope's first, as the plan says. One addition: when that JSON value does not fit the other record, the typed text is saved. Example: `1` for a boolean in the user scope and a number in the project would be saved as `true`, which the project's version refuses at the next load. It is saved as `"1"`, which fits both. Alternative: refuse the call. Cost to change: one function.
- **The scope of a refused row.** It is the first scope whose record refuses a pair, the user scope first. An undeclared key counts as refused by each record. Alternative: always the user scope. Cost to change: small, with one scenario.
- **Two versions with two different limits give two lines for one key**, and the lines do not say which version each one is about. Alternative: name the scope in the line. Cost to change: a new sentence and its catalog text.
- **The known keys of a refusal** are those of the user scope's record and then the ones that only the project's record has. Claude Code gives no order for two versions. Cost to change: one line.
- **A project `state.json` that cannot be read now also stops `configure` for a plugin of the user scope**, with an `{unreadable}` row in the user scope. Without the project's record, the command cannot know whether the value fits there. Alternative: judge the user's record only. Cost to change: small.
- **Unreadable saved values come before a record whose options do not parse.** When both are true, the row names the config file. Cost to change: the order of two checks.
- **After `configure <plugin> --scope `, completion still offers `user` and `project`**, as it does for `browse` and `reload`. The flag itself is not offered, and the command refuses it. Cost to change: one condition for all verbs without flags.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-17 is mitigated: the store is judged and written from one loaded config under the user scope's lock, and scenarios and unit tests compare the bytes. A config file that is a link with no target is refused by the write's own path check and stays a link. T-01-18 is accepted as the plan says.

## Next Phase Readiness

- `savedOptionsIn(config)` in `persistence/saved-options.ts` judges a loaded config. `readSavedOptions(user)` reads the file and uses it.
- `installedPlugins` in `orchestrators/plugin/configure.ts` gives the records of both scopes, the user's first. A `configured` row is built at the end of `saveOptions`, which is the place for a warning or a notice after the write.
- `REQUIRED_ARG_COUNTS` in `edge/completions/provider.ts` holds `["configure", 2]`. When `configure` with no pair lists the options, the count becomes 1.
- Completion offers nothing after the plugin of `configure`. Option keys would go there.

---

_Completed: 2026-12-26_

## Self-Check: PASSED

The three commits are on the branch, and each file under `key-files` exists.
