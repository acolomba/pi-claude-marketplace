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
| [Agents](agents.md) | 11 | 16 | 0 | 5 | 0 | 11 | 33 |
| [Commands](commands.md) | 32 | 17 | 3 | 0 | 3 | 7 | 14 |
| [Hook events](hook-events.md) | 13 | 15 | 0 | 13 | 0 | 0 | 0 |
| [Hook handlers](hook-handlers.md) | 25 | 22 | 0 | 4 | 0 | 7 | 47 |
| [Hook input of the other events](hook-input-other-events.md) | 57 | 0 | 0 | 40 | 0 | 0 | 0 |
| [Hook input of prompt and stop events](hook-input-prompts.md) | 8 | 4 | 0 | 0 | 0 | 0 | 23 |
| [Hook input](hook-input.md) | 14 | 27 | 0 | 0 | 1 | 1 | 22 |
| [Hook matchers and conditions](hook-matchers.md) | 12 | 15 | 0 | 7 | 1 | 0 | 26 |
| [Hook output](hook-output.md) | 41 | 25 | 0 | 10 | 0 | 3 | 16 |
| [How hooks run](hook-running.md) | 28 | 6 | 0 | 8 | 3 | 1 | 30 |
| [Tool names and notification types in hooks](hook-tool-names.md) | 3 | 6 | 0 | 43 | 2 | 20 | 13 |
| [The plugin manifest](manifest.md) | 12 | 3 | 0 | 0 | 3 | 12 | 30 |
| [Marketplaces](marketplaces.md) | 11 | 17 | 0 | 0 | 2 | 13 | 51 |
| [MCP servers](mcp-servers.md) | 14 | 13 | 0 | 3 | 10 | 1 | 22 |
| [Components and options of a plugin](plugin-components.md) | 10 | 6 | 0 | 0 | 6 | 0 | 27 |
| [Settings and environment variables](settings-and-variables.md) | 53 | 8 | 0 | 1 | 22 | 26 | 8 |
| [Fields of skills and commands](skill-and-command-fields.md) | 12 | 11 | 0 | 0 | 0 | 11 | 32 |
| [Skills](skills.md) | 21 | 10 | 0 | 2 | 1 | 3 | 25 |
| [Workflows](workflows.md) | 30 | 13 | 0 | 0 | 0 | 1 | 14 |
