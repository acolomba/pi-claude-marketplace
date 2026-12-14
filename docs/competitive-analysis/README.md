# Competitive landscape: Claude plugins in Pi

- **Analysis date:** 2026-12-13. The first analysis was on 2026-08-10, against v0.13.0.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Subjects:** eleven projects, one report each. Four are from the August analysis and seven are new.
- **Purpose:** this document summarizes the eleven reports. It says what changed since August, which of the August findings we closed, and what other projects do that we do not.
- **Snapshot rule:** each report describes one commit or one release of one project. A later release can differ.
- **Market signals:** the counts come from the npm downloads API, for the 30 days that end 2026-12-12, and from GitHub on 2026-12-13.
- **Depth:** the four August subjects were read in source in August, and their changes since then were read in source in December. The seven new subjects were read at README level, except where a report says otherwise.

## How to read this

These are open source projects, written by people who solve the same problem we do. We read them to improve this project and to tell a user which tool fits them. When another project serves a user better, the right answer is to say so. If one project came to serve every user better than this one, the right answer would be to use it.

## The reports

| Report                                               | Subject                  | Version | Last release | Approach                                           | Activity                   |
| ---------------------------------------------------- | ------------------------ | ------- | ------------ | -------------------------------------------------- | -------------------------- |
| [anthara-pi-claude.md](anthara-pi-claude.md)         | `@anthara/pi-claude`     | 0.2.0   | 2026-11-09   | Installs plugins, and reads Claude in place        | Active, five weeks old     |
| [pi-code.md](pi-code.md)                             | `pi-code`                | 1.10.3  | 2026-12-12   | Reads Claude in place                              | Very active                |
| [one-code-extension.md](one-code-extension.md)       | `one-code-extension`     | 0.10.0  | 2026-12-01   | Reads Claude in place                              | Active                     |
| [pi-homeport.md](pi-homeport.md)                     | `pi-homeport`            | 0.3.0   | 2026-11-20   | Reads Claude in place, and writes back             | One release                |
| [pi-agent-plugins.md](pi-agent-plugins.md)           | `pi-agent-plugins`       | 0.1.8   | 2026-08-06   | Installs plugins of another format                 | No release in four months  |
| [pi-copilot-plugins.md](pi-copilot-plugins.md)       | `pi-copilot-plugins`     | 1.0.4   | 2026-11-26   | Installs plugins of another format                 | Active                     |
| [pi-codex-marketplace.md](pi-codex-marketplace.md)   | `pi-codex-marketplace`   | 1.1.0   | 2026-09-24   | Installs skills from Codex and Claude marketplaces | No release since September |
| [pi-plugins.md](pi-plugins.md)                       | `@nklisch/pi-plugins`    | 0.8.4   | 2026-09-06   | Installs plugins                                   | No commit since 2026-09-08 |
| [asermax-pi-cc-plugins.md](asermax-pi-cc-plugins.md) | `@asermax/pi-cc-plugins` | 2.0.1   | 2026-10-26   | Loads a fixed list from settings                   | Slow                       |
| [pi-claude-plugins.md](pi-claude-plugins.md)         | `pi-claude-plugins`      | 0.2.0   | 2026-08-09   | Reads Claude in place                              | No commit since August     |
| [zmarketplace.md](zmarketplace.md)                   | `zmarketplace`           | 0.7.8   | 2026-07-17   | Search across registries                           | No commit since 2026-07-18 |

To compare this project with the closest one, read `anthara-pi-claude.md`. To understand the other way to bring Claude plugins into Pi, read `pi-code.md`, which rests on a source review and has its detail in [pi-code-areas.md](pi-code-areas.md).

## Summary

