---
phase: 03-install-values-and-unset-options
plan: 02
subsystem: plugin-options
tags: [userConfig, install, configure, option-values, usage-errors, completion, json-output]
requires:
  - "domain/option-state.ts: unsetOptionsOf"
  - "orchestrators/plugin/install.messaging.ts: unsetOptionsLine"
  - "orchestrators/reconcile/config-setting.ts: writeConfigUnderLock"
provides:
  - "orchestrators/plugin/option-save.ts: savePluginOptions, the one judge and writer of typed option values"
  - "edge/handlers/plugin/option-pairs.ts: takeConfigPairs, the one reader of an install line with pairs"
  - "edge/flag-catalog.ts: CONFIG_FLAG and isConfigFlag"
  - "edge/router.ts: every command but install and configure gets its line only up to --config"
  - "orchestrators/plugin/install-flow-results.ts: reportInstallOptions and reportCaughtInstallOptions"
  - "orchestrators/plugin/install.messaging.ts: configSaveLines, configSaveReason, withConfigSaveReason"
affects: [install, configure, tab completion, usage errors of all commands, documentation]
actuals:
  tokens: 80600
  tasks: 3
  commits: 4
plan_head_before: 6de2b62cb87037b8550ff6284bfd5eb32c841d4f
plan_head_after: 62e31466f12b57704a6ef69014436c190e964507
tech-stack:
  added: []
  patterns:
    - "A typed pair leaves the line before any shared parser reads it, and a wrong line gets a fixed sentence"
    - "The router ends a line at --config for a command that does not take it, so no text of that command can show the value"
    - "The save runs after the lock of the install is released, so no scope lock is taken inside another"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts
    - test/orchestrators/plugin/option-save.test.ts
    - test/edge/handlers/plugin/option-pairs.test.ts
    - features/plugin/install-options.feature
  modified:
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - "The record of an installed plugin is read before the save and not after it, because the save does not change the record"
  - "A write that did not run, a missing base config included, gives the row the reason unreadable"
requirements-completed: []
duration: 75min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 02: Option values at the install Summary

**`install --config KEY=VALUE` saves the values after the install through the same judge as `configure`, a refused pair saves nothing and turns the row into a warning with one line for each cause, and no command repeats what stands after `--config`.**

## Performance

- **Duration:** about 75 minutes
- **Completed:** 2026-12-27
- **Tasks:** 3, in 4 commits
- **Files:** all of the plan's `files_modified`, and one more (see Deviations)

## Accomplishments

- One reload after `install demo@fixtures --config token=... --config mode=...` brings the values to a hook, a server, a skill, and an agent (D-PO3-03). The save judges, writes, and brings the MCP entries of both scopes up to date, as `configure` does, because both call `savePluginOptions`.
- A pair that cannot be saved never stops the install. Nothing is saved then, the row is a warning with the reason (`invalid options`, `lock held`, or `unreadable`), and one line stands for each cause.
- A plugin that is already installed, and an install that only adds a declaration, get the lines on the save and the count of the options that are not set (D-PO3-02). The rows keep their reasons.
- A wrong install line with a pair, or with an equals sign, gets one of four fixed sentences. The router ends the line of every other command at `--config`, so its message names the flag and nothing after it. `configure` names the flag too (D-PO1-09).
- Tab offers `--config`, and completion offers nothing for its pair (D-PO3-07).

## Task Commits

1. **Task 1: Save values at the install** - `736c8aa` (refactor), `20e67d5` (feat)
2. **Task 2: Say why a value was not saved** - `9b6d730` (feat)
3. **Task 3: Repeat no value in a usage error, and complete the flag** - `62e3146` (feat)

## Names for the next plans

```ts
// orchestrators/plugin/option-save.ts
function savePluginOptions(request: OptionSaveRequest, ...): Promise<OptionSaveAnswer>; // saved | refused | not-written

// orchestrators/plugin/install-flow-results.ts
interface InstallOptionValues { pairs; faults; projectTrusted }        // the install option `optionValues`
function reportInstallOptions(opts, { schema, needsReload, notices }): Promise<OptionsReport>;
function reportCaughtInstallOptions(opts, err, notices): Promise<OptionsReport>;
function recordedUserConfigOf(record): UserConfigSchema | undefined;   // exported now
```

- `unsetOptionsReport` is private now. Call `reportInstallOptions`; without `optionValues` it only counts.
- Both reports do nothing for an orchestrated install, so `import`, `apply`, and reset neither save nor say anything.
- Advisories stand in this order: the save or the refusal, then the count. The count is read after the save.
- `docs/output-catalog.md` has 394 states. The four new ones are in the install section.
- `docs/env-vars.md`, the README files, and `CHANGELOG.md` do not name `--config` yet.
- `isConfigFlag` is the one test for the flag. A new command is covered by the router step without any work. A command that takes `--config` must join `CONFIG_FLAG_READERS` in `edge/router.ts` and must answer a wrong line with fixed sentences.

## How the scenarios failed before the code

Task 1: all 4 scenarios failed at the result step. The result was a `usage-error` with severity `error` and the message `Unknown flag: "--config".`.

Task 2, 15 new scenarios and examples:

- The refusal scenarios (undeclared key, order of the causes, three examples of refused values, a plugin without options, a held lock, an unreadable config) had severity `info` in place of `warning`, no summary, and no reason on the row.
- The three scenarios on an installed plugin and the three on a declaration alone lacked the fields `unset options count`, `unset options required`, and `advisories`.
- "A failed install saves no option value" is a guard. With the check for `already-installed` in `reportCaughtInstallOptions` switched off, it failed with an extra advisory `--config was not applied, ...`.

