# Phase 1: Saved Values in Hooks and MCP Servers - Research

**Researched:** 2026-12-26
**Domain:** This extension's option resolver, hook spawn, `mcp-adapter.json` stage, Pi 1.11.0 session events, pi-mcp-adapter 7.0.1
**Confidence:** HIGH for the code map and the measured timing, MEDIUM for the plan split

Paths without a prefix are under `extensions/pi-claude-marketplace/`. "Measured" means a run of real Pi 1.11.0 with pi-mcp-adapter 7.0.1 and a stand-in extension (question 1).

**No decision fails as written.** These points need the planner's attention before the plans are cut:

| # | Point | Evidence | Smallest answer |
|---|---|---|---|
| N1 | D-PO1-06 leaves the fresh start of a trusted project open when pi-mcp-adapter loads first. The case is larger than "after a change": **every** fresh start gives a project server an empty text for each option, declared defaults included, until one `/reload`. Today's code already does this. | Measured, table in question 1 | As decided: document it. Option for the maintainer: one more point, the factory, when Pi's saved trust decision for the folder is `true` (measured, it works). Do not build it without a decision |
| N2 | "An entry comes back with exactly its earlier content" and "the OAuth decision is taken again" can conflict. When a header value turns from empty to filled, `auth: "oauth"` appears, the adapter's approval hash changes, and it asks for a new approval of a project server. | `bridges/mcp/adapter-entry.ts:163-175`; adapter `project-server-trust.ts:92-102` | The OAuth decision wins. The promise holds for every entry whose header blankness did not change. Write that in the PROJECT row |
| N3 | An invalid config file repeats its own text. `persistence/config-io.ts:155` puts Node's `JSON.parse` message in the row, and that message quotes the file: `Unexpected token 's', ..."":{"mode":slow}}}}" is not valid JSON`. This is against D-PO1-09 | Run on Node 24 this session | Replace the message by a fixed sentence with the position only. Unit tests and scenarios pin the prefix `JSON parse failed` (question 6) |
| N4 | After a hand edit to a refused value, **any** `/claude:plugin` command runs `applyAgain` and would remove the process variable, while the adapter still holds the enabled entry. A server that starts later in that session would then get an empty text | `index.ts:704-714`, `orchestrators/plugin-options.ts:125-127` | `applyAgain` keeps the present variable of an option without a usable value. Only the start, `session_start`, `session_shutdown`, and the load remove it |
| N5 | A `CLAUDE_PLUGIN_OPTION_<KEY>` that the user's own shell exports reaches a hook through `...process.env` (`bridges/hooks/hook-env.ts:115`), also for a refused option | Read | Delete the variable of each refused option from the hook's environment |
| N6 | When a skill hook and a hook of its plugin are equal, one run is left. It takes the plugin's `options` and the skill's origin (`bridges/hooks/dispatch.ts:248-256`). D-PO1-04 does not name this case | Read; upstream not probed | The run is the skill's hook (D-RG10-03: "with the skill's environment"), so it takes the skill copy's options, which are none. Record it as a questionable decision |
| N7 | Claude Code lets a saved undeclared key with other characters (`a-b`) reach a hook as `A_B`. D-PO1-02 asks for the pattern of a declared key | Probe D1 | Works as decided. Name the divergence in the record |
| N8 | Two keys can give one variable (`ab`, `AB`). In Claude Code the later one in the file wins | Probe D1 | Set defaults first, then saved keys in file order. When one of the keys is refused, set no variable, and refuse a hook that names it |

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

#### Upstream evidence