- **The field split into two approaches.** One group installs plugins and owns the installed copy, as we do. The other group reads what Claude Code already has on the machine and installs nothing. The second group grew the most since August.
- **`@nklisch/pi-plugins` is a different project now.** In v0.5.0 it removed about 95% of its code, and with it most of what the August report described. It has had no commit since 2026-09-08.
- **`@anthara/pi-claude` is the closest project to ours.** It is five weeks old. Its README claims a wider Claude surface than ours in several places.
- **We closed most of the August list.** Of its 18 ranked items, 4 are closed, 4 are partly closed, 2 no longer apply, 3 are out of scope by decision, and 5 are open.
- **Most open items have no backlog entry yet.** The table under "The August list" names the tracker of each one.
- **No project runs plugin hooks or MCP servers in a sandbox**, and Claude Code does not either. `one-code-extension` puts shell commands in a sandbox, which is the nearest thing in the field.

## Which project fits which user

| The user                                                             | A good fit                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Runs Claude Code and wants the same setup in Pi, with no second copy | `pi-code`, `pi-homeport`, or `one-code-extension`                |
| Does not run Claude Code, and wants Claude plugins in Pi             | This project, or `@anthara/pi-claude`                            |
| Wants plugin installs that a team can declare in a file and commit   | This project                                                     |
| Wants Copilot, Codex, or Agent Plugins format plugins                | `pi-copilot-plugins`, `pi-codex-marketplace`, `pi-agent-plugins` |
| Wants the whole Claude Code workflow on another model                | `one-code-extension`                                             |

## The four August subjects, then and now

| Project                  | August 2026                                                                  | December 2026                                                                                |
| ------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `@nklisch/pi-plugins`    | 0.3.5. Trust grants, `userConfig`, npm sources, `doctor`, a terminal manager | 0.8.4. Skills, command hooks, and MCP only. User scope only. A new, smaller terminal manager |
| `@asermax/pi-cc-plugins` | 1.6.0                                                                        | 2.0.1. MCP moved to Pi's built-in MCP. None of the defects we found is fixed                 |
| `pi-claude-plugins`      | 0.2.0, 221 lines                                                             | Unchanged. Four community pull requests have no answer                                       |
| `zmarketplace`           | 0.7.8                                                                        | Unchanged since 2026-07-18                                                                   |

None of the four gained slash commands, agents, dependency resolution, or a sandbox. Each report has a section named "December 2026 update" with the detail.

## New projects

| Package                | What it does                                                                                            | Downloads, 30 days |
| ---------------------- | ------------------------------------------------------------------------------------------------------- | ------------------ |
| `@anthara/pi-claude`   | A `/plugin` command with marketplaces and a full lifecycle. Also loads Claude Code's installs in place  | 349                |
| `pi-code`              | Reads `.claude/` and Claude Code's installed plugins in place. Installing stays with Claude Code        | 17,076             |
| `one-code-extension`   | The same idea, inside a full Claude Code style distribution with permission modes and a command sandbox | 1,594              |
| `pi-homeport`          | Mirrors a Claude Code setup and writes toggles back to Claude's settings. No hooks or agents yet        | 987                |
| `pi-agent-plugins`     | A client for the Agent Plugins 1.0.0 format, with MCP trust for each plugin                             | 2,387              |
| `pi-copilot-plugins`   | Copilot plugins, with `search` and a `peek` preview                                                     | 885                |
| `pi-codex-marketplace` | Codex and Claude marketplaces, skills only, with a skill exclusion list                                 | 400                |

Two more projects exist on GitHub only, with no npm package that we found: `javapacr/pi-claude-plugins` (a marketplace installer with user and project scopes, one day of activity on 2026-09-05) and `mediavee/pi-claude-plugins` (a settings-driven loader for headless use, last pushed 2026-11-16). Both were read at README level, and neither has a report.

### How we found them

Pi's package gallery lists every npm package that carries the `pi-package` keyword. Its search could not be read by a script, so the list came from the npm registry search: about 6,000 packages. About 490 matched our terms, about 60 were read at README level, and 5 were cloned.

### Smaller packages

Many packages bridge one Claude feature each. None installs plugins.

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

## Market signals

Read this table as direction. Every project here is small, and an npm count includes mirrors, bots, and automated installs.

