# Phase 3: Install Values and Unset Options - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

A user can set options while installing a plugin. A plugin with missing values installs, says what is missing, and refuses only the parts that need the value. `configure` with no pair lists the options, `info` shows which are set, and tab completion offers what `configure` takes.

Out of this phase: a saved secret (Phase 4), so `--config` refuses a sensitive option with the sentence that `configure` has today; the form in the terminal (Phase 6), so `configure` with no pair prints the list there too; the delete of saved values at an uninstall (Phase 4).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

### Upstream evidence

- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, run in a sandbox. Section A is `install --config`, section B is `configure`. No scenario pins an item of its "Not verified" list.
- The roadmap asks for no research in this phase. The probe holds the texts to follow.

### Decision index

- **D-PO3-01:** An unset required option no longer makes a plugin partially available.
- **D-PO3-02:** The install says how many options are not set.
- **D-PO3-03:** `install --config KEY=VALUE`.
- **D-PO3-04:** What a hook, an MCP server, a skill, a command, and an agent do with an unset required option.
- **D-PO3-05:** `configure` with no pair lists the options.
- **D-PO3-06:** `info` shows the options.
- **D-PO3-07:** Tab completion.

### An unset required option (D-PO3-01; OPTREQ-01; builds D-PO-03, reverses D-PG10-06)

- The resolver gives no unsupported kind and no note for a required option without a value. The plugin is `available`, and it installs without `--partial`.
- The reason `{options not set}` goes out of every closed list, the JSON document, and the output catalog. No command gives it any more.
- A record that an earlier version of this code wrote can hold the kind `userConfig` for this reason. The one read of the record (`loadState`) leaves it out, and it reads the record as fully installable when no other kind remains. So `list`, `info`, `update`, and `apply` show such a plugin as fully installed, with no reinstall and no reset. The generation of `state.json` does not change. No command writes the record for this reason alone.
- A plugin that is partial for another reason stays partial for that reason.
- A `userConfig` that does not parse stays `unavailable` (D-PG10-05).
- The status cache keeps the state and its reasons, so its format number rises by one (D-PS-13).

### What the install says (D-PO3-02; OPTREQ-02)

- After a successful install of a plugin that declares options, the result has one line about the options that are not set, and none when each option has a saved value:

  ```text
  1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.
  2 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE.
  ```

- The words up to the dash are Claude Code's. The part in brackets is missing when no required option is unset.
- The count follows Claude Code (probe A6): an option without a saved value that fits counts, also when it has a declared default. A required option with a default counts as required. A saved empty text counts as not set. So the line can appear for a plugin that works completely, as in Claude Code.
- The line is information. It does not change the severity of the result and is no failure.
- The JSON form of the result holds the two numbers as fields of their own, next to the text.
- It covers the named plugin only. A dependency that the install brought in is not counted, as in Claude Code (probe A5). The notice of a held-back MCP server still names each server of such a dependency.
- `update`, `reinstall`, `enable`, `disable`, `apply`, and `import` say nothing about unset options, as in Claude Code (probe A8). The notices of held-back servers stay as they are.
- One module counts, and `configure`, `info`, and the install use it. Phase 4 adds the secrets there.

### `--config` (D-PO3-03; OPTCMD-01, OPTCMD-02)

- `--config KEY=VALUE` stands once for each option, anywhere after `install`. The value is split at the first `=`. The last pair of a key wins. The quote rule is that of `configure`: a quote encloses a whole value or a whole pair.
- `--config` with nothing after it, the form `--config=KEY=VALUE`, and a wrong quote are usage errors before any change. No usage error of `install` repeats any part of a line that holds `--config`, also not the errors that `install` has today (D-PO1-09).
- All other faults do not stop the install, as in Claude Code: a pair with no `=`, a key that the plugin does not declare, a value that its option refuses, an empty value, a sensitive option (until Phase 4), and a plugin that declares no options.
- All or nothing, as in Claude Code and as `configure` does: one refused pair saves none. The result names each refused key with its reason, says that no value was saved, and gives the `configure` command. A refused value makes the result a warning. In this case the line of D-PO3-02 still appears. Claude Code leaves it out there. The user needs both facts.
- The values are saved only after the install succeeded. A failed install saves nothing. The refusal for a plugin that is already installed is the one exception, see below.
- The install holds the lock of its own scope, and the write needs the lock of the user scope. The two are never taken one inside the other.
- The agent files of the plugin get the new values at the next load, with the hooks. No reinstall is needed.
- After the save, the MCP entries of the plugin follow the new values, as `configure` does, and the hooks use the values from the next `/reload`. The notices about held-back servers show the state after the save, so a server whose option came with `--config` is not reported.
- The conversions, the limits, and the texts are those of `configure`. There is one place that judges a pair.
- When the plugin is already installed, the pairs are saved too, as in Claude Code (probe A8). The row for the installed plugin stays as it is today, and the line on unset options (D-PO3-02) stands under it too, as in Claude Code, with or without `--config`.
- A save that fails after a good install (a held lock, a config that cannot be read) is reported like a refused pair, with its own reason. The install stays.
- `--config` belongs to `install` only. `import`, `update`, `reinstall`, and the LLM tools do not take it. Each command that refuses it names the flag as `--config` and never repeats the text after its `=` or after it (D-PO1-09). The form `<server>.<key>=<value>` of Claude Code for a `.mcpb` server is an undeclared key here.

### The parts that need the option (D-PO3-04; OPTREQ-03)

"Needs" means that the text of the part names a required option with no saved value and no default.

