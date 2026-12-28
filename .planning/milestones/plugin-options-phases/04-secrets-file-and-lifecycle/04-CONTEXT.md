# Phase 4: Secrets File and Lifecycle - Context

**Gathered:** 2026-12-27
**Status:** Ready for planning, after Phase 3 is built

<domain>
## Phase Boundary

A user saves a secret with `configure` or `install --config`. It sits in a file that only the user can read, reaches the plugin's hooks, and shows in no output of the extension. The saved values and the secrets of a plugin go away with its last installation and survive everything else.

Out of this phase: a secret in an MCP server (Phase 5), and the form with a masked field (Phase 6).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. The maintainer decided D-PO-01 (user scope only), D-PO-02 and D-PO-04 (secrets in MCP servers), and that a typed secret is accepted when Pi records it nowhere (OPTCMD-06). Every other decision here is in `tmp/plugin-options-questionable-decisions.md`.

### Evidence

- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, sections A2, C2, C4, C5, D1, D3, and E. "Probe C2" names its section. No scenario pins an item of its "Not verified" list.
- `.planning/spikes/029-*`: Pi 1.11.0 writes no typed command line to disk, in the terminal, in RPC mode, and in print mode. So the research and the first decision of the roadmap are done.

### Decision index

- **D-PO4-01:** The secrets file.
- **D-PO4-02:** Which of the two stores counts, and what makes a value a secret.
- **D-PO4-03:** `configure` and `--config` save a secret.
- **D-PO4-04:** Who gets a secret in this phase.
- **D-PO4-05:** No output shows a secret.
- **D-PO4-06:** The last uninstall deletes the values and the secrets.
- **D-PO4-07:** Everything else keeps them.

### The secrets file (D-PO4-01; OPTST-02; amends NFR-10)

- The file is `<user scope root>/claude-plugins.secrets.json`, beside `claude-plugins.json` and Pi's own `auth.json`. It is outside the extension's folder, which `reset` deletes. The name tells a user who syncs the folder what to leave out.
  — **Reversibility:** costly. Another place later needs a move of the users' files.
- The shape is that of Claude Code's `.credentials.json` (probe C2): `{ "pluginSecrets": { "demo@fixtures": { "token": "…" } } }`. Every secret is a text: the number 7 is `"7"`, and the boolean yes is `"true"`. A typed value of an option with `multiple` is one text too, as in `claude-plugins.json`.
- The file has mode 0600 from the moment it exists. The temporary file of the atomic write has the mode from its creation too. `write-file-atomic` takes the mode of an old file when no mode is given, so the writer names the mode each time. A save sets 0600 on a file that had a wider mode.
- A load reads a file with a wider mode, changes nothing, and says nothing, as in Claude Code. On Windows, the mode has no effect, and the document says so.
- A save keeps the file's other fields, other plugins, and other keys.
- The file cannot be read, is not JSON, or has the wrong shape: a save is refused and the file stays as it was (OPTST-05). Claude Code replaces such a file with a new one, which loses the secrets of every other plugin. The licence for the divergence is OPTST-05.
- Every write happens under the lock of the user scope.
- NFR-10 in `.planning/PROJECT.md` and `AGENTS.md` names the file as one more root that the extension may write.

### Two stores (D-PO4-02; OPTST-05; amends D-PO1-02, D-PO1-03)

- One reader gives both stores to the one resolver. For one option, a value in the secrets file wins over a value in `claude-plugins.json` (probe C5).
- A value is a secret when the plugin declares the option as sensitive, or when the value comes from the secrets file. Every reader treats it as one, whatever the plugin declares now.
- A value of a sensitive option in `claude-plugins.json` is used now, as in Claude Code (probe C5), and it is treated as a secret. The refusal of Phase 1 and its remedy go away: they existed because no other store was there. This keeps a plugin working when an update makes an option sensitive.
- The next save of such an option writes the value to the right file and takes the key out of the other one. No load moves a value.
- A text in the secrets file is judged with the rules of the option's type, limits, and choices (D-PO1-02). A text that does not fit refuses the option, with a reason that holds no value.
- An entry that is no text refuses this option only. An entry of a plugin that is no object makes the secrets of that plugin unreadable. A file that cannot be read makes the secrets of every plugin unreadable. Then each sensitive option without a value in `claude-plugins.json` is refused, with the reason that names the file. An option that is not sensitive goes on with its own store. Claude Code says nothing there.
- The warning row of a load (D-PO1-08), `configure <plugin>`, and `info` report the same states for a sensitive option as for the others: set, not set, not usable.
- `JSON.parse` puts a piece of the text into its error message. No error, cause, or debug line may carry that message for this file, and for `claude-plugins.json` when a sensitive value can be in it.

### Saving (D-PO4-03; OPTCMD-06)

- `configure` and `--config` take a sensitive option as any other. The conversions, the limits, and the refusals are the same. Claude Code repeats the typed text in some refusals, also for a secret (probe A2). Here no text repeats it (D-PO1-09).
- One command can save both kinds. Every pair is judged and both files are read before the first write. The secrets go first, as in Claude Code. When the write of `claude-plugins.json` then fails, the row says that the secrets were saved and the other values were not. The command is safe to repeat.
- Completion offers the keys of sensitive options too, and nothing after the `=`.
- The document warns about the ways in which a typed line can still stay: the shell's history for `pi -p`, the terminal's own scrollback, and Pi's input history in memory.

### Who gets a secret (D-PO4-04)

