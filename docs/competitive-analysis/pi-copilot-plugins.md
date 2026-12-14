# Competitive analysis: pi-copilot-plugins

- **Analysis date:** 2026-12-13.
- **Subject:** repository `bartlomiejcieszkowski/pi-copilot-plugins`, commit `51e03f145e19112d07887d328a0590bda51fef62`, package `pi-copilot-plugins` v1.0.4 (first publish 2026-10-14, latest 2026-11-26), MIT.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the README only. No source was read, and nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub stars read 2026-12-13.

## Summary

- This package installs GitHub Copilot plugins into Pi. It reads Copilot's plugin layouts, including the Agent Plugins 1.0 and 1.1 manifests.
- Its shape is close to ours: marketplaces, a lifecycle, and a project-level install. Its format is a different one.
- Other plugin formats are out of scope for this project. See the scope decisions in [README.md](README.md). We read this package for its ideas.

## What it does

| Topic        | Their handling                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Formats      | Copilot plugins: Agent Plugins 1.0 and 1.1 manifests, and a legacy layout                      |
| Marketplaces | `marketplace add, list, browse, refresh, remove`                                               |
| Lifecycle    | `install`, `uninstall`, `update` (one or all), `enable`, `disable`, `list` (with `--json`)     |
| Discovery    | `search <query>`, and `peek <spec>` to preview a plugin before an install                      |
| Components   | Skills, agents, and MCP servers. Copilot's OAuth MCP settings are converted to Pi's `mcp.json` |
| Scope        | User by default. `--local` writes to the project                                               |
| Model tools  | Nine tools the model can call. They are off by default to save context                         |

## What we can learn from it

- **`peek`.** A preview of a plugin that is not installed. Claude Code shows a "Will install" list in its plugin manager, and our `info` and `fetch` cover part of it.
- **`search`.** A keyword search over the added marketplaces. Claude Code has a filter in its Discover tab and no search command.
- **Model tools that are off by default.** Our model-facing tools are read-only and always registered. A switch would let a user save that context.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-10-14        |
| Latest publish             | 1.0.4, 2026-11-26 |
| npm downloads, 30 days     | 885               |
| npm downloads, last 7 days | 58                |
| GitHub stars               | 1                 |

## Limits of this review

- README only.
