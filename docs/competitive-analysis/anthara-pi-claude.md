# Competitive analysis: @anthara/pi-claude

This report is from 2026-12-13. The parity ledger under `docs/parity/` holds the current state.

- **Analysis date:** 2026-12-13.
- **Subject:** npm package `@anthara/pi-claude` v0.2.0 (first publish 2026-11-05, latest 2026-11-09), Apache-2.0, maintainer `sapanparikh18`. The package names no source repository. Its `NOTICE` says that parts are adapted from `pi-code` (MIT).
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the published tarball's README and CHANGELOG, and a text search of its built `dist/`. Nobody read the code in depth, and nothing was run. Read every claim below as "their README says" unless it is marked otherwise.
- **Snapshot rule:** every claim describes that one release. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12.

## Summary

- This is the closest project to ours. It installs Claude plugins from Claude marketplaces into Pi through a `/plugin` command, and it owns the installed copy.
- It also does what `pi-code` does: it reads the user's Claude configuration in place, and it loads the plugins that Claude Code installed, read-only.
- Its README claims a wider Claude surface than ours in several places: three more source kinds, more hook events, output styles, and a plugin's main agent. It also lists plugin option values, which we run since plugin-options (D-PO-01 to D-PO-08), and the hook handler types `http`, `prompt`, and `agent`, which we run since runtime-gaps (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04). We run `mcp_tool` too, through pi-mcp-adapter (D-RG14-01 to D-RG14-05).
- It is five weeks old and small in use: 349 downloads in 30 days. It belongs to a product named Anthara, with its own launcher (`anthara`) and a memory service (Fabric).
- It publishes no source repository, so a reader can check its claims only in the built package.

## What it is

The README describes "a pi package that runs Claude Code configuration in pi". It is self-contained. It needs no other Pi package, and it registers Claude's tool names itself (`Agent`, `Task`, `AskUserQuestion`, `Skill`, `TodoWrite`, `ToolSearch`). Pi refuses to start when a second package registers one of those names.

The README states that the package replaces `pi-code`, and it lists the `pi-code` features it does not carry over.

## Command surface

| Command                                         | What it does                                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| `/plugin add <source>`                          | Installs from a GitHub shorthand, a git URL, or a local git checkout                    |
| `/plugin install <name>@<marketplace>`          | Installs from an added marketplace                                                      |
| `/plugin update`, `remove`, `enable`, `disable` | Lifecycle of one installed plugin                                                       |
| `/plugin list`                                  | Lists its own installs and the ones Claude Code installed                               |
| `/plugin configure`                             | Sets plugin option values (`userConfig`). Found in `dist/`, not described in the README |
| `/plugin marketplace add, list, update, remove` | Marketplace lifecycle                                                                   |
| `/output-style`                                 | Picks an output style                                                                   |

Installs go under the Pi agent folder, in `pi-claude/plugins/<name>/<full commit SHA>/`. The package never writes into the Claude configuration folder. A ref is a tag or a full commit id and never a branch. With no ref, the latest tag is used.

## Source kinds

| Source                                 | Handling                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| GitHub shorthand, git URL, local clone | Pinned to a tag or a full commit id                                            |
| Git marketplace entry                  | Installed with `/plugin install`                                               |
| npm entry                              | Fetched with the user's npm, install scripts off, sha512 integrity checked     |
| Zip archive entry                      | Downloaded over https, checked against the entry's `sha256`, unpacked checked  |
| Command entry                          | Runs after the user accepts the exact command text; consent is stored per text |

Dependencies resolve, including `allowCrossMarketplaceDependenciesOn` (from the `dist/` search).

## Component coverage

| Claude component       | Their handling                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Skills                 | Plugin, user, and project skills. Arguments, `${CLAUDE_*}` variables, `@file`, and `` !`cmd` `` spans                 |
| Commands               | `/<plugin>:<name>`                                                                                                    |
| Agents                 | Their own `Agent` and `Task` tools. Worktree isolation. Hooks and MCP servers for the user's own agents               |
| Hooks                  | 21 events. Handler types `command`, `http`, `prompt`, and `agent`. `mcp_tool` is reported and not run                 |
| MCP servers            | Through Pi's built-in MCP. stdio and http connect. `sse` and `ws` are registered disabled. `headersHelper` is honored |
| Output styles          | Yes, with `/output-style`                                                                                             |
| Plugin `bin/`          | On the Bash tool's `PATH`, after the user's own entries                                                               |
| Plugin `settings.json` | The `agent` key runs the main session as that agent. Other keys are ignored with a notice                             |
| Plugin `userConfig`    | Yes                                                                                                                   |
| Settings `env`         | User settings always. Project settings after the project is trusted                                                   |
| Workflows              | Not mentioned                                                                                                         |

The hook events it lists and we do not run: `Setup`, `FileChanged`, `InstructionsLoaded`, `PostToolBatch`, `WorktreeCreate`, and `WorktreeRemove`. It bridges `Setup` from its own `--init` and `--maintenance` flags, and `FileChanged` from its own file watcher.

