# Competitive landscape: Claude plugins in Pi

This report is from 2026-12-13, with an update of 2026-12-26. The parity ledger under `docs/parity/` holds the current state.

- **Analysis date:** 2026-12-13.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Later update:** 2026-12-26. It added the fork `@magicyh/pi-code`, checked the npm releases of every subject, and brought the statements about this project up to date with `main` at `65620d6b`. Work after v0.24.0 is not in an npm release yet. Of the eleven first subjects, only `pi-code` had a new release (1.10.5), with no change to plugins.
- **Subjects:** twelve projects, one report each.
- **Purpose:** this document summarizes the twelve reports. For each project it says what the project does that we do not, and it sorts everything we do not support by its relation to Claude Code.
- **Snapshot rule:** each report describes one commit or one release of one project. A later release can differ.
- **Market signals:** the counts come from the npm downloads API, for the 30 days that end 2026-12-12, and from GitHub on 2026-12-13.
- **Depth:** five subjects were read in source: `pi-code`, `@nklisch/pi-plugins`, `@asermax/pi-cc-plugins`, `pi-claude-plugins`, and `zmarketplace`. The fork `@magicyh/pi-code` was compared with `pi-code` in source. The other six were read at README level, except where a report says otherwise.

## How to read this

These are open source projects, written by people who solve the same problem we do. We read them to improve this project and to tell a user which tool fits them. When another project serves a user better, the right answer is to say so. If one project came to serve every user better than this one, the right answer would be to use it.

## The reports

| Report                                               | Subject                  | Version | Last release | Approach                                           | Activity                            |
| ---------------------------------------------------- | ------------------------ | ------- | ------------ | -------------------------------------------------- | ----------------------------------- |
| [anthara-pi-claude.md](anthara-pi-claude.md)         | `@anthara/pi-claude`     | 0.2.0   | 2026-11-09   | Installs plugins, and reads Claude in place        | Active, five weeks old              |
| [pi-code.md](pi-code.md)                             | `pi-code`                | 1.10.5  | 2026-12-22   | Reads Claude in place                              | Very active                         |
| [magicyh-pi-code.md](magicyh-pi-code.md)             | `@magicyh/pi-code`       | 2.2.7   | 2026-12-24   | Reads Claude in place, as `pi-code`                | Very active, a fork from 2026-12-14 |
| [one-code-extension.md](one-code-extension.md)       | `one-code-extension`     | 0.10.0  | 2026-12-01   | Reads Claude in place                              | Active                              |
| [pi-homeport.md](pi-homeport.md)                     | `pi-homeport`            | 0.3.0   | 2026-11-20   | Reads Claude in place, and writes toggles back     | One commit                          |
| [pi-agent-plugins.md](pi-agent-plugins.md)           | `pi-agent-plugins`       | 0.1.8   | 2026-08-06   | Installs Agent Plugins format plugins              | No release since 2026-08-06         |
| [pi-copilot-plugins.md](pi-copilot-plugins.md)       | `pi-copilot-plugins`     | 1.0.4   | 2026-11-26   | Installs Copilot plugins                           | Active                              |
| [pi-codex-marketplace.md](pi-codex-marketplace.md)   | `pi-codex-marketplace`   | 1.1.0   | 2026-09-24   | Installs skills from Codex and Claude marketplaces | No release since 2026-09-24         |
| [pi-plugins.md](pi-plugins.md)                       | `@nklisch/pi-plugins`    | 0.8.4   | 2026-09-06   | Installs plugins                                   | No commit since 2026-09-08          |
| [asermax-pi-cc-plugins.md](asermax-pi-cc-plugins.md) | `@asermax/pi-cc-plugins` | 2.0.1   | 2026-10-26   | Loads a fixed list from settings                   | Slow                                |
| [pi-claude-plugins.md](pi-claude-plugins.md)         | `pi-claude-plugins`      | 0.2.0   | 2026-08-09   | Reads Claude in place                              | No release since 2026-08-09         |
| [zmarketplace.md](zmarketplace.md)                   | `zmarketplace`           | 0.7.8   | 2026-07-17   | Search across registries                           | No commit since 2026-07-18          |

