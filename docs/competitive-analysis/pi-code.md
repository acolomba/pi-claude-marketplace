# Comparative analysis: pi-code

This report is from 2026-12-13, with an update of 2026-12-26. The parity ledger under `docs/parity/` holds the current state.

- **Analysis date:** 2026-12-13.
- **Subject:** repository `ilovepixelart/pi-code`, commit `cbc54b2e761d4ef1f568abe86a08ea560eb40bad` ("Release 1.10.3", 2026-12-12), npm package `pi-code` v1.10.3, MIT, one maintainer.
- **Baseline:** `pi-claude-marketplace` v0.24.0, `main` at `85668d6b`.
- **Upstream reference:** Claude Code 2.1.346, for the facts in [Upstream facts used here](#upstream-facts-used-here).
- **Path convention:** pi-code paths are relative to `extensions/` in its repository, except a path that starts with `tests/`, `docs/`, or `.github/`. Our paths are relative to the root of this repository.
- **Method:** we read and searched the pi-code source and its `docs/` folder. We ran nothing: no install, no build, no test.
- **Evidence marks:** `[S]` means that we read the claim in pi-code source. `[D]` means that we read it in pi-code's own documents. `[I]` means that we inferred it. `[N]` means that nobody tested or read it. Claims about this project come from our source and our documents.
- **Snapshot rule:** each claim about pi-code describes that one commit. A later release can differ.
- **Later releases:** on 2026-12-26 we compared the source of 1.10.3 with the published 1.10.5 (2026-12-22). Only `background-bash.ts`, `monitor.ts`, and `question.ts` changed, and none of them handles plugins. So the claims below about plugins also hold for 1.10.5. The rows about this project were brought up to date on the same day, to `main` at `65620d6b`.
- **Fork:** `@magicyh/pi-code` has its own report, [magicyh-pi-code.md](magicyh-pi-code.md).
- **Market signals:** the GitHub counts come from the GitHub API on 2026-12-13. The download counts come from a separate survey on the same day, and this analysis did not measure them again.
- **Wording:** pi-code is an open source peer. We read it to improve this project. "Use pi-code" is a valid result where the evidence supports it.
- **Decision this informs:** which backlog items to open, which existing items get new evidence, and which differences stay differences.

## Summary

pi-code is not a superset of this project, and this project is not a superset of pi-code. The two overlap in one layer only.

- pi-code has no acquisition code and no lifecycle code. It reads the plugins that Claude Code installed, from `~/.claude/plugins/cache`. Its own command says: "Installing and removing plugins stays with Claude Code." `[S]`
- This project installs, updates, and removes plugins itself, and needs no Claude Code on the machine.
- pi-code is a run-time layer. It registers commands, runs hooks, connects MCP servers, and starts subagents inside the Pi process, each time a session starts. It writes no translated files.
- This project is an installer and a translator. It writes Pi-native files and records, and Pi and the companion extensions run them. Hooks are the one component kind that this project runs itself.
- In the run-time layer, pi-code covers more than we do in these areas: output styles, MCP transports, plugin option values that the user saved in Claude Code, skill arguments on the model's path, Claude Code tool names that Pi lacks, some agent fields, and agents with no companion extension. We run the same five hook handler types since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05).
- In every area before the load, we cover more: sources, scopes, dependencies, declared configuration, recovery, partial installs, and machine-readable output.
- pi-code reads none of these component kinds and reports nothing about them: `lspServers`, `monitors`, `themes`, `channels`, `bin`, `dependencies`, workflows, and a plugin's own `settings.json`. `[S]`

A user with Claude Code already set up gets plugins in Pi from pi-code alone, with no second install. A user with no Claude Code gets nothing from pi-code's plugin support.

## How the two products are built

Most rows in this document follow from one design difference.

| Stage                    | pi-code                                                                    | This project                                                                         |
| ------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Acquire                  | None. Claude Code does it                                                  | Clone, download, resolve dependencies                                                |
| Record                   | None. It reads Claude Code's `installed_plugins.json` and `enabledPlugins` | `claude-plugins.json` as the source of truth, `state.json` as the derived record     |
| Translate                | None. It reads plugin files in place at each session start                 | Staged copies: Pi skills, prompt templates, agent files, MCP entries, workflow files |
| Run skills and commands  | Its own `pi.registerCommand` handlers and two model tools                  | Pi's skill loader and prompt templates, plus expansion handlers                      |
| Run agents               | Its own `subagent` tool, which starts Pi child processes                   | pi-subagents                                                                         |
| Run MCP servers          | Pi's built-in MCP where possible, else its own MCP client                  | Pi's built-in MCP or pi-mcp-adapter                                                  |
| Run hooks                | Its own dispatcher                                                         | Our own dispatcher                                                                   |
| Change the system prompt | Yes, in `before_agent_start`                                               | No                                                                                   |

Two results follow.

A feature that needs a run-time owner is natural for pi-code. Examples are a `prompt` hook, an output style, `context: fork`, a model for one command, and `SubagentStart`. For each one, pi-code owns the code that runs at that moment. We delegate that moment to Pi or to a companion extension, so we need a seam there.

A feature that needs a record is natural for us. Examples are a project scope, a rollback, a partial install, a dependency, and an update. pi-code has no record of its own, so it has no place to hold these.

## Upstream facts used here

Parity with Claude Code is our default. These facts about Claude Code 2.1.346 were established on 2026-12-13 from the Claude Code documents and the installed binary, in the survey that led to this analysis.

- The `/plugin` manager has the tabs Discover, Installed, Marketplaces, and Errors, with type-to-filter.
- The plugin source kinds are relative path, `github`, `url`, `git-subdir`, `npm`, `archive`, and `command`.
- The hook handler types are `command`, `http`, `mcp_tool`, `prompt`, and `agent`. The `agent` type is experimental.
- Hooks and MCP servers run outside the sandbox.
- A plugin's skills cannot be turned off one at a time.
- A plugin's `settings.json` honors only `agent` and `subagentStatusLine`.

Other statements about Claude Code in this document cite our compatibility documents, or carry the mark `[N]`. Research each `[N]` statement with `.agents/skills/claude-code-compat-research` before a decision rests on it.

## Scope decisions that apply

Three operator decisions shape how to read the differences below.

- Mirror mode was not adopted on 2026-08-13. See the appendix of [README.md](README.md). pi-code is a third project that reads Claude Code's installed plugins in place.
- Reuse of `.claude` content is out of scope, decided 2026-12-13. This covers standalone Claude skills, commands, agents, rules, and settings, and the use of what Claude Code installed.
- Other plugin formats are out of scope, decided 2026-12-13: Codex, Copilot, and Agent Plugins 1.0.

The two decisions of 2026-12-13 are not yet in `.planning/PROJECT.md`. Where pi-code's extra coverage is exactly one of these, this document reports a difference in approach, not a gap.

## Area by area

The detail is in [pi-code-areas.md](pi-code-areas.md): 17 areas, each with a table of pi-code, this project, and which one covers more, and with notes and source lines. The areas are acquisition, lifecycle, component kinds, skills and commands, agents, hooks (four areas), MCP servers, plugin options, output styles, reporting, automation, safety, what is outside our scope, and health.

## What pi-code does that we do not

Ordered by how directly each one bears on a Claude plugin that a user installs through us.

01. Hook handler types `http`, `prompt`, `agent`, and `mcp_tool`. `[S]` We run them too since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05). `agent` needs pi-subagents here, and `mcp_tool` needs pi-mcp-adapter.
02. `SubagentStart` context for each subagent it runs. `[S]` We run `SubagentStart` and `SubagentStop` since runtime-gaps (D-RG4-01 to D-RG4-05), and start context reaches a background child and a foreground child of pi-subagents (D-FCH-04). It does not reach a child under a capability ceiling that denies extensions (SAGAP-01).
03. The `hooks` field of `plugin.json`, as paths and inline objects. `[S]` We merge it too since runtime-gaps (D-RG2-01).
04. Output styles, with `force-for-plugin`. `[S]`
05. Skill and command frontmatter: `effort`, `context: fork`, `disallowed-tools`, `hooks`, and a working `user-invocable: false`. `[S]` `[D]` We have these too since runtime-gaps (D-RG5-01 to D-RG5-07, D-RG6-01 to D-RG6-07, D-RG8-01 to D-RG8-06, D-RG10-01 to D-RG10-05). `context: fork` needs pi-subagents here, and `hooks` runs for a skill only, as in Claude Code.
06. Expansion of a skill on the model's path, through the `plugin_skill` tool. `[S]`
07. `Notification` with `idle_prompt`. `[S]` We run it too since runtime-gaps (D-RG9-01 to D-RG9-04).
08. Hook matchers for `Skill`, `WebFetch`, and `TodoWrite`. `[D]` We map `Agent` and `Task` to pi-subagents' tool since runtime-gaps (D-RG4-01).
09. MCP servers with `headersHelper`, `ws`, or `sse`, with no companion extension. `[S]`
10. Plugin option values that the user saved in Claude Code. `[S]`
11. Agent fields `maxTurns`, `memory`, and `isolation`, and agents with no companion extension. `[D]` `memory: user` and `memory: project` work here since runtime-gaps (D-RG15-01).
12. Loading a local marketplace's plugin from its folder at each session start. `[S]`
13. Managed-settings control of plugins and of MCP servers. `[S]` `[D]`
14. Its own project approval step. `[S]`
15. A `/hooks` view of each resolved hook and its source. `[S]`
16. The items in [Outside our scope](pi-code-areas.md#16-outside-our-scope).

## What we do that pi-code does not

01. Everything before the load: marketplaces, install, update, pins, uninstall, dependencies, autoupdate, and private hosts, with no Claude Code present.
02. A project scope, and declared configuration that a team can commit.
03. `pending`, `apply`, `autoapply`, `reset`, rollback, and locking.
04. Reports for what cannot run: `partially-available`, `--partial`, `info`.
05. Workflows, `bin` on `PATH`, and a plugin's own package install.
06. `StopFailure`, `UserPromptExpansion`, a `Stop` block that continues the same run, `onFailure`, and `CLAUDE_ENV_FILE`.
07. `CLAUDE_PLUGIN_OPTION_<KEY>` for hooks, and the `userConfig` schema with defaults and required options.
08. The Claude Code tool name under each MCP implementation, and Claude Code's credential deny-lists.
09. JSON and RPC output, tab completion, and model tools for plugin queries.
10. A notification grammar in place of `console.warn` lines.

## Problems found in pi-code

These are facts about the snapshot. Each one is also a possible issue report or pull request to that project.

| #   | Problem                                                                                                            | Evidence                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 1   | A plugin that Claude Code installed for one project loads in each Pi project                                       | `[S]` `internal/plugins.ts:387-397`, `tests/plugins.test.ts:122` |
| 2   | The header comment of `internal/plugins.ts` says that only an explicit `true` enables. The code enables by default | `[S]` `internal/plugins.ts:7-9` against `:393`                   |
| 3   | A warning tells authors to read `CLAUDE_PLUGIN_OPTION_<KEY>`. No code sets it                                      | `[S]` `hooks/config.ts:278`, search of `extensions/`             |
| 4   | A sensitive option, and each option with only a default, becomes an empty string with no report                    | `[S]` `internal/plugins.ts:498`                                  |
| 5   | `lspServers`, `monitors`, `themes`, `channels`, `bin`, `dependencies`, and workflows are skipped with no report    | `[S]` search of `extensions/`                                    |
| 6   | The write of Pi's `settings.json` shares no lock with Pi                                                           | `[S]` `internal/plugins.ts:471`, their own comment               |
| 7   | An output style's replace mode depends on one sentence of Pi's system prompt                                       | `[S]` `output-styles.ts:85-103`                                  |
| 8   | A `mcp_tool` hook cannot reach a server that Pi's built-in MCP connects, which is the default on a new Pi          | `[D]` `docs/mcp.md`                                              |
| 9   | A plugin with a root `SKILL.md` gives no skill                                                                     | `[S]` `skills.ts:175-178`                                        |

Problems 1, 3, and 4 can change what a plugin does with no sign to the user. They are the ones worth a report.

## Both extensions installed

Nobody tested this. Each statement in this section is `[I]`.

A user can have Claude Code, pi-code, and this extension on one machine. If the same plugin is installed in Claude Code and through us, both extensions load it:

- Hooks run twice, one time from each dispatcher. A blocking hook blocks twice. A hook with a side effect, such as a formatter, runs twice.
- Both extensions register an MCP server as `plugin_<plugin>_<server>` with Pi's built-in MCP. Our document section "A name that another extension registered" describes what we do in that case.
- pi-code registers the command `/plugin:name`. We add the alias `/plugin:name` only when no other Pi command holds that name. So which extension answers the typed name depends on the load order.
- Agents are separate, because the runners differ.

pi-code has the switch for this: `piCode.enabledPlugins` in `~/.pi/agent/settings.json`, or the `/claude-plugins` toggle. Its document names the case of a plugin that also ships as a native Pi package.

Candidates: PC-22.

## Candidate backlog items

None of these is in `.planning/BACKLOG.md` under this ID. The column "Existing" names the backlog item that already covers the subject, where one exists. Size is a first estimate: S is one quick task, M is one phase, L is more than one phase.

| ID    | Item                                                             | Existing                                                                | Upstream parity            | What blocks it                                                                                                                                                               | Size |
| ----- | ---------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| PC-01 | Run `http` hooks                                                 | None                                                                    | Yes, a documented type     | None. Closed in runtime-gaps by D-RG11-01 to D-RG11-06                                                                                                                       | M    |
| PC-02 | Run `prompt` hooks                                               | None                                                                    | Yes, a documented type     | None. Closed in runtime-gaps by D-RG12-01 to D-RG12-05                                                                                                                       | M    |
| PC-03 | Run `agent` hooks                                                | None                                                                    | Yes, experimental upstream | None. Closed in runtime-gaps by D-RG13-01 to D-RG13-04, with pi-subagents as the runner                                                                                      | M    |
| PC-04 | Run `mcp_tool` hooks                                             | None                                                                    | Yes, a documented type     | None. Closed in runtime-gaps by D-RG14-01 to D-RG14-05, through pi-mcp-adapter. Pi's built-in MCP stays a Pi gap                                                             | M    |
| PC-05 | `SubagentStart` and `SubagentStop`                               | SAGAP-01 to SAGAP-07, SAGAP-10                                          | Yes                        | None. Closed in runtime-gaps by D-RG4-01 to D-RG4-05 and D-FCH-01 to D-FCH-05. A child under a capability ceiling that denies extensions stays a pi-subagents gap (SAGAP-01) | L    |
| PC-06 | `PostModelSwitch`                                                | HKMS-01                                                                 | Yes                        | None. Closed in runtime-gaps by D-RG3-01 to D-RG3-05                                                                                                                         | S    |
| PC-07 | `Notification` with `idle_prompt`                                | None                                                                    | Yes, one type of the event | None. Closed in runtime-gaps by D-RG9-01 to D-RG9-04                                                                                                                         | S    |
| PC-08 | `PreToolUse` for a typed `!` line                                | None                                                                    | No, Claude Code runs none  | None. Closed in runtime-gaps by D-RG16-01: no hook runs for the line, as in Claude Code                                                                                      | S    |
| PC-09 | Map the pi-subagents tool to `Agent` and `Task` in hook matchers | None                                                                    | Yes                        | None. Closed in runtime-gaps by D-RG4-01 to D-RG4-03                                                                                                                         | S    |
| PC-10 | `model` and `effort` on a typed skill or command                 | None                                                                    | Yes                        | None. Closed in runtime-gaps by D-RG5-01 to D-RG5-07 for `effort` and D-RG7-01 to D-RG7-07 for `model`                                                                       | M    |
| PC-11 | `context: fork` for a skill                                      | None                                                                    | Yes                        | None. Closed in runtime-gaps by D-RG6-01 to D-RG6-07, with pi-subagents as the runner                                                                                        | M    |
| PC-12 | A refusal for `user-invocable: false`                            | D-CF1-09, D-CF3-02                                                      | Yes                        | None. Closed in runtime-gaps by D-RG8-01: the refusal runs in the `input` handler, before the expansion, and posts Claude Code's text as a message, not a notice             | S    |
| PC-13 | Skill frontmatter `hooks`                                        | None                                                                    | Yes                        | None. Closed in runtime-gaps by D-RG10-01 to D-RG10-05                                                                                                                       | M    |
| PC-14 | The agent model rule: resolve a tier at run time                 | D-CF4-07, D-PG1-15                                                      | A Pi-side design choice    | What pi-subagents accepts as a model value                                                                                                                                   | M    |
| PC-15 | Agent `maxTurns`, `memory`, `isolation`                          | AGTMEM-01, closed for `memory: user` and `memory: project` by D-RG15-01 | Yes                        | `maxTurns` (D-RG15-03) and `isolation` (D-RG15-04) stay dropped, by decision                                                                                                 | M    |
| PC-16 | `import` carries saved plugin option values                      | None. Saved values have a place since plugin-options (D-PO-01)          | Not applicable             | None. Whether to build it is the maintainer's decision                                                                                                                       | S    |
| PC-17 | A live path for a local marketplace's plugin                     | None                                                                    | `[N]`                      | Research: what Claude Code does for a directory marketplace                                                                                                                  | M    |
| PC-18 | Managed-settings control of plugins                              | FORCEREMOVE-01, MKTNAME-01                                              | Yes                        | A scope decision: managed settings are Claude Code files                                                                                                                     | M    |
| PC-19 | Plugin output styles                                             | OUTSTYLE-01                                                             | Yes, a component kind      | A prompt seam, a place for the active choice, and a command to choose                                                                                                        | M    |
| PC-20 | Ask for project trust at the point of use                        | PITRUSTPATHS-01                                                         | Not applicable             | A decision to use `ProjectTrustStore` from the Pi peer                                                                                                                       | M    |
| PC-21 | A scheduled CI run against the newest Pi and companions          | None                                                                    | Not applicable             | Nothing. Done in `.github/workflows/canary-pi.yml`                                                                                                                           | S    |
| PC-22 | A test and a README note for pi-code beside this extension       | None                                                                    | Not applicable             | Nothing                                                                                                                                                                      | S    |
| PC-23 | Expansion on the model's skill path through a tool               | SKILLMODEL-01, CCTOOLS-01                                               | Yes                        | A decision to move plugin skills out of Pi's skill loader, or beside it                                                                                                      | L    |

### Notes for each candidate

**PC-01, `http` hooks.** Closed in runtime-gaps by D-RG11-01 to D-RG11-06. pi-code's version is 27 lines plus the allowlist. We read `allowedHttpHookUrls` from this extension's own configuration files, and an absent list allows each URL. Every request also passes a check of its destination address, unless it goes through a proxy. The hook runs in every mode, a headless run included. NFR-5 names the decision, and `platform/http-hook-request.ts` sends the request without `fetch`.

**PC-02, `prompt` hooks.** Closed in runtime-gaps by D-RG12-01 to D-RG12-05. pi-code calls `completeText` from `@earendil-works/pi-ai`. We call `ctx.modelRegistry.streamSimple`, so that package stays a dev dependency. The hook's own `model` comes first, then a Haiku model of the session's provider, then the session's model. A pi-subagents child uses its own session's model. The answer is Claude Code's JSON object with `ok` and `reason`.

**PC-03, `agent` hooks.** Closed in runtime-gaps by D-RG13-01 to D-RG13-04. The type is experimental upstream. pi-subagents runs each check in the foreground with inspection tools only, and the result returns to the hook in the same dispatch. Without pi-subagents the hook is skipped. An `agent` hook on `SubagentStop` stays unsupported (D-RG13-04).

**PC-04, `mcp_tool` hooks.** Closed in runtime-gaps by D-RG14-01 to D-RG14-05. pi-code cannot do this for a server that Pi connects, which is the common case on a new Pi. The same wall stands for us: Pi's built-in MCP has no tool call for an extension, so the hook is unsupported there. pi-mcp-adapter has such a call, and our hooks run through it.

**PC-05, subagent events.** Closed in runtime-gaps by D-RG4-01 to D-RG4-05. A background child of pi-subagents runs both events itself, with full effect, and so does a foreground child (D-FCH-01 to D-FCH-05). The main session observes only a child that cannot run its own hooks, such as one under a capability ceiling that denies extensions (SAGAP-01). pi-code owns its runner, so it has both moments for every child: its start context goes in front of the child's first prompt, and its `SubagentStop` is notify-only.

**PC-06, `PostModelSwitch`.** HKMS-01 already holds the design. pi-code adds one data point: it matches the matcher against the Pi model id, and sends `requested_model: null`. We closed it in runtime-gaps: the matcher reads Claude Code's name of the model (D-RG3-01), and `requested_model` is the Pi model id.

**PC-07, `idle_prompt`.** Closed in runtime-gaps by D-RG9-01 to D-RG9-04, with Claude Code's rule. The hook runs 60 seconds after a run ends in Pi's terminal. The first key, a submitted line, a new run, a `/reload`, or a session switch cancels it, and the clock waits while a background run of pi-subagents runs. The other `Notification` types stay unsupported, so the event is a ⚠ row: one that we support for one type only.

**PC-09, the `Agent` matcher.** Closed in runtime-gaps by D-RG4-01 to D-RG4-03. A matcher or an `if` of `Agent` or `Task` runs on a call of pi-subagents' tool that starts one child, with Claude Code's `tool_input` form.

**PC-10, `model` and `effort`.** pi-code sets the model with `pi.setModel` when the command starts, and restores it when the run settles. Its fuzzy name match is the part to think about: we refused fuzzy matching for agents and built a fixed table. We closed it in runtime-gaps: a typed skill or command sets the model the same way, with the same fixed table and no fuzzy match (D-RG7-02), and the session's model also comes back after a crash (D-RG7-04). The effort part closed earlier in runtime-gaps (D-RG5-01, D-RG5-02).

**PC-12, `user-invocable: false`.** We cannot hide the command. We can refuse it when the user types it, in the expansion handler, with a notice. pi-code does exactly that for the typed form. Closed in runtime-gaps by D-RG8-01: the refusal runs in the `input` handler before the expansion, and it posts Claude Code's text as a message that the next model call reads, not as a notice. Pi's own row stays (D-RG8-04).

**PC-16, option values through `import`.** The smallest step toward the values that a user saved in Claude Code. It stays inside the scope decision, because `import` is the place where we already read Claude Code's settings. Since plugin-options, a saved value has a place to live (D-PO-01, D-PO-06).

**PC-19, output styles.** Three decisions come first: which Pi seam changes the system prompt, where the active style is stored for each scope, and what "replace" means on Pi. pi-code's marker sentence is a caution, not a pattern to copy. `force-for-plugin` means that an install can change the session's prompt with no further act by the user, so the install report must say so.

**PC-20, trust at the point of use.** Read `internal/project-approval.ts` in full before the discussion. The open question is whether `ProjectTrustStore` and `hasTrustRequiringProjectResources` are a stable part of the Pi peer.

**PC-21, a Pi canary.** The cheapest item here, and it guards our most common class of break. Done after this analysis: `.github/workflows/canary-pi.yml` runs each Monday against the newest Pi packages and the newest pi-subagents, pi-mcp-adapter, and workflow engine, because those are the peers that move under us. It runs the type check and the integration, behavioral, and pinned e2e tests, and not the whole gate. A red run gates no pull request and no release.

**PC-23, a skill tool.** The largest change in this list. It closes SKILLMODEL-01 and gives the Claude Code skill name. It also changes how the model finds plugin skills, and it must be weighed against Pi's own skill listing.

### Not candidates

- An MCP client of our own, for `ws`, `sse`, and `headersHelper`. It is a second runtime beside two that we already support.
- A subagent runner of our own. RTREG-01 and the pi-subagents integration stand.
- `allowed-tools` as a restriction. It differs from Claude Code.
- A timeout that fails closed. It differs from Claude Code.
- `InstructionsLoaded`, the user's own settings hooks, and each item in [Outside our scope](pi-code-areas.md#16-outside-our-scope).
- Reading Claude Code's plugin cache in place. See the decision of 2026-08-13.

## When pi-code is the right answer

- The user runs Claude Code every day, keeps plugins there, and wants the same set in Pi with no second install.
- The user wants Claude Code's own `.claude` content in Pi: rules, settings hooks, standalone skills, and agents.
- A plugin's value is in an output style, and nothing else covers it yet. We run `prompt` and `http` hooks since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05).

This project is the right answer when there is no Claude Code on the machine, when a team wants a plugin set in the repository, when a plugin ships workflows or `bin` tools, or when a script drives the plugin commands.

## What to watch

- Any git, download, or marketplace code in `internal/plugins.ts` or `plugins.ts`. That is the step from a reader to a manager.
- A fix for the default-enabled rule, problem 1 above.
- A change of the Pi peer range from `*` to a floor. It will let them delete the old code paths.
- Their `docs/hooks.md` section "Unbridged events and fields". An event that leaves that list is a Pi seam that we can use too.
- `docs/mcp.md` and `mcp/native.ts`. When `sse`, `ws`, or `headersHelper` leaves their fallback list, Pi's built-in MCP gained it.

## Unverified items

Each `[N]` and `[I]` mark is a limit. The ones that a decision can rest on:

- Nobody ran pi-code. Each behavior claim is from source or documents.
- Nobody tested the two extensions together.
- The upstream answer format for a `prompt` hook was not read.
- Claude Code's rule for a local directory marketplace was not read.
- pi-code's handling of an agent's own `mcpServers` field was not read.
- The download counts and the release count come from a separate survey.
- Our `ENABLE_TOOL_SEARCH` handling and our MCP prompt support were not read for this analysis.

## Appendix: pi-code source map

For the next reader of that repository. All paths are under `extensions/`.

| File                                   | Lines | What it holds                                                                   |
| -------------------------------------- | ----- | ------------------------------------------------------------------------------- |
| `internal/plugins.ts`                  | 499   | Plugin discovery, version choice, enablement, option values, path containment   |
| `plugins.ts`                           | 102   | The `/claude-plugins` toggle list                                               |
| `hooks/index.ts`                       | 994   | Event subscriptions, dispatch by handler type, Stop, background hooks           |
| `hooks/config.ts`                      | 388   | Hook loading from settings and plugins, the `http` allowlist, the `/hooks` text |
| `hooks/runners.ts`                     | 401   | The five handler types, and the hook environment                                |
| `hooks/decisions.ts`                   | 404   | Reading a hook result into a decision                                           |
| `hooks/matcher.ts`                     | 254   | Matcher and `if` rules                                                          |
| `mcp/config.ts`                        | 304   | Server sources and plugin servers                                               |
| `mcp/native.ts`                        | 159   | The handoff to Pi's built-in MCP, and the reasons to keep a server              |
| `mcp/transport.ts`, `mcp/index.ts`     | 1,419 | The own MCP client                                                              |
| `subagent/agents.ts`                   | 435   | Agent files, plugin agents, model aliases, skill preload                        |
| `subagent/child.ts`, `subagent/run.ts` | 644   | Child arguments and the spawn                                                   |
| `skills.ts`                            | 570   | Plugin skills as commands, the `plugin_skill` tool, `context: fork`             |
| `commands.ts`                          | 701   | Plugin commands, expansion, `allowed-tools`, `model`, `effort`                  |
| `output-styles.ts`                     | 294   | Styles, `force-for-plugin`, the prompt change                                   |
| `internal/project-approval.ts`         | 171   | The project approval step                                                       |

Their documents are in `docs/`: `plugins.md`, `hooks.md`, `mcp.md`, `subagents.md`, `skills.md`, `commands.md`, `output-styles.md`, `settings-env.md`, and `session-extras.md`. Each one lists its own differences from Claude Code, which makes them fast to read against our compatibility documents.