- **MCP server:** held back as today. Its notice names the option and `/claude:plugin configure`.
- **Hook:** refused at its run as today. The text of the notice names the option and `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE`, then `/reload`. The present text names a command that Pi does not have.
- **Skill and command:** the start is refused with the same sentence, on every way that starts one. D-PO-03, a decision of the maintainer, says that each part that needs an unset option is refused until it is set, and D-PO2-07 already does this for a value that does not fit. Claude Code sends the reference as text (probe D3). The licence for the divergence is D-PO-03.
- **Agent:** its file keeps the reference, as in Claude Code. pi-subagents reads the file itself, so nothing can refuse the start (D-PO2-05).
- A sensitive option keeps its fixed text in a skill, a command, and an agent, also when it is required and not set (D-PO2-01). Content never gets such a value, so a refusal would never end.
- A saved empty text counts as not set in the count and the list, and it refuses nothing: the part gets the empty text, as in Claude Code (probe B4).
- An optional option without a value keeps the reference in a skill and a command, as today.
- After the user saves a value and runs `/reload`, each refused part works.

### The list (D-PO3-05; OPTCMD-04)

- `/claude:plugin configure <plugin>@<marketplace>` with no pair prints, in every mode until Phase 6:

  ```text
  Options for demo@fixtures:
    url -- Server URL (required, set)
    depth -- Depth (optional, not set)
    token -- API token (required, sensitive, not set)

  Set values with /claude:plugin configure demo@fixtures KEY=VALUE.
  ```

- The words are Claude Code's (probe B1), in the order of the declaration. The list shows no value and no default. An option with a default and no saved value is `not set`.
- A saved value that does not fit shows `not usable` in place of `set`, and the reason follows on its own line. Claude Code shows `set`. The user must see why the plugin does not use the value.
- When the saved values cannot be read, the list shows that reason in place of a state for each option.
- A plugin with no options gives `demo@fixtures has no options to set.`
- A plugin that is not installed gets the failed row that `configure` with a pair gives today. A disabled plugin works like an enabled one. A plugin in both scopes gives one list for each scope when the two records declare different options, else one list.
- The JSON form holds each option as an object with its key, title, required, sensitive, and state. It holds no value.
- The list needs no lock, writes nothing, and uses no network.

### `info` (D-PO3-06; OPTCMD-05)

- The block of a plugin that declares options has one `options:` line, with each key and its state in the words of the list, such as `options: url (required, set), depth (optional, not set)`. It stands for an installed plugin and for one that is not installed, whose saved values count too.
- It replaces the note that names the unset required options. The D-PO1-08 lines about refused values stay.
- No value is shown.

### Tab completion (D-PO3-07; OPTCMD-05)

- After `configure`, completion offers the installed plugins that declare options, and then the option keys of the chosen plugin as `KEY=`, without the keys that already stand on the line. A sensitive option is left out until Phase 4 can save it.
- `configure <plugin>` alone is a complete command now, so Enter runs it as typed (D-CMR-01).
- Completion offers no scope flag after `configure`.
- `install` offers `--config` with its other flags, and nothing after it.

### Claude's Discretion

- The names of modules and types, and the split into plans.
- The exact JSON field names, in the style of `docs/json-output.md`.

</decisions>

<code_context>
## Existing Code Insights

- `domain/user-config.ts` (`resolveOptions`, `unsetRequired`, `refusalsOf`) and `domain/option-values.ts` (`typedOptionValue`) hold the rules. `domain/plugin-resolver.ts:832` makes the partial verdict.
- `orchestrators/plugin/configure.ts` judges the pairs, writes under the lock through `writeConfigUnderLock`, and calls `syncPluginOptionServers`. `edge/handlers/plugin/configure.ts` holds the quote rule.
- `shared/errors-bridges.ts` `UnsetPluginOptionError` has the text to correct. `shared/option-remedies.ts` holds the remedy sentences.
- `domain/option-fill.ts` chooses the text of an option in content, `orchestrators/content-fill.ts` has the closed list of refusals.
- `shared/completion-cache.ts:83` lists `options not set` in the format of the status cache.
- `edge/completions/provider.ts`: `REQUIRED_ARG_COUNTS` holds `["configure", 2]`.
- `orchestrators/reconcile/autoapply-setting.ts` is the model for a command that prints a list as plain text with a JSON form.
- `features/plugin/options.feature:77`, `:101`, `:126`, and `:508` rest on the old rule, and so do `features/mcp-server/options.feature:20`, `features/hook/failures.feature:208`, `features/plugin/usage-errors.feature:235`, and `features/plugin/command-completion.feature:85`.

</code_context>

<specifics>
## Specific Ideas

- A test for every closed list that loses the reason, not only for the ones that the compiler finds.
- A scenario with a record that holds the old kind: the release 0.24 form of `state.json` for a plugin that was installed with `--partial`.
- One scenario through all steps: install without a value, see the line, see the refused hook, `configure`, `/reload`, and the hook runs.

</specifics>

<canonical_refs>
## Canonical References

- `.planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md` (sections A and B)
- `.planning/PROJECT.md`: D-PO-01 to D-PO-03, D-PO1-01 to D-PO1-09, D-PO2-01 to D-PO2-08, D-PG10-05, D-PG10-06, D-PS-13, D-CMR-01
- `.planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-CONTEXT.md` and `.planning/phases/02-saved-values-in-skills-commands-and-agents/02-CONTEXT.md`
- `docs/output-catalog.md`, `docs/json-output.md`, `docs/env-vars.md`
- `.agents/skills/cucumber/SKILL.md`

</canonical_refs>

<deferred>
## Deferred Ideas

- Completion of `--config` keys and of the choices of an option.
- A way to remove a saved value by a command. Claude Code has none (probe B4).
- The `--values-stdin` form of Claude Code. Pi has no command line for this extension.

</deferred>