Task 3:

- Install outline, 11 rows: all failed. Seven had another message, such as `Invalid --scope value: "<the dummy value>"`, `Unknown flag: "--colour".`, or `Too many arguments.`. The other four had the sentences of Task 1 already and failed on the old usage line.
- `plugin/usage-errors.feature`: the 11 rows with the usage line of install, both `configure` rows (the sentence for flags in general), the 19 rows with a joined pair, and the 3 rows with another flag failed. `marketplace/usage-errors.feature`: the 10 rows with a joined pair and the row with `--scope` failed. That is 46 failures. The messages of the joined pairs and of the rows with another flag held the dummy value.
- The 29 rows with the flag and its pair as two words are guards. With a router step that also drops the flag itself, all 62 rows on `--config` in the two files failed. So these rows prove that the step makes no refused command run.
- json mode and terminal: the lines with an unquoted blank failed with `Too many arguments.`. The lines with a refused value and those of a failed install are guards. With an install that keeps the pairs in its line, all of them failed.
- "Tab offers --config after a plugin to install": the menu had no `--config` row.
- "After --config completion offers nothing, and Enter runs a complete install line as typed" and "Before the plugin too, completion offers nothing after --config, and Enter runs the complete line" are guards. The second failed with the rule in `provider.ts` switched off. The first failed with an install that keeps the pairs in its line. The rule in `provider.ts` alone does not make the first one fail, and unit rows check that completion gives an empty list there.

Each source was restored after its switch and compared with a copy.

## Checks

- Adapter profile: `install-options`, `configure`, `install`, `command-completion` 111 of 111; both `usage-errors`, `help`, `install-dependencies` 335 of 335. Builtin profile: `install-options` 3 of 3.
- `npm run test:coverage:direct --` with each changed source: no gap. `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, and ESLint: clean.
- The commit hook ran `check:commit` green for all four commits. `npm run check` was not run, as the plan says.
- `test/edge/register.test.ts` runs every routed command and alias but `install` and `configure` with three forms of the flag: alone, joined, and in quotes with its pair. Each one is refused with `Unknown flag: "--config".` and leaves the file tree empty.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] One file outside `files_modified`**

- **Found during:** Task 2
- **Issue:** Install and `configure` must say the same thing when the values are saved and the servers of a scope could not follow. The sentence was private to `configure.messaging.ts`.
- **Fix:** `orchestrators/plugin/configure.messaging.ts` exports `unsyncedSentence(scope)`. The text did not change. No neighbor plan names the file.
- **Commit:** `9b6d730`

### Differences between the plan and the code

- **The record of an installed plugin is read before the save.** The plan reads it after. The save does not change the record, so the result is the same.
- **11 rows of `plugin/usage-errors.feature` hold the usage line of install, not 12.** All 11 changed, and no other old row changed.
- **The outline for json mode is three scenarios.** A usage error has no rows and a failed install has no advisories, and the table steps compare every field, so one table cannot state all three results.
- **One completion scenario more than planned,** with `--config` before the plugin, because only there the menu would offer something.

## Questionable decisions

1. **The first line is `Configuration saved.` without a reload hint when the plugin is only disabled.**
   - What the user sees: no `/reload` advice, because nothing waits for the values.
   - Why: a reload would change nothing.
   - Alternative: always name `/reload`. Cost to change: one condition in `configSaveLines`.
2. **When the servers of a scope could not follow the saved values, two lines stand: the sentence of `configure` and the failure itself.**
   - What the user sees: a warning row with the reason, although the values are saved.
   - Why: `configure` shows the same facts, and an install row has no place for a cause.
   - Alternative: the sentence alone. Cost to change: one line in `configSaveLines`.
3. **A write that did not run has the reason `unreadable` in every case,** also for a missing `claude-plugins.json` that protects installed plugins (D-NBC-06), and `state.json` is named with the sentence for a config file.
   - What the user sees: the file to repair, and the reason `unreadable`.
   - Why: the closed list of reasons has no better one.
   - Alternative: a new reason. Cost to change: the reason list, the JSON schema, and the docs.
4. **When the write did not run, the faults of the pairs are not listed.**
   - What the user sees: only the fault of the file. After the repair, `configure` names the faults of the pairs.
   - Why: nothing judged the pairs.
   - Alternative: list the arguments that are no pair anyway. Cost to change: one line.
5. **A plugin that another process removes between the install and the save gives the reason `not installed` and no sentence.**
   - What the user sees: the reason on the row and the first line.
   - Why: the case needs a race. Alternative: a sentence of its own. Cost to change: one text.
6. **An argument in quotes that holds other text before `--config` is still repeated,** as in `update "demo@fixtures --config KEY=VALUE"`.
   - What the user sees: the message for a wrong reference with the whole argument, as before.
   - Why: the plan accepts it. The flag is no argument of its own there.
   - Alternative: search the raw text for the flag. Cost to change: a search term that holds `--config` would be cut.
7. **A second fault after `--config` is no longer named by the other commands.**
   - What the user sees: the message names `--config` first, and the other fault after the next try.
   - Why: the line ends at the flag. Alternative: a formatter at each text. Cost to change: about ten places, and each new one can forget it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations are in place. T-03-06: the outline with 11 faulty lines. T-03-07: scenarios in json mode and in the terminal, and unit rows that read the debug log for saved, refused, and failing saves. T-03-10: a unit row on the order of the locks. T-03-11: scenarios that compare the bytes of the config. T-03-12: an orchestrated install saves nothing. T-03-25: the two outlines on the other commands and the table over every command.

## Self-Check: PASSED

The five created files exist, and the four commits are in the branch.