| Signal                 | Us         | anthara    | pi-code    | one-code   | homeport   | agent-plugins | copilot    | codex      | nklisch    | asermax    | ross-jill-ws | zmarketplace |
| ---------------------- | ---------- | ---------- | ---------- | ---------- | ---------- | ------------- | ---------- | ---------- | ---------- | ---------- | ------------ | ------------ |
| First npm publish      | 2026-05-12 | 2026-11-05 | 2026-07-20 | 2026-08-10 | 2026-11-20 | 2026-08-06    | 2026-10-14 | 2026-08-22 | 2026-07-18 | 2026-05-10 | 2026-04-07   | 2026-07-14   |
| Latest release         | 2026-12-09 | 2026-11-09 | 2026-12-12 | 2026-12-01 | 2026-11-20 | 2026-08-06    | 2026-11-26 | 2026-09-24 | 2026-09-06 | 2026-10-26 | 2026-08-09   | 2026-07-17   |
| Downloads, 30 days     | 5,030      | 349        | 17,076     | 1,594      | 987        | 2,387         | 885        | 400        | 606        | 209        | 239          | 236          |
| Downloads, last 7 days | 1,382      | 128        | 3,308      | 140        | 64         | 292           | 58         | 115        | 121        | 54         | 65           | 46           |
| GitHub stars           | 32         | no repo    | 47         | 88         | 0          | 9             | 1          | 0          | 1          | 1          | 1            | 3            |

Four readings follow.

- Our downloads about doubled since August (2,547 to 5,030), and our stars about doubled (17 to 32). We have 15 forks and 5 contributors.
- The `pi-code` count needs care. Of its 3,308 downloads in the last week, 1,808 are for one old version, 1.7.0. That pattern points to automated installs pinned to that version. Its newest version had 179 downloads in that week. Our count for the same week is 1,382, with 672 for our newest version.
- `@nklisch/pi-plugins` fell from 5,203 downloads in the 30 days to 2026-08-09 to 606 now. The fall follows the end of its releases.
- The three smallest August subjects each sit at 45 to 65 downloads a week, including the one with no commit in five months. A flat floor like that across unrelated packages is likely mirror and bot traffic.

## Component coverage

This table covers the projects that bring a Claude plugin's parts into Pi. "Reads" means the project loads the part from a plugin that Claude Code installed. The columns for the new projects rest on their READMEs.

| Claude component | Us  | anthara    | pi-code    | one-code      | homeport | nklisch                 | asermax                     | ross-jill-ws           |
| ---------------- | --- | ---------- | ---------- | ------------- | -------- | ----------------------- | --------------------------- | ---------------------- |
| Skills           | Yes | Yes        | Reads      | Reads         | Reads    | Yes                     | Yes                         | Reads                  |
| Slash commands   | Yes | Yes        | Reads      | Reads         | Reads    | No                      | No                          | Reads, flat files only |
| Agents           | Yes | Yes        | Reads      | Reads         | No       | No                      | Without `model` and `tools` | No                     |
| Hooks            | Yes | Yes        | Reads      | Command hooks | No       | Command hooks, 9 events | No                          | No                     |
| MCP servers      | Yes | Yes        | Reads      | Reads         | Reads    | Yes                     | Yes                         | No                     |
| Workflows        | Yes | Not stated | Not stated | Not stated    | No       | No                      | No                          | No                     |
| Output styles    | No  | Yes        | Reads      | Not stated    | No       | No                      | No                          | No                     |

In August, no other project covered more than three kinds. Now `@anthara/pi-claude` and `pi-code` each claim five of our six, plus output styles. Workflows are the one kind that only we install.

## The August list, and where it stands

The August summary ranked 18 items. This table gives the state of each one.