To compare this project with the closest one, read `anthara-pi-claude.md`. To understand the other way to bring Claude plugins into Pi, read `pi-code.md`, which rests on a source review and has its detail in [pi-code-areas.md](pi-code-areas.md).

## Summary

- **There are two approaches.** One group installs plugins and owns the installed copy, as we do. The other group reads what Claude Code already has on the machine and installs nothing.
- **`@anthara/pi-claude` is the closest project to ours.** It installs from marketplaces with a full lifecycle. Its README claims a wider Claude surface than ours in several places, and its source is not public.
- **`pi-code` is the most used project that reads in place.** A source review found that neither project covers all that the other covers. It runs output styles, the option values that the user saved in Claude Code, and a few agent fields that we do not, and it has no acquisition or lifecycle code. Its fork, `@magicyh/pi-code`, has the same plugin code and a different subagent runner. We run the same five hook handler types since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05).
- **The gaps that recur across projects are few.** They are output styles, npm, archive, and command sources, and a plugin manager with tabs. Since runtime-gaps we run `SubagentStart` and `SubagentStop` (D-RG4-01 to D-RG4-05) and the `http`, `prompt`, `agent`, and `mcp_tool` hook handlers (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05).
- **Two kinds of gap are out of scope by decision:** Claude Code's own setup read in place, and plugin formats other than Claude Code's.
- **Workflows are the one component kind that only we install.**
- **No project runs plugin hooks or MCP servers in a sandbox**, and Claude Code does not either. `one-code-extension` puts shell commands in a sandbox, which is the nearest thing in the field.

## Which project fits which user

| The user                                                             | A good fit                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Runs Claude Code and wants the same setup in Pi, with no second copy | `pi-code`, `pi-homeport`, or `one-code-extension`                |
| Does not run Claude Code, and wants Claude plugins in Pi             | This project, or `@anthara/pi-claude`                            |
| Wants plugin installs that a team can declare in a file and commit   | This project                                                     |
| Wants Copilot, Codex, or Agent Plugins format plugins                | `pi-copilot-plugins`, `pi-codex-marketplace`, `pi-agent-plugins` |
| Wants the whole Claude Code workflow on another model                | `one-code-extension`                                             |

## What each project does that we do not

Each line ends with where the item stands for us. "Out of scope" refers to the scope decisions at the end of this document. "Not in Claude Code" marks an idea that is no parity gap. An ID names a backlog item, or a row of `docs/prd/parity-gaps-prd.md`. "No item" means that nothing tracks it yet.

### `@anthara/pi-claude`

- npm and archive plugin sources: PSRC-01.
- Command plugin sources, with stored consent: no item.
- Plugin option values and a `configure` command: run since plugin-options (D-PO-01 to D-PO-08). A form in the terminal is OPTFORM-01.
- `http`, `prompt`, and `agent` hook handlers: run since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04). `agent` needs pi-subagents here.
- `FileChanged`: HOOK-18. `SubagentStart` and `SubagentStop`: run since runtime-gaps (D-RG4-01 to D-RG4-05). Start context and a block also work in a foreground child of pi-subagents (D-FCH-01, D-FCH-04). A child under a capability ceiling that denies extensions gets neither (SAGAP-01).
- `Notification`: runs for `idle_prompt` since runtime-gaps (D-RG9-01 to D-RG9-04). Pi has no source for the other notification types.
- `Setup` and `InstructionsLoaded`: no item. We read these as Pi capability gaps.
- Output styles: OUTSTYLE-01.
- Plugin `settings.json` `agent`: no item.
- MCP `headersHelper`: MCP-04, for pi-mcp-adapter only.
- A "Not supported" table with a reason for every row: no item.
- Claude Code's installs and standalone `.claude` content, loaded in place: out of scope.

### `pi-code`

