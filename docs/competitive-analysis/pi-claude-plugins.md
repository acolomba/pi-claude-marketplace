# Competitive analysis: pi-claude-plugins

- **Analysis date:** 2026-12-13.
- **Subject:** repository `ross-jill-ws/pi-claude-plugins`, commit `554f19c1ad25a8219bc470f683824a9346530c8c`, npm package `pi-claude-plugins` v0.2.0 (2026-08-09), MIT, one maintainer.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the whole source was read: one TypeScript file of 221 lines. Nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub counts read 2026-12-13.

## Summary

- `pi-claude-plugins` shows Pi the skills and commands of the plugins that Claude Code installed. It installs nothing, downloads nothing, and writes nothing.
- It needs Claude Code on the machine. Claude Code decides what is installed and what is enabled, and Pi follows at the next reload.
- It covers two kinds of plugin content: skills and flat command files. Its README says that agents, hooks, and MCP servers are not goals.
- For a user who already runs Claude Code and wants only skills and commands, it is the shortest path: one `pi install` and no configuration.
- Later projects took the same idea further: `pi-code`, `pi-homeport`, `one-code-extension`, and `@anthara/pi-claude`. See [README.md](README.md).

## What it does

| Topic               | Their handling                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| What it reads       | `~/.claude/plugins/marketplaces`, `installed_plugins.json`, and `enabledPlugins` in `~/.claude/settings.json`                         |
| Enablement          | A plugin that Claude Code disabled is left out. A project-scope entry loads when the working directory is inside its recorded project |
| Skills              | `skills/<skill>/SKILL.md` at the top of a marketplace and under each plugin. The paths go to Pi as they are, with no copy             |
| Commands            | `*.md` files directly inside a `commands/` directory. A subdirectory is not read                                                      |
| `plugin.json`       | Never read. A plugin that declares its own component paths contributes nothing                                                        |
| Config directory    | `~/.claude` is fixed. `CLAUDE_CONFIG_DIR` is not read                                                                                 |
| Links               | Symbolic links are refused, for directories and for files                                                                             |
| Commands of its own | None                                                                                                                                  |

## What it has that we do not

| Item                                             | Claude Code has it | Our tracker  |
| ------------------------------------------------ | ------------------ | ------------ |
| Claude Code's installed plugins, loaded in place | Not applicable     | Out of scope |

That is the whole list. "Out of scope" refers to the scope decisions in [README.md](README.md). Three effects come with that design, and a user can weigh them:

- **One list.** A user of both tools enables a plugin once, in Claude Code. With us, that user keeps two lists.
- **Always current.** An edit to a skill file is live after `/reload`. Our staged copies need an update or a reinstall.
- **Small enough to read.** A reviewer can read all 221 lines in one sitting.

## What we have that it does not

- Agents, hooks, MCP servers, and workflows.
- Plugins on a machine with no Claude Code.
- Marketplaces, install, update, uninstall, dependencies, and pins.
- Plugin sets that a team can declare in a file and commit.
- `plugin.json` read in full, with declared component paths and nested commands.
- `CLAUDE_CONFIG_DIR`, for the `import` command.

## Problems found in its source

- **One bad file stops every load.** The `resources_discover` handler has no error handling. A `settings.json` or `installed_plugins.json` that does not parse, or one directory that cannot be read, throws out of the handler at every Pi start.
- **It prints to stdout.** The `session_start` handler calls `console.log` beside its notification. An open pull request reports it.
- **The README's install command is wrong.** It reads `pi install npm:pi-claude-plugin`, and the package name ends in `s`.
- **A skill folder can be read as a plugin.** A top-level skill directory loads when a plugin of the same name is enabled, even when the two are unrelated.

## The two package names

`pi-claude-plugins` and `pi-claude-marketplace` differ by one word, and both come up in a search for Claude plugins in Pi. Theirs is the older name. A user can tell them apart by one fact: theirs shows what Claude Code installed, and ours installs plugins itself and needs no Claude Code.

## What we can learn from it

- **Say what the package does in its description.** Theirs names the exact directory it reads. A reader knows in one line whether it fits.
- **A report of drift.** A user of both tools has no way to see where our enabled set differs from Claude Code's. Claude Code has no such report either, so this is an idea and not a parity item.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-04-07        |
| Latest publish             | 0.2.0, 2026-08-09 |
| npm downloads, 30 days     | 239               |
| npm downloads, last 7 days | 65                |
| GitHub stars, forks        | 1, 4              |
| Open pull requests         | 4, with no reply  |

The four pull requests come from users: one to respect `quietStartup`, and three that add the `plugins/cache` layout with `skillOverrides`, layered settings, and an override layer for Pi. Only their titles were read.

## Limits of this review

- Nothing was run.
- The package has no tests, no CI, and no `engines` field, so nothing states which Pi or Node versions it supports.