- `01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, run in a sandbox. One plan task adds it to `docs/research/`. "Probe A1" below names its section. No scenario pins an item of its "Not verified" list.

#### Decision index

- **D-PO1-01:** The place: `pluginConfigs` in the user scope's `claude-plugins.json`, in the shape of Claude Code's settings file.
- **D-PO1-02:** How a typed value is converted, and when a saved value fits its option.
- **D-PO1-03:** One resolver gives every reader the saved value, the default, or the refusal.
- **D-PO1-04:** Hooks: an option without a usable value refuses each hook that names it.
- **D-PO1-05:** MCP servers: held back in `mcp-adapter.json`, not left out, while an option has no usable value.
- **D-PO1-06:** When a changed value reaches pi-mcp-adapter.
- **D-PO1-07:** The command `configure`.
- **D-PO1-08:** What the load, `list`, and `info` show.
- **D-PO1-09:** No message repeats a value.

#### The place (D-PO1-01; OPTST-01, OPTST-03)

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

#### Values (D-PO1-02; OPTCMD-03, OPTST-05)

- **Typed text** follows Claude Code's `--config` (probe A1, A2) and the two limits of its `configure` (probe B3):
  - The first `=` ends the key. A key is compared as typed. The value is trimmed.
  - A number is what JavaScript's `Number()` makes of the text, and it must be finite and inside `min` and `max`, both included.
  - A boolean is `true`, `1`, `yes`, `on`, or `false`, `0`, `no`, `off`, in any letter case.
  - A choice must equal one of the declared texts, in the same letter case.
  - A directory and a file are saved as typed. The path is not checked, not made absolute, and `~` stays.
  - A `multiple` option takes one text. A list needs a hand edit until the form of Phase 6.
  - An empty value is refused, and the reason says that a hand edit of the file removes a saved value.
  - A value with a line end, and one of more than 65,536 characters, is refused.
  - When one key comes twice, the last pair counts. Each pair is checked.
- **A saved value fits** when its text would pass the rules above. Its text is `String(value)`. So `"3"` fits a number and `"yes"` fits a boolean. An array fits a `multiple` option only, when each item fits. `null` and an object never fit. A saved `""` fits a string, a directory, or a file, and the component then gets an empty text.
- A component gets the text of the saved value, as in Claude Code: `3.5`, `true`, and the items of a list joined with commas (probe D1).
- A saved value that does not fit is refused (OPTST-05). This is a divergence: Claude Code uses such a value as it is, except for a choice in an MCP server (probe C4). The approved requirement licenses it.
- A saved key that the plugin does not declare reaches its hooks, and its MCP servers when it declares any option, as in Claude Code (probe C4, D1, D2). Its name must match the pattern of a declared key.
- A value for a sensitive option in `claude-plugins.json` is refused until Phase 4 decides about it. Claude Code uses it (probe C5).

#### One resolver (D-PO1-03; OPTST-05)

- One module turns the declared options and the saved values into what a component reads. Every reader takes it from there, and none reads the store by itself. For each option: a saved value that fits wins over the default, and a refused one gives no value and never the default. An option carries the reason of its refusal, and the reason never holds the value.
- With an unreadable store, each option that the plugin declares is refused, also one with only a default, because nobody knows whether the user saved a value.
- A record whose stored `userConfig` does not parse keeps the rule and the text of D-PG10-25.
- Skills, commands, and agents keep the declared defaults until Phase 2, so their stage resolves with no saved value.
- The store is read again at each load and at each command, and never kept between them. No install record holds a value (D-PG10-23).

#### Hooks (D-PO1-04; OPTUSE-01, OPTST-05)

- A command hook gets `CLAUDE_PLUGIN_OPTION_<KEY>` for each option with a usable value, and `${user_config.KEY}` is filled in the `command` and the `args` of an exec-form hook, on both lanes. Defaults still count (D-PG10-19). `http`, `prompt`, `agent`, and `mcp_tool` hooks take no option value, as in Claude Code (probe D1).
- A hook that names a refused option does not start. It fails as a hook error with the reason, and the event goes on. A hook names an option when its command or an argument holds `${user_config.KEY}`, or the variable name `CLAUDE_PLUGIN_OPTION_<KEY>`. Without the second rule, a shell-form hook would run with an empty value and no word to the user.
- The second rule also holds for a record that D-PG10-25 calls unreadable, so both cases behave alike.
- A script that reads the variable in its own file cannot be seen from here. It gets no variable, and the warning of the load tells the user.
- The hooks in a skill's frontmatter get no plugin option, as in Claude Code (probe D3): no `CLAUDE_PLUGIN_OPTION_<KEY>` variable, and `${user_config.KEY}` stays as written in both forms, with no refusal. Today they get the declared defaults. That rests on an assumption of an earlier research (`10-RESEARCH.md`, A5) that the probe disproves, and no decision covers it. No release has these hooks yet, so no user loses anything.

#### MCP servers (D-PO1-05; OPTUSE-04, OPTST-05)

- Under pi-mcp-adapter, a server whose option has no usable value is written and held back: its entry has `disabled: true` and the marker member `withheld` of D-PG10-25. Until now the stage left such a server out, so only a reinstall brought it back. The rule is the same for each reason: a required option is not set, a saved value is refused, a key is not declared, the store or the record cannot be read, or a value at the start of `command` or of an argument is a home path that the adapter would expand (D-PG10-11). — **Reversibility:** costly — released entries carry the marker, and a change needs a step that rewrites them.
- One function decides whether a server is held back, from its declared config in the install record and the resolved options. The stage, the start of the extension, the load, and `configure` use it.
- An entry holds a reference to each option that it names, also for an option without a value.
- An entry comes back with exactly its earlier content, so pi-mcp-adapter asks for no new approval of a project server. A server that the user disabled stays disabled.
- The notice `MCP server left out.` says that the server is held back, why, and which command sets the option.
- Under Pi's built-in MCP such a server is not registered, as today. It registers at the next load after its option has a usable value.
- As in Claude Code, `${NAME}` and `${NAME:-text}` inside a value that reaches an MCP server are filled from Pi's environment (probe D2). A name that is not set stays as written, and so does each `${CLAUDE_*}` and `${user_config.*}` name. The rule for credential names holds (AVAR-05). One process variable serves every field of a plugin, so a name that is withheld in a remote field may be withheld in a stdio field too. In a hook, the text of a value is not read again.
- A server that release 0.24 left out has no entry. One `reinstall` brings it back, and the documents and the CHANGELOG say so.

#### When a changed value arrives (D-PO1-06; OPTST-01, OPTUSE-04)

- A changed value arrives at `/reload`, as in Claude Code (probe D4). pi-mcp-adapter reads its config file and starts servers in its own `session_start`, before this extension's load. So `configure` sets the process variables and brings the held-back entries up to date itself, for the user scope and for a trusted project, one scope after the other under its own lock. Then one `/reload` is enough.
- The start of the extension does the same for the user scope, as it does today for D-PG10-25.
- For the project scope, both also happen in this extension's `session_start`, as soon as Pi's trust answer is there, and not only at the load. This amends D-PG10-23. An untrusted project still feeds nothing into the process environment.
- What stays open when pi-mcp-adapter loads first and Pi starts fresh in the project goes into the documents. The research measures it for both load orders.
- The OAuth decision of an entry (D-08-04) depends on whether a header value is empty. It is taken again with the current values wherever the held-back state is.
- The `caFile` that a user set on an entry stays when the user changes an option value, because the user chose the new address. `reinstall` decides it again (D-PG9-14).

#### The command (D-PO1-07; OPTCMD-03)

- `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]`. Claude Code has no such form: its shell command takes a JSON object on stdin, and its slash command opens a dialog. Pi has no shell command, so the pairs stand in the slash command, with the rules of `--config` for one pair and those of `configure` for the whole.
- There is no `--scope` and no `--local`, because there is one set of values. Each flag is an unknown flag.
- It reads the plugin's install records in both scopes. A plugin without a record fails with `{not installed}`. A disabled plugin works like an enabled one (probe B2). A key is known when a record declares it, and a value must fit the option of every record that declares the key.
- One refused pair saves nothing. Undeclared keys are checked first, and the result names all of them and the known keys. Then the result names each refused value. The sentences are those of Claude Code's `configure` (probe B3), with the key in place of the title, because a user types keys. Options that the command does not name keep their values (probe B3).
- A sensitive option is refused until Phase 4.
- The write goes to the user scope's base config under the user scope's lock, also for a project plugin. The command refuses and leaves every file as it is when a config is invalid (D-03), when the store or the plugin's entry is unreadable, when a record's options cannot be read, and when the write would create a base config whose absence protects installed plugins (D-NBC-06).
- A saved value that does not fit does not block a save of another option (probe A8), and a new value replaces it.
- A value that is already saved gives the same result as a new one, as in Claude Code.
- The result is a cascade with one row for each installed scope, the new status `configured`, and the `/reload` hint for an enabled plugin. The notices name each server that is still held back. A refusal is one `(failed)` row with a cause line for each refused key.
- `configure` with no pair is a usage error in this phase. Phase 3 makes it list the options.
- Tab completion offers the verb and the installed plugins, through the code that the other verbs use.
- The command passes the scope-roots gate and the generation gate as the other writing commands do.

#### What the load, `list`, and `info` show (D-PO1-08; OPTST-05)

- Claude Code says nothing about such a value outside its debug log. OPTST-05 asks for a reason, so this follows the row of D-PG10-25.
- A load shows one warning row for each enabled plugin that has a refused value or whose values cannot be read. Its cause names each option, the reason, and the way out: `configure` for a value, and the file and the member for a store that cannot be read. An invalid config file keeps its own failed row.
- `list` and `info` show the reason on the plugin's row, disabled plugins included, and `info` names each refused option.
- Values that cannot be read show `{unreadable}`. A refused saved value, and in the result of `configure` an undeclared key or a refused value, show one new token of the closed set, `{invalid options}`.

#### No message repeats a value (D-PO1-09)

- No output, error, or debug line of this phase repeats a value that a user typed or saved: not a refusal, not a usage error, not an unknown-flag error, and not the cause of a failed write. Claude Code's `configure` keeps the same rule (probe B3). Pi writes this extension's results into the session file in JSON and RPC mode (spike 029), and Phase 4 lets `configure` take secrets. An argument without `=` is not repeated either, because it can be the second half of a value.

#### Rules for the plans

- Each success criterion has a cucumber scenario that fails without the change. A scenario about MCP servers runs under the profile that its outcome needs.
- The scenarios of `features/mcp-server/options.feature` that pin left-out servers change with D-PO1-05. A changed expectation names the decision.
- Every document that says that a default is the only value becomes false in this phase and changes in it: `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/mcp-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`. Phase 6 checks the whole set.
- A decision that amends an older one gets a row in `.planning/PROJECT.md`: D-PG10-04, D-PG10-11, D-PG10-21, D-PG10-23, and D-PG10-25.
- Each plan's SUMMARY carries `## Threat Flags` and `## Questionable decisions`.

### Claude's Discretion

CONTEXT.md has no such section. The maintainer asked for an autonomous run, and each decision above is made. What stays open for the plans is code structure only.

### Deferred Ideas (OUT OF SCOPE)

- A list for a `multiple` option from the command line: the form of Phase 6.
- What happens to a value that belongs in the secrets file but sits in `claude-plugins.json`: Phase 4.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| OPTST-01 | A value that a user sets for a non-sensitive option is saved in the user scope's `claude-plugins.json`, under the plugin's `<plugin>@<marketplace>` id, and it survives `/reload` and a restart of Pi. | Questions 4 and 7: writer beside `writeAutoapplyConfig`; every present writer keeps unknown keys |
| OPTST-03 | Option values in a project's files are ignored. A plugin installed in project scope uses the values of the user scope. | Question 4: the reader takes the user scope's locations only |
| OPTST-05 | When a store cannot be read or holds a value that the plugin's schema refuses, the parts of the plugin that name the option are refused with a reason, and the file is left as it was. | Questions 2, 4, 5: `refused` in `ResolvedOptions`, `planSpawn`, held-back entries |
| OPTUSE-01 | A plugin's hooks read a saved value in `CLAUDE_PLUGIN_OPTION_<KEY>` and in exec-form `${user_config.KEY}`, and a saved value wins over the declared default. | Question 5 |
| OPTUSE-04 | A plugin's MCP servers get saved non-sensitive values under pi-mcp-adapter and under Pi's built-in MCP. | Questions 1, 2, 3 |
| OPTCMD-03 | A user can set options of an installed plugin with `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE`. A refused key or value saves nothing and reports the reason, and options left out keep their values. | Questions 6 and 7 |
</phase_requirements>

## Summary

One pure function, `resolveOptions(schema)` (`domain/user-config.ts:269-290`), already feeds every reader of an option. Give it the saved values as a second, optional argument, and give its result one new optional member with the refused options. Then most readers change by one argument. The store needs one reader and one writer in `persistence/`, and the values must be read once per load or command and passed down. No reader below the orchestrators may open the file.

