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
| [Agents](agents.md) | 41 | 10 | 0 | 4 | 0 | 0 | 21 |
| [Commands](commands.md) | 47 | 17 | 0 | 0 | 1 | 0 | 11 |
| [Hook events](hook-events.md) | 24 | 15 | 0 | 2 | 0 | 0 | 0 |
| [Hook handlers](hook-handlers.md) | 37 | 23 | 0 | 0 | 0 | 0 | 45 |
| [Hook input of the other events](hook-input-other-events.md) | 85 | 0 | 0 | 12 | 0 | 0 | 0 |
| [Hook input of prompt and stop events](hook-input-prompts.md) | 8 | 4 | 0 | 0 | 0 | 0 | 23 |
| [Hook input](hook-input.md) | 15 | 27 | 0 | 0 | 1 | 0 | 22 |
| [Hook matchers and conditions](hook-matchers.md) | 26 | 20 | 0 | 4 | 0 | 0 | 11 |
| [Hook output](hook-output.md) | 54 | 25 | 0 | 0 | 0 | 0 | 16 |
| [How hooks run](hook-running.md) | 39 | 5 | 0 | 2 | 1 | 0 | 29 |
| [Tool names and notification types in hooks](hook-tool-names.md) | 46 | 2 | 0 | 28 | 2 | 0 | 9 |
| [The plugin manifest](manifest.md) | 33 | 5 | 0 | 0 | 2 | 0 | 20 |
| [Marketplaces](marketplaces.md) | 51 | 12 | 0 | 0 | 1 | 0 | 30 |
| [MCP servers](mcp-servers.md) | 33 | 12 | 0 | 1 | 1 | 0 | 15 |
| [Components and options of a plugin](plugin-components.md) | 17 | 18 | 0 | 0 | 5 | 0 | 9 |
| [Settings and environment variables](settings-and-variables.md) | 75 | 6 | 0 | 1 | 16 | 0 | 7 |
| [Fields of skills and commands](skill-and-command-fields.md) | 24 | 12 | 0 | 0 | 0 | 0 | 30 |
| [Skills](skills.md) | 28 | 8 | 0 | 2 | 1 | 0 | 23 |
| [Workflows](workflows.md) | 31 | 13 | 0 | 0 | 0 | 0 | 14 |
