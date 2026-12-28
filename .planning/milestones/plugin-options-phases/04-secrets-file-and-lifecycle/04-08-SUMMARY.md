---
phase: 04-secrets-file-and-lifecycle
plan: 08
subsystem: plugin-options
tags: [userConfig, secrets, completion, remedies, configure]
requires:
  - "configure and install --config save a sensitive option, from plan 04-07"
  - "correctSavedOptions(file) and the texts of plan 04-05"
provides:
  - "Tab offers every option key of a plugin after configure, the sensitive ones too"
  - "One remedy, the configure command, for each option that the plugin declares"
  - "undeclaredKeysOf in domain/user-config.ts, in place of unsavableOptionsOf"
affects: [secret prompts, documentation]
actuals:
  tokens: 15521
  tasks: 2
  commits: 2
plan_head_before: 334c86b4bb0b755f0cb4fdcf513b76de4af971e3
plan_head_after: 7e3f562e6cddebcef2fda5f6826bcf457b8e6afa
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/json-output.md
    - docs/output-catalog.md
    - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/edge/completions/data.ts
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/option-remedies.ts
    - features/hook/options.feature
    - features/plugin/command-completion.feature
    - features/plugin/configure.feature
    - features/plugin/options.feature
    - test/architecture/flag-catalog-drift.test.ts
    - test/domain/user-config.test.ts
    - test/edge/completions/data.test.ts
    - test/edge/completions/provider.test.ts
    - test/orchestrators/edge-deps.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/option-remedies.test.ts
key-decisions:
  - "Every declared option has the one remedy that names configure, which chooses the file by itself (D-PO4-03)"
  - "The remedy by hand names the secrets file for an undeclared key that stands there (D-PO4-02)"
requirements-completed: []
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 08: Every Text Offers Configure for a Secret Summary

**Tab offers the key of a sensitive option, and the warning of a load, the message of a waiting hook, and the option list name the `configure` command for it, as for every other option.**

## Accomplishments

- After `configure <plugin>@<marketplace>`, the menu has every option key of the install record, in the order of the manifest. Nothing is offered after the equals sign, a declared default included. `edge-deps.ts` imports no reader of saved values.
- `optionRemedies` has two branches: the command for each declared key, and the way by hand for a key that the plugin does not declare. The two sentences on sensitive options are gone.
- The option list names the command for a plugin with only sensitive options too.
- `undeclaredKeysOf` takes the place of `unsavableOptionsOf`.
- The output catalog and `docs/json-output.md` say the same. `schema/` did not change, and no pinned count did.

## Task Commits

1. **Task 1: Tab offers the key of a sensitive option** - `d0038fc` (feat)
2. **Task 2: every text about a sensitive option names the command** - `7e3f562` (feat)

The hook was green for both commits at the first try.

## How each scenario failed without the change

| Scenario | How it failed |
|----------|---------------|
| `plugin/command-completion.feature`, "Tab offers the option keys of a plugin, sensitive ones too, and nothing after the equals sign" | the menu had `url=` and `depth=`, and no `token=` |
| `hook/options.feature`, "A hook that needs a sensitive option that is not set names the command that saves it" | both messages ended with "token is sensitive, and claude-plugins.json cannot hold its value." |
| `plugin/options.feature`, "A reload names the command for a secret that does not fit, and the command repairs it" | the second cause was "Remove count from the entry of demo@fixtures in "pluginConfigs" in the user's claude-plugins.json, and then run /reload." |
| `plugin/configure.feature`, "The option list of a plugin with only sensitive options names the command" | the last line was missing |

The first scenario failed at the menu, before its check of the text after the equals sign. That check was seen to fail on its own: with an item for the declared default planted in `getOptionKeyCompletions`, Tab gave `token=dummy-value-7` and not `token=dummy`. The planted item was taken out before the commit.

## The search for a text that sends a secret into the wrong file

Every text in `edge/`, `shared/`, `orchestrators/`, `bridges/`, `domain/`, and `persistence/` that names `pluginConfigs`, `claude-plugins.json`, or a sensitive option was read. None tells the user to write a secret into `claude-plugins.json`:

- The one remedy by hand is for a key that the plugin does not declare. It names the secrets file when the key stands there.
- The refusal of an empty value and the sentences on a deletion name the entry to delete, each with its own file.
- "Correct the user's claude-plugins.json" stands only for that file when it cannot be read.