The hard part is the MCP side. pi-mcp-adapter reads its file and starts its servers in its own `session_start`, and it fills `${NAME}` from `process.env` when it connects. So the process variables and the held-back entries must be right **before** that event. The measured answer is a small set of points: `configure` itself, the start of the extension (user scope), `session_shutdown` for any reason but `quit`, `session_start`, and the load. With them, one `/reload` is enough in both load orders and both scopes. One case stays open: a fresh start in a trusted project with the adapter first (N1).

`configure` must not reuse the argument helpers of the other verbs, because their usage errors repeat the typed text.

**Primary recommendation:** cut the phase in vertical slices, hooks first (resolver, store reader, spawn), then MCP values, then held-back entries, then the session points. Land all closed sets and catalog states in one early plan, because five gates read them.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|---|---|---|---|
| Convert typed text, judge a saved value, word the refusal | `domain/` | - | Pure, no I/O |
| Merge schema, saved values, refusals | `domain/user-config.ts` | - | The one resolver (D-PO1-03) |
| Read and write `pluginConfigs` | `persistence/` | - | `config-io.ts` stays the one reader and `saveConfig` the one writer (SPLIT-02) |
| Refuse or fill a hook | `bridges/hooks/spawn-helpers.ts`, `hook-env.ts` | `domain/` | Both spawn lanes go through them |
| Decide and write a held-back entry | `bridges/mcp/` | `domain/claude-mcp-variables.ts` | The bridge owns the entry's bytes |
| Process variables | `orchestrators/plugin-options.ts` | `bridges/mcp/adapter-escape.ts` | Exists |
| When to act | `index.ts` | `orchestrators/reconcile/option-withhold.ts` | Only the factory sees Pi's events |
| `configure` | `orchestrators/plugin/configure.ts` (new) | `edge/handlers/plugin/configure.ts` (new) | The edge parses, one orchestrator call |
| Rows of the load, `list`, `info` | `orchestrators/reconcile/delisted-plugins.ts`, `orchestrators/plugin/{list-installed-row,info}.ts` | `shared/notification-*.ts` | Exists for D-PG10-25 |

## Project Constraints (from CLAUDE.md)

- Branch, commit, and hooks: no commit on `main`, no `--no-verify`, no rebase. Message format: `.agents/skills/committing/SKILL.md`.
- Trace the callers before you change a function. Use CodeGraph first when `.codegraph/` exists.
- A user-visible change ships with a cucumber scenario that fails without it. Unit tests do not replace it.
- Each source file has a paired test with 100% direct coverage (NFR-6). `npm run check:merge` after a merge, `npm run check` at the end of the phase. While you develop, run focused scenarios only.
- All disk writes atomic (NFR-1), every operation safe to retry (NFR-3), containment (NFR-10), no restart needed (NFR-2).
- `configure` uses no network (NFR-5). ESLint BLOCK F checks each new module in `orchestrators/` and `domain/`.
- One output channel, no `console.*`, no stdout (IL-2). No telemetry (IL-4).
- Shared scope roots refuse every write (D-SI-01). A pi-subagents child writes no installation state (D-MB-12).
- Each plan `SUMMARY.md` has `## Threat Flags`. Comments and test titles cite decision IDs, never a phase or plan number.
- A decision that amends an older one gets a PROJECT.md row (D-PG10-04, -11, -21, -23, -25). Those rows are at `.planning/PROJECT.md:3039-3046`.
- `gsd-tools windows append --description` starts with `[plugin-options]`.
- fallow fails on an export that no production code uses (`production.deadCode`). So a plan cannot land a function whose first caller comes in a later plan. This decides the plan split.

## Question 1: when a changed value arrives (measured)

