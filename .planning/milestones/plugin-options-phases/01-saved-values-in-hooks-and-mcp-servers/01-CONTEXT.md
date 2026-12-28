# Phase 1: Saved Values in Hooks and MCP Servers - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

A user sets a non-secret option of an installed plugin with `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE`. After `/reload`, the plugin's hooks and MCP servers use the saved value instead of the declared default. A saved value that cannot be used refuses the parts that name the option, with a reason.

Out of this phase: saved values in skills, commands, and agents (Phase 2); `install --config`, the option list, option keys in tab completion, and the rule for a required option that is not set (Phase 3); secrets, and what an uninstall does with saved values (Phase 4); the form (Phase 6).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

### Upstream evidence

- `01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, run in a sandbox. One plan task adds it to `docs/research/`. "Probe A1" below names its section. No scenario pins an item of its "Not verified" list.

### Decision index

- **D-PO1-01:** The place: `pluginConfigs` in the user scope's `claude-plugins.json`, in the shape of Claude Code's settings file.
- **D-PO1-02:** How a typed value is converted, and when a saved value fits its option.
- **D-PO1-03:** One resolver gives every reader the saved value, the default, or the refusal.
- **D-PO1-04:** Hooks: an option without a usable value refuses each hook that names it.
- **D-PO1-05:** MCP servers: held back in `mcp-adapter.json`, not left out, while an option has no usable value.
- **D-PO1-06:** When a changed value reaches pi-mcp-adapter.
- **D-PO1-07:** The command `configure`.
- **D-PO1-08:** What the load, `list`, and `info` show.
- **D-PO1-09:** No message repeats a value.

### The place (D-PO1-01; OPTST-01, OPTST-03)

- The values sit in the user scope's base config `claude-plugins.json`, as Claude Code keeps them in `~/.claude/settings.json` (probe C1):

  ```json
  { "pluginConfigs": { "demo@fixtures": { "options": { "mode": "slow", "count": 3 } } } }
  ```

  — **Reversibility:** one-way — users edit and sync this file by hand, so another shape later needs a migration.
- A string, a directory, and a file are a JSON string, a number is a JSON number, and a boolean is `true` or `false`. An array of texts is a valid value of a `multiple` option.
- `claude-plugins.local.json` holds no values. D-PO-01 names the base config only, and Claude Code's user settings have no local layer. Reading the local file later would only add to this.
- `pluginConfigs` in the user's local file and in both files of a project is never read, with no message, as in Claude Code (probe C3).
- The config schema does not type `pluginConfigs`, so a bad entry never makes the whole config invalid. An own reader in `persistence/` checks it, and its unit is as small as it can be:
  - The config file cannot be read or is invalid, or `pluginConfigs` is not an object: the store is unreadable for every plugin.
  - The entry of a plugin, or its `options`, is not an object: the values of that plugin are unreadable.
  - One value does not fit: only that option is refused (D-PO1-02).
  - No file, no `pluginConfigs`, no entry, no `options`, and an id in another spelling: nothing is saved, with no message.
- Claude Code ignores the user's whole settings file for one malformed entry (probe C4). Here that would switch off every plugin, and OPTST-05 asks that the plugin's other parts work.
- A write keeps every other field of the file, of `pluginConfigs`, and of the plugin's entry, undeclared keys included. Each existing writer of `claude-plugins.json` keeps `pluginConfigs`: `install`, `enable`, `disable`, `uninstall`, `import`, `autoapply`, `apply`, `reset`, and the marketplace commands. Phase 4 decides what an uninstall deletes.

### Values (D-PO1-02; OPTCMD-03, OPTST-05)

- **Typed text** follows Claude Code's `--config` (probe A1, A2) and the two limits of its `configure` (probe B3):
  - The first `=` ends the key. A key is compared as typed. The value is trimmed.
  - A number is what JavaScript's `Number()` makes of the text, and it must be finite and inside `min` and `max`, both included.
  - A boolean is `true`, `1`, `yes`, `on`, or `false`, `0`, `no`, `off`, in any letter case.
  - A choice must equal one of the declared texts, in the same letter case.
  - A directory and a file are saved as typed. The path is not checked, not made absolute, and `~` stays.
  - A `multiple` option takes one text. A list needs a hand edit until the form of Phase 6.
  - An empty value is refused, and the reason says that a hand edit of the file removes a saved value.
  - A value with a line end, and one of more than 65,536 characters, is refused. `configure` also refuses a value that the environment variable of its hooks cannot hold (over 131,072 bytes with the name): the resolver would refuse it, and the reason for this difference from Claude Code is a limit of the operating system.
  - When one key comes twice, the last pair counts. Each pair is checked.
- **A saved value fits** when its text would pass the rules above. Its text is `String(value)`. So `"3"` fits a number and `"yes"` fits a boolean. An array fits a `multiple` option only, when each item fits. `null` and an object never fit. A saved `""` fits a string, a directory, or a file, and the component then gets an empty text.
- A component gets the text of the saved value, as in Claude Code: `3.5`, `true`, and the items of a list joined with commas (probe D1).
- A saved value that does not fit is refused (OPTST-05). This is a divergence: Claude Code uses such a value as it is, except for a choice in an MCP server (probe C4). The approved requirement licenses it.
- A saved key that the plugin does not declare reaches its hooks, and its MCP servers when it declares any option, as in Claude Code (probe C4, D1, D2). Its name must match the pattern of a declared key.
- A value for a sensitive option in `claude-plugins.json` is refused until Phase 4 decides about it. Claude Code uses it (probe C5).

### One resolver (D-PO1-03; OPTST-05)

- One module turns the declared options and the saved values into what a component reads. Every reader takes it from there, and none reads the store by itself. For each option: a saved value that fits wins over the default, and a refused one gives no value and never the default. An option carries the reason of its refusal, and the reason never holds the value.
- With an unreadable store, each option that the plugin declares is refused, also one with only a default, because nobody knows whether the user saved a value.
- A record whose stored `userConfig` does not parse keeps the rule and the text of D-PG10-25.
- Skills, commands, and agents keep the declared defaults until Phase 2, so their stage resolves with no saved value.
- The store is read again at each load and at each command, and never kept between them. No install record holds a value (D-PG10-23).

### Hooks (D-PO1-04; OPTUSE-01, OPTST-05)

- A command hook gets `CLAUDE_PLUGIN_OPTION_<KEY>` for each option with a usable value, and `${user_config.KEY}` is filled in the `command` and the `args` of an exec-form hook, on both lanes. Defaults still count (D-PG10-19). `http`, `prompt`, `agent`, and `mcp_tool` hooks take no option value, as in Claude Code (probe D1).
- A hook that names a refused option does not start. It fails as a hook error with the reason, and the event goes on. A hook names an option when its command or an argument holds `${user_config.KEY}`, or the variable name `CLAUDE_PLUGIN_OPTION_<KEY>`. Without the second rule, a shell-form hook would run with an empty value and no word to the user.
- The second rule also holds for a record that D-PG10-25 calls unreadable, so both cases behave alike.
- A hook's environment has no `CLAUDE_PLUGIN_OPTION_<KEY>` of a refused option, also when the user's shell exports one.
- When two keys give one variable name (`ab`, `AB`), the saved key that is later in the file gives the value. When one of the two is refused, there is no variable, and a hook that names it does not start. A refused key that the plugin does not declare never takes the variable of a declared option.
- A script that reads the variable in its own file cannot be seen from here. It gets no variable, and the warning of the load tells the user.
- The hooks in a skill's frontmatter get no plugin option, as in Claude Code (probe D3): no `CLAUDE_PLUGIN_OPTION_<KEY>` variable, and `${user_config.KEY}` stays as written in both forms, with no refusal. Today they get the declared defaults. That rests on an assumption of an earlier research (`10-RESEARCH.md`, A5) that the probe disproves, and no decision covers it. No release has these hooks yet, so no user loses anything.
- When a plugin hook and a skill hook are equal, one run is left, with the skill's environment (D-RG10-03). It gets no option.

### MCP servers (D-PO1-05; OPTUSE-04, OPTST-05)

- Under pi-mcp-adapter, a server whose option has no usable value is written and held back: its entry has `disabled: true` and the marker member `withheld` of D-PG10-25. Until now the stage left such a server out, so only a reinstall brought it back. The rule is the same for each reason: a required option is not set, a saved value is refused, a key is not declared, the store or the record cannot be read, or a value at the start of `command` or of an argument is a home path that the adapter would expand (D-PG10-11). — **Reversibility:** costly — released entries carry the marker, and a change needs a step that rewrites them.
- One function decides whether a server is held back, from its declared config in the install record and the resolved options. The stage, the start of the extension, the load, and `configure` use it.
- An entry holds a reference to each option that it names, also for an option without a value.
- An entry comes back with exactly its earlier content, so pi-mcp-adapter asks for no new approval of a project server. A server that the user disabled stays disabled. The one exception is the OAuth decision (D-PO1-06): when a header value stops being empty, `auth` comes back and the adapter asks again.
- When the user enables a held-back server with the adapter's own command, that is the user's last choice. The server is held back again, and it runs when its option has a usable value.
- The notice `MCP server left out.` says that the server is held back, why, and which command sets the option.
- Under Pi's built-in MCP such a server is not registered, as today. It registers at the next load after its option has a usable value.
- As in Claude Code, `${NAME}` and `${NAME:-text}` inside a value that reaches an MCP server are filled from Pi's environment (probe D2). A name that is not set stays as written, and so does each `${CLAUDE_*}` and `${user_config.*}` name. A name that starts with `PI_CLAUDE_MARKETPLACE_` also stays as written, so a value cannot read an option of another plugin. The value is filled before it is judged. The rule for credential names holds (AVAR-05). One process variable serves every field of a plugin, so a name that is withheld in a remote field may be withheld in a stdio field too. In a hook, the text of a value is not read again.
- A server that release 0.24 left out has no entry. One `reinstall` brings it back, and the documents and the CHANGELOG say so.

### When a changed value arrives (D-PO1-06; OPTST-01, OPTUSE-04)

- A changed value arrives at `/reload`, as in Claude Code (probe D4). pi-mcp-adapter reads its config file and starts servers in its own `session_start`, before this extension's load. So `configure` sets the process variables and brings the held-back entries up to date itself, for the user scope and for a trusted project, one scope after the other under its own lock. Then one `/reload` is enough.
- The start of the extension does the same for the user scope, as it does today for D-PG10-25.
- `session_shutdown`, for any reason but `quit`, does the same for both scopes. When pi-mcp-adapter loads first, only this point is early enough for a hand edit of the file (research, question 1).
- For the project scope, both also happen in this extension's `session_start`, as soon as Pi's trust answer is there, and not only at the load. This amends D-PG10-23. An untrusted project still feeds nothing into the process environment.
- One case stays open and goes into the documents: when pi-mcp-adapter loads first, each fresh start of Pi in a trusted project gives the project's servers an empty text for every option until one `/reload`. Release 0.24 behaves the same way. The plans do not read Pi's saved trust decision in the factory.
- An option that loses its usable value keeps its process variable until the next `session_shutdown`, `session_start`, start, or load. The step after each command must not remove it, because pi-mcp-adapter still holds the enabled entry.
- The OAuth decision of an entry (D-08-04) depends on whether a header value is empty. It is taken again with the current values wherever the held-back state is.
- The `caFile` that a user set on an entry stays when the user changes an option value, because the user chose the new address. `reinstall` decides it again (D-PG9-14).

### The command (D-PO1-07; OPTCMD-03)

- `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]`. Claude Code has no such form: its shell command takes a JSON object on stdin, and its slash command opens a dialog. Pi has no shell command, so the pairs stand in the slash command, with the rules of `--config` for one pair and those of `configure` for the whole.
- There is no `--scope` and no `--local`, because there is one set of values. Each flag is an unknown flag.
- It reads the plugin's install records in both scopes. A plugin without a record fails with `{not installed}`. A disabled plugin works like an enabled one (probe B2). A key is known when a record declares it, and a value must fit the option of every record that declares the key.
- One refused pair saves nothing. Undeclared keys are checked first, and the result names all of them and the known keys. Then the result names each refused value. The sentences are those of Claude Code's `configure` (probe B3), with the key in place of the title, because a user types keys. Options that the command does not name keep their values (probe B3).
- A sensitive option is refused until Phase 4.
- The write goes to the user scope's base config under the user scope's lock, also for a project plugin. The command refuses and leaves every file as it is when a config is invalid (D-03), when the store or the plugin's entry is unreadable, when a record's options cannot be read, and when the write would create a base config whose absence protects installed plugins (D-NBC-06).
- A saved value that does not fit does not block a save of another option (probe A8), and a new value replaces it.
- A value that is already saved gives the same result as a new one, as in Claude Code.
- The result is a cascade with one row for each installed scope, the new status `configured`, and the `/reload` hint for an enabled plugin. The notices name each server that is still held back. A refusal is one `(failed)` row with its own `cause:` line for each refused key.
- The write of the value is the point after which the command succeeds. When an entry of `mcp-adapter.json` cannot be brought up to date after it, the row stays `configured` with a warning, and the next `/reload` repairs the entry.
- `configure` with no pair is a usage error in this phase. Phase 3 makes it list the options.
- Tab completion offers the verb and the installed plugins, through the code that the other verbs use.
- The command passes the scope-roots gate and the generation gate as the other writing commands do.

### What the load, `list`, and `info` show (D-PO1-08; OPTST-05)

- Claude Code says nothing about such a value outside its debug log. OPTST-05 asks for a reason, so this follows the row of D-PG10-25.
- A load shows one warning row for each enabled plugin that has a refused value or whose values cannot be read. Its cause names each option, the reason, and the way out: `configure` for a value, and the file and the member for a store that cannot be read. An invalid config file keeps its own failed row.
- `list` and `info` show the reason on the plugin's row, disabled plugins included, and `info` names each refused option.
- Values that cannot be read show `{unreadable}`. A refused saved value, and in the result of `configure` an undeclared key or a refused value, show one new token of the closed set, `{invalid options}`.

### No message repeats a value (D-PO1-09)

- No output, error, or debug line of this phase repeats a value that a user typed or saved: not a refusal, not a usage error, not an unknown-flag error, and not the cause of a failed write. Claude Code's `configure` keeps the same rule (probe B3). Pi writes this extension's results into the session file in JSON and RPC mode (spike 029), and Phase 4 lets `configure` take secrets. An argument without `=` is not repeated either, because it can be the second half of a value.
- `configure` has its own argument checks, because the shared ones repeat the typed text. The row of an invalid config file keeps `JSON parse failed`, but not the parser's own text, which quotes the file.

### Rules for the plans

- Each success criterion has a cucumber scenario that fails without the change. A scenario about MCP servers runs under the profile that its outcome needs.
- The scenarios of `features/mcp-server/options.feature` that pin left-out servers change with D-PO1-05. A changed expectation names the decision.
- Every document that says that a default is the only value becomes false in this phase and changes in it: `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/mcp-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`. Phase 6 checks the whole set.
- A decision that amends an older one gets a row in `.planning/PROJECT.md`: D-PG10-04, D-PG10-11, D-PG10-21, D-PG10-23, and D-PG10-25.
- Each plan's SUMMARY carries `## Threat Flags` and `## Questionable decisions`.

