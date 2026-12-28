---
phase: 05-secrets-in-mcp-servers
plan: 01
subsystem: plugin-options
tags: [userConfig, pluginConfigs, source identity, configure, marketplace]
requires:
  - "the two stores of saved option values and their one save, from phases 1 and 4"
provides:
  - "OptionOwner, sourceIdentityOf, and optionOwnerOf: whose saved values a plugin gets"
  - "pluginConfigs entries under <plugin>@<source>, with the marketplace name beside the options"
  - "configure, its list, and install --config for a plugin that the two scopes have from two sources"
  - "The part Whose values a plugin gets in docs/env-vars.md"
affects: [secrets by source, secrets for MCP servers, documentation]
actuals:
  tokens: 95494
  tasks: 4
  commits: 5
plan_head_before: 42ca05d37b711cceb6b139be3e61a4f6683b1aba
plan_head_after: 572cab83a904756fe89c2c611f3c566d83e494de
tech-stack:
  added: []
  patterns:
    - "A lookup of a saved value takes an OptionOwner that is computed from the marketplace record beside the plugin, never a stored key"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/source-identity.ts
    - extensions/pi-claude-marketplace/persistence/option-owner.ts
    - test/domain/source-identity.test.ts
    - test/persistence/option-owner.test.ts
  modified:
    - .agents/skills/cucumber/rules/features.md
    - .agents/skills/cucumber/rules/steps.md
    - .planning/codebase/ARCHITECTURE.md
    - docs/env-vars.md
    - docs/json-output.md
    - docs/output-catalog.md
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/orchestrators/content-options.ts
    - extensions/pi-claude-marketplace/orchestrators/file-secrets.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - extensions/pi-claude-marketplace/persistence/saved-options.ts
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
    - features/agent/options.feature
    - features/hook/options.feature
    - features/hook/process.feature
    - features/lib/published-marketplace.ts
    - features/lib/real-subagent-child.ts
    - features/lib/run-tokens.ts
    - features/marketplace/remove.feature
    - features/mcp-server/builtin-options.feature
    - features/mcp-server/saved-options.feature
    - features/plugin/configuration.feature
    - features/plugin/configure.feature
    - features/plugin/install-options.feature
    - features/plugin/options.feature
    - features/plugin/prune.feature
    - features/plugin/secrets.feature
    - features/plugin/uninstall.feature
    - features/skill/fork.feature
    - features/skill/hooks.feature
    - features/skill/model-reads.feature
    - features/skill/options.feature
    - features/slash-command/fork-background.feature
    - features/slash-command/fork.feature
    - features/slash-command/model-runs.feature
    - features/slash-command/options.feature
    - features/step_definitions/config.steps.ts
    - features/step_definitions/mcp-server/configuration.steps.ts
    - features/step_definitions/plugin/secrets.steps.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-configure.ts
    - test/architecture/run-tokens.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/edge/handlers/plugin/configure.test.ts
    - test/edge/handlers/plugin/install.test.ts
    - test/index.test.ts
    - test/orchestrators/content-options.test.ts
    - test/orchestrators/file-secrets.test.ts
    - test/orchestrators/mcp/agent-grants-step.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts
    - test/orchestrators/option-sync.test.ts
    - test/orchestrators/plugin-options.test.ts
    - test/orchestrators/plugin/configure.messaging.test.ts
    - test/orchestrators/plugin/configure.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/option-list.test.ts
    - test/orchestrators/plugin/option-save.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/scope-state-seeds.ts
    - test/orchestrators/skill-hooks.test.ts
    - test/persistence/config-write-back.test.ts
    - test/persistence/saved-options.test.ts
    - test/persistence/secrets-io.test.ts
key-decisions:
  - "Saved values under pluginConfigs are found by the plugin and the source of its marketplace (D-PO-06)"
  - "Only the spellings of a GitHub repository fold into one identity (D-SG-23)"
  - "A save that names no scope is refused when the two scopes have the plugin from two sources"
requirements-completed: []
duration: 70min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 01: Saved Option Values by Source Summary

**A plugin gets the option values in `claude-plugins.json` that were saved for its name and the source of its marketplace. A plugin with the same two names from another source gets none of them.**

OPTST-06 stays open. Secrets still go by `<plugin>@<marketplace>`, and plan 05-02 moves them.

## Accomplishments

- `domain/source-identity.ts` holds the one rule that turns a source into a text, and `persistence/option-owner.ts` applies it to a marketplace record. Every lookup of a saved value takes the resulting `OptionOwner`, so `tsc` refuses a lookup by a name.
- A save writes the entry under the new key, with the name of the marketplace in the member `marketplace`.
- `configure` saves nothing for a plugin that the two scopes have from two sources, and its row gives the install command that saves for one scope. The option list has one list for each source. `install --scope S --config` saves for the source of `S`.
- The documents and the code map say whose values a plugin gets.

