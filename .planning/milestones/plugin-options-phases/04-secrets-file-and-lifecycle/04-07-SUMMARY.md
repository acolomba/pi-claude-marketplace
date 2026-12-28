---
phase: 04-secrets-file-and-lifecycle
plan: 07
subsystem: plugin-options
tags: [userConfig, secrets, configure, install, cucumber]
requires:
  - "writePluginSecrets and atomicWriteSecretJson of 04-06"
  - "the option variables without secrets of 04-01, and loadSecretsFile of 04-03"
provides:
  - "configure and install --config save a sensitive option in claude-plugins.secrets.json"
  - "a save keeps one value for an option: each file loses the old value that the other one now holds"
  - "OptionSaveAnswer has the arm partial, for a save whose secrets are saved and whose second write failed"
  - "writeConfigUnderLock gives its callback the check of the lock"
  - "a scenario that finds a secret in the secrets file and nowhere else"
affects: [secret prompts, tab completion, remedies, documentation, output catalog]
actuals:
  tokens: 34635
  tasks: 3
  commits: 3
plan_head_before: 29cd350cd5da5b8a2af07dd7d82dc7a170494e2b
plan_head_after: c530f38896d527010c587c836be7aa169d8a6e53
tech-stack:
  added: []
  patterns:
    - "A search step lists every file that holds a text, so the scenario needs no list of exceptions"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/shared/option-remedies.ts
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - features/plugin/secrets.feature
    - features/plugin/configure.feature
    - features/plugin/install-options.feature
    - features/mcp-server/saved-options.feature
    - features/step_definitions/command.steps.ts
    - features/step_definitions/mcp-implementation.steps.ts
    - features/step_definitions/plugin/secrets.steps.ts
    - test/domain/option-values.test.ts
    - test/shared/option-remedies.test.ts
    - test/persistence/secrets-io.test.ts
    - test/persistence/config-write-back.test.ts
    - test/orchestrators/reconcile/config-setting.test.ts
    - test/orchestrators/plugin/option-save.test.ts
    - test/orchestrators/plugin/configure.test.ts
    - test/orchestrators/plugin/configure.messaging.test.ts
    - test/orchestrators/plugin/install.messaging.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
key-decisions:
  - "One installed version that marks an option as sensitive is enough to send its value to the secrets file (D-PO4-02)"
  - "The secrets file is written first, and a save that stops between the two files is one failed row that says what is saved (D-PO4-03)"
requirements-completed: []
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 07: Save a Secret Summary

**`configure` and `install --config` save a sensitive option as a text in `claude-plugins.secrets.json`, a save leaves one value for each option, and a scenario finds the secret in that file and nowhere else.**

## Accomplishments

- A typed value of a sensitive option is judged as any other value. It goes as a text into the secrets file, which only the user can read. The other values of the same line go into `claude-plugins.json`.
- Every pair is judged, and both files are read, before the first write. One refused pair changes neither file.
- Both writes run under one lock of the user scope, and the lock is checked before each one. The secrets are written first. A file with nothing to change is not written.
- A new secret takes its old value out of `claude-plugins.json`. A level of `pluginConfigs` with nothing left in it goes too.
- When only the write of `claude-plugins.json` fails, the row says which values are saved, which are not, and which old values are gone or still there. The same command run again completes the save.
- The long scenario runs each command that names the plugin, one that fails with the secret in it included. Then it searches Pi's environment, the debug log since the start, the saved session, and every file below three folders.

## Task Commits

1. **Task 1: a sensitive option is saved in the secrets file** - `7297236` (feat)
2. **Task 2: one value for an option after a save** - `8ef63a2` (feat)
3. **Task 3: the search for the secret** - `c530f38` (test)

The hook refused the first commit once: `judgePairs` was over the limit of cognitive complexity. The split of the values became a function of its own, `valuesByFile`, and the hook passed.

After Task 1, its four feature files ran again and passed (124 scenarios) before Task 2 began.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| Configure saves a secret that only the user can read, and a hook gets it after a reload | severity `error`, not `info` |
| Configure saves each kind of secret as a text | severity `error`, not `info` |
| Configure saves a secret and another value in one command, each in its own file | severity `error`, not `info` |
| An install saves a secret in the secrets file and the other value in the user's config | severity `warning`, with "--config was not applied" and "token is sensitive, and claude-plugins.json cannot hold its value." |
| The row `secret=` of the refused install values | the sentence on a sensitive option, not the one on an empty value |
| Saving a secret holds back the server that names it | one failed cascade and no `mcp-config-notices` |
| Saving a sensitive option takes its old value out of the user's config | `claude-plugins.json` still held `dummy-value-6` for `token` |
| A save that stops halfway says which values are saved, and the same command completes it | the only cause was the error of the write |
| An install whose secret is saved and whose other value is not says so | the first line said "--config was not applied, so no option value was saved." |

