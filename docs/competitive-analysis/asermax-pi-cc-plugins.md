# Competitive analysis: @asermax/pi-cc-plugins

- **Analysis date:** 2026-12-13.
- **Subject:** repository `asermax/pi-cc-plugins`, commit `abb517a` (v2.0.1, 2026-10-26), npm package `@asermax/pi-cc-plugins`, MIT, one maintainer.
- **Baseline:** `pi-claude-marketplace` v0.24.0, MIT.
- **Depth:** the whole runtime source was read at v1.6.0, and the changes up to v2.0.1 were read in source. One function was run, as noted under "Problems found in its source".
- **Snapshot rule:** every claim describes that one commit. A later release can differ.
- **Market signals:** npm downloads API, 30 days to 2026-12-12. GitHub counts read 2026-12-13.

## Summary

- `@asermax/pi-cc-plugins` is a loader, and it has no install command. The user lists repositories in Pi's `settings.json`, and each session start clones them, converts them, and loads them.
- It loads three kinds of plugin content: skills, agents, and MCP servers. It has no slash commands and no hooks.
- It reads no marketplace. A marketplace repository with forty plugins needs forty entries, one for each subpath.
- It also loads the user's own `~/.claude/skills` and `~/.claude/agents`, and the project's, behind two settings.
- It rewrites skill frontmatter that Pi's strict YAML parser rejects. That rewrite has defects, listed below.

## What it does

| Topic             | Their handling                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Declaration       | A `ccPlugins` array in Pi's `settings.json`. Each entry is a repository reference such as `github:owner/repo#subpath=plugins/a`                                                                  |
| Sources           | GitHub references and git URLs: `https`, `git@`, `ssh://`, and `file://`                                                                                                                         |
| Loading           | Every `session_start` reads the settings, resolves every source, copies every skill to a cache, converts every agent, and registers MCP                                                          |
| Updates           | One flag, `--cc-plugins-update`, fetches and resets every remote source for that run. No versions and no pins                                                                                    |
| Skills            | Copied to `~/.cache/pi-cc-plugins`, with the frontmatter rewritten. Descriptions are cut at 1,024 characters. Symlinked entries are followed                                                     |
| Agents            | Converted and linked into `.pi/agents/` for pi-subagents. `model` and `tools` are not carried over                                                                                               |
| MCP servers       | Registered with Pi's built-in MCP for each session. A server that Pi cannot validate, such as one of type `sse`, is skipped with a warning. Their README tells users to uninstall pi-mcp-adapter |
| `.claude` content | `ccClaudeGlobal` loads `~/.claude/skills` and `~/.claude/agents`. `ccClaudeProject` loads the project's. Both are off by default                                                                 |
| Commands          | None. The whole surface is the flag and three settings keys                                                                                                                                      |
| Output            | Four notifications: a count, a missing dependency, warnings, and errors                                                                                                                          |

`${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` are not substituted in MCP server configs.

## What it has that we do not

| Item                                                         | Claude Code has it | Our tracker  |
| ------------------------------------------------------------ | ------------------ | ------------ |
| The user's own `.claude/skills` and `.claude/agents`, loaded | Not applicable     | Out of scope |

That is the whole list. "Out of scope" refers to the scope decisions in [README.md](README.md).

Two things it does have a counterpart here. Its settings list with a load at each start matches our `claude-plugins.json` with `autoapply`. Its frontmatter rewrite matches our repair of a skill or agent whose frontmatter strict YAML rejects (D-PG7-01).

## What we have that it does not

- Slash commands, hooks, and workflows.
- Marketplaces: a plugin is named, and nobody writes a subpath.
- Versions, commit pins, dependency resolution, and updates for one plugin.
- Install, uninstall, enable, disable, `list`, `info`, and `pending`, which say what is loaded, what failed, and what the next start changes.
- Agents that keep their `model` and `tools`.
- Path containment for every path that a plugin manifest declares, and a lock across processes.
- Plugin variables substituted in MCP server configs.

## Problems found in its source

Each one was read at v1.6.0 and is still present at v2.0.1.

- **The frontmatter rewrite damages valid documents.** It quotes the value of every `key: value` line. `tags: [a, b]` becomes the string `"[a, b]"`, and a mapping on one line becomes a string too. A plain scalar that continues on an indented line becomes YAML that no parser accepts. This was verified by a run of their exported `sanitizeSkillMarkdown` over seven inputs at v1.6.0.
- **The agent cache key leaves out the subpath.** Two entries of one repository with different subpaths share one cache folder, so an agent of one plugin can overwrite an agent of the same name from the other.
- **Two manifest paths can leave the plugin root.** The `mcp` path is checked. The `skills` path and the `agents` path are not, so a manifest can point them outside the plugin.
- **The agent reference count has no lock.** Two sessions that start together can both count one, and the first to exit removes the agents under the other. A session that crashes never counts down.
- **The README describes a check that the code does not make.** It says that agents are skipped when pi-subagents is missing. The code links them in every case.

## What we can learn from it

- **Zero ceremony.** One settings list and nothing to run. Our nearest equivalent is `autoapply`, which is off by default.
- **Rewrite the copy and leave the source.** Their repair works on the cached copy of a skill. Ours does too. Their defects show why a repair must touch one value and leave every other line as it was.

## Signals

| Signal                     | Value             |
| -------------------------- | ----------------- |
| First publish              | 2026-05-10        |
| Latest publish             | 2.0.1, 2026-10-26 |
| npm downloads, 30 days     | 209               |
| npm downloads, last 7 days | 54                |
| GitHub stars, forks        | 1, 1              |
| Source lines without tests | 1,737             |

## Limits of this review

- Two claims are UNVERIFIED: that Pi's module loader resolves their `./x.js` import specifiers to the `./x.ts` files that they ship, and that pi-subagents follows symlinks when it scans `.pi/agents/`. Their agent path depends on the second.
- The extension was not run inside Pi.
