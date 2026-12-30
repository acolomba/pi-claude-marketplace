---
phase: 04-secrets-file-and-lifecycle
plan: 03
subsystem: plugin-options
tags: [userConfig, sensitive, secrets, hooks, pluginSecrets, mcp, skills, agents]
requires:
  - "isServerSecret and the reason `secret` of a held-back server, from plan 04-01"
  - "readSavedOptions and resolveOptions of the earlier phases"
provides:
  - "loadSecretsFile and secretsOf in persistence/secrets-io.ts: the one reader of claude-plugins.secrets.json"
  - "secretsJsonPath of ScopedLocations"
  - "SavedSecrets, the member secrets of SavedPluginOptions, and savedSecretText"
  - "ResolvedOptions that give a secret to hooks only, with its key in sensitive and not in mcpValues"
affects: [configure, install --config, uninstall, marketplace remove, load warnings, documentation]
actuals:
  tokens: 30642
  tasks: 2
  commits: 2
plan_head_before: b831551cae81c897145ed0ebadb5c433aba11a8b
plan_head_after: 0185780c65cfe55744f865ef1380db172679b26f
tech-stack:
  added: []
  patterns:
    - "A reader of secrets drops the error that it catches and gives a fixed reason, so no text of the file can leave it"
key-files:
  created:
    - extensions/pi-claude-marketplace/persistence/secrets-io.ts
    - features/step_definitions/plugin/secrets.steps.ts
    - test/persistence/secrets-io.test.ts
  modified:
    - extensions/pi-claude-marketplace/persistence/locations.ts
    - extensions/pi-claude-marketplace/persistence/saved-options.ts
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/domain/option-state.ts
    - features/hook/options.feature
    - features/plugin/configure.feature
    - features/skill/options.feature
    - features/agent/options.feature
    - features/mcp-server/saved-options.feature
    - test/persistence/locations.test.ts
    - test/persistence/saved-options.test.ts
    - test/domain/option-values.test.ts
    - test/domain/user-config.test.ts
    - test/domain/option-state.test.ts
    - test/domain/option-fill.test.ts
    - test/orchestrators/plugin-options.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - docs/output-catalog.md
    - docs/json-output.md
    - .agents/skills/cucumber/rules/steps.md
key-decisions:
  - "A key that the secrets file holds is never read from claude-plugins.json, also when the secret does not fit"
  - "A secret goes into values and sensitive and never into mcpValues, so content, servers, and process variables need no rule of their own"
requirements-completed: []
duration: 28min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 03: Hooks Read the Secrets File Summary

**A plugin's hooks get the secrets that the user wrote into `claude-plugins.secrets.json`, and no MCP server, skill, command, agent file, process variable, message, or log line gets them.**

## Accomplishments

- `loadSecretsFile` reads the file of the user scope only. A broken file gives one fixed reason. The parser's error is dropped, and nothing goes to the debug log.
- A sensitive option can have its value in either file. The secrets file wins, also while `claude-plugins.json` cannot be read.
- Every key of the plugin's entry in the secrets file is a secret, also when the plugin does not declare it as sensitive or does not declare it at all.
- When two keys give a hook one variable, the secret wins, because secrets come last in `values`.
- While the secrets file cannot be read, a sensitive option with no value in `claude-plugins.json` is refused with that file's reason. Every other option works as before.
- The option list and the count of an install take a secret as set.
- `domain/option-fill.ts`, the agents bridge, the judge of a server, and the option variables needed no change.

## Task Commits

1. **Task 1: a hook gets the value of a sensitive option from either file** - `9c492f3` (feat)
2. **Task 2: every value from the secrets file is a secret, and it wins** - `0185780` (feat)

The hook was green for both commits at the first try.

## How each new scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| A hook gets a secret from the user's secrets file after a reload | only `variable-hook` ran, with no `CLAUDE_PLUGIN_OPTION_TOKEN`; the run `reference-hook dummy-value-7` was missing |
| A hook gets the value of a sensitive option that stands in claude-plugins.json | the reload gave a `failed` row with `invalid options` and "token is sensitive, and claude-plugins.json cannot hold its value." |
| The option list shows an option with a secret as set and never shows the secret | `token` was not listed with the state `set` |
| The notices of an install name a secret that a server cannot get... (changed) | the count was `2` and not `1` |
| A value in the secrets file wins over the one in claude-plugins.json | `reference-hook plain-value-3` and not `reference-hook dummy-value-7` |
| The secret wins when two option keys give a hook one variable | `plain-value-3` and not `dummy-value-7` |
| A typed skill shows the fixed text for an option whose value comes from the secrets file | `Mode: fast`, the default |
| An agent loses the value of an option after one reload... | the file had the reference `Follow this note: ${user_config.note}` |
| An install holds a server back when the value of its option comes from the secrets file | the result had no `mcp-config-notices` row |

**The guard** "A secrets file in a project sets no option (D-PO4-01)" passes without the change. With the reader pointed once at the project's file it failed: the hook's run had the extra column `CLAUDE_PLUGIN_OPTION_TOKEN` with `dummy-value-7`. That change was put back before the commit.

## Checks