## Task Commits

1. **Task 1: one owner for each lookup, and the new key** - `04ce1e43` (refactor, no file below `features/`) and `ba49bbb4` (feat)
2. **Task 2: two sources in configure, its list, and install** - `da39ed81` (feat)
3. **Task 3: each part of a plugin reads its own source** - `f2c59705` (test)
4. **Task 4: the documents** - `572cab83` (docs)

## Failures seen before each change

| Scenario | What made it fail | Failure |
| --- | --- | --- |
| A plugin from another source with the same names gets no saved value (hook) | the code before `ba49bbb4` | `the hooks record these runs in any order`: `CLAUDE_PLUGIN_OPTION_MODE` was `fast` for the user's hook, expected `slow` |
| Configure saves nothing for a plugin that the two scopes have from two sources | the code before `da39ed81` | severity `info` and needs reload `true`, expected `error` and `false` |
| The option list has one list for each source | the code before `da39ed81` | one list for `["project","user"]` with `not-set`, expected two lists |
| An install with --config and a scope saves the value for the source of that scope | the code before `da39ed81` | the result also counted `1 userConfig option not yet set`, because the value was not saved for the project's source |
| A skill of a plugin from another source | `owner.id` in `savedFor` | `Option fast.`, expected `Option slow.` |
| A server of a plugin from another source, row `mine` | `owner.id` in `savedFor` | `fast:echo:ping`, expected `slow:echo:ping` |
| A marketplace that changes its name | `owner.id` in `savedFor` | state `not-set`, expected `set` |
| An entry under the marketplace name gives no value | `owner.id` in `savedFor` | state `set`, expected `not-set` |
| A marketplace added by its manifest file | `place` always the real path of `manifestPath` | state `not-set`, expected `set` |
| A GitHub marketplace added over SSH | the GitHub rule left out of `sourceIdentityOf` | state `not-set`, expected `set` |

Each change for a proof was taken back, and `test/persistence/saved-options.test.ts` passed afterwards. The nine unit rows of Task 3 fail when a lookup takes the first entry of the plugin's name.

## Verification

- The hook with `npm run check:commit` passed for each commit of build inputs. For the commit of documents, it had no file to check.
- Cucumber, adapter: configure and install-options 89 passed; skill/options, mcp-server/saved-options, and plugin/options 106 passed; secrets, configuration, prune, uninstall, remove, and hook/options 212 passed on the last commit. The other changed features passed after `ba49bbb4`. Builtin: saved-options 19 passed; builtin-options and plugin/secrets passed after `ba49bbb4`.
- Direct coverage of every changed source is complete. `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`, and `test/architecture/**` pass. `npm run schema:generate` changes nothing.
- `dummy-password` stands nowhere in `extensions` or `docs`.

Changed entries of `pluginConfigs` in `ba49bbb4`, by feature file: agent/options 8, hook/options 20, hook/process 2, marketplace/remove 7, mcp-server/builtin-options 1, mcp-server/saved-options 5, plugin/configuration 5, plugin/configure 27 and two cells of an Outline, plugin/install-options 12, plugin/options 13, plugin/prune 4, plugin/secrets 22, plugin/uninstall 8, skill/fork 2, skill/hooks 2, skill/model-reads 3, skill/options 10, slash-command/fork-background 1, slash-command/fork 2, slash-command/model-runs 2, slash-command/options 3. Entries for a marketplace that no scenario adds, and entries that are no object, stayed as they were.

## Deviations from Plan

1. **[Rule 3 - Blocking] Three files outside `files_modified`.** `features/lib/published-marketplace.ts` got `savedOptionsKey`, because two steps need the key of a published marketplace. `test/architecture/run-tokens.test.ts` tests `expandFolders`. `test/orchestrators/scope-state-seeds.ts` got `savedKey`, so the tests do not repeat the key rule.
2. **The comparison of the two owners in `orchestrators/file-secrets.ts` is in `ba49bbb4`, not in the refactoring commit**, because it changes a result.
3. **The server scenario is a Scenario Outline with one row for each server.** The scripted model counts its calls for the whole life of Pi, so one scenario cannot script two calls one after the other. Both plugins are installed in each row. Only the row `mine` can fail through a lookup by the name.
4. **Two unit rows for `option-withhold` instead of one**, so a value for the own source and a value for the other source both show in the result.
5. In `test/orchestrators/plugin-options.test.ts`, the project scope of `seedCounted` now has the same source as the user scope, because the two scopes share values only then.

## Questionable decisions