It also lists `PostModelSwitch`, which we run on Pi's `model_select` event since runtime-gaps (D-RG3-01 to D-RG3-05), and `SubagentStart` and `SubagentStop`, which we run for the children of pi-subagents since runtime-gaps (D-RG4-01 to D-RG4-05), and `Notification`, which we run for `idle_prompt` since runtime-gaps (D-RG9-01 to D-RG9-04). It runs its own subagents through its own `Agent` tool. Our start context and blocks reach the background and the foreground children of pi-subagents (D-FCH-01, D-FCH-04). They do not reach a child under a capability ceiling that denies extensions (SAGAP-01).

## Trust

A project that ships Claude configuration is asked about once. The answer is kept in Pi's own `trust.json`. A session with no UI does not trust such a project until that answer exists, so a headless run in an untrusted project loads none of the project's hooks, MCP servers, or agents.

## What it has that we do not

Each row names where we track the item. "Out of scope" refers to the scope decisions in [README.md](README.md).

| Item                                                      | Claude Code has it | Our tracker                                                                                                                                                                                            |
| --------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| npm and archive plugin sources                            | Yes                | PSRC-01                                                                                                                                                                                                |
| Command plugin sources                                    | Yes                | None                                                                                                                                                                                                   |
| Plugin option values and `configure`                      | Yes                | None. We run these since plugin-options (D-PO-01 to D-PO-08)                                                                                                                                           |
| `http`, `prompt`, and `agent` hook handlers               | Yes                | None. We run these since D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, and D-RG13-01 to D-RG13-04. `agent` needs pi-subagents here                                                                   |
| `FileChanged`                                             | Yes                | HOOK-18                                                                                                                                                                                                |
| Start context and a block for every subagent              | Yes                | SAGAP-01, for a child under a capability ceiling that denies extensions. We run both in the background and the foreground children of pi-subagents since D-RG4-01 to D-RG4-05 and D-FCH-01 to D-FCH-05 |
| `Notification`                                            | Yes                | None. We run `idle_prompt` since D-RG9-01 to D-RG9-04. Pi has no source for the other types                                                                                                            |
| `Setup`, `InstructionsLoaded`                             | Yes                | None. We read these as Pi capability gaps                                                                                                                                                              |
| Output styles                                             | Yes                | None                                                                                                                                                                                                   |
| Plugin `settings.json` `agent`                            | Yes                | None. CORE-04 covers an inert file only                                                                                                                                                                |
| MCP `headersHelper`                                       | Yes                | MCP-04, for pi-mcp-adapter only                                                                                                                                                                        |
| Claude Code's own installs loaded in place                | Not applicable     | Out of scope                                                                                                                                                                                           |
| Standalone `.claude` skills, agents, and settings         | Not applicable     | Out of scope                                                                                                                                                                                           |
| A "Not supported" table that gives a reason for every gap | Not applicable     | None                                                                                                                                                                                                   |

## What we have that it does not

These rows rest on their README. A feature the README does not mention is marked "not stated".

| Item                                                        | Their side                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| Workflows as a component kind                               | Not stated                                                    |
| A project scope for installs                                | Installs go under the Pi agent folder only                    |
| Declared configuration with `pending`, `apply`, and `reset` | Not stated                                                    |
| Background autoupdate                                       | None found                                                    |
| `update` that re-reads a git marketplace entry              | Listed as not supported: remove, then install again           |
| Dependencies added by a newer entry installed on `update`   | Listed as not supported                                       |
| Partial installs with a per-component breakdown             | Not stated                                                    |
| `import` of Claude Code's plugin list                       | They load Claude's installs in place instead                  |
| Coexistence with pi-subagents and pi-mcp-adapter            | Self-contained; a second package with the same tools stops Pi |
| A public repository, tests, and an issue tracker            | None published                                                |
| Schema-checked JSON output in `json` and `rpc` modes        | Not stated                                                    |

## What we can learn from it

- **The "Not supported" table.** It lists every Claude behavior the package does not provide, with the reason, and it says that an unlisted difference is a bug. Our compatibility docs hold the same facts across several files. One table would serve users better.
- **Stricter-than-upstream choices, stated as such.** The CHANGELOG has a section named "Stricter than Claude Code". We make the same kind of choice in places and record it only in decision rows.
- **Command sources.** Consent is stored per marketplace, plugin, and command text, so a changed command asks again.
- **`headersHelper` hygiene.** The helper runs with a 10 second limit, with credential-looking variables removed, and no header value reaches a file or a log.

## Signals

| Signal                          | Value                   |
| ------------------------------- | ----------------------- |
| First publish                   | 2026-11-05              |
| Latest publish                  | 0.2.0, 2026-11-09       |
| npm downloads, 30 days          | 349                     |
| npm downloads, last 7 days      | 128                     |
| Gallery page, pi.dev            | 526 a month, 72 a week  |
| Repository, stars, contributors | No repository published |

## Limits of this review

- Nobody read the code beyond a text search, so every capability above is a claim from their README or CHANGELOG.
- The CHANGELOG heads 0.2.0 as "Unreleased", and npm serves 0.2.0. We did not compare the two.
- We did not check their handling of submodules, hosted catalogs, private hosts, or commit-pinned marketplaces.
