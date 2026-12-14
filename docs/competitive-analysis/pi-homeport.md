# Competitive analysis: pi-homeport

- **Analysis date:** 2026-12-13.
- **Subject:** repository `feroxbyte/pi-homeport`, commit `340ccea7882eabbec9518c55ba5913632d11570c`, package `pi-homeport` v0.3.0 (first and latest publish 2026-11-20), MIT.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the README and the repository layout. No source was read, and nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub stars read 2026-12-13.

## Summary

- `pi-homeport` mirrors a Claude Code setup into Pi: MCP servers, skills, commands, instructions, and auto memory, "without configuring them twice".
- It follows Claude Code's own rules for what loads in each project, including the plugins installed and turned on for that project.
- It writes back. `/claude-plugins` and `/claude-skills` change Claude Code's own settings, so both tools stay in step.
- It has no hooks and no agents yet, and it installs no plugins.

## What it brings over

| Claude item  | Their handling                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| MCP servers  | User, local, project, plugin, and managed MCP, through Pi's built-in MCP. Allow and deny lists, plugin options, `headersHelper` |
| Skills       | Managed, user, project, and plugin skills. `skillOverrides`, `Skill(...)` deny rules, `paths`, `model`, `effort`                |
| Commands     | User, project, and plugin commands. It writes one generated `SKILL.md` for each command                                         |
| Instructions | `CLAUDE.md`, `CLAUDE.local.md`, `.claude/rules/`, `AGENTS.md`, with `@path` imports                                             |
| Auto memory  | The same folder as Claude Code, so a memory saved in one tool shows in the other                                                |
| Hooks        | None yet                                                                                                                        |
| Agents       | None yet                                                                                                                        |

It also restyles Pi: a footer, a chat layout close to Claude Code's, background jobs, a monitor tool, todos, notifications, checkpoints, web tools, and plan mode. Several of these are based on other packages, and the README names each one.

## Compared with us

| Topic                      | pi-homeport                                      | Us                                       |
| -------------------------- | ------------------------------------------------ | ---------------------------------------- |
| Where plugins come from    | Claude Code's installation                       | Marketplaces we clone ourselves          |
| Enablement                 | Claude Code's `enabledPlugins`, read and written | Our own config files and records         |
| Skill-level control        | On, off, or name only, for each skill            | The whole plugin only, as in Claude Code |
| Hooks, agents, workflows   | No                                               | Yes                                      |
| Install, update, uninstall | No                                               | Yes                                      |

## What we can learn from it

- **Context cost for each skill.** `/claude-skills` shows what each skill costs in context. Claude Code's `plugin details` shows a projected token cost for an installed plugin, so a cost figure in `info` has an upstream counterpart.
- **`/claude-mcp` lists what loaded and what did not.** One place to see every MCP server and the reason one was left out.
- **One source of truth for enablement.** Writing Claude Code's own settings removes drift between the two tools. We keep our own records by design, so this is an idea to understand and not one to copy.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-11-20        |
| Latest publish             | 0.3.0, 2026-11-20 |
| npm downloads, 30 days     | 987               |
| npm downloads, last 7 days | 64                |
| GitHub stars               | 0                 |

The repository holds one commit, and there has been no release since the first day.

## Limits of this review

- README only. None of the handling above is verified in source.