The full list of 16 items, with source lines, is in [pi-code.md](pi-code.md).

- Hook handler types `http`, `prompt`, `agent`, and `mcp_tool`: run since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05). `agent` needs pi-subagents here, and `mcp_tool` needs pi-mcp-adapter.
- `SubagentStart` and `SubagentStop`: run since runtime-gaps (D-RG4-01 to D-RG4-05). pi-code gives start context to each child it runs. We do the same for the children of pi-subagents, foreground ones included (D-FCH-01, D-FCH-04). A child under a capability ceiling that denies extensions does not get it (SAGAP-01). `PostModelSwitch`: HKMS-01, closed in runtime-gaps by D-RG3-01 to D-RG3-05. `Notification` with `idle_prompt`: runs since runtime-gaps (D-RG9-01 to D-RG9-04).
- Hook matchers for `Skill`, `WebFetch`, and `TodoWrite`: see the candidate items in `pi-code.md`. The `hooks` field of `plugin.json` is closed in runtime-gaps by D-RG2-01 to D-RG2-03, and the matchers `Agent` and `Task` by D-RG4-01.
- Output styles: OUTSTYLE-01.
- Skill and command frontmatter `effort`, `context: fork`, `disallowed-tools`, `hooks`, and `model`: closed in runtime-gaps (D-RG5-01 to D-RG5-07, D-RG6-01 to D-RG6-07, D-RG7-01 to D-RG7-07, D-RG10-01 to D-RG10-05). `context: fork` needs pi-subagents here.
- Arguments and `!` commands in a skill that the model starts: SKILLMODEL-01.
- MCP servers with `headersHelper`, `ws`, or `sse`, with no companion extension: MCP-04 for `headersHelper`.
- Agent fields `maxTurns`, `memory`, and `isolation`, and agents with no companion extension. `memory: user` and `memory: project` work since runtime-gaps (D-RG15-01). AGTMEM-01 is open for `memory: local`.
- Plugin option values that the user saved in Claude Code: see PC-16 in `pi-code.md`. Values that the user saves through us run since plugin-options (D-PO-01 to D-PO-08).
- A `/hooks` view of each resolved hook and its source: not in Claude Code as a plugin command. No item.
- Claude Code's installs, standalone `.claude` content, and managed settings, read in place: out of scope.

### `@magicyh/pi-code`

The list of `pi-code` above applies, because the plugin code is the same. The fork adds these, and none is a plugin feature:

- Subagents that always run in the background, take messages, and keep their sessions: we leave the runner to pi-subagents. No item.
- A view of the prompt while its `UserPromptSubmit` hooks run: no item.
- Compaction of an idle session, and a report of repeated text in context files: out of scope.

### `one-code-extension`

- Permission modes and a sandbox for shell commands: not in Claude Code for plugins. No item.
- A doctor report of credentials, models, configuration, and missing programs: not in Claude Code for plugins. No item.
- A "Differences from Claude Code" page: no item.
- Claude Code's installs and standalone `.claude` content, read in place: out of scope.

### `pi-homeport`

- The context cost of each skill: Claude Code's `details` shows a projected token cost. No item.
- MCP `headersHelper` and plugin option values from Claude Code: MCP-04, and PC-16 in `pi-code.md`.
- One list of every MCP server with the reason one was left out: no item.
- Claude Code's setup mirrored in place, toggles written back to Claude's settings, and control of single skills through `skillOverrides`: out of scope.

### `pi-agent-plugins`

- Trust for each plugin before its MCP servers start: not in Claude Code. No item.
- A doctor command: not in Claude Code for plugins. No item.
- A conformance document that maps each rule of the format to code: no item.
- The Agent Plugins 1.0.0 format: out of scope.

### `pi-copilot-plugins`