</decisions>

<code_context>
## Existing Code Insights

### Reusable assets

- `domain/user-config.ts`: `resolveOptions(schema)` is the core to extend. `persistence/state-io.ts:345-384`: `recordedOptionsOf(record)`.
- `persistence/config-io.ts` and `persistence/config-write-back.ts`: the one reader and the one writer of the config. `writeAutoapplyConfig` is the closest writer, and `loadHttpHookLists` in `persistence/config-merge.ts` the closest reader of a top-level key.
- `orchestrators/reconcile/autoapply-setting.ts` `writeUnderLock`: the write model, with the D-03 and D-NBC-06 checks.
- `bridges/mcp/option-withhold.ts`, `orchestrators/reconcile/option-withhold.ts`: the held-back state of D-PG10-25. `domain/claude-mcp-variables.ts` `mcpOptionBlock`: the rule for one server. `orchestrators/mcp/recorded-servers.ts`: the one reader of a record's servers, left-out ones included.
- `orchestrators/plugin-options.ts`: the process variables, applied again after each command.
- `orchestrators/reconcile/delisted-plugins.ts:281-311` `reportUnreadableOptions`: the row of the load.

### Readers of an option value

- Hooks: `bridges/hooks/event-router.ts:1303`, `install-flow-results.ts:417`, `update-swap.ts:1106`, `install-cascade.ts:1280`, `enable-disable.ts:539,1150`, and the lane of `bridges/hooks/child-lane.ts`.
- MCP: `install-outcome.ts:1657`, `update-swap.ts:423`, `orchestrators/plugin-options.ts:71`, `orchestrators/mcp/builtin-registration-step.ts:256`.
- Skill hooks, which lose the options: `orchestrators/skill-hooks.ts:267`, `bridges/hooks/skill-hook-overlay.ts:34,146`.
- Content, which keeps the defaults: `install-outcome.ts:1438,1499,1559`.
- Notes: `info.ts:1122,1255,2292`, `list-installed-row.ts:228-241`.

