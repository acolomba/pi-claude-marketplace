---
phase: 05-secrets-in-mcp-servers
plan: 02
subsystem: plugin-options
tags: [userConfig, pluginSecrets, source identity, secrets file]
requires:
  - "OptionOwner and optionOwnerOf from plan 05-01"
provides:
  - "pluginSecrets entries under <plugin>@<source>, with the members marketplace and options"
  - "domain/option-stores.ts: the one reading and the one change of an entry of both files"
  - "The decision row D-PO5-07, and the built status of D-PO-06"
affects: [secrets for MCP servers, documentation]
actuals:
  tokens: 59566
  tasks: 2
  commits: 4
plan_head_before: 5304d750ece0c88d88534166ec2bbbdb9c486efd
plan_head_after: e9c7d8fdd6ed26ac970525311f7cac81917e1ec4
tech-stack:
  added: []
  patterns:
    - "A pure module in domain/ knows the form of an entry, and the persistence modules only read and write the files"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/option-stores.ts
    - test/domain/option-stores.test.ts
  modified:
    - .agents/skills/cucumber/rules/features.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - docs/env-vars.md
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - extensions/pi-claude-marketplace/persistence/saved-options.ts
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
    - features/agent/options.feature
    - features/hook/options.feature
    - features/marketplace/remove.feature
    - features/mcp-server/saved-options.feature
    - features/plugin/configure.feature
    - features/plugin/install-options.feature
    - features/plugin/options.feature
    - features/plugin/prune.feature
    - features/plugin/secrets.feature
    - features/plugin/uninstall.feature
    - features/skill/options.feature
    - features/step_definitions/plugin/secrets.steps.ts
    - test/orchestrators/plugin-options.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/option-save.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/persistence/saved-options.test.ts
    - test/persistence/secrets-io.test.ts
key-decisions:
  - "Saved secrets are found by the plugin and the source of its marketplace (D-PO-06)"
  - "Both files have one form of an entry, with the values in the member options (D-PO5-07)"
requirements-completed: [OPTST-06]
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 02: Saved Secrets by Source Summary

**A plugin gets the secrets in `claude-plugins.secrets.json` that were saved for its name and the source of its marketplace. A plugin with the same two names from another source gets none of them, and both option files have one form of an entry.**

## Accomplishments

- `secretsOf` finds an entry by `OptionOwner.key` only and reads its member `options`. There is no second lookup by the marketplace name.
- `domain/option-stores.ts` reads and changes an entry of both files, with no file access. `writePluginOptions` and `writePluginSecrets` both use `changedStore`, and their private copies are gone.
- The documents say whose secrets a plugin gets. D-PO-06 is recorded as built, D-PO5-07 holds the details, and five older rows name what changed.

## Task Commits

1. **Task 1** - `72d9672d` (refactor, the commit that changes no file below `features/`) and `8c2c271b` (feat)
2. **Task 2** - `d73c3bcc` and `e9c7d8fd` (docs)

## Failures seen before the change

| Scenario | What made it fail | Failure |
| --- | --- | --- |
| A plugin from another source with the same names gets no saved secret | the code before `8c2c271b` | no run had the token, because the old code did not know the new key. See deviation 2 for the planned reason |
| Two sources with one marketplace name keep their secrets in two entries | the code before `8c2c271b` | the file held one entry `demo@fixtures` with the second token, expected two entries |
| An entry under the marketplace name gives no secret | the code before `8c2c271b` | state `set`, expected `not-set` |

With a temporary second lookup by the marketplace name in `domain/option-stores.ts`, the third scenario and rows of `test/domain/option-stores.test.ts` and `test/persistence/saved-options.test.ts` failed. The lookup was taken out again.

## Verification