## Checks

| Check | Result |
|-------|--------|
| adapter profile: `command-completion` and `secrets` | 41 scenarios passed |
| adapter profile: `hook/options` and `mcp-server/saved-options` | 55 scenarios passed |
| adapter profile: `plugin/options` and `configure` | 86 scenarios passed |
| builtin profile: `plugin/options`, `secrets`, `mcp-server/saved-options` | 22 scenarios passed |
| `npm run test:coverage:direct --` over the nine changed sources | exit 0, full coverage |
| `test/architecture/**/*.test.ts` | 1130 passed |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| `grep` for "cannot hold its value" in `extensions`, `test`, `features`, `docs` | absent |
| Commit hook `npm run check:commit`, both commits | passed |

The feature files ran at most two at a time in the adapter profile, because a merge check used the same machine. Not run: `npm run check:merge` and `npm run check`. They belong to the gates after the merge.

## Deviations from Plan

1. **[Rule 2 - Missing] The remedy by hand names `claude-plugins.secrets.json` for an undeclared key that stands there.** The plan accepted the wrong file as an assumption. But a value from the secrets file is a secret (D-PO4-02), so the old text told the user to write a secret into `claude-plugins.json`, against the prohibition of this plan. `UnusableOptions` has the optional member `undeclaredSecrets` for it, and only `unsetOptionError` gives it. Unit rows prove it, and no scenario does: a hook message is cut after 200 characters, as in Claude Code, and the name of the file comes later. Only the debug line of an asynchronous hook shows the whole text. A scenario was written, and it was taken out when it showed this.
2. **The scenario on Tab types `dummy` after `token=`, and its `token` option has the default `dummy-value-7`.** The plan asked for no menu alone. With a bare `token=`, a second Tab gives Pi's own completion of file names, `token=.pi/`, for every option. So the scenario types a text that no file name starts with.
3. **The catalog has one sentence more.** The section on a value that does not fit now covers secrets too, so it says that a skill, a command, or an agent that names a sensitive option still runs.

The commits change exactly the files of the plan's list. `package-lock.json` showed as modified when the worktree was made. It was put back, and no commit holds it.

## Questionable decisions

1. **A secret that does not fit gets the command, and no text names the file that holds it.** From the plan. The user sees the rule of the option and one command. The command saves the new value in the right file and takes the old one out of the other. One reason names the file by itself: a value that is no text "must be a text in claude-plugins.secrets.json". The alternative names the file of each value that does not fit, for a user who wants to correct it by hand. It needs a `file` on the refusals with the cause `value`, and one more sentence.
2. **The command stands with no warning about a secret on a command line.** From the plan. Spike 029 measured that Pi keeps a typed line in memory only, and the documents say more. The alternative is one more sentence in each text about a sensitive option. A change needs the information again whether an option is sensitive in `optionRemedies`.
3. **Tab offers a key that `configure` can still refuse in one scope.** When the two installed versions of a plugin declare a key differently, a value must fit both. This was so before for options that are not sensitive. The alternative leaves such a key out, and the user then does not learn why.
4. **The hook message about an undeclared key does not show the file to correct**, because of the cut after 200 characters. This was so before this plan. A shorter sentence would show it, and it changes the pinned texts of the load warning and of the MCP notices too.

## For the next plans

- **04-09:** `docs/env-vars.md` line 401 still says that Tab does not offer a sensitive option. The row D-PO3-07 in `.planning/PROJECT.md` says that completion leaves sensitive options out. `docs/env-vars.md` line 482, `docs/mcp-compatibility.md` line 643, and `docs/hooks-compatibility.md` line 1382 describe the older refusal of sensitive options.
- The scenario titles that documents can cite changed: `features/plugin/command-completion.feature` line 232 and `features/hook/options.feature` line 728. The lines after 253 in `command-completion.feature` moved by five.
- `optionRemedies` takes `id`, `keys`, `savedRefused`, `undeclared`, and the optional `undeclaredSecrets`. A form for secrets needs no change there while its command stays `configure`.
- Pi completes file names after an equals sign when the user presses Tab. It does so for each option, and it reads no saved value.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-04-26 has its scenario and the rows of the provider, and T-04-27 has the one remedy, the search above, and deviation 1.

## Self-Check: PASSED

Both commits are ancestors of `HEAD`, every changed file exists, and the closing checks ran on the committed tree.