### Integration points

- `index.ts`: the factory (`applyUserScope`, `withholdUserOptionServersAtStartup`), `session_start`, `resources_discover`, and the step after each command.
- Command surface: `edge/router.ts`, `edge/register.ts`, `edge/flag-catalog.ts`, `edge/completions/provider.ts`, `edge/handlers/plugin/help.ts`.

</code_context>

<specifics>
## Specific Ideas

- `mode=slow` and `count=3` are the example values of the documents.
- A user must be able to copy an entry of `pluginConfigs` from Claude Code's settings file and have it work.

</specifics>

<canonical_refs>
## Canonical References

- `01-UPSTREAM-PROBE.md`; `.planning/ROADMAP.md`, Phase 1 and the milestone rules; `.planning/REQUIREMENTS.md`
- `.planning/PROJECT.md`: D-PO-01 to D-PO-03, D-PG10-04 to D-PG10-25, D-03, D-NBC-06, D-SI-01, D-MB-12, AVAR-05, D-08-04, D-PG9-14
- `.planning/milestones/parity-gaps-phases/10-plugin-options-variables-and-trust/10-CONTEXT.md` (the D-PG10 decisions in full)
- `.planning/milestones/runtime-gaps-phases/10-skill-frontmatter-hooks/10-RESEARCH.md` (skill hooks; assumption A5)
- `.planning/spikes/029-typed-line-on-disk/README.md`
- `docs/messaging-style-guide.md`; `docs/output-catalog.md`; `docs/json-output.md`
- `.agents/skills/cucumber/SKILL.md`, `.agents/skills/typescript-unit-tests/SKILL.md`, `.agents/skills/typescript-style/SKILL.md`, `.agents/skills/local-verification/SKILL.md`

</canonical_refs>

<deferred>
## Deferred Ideas

- A list for a `multiple` option from the command line: the form of Phase 6.
- What happens to a value that belongs in the secrets file but sits in `claude-plugins.json`: Phase 4.

</deferred>
