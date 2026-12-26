# Comparative analysis: @magicyh/pi-code

- **Analysis date:** 2026-12-26.
- **Subject:** npm package `@magicyh/pi-code` v2.2.7 (2026-12-24), MIT, repository `MagicYH/pi-code`. It is a fork of `pi-code`, first published on 2026-12-14.
- **Baseline:** `pi-claude-marketplace` `main` at `65620d6b`, after v0.24.0.
- **Method:** we compared the fork's published source with the published source of `pi-code` 1.10.5, file by file, and read the fork's `docs/` folder at `main` on 2026-12-26. Its `extensions/` folder was the same as in the npm package. We ran nothing.
- **Evidence marks:** `[S]` means that we read the claim in source. `[D]` means that we read it in the fork's own documents. `[I]` means that we inferred it.
- **Snapshot rule:** each claim describes v2.2.7. The fork published 14 releases from 2026-12-14 to 2026-12-24, so check the version first.

This report holds only what differs from `pi-code`. Read [pi-code.md](pi-code.md) for the rest.

## Summary

- **For Claude plugins, the fork is `pi-code`.** The code that finds plugins, turns them on or off, loads their hooks, MCP servers, and agents, and runs the five hook handler types is identical. `[S]` The files are `internal/plugins.ts`, `plugins.ts`, `hooks/config.ts`, `hooks/runners.ts`, `hooks/decisions.ts`, `mcp/config.ts`, and `subagent/agents.ts`.
- So the fork opens no new gap in plugin support for us. It has no install, update, or uninstall, as in `pi-code`. `[S]`
- **The fork's main change is its subagent runner.** Each subagent that the model starts runs in the background, takes messages while it works, and keeps its session. `[S]` `[D]`
- The fork does not hold the changes of `pi-code` 1.10.4 and 1.10.5. `[S]`
- Its README tells the user to install one of the two packages, because both register the same tools. `[D]`

## What the fork does that pi-code does not

| Topic                    | The fork                                                                                                                                | This project                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Subagent runs            | `subagent` returns at once. Up to 8 child processes live at the same time, and further launches wait `[D]`                              | What pi-subagents gives                                 |
| Messages to a subagent   | `subagent_message` steers a running child, wakes an idle one, or restores a closed one `[D]`                                            | What pi-subagents gives                                 |
| Subagent sessions        | Kept beside the parent's session for 30 days, and listed again when the session opens `[D]`                                             | What pi-subagents gives                                 |
| `SendMessage` in hooks   | A hook matcher `SendMessage` names the `subagent_message` tool `[S]` (`internal/claude-tool-names.ts`)                                  | Not mapped                                              |
| `SubagentStop` payload   | Carries `agent_transcript_path` for a child that keeps a session `[S]` (`hooks/index.ts`)                                               | Sent too, where the child has a session file (D-RG4-05) |
| `UserPromptSubmit` waits | Shows the prompt above the editor while its hooks run, and names a hook that takes over one second `[S]` (`hooks/prompt-preview.ts`)    | No preview                                              |
| Idle compaction          | Compacts a large session that sits idle in the terminal `[S]` (`idle-compaction.ts`)                                                    | Not a plugin feature                                    |
| Context files            | Removes text that two memory files repeat, and `/context-files` reports it `[D]`                                                        | Not a plugin feature                                    |
| File paths on Pi 1.11    | Hooks get the path as Pi 1.11 reads it, and an `if` rule can name either spelling `[S]` (`internal/tool-target.ts`, `hooks/matcher.ts`) | Hooks get the path as Pi 1.11 uses it (#390)            |

## What the fork gave up

- Chain mode and foreground runs. To run steps in order, the model starts the next subagent after the previous one reports. `[D]`
- The agent field `background` has no effect, because every run is in the background. `[D]`

`agent` hooks and skills with `context: fork` still run through `pi-code`'s old runner, in a child with no kept session. `[D]`

## What it means for a plugin's hooks

In the fork, `SubagentStart` runs each time a subagent's process starts, a restored one included, and `SubagentStop` runs each time a subagent finishes a turn. `[D]` So a plugin whose `SubagentStop` hook counts on one run for each subagent can see several. `[I]`

## Problems

Problems 1 to 9 in [pi-code.md](pi-code.md#problems-found-in-pi-code) were read at `pi-code` 1.10.3. The files that problems 1 to 4 and 6 name are identical in the fork, so those problems hold there too. `[S]` We did not check the others again.

## What we can learn from it

- **A sign that a prompt hook runs.** Pi clears the editor when the user sends a prompt and draws the message only after the `input` handlers end. A slow `UserPromptSubmit` hook makes the prompt look lost. The fork read this as a Pi behavior, and our bridge uses the same event. `[I]` No item.

## What to watch

- Whether the fork merges `pi-code`'s later releases, or moves away from it.
- Any install, download, or marketplace code. That is the step from a reader to a manager.
