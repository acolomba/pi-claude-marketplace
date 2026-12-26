# Comparative analysis: pi-code, area by area

This report is from 2026-12-13. The parity ledger under `docs/parity/` holds the current state.

This document holds the detail tables of [pi-code.md](pi-code.md). Read that document first. It gives the subject, the baseline, the method, the evidence marks `[S]`, `[D]`, `[I]`, and `[N]`, the summary, and the candidate backlog items.

Each table has the columns pi-code, this project, and which one covers more. The notes below each table hold what a discussion needs. The candidate items, with IDs such as `PC-03`, are collected in [Candidate backlog items](pi-code.md#candidate-backlog-items).

pi-code paths are relative to `extensions/` in its repository, at commit `cbc54b2e`, except a path that starts with `tests/`, `docs/`, or `.github/`. `vitest.config.ts` is at its root. Our paths are relative to the root of this repository.

## 1. Acquisition

| Topic                               | pi-code                                                                                                          | This project                                                                                 | Covers more                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Add a marketplace                   | None `[S]`                                                                                                       | `marketplace add`, `update`, `remove`, `list`, `info`, `autoupdate`                          | Us                                       |
| Install, update, uninstall a plugin | None. `/claude-plugins` only turns a plugin on or off `[S]` (`plugins.ts`)                                       | `install`, `update`, `reinstall`, `uninstall`, `prune`, `fetch`, `bootstrap`, `import`       | Us                                       |
| Source kinds                        | All the kinds that Claude Code cached, `npm` and `archive` included `[I]`                                        | `path`, `github`, `url`, `git-subdir`. `npm` and hosted plugin sources are refused (PSRC-01) | Us alone. pi-code where Claude Code runs |
| Private hosts, SSH, submodules      | No git code for plugins `[S]`                                                                                    | All present                                                                                  | Us                                       |
| Version choice                      | The directory that `installed_plugins.json` records, else the newest directory with no `.orphaned_at` mark `[S]` | Commit pins, tags, version constraints                                                       | Us                                       |
| Local marketplace, `./` entry       | Loads from the marketplace folder at each session start, so an edit applies after `/reload` `[S]`                | A path-source plugin is staged at install. An edit needs `reinstall` or `update`             | pi-code, for a plugin author's edit loop |
| Browse and discover                 | None                                                                                                             | `browse` picker, `search`, `list --available`, `--remote`                                    | Us                                       |

Notes:

- The search of `extensions/` found no `git clone`, no `ls-remote`, no `npm install`, and no marketplace command. The child processes that pi-code starts are for hooks, MCP, subagents, the monitor, the memory editor, a `git` call for subagent worktrees, and a browser for OAuth. `[S]`
- `internal/plugins.ts:115-141` picks the version. It prefers the user-scope install record. With no usable record, it sorts the version directories and skips each one that holds `.orphaned_at`. `[S]`
- `internal/plugins.ts:165-175` loads a local marketplace's `./` entry from the marketplace itself, and tests the real path against the marketplace root. pi-code's documents say that Claude Code does the same. `[D]` We did not read that in the upstream documents. `[N]`

Candidates: PC-17.

## 2. Lifecycle, state, and enablement

| Topic                  | pi-code                                                                          | This project                                                          | Covers more                                         |
| ---------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------- |
| Scopes                 | User only. Project settings never turn a plugin on or off `[S]`                  | User and project, with independent records                            | Us                                                  |
| Enable and disable     | A five-level chain, below `[S]`                                                  | `enable`, `disable`, declared `enabled` values, `defaultEnabled`      | pi-code for managed settings. Us for scopes         |
| Managed settings       | A managed `enabledPlugins` entry forces a plugin on or off `[S]`                 | Not read                                                              | pi-code                                             |
| Dependencies           | The `dependencies` field is not read `[S]`                                       | Closure resolution, version constraints, dependency status            | Us                                                  |
| Declared configuration | None                                                                             | `claude-plugins.json`, `.local.json`, `pending`, `apply`, `autoapply` | Us                                                  |
| Recovery               | None needed. It keeps no derived files                                           | Phase ledger with rollback, `reset`, generation gate                  | Us. pi-code has less to recover                     |
| Locking                | One atomic write of Pi's `settings.json`, with no lock `[S]`                     | `proper-lockfile` on each scope                                       | Us                                                  |
| Plugin data            | `${CLAUDE_PLUGIN_DATA}` is Claude Code's own `~/.claude/plugins/data/<id>` `[S]` | Our own `data/` tree, with `--keep-data`                              | Different. pi-code shares the data with Claude Code |

The enablement chain is in `internal/plugins.ts:387-397`. The first level that has an entry for the plugin decides:

1. A managed-settings `enabledPlugins` entry.
2. The `--settings` flag.
3. `piCode.enabledPlugins` in `~/.pi/agent/settings.json`.
4. `enabledPlugins` in the Claude user settings file.
5. The manifest's `defaultEnabled`, which is `true` when absent.

Notes:

- Level 5 has a side effect. A cached plugin with no entry in the user settings loads by default. pi-code reads `enabledPlugins` from the user settings only, never from a project's settings. So a plugin that Claude Code installed for one project, with no entry in the user settings, loads in every Pi project. `[S]` Where Claude Code writes the entry for a project-scope install was not read upstream. `[N]` Their test at `tests/plugins.test.ts:122` pins this result. The header comment of `internal/plugins.ts` says "Only an explicit true enables", which no longer matches the code. `[S]`
- `internal/plugins.ts:471` holds their own comment on the missing lock: a write by Pi between the read and the rename is lost. `[S]`
- Level 3 exists for a plugin that also ships as a native Pi package. The same switch is how a user stops a double load when our extension is installed too. See [Both extensions installed](pi-code.md#both-extensions-installed).

Candidates: PC-18.

## 3. Component kinds

| Kind                               | pi-code                                                                 | This project                                               | Covers more          |
| ---------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------- |
| Skills                             | Yes `[S]`                                                               | Yes                                                        | See area 4           |
| Commands                           | Yes `[S]`                                                               | Yes                                                        | See area 4           |
| Agents                             | Yes, with its own runner `[S]`                                          | Yes, through pi-subagents                                  | See area 5           |
| Hooks                              | Yes `[S]`                                                               | Yes                                                        | See areas 6 to 9     |
| MCP servers                        | Yes `[S]`                                                               | Yes                                                        | See area 10          |
| Output styles                      | Yes `[S]`                                                               | Counted as unsupported                                     | pi-code              |
| Workflows                          | Not read `[S]`                                                          | Yes, through `@quintinshaw/pi-dynamic-workflows`           | Us                   |
| `bin` on `PATH`                    | Not read `[S]`                                                          | Yes                                                        | Us                   |
| A plugin's own npm or bun packages | Not handled. Claude Code's cache holds what Claude Code installed `[I]` | Installed in the `packages` phase                          | Us                   |
| `lspServers`, `monitors`, `themes` | Not read, nothing reported `[S]`                                        | Not run. Reported, and the plugin is `partially-available` | Us, for the report   |
| `channels`, plugin `settings.json` | Not read, nothing reported `[S]`                                        | Not run. Reported                                          | Us, for the report   |
| `userConfig` options               | Reads the values that Claude Code saved `[S]`                           | Defaults only                                              | pi-code. See area 11 |
| MCP bundles, `.mcpb` and `.dxt`    | Not read `[S]`                                                          | Reported as `{unsupported mcp}` (MCPB-01)                  | Us, for the report   |

The manifest keys that pi-code reads are `name`, `defaultEnabled`, `commands`, `skills`, `agents`, `hooks`, `mcpServers`, and `outputStyles`. A search for `lspServers`, `monitors`, `themes`, `workflows`, `dependencies`, and `.lsp.json` found nothing. `[S]`

pi-code does run a monitor feature and a status line. Both belong to the user's own Claude settings, not to a plugin's `monitors` field or a plugin's `settings.json`. `[S]`

## 4. Skills and commands

| Topic                            | pi-code                                                                                                     | This project                                                                                                                                                                | Covers more                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| How a plugin skill is registered | As an extension command, `/plugin:name`, with `pi.registerCommand` `[S]` (`skills.ts:236`)                  | As a Pi skill, `/skill:plugin-name`, plus an alias `/plugin:name`                                                                                                           | Different                        |
| Name the user types              | `/plugin:name`, as in Claude Code                                                                           | `/skill:plugin-name`, or the alias when no other command holds it                                                                                                           | pi-code                          |
| Model invocation of a skill      | A `plugin_skill` tool with a listing in its description `[S]` (`skills.ts:271-290`)                         | Pi's own skill path. `${CLAUDE_*}` variables, `effort`, `disallowed-tools`, `hooks`, and `context: fork` apply. Arguments and `!` commands do not (SKILLMODEL-01, a Pi gap) | pi-code for arguments            |
| Model invocation of a command    | A `slash_command` tool `[S]`                                                                                | The `run_plugin_command` tool                                                                                                                                               | Even                             |
| Arguments, `!` spans, `@file`    | Yes. A model call never runs a `!` span `[D]`                                                               | Yes, on typed skills and commands                                                                                                                                           | Even                             |
| `user-invocable: false`          | No command is registered, and a typed call is refused `[D]`                                                 | A typed call is refused (D-RG8-01); Pi's own row stays (Pi gap)                                                                                                             | pi-code                          |
| `context: fork`                  | Runs the skill in a subagent, in the background `[D]`                                                       | Runs the skill or command in a pi-subagents child, since runtime-gaps (D-RG6-01 to D-RG6-07)                                                                                | Even. pi-code needs no companion |
| `model`, `effort`                | Sets the session model and the thinking level for one run, then restores them `[S]` (`commands.ts:364-414`) | Sets the model and the thinking level of a typed start for one run, then gives the session's back, also after a crash (D-RG5-01, D-RG7-01, D-RG7-04)                        | Even                             |
| `allowed-tools`                  | Limits the tool set of the run `[S]` (`commands.ts:486-505`)                                                | Ignored, with no warning                                                                                                                                                    | pi-code does more. See the note  |
| `disallowed-tools`               | Applied `[D]`                                                                                               | Applied for the run, since runtime-gaps (D-RG5-03, D-RG5-04). It does not reach a foreground child that is no fork (FGCHILDLIMIT-01)                                        | Even                             |
| Skill frontmatter `hooks`        | Registered when the skill runs, for the rest of the session, with `once` `[D]`                              | Start with the skill, with `once`, since runtime-gaps (D-RG10-01 to D-RG10-05)                                                                                              | Even                             |
| `skillOverrides`                 | Not applied to plugin skills, as in Claude Code `[D]`                                                       | Not applicable                                                                                                                                                              | Even                             |
| A `SKILL.md` at the plugin root  | Not found `[S]` (`skills.ts:175-178`)                                                                       | Not found without a declaration (`docs/skills-commands-compatibility.md`)                                                                                                   | Even                             |
| Two plugins with one skill name  | The first one wins, with a warning `[D]`                                                                    | Names hold the plugin name, so no clash                                                                                                                                     | Us                               |

Notes:

- The registration design is the main finding of this area. pi-code keeps plugin skills out of Pi's skill loader and owns both entry points. That gives it the Claude Code name, a refusal for `user-invocable: false`, and expansion on the model's path. This extension now refuses the typed call too, without leaving Pi's skill loader (D-RG8-01). The cost is that a plugin skill is not in Pi's native skill listing. The model reads the list from the description of one tool. Over a budget of 1% of the context window, pi-code keeps each name and drops descriptions. `[S]`
- pi-code's `allowed-tools` differs from Claude Code on purpose. Their document says that Claude Code only pre-approves the listed tools and leaves the other tools callable, and that pi-code restricts the run to the listed tools. `[D]` Our rule, to ignore the field, matches the upstream effect in a host with no permission prompts. This is not a candidate.
- For `model`, pi-code resolves a name against the models that the user can run: an exact id first, then a substring of the id or the display name (`internal/model-lookup.ts`). `inherit` and an unknown name change nothing. `[S]` We read Claude Code's words and Claude Code's model names from a fixed table, with no substring match, and an unknown name keeps the session's model with one warning (D-RG7-02, D-RG7-03).
- For a plugin skill, the manifest's `skills` entries add to the `skills/` folder, and do not replace it (`skills.ts:139-141`). `[S]`

Candidates: PC-23. PC-10 to PC-13 are closed in runtime-gaps.

## 5. Agents

| Topic                            | pi-code                                                                                                              | This project                                                                         | Covers more                |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------- |
| Runner                           | Its own `subagent` tool. A child is `pi --mode json -p --no-session` `[S]` (`subagent/child.ts:158`)                 | pi-subagents, an optional companion                                                  | pi-code needs no companion |
| Agent name                       | `plugin:name`, as in Claude Code `[S]`                                                                               | A generated pi-subagents name                                                        | pi-code                    |
| `model`                          | A full id is passed on. A tier alias is resolved against the user's models at run time, else the session model `[S]` | Dropped by default. `--map-model` maps aliases to fixed first-party ids at install   | Different. See the note    |
| `tools`, `disallowedTools`       | Yes. A scoped entry grants the whole tool `[D]`                                                                      | Yes                                                                                  | Even                       |
| `effort`, `skills`, `background` | Yes `[D]`                                                                                                            | Yes (`bridges/agents/convert.ts:42-54`)                                              | Even                       |
| Skill preload, third lookup      | The first plugin that ships the name `[S]` (`subagent/agents.ts:132-136`)                                            | The agent's own plugin only (AGTSKILL-01)                                            | pi-code                    |
| `maxTurns`                       | Yes. The result is marked partial `[D]`                                                                              | Dropped. pi-subagents has no turn limit (D-RG15-03)                                  | pi-code                    |
| `memory`                         | Yes, a store for each agent under `.claude/agent-memory` `[D]`                                                       | `user` and `project`, since runtime-gaps (D-RG15-01). `local` is dropped (AGTMEM-01) | pi-code, for `local`       |
| `isolation: worktree`            | Yes, a temporary git worktree `[D]`                                                                                  | Dropped, by decision (D-RG15-04)                                                     | pi-code                    |
| `hooks`, `permissionMode`        | Ignored for a plugin agent, as in Claude Code `[S]`                                                                  | Dropped, with a warning that names the upstream rule                                 | Even                       |
| `mcpServers` on an agent         | Not read `[N]`                                                                                                       | Dropped with a guided warning                                                        | Even                       |
| Built-in agents                  | Explore, Plan, general-purpose `[D]`                                                                                 | None. Out of scope                                                                   | Not applicable             |
| Parallel, chain, background      | Yes `[D]`                                                                                                            | What pi-subagents gives                                                              | Even                       |
| MCP tools in a child             | The child gets `--mcp-config` with a copy of the merged servers `[D]`                                                | Grant forms in the agent file, for each MCP implementation                           | Different                  |

Notes:

- The model rule is a real design difference. pi-code treats `sonnet`, `opus`, `haiku`, and `fable` as tiers and finds a model that this user can run (`subagent/agents.ts:55-78`). With no match, the child runs on the session model. We write a fixed Anthropic model id at install, and only with `--map-model`. pi-code's rule never produces an id that the user cannot run. Its fuzzy match can also pick a model that only shares a substring with the alias. `[S]`
- pi-code can run `maxTurns`, `memory`, and `isolation` because it owns the runner. For us, each one depends on what pi-subagents accepts. It accepts `memory` for `user` and `project`, and these work since runtime-gaps (D-RG15-01).
- RTREG-01 records why we declined run-time agent registration. Nothing in pi-code changes those reasons.

Candidates: PC-14, PC-15.

## 6. Hooks: events

| Event                                                                                                                        | pi-code                                                                                              | This project                                                                                                                                                                                                                                   | Covers more                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `PreToolUse`, `PostToolUse`, `PostToolUseFailure`                                                                            | Yes `[S]`                                                                                            | Yes                                                                                                                                                                                                                                            | Even                                                                                             |
| `SessionStart`, `SessionEnd`, `UserPromptSubmit`                                                                             | Yes `[S]`                                                                                            | Yes                                                                                                                                                                                                                                            | Even                                                                                             |
| `PreCompact`, `PostCompact`                                                                                                  | Yes `[S]`                                                                                            | Yes                                                                                                                                                                                                                                            | Even                                                                                             |
| `Stop`                                                                                                                       | On `agent_end`. A block starts a new turn. Cap of 8 blocks in a row `[S]` (`hooks/index.ts:852-889`) | On `agent_before_settle`. A block continues the same run (D-PG5-01)                                                                                                                                                                            | Us, closer to upstream                                                                           |
| `StopFailure`                                                                                                                | Not bridged `[D]`                                                                                    | Yes                                                                                                                                                                                                                                            | Us                                                                                               |
| `UserPromptExpansion`                                                                                                        | Not bridged `[D]`                                                                                    | Yes                                                                                                                                                                                                                                            | Us                                                                                               |
| `SubagentStart`, `SubagentStop`                                                                                              | Yes `[S]`                                                                                            | Yes, since runtime-gaps (D-RG4-01 to D-RG4-05). A child of pi-subagents runs both with full effect, in the background or in the foreground (D-FCH-01, D-FCH-04). A child under a capability ceiling that denies extensions does not (SAGAP-01) | Even. pi-code's start context reaches each child. Our `SubagentStop` block keeps a child running |
| `PostModelSwitch`                                                                                                            | Yes, on `model_select` `[S]`                                                                         | Yes, on `model_select` and on a resume. The matcher reads Claude Code's model name (D-RG3-01)                                                                                                                                                  | Us, closer to upstream                                                                           |
| `PreModelSwitch`                                                                                                             | Not bridged. Pi has no veto `[D]`                                                                    | No. A named Pi gap (HEVT-04)                                                                                                                                                                                                                   | Even                                                                                             |
| `Notification`                                                                                                               | `idle_prompt` only, from a 60-second timer `[S]`                                                     | `idle_prompt` only, since runtime-gaps (D-RG9-01). The first key also cancels it, as in Claude Code                                                                                                                                            | Even                                                                                             |
| `InstructionsLoaded`                                                                                                         | Yes, from its own context loader `[S]`                                                               | No                                                                                                                                                                                                                                             | pi-code. Tied to `.claude` reuse                                                                 |
| `PreToolUse` for a typed `!` line                                                                                            | Yes, on `user_bash` `[D]`                                                                            | No, as in Claude Code (D-RG16-01)                                                                                                                                                                                                              | Us, closer to upstream                                                                           |
| `PermissionRequest`, `Setup`, `FileChanged`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `MessageDisplay`, `Elicitation` | Not bridged `[D]`                                                                                    | Not supported                                                                                                                                                                                                                                  | Even                                                                                             |

Notes:

- `SubagentStart` runs before the spawn, through a seam between pi-code's hook extension and its subagent extension. The hook's `additionalContext` goes in front of the child's first prompt. It cannot block the spawn. `SubagentStop` runs after the child exits, carries `last_assistant_message`, and has no `agent_transcript_path`, because the child writes no session file. `[D]`
- pi-code's `PostModelSwitch` matches the matcher against the new model id. `requested_model` is `null`, and the cost fields are absent. `[D]` HKMS-01 named this route as the weaker option, because a matcher written for a Claude model name can silently never run. We match against Claude Code's name of the model, which we derive from the Pi model id (D-RG3-01), and we send the cost fields as Pi's estimate (D-RG3-03).
- `Notification` with `idle_prompt` runs when the turn ended about 60 seconds ago, the user typed nothing since, and no background subagent runs. Input, the next turn, or a session switch cancels the timer. `[D]` We run `idle_prompt` too since runtime-gaps (D-RG9-01 to D-RG9-04), with Claude Code's rule: the first key also cancels our clock, and so does a `/reload`.
- pi-code's `Stop` reads `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` (`hooks/index.ts:141-150`). `[S]` Compare HOOKSTOPCAP-01.
- The Pi events that pi-code subscribes to are `session_start`, `before_agent_start`, `tool_call`, `tool_execution_end`, `tool_result`, `user_bash`, `input`, `agent_end`, `session_before_compact`, `session_compact`, `model_select`, and `session_shutdown`. `[S]` It uses no `agent_before_settle` and no `agent_settled`, because its peer range admits Pi releases that have neither.

Candidates: PC-05, PC-06, PC-07, PC-08.

## 7. Hooks: handler types

| Type       | pi-code                                                                           | This project                                                                                | Covers more                                         |
| ---------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `command`  | Shell form and exec form `[S]`                                                    | Shell form and exec form                                                                    | Even                                                |
| `http`     | Yes `[S]` (`hooks/runners.ts:248-274`)                                            | Yes, since runtime-gaps (D-RG11-01 to D-RG11-06)                                            | Even                                                |
| `prompt`   | Yes `[S]` (`hooks/runners.ts:278-327`)                                            | Yes, since runtime-gaps (D-RG12-01 to D-RG12-05)                                            | Even                                                |
| `mcp_tool` | Yes, for a server that pi-code connects itself `[S]` (`hooks/runners.ts:363-383`) | Yes, for a server that pi-mcp-adapter connects, since runtime-gaps (D-RG14-01 to D-RG14-05) | Even. Neither reaches a server of Pi's built-in MCP |
| `agent`    | Yes `[S]` (`hooks/runners.ts:392-401`)                                            | Yes, with pi-subagents, since runtime-gaps (D-RG13-01 to D-RG13-04)                         | Even. pi-code needs no companion                    |

How each type works in pi-code:

- **`http`:** one `fetch` POST of the event JSON. Only a 2xx answer with a JSON body gives a decision, read like the stdout of a command hook. Each other result is a non-blocking error. A header value can name `$VAR` or `${VAR}`, and only a variable in the hook's `allowedEnvVars` is filled. The `allowedHttpHookUrls` setting gates the target: when it is absent, each URL is allowed, and an empty list blocks each `http` hook. `[S]`
- **`prompt`:** one model call in the Pi process, through `completeText` of `@earendil-works/pi-ai`, on the session model or the hook's `model`. `$ARGUMENTS` is replaced by the event JSON, and the JSON is appended when the text has no `$ARGUMENTS`. pi-code's own system prompt tells the model to answer with a `hookSpecificOutput.permissionDecision` object. `[S]` We did not compare that prompt with the answer format that Claude Code documents for a `prompt` hook. `[N]`
- **`mcp_tool`:** a call of one tool on a connected server, with `${path}` references in `input` filled from the event JSON. It works only for a server on pi-code's own MCP client. For a server that Pi's built-in MCP connects, the hook cannot run. `[D]`
- **`agent`:** a subagent with `Read`, `Grep`, and `Glob`, through pi-code's own runner. Its last text is read as the decision. `[S]`

For each type, a missing model, server, or runner is non-blocking. A timeout fails closed on `PreToolUse` and `UserPromptSubmit`. `[S]`

Candidates: PC-01, PC-02, PC-03, PC-04.

## 8. Hooks: fields, decisions, and environment

| Topic                                                            | pi-code                                                                                             | This project                                                                                                         | Covers more            |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `async`, `asyncRewake`                                           | Yes `[S]`                                                                                           | Yes                                                                                                                  | Even                   |
| `if`, `shell`, `args`, `timeout`                                 | Yes `[S]`                                                                                           | Yes                                                                                                                  | Even                   |
| `once`                                                           | For skill frontmatter hooks only. Their comment says that Claude Code does the same `[S]`           | Yes                                                                                                                  | Different `[N]`        |
| `onFailure`                                                      | Not found in a search `[S]`                                                                         | Yes                                                                                                                  | Us                     |
| `statusMessage`                                                  | Not found in a search `[S]`                                                                         | No (Pi gap)                                                                                                          | Even                   |
| `permissionDecision: "ask"`                                      | A confirm dialog. Blocks in a headless run `[D]`                                                    | The same                                                                                                             | Even                   |
| `permissionDecision: "defer"`                                    | Blocks the call `[D]`                                                                               | Ignored with a debug line (D-CF5-11)                                                                                 | Different              |
| `updatedInput`, `updatedToolOutput`                              | Yes `[D]`                                                                                           | Yes                                                                                                                  | Even                   |
| Timeout on `PreToolUse`, `UserPromptSubmit`                      | Fails closed, at 60 seconds by default `[D]`                                                        | Follows upstream, with `onFailure`                                                                                   | Us, closer to upstream |
| Parallel run and merge                                           | `Promise.all` for each event `[S]`                                                                  | Parallel, folded in routing order                                                                                    | Even                   |
| `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_PROJECT_DIR` | Set `[S]` (`hooks/runners.ts:122-146`)                                                              | Set                                                                                                                  | Even                   |
| `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`                        | Set `[S]`                                                                                           | Set for hook commands, since runtime-gaps (HVAR-01)                                                                  | Even                   |
| `CLAUDE_PLUGIN_OPTION_<KEY>`                                     | Not set. A warning text names it `[S]`                                                              | Set                                                                                                                  | Us                     |
| `CLAUDE_ENV_FILE`                                                | Not found in a search `[S]`                                                                         | Set                                                                                                                  | Us                     |
| Tool names in matchers                                           | Claude Code names for each pi-code tool, `Agent`, `Skill`, `WebFetch`, `TodoWrite` among them `[D]` | Eight built-in tools, and `Agent` and `Task` for pi-subagents' tool (D-RG4-01). `WebFetch`, `TodoWrite` are unmapped | pi-code                |
| Report of a hook that cannot run                                 | A `console.warn` line for some cases `[S]`                                                          | `{unsupported hooks}`, `--partial`, and the list in `plugin info`                                                    | Us                     |

Notes:

- pi-code drops a shell-form hook that names `${user_config.*}` and prints a warning. The warning tells the plugin author to read `CLAUDE_PLUGIN_OPTION_<KEY>` from the environment (`hooks/config.ts:278`). No code sets that variable: the only two matches in `extensions/` are a comment and this warning. `[S]` So the advice in the warning does not work under pi-code.
- The tool-name row matters for a plugin whose hook has the matcher `Agent` or `Task`. Under pi-code that hook runs on a subagent call. Under this project it runs too since runtime-gaps, on a call of pi-subagents' tool that starts one child, and on the launch of each workflow child (D-RG4-01, D-RG4-02).
- pi-code fails closed on a timeout because Pi has no permission prompt to fall back on. That is a stated divergence from Claude Code. `[D]`

Candidates: none open. The two variables of HOOKENV-01 are set since runtime-gaps, and PC-09 is closed in runtime-gaps by D-RG4-01 to D-RG4-03.

## 9. Hooks: where they come from, and child sessions

| Topic                              | pi-code                                                                                     | This project                                                                                                                                | Covers more    |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `hooks/hooks.json`                 | Yes `[S]`                                                                                   | Yes                                                                                                                                         | Even           |
| `plugin.json` `hooks` field        | Paths and inline objects, merged after `hooks/hooks.json` `[S]` (`hooks/config.ts:291-324`) | Paths and inline objects, merged after `hooks/hooks.json` in manifest order, as in Claude Code (D-RG2-01)                                   | Even           |
| Marketplace entry `hooks` field    | Not read. pi-code reads no marketplace entry for a cached plugin `[I]`                      | The inline object replaces the events it names, as in Claude Code. The path and array forms give `{unsupported hooks}` (D-RG2-01, D-CF5-20) | Us             |
| Skill frontmatter hooks            | Yes `[D]`                                                                                   | Yes, since runtime-gaps (D-RG10-01 to D-RG10-05)                                                                                            | Even           |
| Agent frontmatter hooks            | Ignored for a plugin agent, as in Claude Code `[S]`                                         | Dropped                                                                                                                                     | Even           |
| The user's own settings hooks      | Yes, from the Claude settings files `[S]`                                                   | Out of scope                                                                                                                                | Not applicable |
| A change while a session runs      | A file watcher reloads the hook configuration `[D]`                                         | A staged copy. `reinstall`, then `/reload`                                                                                                  | Different      |
| Tool hooks in a subagent child     | Yes. The child is a full Pi process `[S]` (`hooks/index.ts:316-321`)                        | Yes                                                                                                                                         | Even           |
| Session events in a subagent child | Do not run `[S]`                                                                            | Do not run                                                                                                                                  | Even           |
| A view of the resolved hooks       | `/hooks` prints each hook with its matcher and source `[S]` (`hooks/config.ts:372-388`)     | `plugin info` for one plugin                                                                                                                | pi-code        |

Notes:

- `loadPluginHooks` and its helper are about 35 lines. It loads `hooks/hooks.json` first, then each entry of the manifest field. An entry is a path inside the plugin root or an inline object. A path that is listed twice loads once. `[S]` That is a short reference for HOOKMERGE-01, for the `plugin.json` half only. This project now merges both fields as Claude Code does (D-RG2-01).

Candidates: none open. PC-13 is closed in runtime-gaps by D-RG10-01 to D-RG10-05.

## 10. MCP servers

| Topic                                 | pi-code                                                                                                           | This project                                                                    | Covers more                |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------- |
| Runtime                               | Pi's built-in MCP on Pi 0.99 and later, else its own client on `@modelcontextprotocol/sdk` `[S]`                  | Pi's built-in MCP or pi-mcp-adapter                                             | pi-code needs no companion |
| When it keeps its own client          | `sse`, `ws`, `headersHelper`, a name outside `[A-Za-z0-9_-]`, a managed MCP policy `[S]` (`mcp/native.ts:90-132`) | Not applicable                                                                  | Not applicable             |
| Tool names, built-in                  | `mcp__plugin_<plugin>_<server>__<tool>` `[S]`                                                                     | The same                                                                        | Even                       |
| Tool names, own client or adapter     | `<server>_<tool>`. Hook matchers still see the Claude Code name `[D]`                                             | The Claude Code name under pi-mcp-adapter too                                   | Us                         |
| Deferred tools, `alwaysLoad`          | `exposure: "deferred"` or `"direct"`. Reads `ENABLE_TOOL_SEARCH` `[S]`                                            | The same two values. `ENABLE_TOOL_SEARCH` not read `[N]`                        | Even                       |
| `type: "sse"`                         | Own client `[S]`                                                                                                  | pi-mcp-adapter only                                                             | pi-code                    |
| `type: "ws"`                          | Own client, with no header authentication `[D]`                                                                   | `{unsupported mcp}`                                                             | pi-code                    |
| `headersHelper`                       | Own client `[S]`                                                                                                  | `{unsupported mcp}`                                                             | pi-code                    |
| OAuth                                 | `clientId`, `callbackPort`, `scopes`. `authServerMetadataUrl` is refused with a warning `[D]`                     | All four fields                                                                 | Us, by one field           |
| MCP prompts as commands               | Own client only `[D]`                                                                                             | What the MCP implementation gives                                               | Even `[N]`                 |
| Credential variables                  | A project or plugin `headersHelper` runs without variables named like credentials `[D]`                           | Claude Code's deny-lists of 2.1.291 for the fields of a plugin server           | Us                         |
| Managed MCP policy                    | `managed-mcp.json`, `allowedMcpServers`, `deniedMcpServers` `[D]`                                                 | Not read                                                                        | pi-code                    |
| `.mcp.json` and manifest `mcpServers` | Inline map, one path, or a list of paths `[S]` (`mcp/config.ts:216-236`)                                          | The same forms                                                                  | Even                       |
| A server that cannot run              | A `console.warn` line, or a failed connection `[S]`                                                               | `{unsupported mcp}`, `--partial`, and the verdict for the active implementation | Us                         |

Notes:

- pi-code's fallback list is evidence about Pi. On the newest Pi, pi-code still cannot give `sse`, `ws`, or `headersHelper` to Pi's built-in MCP, so it keeps a second client for them. That matches the three rows in the "Partially available plugins" table of `docs/mcp-compatibility.md`. These are Pi gaps for both projects.
- A second MCP client has a cost. pi-code's own document lists what is lost for a server that Pi connects: prompts as commands, `@server:uri` mentions, `mcp_tool` hooks, and its reconnect schedule. It also lists what is lost for a server on its own client: Pi's resource tools, and the Claude Code tool name. `[D]`
- pi-code expands `${VAR}` itself and then escapes each value for Pi, so that Pi runs no value that starts with `!` and expands no `$` (`mcp/native.ts:25-30`). `[S]` Compare our closed item MENVX-01, which fixed the same class of problem.

Candidates: none new. PC-04 is closed in runtime-gaps by D-RG14-01 to D-RG14-05, through pi-mcp-adapter. For a server that Pi's built-in MCP connects, neither project has a tool call.

## 11. Plugin options and variables

| Topic                                            | pi-code                                                                                 | This project                                                             | Covers more       |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------- |
| Where a value comes from                         | `pluginConfigs[id].options` in the Claude user settings and the `--settings` flag `[S]` | The option's `default` only (D-PG10-06)                                  | pi-code           |
| A value that the user typed                      | Yes, when the user typed it in Claude Code `[S]`                                        | No way to save one yet (USRCFG-01, steps 2 and 3)                        | pi-code           |
| A sensitive value                                | Not read. No keychain code and no credentials-file code `[S]`                           | Replaced by a fixed text in content                                      | Neither reads one |
| A missing value                                  | An empty string `[S]` (`internal/plugins.ts:498`)                                       | A required option with no default makes the plugin `partially-available` | Us                |
| The manifest's `userConfig` schema               | Not read. Types, `required`, and `default` are not applied `[S]`                        | Read and applied                                                         | Us                |
| `${user_config.KEY}` in a shell-form hook        | The hook is dropped `[S]`                                                               | The hook does not run                                                    | Even              |
| `${user_config.KEY}` in `headersHelper`          | The server is skipped `[S]`                                                             | Not applicable                                                           | Not applicable    |
| `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}` | Filled at each load `[S]`                                                               | Filled at staging                                                        | Even              |

Notes:

- pi-code has the value and not the schema. We have the schema and not the value. A plugin option with a default and no saved value is empty under pi-code, and filled under this project. A plugin option that the user saved in Claude Code is filled under pi-code, and falls back to the default under this project.
- A sensitive option under pi-code becomes an empty string with no report. For example, a header `Authorization: Bearer ${user_config.token}` is sent as `Bearer` with no token. `[I]`
- Reading `pluginConfigs` from the Claude settings is reuse of `.claude` content, which is out of scope. Our `import` command already reads the Claude settings files, by an earlier decision. So `import` is the one place where the saved values can enter this project inside the current scope.

Candidates: PC-16, and new evidence for USRCFG-01.

## 12. Output styles

| Topic                      | pi-code                                                                           | This project           | Covers more |
| -------------------------- | --------------------------------------------------------------------------------- | ---------------------- | ----------- |
| Plugin `outputStyles`      | Yes. The manifest field, else `output-styles/` `[S]` (`output-styles.ts:126-130`) | Counted as unsupported | pi-code     |
| `force-for-plugin`         | The first forced plugin style applies over the setting `[S]`                      | No                     | pi-code     |
| `keep-coding-instructions` | Yes `[S]`                                                                         | No                     | pi-code     |
| Choice of a style          | `/output-style`, and the `outputStyle` setting of the Claude settings `[D]`       | No                     | pi-code     |

How it works: in `before_agent_start`, pi-code returns a changed system prompt. To replace Pi's coding instructions, it searches the prompt for the last line of those instructions, a fixed sentence copied from Pi's source, and keeps only what follows it. There is a second sentence for Pi releases before 1.5. When neither is found, it appends the style. A test pins the sentence. `[S]` (`output-styles.ts:85-103`)

Notes:

- This is the one plugin component kind that pi-code runs and we do not.
- The replace step depends on the text of Pi's own prompt. A Pi release that rewords that one line turns a replace into an append, with no error.
- A style needs a run-time owner and a place to hold the active choice. We have neither today.

Candidates: PC-19.

## 13. Partial support and reporting

| Topic                               | pi-code                                                                                  | This project                                                    | Covers more |
| ----------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------- |
| A component kind that it cannot run | Skipped, with no report `[S]`                                                            | `partially-available`, `--partial`, and the breakdown in `info` | Us          |
| One entry that it cannot run        | A `console.warn` line in some cases, nothing in others `[S]`                             | A reason such as `{unsupported hooks}` or `{unsupported mcp}`   | Us          |
| A file that does not parse          | A `console.warn` line, and the content is skipped `[S]`                                  | `unavailable`, or a refused command with `{unreadable}`         | Us          |
| A list of what a plugin gives       | `/claude-plugins` lists names and states. `/hooks`, `/mcp`, `/agents` list by kind `[S]` | `list`, `info`, `info --fetch`                                  | Different   |

pi-code writes its warnings with `console.warn`, straight to the terminal. `[S]` Under a terminal UI such a line can be overwritten by the next draw. `[I]`

## 14. Output and automation

| Topic                          | pi-code                                                           | This project                               | Covers more |
| ------------------------------ | ----------------------------------------------------------------- | ------------------------------------------ | ----------- |
| JSON and RPC output            | None for plugins. A plain text list outside the terminal UI `[S]` | The JSON strategy in `json` and `rpc` mode | Us          |
| Tab completion                 | None for plugins `[S]`                                            | Yes                                        | Us          |
| Model tools for plugin queries | None `[S]`                                                        | Yes                                        | Us          |
| Interactive view               | A settings list with a toggle for each plugin `[S]`               | The `browse` picker                        | Even        |

## 15. Safety and trust

| Topic                                  | pi-code                                                                                      | This project                                                                                                                            | Covers more           |
| -------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Project trust                          | Its own approval step for `.claude` content and `.mcp.json`. A headless run loads none `[S]` | Follows Pi's trust for a project. See PITRUSTPATHS-01                                                                                   | pi-code               |
| Plugins and project trust              | Not gated. Plugins are user-level `[S]`                                                      | A project-scope plugin is under Pi's trust rule                                                                                         | Different             |
| Which plugins run                      | Only the user's own settings decide. A repository cannot turn a plugin on `[S]`              | The project configuration can declare a plugin                                                                                          | Different             |
| A plugin installed for another project | Loads in each project by `defaultEnabled` `[S]`                                              | Scoped records                                                                                                                          | Us                    |
| Path containment                       | A lexical test on each component path. A real-path test for a local marketplace `[S]`        | `assertPathInside` on each write, and the owning clone root for each plugin root                                                        | Us                    |
| `http` hook targets                    | `allowedHttpHookUrls` `[S]`                                                                  | `allowedHttpHookUrls` in our own configuration files, and a check of the destination address, since runtime-gaps (D-RG11-02, D-RG11-03) | Even on the allowlist |
| Sandbox for hooks and MCP servers      | None `[S]`                                                                                   | None                                                                                                                                    | Even, as upstream     |
| Fetch from a plugin                    | An `http` hook can POST each event payload to its URL when no allowlist is set `[S]`         | The same since runtime-gaps (D-RG11-01, D-RG11-02)                                                                                      | Even                  |

Notes:

- `internal/project-approval.ts:1-17` explains why pi-code has its own approval step. Pi asks for trust only when the project holds `.pi` resources or `.agents/skills`. A repository with only `.claude/` and `.mcp.json` never reaches Pi's `project_trust` event. So pi-code decides at the point where it reads the project files, and stores the answer in Pi's own trust store through `ProjectTrustStore`. `[S]`
- PITRUSTPATHS-01 waits for a Pi release that lets an extension register a trust-requiring path. pi-code shows a route that needs no such release: ask at the point of use, and write to Pi's store. That route is worth a read before PITRUSTPATHS-01 stays parked.
- pi-code is stricter than Claude Code in a headless run, by design. Its README says that Claude Code loads project content in `claude -p` with no dialog, and that pi-code loads none. `[D]`

Candidates: PC-20.

## 16. Outside our scope

pi-code also does these things, which this project does not aim to do:

- Rules, `CLAUDE.md` `@import` lines, and Claude Code's other memory locations.
- The user's own `.claude` skills, commands, agents, hooks, output styles, and MCP servers.
- Settings `env` blocks, and the flags `--settings`, `--setting-sources`, `--mcp-config`, and `--strict-mcp-config`.
- Managed settings and managed MCP policy.
- A todo list, checkpoints and rewind, persistent memory, web search and fetch, goals, plan mode, background Bash, a monitor, a status line, session titles, notifications, and an `AskUserQuestion` tool.

All of this is `[D]`. Under the decisions of 2026-12-13, it is a difference in approach.

## 17. Health and engineering practice

| Topic                 | pi-code                                                                                  | This project                                                             |
| --------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Source size           | 24,401 lines of TypeScript under `extensions/` `[S]`                                     | About 150,000 lines under `extensions/`                                  |
| Tests                 | 52 files under `tests/`, about 3,400 cases, on vitest `[S]`                              | 520 test files, 173 feature files, 2,103 cucumber scenarios              |
| Coverage gate         | Statements 97, branches 91.5, functions 96, lines 98 `[S]` (`vitest.config.ts:31`)       | 100% direct coverage for each source-test pair                           |
| Static gates          | biome, strict `tsc`, knip `[S]`                                                          | ESLint, fallow, Prettier, strict `tsc`                                   |
| CI workflows          | `pr-check`, `publish`, `codeql`, `pi-canary` `[S]`                                       | `ci`, `lint`, `sonarcloud`, `canary-marketplace`, `canary-pi`, `publish` |
| Test against a new Pi | A weekly job installs the newest Pi packages and runs the whole gate `[S]`               | A weekly job tests the newest Pi and the newest companions               |
| Pi peer range         | `*`, with a floor of 0.80.5 that only warns `[S]`                                        | `>=1.11.0`                                                               |
| Dependencies          | One: `@modelcontextprotocol/sdk` `[S]`                                                   | `proper-lockfile`, `write-file-atomic`                                   |
| Node                  | `>=22.19` `[S]`                                                                          | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`                                   |
| Releases              | 118 versions in about five months (separate survey)                                      | v0.24.0                                                                  |
| GitHub                | Created 2026-07-17. 47 stars, 18 forks, 0 open issues of 17                              | Not measured again here                                                  |
| Downloads             | 17,076 in a month. 3,308 in a week, of which 1,808 are pinned to 1.7.0 (separate survey) | 5,030 in a month. 1,382 in a week (separate survey)                      |

Notes:

- The `pi-canary` workflow is about 45 lines. Each Monday it runs `npm ci`, installs the four Pi packages at `latest` with `--no-save --ignore-scripts`, prints the versions, and runs `npm run check`. Its header gives the reason: the peer range is open, and the lockfile pins CI, so a new Pi release can break users before any test runs against it. `[S]`
- The open peer range has a cost in their code. pi-code carries two code paths in several places, one for each Pi generation: two prompt marker sentences, two MCP tool-name spellings, and a `prepareLoadout` path beside a path for Pi before 0.99. `[S]`
- The pinned 1.7.0 downloads read as one or more automated installs, not as people. Treat the download totals with care.

Candidates: none open. PC-21 is done.
