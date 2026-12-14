# Competitive analysis: pi-agent-plugins

- **Analysis date:** 2026-12-13.
- **Subject:** repository `BlockedPath/pi-agent-plugins`, commit `c0e80f51d155b40bf8d584e2f09ab1bbe3298e51`, package `pi-agent-plugins` v0.1.8 (first and latest publish 2026-08-06), MIT.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the README and the repository layout. No source was read, and nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub stars read 2026-12-13.

## Summary

- This package installs plugins in the Agent Plugins 1.0.0 format, not in Claude's format. Agent Plugins is a vendor-neutral format published at `agent-plugins.org`: skills plus a root `mcp.json`.
- It has a lifecycle like ours (`install`, `uninstall`, `enable`, `disable`) with user and project scopes.
- It has no marketplace catalogs. A user installs one plugin from one source.
- Other plugin formats are out of scope for this project. See the scope decisions in [README.md](README.md). We read this package for its ideas.

## What it does

| Topic      | Their handling                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| Format     | Agent Plugins 1.0.0: `plugin.json`, `skills/*/SKILL.md`, root `mcp.json`                                  |
| Commands   | `/plugin list, info, install, uninstall, enable, disable, trust, reload, doctor`                          |
| Sources    | npm (`npm pack --ignore-scripts`), GitHub, a git URL, a local directory                                   |
| Components | Skills. MCP servers through pi-mcp-adapter                                                                |
| Scopes     | User, and project after Pi trusts the project                                                             |
| MCP trust  | Asked once for each installed plugin instance. Trust does not pass to a project plugin with the same name |
| Records    | A state file for enablement and trust, and a ledger of the MCP entries it manages in each scope           |

## What we can learn from it

- **MCP trust for each plugin.** A plugin's MCP servers do not start until the user trusts that plugin. Claude Code has no content-bound trust for plugins, so this is not a parity item.
- **A ledger of managed MCP entries.** We mark the entries we own in `mcp-adapter.json` for the same reason.
- **`CONFORMANCE.md`.** One document that maps each rule of the format to the code that enforces it.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-08-06        |
| Latest publish             | 0.1.8, 2026-08-06 |
| npm downloads, 30 days     | 2,387             |
| npm downloads, last 7 days | 292               |
| GitHub stars               | 9                 |

There has been no release since the first day. The download count is steady for a package with no release in four months, so read it with care.

## Limits of this review

- README only.
- We did not check how many plugins exist in the Agent Plugins format.