| #    | Item                                                 | State                                                                                                           | Tracker                             |
| ---- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 1    | Package description and README positioning           | Partly closed. The README lists six kinds. Migration and partial installs are not the first thing a reader sees | None                                |
| 2    | A component-coverage comparison page in our docs     | Open                                                                                                            | None                                |
| 3    | Uninstall data disposition                           | Closed: `--keep-data`                                                                                           | UDISP-01, closed                    |
| 4    | Repair of skill frontmatter that strict YAML rejects | Closed                                                                                                          | D-PG7-01                            |
| 5, 6 | A pull request and a defect report to `zmarketplace` | No longer apply. The repository has had no commit since 2026-07-18                                              | None                                |
| 7    | Standalone `.claude/skills` and `.claude/agents`     | Out of scope, 2026-12-13                                                                                        | Scope decisions, below              |
| 8    | A `search` verb                                      | Open. `list` filters and the `browse` picker exist. Not a Claude Code feature                                   | None                                |
| 9    | Plugin `userConfig`                                  | Partly closed. Declared defaults are substituted. Values a user sets, and the dialog, are open                  | USRCFG-01                           |
| 10   | Update discovery and notices                         | Mostly closed: background autoupdate, the pending block at session start, `apply`                               | AUTOUP-02 holds what is left        |
| 11   | Machine-readable output and stable exit codes        | Closed for output. Exit codes and pagination were declined on 2026-08-13                                        | MRO-01, closed                      |
| 12   | A `doctor` verb                                      | Open. Not a Claude Code feature for plugins                                                                     | None                                |
| 13   | npm plugin sources                                   | Open, with archive sources                                                                                      | PSRC-01                             |
| 14   | Pre-install disclosure                               | Partly closed. `info` and `fetch` show a plugin's components before an install                                  | None                                |
| 15   | Mirror mode                                          | Out of scope. Declined 2026-08-13, and restated 2026-12-13                                                      | Scope decisions, below              |
| 16   | An interactive terminal manager                      | Partly closed. The `browse` picker installs, uninstalls, enables, disables, and inspects                        | BROWSESCOPE-01, for one screen only |
| 17   | Content-bound trust grants                           | Open. Project-scope plugins now follow Pi's project trust. Not a Claude Code feature                            | None                                |
| 18   | Codex compatibility                                  | Out of scope, 2026-12-13                                                                                        | Scope decisions, below              |

## What we came to support since August

Each line names one feature and says what it does.

- **Keep data on uninstall:** `--keep-data` leaves a plugin's data directory in place on `uninstall` and `reset`.
- **Frontmatter repair:** a skill or agent whose frontmatter strict YAML rejects keeps its name, description, tools, and model.
- **JSON output:** in Pi's `json` and `rpc` modes, every command message arrives as a schema-checked session entry that a script can read.
- **Dependency resolution:** `install` also installs the plugins that a plugin declares it needs, with version ranges.
- **Workflows:** a plugin's workflow scripts install as saved workflows for the Pi workflow engine. This is a sixth component kind.
- **`defaultEnabled`:** a plugin author can ship a plugin that installs disabled.
- **Plugin browser:** `/claude:plugin` with no arguments opens a picker to install, uninstall, enable, disable, and inspect plugins.
- **Background autoupdate:** marketplaces marked for autoupdate refresh and update their plugins in the background.
- **Plugin packages:** a plugin that ships a `package.json` gets its npm or bun packages installed.
- **Pending and `apply`:** a new session lists where the config and the installed plugins differ, and `apply` makes the changes.
- **`autoapply`:** a config setting that runs `apply` at load.
- **Base and local config:** plugins and marketplaces can be declared in `claude-plugins.json` and in `claude-plugins.local.json`.
- **`reset`:** deletes what the extension built for a scope and rebuilds it from the config.
- **`prune --dry-run`:** shows what a prune would remove, and removes nothing.
- **Any git host:** a private source on any host clones with the credential that the user's git already holds.
- **SSH sources:** GitHub and git URL sources clone over SSH with the user's own ssh setup.
- **Submodules:** a marketplace or plugin repository with submodules gets the ones its plugins need.
- **Commit-pinned marketplaces:** a marketplace can be added at an exact commit.
- **Hosted catalogs:** a marketplace can be added from a URL that serves a `marketplace.json`.
- **Pi built-in MCP:** plugin MCP servers run through Pi's own MCP, or through pi-mcp-adapter when it is installed.
- **Project trust:** project-scope plugins load only in a project that Pi trusts.
- **`userConfig` defaults:** a plugin option with a declared default is substituted where the plugin references it.
- **Wider partial installs:** more plugins with parts that Pi cannot run install their supported parts with `--partial`.
- **Hook coverage:** more events run, with async hooks and a `Stop` hook that can keep the run going.
- **Nested commands and Claude-style skill names:** `commands/build/web.md` registers as `/acme:build:web`, and `plugin:skill` references resolve.

