---
phase: 04-secrets-file-and-lifecycle
plan: 06
subsystem: plugin-options
tags: [userConfig, secrets, uninstall, configure, file-mode]
requires:
  - "loadSecretsFile and secretsOf of 04-03"
  - "deleteSavedOptions and its sentences of 04-02 and 04-04"
provides:
  - "atomicWriteSecretJson: a JSON write that names the mode 0600 on every call"
  - "deletePluginSecrets and writePluginSecrets, the two writers of claude-plugins.secrets.json"
  - "the last uninstall, prune, and marketplace remove delete a plugin's secrets"
  - "a save takes the old value of its key out of the secrets file"
affects: [secret prompts, documentation, output catalog]
actuals:
  tokens: 34860
  tasks: 3
  commits: 3
plan_head_before: e940102f3261f31e11b3b3f3870029fbd2ee33ee
plan_head_after: 8bf4636a8e09352725627f12e3e913950e567762
tech-stack:
  added: []
  patterns:
    - "A writer of the secrets file takes the content that the reader gave under the same lock, so a file that cannot be read can never be replaced"
key-files:
  created:
    - features/plugin/secrets.feature
  modified:
    - extensions/pi-claude-marketplace/shared/atomic-json.ts
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - features/plugin/uninstall.feature
    - features/plugin/prune.feature
    - features/marketplace/remove.feature
    - features/step_definitions/plugin/secrets.steps.ts
    - test/architecture/config-state-write-seams.test.ts
    - test/architecture/gate-targets.ts
    - test/orchestrators/plugin/configure.messaging.test.ts
    - test/orchestrators/plugin/option-delete.messaging.test.ts
    - test/orchestrators/plugin/option-delete.test.ts
    - test/orchestrators/plugin/option-save.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/persistence/secrets-io.test.ts
    - test/shared/atomic-json.test.ts
key-decisions:
  - "The deletion judges both files by one set of keep rules under one lock, and each file fails on its own (D-PO4-06)"
  - "A save takes old values out of the secrets file before it writes claude-plugins.json (D-PO4-02, D-PO4-03)"
requirements-completed: []
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 06: Safe Writes of the Secrets File Summary

**The secrets file is written with the mode 0600, the last uninstall of a plugin deletes its secrets, a save takes the old value of its key out of the file, and every other command leaves the file as it is.**

## Accomplishments

- `atomicWriteSecretJson` names the mode 0600 on each call. The temporary file has it from its creation, and an old file with a wider mode ends with it.
- `uninstall`, `prune`, and `marketplace remove` delete the plugin's entry from both files under one lock of the user scope. The keep rules of D-PO4-06 hold for both entries.
- A secrets file that cannot be read keeps its bytes. The plugin is still uninstalled, its row is a warning with `{unreadable}`, and a sentence says that secrets may remain and how to remove them.
- A link at the path of the secrets file is never written through.
- `configure` and `install --config` take the old values of their keys out of the secrets file before they write `claude-plugins.json`. While the plugin's secrets cannot be read, they change no file.
- When the second write fails, the first cause says which old value is gone.
- `update`, `reinstall`, `disable`, `enable`, `import`, `apply`, `reset`, a load with autoapply on, and an uninstall that another plugin stops keep both entries. No command had to be corrected.

## Task Commits

1. **Task 1: the last uninstall takes the secrets of a plugin with it** - `c65fa96` (feat)
2. **Task 2: every other command keeps the saved options and the secrets** - `40d7fcf` (test)
3. **Task 3: a save takes an old value out of the secrets file** - `8bf4636` (feat)

The hook refused the first commit twice for two lint errors in `option-delete.test.ts`, and the third once because its title was too long. Each was corrected, and the hook passed.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| Uninstalling from the user scope deletes its secrets and keeps the rest | the entry was still there, and the mode was 644, not 600. Quoted from a later run with the secrets taken out of the deletion |
| Uninstalling warns that its secrets may still be there | severity `info`, not `warning`, and no `summary` or `advisories` |
| Uninstalling keeps its secrets while a file of the project scope cannot be read | severity `info`, not `warning`, and no `summary` or `advisories` |
| Pruning deletes the saved options and the secrets of each dependency (extended) | the file still held `lib@tools` |
| Removing a marketplace deletes the saved options and the secrets (extended) | the sentence did not name `amber@tools`, which has only a secret |
| Removing it again after a removal that failed in part (extended) | the file still held `alpha@tools`. Quoted from a run with the secrets taken out of the deletion |
| Saving an option takes its old value out of the secrets file | the file still held the old value of `mode`. With that step left out, the hook got `dummy-value-6`, not `quick` |
| A save changes no file while the secrets cannot be read (3 rows) | the save succeeded with the severity `info` |
| A save that took an old value out and then failed says that it is gone | the only cause was the error of the write |

## Guards

These scenarios pass without the change, so each rule was switched off once and then put back:

| Scenario | What was changed | What failed |
|----------|------------------|-------------|
| Uninstalling keeps both while the user scope still has the plugin (3 rows) | the check of the other scope taken out of `judge` | all 3 rows |
| Apply keeps both for a plugin that it uninstalls | the deletion moved in front of the orchestrated return | `claude-plugins.json has no pluginConfigs` |
| A load with autoapply on keeps both | the same | `claude-plugins.json has no pluginConfigs` |
| A plugin keeps both after a command ran twice (5 rows) | one expected secret in the scenario | all 5 rows, at the text of the file |

The guards on `enable`, on `import`, and on an uninstall that another plugin stops were not seen to fail. They use the same two steps as the guards above.

## Checks

- `npm run test:cucumber:profile -- --profile adapter`, at most two files at a time: `secrets` and `uninstall` 51 scenarios, `prune` and `marketplace/remove` 106, `configure` and `install-options` 74, `state-lock` 16. All passed.
- `npm run test:coverage:direct --` over the seven changed sources: exit 0, full coverage.
- `test/architecture/**`: 1130 tests passed.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features`: exit 0.
- `writePluginSecrets(` and `deletePluginSecrets(` stand only in `secrets-io.ts`, `option-delete.ts`, and `option-save.ts`. `atomicWriteSecretJson(` stands only in `atomic-json.ts` and `secrets-io.ts`.
- Not run: `npm run check:merge` and the whole `builtin` profile. They belong to the gates after the merge. The `builtin` profile selects no scenario of `secrets.feature`.

## Deviations from Plan

1. **`orchestrators/marketplace/remove.ts` changed, and it is not in the plan's list.** The plan makes `failed` a list, and `keepsOptionsWithoutRow` reads it. The change is one statement and does not change what the user sees.
2. **`test/orchestrators/marketplace/remove.test.ts` did not change.** Its rows pass as they are. The scenarios show the secrets of a removal.
3. **No unit row for a link in a parent folder.** The secrets file stands directly in the scope root, so no folder lies between them. The rows cover a link at the file.
4. **The outline of D-PO4-07 runs its two commands as setup, and then the user reloads pi.** The test world refuses a second command while no step compared the rows of the first one, and the rows differ for each command. So the scenario also shows that the reload keeps both entries.
5. **The closing scenarios ran in four parts**, because another executor used the same machine.

`package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **Any uninstall warns while the secrets file cannot be read.** The user sees the warning also for a plugin that never had a secret. From the plan: the extension cannot know. The alternative is silence, which could hide a secret that stays. A change is one condition.
2. **A save of any option is refused while the plugin's secrets cannot be read.** This includes an option that is not sensitive. From the plan: an old value of the same key could win. The alternative is to save with a warning. A change is small in code and changes the rule of D-PO4-01.
3. **After a partial failure the option has no saved value.** The old one is gone, and the new one is not written. The row says so and says to run the command again. From the plan. The alternative is to write the old value back, which can fail too.
4. **A link at the secrets file is read but never written.** A user who keeps the file in a synced folder can use the secrets. An uninstall then warns that they may still be there, and a save that has to take an old value out is refused. The alternative is to follow the link, against NFR-10.
5. **The sentence on a failed deletion says "readable and valid JSON" for every cause.** It also stands for a held lock and for a link, where the file is valid. The reason on the row is the exact one. A change is one more sentence for each cause.
6. **A lock that is lost during the writes reports both files as failed.** One of them may be written. The sentence says "may not have been deleted", which stays true. A change needs the release of the lock to tell what was done.
7. **"Saved options" stands for both kinds in the sentences on a deletion.** The user is not told that a secret was deleted too. From the plan. A change is one word in two sentences.
8. **When a kept entry exists for several plugins, the sentence names each file that holds an entry of any of them.** A plugin can be named with a file that has no entry of it. The alternative is one sentence for each plugin.
9. **A `pluginSecrets` with no entry left goes, and the file stays.** It then holds `{}` or the user's other members. The alternative is to delete the file, which would also delete what the user wrote in it.
10. **Several old values that are gone use the plural.** The plan gives the text only for one: "the old values of mode, count are gone from claude-plugins.secrets.json".

## For the next plans

- `writePluginSecrets(user, content, pluginId, { remove })` is ready for the `set` of 04-07. It takes the content of `loadSecretsFile`, read under the same lock.
- `writeConfigUnderLock` still gives its callback no way to check that the lock is held. 04-07 adds that for a save.
- `takeOldSecrets` in `option-save.ts` runs before `writePluginOptions`. A save that writes a secret belongs in the same place.
- `goneSecretsSentence` in `configure.messaging.ts` is the text for a second write that failed.
- The setup step "the user has moved the claude-plugins.json of the {word} scope to {string} beside it and left a symbolic link in its place" makes a write fail after a good read.
- A server that names an option whose value stands in the secrets file is held back with the reason `secret`. After a save that moves the value to `claude-plugins.json`, the notice is gone.
- The output catalog and the documents need the sentences on secrets, `goneSecretsSentence`, and a `configure` row with a reason from the secrets file.
- A process that is killed during a write can leave `claude-plugins.secrets.json.<number>` with the mode 0600. No code removes it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The changed files exist, and the three commits are ancestors of `HEAD`.