## Guards

- **The outline on a held lock**, which now has a secrets file and a typed secret, passes without the change. With the secrets written in front of `writeConfigUnderLock`, both rows failed at the text of the secrets file, which held `dummy-value-7` and not `dummy-value-6`.
- **The three scenarios of Task 3** pass at once, as the plan says. Each check of the long one was seen to fail with one planted leak. The leaks hold the dummy text only, and none is left in the code:

| Planted leak | What failed |
|--------------|-------------|
| The typed texts in a debug line of a refused save | "the debug log holds the text" |
| The typed texts in the sentences of a refusal | the list of files had one more row: the session file below `{agent dir}/sessions/` |
| The option variables take `values`, not `mcpValues` | the search of Pi's environment gave `1`, not `0` |
| A save writes the secret into one more file of the extension's folder | the list of files had one more row: `{agent dir}/pi-claude-marketplace/last-save.json` |

**The fourth leak passed at first.** `reset` ran near the end of the scenario and emptied the extension's folder before the search. The scenario now runs an install, `reset`, and an uninstall first, and then the install and the other commands. A comment in the feature says why.

The scenarios of configure in Pi's JSON mode and terminal were not seen to fail on their own. The JSON one uses the same search over the files, and the terminal one compares the whole notice.

## Checks

- `adapter` profile, in two parts: `secrets`, `configure`, `install-options`, and `autoapply` 137 scenarios; both `state-lock` features, `hook/options`, and `mcp-server/saved-options` 103. All passed.
- `builtin` profile over `secrets`, `install-options`, and `mcp-server/saved-options`: 21 scenarios passed.
- `npm run test:coverage:direct --` over the nine changed sources: exit 0, full coverage.
- `test/architecture/**`: 1130 tests passed.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features`: exit 0.
- `writePluginSecrets(` stands only in `secrets-io.ts` and `option-save.ts`. `sensitiveRefusal` is gone from `option-values.ts`.
- The commits change exactly the files of the plan's list.
- Not run: `npm run check:merge` and the whole behavioral suite. They belong to the gates after the merge.

## Deviations from Plan

1. **[Rule 1 - Bug] The long scenario runs `reset` before the other commands, and installs the plugin twice.** In the order of the plan, `reset` removed a planted file before the search, as told above. The scenario still runs every command that the plan names.
2. **The long scenario uses the plugin `alpha`, not `demo`.** The background of the feature already installs `demo` and saves a secret for it by hand. `alpha` starts with nothing saved.
3. **The saved session is stated as a table of every result**, with its command, kind, and severity. The plan asks only that it holds the results of the commands.

`package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **When two installed versions disagree on whether an option is sensitive, its value goes into the secrets file.** From the plan: users copy and share `claude-plugins.json`. The alternative is a refusal. A change is one function, `valuesByFile`.
2. **A save that stopped halfway is one failed row**, also when the secret was saved and only its old value could not be taken out. From the plan: the command did not do all that the user asked. The alternative is a `configured` row with a warning. A change is one branch in `configure.ts`.
3. **A save of secrets alone is refused for the same reasons as every other save**: an invalid config of either scope, and a missing `claude-plugins.json` that protects installed plugins. From the plan. The alternative is a lock helper for the secrets file alone.
4. **Nothing checks the path of `claude-plugins.json` before the first write.** From the plan. A link there gives a save that stops halfway, and the row says so. The alternative is an earlier check, which cannot exclude the failure.
5. **A lock that is lost during the last write reports a failure although the values are saved.** From the plan. The user runs the command again, which does no harm. The first line of an install then says wrongly that no value was saved. A change needs the release of the lock to tell what was done.
6. **`install --config` with a partial save names `configure` in its first line, and the second line says to run the command again.** Both ways complete the save. A change is one sentence.

## For the next plans

- **04-08:** Tab still leaves sensitive options out, and `optionRemedies` still says "X is sensitive, and claude-plugins.json cannot hold its value." for an option that `configure` can now save. `sensitiveOptionSentence` is private to `shared/option-remedies.ts` and has no other user.
- **04-09:** the output catalog and the documents need these texts: the refusal of an empty secret, `partialSaveSentence`, and "--config was applied in part. To save the rest, run ...". They also need the note on a secret in the arguments of `pi -p` (T-04-25).
- `savePluginOptions` is still the one writer of typed values. A prompt for a secret can call it with the same pairs.
- `partialSaveSentence` replaced `goneSecretsSentence` and gives the same text for a save that only took old values out.
- A new command that names a plugin belongs in the long scenario of `secrets.feature`, after its `reset`.
- The debug log shows what a hook writes to its own stderr. A hook that prints its secret there puts it into that log. That is the plugin's own output, and this plan did not change it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The changed files exist, and the three commits are ancestors of `HEAD`.
