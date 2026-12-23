# Competitive analysis: one-code-extension

- **Analysis date:** 2026-12-13.
- **Subject:** repository `IsuruMaduranga/one-code`, package `one-code-extension` v0.10.0 (first publish 2026-08-10, latest 2026-12-01), MIT. The same project ships an app package, `@one-ai/one-code`, that bundles a pinned Pi and the `onecode` command.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the README only. No source was read, and nothing was run.
- **Snapshot rule:** every claim describes that one release. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub stars read 2026-12-13.

## Summary

- One Code rebuilds the Claude Code workflow on Pi for any model or provider. Plugins are one input among many.
- It reads an existing Claude Code setup in place: `CLAUDE.md`, `.claude` skills, commands, and agents, permission rules, command hooks, `.mcp.json`, and the plugins that Claude Code installed. The README says "there is no import step".
- It does not install plugins from a marketplace. That is the main difference from this project.
- It is the only project in this field that runs commands in an operating-system sandbox.

## What it is

A distribution with its own identity. The app package gives the `onecode` command, a full-screen terminal interface, provider sign-ins, and model tiers that adjust prompting. The extension package gives the same features to an existing Pi, tested against Pi 1.0.0 through 1.7.

Features that touch our subject:

| Feature             | Their handling                                                           |
| ------------------- | ------------------------------------------------------------------------ |
| Claude Code plugins | Read from Claude Code's installation. Installing stays with Claude Code  |
| Skills, commands    | Read from `.claude`                                                      |
| Agents              | Read from `.claude`, each with its own model and provider                |
| Hooks               | Command hooks from `settings.json`                                       |
| MCP servers         | Read from `.mcp.json`                                                    |
| Permissions         | Claude's permission rules, permission modes, and an auto mode classifier |
| Command sandbox     | Through `@anthropic-ai/sandbox-runtime`                                  |
| Diagnostics         | `onecode doctor` and `/doctor report`                                    |

## Compared with us

| Topic                                   | One Code                   | Us                                                                                                                                                                                                                                      |
| --------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where plugins come from                 | Claude Code's installation | Marketplaces we clone ourselves                                                                                                                                                                                                         |
| Needs Claude Code installed for plugins | Yes                        | No                                                                                                                                                                                                                                      |
| Install, update, uninstall              | No                         | Yes                                                                                                                                                                                                                                     |
| Standalone `.claude` content            | Yes                        | Out of scope                                                                                                                                                                                                                            |
| Permission modes and a sandbox          | Yes                        | No. Not a Claude Code plugin feature                                                                                                                                                                                                    |
| Hook handler types                      | `command`, per the README  | All five of Claude Code since runtime-gaps: `command`, `http`, `prompt`, `agent` with pi-subagents, and `mcp_tool` with pi-mcp-adapter (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05) |

## What we can learn from it

- **A sandbox for commands.** Claude Code does not put hooks or MCP servers in its sandbox, so this is not a parity item. It is the one working answer in the field to "what can a plugin's command do".
- **A doctor report.** It lists credentials, model assignments, detected configuration, and missing programs in one place.
- **A "Differences from Claude Code" page.** One page, written for users.

## Signals

| Signal                     | Value                     |
| -------------------------- | ------------------------- |
| First publish              | 2026-08-10                |
| Latest publish             | 0.10.0, 2026-12-01        |
| npm downloads, 30 days     | 1,594                     |
| npm downloads, last 7 days | 140                       |
| Gallery page, pi.dev       | 1,668 a month, 432 a week |
| GitHub stars               | 88                        |

The counts are for the extension package only. Users of the bundled app do not appear in them.

## Limits of this review

- README only. How it selects, versions, and enables Claude Code's plugins is not verified.
- Which plugin component kinds load from an installed plugin is not stated in the part of the README we read.