- A `search` command over added marketplaces: we have one since 2026-12-16 (#374), not yet in a release.
- `peek`, a preview of a plugin that is not installed: our `info` and `fetch` cover part of it. No item.
- A switch that turns the model tools off: no item.
- GitHub Copilot plugins: out of scope.

### `pi-codex-marketplace`

- A list of skills to leave out of a plugin: not in Claude Code, which manages a plugin as a whole. No item.
- A command-line tool outside Pi with exit codes: we cannot, because our commands run inside a session. See the scope decisions.
- A question before each use of a stored credential: not in Claude Code. We let git ask the user's own credential helpers.
- Codex marketplaces: out of scope.

### `@nklisch/pi-plugins`

- Manager tabs for installed plugins, discovery, marketplaces, and errors, with an update action and marketplace management: Claude Code has them. BROWSESCOPE-01 covers one screen only.
- Search across all added marketplaces: we have `search` since 2026-12-16 (#374), not yet in a release.
- Multi-select batches: not in Claude Code. No item.
- One question before an install that brings hooks or MCP servers: Claude Code shows a general warning. No item.
- An update marker for each plugin: not in Claude Code, which sets autoupdate for each marketplace. No item.
- Codex marketplaces and plugin manifests: out of scope.

### `@asermax/pi-cc-plugins`

- The user's own `.claude/skills` and `.claude/agents`, loaded: out of scope.

Nothing else. Its settings list matches our `claude-plugins.json` with `autoapply`.

### `pi-claude-plugins`

- Claude Code's installed plugins, loaded in place, so that a user keeps one list and an edit to a skill is live after `/reload`: out of scope.

Nothing else.

### `zmarketplace`

- A search over catalogs that the user has not added: our `search` (#374) covers added marketplaces only. Claude Code has a filter and a preset official marketplace. No item.
- A plugin's README shown before an install: not in Claude Code. No item.
- A security audit before an install: not in Claude Code. No item.
- A search history: not in Claude Code. No item.
- Packages of other ecosystems: out of scope.

## What we do not support

The lists below sort each open item by its relation to Claude Code, because Claude Code's behavior is this project's default. They were checked against the Claude Code docs on 2026-12-13, `claude plugin --help` on 2.1.346, and `docs/prd/parity-gaps-prd.md`.

### Claude Code supports it, and we could

- **Plugin manager tabs:** Discover, Installed, Marketplaces, and Errors, with a filter, "Update now", and marketplace add, refresh, and remove. BROWSESCOPE-01 covers one screen only.
- **"Will install" list:** the details pane lists a plugin's commands, agents, skills, hooks, and servers before an install. No item.
- **`details`:** the component inventory and the projected token cost of an installed plugin. No item.
- **npm sources:** PSRC-01.
- **Archive sources:** a zip over HTTPS with an optional `sha256` pin. PSRC-01.
- **Command sources:** a command that the marketplace declares installs the plugin after the user accepts it. No item.
- **`userConfig` values:** closed in plugin-options (D-PO-01 to D-PO-08), except the dialog at install or enable, which is OPTFORM-01.
- **`prompt` and `mcp_tool` hook handlers:** run since runtime-gaps (D-RG12-01 to D-RG12-05, D-RG14-01 to D-RG14-05). `mcp_tool` needs pi-mcp-adapter. What remains is a Pi gap: Pi's built-in MCP has no tool call for an extension. PRD row HOOK-20.
- **`http` and `agent` hook handlers:** run since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG13-01 to D-RG13-04). `agent` needs pi-subagents.
- **`FileChanged`:** needs our own file watcher. PRD row HOOK-18.
- **`SubagentStart`, `SubagentStop`:** run since runtime-gaps (D-RG4-01 to D-RG4-05). Both act in a background child and in a foreground child (D-FCH-01, D-FCH-04). What remains are two pi-subagents gaps: a child under a capability ceiling that denies extensions runs no hooks of its own (SAGAP-01), and a `SubagentStop` hook that takes longer than one second loses its block (SAGAP-10).
- **`PostToolBatch`:** only in part, because Pi's turn boundary is not Claude's batch boundary. No item.
- **Output styles, themes, monitors:** the PRD lists these kinds as not bridged. OUTSTYLE-01 covers output styles.
- **Plugin `settings.json` `agent`:** runs one of the plugin's agents as the main thread. No item. PRD row CORE-04 covers only that an inert `settings.json` must not block an install.
- **`headersHelper`:** under pi-mcp-adapter only. PRD row MCP-04.
- **`local` scope:** possible, and declined by SC-1.

### Claude Code supports it, and we cannot

- **`headersHelper` under Pi's built-in MCP:** Pi sends only static headers. `@anthara/pi-claude` reports a way around this with stated limits. Nobody here has verified it.
- **LSP servers:** the PRD lists the kind as not bridged. Nobody has checked whether Pi has an LSP client.
- **Channels:** this means a rebuild of the allowlist, the opt-in, and the permission relay. The PRD puts it out of scope.
- **`Notification`, `CwdChanged`, `Setup`:** Pi has no matching event or mode. Pi raises no notification of its own, so we run `idle_prompt` from our own clock since runtime-gaps (D-RG9-01 to D-RG9-04). Two other projects bridge parts of these events with their own timers and flags.
- **`ConfigChange`, `InstructionsLoaded`:** their matchers name Claude settings paths and Claude context files.
- **`subagentStatusLine`:** nobody has checked Pi for an equivalent.
- **Process exit codes:** `claude plugin` is a shell command that exits 0 or 1. Ours runs inside a session, so there is no process to exit.

### Not a Claude Code feature

Other projects do these. Each one is an idea to weigh, and none is a parity gap.

- **Multi-select batches:** the Claude Code docs describe one plugin for each action.
- **`doctor` for plugins:** Claude Code has an Errors tab and `plugin validate`.
- **A preview of a plugin that is not installed, from the command line:** `details` needs the plugin installed.
- **Trust grants for each plugin:** Claude Code has a general warning and a prompt for command sources.
- **A sandbox for hooks and MCP servers:** Claude Code runs them outside its sandbox.
- **Update notices with autoupdate off:** not documented. AUTOUP-02.
- **Skill exclusion inside a plugin:** Claude Code enables or disables a plugin as a whole.
- **Plugin `env` and a main status line:** Claude Code drops every plugin `settings.json` key except `agent` and `subagentStatusLine`.
- **A report of enablement drift between Claude Code and Pi, and pagination:** ours only.

## Ideas worth a look

Each report ends with a section named "What we can learn from it". The ones that came up in more than one report:

- **One "Not supported" page with a reason for every row.** `@anthara/pi-claude` has it in its README, `pi-code` has a divergences section in each doc, and `one-code-extension` has a differences page. Our facts are spread over several compatibility docs.
- **A preview before an install.** `pi-copilot-plugins` has `peek`, and Claude Code has the "Will install" list.
- **A cost figure for a plugin or a skill.** `pi-homeport` shows the context cost of each skill, and Claude Code's `details` shows a projected token cost.
- **A stricter rule for runs that cannot ask.** `pi-code` and `@anthara/pi-claude` load nothing from an untrusted project in a headless run.

## Component coverage

This table covers the projects that bring a Claude plugin's parts into Pi. "Reads" means the project loads the part from a plugin that Claude Code installed. The `anthara`, `one-code`, and `homeport` columns rest on READMEs, and the other columns rest on source.

| Claude component | Us  | anthara    | pi-code | one-code      | homeport | nklisch                 | asermax                     | ross-jill-ws           |
| ---------------- | --- | ---------- | ------- | ------------- | -------- | ----------------------- | --------------------------- | ---------------------- |
| Skills           | Yes | Yes        | Reads   | Reads         | Reads    | Yes                     | Yes                         | Reads                  |
| Slash commands   | Yes | Yes        | Reads   | Reads         | Reads    | No                      | No                          | Reads, flat files only |
| Agents           | Yes | Yes        | Reads   | Reads         | No       | No                      | Without `model` and `tools` | No                     |
| Hooks            | Yes | Yes        | Reads   | Command hooks | No       | Command hooks, 9 events | No                          | No                     |
| MCP servers      | Yes | Yes        | Reads   | Reads         | Reads    | Yes                     | Yes                         | No                     |
| Workflows        | Yes | Not stated | No      | Not stated    | No       | No                      | No                          | No                     |
| Output styles    | No  | Yes        | Reads   | Not stated    | No       | No                      | No                          | No                     |

## Market signals

Read this table as direction. Every project here is small, and an npm count includes mirrors, bots, and automated installs.

| Signal                 | Us         | anthara    | pi-code    | one-code   | homeport   | agent-plugins | copilot    | codex      | nklisch    | asermax    | ross-jill-ws | zmarketplace |
| ---------------------- | ---------- | ---------- | ---------- | ---------- | ---------- | ------------- | ---------- | ---------- | ---------- | ---------- | ------------ | ------------ |
| First npm publish      | 2026-05-12 | 2026-11-05 | 2026-07-20 | 2026-08-10 | 2026-11-20 | 2026-08-06    | 2026-10-14 | 2026-08-22 | 2026-07-18 | 2026-05-10 | 2026-04-07   | 2026-07-14   |
| Latest release         | 2026-12-09 | 2026-11-09 | 2026-12-12 | 2026-12-01 | 2026-11-20 | 2026-08-06    | 2026-11-26 | 2026-09-24 | 2026-09-06 | 2026-10-26 | 2026-08-09   | 2026-07-17   |
| Downloads, 30 days     | 5,030      | 349        | 17,076     | 1,594      | 987        | 2,387         | 885        | 400        | 606        | 209        | 239          | 236          |
| Downloads, last 7 days | 1,382      | 128        | 3,308      | 140        | 64         | 292           | 58         | 115        | 121        | 54         | 65           | 46           |
| GitHub stars           | 32         | no repo    | 47         | 88         | 0          | 9             | 1          | 0          | 1          | 1          | 1            | 3            |

The fork `@magicyh/pi-code` is not in the table, because it is newer than the survey. The npm registry search showed 2,226 downloads for it on 2026-12-26, its first 12 days.

Two readings follow.

- The `pi-code` count needs care. Of its 3,308 downloads in the last week, 1,808 are for one old version, 1.7.0. That pattern points to automated installs pinned to that version. Its newest version had 179 downloads in that week. Our count for the same week is 1,382, with 672 for our newest version.
- Three projects with no recent release each sit at 45 to 65 downloads a week. A flat floor like that across unrelated packages is likely mirror and bot traffic.

We have 15 forks and 5 contributors.

## Other packages

Two more projects exist on GitHub only, with no npm package that we found: `javapacr/pi-claude-plugins` (a marketplace installer with user and project scopes, one day of activity on 2026-09-05) and `mediavee/pi-claude-plugins` (a settings-driven loader for headless use, last pushed 2026-11-16). Both were read at README level, and neither has a report.

### Packages that bridge one feature

Many npm packages bridge one Claude feature each. None installs plugins.

| Kind                          | Packages (downloads, 30 days)                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `.claude` commands and skills | `@entelligentsia/pi-claude-compat` (762)                                                                                   |
| Plugin variables              | `@nicknisi/pi-claude-compat` (559)                                                                                         |
| Hooks                         | `pi-command-hooks` (793), `@jordyvanvorselen/pi-claude-hooks` (546), `@ryan_nookpi/pi-extension-claude-hooks-bridge` (287) |
| Rules and context             | `@pi-kode/context` (566), `@jordyvanvorselen/pi-claude-rules` (366)                                                        |
| MCP                           | `@diegopetrucci/pi-project-mcp-json` (391)                                                                                 |
| Output styles                 | `pi-styles` (597), `@lwlee2608/pi-output-style` (367)                                                                      |
| Discovery                     | `@srobroek/pi-find-tools` (1,757), `pi-marketplace` (857)                                                                  |

### Pi itself

- Pi has no native support for Claude plugins, marketplaces, or Claude hooks, through 1.10.0 (2026-12-11).
- Pi 0.99.0 (2026-09-29) made MCP a built-in extension. `pi-code`, `pi-homeport`, `@anthara/pi-claude`, and `@asermax/pi-cc-plugins` now use it. We support both it and pi-mcp-adapter.
- Pi 1.2.0 removed an experimental plugin stack that was never released.
- Pi reads `.agents/skills`, not `.claude/skills`. It reads `CLAUDE.md` as a context file.

## What to check at the next review

- Whether `@anthara/pi-claude` publishes its source, and whether its README claims hold in code.
- Whether `pi-code` starts to read the kinds that it skips today. A source review on 2026-12-13 ([pi-code.md](pi-code.md)) found that neither project covers all that the other covers: it reads no workflows, `bin`, `dependencies`, or plugin `settings.json`, and it has no acquisition or lifecycle code.
- Whether `pi-code`, its fork, or `pi-homeport` adds an install command, which moves it into our approach.
- Whether Pi gains native plugin support. Its changelog is the place to look.
- Whether the Agent Plugins format gains marketplaces, and how many plugins use it.
- The download and star counts, measured again, before anyone reads a trend into this table.

## Methodology and limits

- Pi's package gallery lists every npm package that carries the `pi-package` keyword. Its search could not be read by a script, so the list came from the npm registry search: about 6,000 packages. About 490 matched our terms, about 60 were read at README level, and the closest were cloned.
- Clones and downloads were read as data, and none of their scripts ran. One function of `@asermax/pi-cc-plugins` was run in isolation, as its report says.
- The Claude Code facts come from the docs at `code.claude.com/docs`, read on 2026-12-13, and from `claude plugin --help` on 2.1.346.
- A claim marked UNVERIFIED in a report was not checked against source. Do not rely on it.
- This summary reviews no source itself, so an error in a report carries over to it.
- An analysis like this one goes out of date fast. Read the snapshot rule again before you act on a claim about another project's code.

## Appendix: scope decisions

Decisions that the operator made after reading these reports.

### Out of scope: Claude Code's setup read in place

Decided 2026-08-13, and widened 2026-12-13. Out of scope for this project:

- loading the skills, agents, commands, rules, or settings that sit in a `.claude` directory and belong to no plugin;
- loading the plugins that Claude Code installed, from Claude Code's own files, with no install of our own.

Two reasons. First, `import` covers the read half: it reads Claude Code's plugin list in both scopes, honors `CLAUDE_CONFIG_DIR`, and installs from it. Second, this project owns a lifecycle. Resolve, stage, commit, record, and reconcile exist to give an installed plugin transactions, rollback, partial installs, and repair. A mode that reflects Claude's live files has none of that, and it would be a second, simpler lifecycle model beside the real one.

The cost that this decision accepts: a user who runs both Claude Code and Pi and wants one list, with no install step, has no answer here. That user has good projects for it, and the table "Which project fits which user" names them.

### Out of scope: other plugin formats

Decided 2026-12-13. Out of scope for this project: any plugin or marketplace format other than Claude Code's. That covers Agent Plugins 1.0.0, GitHub Copilot, and Codex. This project keeps parity with Claude Code's plugin system, and Claude Code reads none of those formats.

### Not adopted: automation conventions that Pi does not define

Decided 2026-08-13. We adopt what Pi defines for a script that drives an extension, and we invent nothing beside it.

- **Adopted: structured output by mode.** Pi gives an extension its mode (`tui`, `print`, `json`, or `rpc`) and `pi.appendEntry`. In `json` and `rpc` modes, every command message arrives as a schema-checked session entry.
- **Not adopted: pagination with `--cursor` and `--limit`.** Pi's extension API has no pagination convention.
- **Not adopted: process exit codes.** A Pi command handler returns nothing that reaches the exit code. In `print` mode the exit code follows the model's stop reason, in `json` mode it is never set from content, and `rpc` mode is a server.
- **Not adopted: a status field of our own.** Pi's tool result carries no error or success field.
