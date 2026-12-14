# Competitive analysis: @nklisch/pi-plugins

- **Analysis date:** 2026-12-13.
- **Subject:** repository `nklisch/pi-extensions`, package `packages/pi-plugins`, commit `b8a00308599adec6d4c26045580f42854ec1274f` (2026-09-07), npm package `@nklisch/pi-plugins` v0.8.4 (2026-09-06), MIT, one maintainer.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the source, the docs, and the changelog of that commit were read. Nothing was run.
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub counts read 2026-12-13.

## Summary

- `@nklisch/pi-plugins` is a small plugin host for Pi that keeps its state in the filesystem. It installs plugins from Claude and Codex marketplaces into the user's Pi directory.
- It runs three kinds of plugin content: skills, command hooks, and MCP servers. It has no slash commands and no agents.
- Its terminal manager does more than ours: tabs, search, and multi-select batches.
- The source is 3,952 lines of TypeScript in 16 files. The project's own vision document says that a scheduler, a lifecycle ledger, a rollback store, and a control protocol belong outside this host.
- The repository has had no commit since 2026-09-08. A v0.8.5 is in the changelog and is not published.

## What it does

| Topic             | Their handling                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Components        | Skills, command hooks, and MCP servers                                                                                                           |
| Scope             | User only                                                                                                                                        |
| Storage           | One directory for each plugin, `plugins/<marketplace>/<plugin>/`, with a `.disabled` marker file and a `.pi-plugin.json` record                  |
| Marketplaces      | A GitHub shorthand, any git URL, a local directory, and `--ref`. It reads `.agents/plugins/marketplace.json` and merges it with Claude's catalog |
| Plugin sources    | A relative path, `local`, `git`, and `git-subdir`. Claude's `github` and `url` source objects are rejected. No npm, archive, or hosted catalog   |
| Unsupported parts | The whole bundle installs. An unsupported hook event or handler type becomes a warning. Commands and agents are ignored with no message          |
| Consent           | One question before a change, "Plugin hooks and MCP servers are executable local code. Continue?", or `--yes`                                    |
| Updates           | A `.auto-update` marker for each plugin, an update pass at Pi startup, and `/plugins update-marked`. No scheduler                                |
| Dependencies      | None. A plugin's `dependencies` are not read                                                                                                     |
| MCP               | A plugin's servers are laid over the user's MCP config. A stdio server starts from the plugin root                                               |
| Node floor        | `>=22.19.0`                                                                                                                                      |

### Hooks

| Topic                  | Their handling                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Events                 | 9: SessionStart, SessionEnd, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PreCompact, PostCompact, Stop |
| Handler types          | `command` only. Other types are refused with a warning                                                                    |
| `if:` rules            | Not read                                                                                                                  |
| `async`, `asyncRewake` | Not read, so the hook runs blocking                                                                                       |
| Exec-form `args`       | Not read                                                                                                                  |
| Execution              | One hook after another, through `$SHELL -c`, with the full environment                                                    |
| Added context          | Delivered as a hidden message in the same turn                                                                            |

Three behaviors follow from a reading of `src/hooks.ts`, and all three are UNVERIFIED at runtime. A hook that exits non-zero counts as failed and is skipped, so Claude's exit code 2 does not block. The block result of a `Stop` hook is discarded. A tool matcher is compared with Pi's lower-case tool names with case kept, so a Claude matcher such as `Bash` likely never matches.

### The terminal manager

- Four tabs: Installed, Discover, Marketplaces, and Issues.
- `Ctrl+F` search across all added marketplaces, and a detail view that lists a plugin's runtime components.
- Multi-select batches for install, update, enable, disable, and remove: one confirmation, the items run in order, and the user can cancel after the current item.
- Marketplace checks that the user can cancel, and a setting to check when the manager opens.
- One reload when the manager closes.

## What it has that we do not

| Item                                                                    | Claude Code has it                         | Our tracker                           |
| ----------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------- |
| Manager tabs for installed plugins, discovery, marketplaces, and errors | Yes                                        | BROWSESCOPE-01 covers one screen only |
| An update action and marketplace management in the manager              | Yes                                        | None                                  |
| Search across all added marketplaces                                    | A filter in the Discover tab               | None                                  |
| Multi-select batches                                                    | No                                         | None                                  |
| One question before an install that brings hooks or MCP servers         | A general warning in the manager           | None                                  |
| An update marker for each plugin                                        | No. Autoupdate is set for each marketplace | None                                  |
| Codex marketplaces and plugin manifests                                 | No                                         | Out of scope                          |

"Out of scope" refers to the scope decisions in [README.md](README.md).

## What we have that it does not

- Slash commands, agents, and workflows.
- A project scope, and plugin sets that a team can declare in a file and commit.
- Claude's `github`, `url`, and hosted-catalog sources, commit pins, submodules, and private hosts.
- Dependency resolution with version ranges.
- A report of what cannot run, and installs of the supported parts with `--partial`.
- Hook `if:` rules, async hooks, exit code 2 as a block, a `Stop` block that continues the run, and more events.
- `pending`, `apply`, `autoapply`, `reset`, rollback, and a lock across processes.
- JSON and RPC output, tab completion, and model tools for plugin queries.

## What we can learn from it

- **The manager.** It is the fullest terminal manager for Claude plugins in Pi, and its tabs match Claude Code's own.
- **Directory as truth.** A plugin is installed when its directory exists and disabled when a marker file is in it. A user can inspect and repair that with a file manager. We keep records and rebuild them with `reset`, which serves the same need in another way.
- **A stated ceiling.** The vision document names what the project will not build. Ours is spread over decision rows.

## Signals

| Signal                          | Value                                  |
| ------------------------------- | -------------------------------------- |
| First publish                   | 2026-07-18                             |
| Latest publish                  | 0.8.4, 2026-09-06                      |
| npm downloads, 30 days          | 606                                    |
| npm downloads, last 7 days      | 121                                    |
| `@nklisch/pi-enhanced`, 30 days | 511                                    |
| GitHub stars, forks             | 1, 2                                   |
| Open issues                     | 1, from an outside user, with no reply |
| Last commit                     | 2026-09-07                             |

`@nklisch/pi-enhanced` is a harness by the same author that bundles this plugin host, so part of the download count comes with the harness.

## Limits of this review

- Nothing was run. The three hook behaviors above are marked UNVERIFIED for that reason.
- The manager was read in source and was not seen on screen.
- Installs made by v0.4.2 and earlier are not carried over to this design. Their `docs/ARCHITECTURE.md` says: "Old lifecycle state is not migrated".