| Check | Result |
|-------|--------|
| adapter profile: `hook/options`, `plugin/configure` | 61 scenarios passed |
| adapter profile: `plugin/options`, `skill/options` | 57 scenarios passed |
| adapter profile: `slash-command/options`, `agent/options` | 15 scenarios passed |
| adapter profile: `mcp-server/saved-options` | 30 scenarios passed |
| builtin profile: `plugin/options` | 4 scenarios passed |
| builtin profile: `mcp-server/saved-options`, `mcp-server/builtin-options` | 24 scenarios passed |
| `npm run test:coverage:direct --` over the six changed sources, `option-fill.ts`, `plugin-options.ts`, and `delisted-plugins.ts` | exit 0 |
| `npx tsc --noEmit`, `npm run lint`, `npm run fallow`, `npm run check:features` | exit 0 |
| `grep -rln secretsJsonPath extensions` | `persistence/locations.ts` and `persistence/secrets-io.ts` only |

The feature files ran at most two at a time, so the closing run of the plan is split over several commands. Not run: `npm run check:merge` and `npm run check`. They belong to the gates after the merge.

## Deviations from Plan

1. **A step for the move of a value by hand.** The agent scenario needs the edit after the first call of the agent, and `check:features` refuses a `Given` after a `When`. `features/step_definitions/plugin/secrets.steps.ts` has one more step for it: `When the user moves the option ... by hand from claude-plugins.json to a secrets file with the mode ...`.
2. **`.agents/skills/cucumber/rules/steps.md` changed in both commits.** Its new sentence named the one setup step first. Since the move step writes the file too, it names the step file now.
3. **The rule on the shared variable is tested without `prepareHookEnv`.** The unit rows build the variables from `values` with the same expression, because `test/bridges/hooks/hook-env.test.ts` is not in the list of this plan. The scenario proves it through `prepareHookEnv`.
4. **The unit test for the remedies of a mixed refusal uses a sensitive option whose value has a line end.** A sensitive option with a value that fits gives no row now, so the old data proved nothing.

The commits change only files of the plan's list, and no file of plan 04-04. `package-lock.json` showed as modified when the worktree was made. It was put back with `git checkout`, and no commit holds it.

## Questionable decisions

1. **A secret counts while `claude-plugins.json` cannot be read.** The hook gets the secret, and the other options are refused. The secret wins in every case, so the other file cannot change the answer. The alternative refuses every option. From the plan. A change is one condition in `resolveInto`.
2. **The option list and `info` say `sensitive` for what the plugin declares.** An option that is not declared so and has its value in the secrets file is listed as set, with no word about the place. The alternative is one more field in the list. From the plan. A change touches the list, its texts, and the JSON contract.
3. **An undeclared secret that cannot be used gives no warning at a load.** A hook that names the key does not start and says that the option is not set. The alternative is a refusal with its own way out. From the plan. A change is one branch in `takeUndeclaredSecret` and a remedy that names the secrets file.
4. **A load says nothing about a server that it holds back because its option is a secret.** The notice comes with an install, an update, and `configure`. From the plan. A change adds a row to the load.
5. **Some ways out name `claude-plugins.json` for a fault in the secrets file**, and `configure` still refuses a sensitive option. Plans 04-05, 04-07, and 04-08 correct this. From the plan. No release has these states.
6. **The reader follows a link to a file that it can read, and a link with no target counts as a file that cannot be read.** The reader of `claude-plugins.json` does the same. From the plan for the first half. A change is one check.
7. **A refused key still takes the shared variable away from a secret.** When `ab` in `claude-plugins.json` does not fit and `AB` in the secrets file does, the hook gets no `CLAUDE_PLUGIN_OPTION_AB`, and the load names `ab`. This is the rule of D-PO1-04 for two plain keys, and D-PO4-04 speaks of two usable values only. The alternative lets the secret win here too. A change is one filter in `hookVariableRefusals`.
8. **An option that is not declared as sensitive keeps its plain value or its default while the secrets file cannot be read.** Nobody can know that the file holds a secret for it, so a hook can get the default in its place with no warning. This follows D-PO4-02. The alternative refuses every option of the plugin, which lets one broken file stop plugins with no secret. A change is one condition in `storeFaultOf`.
9. **A secret in `claude-plugins.json` comes after the plain values of that file.** So it wins a shared variable also when it stands first in the file. D-PO4-04 names no file. The alternative keeps the order of the file there. A change is one sort in `resolveInto`.

## For the next plans

- `SavedPluginOptions.secrets` is there only when the secrets file holds an entry for the plugin or cannot be read. `savedOptionsIn` gives the values of `claude-plugins.json` only.
- `loadSecretsFile` gives `absent`, `unreadable`, or `read` with the whole content. A writer can start from the content and keep the other members.
- The reasons are fixed texts: "claude-plugins.secrets.json cannot be read", `"pluginSecrets" in claude-plugins.secrets.json is not an object`, `the entry "<id>" of "pluginSecrets" in claude-plugins.secrets.json is not an object`, and "`<key>` must be a text in claude-plugins.secrets.json."
- A refusal with the cause `store` can come from either file now. A remedy that must name the file has to read it from the reason or get it in a new field.
- `sensitiveOptionSentence` is left for typed values only. Plan 04-07 removes that refusal.
- `ResolvedOptions.sensitive` is wider than the declaration. Whoever asks what the plugin declares must read the schema, as `option-state.ts` does.
- The comment of `prepareHookEnv` in `bridges/hooks/hook-env.ts` still says that the key later in the user's file gives a shared variable. The comment of `values` has the full rule. That file was outside this plan's list.
- OPTST-02 and OPTST-04 stay open until a command can save a secret.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three new files exist, and the two commits are ancestors of `HEAD`.
