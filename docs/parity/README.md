<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->

# Parity with Claude Code

This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.

## States

| State | Meaning |
| --- | --- |
| Open | This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it. |
| Works, with a limit | It works, but not in every case. Each limit has a reason: a gap, a decision, or a requirement that will close it. |
| Not possible today | No public API of Pi or of a companion extension lets the extension carry this or build it. |
| Deferred | The maintainer put this off. It does not count as closed. |
| Declined | The maintainer decided against this. |
| Not applicable | This has no meaning for a plugin on Pi, and the maintainer approved that answer. |
| Works | It works, and the behavioral scenarios of the row run it. |

## Rows in each state

| Area | Open | Works, with a limit | Not possible today | Deferred | Declined | Not applicable | Works |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Agents](agents.md) | 9 | 16 | 0 | 5 | 0 | 12 | 34 |
| [Commands](commands.md) | 2 | 17 | 3 | 12 | 19 | 7 | 16 |
| [Hook events](hook-events.md) | 10 | 16 | 1 | 13 | 0 | 0 | 1 |
| [Hook handlers](hook-handlers.md) | 11 | 18 | 0 | 4 | 0 | 7 | 65 |
| [Hook input of the other events](hook-input-other-events.md) | 39 | 6 | 0 | 46 | 0 | 0 | 6 |
| [Hook input of prompt and stop events](hook-input-prompts.md) | 1 | 3 | 0 | 0 | 0 | 0 | 31 |
| [Hook input](hook-input.md) | 0 | 30 | 0 | 0 | 1 | 1 | 33 |
| [Hook matchers and conditions](hook-matchers.md) | 11 | 14 | 0 | 7 | 1 | 0 | 28 |
| [Hook output](hook-output.md) | 22 | 17 | 1 | 11 | 0 | 3 | 41 |
| [How hooks run](hook-running.md) | 16 | 7 | 0 | 10 | 3 | 1 | 39 |
| [Tool names and notification types in hooks](hook-tool-names.md) | 3 | 6 | 0 | 43 | 2 | 20 | 13 |
| [The plugin manifest](manifest.md) | 9 | 3 | 0 | 0 | 6 | 12 | 30 |
| [Marketplaces](marketplaces.md) | 0 | 16 | 0 | 0 | 2 | 13 | 63 |
| [MCP servers](mcp-servers.md) | 7 | 14 | 0 | 3 | 16 | 1 | 22 |
| [Components and options of a plugin](plugin-components.md) | 6 | 6 | 0 | 0 | 10 | 0 | 27 |
| [Settings and environment variables](settings-and-variables.md) | 38 | 10 | 0 | 1 | 34 | 26 | 9 |
| [Fields of skills and commands](skill-and-command-fields.md) | 3 | 11 | 0 | 0 | 0 | 11 | 41 |
| [Skills](skills.md) | 18 | 10 | 0 | 2 | 2 | 3 | 27 |
| [Workflows](workflows.md) | 30 | 13 | 0 | 0 | 0 | 1 | 14 |