- The hook with `npm run check:commit` passed for the two commits of build inputs. For the commits of documents, it had no file to check.
- Unit tests: the nine files of the plan, with `option-list`, `file-secrets`, and `reconcile/*`, ran with 1973 passed and 1 failed. The failure was a fixture in `option-save.test.ts`. After its correction, `option-save.test.ts` and the four other pairs passed in the direct coverage run. The hook ran the pairs of the staged files.
- Direct coverage of the five changed sources is complete.
- Cucumber, adapter: secrets, configure, install-options, and plugin/options 168 passed; prune, uninstall, remove, and hook/options 159 passed; agent/options, skill/options, and saved-options 66 passed and 1 failed. The failure was the text that the changed move step wrote. After its correction, that scenario passed alone, and so did the first and the third new scenario. Builtin: secrets and saved-options 20 passed.
- `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, and `test/architecture/**` (1135 tests) pass on the last tree.
- `domain/option-stores.ts` imports no module of `node:`, `persistence/`, or `platform/`.

Changed entries of `pluginSecrets` by feature file: plugin/secrets 33, plugin/uninstall 13, marketplace/remove 9, plugin/options 9, plugin/configure 7, hook/options 7, plugin/prune 5, mcp-server/saved-options 3, plugin/install-options 2, agent/options 1, skill/options 1.

## Deviations from Plan

1. **[Rule 3 - Blocking] Two files outside `files_modified`.** `test/orchestrators/plugin/info.test.ts` and `test/orchestrators/reconcile/delisted-plugins.test.ts` import `savedOptionsIn`, so their import follows it to `domain/option-stores.ts`.
2. **The first new scenario failed on the old code for another reason than the plan names.** The plan expects both runs to have the token, but the old code cannot read an entry in the new form. So I wrote the entry in the old form for one run: then the hook of the project had the token too. The scenario has the new form again.
3. **The entry of the third scenario holds the token twice**, directly and in `options`. So a second lookup by the marketplace name fails the scenario in either form.
4. **The unit row on a save for one of two sources saves a secret too.** It proves that the other file goes by the same source.
5. `test/persistence/config-write-back.test.ts` needed no change. Its rows for the options file pass with the shared function.

## Questionable decisions

1. **The level `options` in the secrets file.** The user sees one form in both files. Claude Code's file has no such level, so a person who copies an entry from it must add the level. I followed the plan, because the name of the marketplace beside the secrets could else be read as an option with the key `marketplace`. The alternative is the flat form with the marketplace name in another place. A change after a release needs a move of the users' files.
2. **No message tells of an entry in the old form.** The user sees `not set` for the option and no reason, also for a secret that was written by hand under `demo@fixtures`. No release wrote this form, and a warning would come at each load. The document says so. The alternative is a warning row, which costs a new reason and a catalog state.
3. **Two reasons changed their words.** They are now `the entry of demo@fixtures in "pluginSecrets" in claude-plugins.secrets.json is not an object` and `"options" of demo@fixtures in claude-plugins.secrets.json is not an object`, as for the other file. They name the plugin and not the key, because the key can hold a folder of the user. A change is two texts in `domain/option-stores.ts`.
4. **A plugin that declares only secrets needs a placeholder to find its key.** The document tells the user to save a placeholder with `configure` and to replace it in the file. The alternative is a command that prints the key. It would be new surface.
5. **A branch or a commit of the same repository gets the same secrets.** This is the rule of plan 05-01, and it now holds for secrets too. A project that pins an old commit of your marketplace gets your token. The alternative is to count the ref, but then each new pin loses the secrets.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-05-50, T-05-51, and T-05-52 are met. T-05-42 of plan 05-01 is now met for secrets too.

## Notes for later plans

Final exports of `domain/option-stores.ts`:

```ts
type SecretsFile = { kind: "absent" } | { kind: "unreadable"; reason: string } | { kind: "read"; content }
interface SavedOptions { readonly of: (owner: OptionOwner) => SavedPluginOptions }
interface EntryChange<Value> { readonly set: ReadonlyMap<string, Value>; readonly remove: readonly string[] }
isJsonObject(value: unknown): value is Readonly<Record<string, unknown>>
savedOptionsIn(config: Readonly<Record<string, unknown>>): SavedOptions
secretsOf(file: SecretsFile, owner: OptionOwner): SavedSecrets | undefined
changedStore(content, file: OptionStoreFile, owner: OptionOwner, change: EntryChange<unknown>): Record<string, unknown>
```

- `changedStore` throws a `TypeError` with the reason of the reader when a level is not an object.
- `persistence/secrets-io.ts` exports `loadSecretsFile` and `writePluginSecrets`. `persistence/saved-options.ts` still gives the type `SavedOptions`, and `readSavedOptions` has its old signature.
- The accepted risk AR-04-07 no longer applies.
- The two steps for the secrets file expand `{home}`, `{project dir}`, and `{agent dir}`. A stated text of the file must match byte for byte.
- `CHANGELOG.md` and `README.md` do not tell of this change yet.

## Self-Check: PASSED

Each file of `key-files` exists, and the four commits are on the branch.