**Setup.** A stand-in for this extension did only the two effects (set the variable, set or clear `disabled` and `withheld`) at points that a switch turned on. Real Pi 1.11.0, real adapter 7.0.1, stub model, a stdio server that reports the text it got. 51 runs of 12 steps each: both load orders, both scopes, `lifecycle` `lazy-keep-alive` (what our entries set) and `eager` (a user's own change), with handler delays of 0 and 300 ms. Data and drivers: `/tmp/claude-0/s/747546746061/scratchpad/p1-research/q1/`.

Steps: 1 first fresh start; 2 `configure` + reload; 3 hand edit + reload; 4 hand edit to a refused value + reload; 5 edit back + reload; 6 `configure` to a refused state + reload; 7 back + reload; 8 hand edit + `/new`; 9 fresh start, same value; 10 fresh after an edit; 11 fresh after an edit to a refused value; 12 fresh after an edit back.

| Scope | Load order | Our code acts at | Result, `lazy-keep-alive` | Result, `eager` |
|---|---|---|---|---|
| user | ours first | start + load (today) | all 12 right | all right |
| user | adapter first | start + load, also with `session_start` | all right | final value right, but the server first starts once with the old value (3), a refused one starts once and stops (4), a fresh start starts once with an empty text |
| user | adapter first | + `session_shutdown` | all right | reload steps right; a fresh start still starts once too often |
| project | ours first | start + load (today) | **wrong in 1, 4, 5, 9, 10, 11, 12**: empty text, or the server stays disabled | same, and 3, 8 |
| project | ours first | + `session_start` | **all 12 right** | all right |
| project | adapter first | start + load, also with `session_start` | wrong in 1, 4, 5, 9-12 | also 3, 8 |
| project | adapter first | + `session_shutdown` | **2-8 right**; 1, 9-12 (every fresh start) get an empty text | same |
| project | adapter first | + start, when Pi's saved trust decision is `true` | all 12 right | all right |

Answers to the single questions:

- **Disabled to enabled** starts the server at the same `/reload` when the entry is right before the adapter's `session_start`. **Enabled to disabled** does not start it, under the same condition.
- **Trust** is known in `session_start` and in `session_shutdown`: `ctx.isProjectTrusted()` gave `true` in both.
- **Pi awaits `session_shutdown`** before it builds the new extensions. `reload()` awaits `emitSessionShutdownEvent` first (`dist/core/agent-session.js:3193-3229`), and an async handler with 300 ms delay ended before the new factory ran. The old server process also ends in between.
- **A running lazy server** that has not started yet takes a value that `configure` set at once, before any `/reload`, because the adapter fills `${NAME}` at connect (`utils.ts:146-154`). The documents must say "at the latest at `/reload`".

**Recommendation: five points, one step.** Write one step, "sync the options of a scope": set the variables, then bring the entries up to date. Call it from:

| Point | Scopes | Exists today |
|---|---|---|
| `configure`, after its write | user; project when trusted and its roots are distinct | no |
| Start of the extension (factory) | user | yes, `index.ts:308-315` |
| `session_shutdown`, reason other than `quit` | user; project when trusted and distinct | no |
| `session_start`, before the MCP session steps | user; project when trusted and distinct | no |
| The load | both, as today | yes, `index.ts:571`, `read-pass.ts:449-458` |

`session_shutdown` is not named in D-PO1-06, but the decision's goal ("one `/reload` is enough") needs it when the adapter loads first and the user edited the file by hand. It adds no rule and no text.

Rules for the new points: never throw (NFR-2), hold no lock over the event, do nothing in a pi-subagents child for the entries (D-MB-12), and skip a scope whose lock is held, because the load repairs it. In an untrusted project, `session_start` removes the project's variables (`{ kind: "remove" }`, D-PG10-23).

**Open cases for the documents:**

1. pi-mcp-adapter loads first, fresh start in a trusted project: the project's servers get an empty text for each option. One `/reload` helps. Loading this extension first avoids it.
2. The same after a resume into another project folder. [ASSUMED: same path as a fresh start; not run]
3. A user-scope server that the user set to `eager` or `keep-alive`, adapter first: one extra start with the old or an empty value at a fresh start.
4. A lazy server can take the new value before `/reload` (above).

**The option for N1**, if the maintainer wants it: in the factory, `new ProjectTrustStore(getAgentDir()).get(cwd) === true` (exported by Pi) and distinct roots. Two costs: a run with `--no-approve` holds the project's variables until `session_start` removes them, which touches D-PG10-23, and a project that Pi trusts only by default has no saved decision, so it stays open.

## Question 2: the held-back state

**Today, two paths.**

| | Stage | Sync |
|---|---|---|
| Code | `partitionOptionBlocked`, `bridges/mcp/stage.ts:238-254` | `bridges/mcp/option-withhold.ts:62-178` |
| Decides from | `mcpOptionBlock(config, options)`, `domain/claude-mcp-variables.ts:453-469`, on the declared config | the text of the entry (`namesOption`) and one state per plugin: `"readable" \| "unreadable" \| "absent"` |
| Effect | the server is left out: no entry, no key, no collision check, not in `resources.mcpServers` | `disabled: true` and `withheld` in the marker |
| Callers | install, update, enable, reinstall through the update runner | `withholdUserOptionServersAtStartup` (start), `withholdUnreadableOptionServers` (load) |

**Recommendation: one decision, one writer of the state.**

1. **Decision**, in `domain/claude-mcp-variables.ts`: extend `mcpOptionBlock(server, options)`. Input: the declared config and the resolved options with values already filled (question 3). Result: `undefined` or `{ reason, keys }`. New reasons beside `"unset"` and `"home-path"`: one for a refused saved value and one for a store or record that cannot be read. Order: unreadable, refused, unset, home path.
2. **State**, in `bridges/mcp/option-withhold.ts`: one pure function `(entry, blocked: boolean) => entry` over the present `withheldEntry` and `restoredEntry` (91-111). The stage calls it after `stampServers` (`adapter-entry.ts:549-593`), and the sync calls it per entry. Then both give the same bytes, and a restage of an unchanged plugin stays a no-op.
3. **The sync's input** changes from one state per plugin to one answer per generated server name. It comes from `recordedMcpServers` (`orchestrators/mcp/recorded-servers.ts:42`), the record's options, and the saved values. When that reader answers `unreadable` (an uncontained root), fall back to today's rule: hold each entry that names an option when any option of the plugin has no usable value.

**Details that a plan must name:**

- **The user's own `disabled`.** `withheldOf(entry) ?? own` (option-withhold.ts:95-96) keeps the user's choice. A server that the user disabled gets `withheld: { disabled: true }` and stays disabled after the release.
- **`/mcp-adapter enable` on a held-back server** removes `disabled` but leaves our marker. Today's `withheldOf(entry) ?? own` would then take the old choice. Use `entry.disabled === true ? (withheldOf(entry) ?? own) : own`, so the last user choice wins, and hold the server again.
- **A reference for each named option.** The encoder has names only for keys in `mcpValues` (`stage.ts:472-492`). It must also name keys that are unset, refused, or undeclared. `ownedOptionVariableName` needs no value, so split names from values. No variable is set for such an option.
- **`auth`** (D-08-04): `withOAuthDecision` (`adapter-entry.ts:163-175`) drops `auth` when a header value is blank. The sync must take the decision again from the declared config's translation, because an entry that lost `auth` does not say that it had one. Do not add `auth` to an entry whose user removed it from an override: carried choices win, as in `stampServers`.
- **`caFile`** and the other `CARRIED_FIELDS` (`adapter-entry.ts:64-82`): the sync never touches them. Only a restage decides `caFile` again (D-PG9-14).
- **`recorded` now holds held-back servers.** They enter `resources.mcpServers`, the collision check (MC-4), and the agents' MCP grants. The comment and the rule in `foldUnstageNotices` (`orchestrators/marketplace/shared.ts:439-490`), which drops each `option-blocked` notice because "a blocked server is in no recorded list", become wrong.

**Per verb:**

| Verb | Today | After |
|---|---|---|
| install, enable, import, `apply`, reset's rebuild | server left out | entry written held back, one notice |
| update, reinstall | left out; an entry of the old version is dropped | held back; `carrySource` (243-257) reads the user's `disabled` from `withheld` |
| disable, uninstall, marketplace remove, prune | removes entries by marker; stored choices read through `carriedFields` | the same, held-back entries included; the choice that is stored must be the one in `withheld` |
| reset | sweeps by marker | the same |
| load, start | holds back only for D-PG10-25 | holds back and releases for every reason |
| Pi's built-in MCP | not registered (`skipCause`, `builtin-registration-step.ts:180-185`) | the same decision function; registers at the next load |

A server that release 0.24 left out has no entry. The sync must not create one (D-PO1-05: one `reinstall`).

## Question 3: `${NAME}` inside a value

**Facts.** Today an option is its own segment and its text is never scanned (`optionPieces`, `domain/claude-mcp-variables.ts:242-261`). Its variable holds an escaped literal: `ownedOptionVariables` writes `serializeLiteral(value, false)` (`bridges/mcp/adapter-escape.ts:141-151`), because the adapter runs three passes over the text at connect (`${NAME}`, `$env:NAME`, `{env:NAME}`, adapter `utils.ts:146-154`). A default is filled in the same way upstream (probe D2), so the filling covers saved values and defaults.

**Recommendation.** One pure function in `domain/claude-mcp-variables.ts`: `fillOptionValue(text, env, fieldClasses) => string`.

| Case, for `${NAME}` or `${NAME:-text}` in a value | Result |
|---|---|
| `NAME` starts with `CLAUDE_`, `user_config.`, or `PI_CLAUDE_MARKETPLACE_` | stays as written |
| `NAME` is a denied credential name and is set | empty text |
| `NAME` is set | its value, not read again |
| `NAME` is not set, with `:-text` | `text` |
| `NAME` is not set, no default | stays as written |

- The `PI_CLAUDE_MARKETPLACE_` rule is an addition for safety. Without it, a value could name the owned variable of another plugin's option and read it.
- **Where and when.** Under pi-mcp-adapter: when the variables are computed, from `process.env` at that time, in the stage and in each sync. The result then goes through `serializeLiteral`, so the adapter expands nothing more (D-PG10-11 holds). Under the built-in MCP: at registration, in the text of each field (`bridges/mcp/builtin-entry.ts:60-75`).
- **Deny list.** One variable serves stdio and remote fields. `isDenied` (`claude-mcp-variables.ts:124-134`) takes a field class, so for the adapter ask for both classes and withhold when either says yes. For the built-in MCP ask for the field's own class, which is the exact rule AVAR-05. D-PO1-05 allows that difference.
- **Order.** Fill first, then judge. The home-path test (`adapterExpandsHome`, 498), the unset test, and the OAuth test must read the filled values, or `${HOMEDIR_TILDE}` with the value `~/x` passes the test and the adapter expands it.
- **No notice names a variable from inside a value.** The `variables-missing` and `credentials-blanked` notices come from the declared fields only. Keep it so (D-PO1-09).
- Test tables that change: "whose option holds a variable" in `test/bridges/mcp/expansion-cases.ts:604-712`, and the option rows of `test/integration/mcp-builtin-encoding-conformance.test.ts` (844-1026) and `adapter-expansion-conformance.test.ts`.

## Question 4: the store

**Facts.**

- `CONFIG_SCHEMA` (`persistence/config-io.ts:74-81`) accepts unknown keys, and every writer in `config-write-back.ts` spreads `...current` (52, 83, 118, 141, 172, 214). So `pluginConfigs` survives each writer today. One scenario or unit case per writer proves it.
- `loadHttpHookLists` (`config-merge.ts:235-269`) is the reader model. It also treats a broken link as unreadable, because `readFile` reports `ENOENT` for it.
- `ResolvedOptions` is built by hand in about 20 test files. **New members must be optional**, as `unreadable?: true` is.

**Recommendation.**

`persistence/saved-options.ts` (new):

```typescript
// Shape proposal; the names are free.
export type SavedPluginOptions =
  | { readonly kind: "none" }
  | { readonly kind: "unreadable"; readonly member: string } // fixed text, never file content
  | { readonly kind: "values"; readonly values: ReadonlyMap<string, unknown> };

export interface SavedOptions {
  readonly of: (pluginKey: string) => SavedPluginOptions;
}

export async function readSavedOptions(user: ScopedLocations): Promise<SavedOptions>;
```

- It takes the **user** scope's locations only. That is OPTST-03 in one place. Do not give it a scope argument.
- It never throws. An unreadable store answers `unreadable` for every plugin.
- Read own properties only (`Object.hasOwn`), because plugin ids and keys come from a file that a user edits. `__proto__` is a possible key.
- The writer `writePluginOptions(current, filePath, scopeRoot, pluginKey, values)` goes beside `writeAutoapplyConfig` (`config-write-back.ts:141`) and ends in `saveConfig`.

`domain/option-values.ts` (new, pure): `parseTypedValue(option, text)`, `savedValueText(option, value)`, and the refusal sentences of probe B3. Both use one rule set, so "fits" and "is accepted" cannot drift (D-PO1-02).

`domain/user-config.ts`: `resolveOptions(schema, saved?)`, with

```typescript
readonly refused?: ReadonlyMap<string, string>; // key -> reason, never the value
```

- A refused option is in `refused` and in neither `values` nor `mcpValues`. Today's readers then already treat it as "no value".
- With no `saved` argument, the result is today's. Content uses that until Phase 2.
- `declared` stays `false` for a plugin with no `userConfig`, but `values` can still hold saved undeclared keys: hooks get them, MCP servers do not (probe D1, D2). So a hook reader must not go through `declaredOptions` (297).
- `recordedOptionsOf(record, saved?)` (`persistence/state-io.ts:371-385`) passes it on. A record that does not parse still wins with `unreadable: true`.

**The seam.** Read the store once per load or command, in the orchestrator, and pass the result down:

| Reader | Seam |
|---|---|
| Hooks at load and in children | a new member of `HooksHydrationDeps` (`bridges/hooks/event-router.ts:1037`), beside `loadState`. `hydrateTargets` (1278-1310) is sync and `listedHookKeys` (1271) uses it, so read before and pass the result in. Child lanes get the same deps (`child-lane.ts:67-79`) |
| Hooks after a command | the `options` that `install-flow-results.ts:417`, `update-swap.ts:1106`, `install-cascade.ts:1280`, `enable-disable.ts:539,1150` hand to `readAndCachePluginHooks` |
| MCP at stage | `install-outcome.ts:1657`; `update-swap.ts:423` holds **one** `options` constant for skills, commands, agents, and MCP, so split it in two |
| Process variables | a new member of `PluginOptionDeps` beside `loadState` (`plugin-options.ts:71`) |
| Built-in MCP | `builtin-registration-step.ts:256` |
| Rows | `list-installed-row.ts:232-241`, `info.ts:1122, 2292`, `delisted-plugins.ts:290` |
| Content, stays on defaults | `install-outcome.ts:1438, 1499, 1559` |

Nothing goes into the install record, and `state-io.ts` does not change its schema.

## Question 5: hooks

**Facts.** `planSpawn` (`bridges/hooks/spawn-helpers.ts:76-98`) and `prepareHookEnv` (`hook-env.ts:107-140`) serve the direct lane (`dispatch-exec.ts`), the async lane (`async-rewake/registry.ts`), and the lane of an in-process child (`child-lane.ts` registers the ordinary bridge). A background child loads `index.ts` and hydrates itself. So one change covers all lanes.

**Recommendation.**

1. In `planSpawn`, before any fill: when an option is refused, or the record or the store is unreadable, test `command` and each string argument for `${user_config.KEY}` and for the name `CLAUDE_PLUGIN_OPTION_<KEY>` with a word boundary after it (`..._MODE` must not match `..._MODE_2`; the variable name is upper case, `hookOptionVariableName`, 313). A match throws.
2. New error class beside `UnreadablePluginOptionsError` (`shared/errors-bridges.ts:350-362`), with plugin, key, and reason. Keep the text short: the hook notice cuts it, and the row of the load gives the full way out. The shell-form refusal `ShellFormOptionReferenceError` keeps its text and comes first for `${user_config.KEY}`.
3. An unreadable record has no key list. There, any `CLAUDE_PLUGIN_OPTION_` name counts.
4. In `prepareHookEnv`, set the variables from `values` in the order of N8, and delete the names of refused options (N5).
5. `UnsetPluginOptionError` keeps its place for an option that is only not set. Its text names `/plugin manage`, which Pi does not have; probe D1 gives it verbatim. Changing it is not part of D-PO1-04.

**Skill hooks** (`orchestrators/skill-hooks.ts:267`, `bridges/hooks/skill-hook-overlay.ts:34, 146`): give the entry empty options, and in `planSpawn` skip the fill and both refusals when `entry.origin.kind === "skill"`. `refuseSkillDataReference` stays first. The merge of N6 must take the skill copy's options.

**Dedupe key** (`handler-router.ts:52-61`): it holds the plugin root, type, shell, command, arguments, and `if`, not the options. Two scopes that install one plugin from one root have the same values now (one store), so the key needs no change.

**`http`, `prompt`, `agent`, `mcp_tool`** take no option value and need no change.

## Question 6: the command and its messages

**A new top-level verb.** Commit `7d82fec` (`search`) is the template. Source: `edge/router.ts` (`SubcommandHandlers` 58-104, `TOP_LEVEL_SUBCOMMANDS` 110-134, `SPELLINGS_BEFORE_RELOAD` 178, `USAGE_LINES_BEFORE_RELOAD` 181-200, `CommandId` 266-296, `TOP_LEVEL_VERB_ROUTES` 330-351), `edge/register.ts` (~220), `edge/flag-catalog.ts` (52-80, 182-264), `edge/completions/provider.ts` (`NO_FLAG_VERBS` 116-122, `VERBS_WITH_REQUIRED_ARG` 415-425), `edge/handlers/plugin/help.ts`, `orchestrators/plugin/operations.ts`. The scope-roots gate and the generation gate refuse an unlisted verb already, so they need a test and no entry.

**The new status `configured`.** `shared/notification-types.ts` (StatusToken 342-369, PluginStatus 375-395, message ~532, maps 882 and 936, switch 1000), `notification-json.ts` (646, 729), `notification-grammar.ts` (444, 1126), `notification-wire.ts` (38), `notification-resolve.ts` (352, 565), `edge/browser/plugin-browser.ts` (134, 157, 190).

**The new reason `invalid options`.** End of `Reason` (`notification-types.ts:328`, append only), `notify-reasons.ts` (failure group, proof 250-254), `notification-wire.ts` (~163).

**The notice `MCP server left out.`** `notification-types.ts:1548-1564`, `notification-mcp.ts` (36, 102-115), `notification-json.ts:311`, `notification-wire.ts:806`, `notification-resolve.ts` (784, 862), `notification-dispatch.ts:466`.

**Lock tests and documents that fail when one is missed:**

| Set | Tests | Documents |
|---|---|---|
| verb | `test/architecture/flag-catalog-drift.test.ts`, `test/edge/{flag-catalog,register,router,scope-roots-gate,state-generation-gate}.test.ts`, `test/edge/completions/provider.test.ts`, `test/edge/handlers/plugin/help.test.ts`, `test/index.test.ts`, `features/plugin/{help,usage-errors,command-completion,state-generation-refusal,shared-scope-roots}.feature` | README.md, README.es.md, docs/json-output.md, schema |
| status | `test/architecture/notify-closed-set-locks.test.ts` (StatusToken 27 to 28, PluginStatus 20 to 21), `compat-01-no-expansion`, `notify-stamp-coverage`, `catalog-uat/*`, `wire-schema`, `json-output-docs`; `test/shared/notification-{dispatch,json,types,grammar,resolve}.test.ts`; `test/edge/browser/plugin-browser.test.ts` | docs/output-catalog.md (~198), docs/json-output.md, `schema/claude-plugin.schema.json` |
| reason | `notify-closed-set-locks` (87 to 88), `compat-01-no-expansion.test.ts:320`, `cross-surface-reason-parity`, `test/shared/{notify-reasons,notification-types,notification-wire}.test.ts` | docs/output-catalog.md:109, docs/json-output.md:1055, schema (12 places) |
| notice | `test/architecture/mcp-config-notices.test.ts`, `test/shared/notification-{mcp,json,wire,resolve}.test.ts` | docs/output-catalog.md:6196-6214, docs/json-output.md:911-914, 1063, schema:3183, docs/mcp-compatibility.md:610-644 |
| new writer of a config | `test/architecture/config-state-write-seams.test.ts` needs no new writer when `configure` goes through `saveConfig` | - |

**Existing messages that could repeat a typed or saved value on this path:**

| Message | Where | What to do |
|---|---|---|
| `Unknown flag: "${tok}".` | `edge/handlers/shared.ts:102`, `edge/handlers/plugin/shared.ts:146, 236` | do not call; fixed sentence |
| `Invalid --scope value: "${val}"` (also a debug line) | `edge/args.ts:53`, `args-schema.ts:34` | do not call `parseArgs` |
| `Invalid <plugin>@<marketplace> ref: "${ref}".` | `edge/handlers/plugin/shared.ts:65` | do not call; a user can forget the ref and type `KEY=VALUE` first |
| `Unknown argument "${value}".` | handlers of other verbs | fixed sentence |
| `JSON parse failed: ...` | `persistence/config-io.ts:155` | N3. Pinned by the tests of `config-io`, `config-merge`, `autoapply-setting`, `pending`, `plan`, `read-pass`, `load`, `apply`, `catalog-uat/fixtures/plugin-pending.ts`, `features/plugin/{reset-recovery,configuration}.feature`, `docs/output-catalog.md`. Keep the prefix, and most pins stay |
| schema error of the config | `config-io.ts:164` | path and rule only, no value; no change |
| cause of a failed write | `write-file-atomic` | names the path, not the content; no change |
| unknown subcommand | `router.ts:389` | repeats only the first token; no change |

Parse over `tokenizeArgs` (`edge/args.ts:75`). It drops quotes and knows no escape, so a value with a blank needs quotes around the pair or the value, and a value cannot hold that quote character. Say so in the documents. Undeclared **keys** are repeated by decision (the sentence names them); a token without `=` is not.

**"A cause line for each refused key".** The present form is one line: `cause: a -> b` (`shared/errors.ts:202-216`), and a message with a line break would print its second line without an indent (`notification-grammar.ts:1294-1296`). Recommendation: one error class with a list of sentences, which `linkEntries` turns into one entry each, as it does for `GitCommandError`. JSON then has one `causeChain` entry per key. In the text, let the renderer print one `cause:` line per entry for this class, instead of joining with ` -> `, which reads as "caused by". That needs a marker on `SerializedCauseChain` that the JSON strategy does not write.

## Question 7: failure order

**Locks.** Each scope has one lock, `proper-lockfile` with no retry and no re-entry (`transaction/with-state-guard.ts:143-169`). Rule: one lock at a time, user first, project after the user lock is released.

| Step | Lock | Fails with | What the user sees | What repairs it |
|---|---|---|---|---|
| 1. Parse, records of both scopes, D-03 check of all four config files, store and entry readable, D-NBC-06 check, keys, values | none for the project's record; the user lock for the rest | any | `(failed)` row, no file changed | a new command |
| 2. `writePluginOptions` through `saveConfig` | user lock | `StateLockHeldError` or a write error | `(failed)` row, `{lock held}` or `{unreadable}` | retry; the write is atomic |
| 3. Process variables of both scopes | none | cannot fail (assignments) | - | - |
| 4. Entries of the user scope | user lock, taken again | lock held, `mcp-adapter.json` unreadable | the value **is saved**: row `(configured)` and a warning that names the file | the next `/reload` (shutdown, start, or load sync) |
| 5. Entries of the project scope, when trusted and distinct | project lock | as 4 | as 4 | as 4 |

- Step 2 is the commit point. After it, no failure may turn the result into `(failed)`, because a retry would then look needed.
- The D-NBC-06 check is `plansRemovalWithoutBaseConfig` over a plan, as in `writeUnderLock` (`orchestrators/reconcile/autoapply-setting.ts:188-226`). It is the closest model for steps 1 and 2. fallow counts duplicates, so extract its shared part and do not copy it.
- Read the project's record without its lock, as `list` does. A record that changes between check and write can leave a value that no longer fits. The next load then refuses and reports it (OPTST-05), so nothing breaks.
- Take step 4 as a separate, second lock and not inside step 2's: `withholdUnreadableOptionServers` (`orchestrators/reconcile/option-withhold.ts:67-97`) opens its own transaction.
- `applyAgain` runs after the command (`index.ts:704-714`), so step 3 happens there again. It is idempotent.
- With shared scope roots the gate refuses `configure` before step 1 (D-SI-01).
- A pi-subagents child: the command surface exists there only when someone types it. The entries step does nothing there (D-MB-12).

## Question 8: tests

### Existing scenarios that change

| File, line | Why |
|---|---|
| `features/mcp-server/options.feature:16` (@mcp, required option not set) | the entry now exists, held back (D-PO1-05). Line 37 pins the notice in its wire form (`"kind":"option-blocked"`), so keep the kind and `names`, and only add reasons |
| `features/mcp-server/options.feature:119, 174` (@mcp, home path) | the same |
| `features/mcp-server/options.feature:479-756` (@adapter-only, D-PG10-25) | stay green in content; the step that counts entries may see held-back ones |
| `features/mcp-server/lifecycle.feature:761-767` | pins the wire form of the `option-blocked` notice for a server `keyed` |
| `features/mcp-server/builtin-options.feature` | none has to change: a blocked server stays unregistered. Add the cases of a refused value and of the return |
| `features/hook/failures.feature:235` | an unreadable record now also refuses a shell-form hook that names the variable |
| `features/plugin/{help,command-completion,usage-errors}.feature` | the new verb |

Unit tests: every file of the lock table above, `test/bridges/mcp/{stage,adapter-entry,adapter-escape,marker,builtin-entry}.test.ts`, `expansion-cases.ts`, `test/bridges/hooks/{spawn-helpers,hook-env,skill-hook-overlay,event-router,dispatch}.test.ts`, `test/orchestrators/{plugin-options,reconcile/option-withhold}.test.ts`, `test/domain/{user-config,claude-mcp-variables}.test.ts`, `test/persistence/state-io.test.ts`. The other files that build a `ResolvedOptions` stay as they are when the new member is optional.

### New scenarios, one group per success criterion

| Criterion | Scenario | File | Profile |
|---|---|---|---|
| 1 | `configure` saves a value, keeps the other options, the other fields, and undeclared keys; it is there after `/reload` and in a new Pi | `features/plugin/configure.feature` (new) | adapter |
| 1 | each other writer keeps `pluginConfigs` (`enable`, `disable`, `uninstall`, `autoapply`) | `features/plugin/configuration.feature` | adapter |
| 2 | a hook reads the saved value in the variable and in exec form, over the default | `features/hook/options.feature` (new) | adapter |
| 2 | a stdio and an HTTP server get the saved value after one `/reload`, by `configure` and by a hand edit | `features/mcp-server/saved-options.feature` (new) | `@mcp`, both |
| 2 | the same for a trusted project's server, this extension first, and adapter first with `/reload` | same file | `@adapter-only` with the ID in the title |
| 2 | `${NAME}` in a saved value is filled; a credential name gives an empty text | same file | `@mcp`, both |
| 3 | undeclared key, refused value, mixed pairs: nothing saved, the reason, no typed value in the output | `features/plugin/configure.feature` | adapter |
| 3 | a project plugin uses the user's value; `pluginConfigs` in both project files and the user's local file change nothing | `features/hook/options.feature` and `saved-options.feature` | adapter; `@mcp` |
| 4 | a saved value that does not fit: the hook that names it does not run, another hook does; the server is held back, another one works; the load's row; `list` and `info`; the config bytes are unchanged | the same three files, `features/plugin/options.feature` for the rows | `@mcp` for the server part |
| 4 | a store that cannot be read: `pluginConfigs` is an array | `features/hook/options.feature` | adapter |
| 4 | a held-back server comes back after `configure` and one `/reload`; a user-disabled one stays disabled | `saved-options.feature` | `@adapter-only`; built-in part in `builtin-options.feature` |
| - | a skill's hook gets no option and keeps the reference as written | `features/skill/hooks.feature` | adapter |

Useful steps exist in `features/step_definitions/config.steps.ts`: `a config in scope {word} and layer {word}, with this text:` (230), `the {string} file of the {word} scope holds this text:` (323), `the config bytes of the {word} scope are remembered` and `... are unchanged` (206, 307). For adapter first, `leadingExtensions: [adapter.entry]` works; the model is `features/step_definitions/hook/mcp-tool-sessions.steps.ts:28-41`. The harness loads this extension first by default.

A scenario must check a value that differs from the default. A test that saves the default proves nothing.

### Measured time

`node scripts/cucumber.mjs --profile <p> <file>`, one file alone, 4 workers, 4 CPUs with another agent working on the machine. One number is one run.

| Profile | File: seconds (scenarios) |
|---|---|
| adapter, hooks and skills | `hook/process` 23 (11), `hook/failures` 26 (15), `hook/configuration` 26 (26), `hook/foreground-children` 31 (14), `skill/hooks` 32 (37), `skill/options` 23 (7), `slash-command/options` 13 (1), `agent/options` 14 (1) |
| adapter, servers | `mcp-server/options` 24 (14), `lifecycle` 29 (48), `project-scope` 24 (5), `configuration` 30 (27) |
| adapter, commands | `plugin/options` 25 (14), `configuration` 7 (14), `command-completion` 23 (12), `help` 13 (6), `usage-errors` 8 (122), `state-generation-refusal` 15 (36), `shared-scope-roots` 18 (37), `autoapply` 16 (35), `partial-install` 6 (6), `subagent-child` 83 (35) |
| builtin | `mcp-server/options` 16 (8), `builtin-options` 16 (5), `builtin-values` 17 (5), `lifecycle` 17 (34) |

All passed. The 24 commands took about 9 minutes one after the other.

Most files take 15 to 30 s, and the number of scenarios does not predict the time. `subagent-child` is the outlier. Pass the files of one plan in one command.

## Question 9: plan split

Rules that shape it: fallow refuses an export without a production caller, so each plan must hold its own caller; `docs/output-catalog.md`, `docs/json-output.md`, the schema, and the closed-set tests are one conflict zone; `index.ts`, `update-swap.ts`, `enable-disable.ts`, and `info.ts` are hot files.

| Wave | Plan | Content | Files (source) | Needs |
|---|---|---|---|---|
| 1 | 01 Saved values in hooks | store reader, "fits" rule, resolver, hydration seam, spawn refusal, environment, skill hooks, N5, N6, N8 | new `domain/option-values.ts`, `persistence/saved-options.ts`; `domain/user-config.ts`, `persistence/state-io.ts`, `bridges/hooks/{event-router,spawn-helpers,hook-env,skill-hook-overlay,dispatch}.ts`, `shared/errors-bridges.ts`, `orchestrators/skill-hooks.ts`, `orchestrators/plugin/{install-flow-results,install-cascade,enable-disable,update-swap}.ts`, `index.ts` (hydration deps) | - |
| 1 | 02 Vocabulary | `configured`, `invalid options`, the notice's new reasons and text, one `cause:` line per entry, **all** catalog states of the phase, N3 (the catalog pins that text) | `shared/notification-*.ts`, `shared/notify-reasons.ts`, `shared/errors.ts`, `persistence/config-io.ts`, `edge/browser/plugin-browser.ts`, `docs/{output-catalog,json-output}.md`, schema | - |
| 2 | 03 Saved values in MCP servers | values at the stage and in the variables, `${NAME}` filling, built-in registration, N4 | `domain/claude-mcp-variables.ts`, `bridges/mcp/{adapter-escape,builtin-entry,substitute,types}.ts`, `orchestrators/plugin-options.ts`, `orchestrators/mcp/builtin-registration-step.ts`, `orchestrators/plugin/{install-outcome,update-swap}.ts`, `index.ts` | 01 |
| 2 | 04 `configure` | typed text, writer, orchestrator, edge, help, completion | `domain/option-values.ts`, `persistence/config-write-back.ts`, `orchestrators/reconcile/autoapply-setting.ts` (extract), new `orchestrators/plugin/configure.ts` and `configure.messaging.ts`, `orchestrators/plugin/operations.ts`, new `edge/handlers/plugin/configure.ts`, `edge/{router,register,flag-catalog}.ts`, `edge/completions/provider.ts`, `edge/handlers/plugin/help.ts` | 01, 02 |
| 2 | 05 Rows | load row, `list`, `info` | `orchestrators/reconcile/{delisted-plugins,read-pass}.ts`, `orchestrators/plugin/{list-installed-row,list-flow,info}.ts` | 01, 02 |
| 3 | 06 Held-back servers | the one decision, the state function, stage, sync, OAuth decision, verbs | `domain/claude-mcp-variables.ts`, `bridges/mcp/{stage,option-withhold,adapter-entry,marker}.ts`, `orchestrators/reconcile/option-withhold.ts`, `orchestrators/marketplace/shared.ts` | 02, 03 |
| 4 | 07 Session points | sync at `session_shutdown` and `session_start`, sync and notices in `configure`, both load orders | `index.ts`, `orchestrators/plugin/configure.ts`, `orchestrators/plugin-options.ts` | 04, 06 |
| 5 | 08 Documents | `docs/{env-vars,hooks-compatibility,mcp-compatibility}.md`, README.md, README.es.md, PROJECT rows, CHANGELOG, probe copy to `docs/research/`, `.planning/codebase/*` | - | 07 |

- **Conflicts inside a wave: none in source** with this table. `index.ts` is in 01, 03, and 07, which are in different waves. `domain/option-values.ts` is in 01 and 04, `update-swap.ts` in 01 and 03: different waves too.
- **Tests that several plans want:** `test/index.test.ts` (01, 03, 04, 07; plan 03 and 04 are in one wave, so give the verb's case to 04 and let 03 avoid the file), `features/plugin/options.feature` (05 only).
- **Documents:** plan 02 owns `docs/output-catalog.md`. Plan 04 adds the command's name to `docs/json-output.md` and the schema, and no other plan of wave 2 touches them.
- Plan 02 can land words without a producer. The catalog's fixtures are message objects, so its tests need none. [ASSUMED for the union members: fallow reports unused exports, not unused union members]
- Plan 01 is the largest. If the planner splits it, cut after "resolver plus load-time hydration" and put the command-time routes (`install-flow-results`, `install-cascade`, `enable-disable`, `update-swap`) in a second plan of wave 1b. Do not cut between the reader and the hooks (fallow).
- Between plans 03 and 06, a server with a refused option is left out at the stage by today's rule. That is safe: no server starts with a wrong value.

## Standard Stack

No new package. Everything exists in the repository.

| Module | Version | Purpose |
|---|---|---|
| `typebox` | as locked | shape checks where a schema helps; the store reader needs only object tests |
| `write-file-atomic` through `shared/atomic-json.ts` | as locked | the only config write, behind `saveConfig` |
| `proper-lockfile` through `transaction/with-state-guard.ts` | as locked | the scope locks |
| `@earendil-works/pi-coding-agent` | 1.11.0 | `session_start`, `session_shutdown`, `isProjectTrusted()` |
| pi-mcp-adapter | 7.0.1, test peer only | the MCP side of the measurement |

**Package Legitimacy Audit:** this phase installs no package. **Removed for [SLOP]:** none. **Flagged [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```text
 user edits file ----+                      /claude:plugin configure ref KEY=VALUE
                     v                                   |
   <user scope>/claude-plugins.json  <--- saveConfig --- check all pairs -> refuse all
     pluginConfigs[id].options                           (records of both scopes)
                     |
         readSavedOptions (once per load, command, session event)
                     v
   record.userConfig (schema) --> resolveOptions(schema, saved)
                                     |  values / mcpValues / refused
        +----------------------------+-------------------------------+
        v                            v                               v
   hook routing entry        fill ${NAME} in the value         rows of load, list, info
        |                            |                          {invalid options} / {unreadable}
   refused and named?         blocked? (unset, refused,
    yes: hook error           unreadable, home path)
    no: env + exec fill        |adapter              |built-in MCP
                               v                     v
                  variables in process.env     yes: not registered
                  entry: reference             no: registered with the text
                   + disabled/withheld
                               |
              pi-mcp-adapter session_start -> connect -> server
```

### Patterns to follow

Optional second argument and optional new member (question 4). Read above, pass down (question 4). One pure state function for stage and sync (question 2). Commit point, then best effort (question 7).

### Anti-Patterns to Avoid

- **Falling back to the default for a refused value.** OPTST-05 and D-PO1-03 forbid it. A test must save a bad value over an option that has a default.
- **A `scope` argument on the store reader.** It invites a read of the project's file.
- **Copying `writeUnderLock`.** fallow fails on the clone.
- **Building the refusal text from the value.** Build it from the option's declaration and the key.
- **Reading trust from the saved answer of the last load in the new events.** Ask `ctx.isProjectTrusted()` in the event.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Config write | own `writeFile` | `saveConfig` (`config-io.ts:190`) | containment, atomic, validated, SPLIT-02 test |
| Lock | a lock file | `withExistingScopeLock`, `withLockedStateTransaction` | compromise and release errors are handled |
| `${user_config.KEY}` scan | a new regular expression | `replaceUserConfigReferences` (`user-config.ts:305`) | one grammar, same as Claude Code |
| Names of variables | string building | `hookOptionVariableName` (313), `ownedOptionVariableName` (318) | entry and variable must agree |
| Escape against the adapter's passes | own escaping | `serializeLiteral`, `ownedOptionVariables` | proved against the real adapter by the conformance test |
| Set and remove process variables | direct `process.env` edits | `planOptionLedger`, `applyOptionLedger` (`shared/session-env.ts:254`) | removes only what this extension set |
| Servers of a record | reading `mcpServerConfigs` | `recordedMcpServers` | checks the plugin root (NFR-10) |

## Common Pitfalls

1. **A variable is removed too early** (N4). Sign: a lazy server starts with an empty text after an unrelated command.
2. **The sync writes different bytes than the stage.** Sign: each `/reload` rewrites `mcp-adapter.json`, and a project server asks for approval again. Compare the bytes after stage, sync, and stage.
3. **A hook reader goes through `declaredOptions`.** Then a plugin with no `userConfig` loses its saved keys, against D-PO1-02.
4. **The home path is judged before `${NAME}` is filled** (question 3).
5. **The user's file is read before the lock and written after it.** Read again under the lock, as `writeUnderLock` does, or a parallel command loses its change.
6. **A row in both scopes, one warning per plugin.** One bad value and a plugin in two scopes give two rows. `reportUnreadableOptions` runs per scope and skips a plugin that already has a row (`hasRowOfKinds`).
7. **`configure` for a disabled plugin** must not print the `/reload` hint for that row (D-PO1-07). `applyAgain` skips disabled records (`plugin-options.ts:67`).
8. **`Number("")` is 0 and `Number("0x10")` is 16.** Refuse the empty text before `Number()`. `0x10` and `1e3` are accepted, as in Claude Code.
9. **A saved number for a text option** (`3` for a string) fits, because its text is judged (D-PO1-02). Do not test `typeof`.
10. **Prototype keys.** Use `Object.hasOwn` and `safeSet` for ids and keys from the file.

## Code Examples

The entry step with the rule of question 2 (today's line reads `withheldOf(entry) ?? own` without the test, `bridges/mcp/option-withhold.ts:91-98`):

```typescript
const own = Object.hasOwn(entry, "disabled") ? { disabled: entry.disabled } : {};
const withheld = entry.disabled === true ? (withheldOf(entry) ?? own) : own;
return rebuilt(entry, { value: true }, { ...marker, withheld });
```

The sentences of a refusal (probe B3, with the key in place of the title):

```text
This plugin has no option "nokey". Known options: a, b.
This plugin has no options "x", "y". Known options: a, b.
count: It takes a number between 1 and 5.
flag must be true or false (or 1/0, yes/no, on/off).
mode must be one of: slow, fast
mode is too long (over 64 KB).
mode must be a single line.
```

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|---|---|---|
| A1 | A resume into another project folder behaves as a fresh start | Question 1 | one more or one fewer line in the documents |
| A2 | An equal plugin and skill hook runs without options | N6 | a rare hook loses its value; easy to change |
| A3 | fallow does not report an unused member of a union type | Question 9 | plan 02 needs a producer, so merge it with 04 |
| A4 | The stand-in extension behaves as our real code will at the same points | Question 1 | the scenarios for both load orders in plan 07 show it |
| A5 | The CI time of the new scenarios fits the present shards | Question 8 | a shard timeout in `ci.yml` needs a change (D-CF1-16) |

## Open Questions (RESOLVED)

1. **Should the factory also serve a trusted project (N1)?** Known: it works, with two costs. Recommendation: document the case, and put the option in `tmp/plugin-options-questionable-decisions.md`. RESOLVED: no. D-PO1-06 keeps Pi's saved trust answer out of the factory, and plan 11 puts the open case into the documents.
2. **Separate `cause:` lines or one joined line?** Recommendation: separate lines for the refusal of `configure` only (question 6). RESOLVED: separate lines (D-PO1-07). Plan 04 builds them for `configure`, and plan 07 uses them for the row of the load too.
3. **The unset text names `/plugin manage`.** A user of Pi cannot open it. D-PO1-04 does not touch it. Recommendation: leave it in this phase; Phase 3 decides about required options. RESOLVED: it stays, as the phase boundary in CONTEXT.md says.

## Environment Availability

All dependencies are present: Node 24, npm 11.21.3, git, `fd`, Pi 1.11.0 (`node_modules`), pi-mcp-adapter 7.0.1 (`node_modules/.cache/optional-peers`). Nothing is missing and no fallback is needed.

## Validation Architecture

### Test Framework

| Property | Value |
|---|---|
| Framework | `node:test` (unit, integration), cucumber-js (behavior) |
| Config file | `package.json` scripts, `cucumber` profiles `adapter` and `builtin` |
| Quick run command | `node --test test/<path>.test.ts`; `npx cucumber-js --profile adapter --name '<title>'` |
| Full suite command | `npm run check:merge` after a merge, `npm run check` at the end of the phase |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|---|---|---|---|---|
| OPTST-01 | value survives `/reload` and restart | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature` | no, plan 04 |
| OPTST-03 | project files ignored | cucumber | `... --profile adapter features/hook/options.feature` | no, plan 01 |
| OPTST-05 | refused parts, file unchanged | cucumber | `... features/hook/options.feature features/mcp-server/saved-options.feature` | no, plans 01, 03, 06 |
| OPTUSE-01 | hook reads the saved value | cucumber | `... features/hook/options.feature` | no, plan 01 |
| OPTUSE-04 | server gets the saved value | cucumber, both profiles | `... --profile adapter` and `--profile builtin features/mcp-server/saved-options.feature` | no, plan 03 |
| OPTCMD-03 | the command | cucumber | `... features/plugin/configure.feature` | no, plan 04 |

### Sampling Rate

- **Per task commit:** the paired unit tests and the scenario by title. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check:merge`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

None as a separate wave. Each plan creates its feature file with the first scenario red before the code. A step "loads pi-mcp-adapter first" for a plain profile is missing (the present one also adds a model); plan 07 adds it.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---|---|---|
| V2 Authentication, V3 Session Management | no | - |
| V4 Access Control | yes | project trust gates the project's variables and entries; only the user's store is read |
| V5 Input Validation | yes | one rule set in `domain/option-values.ts`; own-property reads |
| V6 Cryptography | no | `ownedOptionVariableName` uses sha256 for a name, not for secrecy |
| V7 Errors and Logging | yes | D-PO1-09: no message or debug line holds a value |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| A value runs as shell code | Elevation | shell-form `${user_config.KEY}` stays refused; exec form passes an argument array |
| A project file sets an option of a user's plugin | Tampering | the reader has no project path (OPTST-03) |
| A value names a credential (`${ANTHROPIC_API_KEY}`) and sends it to a server | Information Disclosure | the AVAR-05 list over both field classes |
| A value names another plugin's owned variable | Information Disclosure | `PI_CLAUDE_MARKETPLACE_*` is never filled |
| The adapter expands a marker in a value (`$env:X`, `{env:X}`, `~/`) | Information Disclosure, Tampering | `serializeLiteral`; home-path rule on the filled value |
| A value is a command for the adapter (`!cmd`) | Elevation | the adapter tests the raw text before it fills (`utils.ts:178, 235-236`), and our entry holds a reference |
| A typed value reaches the session file through a message | Information Disclosure | fixed sentences; N3 |
| `__proto__` as a plugin id or key | Tampering | `Object.hasOwn`, `safeSet`, `Map` |
| An untrusted project feeds `process.env` | Elevation | `{ kind: "remove" }` for an untrusted project in each new event |

## Sources

### Primary (HIGH confidence)

- This repository at commit 52a58e4; each `file:line` above was opened in this research. [VERIFIED: codebase, paths in the text]
- Runs of Pi 1.11.0 with pi-mcp-adapter 7.0.1, 51 runs, question 1. [VERIFIED: measured]
- `node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:3193-3229`, `dist/main.js:663-671`. [VERIFIED: read]
- pi-mcp-adapter 7.0.1 package source: `utils.ts:146-154, 178, 235-236`, `init.ts:380-405`, `project-server-trust.ts:92-102`, `config.ts:2005-2055`. [VERIFIED: read]
- `01-UPSTREAM-PROBE.md` (Claude Code 2.1.358), sections A1, A2, A5, B2-B4, C1-C5, D1-D5. [CITED]
- `.planning/PROJECT.md`, rows D-PG10-04 to D-PG10-25, D-PG9-14, D-PO-02, D-NBC-06, D-SI-01, D-MB-12. [CITED]

No web source was used, so there is no secondary or tertiary source.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing new
- Architecture: HIGH for the readers and callers; MEDIUM for the OAuth decision in the sync, which has no precedent in the code
- Pitfalls: HIGH for timing (measured), MEDIUM for the lock-test counts, which other work on the branch can change

**Research date:** 2026-12-26
**Valid until:** 2027-01-25, or the next release of Pi or pi-mcp-adapter