## What we do not support

The lists below sort each open item by its relation to Claude Code, because Claude Code's behavior is this project's default. They were checked against the Claude Code docs on 2026-12-13, `claude plugin --help` on 2.1.346, and `docs/prd/parity-gaps-prd.md`.

### Claude Code supports it, and we could

- **Plugin manager tabs:** Discover, Installed, Marketplaces, and Errors, with a filter, "Update now", and marketplace add, refresh, and remove. BROWSESCOPE-01 covers one screen only.
- **"Will install" list:** the details pane lists a plugin's commands, agents, skills, hooks, and servers before an install. No item.
- **`details`:** the component inventory and the projected token cost of an installed plugin. No item.
- **npm sources:** PSRC-01.
- **Archive sources:** a zip over HTTPS with an optional `sha256` pin. PSRC-01.
- **Command sources:** a command that the marketplace declares installs the plugin after the user accepts it. No item.
- **`userConfig` values:** a dialog at install or enable, `/plugin configure`, and `install --config KEY=VALUE`. USRCFG-01.
- **`prompt` and `mcp_tool` hook handlers:** PRD row HOOK-20.
- **`http` and `agent` hook handlers:** no item. `http` needs a network decision under NFR-5.
- **`FileChanged`:** needs our own file watcher. PRD row HOOK-18.
- **`SubagentStart`, `SubagentStop`:** SAEVT-01.
- **`PostToolBatch`:** only in part, because Pi's turn boundary is not Claude's batch boundary. No item.
- **Output styles, themes, monitors:** the PRD lists these kinds as not bridged. Nobody has checked what Pi offers for output styles.
- **Plugin `settings.json` `agent`:** runs one of the plugin's agents as the main thread. No item. PRD row CORE-04 covers only that an inert `settings.json` must not block an install.
- **`headersHelper`:** under pi-mcp-adapter only. PRD row MCP-04.
- **`local` scope:** possible, and declined by SC-1.

### Claude Code supports it, and we cannot

- **`headersHelper` under Pi's built-in MCP:** Pi sends only static headers. `@anthara/pi-claude` reports a way around this with stated limits. Nobody here has verified it.
- **LSP servers:** the PRD lists the kind as not bridged. Nobody has checked whether Pi has an LSP client.
- **Channels:** this means a rebuild of the allowlist, the opt-in, and the permission relay. The PRD puts it out of scope.
- **`Notification`, `CwdChanged`, `Setup`:** Pi has no matching event or mode. Two projects bridge parts of these with their own timers and flags.
- **`ConfigChange`, `InstructionsLoaded`:** their matchers name Claude settings paths and Claude context files.
- **`subagentStatusLine`:** nobody has checked Pi for an equivalent.
- **Process exit codes:** `claude plugin` is a shell command that exits 0 or 1. Ours runs inside a session, so there is no process to exit.

### Not a Claude Code feature

Other projects do these. Each one is an idea to weigh, and none is a parity gap.

- **A `search` verb:** Claude Code has a filter in its Discover tab only.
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

## What to check at the next review