1. **`configure` refuses two sources and names `install --scope ... --config`.** The user sees `{source mismatch}` and the command. The plan chose this over a `--scope` flag for `configure`, which would look as if values belonged to a scope. The cost of a change: a flag in the parser, the completion, the help, and one field that `savePluginOptions` already takes (`scope`).
2. **Only GitHub spellings fold.** On another host, the SSH and the HTTPS address of one repository have their own values, and so do `http` and `https`, and an SSH address with the port 22 written out. A user who changes the address must save the values again. A wrong fold would hand the values to another plugin. A change is one branch in `sourceIdentityOf`, and saved entries of the folded spelling would be lost.
3. **An SSH login other than `git` and a query stand in the key as a digest.** The digest separates two sources and shows no text. A person who can read the file can still guess a short login or query and compare. The alternative is to leave them out, which would give two sources one set of values. A change makes the entries of such sources unusable.
4. **A `?` in the path of an scp address starts a query.** Everything after it goes into the digest. This hides a token that someone wrote there. A repository whose name really holds a `?` still gets a key of its own.
5. **A second catalog file in one folder has its own identity**, because both files have one `marketplaceRoot`. The standard file `.claude-plugin/marketplace.json` shares the key of its folder. A change is one line in `placeOf`.
6. **No message tells of an entry with Claude Code's key.** Someone who copies `"demo@fixtures"` from Claude Code sees `not set` and no reason. The document says so. The alternative is a warning at each load, which would also show for entries that were left there on purpose. A change needs a new reason and a catalog state.
7. **A reason still names the entry as `demo@fixtures`**, although its key holds the source. The key can hold a folder of the user, and messages leave out absolute paths. The document tells the reader to look at the member `marketplace`.
8. **A save writes the member `marketplace` each time**, also when it only takes a key out. So a renamed marketplace gets its new name in the entry with the next save.
9. **`<kind>:<digest>` for a source of a kind that no marketplace can have today** could equal an scp address whose host has the name of the kind and whose path is the digest. I accept this, because it needs a chosen host name and a known digest.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-05-42 is met for `pluginConfigs` only. Until plan 05-02, a plugin of the same name from another marketplace of the same name still gets the secrets.

## Notes for later plans

Final signatures:

```ts
// domain/option-values.ts
interface OptionOwner { readonly id: string; readonly key: string; readonly marketplace: string }
// domain/source-identity.ts
sourceIdentityOf(source: ParsedSource, place: string): string
// persistence/option-owner.ts
interface MarketplaceOrigin { name; source; marketplaceRoot; manifestPath }
optionOwnerOf(plugin: string, marketplace: MarketplaceOrigin): OptionOwner
// persistence/saved-options.ts
SavedOptions.of(owner: OptionOwner): SavedPluginOptions
// persistence/secrets-io.ts, which still uses owner.id
secretsOf(file: SecretsFile, owner: OptionOwner): SavedSecrets | undefined
writePluginSecrets(user, content, owner, { set, remove })
// persistence/config-write-back.ts
writePluginOptions(current, path, root, owner, { set, remove })
// orchestrators/plugin/shared.ts
savedHookOptions({ scope, cwd }) -> (marketplace, plugin, userConfig) => ResolvedOptions
// orchestrators/plugin/option-save.ts
OptionSaveRequest.scope?: Scope; InstalledPlugin.owner; the refusal reason "source mismatch"
// orchestrators/file-secrets.ts, orchestrators/skill-hooks.ts, orchestrators/plugin/configure.messaging.ts
InstallationPlace.owner; RecordedPlugin.origin; twoSourcesSentence(id: string): string
```

- In the source, plan 05-02 has to change `owner.id` to `owner.key` only at the four lookups and writes of `secrets-io.ts`, and not in its error texts. The callers already pass the owner. A save already takes only the records of one source.
- `orchestrators/file-secrets.ts` already compares the `owner.key` of the other scope, so the hint on a value that is a secret only through its file follows the source.
- Texts that change with 05-02: the paragraph "Secrets belong to the name" and the sentence "Secrets do not follow this rule" in `docs/env-vars.md`, the parts "Write a secret by hand", "Saved options after an uninstall", and the example of `pluginSecrets` there, and the first item of "Option Values" in `.planning/codebase/ARCHITECTURE.md`.
- Tests build a key with `savedKey(id, sourceRoot)` in `test/orchestrators/scope-state-seeds.ts`. In a feature file, the key of a folder marketplace is `demo@{home}/marketplaces/fixtures`.
- To have two sources in a scenario, publish `other` as a dir source with the manifest name `fixtures`, and add it with `/claude:plugin marketplace add {home}/marketplaces/other --scope project`.
- The scripted model plays one script for each start of Pi. A step that writes a second script does not start the count again.
- The step `the mcp implementation allows the project's plugin mcp servers` makes a new `mcp-adapter.json`, so it must stand before an install into the user scope.
- The catalog has 399 states, 418 presented rows, and 78,608 bytes now.
- `CHANGELOG.md`, `README.md`, and `.planning/PROJECT.md` do not tell of this change yet. Plan 05-13 does that.

## Self-Check: PASSED

Each file of `key-files` exists, and the five commits are on the branch.