- **Hooks:** `CLAUDE_PLUGIN_OPTION_<KEY>` and `${user_config.KEY}` in exec form, in plain text, in the process of that plugin's own command hooks only (probe D1). The rules of Phase 1 for a refused option stay. When two keys give one variable, the secret wins (probe D1).
- **Skills, commands, and agents:** the fixed text of Claude Code, as today (D-PO2-01). It now also stands for an option that is not declared as sensitive and whose value comes from the secrets file.
- **MCP servers:** a server that names a secret stays held back under pi-mcp-adapter and unregistered under Pi's built-in MCP, until Phase 5. Its notice says that this server cannot get a secret yet. No process variable of D-PG10-11 ever holds a secret. This also covers an option whose value was in `claude-plugins.json`, was not declared as sensitive, and now is: the next pass removes its variable.
- A background child reads the files itself, as it does today.

### No output shows a secret (D-PO4-05; OPTST-04)

- The rule covers every text that the extension itself makes: results, rows, notices, errors with their causes, debug lines, JSON output, session entries, `state.json`, and the status cache.
- What a plugin's own hook prints is the plugin's text. Claude Code shows it as it is, and so do we. The document says so.
- One scenario saves a secret, goes through each command that names the plugin, one failing command among them, and then looks for the secret in the output, in Pi's environment, and in every file that the extension writes. It finds it in the secrets file only.

### The last uninstall (D-PO4-06; OPTLIFE-01)

- `uninstall` deletes the plugin's entry in `pluginConfigs` and in `pluginSecrets` when no installation is left. `--keep-data` keeps the data folder only, as in Claude Code (probe E). `prune` and the members that an uninstall removes with the plugin follow the same rule, and so does `marketplace remove` for each plugin that it uninstalls. A full removal also covers each plugin whose declaration it takes out of the config, so the second try after a partial removal leaves nothing behind (added on 2026-12-27, while 04-04 was built).
- An installation is left when the other scope records the plugin, enabled or disabled, or declares it in its config. Trust does not matter here: the rule only ever keeps.
- When the record or the config of the other scope cannot be read, both stay, and the row says so.
- An empty entry goes away with its key. The rest of both files stays.
- **Other projects.** Pi has no list of the projects that have a plugin. Claude Code has one and keeps the values while another project has the plugin. So an uninstall in project scope can delete values that another project still uses. The row of such an uninstall says that the saved options were deleted and that another project with the plugin needs them again. The licence is this capability gap. An uninstall in user scope says nothing, as in Claude Code.
- The deletion comes after the uninstall is saved, under the lock of the user scope, and never inside the lock of the project scope. In user scope, the same lock is not taken a second time while it is held.
- The deletion needs only the user scope's two files. A project config that cannot be read, or a missing `claude-plugins.json` (D-NBC-06), does not stop it, and it never makes a missing file.
- When the deletion fails, the uninstall stays a success with a warning that names the plugin, the file, and what to do, after Claude Code's texts (probe E). It names no value and no key.
- `marketplace remove` says that the removal also deletes the saved options, as Claude Code does, when it deleted any.

### Everything else keeps them (D-PO4-07; OPTLIFE-02)

- `update`, `reinstall`, `disable`, `enable`, `import`, `autoapply`, and `reset` keep both. An update that drops or changes an option keeps the old value under its key.
- `apply` keeps both, also when it uninstalls a plugin that the user took out of the config. The user edited a file there and did not ask for an uninstall. The same holds for a load with `autoapply`.
- An uninstall that fails or is rolled back deletes nothing.

### The agent's discretion

- The wording of rows and notices beyond the texts that this file gives.
- Where the reader of the secrets file sits in `persistence/`.

</decisions>

<code_context>
## Existing Code Insights

- `persistence/saved-options.ts` is the one reader of saved values. `resolveOptions` in `domain/user-config.ts` joins them with the declared options, and its result has the set `sensitive`.
- `domain/option-values.ts`: `typedOptionValue` and `savedOptionText`, with `sensitiveRefusal`, which goes away.
- `shared/option-remedies.ts` says that `claude-plugins.json` cannot hold a sensitive value. That text and its branches change.
- `mcpOptionBlock` in `domain/claude-mcp-variables.ts` judges a server for the stage, the sync, and the built-in registration. It needs the case of a usable secret that a server cannot get yet.
- `orchestrators/plugin-options.ts` sets the process variables. It must leave out every secret.
- `writeConfigUnderLock` in `orchestrators/reconcile/config-setting.ts` is the writer under the lock.
- `orchestrators/plugin/uninstall.ts` (`createUninstallPlugin`, `sweepOrphans`, `finalizePrunedMembers`), `prune.ts`, and `orchestrators/marketplace/remove.ts` uninstall plugins. `apply` reaches `uninstall` too, so the deletion must depend on the caller.
- `atomicWriteJson` in `shared/atomic-json.ts` names no mode.
- Locks have `retries: 0` and cannot be taken twice.

</code_context>

<canonical_refs>
## Canonical References

- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`
- `.planning/spikes/029-*/README.md`, `.planning/spikes/030-adapter-runtime-registration/README.md`
- `.planning/PROJECT.md`: NFR-10, D-PO-01 to D-PO-04, D-PO1-01 to D-PO1-09, D-PO2-01, D-PO2-07, D-PO3-01 to D-PO3-07, D-PG10-11, D-NBC-06, D-SI-01, RST-01 to RST-08
- `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`

</canonical_refs>

<deferred>
## Deferred Ideas

- The system's keychain. Claude Code uses it on macOS. Pi's own `auth.json` is a file with mode 0600 too.
- A command that deletes one saved value or one secret.
- Taking known secrets out of tool results: Phase 5 decides it, because spike 030 found it with MCP servers.

</deferred>