- Whether `@anthara/pi-claude` publishes its source, and whether its README claims hold in code.
- Whether `pi-code` starts to read the kinds that it skips today. A source review on 2026-12-13 ([pi-code.md](pi-code.md)) found that neither project covers all that the other covers: it reads no workflows, `bin`, `dependencies`, or plugin `settings.json`, and it has no acquisition or lifecycle code.
- Whether `pi-code` or `pi-homeport` adds an install command, which moves it into our approach.
- Whether Pi gains native plugin support. Its changelog is the place to look.
- Whether the Agent Plugins format gains marketplaces, and how many plugins use it.
- The download and star counts, measured again, before anyone reads a trend into this table.

## Methodology and limits

- Each August subject was cloned again and compared with its August commit. Files and history were read, and nothing was run.
- The new subjects came from the npm registry search described above. Five were cloned, and one was read from its npm tarball. Clones and downloads were read as data, and none of their scripts ran.
- The Claude Code facts come from the docs at `code.claude.com/docs`, read on 2026-12-13, and from `claude plugin --help` on 2.1.346.
- A claim marked UNVERIFIED in a report was not checked against source. Do not rely on it.
- This summary reviews no source itself, so an error in a report carries over to it.
- An analysis like this one goes out of date fast. Read the snapshot rule again before you act on a claim about another project's code.

## Appendix: scope decisions

Decisions the operator made after reading a recommendation in this document, recorded so that the reasoning outlasts the conversation that produced it. See also Appendix D of `pi-plugins.md` for the automation-surface decisions in that report.

### Not adopted: mirror mode (2026-08-13)

In August, two projects had a mode that installs nothing. `@asermax/pi-cc-plugins` reads the user's own `.claude/skills` and `.claude/agents` in place, and `pi-claude-plugins` mirrors a whole Claude Code installation and gives Pi paths that stay where they are.

The operator's decision: do not build this. Two reasons.

`import` already covers the read half. Our `import` orchestrator already reads Claude's settings files in both scopes and honors `CLAUDE_CONFIG_DIR`. A live projection and an install both start from the same read; we already have that read, wired to the install path.

The plugin system is meant to own a lifecycle, not project one. This project's whole architecture -- resolve, stage, commit, record, reconcile -- exists to give an installed plugin transactions, rollback, partial installs, and self-healing. A mirror mode has none of that by construction: it reads Claude's live files and reflects them, so there is nothing to roll back, nothing to partially install, and nothing to self-heal -- Claude's own files are the only source of truth. Building it would mean carrying a second, structurally simpler lifecycle model alongside the real one, permanently, for a use case `import` already serves once the user is willing to take a copy.

The cost this decision accepts: a user who runs both Claude Code and Pi and wants zero-copy visibility into Claude's set, with no install step at all, has no answer here. That user's alternative is `import`, a one-time or repeatable install rather than a live passthrough.

### Out of scope: reuse of `.claude` content (2026-12-13)

By December, four more projects read Claude Code's setup in place: `pi-code`, `one-code-extension`, `pi-homeport`, and `@anthara/pi-claude`. The operator reviewed the August decision against them and widened it.

Out of scope for this project:

- loading the skills, agents, commands, rules, or settings that sit in a `.claude` directory and belong to no plugin;
- loading the plugins that Claude Code installed, from Claude Code's own cache.

This project installs plugins from marketplaces and owns what it installs. A user who wants Claude Code's setup shown in Pi as it is has good projects for that, and the table "Which project fits which user" names them. `import` stays: it reads Claude Code's plugin list once and installs from it.

### Out of scope: other plugin formats (2026-12-13)

Three projects install plugins of other formats: Agent Plugins 1.0.0 (`pi-agent-plugins`), GitHub Copilot (`pi-copilot-plugins`), and Codex (`pi-codex-marketplace`, and `@nklisch/pi-plugins` since v0.5.0).

Out of scope for this project: any plugin or marketplace format other than Claude Code's. This project keeps parity with Claude Code's plugin system, and Claude Code reads none of those formats. This widens the entry on Codex layouts that `.planning/PROJECT.md` already carried.
