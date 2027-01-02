# Claude Code hooks vs Pi extension events

This report is from 2026-06-12, with an update of 2026-12-24. The parity ledger under `docs/parity/` holds the current state.

Status: research note, not a decision. Date: 2026-06-12; amended 2026-07-31 to reconcile the `Stop`/`StopFailure` mapping with shipped behavior (see [issue-103](issue-103-stop-stopfailure-promotion.md)); amended 2026-11-15 to correct the Pi event count and the first-party hook use (see the [2026-11-15 amendment](#amendment-2026-11-15)); amended 2026-12-16 for `SubagentStart` and `SubagentStop`, which run since runtime-gaps (see the [2026-12-16 amendment](#amendment-2026-12-16)); amended 2026-12-19 for `Notification`, which runs for `idle_prompt` since runtime-gaps (see the [2026-12-19 amendment](#amendment-2026-12-19)); amended 2026-12-23 to correct the count of hook events, the note on `user_bash` and the statements about `SessionStart`, `UserPromptExpansion` and `Stop` (see the [2026-12-23 amendment](#amendment-2026-12-23)); amended 2026-12-24 for the children that run in Pi's own process, which run their own hooks now (see the [2026-12-24 amendment](#amendment-2026-12-24)). Authors: research transcript.

## Executive summary

- **Surface comparison.** Claude Code 2.1.357 has 35 hook events. The tables of this note hold the 30 of June 2026 (see the [2026-12-23 amendment](#amendment-2026-12-23)). Pi 1.5.0 and Pi 1.5.2 each have 41 extension events: the installed Pi 1.5.0 declares 41 `on(event)` overloads in `dist/core/extensions/types.d.ts`, counted on 2026-11-15, and the [hooks report](parity-gaps/hooks.md) counted 41 in Pi 1.5.2. The June 2026 count of 31 was for Pi 0.73.x (see the [2026-11-15 amendment](#amendment-2026-11-15)). Both use a string-match scoping primitive (Claude uses a `matcher` field; Pi uses an in-handler branch).
- **Naive 1:1 mapping is misleading.** Direct correspondence: 10 exact, 7 partial, 13 with no Pi analog. The 13 ○ events conflate four different situations -- see [Perfect-fidelity feasibility](#perfect-fidelity-feasibility).
- **What the bridge can actually ship today.** With synthesis inside the bridge plus the **`pi-subagents` soft dep** (a child runs the two subagent events itself, in the background or in Pi's own process, and the main session observes a child that runs no hooks of its own, with the gaps that [`docs/hooks-compatibility.md`](../hooks-compatibility.md#subagent-hooks) names), **16 of 30 events become supportable at perfect or near-perfect fidelity with zero upstream PRs**. Buckets A + B + D cover 14 events directly; `SubagentStart` and `SubagentStop` lift from bucket F to A/B when `pi-subagents` is installed (see [Soft-dep extension event surfaces](#soft-dep-extension-event-surfaces)). Bucket C is empty in this scope -- the events that fit it structurally (Task and Worktree pairs) all failed the "would-anybody-naturally-invoke-this" test.
- **Nine events are blocked on upstream PRs that may or may not happen**, and the project is not committed to sending them: 4 events need pi-coding-agent to expose internal state (`Notification`, `PermissionRequest`, `PermissionDenied`, `MessageDisplay`), of which `Notification` runs for `idle_prompt` since runtime-gaps (see the [2026-12-19 amendment](#amendment-2026-12-19)); 1 event (`TeammateIdle`) needs Pi to add an agent-team primitive; 2 events (`Elicitation`, `ElicitationResult`) are blocked on two specific PRs to `pi-mcp-adapter`; 2 events (`WorktreeCreate`, `WorktreeRemove`) are blocked on a PR to `pi-worktrees` to publish events on `pi.events`. These are **structurally distinct from the pi-subagents pattern**: pi-mcp-adapter and pi-worktrees both need a PR before the bridge can observe anything; installing them today doesn't help.
- **Five events are semantically inapplicable to Pi** and should be silently dropped at install time rather than implemented: `ConfigChange` (matcher values like `user_settings`/`policy_settings` are Claude paths and concepts that don't exist under Pi), `Setup` (Claude's `--init-only` CLI mode has no Pi equivalent), `InstructionsLoaded` (fires for `CLAUDE.md` / `.claude/rules/*.md` -- Pi reads a different context-file set), `TaskCreated` / `TaskCompleted` (Pi has no canonical task primitive -- rpiv-todo and pi-crew represent competing extension takes, and Claude's TaskCreate semantics around sub-task isolation don't cleanly map to either). No upstream PR would change this; the hooks are named for runtime semantics Pi doesn't share.
- **Empirical check against the official Anthropic marketplace.** The June 2026 audit found 5/5 hook-using plugins supportable under the v1.13 scope (4 fully, 1 partially), and it found no first-party plugin that used one of the 14 unsupported events. That is out of date. In the official marketplace that the [hooks report](parity-gaps/hooks.md) parsed on 2026-11-11, `claude-security` uses `PermissionRequest`, which the bridge does not support, and `UserPromptExpansion`, which the bridge supports since D-PG6-18. So one event in first-party use is not supported (see the [2026-11-15 amendment](#amendment-2026-11-15)).
- **The official marketplace uses nine distinct hook events** (hooks report, 2026-11-11): `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, `StopFailure`, `UserPromptExpansion`, `PermissionRequest`. The bridge supports eight of them. The June 2026 audit found five: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`.
- **`Stop` ships with full decision control.** 3 of 5 first-party hook-using plugins hook it. It is dispatched off `agent_before_settle` as a bucket-A event that honors the full `{"decision": "block", "reason": "..."}` JSON contract (exit-2, `continue: false` precedence, the limit of eight continuations). A block continues the same run with a hidden message, so no timing shift remains (D-PG5-01). See [issue-103](issue-103-stop-stopfailure-promotion.md) and [`docs/hooks-compatibility.md`](../hooks-compatibility.md#stop-continuation).
- **New compatibility category -- hook-payload extensions.** The audit surfaced fields like `asyncRewake` on `security-guidance` that change how an existing event behaves without being a new event. The bridge needs an ignore-with-warning policy distinct from event-level blocker handling.

## Amendment 2026-11-15

This amendment corrects two statements of the June 2026 note. The tables and the marketplace audit below stay as dated data.

Pi event count: Pi 1.5.0 and Pi 1.5.2 each have 41 extension events. The installed Pi 1.5.0 declares 41 `on(event)` overloads in `dist/core/extensions/types.d.ts`, counted on 2026-11-15. The [hooks report](parity-gaps/hooks.md) counted 41 overloads in the same file of Pi 1.5.2, read on 2026-11-11. The [events table](#pi-extension-events) lists the 31 events of Pi 0.73.x, the release this note was written against.

First-party hook use: the [hooks report](parity-gaps/hooks.md) parsed the seven `hooks.json` files of the official marketplace, `claude-plugins-official`, on 2026-11-11. They use nine distinct hook events: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, `StopFailure`, `UserPromptExpansion`, and `PermissionRequest`. The last two come from `claude-security`. The bridge admits `UserPromptExpansion` since D-PG6-18 ([`hook-events.ts`](../../extensions/pi-claude-marketplace/domain/components/hook-events.ts)). It does not support `PermissionRequest`, a bucket-E event. So one event in first-party use is not supported. The June 2026 audit of 13 plugins read the marketplace of `anthropics/claude-code` at the commit that the sources table names. It stays below as the state of June 2026.

## Amendment 2026-12-16

`SubagentStart` and `SubagentStop` run since runtime-gaps (D-RG4-01 to D-RG4-05), with pi-subagents 0.89.2 as the soft dep. A background child runs both in its own Pi process, with full effect. A foreground child loads no extension, so the main session observes it from `tool_call`, `tool_execution_update`, and `tool_result`, and start context and a block do not reach it. The cross-mapping now marks the two events ◐. The lanes, the evidence, and the gaps that remain (SAGAP-01 to SAGAP-07) are in [`docs/research/claude-subagent-hooks.md`](claude-subagent-hooks.md) and [`docs/hooks-compatibility.md`](../hooks-compatibility.md#subagent-hooks). The soft-dep audit and the feasibility totals below stay as dated data.

## Amendment 2026-12-19

`Notification` runs for the type `idle_prompt` since runtime-gaps (D-RG9-01 to D-RG9-04). Pi raises no idle event, so the bridge times the idle itself: it starts a clock at `agent_settled` and cancels it on the first key, a submitted line, a new run, or a session shutdown. While a background run of pi-subagents runs, the clock waits. Pi has no source for the other notification types, so their hooks never run. The cross-mapping now marks the event ◐. The evidence is in [`docs/research/claude-idle-notification.md`](claude-idle-notification.md), and the rules are in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#notification). The feasibility totals below stay as dated data: they still list `Notification` in bucket E.

## Amendment 2026-12-23

The table under "Pi events outside the cross-mapping" said that Claude Code has nothing like Pi's `!` line. That was wrong. Claude Code has the same `!` line in its terminal, and it runs no hook for it, so the bridge does not subscribe to `user_bash` (D-RG16-01). Only `!!` is Pi's own. The note is corrected. The evidence is in [`docs/research/claude-typed-shell-lines.md`](claude-typed-shell-lines.md), and the rules are in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#typed-shell-lines).

Claude Code 2.1.357 has 35 hook events, and the tables of this note hold the 30 of June 2026. They lack `PreModelSwitch`, `PostModelSwitch`, `DirectoryAdded`, `Interrupt` and `PreSkillShellCommand`. `PostModelSwitch` runs since runtime-gaps, on Pi's `model_select` event and on a resume (D-RG3-04, D-RG3-05). `PreModelSwitch` and `DirectoryAdded` have no event in Pi. The other two have a section of their own, [Two events outside the scope](#two-events-outside-the-scope).

The statements about `Stop` that still named `agent_settled` and a new turn are corrected: the hook runs before the run settles, and a block continues the same run (D-PG5-01). The rows of `SessionStart` and `UserPromptExpansion` are corrected too.

## Amendment 2026-12-24

A child that pi-subagents runs in Pi's own process runs its own plugin hooks since runtime-gaps, with pi-subagents 0.89.2 (D-FCH-01 to D-FCH-05). The [2026-12-16 amendment](#amendment-2026-12-16) said that such a child loads no extension and that the main session observes it. pi-subagents loads one file of this extension there now, and the main session's hooks run in the child: the three tool events, `StopFailure`, `SubagentStart` with its context, and `SubagentStop` with its block. The main session skips an event only when the child left a mark that it ran the event (D-FCH-04). It still observes a child that runs no hooks of its own, such as a child under a capability ceiling with `denyExtensions`. The summary and the two rows of the cross-mapping are corrected. The list of children is in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#which-children-run-your-hooks), and the evidence is in [`docs/research/claude-subagent-hooks.md`](claude-subagent-hooks.md). The feasibility totals below stay as dated data.

## Purpose

Establish whether the Claude Code plugin hook surface can be bridged to the Pi extension event surface, and at what fidelity. Two authoritative source lists, a cross-mapping table, a feasibility analysis covering both direct and synthesized fidelity, and an empirical audit of the official Anthropic marketplace as a real-world coverage check.

## Authoritative sources

| Use                               | Source                                                                                                            | Fetched    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------- |
| Claude hook taxonomy              | <https://code.claude.com/docs/en/hooks>                                                                           | 2026-06-12 |
| Pi event taxonomy                 | `@earendil-works/pi-coding-agent/docs/extensions.md` (shipped with peer dep, current 0.73.x)                      | 2026-06-12 |
| Official marketplace plugin audit | `anthropics/claude-code` → `.claude-plugin/marketplace.json` at commit `ca9f6045fc90c8244f9e787fb57d54b380f9a27c` | 2026-06-12 |
| Soft-dep extension audit          | `pi-subagents@0.24.3` + `pi-mcp-adapter@2.6.1` (locally installed at `~/.npm-global/lib/node_modules/`)           | 2026-06-13 |

All three are version-sensitive. The Claude list is taken from the rendered docs page; the Pi list is taken from the docs file shipped inside the installed peer-dependency package (which is the authoritative copy at the version this project depends on); the marketplace audit reads each plugin's manifest and hook config at the specified commit and should be re-verified before being load-bearing in a phase decision.

## Scoping primitive

Both systems use a single string-match scoping primitive, but they spell it differently:

| Side   | Mechanism                                                                                          | Scope                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Claude | `matcher` field (regex; meaning varies per event -- tool name, command name, source, reason, etc.) | Global per session. Plugin hooks are not scoped to the plugin's own commands/skills/agents. |
| Pi     | `if (event.toolName === ...)` branch inside the handler                                            | Global per session. No per-event matcher field; the handler is the filter.                  |

Implication for a bridge: the bridge can translate a Claude `matcher` to an in-handler branch at extension load time. No runtime activation tracking is needed because both systems treat hooks as session-global.

## Claude Code hook events

Thirty events as documented.

| #   | Event                 | Matcher                                   | Trigger                                              | Control                                                                | Frequency             |
| --- | --------------------- | ----------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- | --------------------- |
| 1   | `SessionStart`        | yes: `startup`/`resume`/`clear`/`compact` | Session begins or resumes                            | Inject `additionalContext`, `initialUserMessage`, `sessionTitle`, etc. | Per session lifecycle |
| 2   | `Setup`               | yes: `init`/`maintenance`                 | `--init-only` or `--init`/`--maintenance` under `-p` | Inject `additionalContext` only                                        | Once at init          |
| 3   | `UserPromptSubmit`    | no                                        | User submits a prompt                                | Block via exit 2 / `decision: "block"`                                 | Per user message      |
| 4   | `UserPromptExpansion` | yes: command/skill name                   | Slash command expands into a prompt                  | Block                                                                  | Per slash command     |
| 5   | `PreToolUse`          | yes: tool name (regex; `mcp__.*` etc.)    | Before a tool call executes                          | Allow/deny via `permissionDecision`; modify via `updatedInput`         | Per tool call         |
| 6   | `PermissionRequest`   | yes: tool name                            | Permission dialog appears                            | `decision.behavior` (allow/deny); modify via `updatedInput`            | Per permission prompt |
| 7   | `PermissionDenied`    | yes: tool name                            | Tool denied by auto-mode classifier                  | `retry: true` to allow retry                                           | Per denied call       |
| 8   | `PostToolUse`         | yes: tool name                            | Tool succeeded                                       | Block; modify via `updatedToolOutput`                                  | Per successful call   |
| 9   | `PostToolUseFailure`  | yes: tool name                            | Tool failed                                          | Block                                                                  | Per failed call       |
| 10  | `PostToolBatch`       | no                                        | Parallel batch resolved, before next LLM call        | Block agent loop                                                       | Per batch             |
| 11  | `Notification`        | yes: notification type                    | Claude emits a notification                          | None (observation; stderr surfaced to user)                            | Per notification      |
| 12  | `MessageDisplay`      | no                                        | Assistant message text streams                       | Replace displayed text (transcript unchanged)                          | Per assistant message |
| 13  | `SubagentStart`       | yes: agent type                           | Subagent spawned                                     | Inject `additionalContext`                                             | Per spawn             |
| 14  | `SubagentStop`        | yes: agent type                           | Subagent finishes                                    | Block; inject `additionalContext`                                      | Per finish            |
| 15  | `TaskCreated`         | no                                        | `TaskCreate` invoked                                 | Block via exit 2; halt via `continue: false`                           | Per task              |
| 16  | `TaskCompleted`       | no                                        | Task marked complete                                 | Block; halt via `continue: false`                                      | Per task              |
| 17  | `Stop`                | no                                        | Claude finishes responding                           | Block (keep going); inject `additionalContext` as feedback             | Per turn              |
| 18  | `StopFailure`         | yes: error type                           | Turn ended by API error                              | None                                                                   | Per API error         |
| 19  | `TeammateIdle`        | no                                        | Teammate about to go idle                            | Block via exit 2 or `continue: false`                                  | Per idle              |
| 20  | `InstructionsLoaded`  | yes: load reason                          | CLAUDE.md / `.claude/rules/*.md` loaded              | None                                                                   | Per file load         |
| 21  | `ConfigChange`        | yes: config source                        | Settings file changed during session                 | Block (except `policy_settings`)                                       | Per FS change         |
| 22  | `CwdChanged`          | no                                        | Working directory changed                            | None                                                                   | Per cwd change        |
| 23  | `FileChanged`         | yes: filename patterns                    | Watched file changed on disk                         | None                                                                   | Per change            |
| 24  | `WorktreeCreate`      | no                                        | Worktree being created                               | Fail creation via non-zero exit; return path                           | Per creation          |
| 25  | `WorktreeRemove`      | no                                        | Worktree being removed                               | None                                                                   | Per removal           |
| 26  | `PreCompact`          | yes: `manual`/`auto`                      | Before context compaction                            | Block                                                                  | Per compaction        |
| 27  | `PostCompact`         | yes: `manual`/`auto`                      | After context compaction                             | None                                                                   | Per compaction        |
| 28  | `Elicitation`         | yes: MCP server name                      | MCP server asks user for input                       | Deny; supply `action` + `content`                                      | Per elicitation       |
| 29  | `ElicitationResult`   | yes: MCP server name                      | User responded, before sending back to MCP           | Override `action`                                                      | Per result            |
| 30  | `SessionEnd`          | yes: end reason                           | Session terminates                                   | None                                                                   | Per session end       |

## Pi extension events

Thirty-one events as documented in `extensions.md` (lifecycle overview plus the per-event sections). The table lists the events of Pi 0.73.x, the release this note was written against. Pi 1.5.0 and Pi 1.5.2 have 41 (see the [2026-11-15 amendment](#amendment-2026-11-15)). Plus four producer-only return fields surfaced through `session_start` (`watchPaths`, `reloadSkills`, `initialUserMessage`, etc.) that are not events but matter for the comparison.

| #   | Event                     | Trigger                                                                                    | Control                                                                                 |
| --- | ------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| 1   | `project_trust`           | Before deciding to trust a project's dynamic configs                                       | `{ trusted: "yes" \| "no" \| "undecided", remember? }`                                  |
| 2   | `resources_discover`      | After `session_start`, on startup or `/reload`                                             | Contribute `skillPaths`, `promptPaths`, `themePaths`                                    |
| 3   | `session_start`           | Session started, loaded, or reloaded                                                       | Observation; `event.reason` discriminates `startup`/`reload`/`new`/`resume`/`fork`      |
| 4   | `session_before_switch`   | Before `/new` or `/resume`                                                                 | `{ cancel: true }`                                                                      |
| 5   | `session_before_fork`     | Before `/fork` or `/clone`                                                                 | `{ cancel: true }` or `{ skipConversationRestore: true }`                               |
| 6   | `session_before_compact`  | Before compaction                                                                          | `{ cancel: true }` or `{ compaction: { summary, firstKeptEntryId, tokensBefore } }`     |
| 7   | `session_compact`         | After compaction completes                                                                 | Observation                                                                             |
| 8   | `session_before_tree`     | Before `/tree` navigation                                                                  | `{ cancel: true }` or `{ summary: { summary, details } }`                               |
| 9   | `session_tree`            | After tree navigation                                                                      | Observation                                                                             |
| 10  | `session_shutdown`        | Before extension runtime is torn down                                                      | Cleanup; can return shutdown options                                                    |
| 11  | `before_agent_start`      | User prompt received, before agent loop                                                    | Inject persistent `message`; modify `systemPrompt`                                      |
| 12  | `agent_start`             | Agent loop begins                                                                          | Observation                                                                             |
| 13  | `agent_end`               | Agent loop ends                                                                            | Observation                                                                             |
| 14  | `turn_start`              | Each turn (one LLM response + tool calls)                                                  | Observation                                                                             |
| 15  | `turn_end`                | Turn ends                                                                                  | Observation                                                                             |
| 16  | `message_start`           | User/assistant/toolResult message begins                                                   | Observation                                                                             |
| 17  | `message_update`          | Assistant streaming token deltas                                                           | Observation                                                                             |
| 18  | `message_end`             | Message finalized                                                                          | Replace finalized message via `{ message }` (must keep `role`)                          |
| 19  | `tool_execution_start`    | Before tool runs (lifecycle, in assistant source order)                                    | Observation                                                                             |
| 20  | `tool_execution_update`   | Tool emits partial output                                                                  | Observation                                                                             |
| 21  | `tool_execution_end`      | Tool finalized                                                                             | Observation                                                                             |
| 22  | `context`                 | Before each LLM call                                                                       | Replace `messages` (deep copy provided)                                                 |
| 23  | `before_provider_request` | Provider payload built, before HTTP request                                                | Return replacement payload (e.g. modify temperature, system instructions)               |
| 24  | `after_provider_response` | HTTP response received, before stream consumed                                             | Inspect `status` + `headers`                                                            |
| 25  | `model_select`            | Model changed via `/model` or `Ctrl+P`                                                     | Observation; `source` is `set`/`cycle`; Pi declares `restore` but never emits it        |
| 26  | `thinking_level_select`   | Thinking level changed                                                                     | Observation                                                                             |
| 27  | `tool_call`               | After `tool_execution_start`, before tool executes                                         | Mutate `event.input` in place; `{ block: true, reason? }`                               |
| 28  | `tool_result`             | After tool finishes, before result message events                                          | Return partial patch `{ content?, details?, isError? }`; handlers chain like middleware |
| 29  | `user_bash`               | User executes `!` or `!!`                                                                  | Provide custom `operations`, or return `result` directly                                |
| 30  | `input`                   | User input received, after extension commands but before expansion                         | `{ action: "continue" \| "transform" \| "handled", text?, images? }`; transforms chain  |
| 31  | `agent_settled`           | Agent run fully settled -- no automatic retry, compaction, or queued continuation will run | Observation (carries no payload)                                                        |

## Cross-mapping: Claude → Pi

Color key: ● exact · ◐ partial · ○ none.

| Claude event          | Pi equivalent                                                                                                                         | Fidelity | Adaptation notes                                                                                                                                                                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SessionStart`        | `session_start`                                                                                                                       | ●        | Both have `reason` discriminator. Pi has no `clear`/`compact` reason. `additionalContext` injection has no return-shape equivalent, so the bridge sends the context as one hidden message when the hooks finish (HKRL-03).                                                                                                                         |
| `Setup`               | --                                                                                                                                    | ○        | No `--init-only` mode in Pi. **Bucket H** (semantically inapplicable, silently dropped). No upstream PR planned.                                                                                                                                                                                                                                   |
| `UserPromptSubmit`    | `input`                                                                                                                               | ●+       | Pi is strictly stronger: `continue`/`transform`/`handled`. Block maps to `{ action: "handled" }`.                                                                                                                                                                                                                                                  |
| `UserPromptExpansion` | `input` (filter by `startsWith("/")`)                                                                                                 | ◐        | Pi's `input` fires **before** skill/template expansion. The bridge knows the names of the installed skills and commands, so the event runs (D-PG6-18).                                                                                                                                                                                             |
| `PreToolUse`          | `tool_call`                                                                                                                           | ●        | Both block; both modify input. Pi mutates `event.input` in place; bridge writes parsed `updatedInput` back onto it.                                                                                                                                                                                                                                |
| `PermissionRequest`   | --                                                                                                                                    | ○        | No permission-dialog event in Pi.                                                                                                                                                                                                                                                                                                                  |
| `PermissionDenied`    | --                                                                                                                                    | ○        | No auto-mode classifier in Pi.                                                                                                                                                                                                                                                                                                                     |
| `PostToolUse`         | `tool_result` (filter `!event.isError`)                                                                                               | ●        | Direct mapping; result modification supported on both sides.                                                                                                                                                                                                                                                                                       |
| `PostToolUseFailure`  | `tool_result` (filter `event.isError`)                                                                                                | ●        | Same event, different branch.                                                                                                                                                                                                                                                                                                                      |
| `PostToolBatch`       | `turn_end`                                                                                                                            | ◐        | Pi's turn is "one LLM response + its tools"; Claude's batch is the parallel-call group. Close, not identical.                                                                                                                                                                                                                                      |
| `Notification`        | `agent_settled`, then the bridge's own clock                                                                                          | ◐        | Runs for `idle_prompt` only since runtime-gaps, 60 seconds after a run ends in Pi's terminal (D-RG9-01 to D-RG9-04). Pi has no source for the other notification types.                                                                                                                                                                            |
| `MessageDisplay`      | `message_update` / `message_end`                                                                                                      | ◐        | Pi can replace finalized message via `message_end`, but display-only replacement (transcript unchanged) is not supported.                                                                                                                                                                                                                          |
| `SubagentStart`       | pi-subagents: the child's first run start; `tool_execution_update` for a child that the main session observes                         | ◐        | Runs since runtime-gaps through the `pi-subagents` soft dep. A background child runs it with full effect, and so does a child in Pi's own process. When the main session observes a child, the context does not reach that child (D-RG4-04, D-FCH-04).                                                                                             |
| `SubagentStop`        | pi-subagents: the child's `agent_before_settle`; `tool_execution_update` and `tool_result` for a child that the main session observes | ◐        | Runs since runtime-gaps through the `pi-subagents` soft dep. A background child runs it with full effect, and so does a child in Pi's own process. When the main session observes a child, a block does not keep that child running (D-RG4-04, D-FCH-04). pi-subagents ends a child after one second, so a longer hook loses its block (SAGAP-10). |
| `TaskCreated`         | --                                                                                                                                    | ○        | No canonical Pi task primitive. **Bucket H** (semantically inapplicable, silently dropped). rpiv-todo and pi-crew are competing extension takes; Claude's TaskCreate semantics don't map.                                                                                                                                                          |
| `TaskCompleted`       | --                                                                                                                                    | ○        | Same. **Bucket H** (semantically inapplicable, silently dropped).                                                                                                                                                                                                                                                                                  |
| `Stop`                | `agent_before_settle`                                                                                                                 | ●        | Dispatched off `agent_before_settle` with full decision control: a block continues the same run with a hidden message, exit-2, `continue: false` precedence, and the limit of eight continuations. No timing shift remains: a run that a Stop hook blocks settles once (D-PG5-01). See [issue-103](issue-103-stop-stopfailure-promotion.md).       |
| `StopFailure`         | `agent_settled` (`stopReason` gate)                                                                                                   | ●        | `error`/`length` endings surface as the final assistant message's `stopReason`; the error type is classified from `errorMessage` into the closed 10-value vocabulary. Observation-only (no decision control). See [issue-103](issue-103-stop-stopfailure-promotion.md).                                                                            |
| `TeammateIdle`        | --                                                                                                                                    | ○        | No agent-team concept in Pi.                                                                                                                                                                                                                                                                                                                       |
| `InstructionsLoaded`  | --                                                                                                                                    | ○        | Pi reads `AGENTS.md` and a different context-file model; matcher values like `nested_traversal` / `path_glob_match` are Claude-specific. **Bucket H** (semantically inapplicable, silently dropped).                                                                                                                                               |
| `ConfigChange`        | --                                                                                                                                    | ○        | Matcher values (`user_settings`, `policy_settings`, etc.) are Claude paths and concepts that don't exist under Pi. **Bucket H** (semantically inapplicable, silently dropped).                                                                                                                                                                     |
| `CwdChanged`          | --                                                                                                                                    | ○        |                                                                                                                                                                                                                                                                                                                                                    |
| `FileChanged`         | `session_start` return field `watchPaths` (producer)                                                                                  | ◐        | Pi can *request* file watches via `session_start` return; there's no consumer-side event when the watched file changes.                                                                                                                                                                                                                            |
| `WorktreeCreate`      | --                                                                                                                                    | ○        | **Bucket G** (soft-dep PR required). Conditional on `pi-worktrees` soft dep + a small upstream PR to publish on `pi.events`. The bridge does NOT ship its own worktree commands (would be circular).                                                                                                                                               |
| `WorktreeRemove`      | --                                                                                                                                    | ○        | **Bucket G** (soft-dep PR required). Same as `WorktreeCreate`.                                                                                                                                                                                                                                                                                     |
| `PreCompact`          | `session_before_compact`                                                                                                              | ●        | Both can cancel and provide a custom summary.                                                                                                                                                                                                                                                                                                      |
| `PostCompact`         | `session_compact`                                                                                                                     | ●        |                                                                                                                                                                                                                                                                                                                                                    |
| `Elicitation`         | --                                                                                                                                    | ○        | No MCP elicitation hook in Pi.                                                                                                                                                                                                                                                                                                                     |
| `ElicitationResult`   | --                                                                                                                                    | ○        | Same.                                                                                                                                                                                                                                                                                                                                              |
| `SessionEnd`          | `session_shutdown`                                                                                                                    | ●        | Both have `reason`.                                                                                                                                                                                                                                                                                                                                |

## Summary by fidelity (naive 1:1 view)

This is the naive view -- what maps directly without any synthesis work inside the bridge. The [Perfect-fidelity feasibility](#perfect-fidelity-feasibility) section below reclassifies these by what it would actually take to ship them.

| Bucket                           | Count | Claude events                                                                                                                                                                                      |
| -------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ● Exact or near-exact mapping    | 10    | SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PreCompact, PostCompact, SessionEnd, Stop, StopFailure                                                                |
| ◐ Partial / lossy mapping        | 7     | UserPromptExpansion, PostToolBatch, MessageDisplay, FileChanged, SubagentStart, SubagentStop, Notification                                                                                         |
| ○ No mapping (drop with warning) | 13    | Setup, PermissionRequest, PermissionDenied, TaskCreated, TaskCompleted, TeammateIdle, InstructionsLoaded, ConfigChange, CwdChanged, WorktreeCreate, WorktreeRemove, Elicitation, ElicitationResult |

Note: earlier drafts split `Stop` across the ● and ◐ rows because the two plugin-author intents Claude wraps in the same event -- "observe that the agent stopped" and "veto the stop and feed back into the conversation" -- looked separable, with only the observe half mapping to the then-current `agent_end`. Both intents now ship: `Stop` is dispatched off `agent_before_settle`, before the run settles, with full block-to-continue decision control (D-PG5-01), so it sits in the ● row (see [issue-103](issue-103-stop-stopfailure-promotion.md)). `StopFailure` -- earlier grouped in the ◐ row as an `after_provider_response` synthesis -- now ships off `agent_settled`, classifying error/length endings from the settle-time `stopReason`, so it joins the ● row alongside `Stop`.

## Pi events outside the cross-mapping

These Pi events are not in the cross-mapping above. All but `model_select` have no equivalent in Claude Code's hook system, and they are out of scope for the bridge unless we want to expose them through a Pi-native extension to Claude plugin authors. The bridge runs `PostModelSwitch` on `model_select`.

| Pi event                  | Its Claude analog, or why it has none                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project_trust`           | Claude has a trust dialog but no hook to intercept the trust decision.                                                                                                            |
| `resources_discover`      | Claude plugins declare components statically; there's no runtime path-contribution event.                                                                                         |
| `before_agent_start`      | Claude has no per-turn system-prompt mutation hook (closest is `SessionStart` global injection).                                                                                  |
| `turn_start`              | No analog -- Claude's `PreToolUse` is the only per-turn pre-LLM hook surface.                                                                                                     |
| `context`                 | No analog -- Claude doesn't expose message-history mutation to plugins.                                                                                                           |
| `before_provider_request` | No analog -- Claude controls the provider payload internally.                                                                                                                     |
| `after_provider_response` | No analog -- Claude controls the provider transport internally. (`StopFailure` classifies error endings from the settle-time `stopReason` / `errorMessage`, not from this event.) |
| `message_start`           | No analog.                                                                                                                                                                        |
| `message_update`          | No analog -- Claude's `MessageDisplay` is end-of-stream-ish, not delta.                                                                                                           |
| `tool_execution_*`        | No analog -- Claude's `PreToolUse`/`PostToolUse` is the only tool-call hook pair.                                                                                                 |
| `model_select`            | `PostModelSwitch` runs on it: Pi's `set` source maps to `command` (`sdk` in RPC mode), `cycle` to `picker`, and `restore` runs nothing (D-RG3-04).                                |
| `thinking_level_select`   | No analog.                                                                                                                                                                        |
| `user_bash`               | No hook. Claude Code has the same `!` line and runs no hook for it, so the bridge does not subscribe (D-RG16-01). Only `!!` is Pi's own.                                          |
| `session_before_switch`   | Closest is `SessionEnd` with `clear`/`resume` reason, but Pi's variant is cancelable.                                                                                             |
| `session_before_fork`     | No analog.                                                                                                                                                                        |
| `session_before_tree`     | Pi has tree navigation; Claude does not.                                                                                                                                          |

## Two events outside the scope

Claude Code added `PreSkillShellCommand` in 2.1.332 and `Interrupt` in 2.1.335. At the time of these probes, the bridge reported both events as `{unsupported hooks}` (D-CF5-19). For current support, see [Embedded shell commands](../hooks-compatibility.md#embedded-shell-commands) and [Interrupt](../hooks-compatibility.md#interrupt). This section records what each event does. No draft for a change in Pi follows from either (D-RG17-04).

`[probe]` marks a run of Claude Code 2.1.357 on 2026-12-23. `[docs]` marks Claude Code's [hooks page](https://code.claude.com/docs/en/hooks), read on the same day. Each run had its own network namespace with loopback only, a temporary home and a stub model, and it used `claude -p` with streamed JSON input. No run used the interactive terminal.

### `Interrupt`

`[docs]` The event runs when an interrupt ends the turn of the main conversation. It does not run while Claude Code exits, or when the user sends queued messages with `Ctrl+Enter`.

`[probe]` It ran for an interrupt request during a slow Bash call, during a slow answer of the model, and during a Bash call of a foreground subagent. In the last case it ran once, for the main turn. It did not run when no turn was open, or when a `PreToolUse` hook ended the turn with `continue: false`. `Stop`, `StopFailure` and `PostToolUseFailure` did not run for the interrupted turn.

The matcher tests the field `source`, which is `user`, `session` or `system` `[docs]`. For a `user` interrupt, no matcher, `*`, `user`, `user|system` and `us.*` ran. `session`, `system`, `stop` and `Bash` did not. `[probe]`

The input has the common fields and these `[docs]`:

| Field    | Values                                         |
| -------- | ---------------------------------------------- |
| `source` | `user`, `session`, `system`                    |
| `reason` | `stop`, `permission_denied`, `rewind`, `other` |
| `via`    | `terminal` or `client`, and it can be absent   |

`[probe]` An interrupt request gave this input. A `PermissionRequest` hook that denied with `"interrupt": true` gave the source `system`, the reason `permission_denied` and no `via`.

```json
{
  "session_id": "<id>",
  "transcript_path": "<config>/projects/<project>/<id>.jsonl",
  "cwd": "<project>",
  "prompt_id": "<id>",
  "permission_mode": "default",
  "effort": { "level": "high" },
  "model": "claude-opus-4-6",
  "context_window": { "context_window_size": 200000 },
  "hook_event_name": "Interrupt",
  "source": "user",
  "reason": "stop",
  "via": "client"
}
```

The event takes the handler types `command`, `http` and `mcp_tool` `[docs]`, and all three ran. A `prompt` hook and an `agent` hook did not run, made no model request and left no line in the debug log. `[probe]`

The hook only observes. Its output is ignored, except `terminalSequence` `[docs]`. In the runs, `systemMessage`, `decision: "block"`, `continue: false`, plain text, exit 1, exit 2, and exit 1 with `onFailure: "block"` changed nothing: no text reached the model or the output stream, and the next turn ran. An answer with `hookSpecificOutput` for this event is refused in the debug log. `[probe]`

The default timeout is 30 seconds `[docs]`, and a hook of 60 seconds was stopped after 30.05 seconds `[probe]`. The next prompt does not wait for the hook: with a hook of 8 seconds, the next model request went out about 8 seconds before the hook ended `[probe]`. `async` and `asyncRewake` are ignored `[docs]`, and an `asyncRewake` hook that exited with 2 woke nobody `[probe]`. The option `--include-hook-events` reports nothing for this event `[probe]`.

These points were not verified:

- the keys `Esc` and `Ctrl+C`
- the source `session`, the reasons `rewind` and `other`, and `via` with the value `terminal`
- `terminalSequence`
- an interrupt while Claude Code exits

Pi has no event of this name. When the user stops a run, its last assistant message ends as aborted, and that message could stand for the source `user`. No signal was found for the sources `session` and `system`.

### `PreSkillShellCommand`

`[docs]` A skill or command can hold `!` commands, inline or in a fenced block. Claude Code runs them before the model reads the text. This event runs once for each such command, after the permission check and before any of them runs.

`[probe]` Three commands gave three hook runs. `PreToolUse` and `PostToolUse` did not run for them. When one command failed the permission check, the whole start failed, and the hook still ran for the other two.

`[probe]` A hook of one plugin ran for the skills and commands of that plugin, of another plugin and of the project, and also for a `context: fork` skill. It ran for a typed start, for a start through the Skill tool, and for a skill that an agent preloads. A hook in the skill's own frontmatter did not run on the first load of the skill, and ran on the second.

The matcher tests the name of the tool, `Bash` or `PowerShell` `[docs]`. No matcher, an empty one, `*`, `Bash` and `Bash|PowerShell` ran. `PowerShell`, `echo`, `.*INJ.*`, `sh1` and `p1:sh1` did not, so the matcher tests neither the command nor the skill. The field `if` tests the command: `Bash(echo *)` ran, and `Bash(ls *)` did not. `[probe]`

`[probe]` The input has the common fields and these. In the preload of a subagent, `agent_id` and `agent_type` come too.

```json
{
  "hook_event_name": "PreSkillShellCommand",
  "tool_name": "Bash",
  "tool_input": { "command": "echo INJ-P1SK-A" },
  "tool_use_id": "<id>:inner:preamble-1",
  "command_name": "p1:sh1",
  "command_source": "plugin",
  "invoked_by": "user"
}
```

`[probe]` `command_source` was `projectSettings` for a project skill. `invoked_by` was `user` for a typed start, `claude` for the Skill tool and `other` for a preload. For a call of the Skill tool, `tool_use_id` is the id of that call with `:preamble-<n>` after it. The arguments that the user typed are already filled in.

The event takes the handler types `command`, `http` and `mcp_tool` `[docs]`. `command` and `mcp_tool` ran `[probe]`.

`[probe]` This is what each answer did. The skill had other commands too, and those ran in every case except `continue: false`.

| Answer                                                                     | Command   | What the model reads in its place                                                                                                     |
| -------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| exit 0, plain text, `permissionDecision: "allow"` or `decision: "approve"` | runs      | its output                                                                                                                            |
| `additionalContext`                                                        | runs      | its output, and the context is lost                                                                                                   |
| `systemMessage`                                                            | runs      | its output, and the user sees `PreSkillShellCommand:Bash says: <text>`                                                                |
| exit 2                                                                     | blocked   | `[not run: blocked by hook: <stderr> This hook comes from the p1@inline plugin.]`                                                     |
| `permissionDecision: "deny"` or `decision: "block"`                        | blocked   | `[not run: blocked by hook: <reason>]`                                                                                                |
| `"ask"` or `"defer"`                                                       | blocked   | the same; for `defer` the reason is `the hook asked for approval, which a skill can't wait for`                                       |
| `updatedInput`, also with `"allow"`                                        | blocked   | `[not run: blocked by hook: the hook changed the command, which isn't supported here]`                                                |
| `continue: false`                                                          | none runs | nothing: the turn ends with `Operation stopped by hook: <stopReason>`                                                                 |
| exit 1, or a timeout                                                       | runs      | its output, and the user sees `Ran anyway in /p1:sh1: <command> (hook failed: <stderr>)` or `(hook timed out)`                        |
| exit 1 or a timeout, with `onFailure: "block"`                             | blocked   | `[not run: blocked by hook: [<hook>]: failed; blocking because onFailure is "block" <stderr>]`, or `timed out;` in place of `failed;` |
| a `prompt` or `agent` hook                                                 | blocked   | `[not run: blocked by hook: prompt and agent hooks don't run on PreSkillShellCommand]`                                                |
| `async: true` with exit 2                                                  | runs      | its output, and a later note says that the hook "didn't block anything"                                                               |

For a blocked command, the user also sees `Not run in /p1:sh1: <command> (blocked by hook: <reason>)`. So a hook can block a command, but it cannot change one and it cannot add context.

`[docs]` The hooks page names no default timeout for this event, so the general 600 seconds apply.

These points were not verified:

- an `http` hook
- auto mode and `bypassPermissions`
- PowerShell
- the 600 seconds

This extension runs the `!` commands of a plugin's skills and commands itself ([`prompt-shell.ts`](../../extensions/pi-claude-marketplace/platform/prompt-shell.ts), D-CF1-02). So nothing is missing in Pi, and the event is work that nobody built.

## Perfect-fidelity feasibility

The naive table above marks 13 events ○ ("no mapping") because they have no direct equivalent in Pi's documented event surface. But ○ conflates four distinct situations: events whose semantics the bridge can **synthesize** from primitives Pi already gives extensions; events the bridge can make fire by **shipping the underlying feature itself**; events that need Pi to **expose** something it already has internally; and events that require Pi to **add a feature** it doesn't have yet.

Reclassifying all 30 Claude events by what perfect fidelity would actually take:

| Approach                                                   | Count | Pi changes required | Claude events                                                                                                                       |
| ---------------------------------------------------------- | ----- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **A. Direct 1:1 mapping**                                  | 10    | none                | SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PreCompact, PostCompact, SessionEnd, Stop, StopFailure |
| **B. Synthesize from Pi primitives -- stable**             | 1     | none                | FileChanged                                                                                                                         |
| **C. Bridge ships the underlying feature**                 | 0     | none                | (empty in v1.13 scope -- all candidates moved to G or H by the "would-anybody-naturally-invoke-this" filter)                        |
| **D. Synthesize -- lossy or future-fragile**               | 3     | none                | CwdChanged, PostToolBatch, UserPromptExpansion                                                                                      |
| **E. Pi runtime exposure required** -- upstream-fixable    | 4     | needed              | Notification, PermissionRequest, PermissionDenied, MessageDisplay (display-only semantic)                                           |
| **F. Pi feature addition required** -- upstream-fixable    | 1     | needed              | TeammateIdle                                                                                                                        |
| **G. Soft-dep extension PRs required** -- upstream-fixable | 4     | needed              | Elicitation, ElicitationResult (pi-mcp-adapter PRs); WorktreeCreate, WorktreeRemove (pi-worktrees PR)                               |
| **H. Semantically inapplicable to Pi** -- silently dropped | 5     | n/a                 | ConfigChange, Setup, InstructionsLoaded, TaskCreated, TaskCompleted                                                                 |

**Totals (after the soft-dep audit moved `SubagentStart` / `SubagentStop` from F to A/B-conditional; after `WorktreeCreate` / `WorktreeRemove` moved from C to G; and after `TaskCreated` / `TaskCompleted` moved from C to H):**

- **14 events shippable today via direct map or synthesis** (A + B + D), plus **2 more conditional on `pi-subagents` being installed** (the soft-dep entries from `SubagentStart` and `SubagentStop`) → **16 supported in v1.13**.
- **9 events are upstream-fixable** blockers (E + F + G): 4 need `pi-coding-agent` runtime exposures, 1 needs a new Pi agent-team primitive, 2 need specific `pi-mcp-adapter` PRs, 2 need a `pi-worktrees` PR.
- **5 events are semantically inapplicable** (H): no upstream PR would unlock them because Pi doesn't share the runtime concept they're named for. Silently dropped at install time with a one-line debug log; no per-hook warning at install (would be noise).
- **Bucket C ends up empty.** The framework still describes a real category (events that fire from a bridge-shipped feature), but no v1.13 event passes the "would-anybody-naturally-invoke-this" filter: worktrees need a soft-dep with an upstream PR (bucket G); tasks have no canonical Pi concept (bucket H). Bucket C remains a valid category for future events that might land there.

### How each bucket B/C/D synthesizes

The B/D divide is defined by **future-stability**: bucket B is reserved for syntheses that cannot be broken by future Pi runtime additions; bucket D covers syntheses that work under current Pi assumptions but could quietly drift if Pi grows new tools, transform stages, or execution patterns. This makes "bucket B" mean something stronger than "bucket D" -- a reader can trust B without revisiting it as Pi evolves.

**B -- Synthesize from Pi primitives (stable):**

| Claude event  | Synthesis approach                                                                                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FileChanged` | Bridge sets up `fs.watch` for each matcher pattern in the plugin's FileChanged hook config. Pi's `session_start` return field `watchPaths` is producer-only; bridge owns the watch. |

`fs.watch` semantics are runtime-agnostic; the synthesis is structurally complete and won't break as Pi adds new tools or features.

**C -- Bridge ships the underlying feature (empty in v1.13):**

No events land here in the v1.13 scope. The structural candidates (`TaskCreated` / `TaskCompleted` and `WorktreeCreate` / `WorktreeRemove`) all failed the "would-anybody-naturally-invoke-this" filter:

- Worktree pair → bucket G (use `pi-worktrees` as the soft dep + upstream PR to publish events, instead of the bridge shipping circular `/worktree create` commands nobody would invoke).
- Task pair → bucket H (Pi has no canonical task primitive -- rpiv-todo and pi-crew represent competing extension takes; Claude's TaskCreate semantics don't map to either).

Bucket C remains a valid theoretical category for future events that might land there.

**D -- Synthesize, lossy or future-fragile:**

| Claude event               | Synthesis approach                                                                                                                                                                                                                                                                                                                                                                                               | Loss mode                                                                                                                                                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CwdChanged`               | Watch `tool_result` for `bash` tool calls matching `cd` patterns; compare resulting `ctx.cwd` against last known. Today bash is the only cwd-changing tool in Pi.                                                                                                                                                                                                                                                | **Future-fragile + parse-fragile.** False negatives if Pi grows non-bash cwd-changing tools (silent miss). Also fails for `cd` chained in compound shell commands the bridge doesn't parse. Plugin author would see hooks silently not firing for some cwd changes. |
| `PostToolBatch`            | Count `tool_execution_end` events against the assistant message's tool-call count; fire when the count is reached and before the next LLM call (catch with `turn_start` or `before_provider_request`). Fire from `turn_end` as a safety net.                                                                                                                                                                     | **Timing approximate + future-fragile.** Races if a tool errors out before emitting `tool_execution_end` (the count never reaches expected; safety-net fire covers it). Future parallel-execution patterns could break the count.                                   |
| `UserPromptExpansion`      | Capture `input` event's `text` field; compare against `before_agent_start.prompt`; if they differ AND `input.text` started with `/`, an expansion happened. Fire the synthesized event between the two.                                                                                                                                                                                                          | **False positive + future-fragile.** Fires for ANY prompt rewrite (e.g., another extension's `input` transform), not just slash-command expansion. Future input-transform stages could mask real expansions.                                                        |
| `Stop` (block-to-continue) | **Promoted to bucket A -- shipped, not synthesized.** Dispatched off `agent_before_settle`: a `{"decision": "block", "reason": ...}` (or exit-2) continues the same run with one hidden message that holds the reason (D-PG5-01). `continue: false` takes precedence, and an 8-block cap bounds the loop. See [issue-103](issue-103-stop-stopfailure-promotion.md).                                              | **None.** A run that a hook blocks settles once, as upstream keeps the turn open.                                                                                                                                                                                   |
| `StopFailure`              | **Promoted to bucket A -- shipped, not synthesized.** Dispatched off `agent_settled`, gated on the final assistant message's `stopReason` (`error`/`length`); the error type is classified from `errorMessage` into the closed 10-value vocabulary (`length` → `max_output_tokens`), not from `after_provider_response` HTTP status. Observation-only. See [issue-103](issue-103-stop-stopfailure-promotion.md). | **None.** No decision control to lose; the `stopReason` contract is a documented provider protocol, not a fragile synthesis.                                                                                                                                        |

### Upstream-fixable blockers

Each event in buckets E, F, and G needs a change somewhere upstream (`pi-coding-agent`, `pi-mcp-adapter`, or a new Pi product feature). The bridge cannot close these gaps by being cleverer.

**E -- Pi runtime exposure required (4):**

| Claude event        | What Pi has today                                   | What's missing                                                                                 | Likely Pi change                                                                                                                            | Size                                                                                                            |
| ------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Notification`      | `ctx.ui.notify(message, severity)` -- producer-only | No subscriber event when any extension or built-in calls notify                                | Expose the UI notification bus as `pi.on("notification", ...)` with `{ message, severity, source }` payload                                 | Small if Pi already has an internal event bus for notifications; medium if it's direct calls today              |
| `PermissionRequest` | Permission dialog flow exists internally            | No event hook when the dialog is about to show                                                 | Emit `permission_request` before showing the dialog; return shape mirrors `tool_call` block/allow                                           | Medium -- needs a contract for what extensions can do (replace the dialog? override the decision? pre-empt it?) |
| `PermissionDenied`  | No auto-mode classifier (Claude-specific concept)   | The event itself, and the classifier behind it                                                 | Either add an auto-classifier surface, or redefine the hook to fire on any tool block (already inferrable from `tool_call` returning block) | Medium -- scope decision needed                                                                                 |
| `MessageDisplay`    | `message_end` can replace the finalized message     | A render-time hook in the TUI that can change *displayed* text without altering the transcript | Add a `message_render` hook in the `pi-tui` message renderer that consults extensions between transcript-read and screen-paint              | Medium -- touches the rendering pipeline; testing matrix grows                                                  |

**F -- Pi feature addition required (1):**

| Claude event   | What's missing        | Likely Pi change                               | Size                                    |
| -------------- | --------------------- | ---------------------------------------------- | --------------------------------------- |
| `TeammateIdle` | No agent-team concept | Introduce agent teams as a first-class concept | Very large -- whole new product surface |

The single F-bucket event isn't really a hook problem. It's a feature problem whose hook comes along for free if and when Pi adds the underlying agent-team concept.

**G -- Soft-dep extension PRs required (4):**

| Claude event                        | Soft-dep extension                        | What it has today                                                                                                                                                                                                         | What's missing                                                                                                                                                                 | Likely change                                                                                                                                                                                                                | Size                                                |
| ----------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `Elicitation` / `ElicitationResult` | `pi-mcp-adapter`                          | Registers only `CreateMessageRequestSchema` (sampling) at `sampling-handler.ts:26`; never imports `ElicitRequestSchema`; zero `pi.events.emit` / `pi.events.on` anywhere in the source tree.                              | An `ElicitRequestSchema` handler in `server-manager.ts` (mirroring the sampling handler) plus event publication on the shared `pi.events` bus so other extensions can observe. | (a) Register handler + bridge through `ctx.ui` (small, sampling-handler is the template). (b) Publish `pi.events.emit("mcp:elicit-request" / "mcp:elicit-result", ...)` from that handler (trivial once the handler exists). | Small + trivial -- two cleanly-scoped additive PRs. |
| `WorktreeCreate` / `WorktreeRemove` | `pi-worktrees` (`@zenobius/pi-worktrees`) | Command-driven extension that registers `/worktree {init,create,list,status,cd,remove,prune,settings}` plus a user-facing `onCreate` shell-hook config. No `pi.events.emit` calls; no inter-extension observable surface. | Event publication on `pi.events` so other extensions can observe worktree lifecycle the way pi-subagents publishes `subagent:async-started` / `subagent:async-complete`.       | Publish `pi.events.emit("worktree:created" / "worktree:removed", { path, name, branch, ... })` from the existing `create` / `remove` command handlers. Functionality already exists; only event publication is missing.      | Trivial -- one additive PR.                         |

Confirmed by the [Soft-dep extension event surfaces](#soft-dep-extension-event-surfaces) audit. Until those PRs land, no bridge code can observe MCP elicitation or worktree lifecycle under Pi. The bridge would soft-degrade with `{requires pi-mcp-adapter}` / `{requires pi-worktrees}` per-row markers when the corresponding soft dep is absent, matching the established pattern for `pi-subagents`.

### H -- Semantically inapplicable to Pi (5)

These events are named for runtime concepts that exist in Claude Code but not in Pi. No upstream PR would unlock them -- implementing the hook under Pi would either fire on files/paths the plugin doesn't recognize, or never fire at all because there's no Pi moment that corresponds to the trigger. The honest answer is to silently drop them at install time (debug-log only; no install-time warning, since that would noise on most plugins).

| Claude event                    | What the hook is named for                                                                                                                                                   | Why it has no Pi semantic                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConfigChange`                  | Settings file changed mid-session. Matcher values: `user_settings`, `project_settings`, `local_settings`, `policy_settings`, `skills`.                                       | Every matcher value is a Claude-specific path or concept. `~/.claude/settings.json` and `.claude/settings.json` aren't loaded by Pi; `policy_settings` is a Claude-only managed-settings concept; `skills` here means Claude's skill source. A bridge implementation would either watch files the plugin doesn't care about (Pi config) or fire on files that don't exist.                                                                                          |
| `Setup`                         | Once-only setup hook firing in `--init-only` / `--init` / `--maintenance` modes.                                                                                             | Pi has no init-only CLI mode and the session model doesn't have a one-shot setup phase. There is no Pi moment that corresponds to Claude's setup window; the plugin's intended one-time work has nowhere to attach.                                                                                                                                                                                                                                                 |
| `InstructionsLoaded`            | Fires per-file when `CLAUDE.md` / `.claude/rules/*.md` loads into context, with matcher values `session_start`, `nested_traversal`, `path_glob_match`, `include`, `compact`. | Pi reads `AGENTS.md` and a different context-file model. The bridge *could* fire when Pi's context files load, but the payload paths and matcher values are Claude-shaped; the plugin would receive a payload it can't parse and matchers that don't apply. The honest behavior is to drop the hook rather than fire it with twisted semantics.                                                                                                                     |
| `TaskCreated` / `TaskCompleted` | Claude's LLM-driven Task tool firing when a sub-task context is created/completed. Includes Claude-specific isolation, subagent linkage, and lifecycle.                      | Pi has no canonical task primitive. Two extensions (`@juicesharp/rpiv-todo`, `pi-crew`) implement task-like surfaces with different semantics (kanban-style work tracking vs multi-agent orchestration); neither maps to Claude's Task model. Picking one as "the" Pi task surface would be a favoritism call; using the bridge to ship its own would be circular (the only invoker would be the bridge). Drop honestly rather than fire with mismatched semantics. |

Bridge behavior for H-bucket events:

- At hook-config parse time, identify these events and register no dispatcher for them.
- Log once at debug level: `dropped <plugin>:<event> -- semantically inapplicable to Pi`.
- Do NOT surface an install-time warning. Most plugins ship these hooks without depending on them firing under non-Claude runtimes; warning every install would be noise.

If the project's stance on any of these changes (e.g. Pi adds a CLAUDE.md-equivalent or a settings-change event), the bridge can promote the corresponding event out of bucket H into B or E. The bucket label is the audit verdict, not a permanent classification.

### Synthesis caveats (test coverage)

These are the same failure modes recorded in the bucket-D table above; this section is the operational view -- what test coverage and documentation the bridge needs to ship to make the loss visible rather than silent.

| Path                                                                                | Failure mode + required mitigation                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Counting `tool_execution_end` to derive `PostToolBatch`                             | Races if a tool errors out before emitting `tool_execution_end` (the count never reaches expected). Bridge needs a timeout + safety-net fire from `turn_end`. **Tests need cancellation-mid-batch coverage.**                                                                                               |
| Diffing `input.text` vs `before_agent_start.prompt` to derive `UserPromptExpansion` | Fires for *any* prompt rewrite between `input` and `before_agent_start`, including transforms from other extensions. Document as best-effort. **Tests should cover both real expansion and inter-extension-transform paths to make the false-positive visible.**                                            |
| Watching `bash` tool results to derive `CwdChanged`                                 | Misses cwd changes via non-bash tools (none in Pi today, but a future addition would silently break the hook). Also misses `cd` chained in compound commands. **Document scope clearly. Tests should pin "bash-only" as the contract so a future tool addition surfaces as a test gap, not a silent miss.** |

### Path forward

Assuming we don't want to wait on Pi upstream:

1. **V1 bridge ships buckets A + B + D + soft-dep `SubagentStart` / `SubagentStop`.** That's **16 of 30 Claude events** at perfect or near-perfect fidelity. (Bucket C is empty.) The empirical marketplace audit (next section) shows the first-party catalog uses only 5 distinct events -- all in A or D -- so even a minimum-viable V1 limited to `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, and `Stop` covers 100% of Anthropic's plugins. That was the June 2026 state: the [2026-11-15 amendment](#amendment-2026-11-15) counts nine events in first-party use, one of them not supported. Shipping all of A + B + D + soft-dep buys forward-compatibility for third-party plugins at modest extra cost.
2. **`Stop` ships as bucket A with full decision control.** Three first-party plugins hook it and depend on the block-to-continue JSON contract; the shipped dispatcher runs on `agent_before_settle` and round-trips `{"decision": "block", "reason": "..."}` (with exit-2, `continue: false` precedence, and the 8-block cap). A block continues the same run with a hidden message (D-PG5-01). `ralph-wiggum` is the canary -- if it works, the contract holds. See [issue-103](issue-103-stop-stopfailure-promotion.md).
3. **5 bucket-H events are silently dropped** (`ConfigChange`, `Setup`, `InstructionsLoaded`, `TaskCreated`, `TaskCompleted`). Debug-log only at parse time; no install warning. Don't burn implementation effort here; document the rationale in the bridge README.
4. **9 upstream-fixable events are documented as known limitations** in the bridge README. Plugin authors are told: if your plugin hooks `Notification` / `PermissionRequest` / `PermissionDenied` / `MessageDisplay` / `TeammateIdle` / `Elicitation` / `ElicitationResult` / `WorktreeCreate` / `WorktreeRemove`, that hook will not fire under Pi today. The marketplace audit shows zero first-party plugins use any of these, so the documentation matters more than the runtime impact in the short term. This was the June 2026 state: `claude-security` now uses `PermissionRequest` (see the [2026-11-15 amendment](#amendment-2026-11-15)).
5. **E-bucket events stay blocked indefinitely; this project is not committed to sending PRs.** The 4 events (`Notification`, `PermissionRequest`, `PermissionDenied`, `MessageDisplay`) each correspond to a small-to-medium patch in `pi-coding-agent`. Sending those PRs is not committed by v1.13 or this project. If somebody does land them later (us, upstream, or a third party), the bridge can move events out of the blocker list version-by-version, gated on the peer-dep floor. Urgency stays low until a third-party plugin actually exercises one.
6. **F-bucket event (`TeammateIdle`) is not the bridge's problem.** Agent teams are an independent product decision for Pi; the bridge can trivially add the hook event once Pi adds the feature.
7. **G-bucket events are blocked on PRs to soft-dep extensions; whether/when those PRs land is not committed.** Three PRs would unlock the bucket: 2 against `pi-mcp-adapter` (register `ElicitRequestSchema` handler + publish `mcp:elicit-request` / `mcp:elicit-result` on `pi.events`) and 1 against `pi-worktrees` (publish `worktree:created` / `worktree:removed` on `pi.events`). All additive and mechanically small. **Distinct from `pi-subagents`'s pattern:** pi-subagents already publishes the events the bridge needs, so `SubagentStart` / `SubagentStop` work as soon as the soft dep is installed -- no PR required, no waiting. The G-bucket events require both the soft dep AND the upstream PR; neither is sufficient alone. Until both land, these events do not fire under Pi.
8. **Add hook-payload extension handling.** Bridge's manifest parser must tolerate unknown fields on hook entries (ignore + debug-log, warn at install time). See [Hook-payload extensions](#hook-payload-extensions).

## Official marketplace plugin coverage

Marketplace source: `anthropics/claude-code` → `.claude-plugin/marketplace.json` at commit `ca9f6045fc90c8244f9e787fb57d54b380f9a27c`, audited 2026-06-12 via agent research. Findings should be re-verified before being load-bearing in a phase decision.

### Summary

Of 13 first-party plugins, 5 ship hooks. Under the bucket scheme above, **4 of 5 work end-to-end** (all hook events in bucket A) and **1 (`security-guidance`) is partially supportable** -- its events are fine, but its hook entries use an `asyncRewake` / `rewakeMessage` / `rewakeSummary` payload extension that has no Pi equivalent and would degrade to synchronous in-band output. **No plugin in the official marketplace hooks any event in buckets E, F, G, or H**, so neither the 9 upstream-fixable blockers nor the 5 H-bucket inapplicable events are exercised by Anthropic's own catalog. This is the June 2026 state. The [2026-11-15 amendment](#amendment-2026-11-15) records the later use of `PermissionRequest` and `UserPromptExpansion` by `claude-security`.

### Plugins without hooks (8)

- `agent-sdk-dev` -- Claude Agent SDK development kit (agents + commands)
- `claude-opus-4-5-migration` -- model migration helper (skills)
- `code-review` -- multi-agent PR review (commands)
- `commit-commands` -- git commit/push/PR commands (commands)
- `feature-dev` -- feature workflow with sub-agents (agents + commands)
- `frontend-design` -- production-grade UI generation (skills)
- `plugin-dev` -- plugin authoring toolkit (skills; **no `plugin.json` in tree** -- manifest-shape edge case for the bridge's resolver to handle)
- `pr-review-toolkit` -- review-specialist agents (agents + commands)

### Plugins with hooks (5)

#### explanatory-output-style

- **Hooks used:** `SessionStart`
- **Buckets:** SessionStart → A
- **Verdict:** FULL SUPPORT
- **Notes:** Injects educational-mode instructions at session start. No matcher.

#### learning-output-style

- **Hooks used:** `SessionStart`
- **Buckets:** SessionStart → A
- **Verdict:** FULL SUPPORT
- **Notes:** Mirror of `explanatory-output-style`. No matcher.

#### ralph-wiggum

- **Hooks used:** `Stop`
- **Buckets:** Stop → A
- **Verdict:** FULL SUPPORT
- **Notes:** Uses `Stop`'s block-to-continue semantics to drive a self-referential loop where Claude re-runs the same task until completion. The shipped `Stop` dispatcher surfaces the `{"decision": "block", "reason": "..."}` JSON contract off `agent_before_settle`, and a block continues the same run (D-PG5-01). `ralph-wiggum` is the canary for that contract.

#### hookify

- **Hooks used:** `PreToolUse`, `PostToolUse`, `Stop`, `UserPromptSubmit`
- **Buckets:** all → A
- **Verdict:** FULL SUPPORT
- **Notes:** No matchers -- handlers run on every event of each kind and self-filter inside the Python handler. Same Stop block-to-continue dependency as `ralph-wiggum`, now shipped.

#### security-guidance

- **Hooks used:** `SessionStart`, `UserPromptSubmit`, `PostToolUse`, `Stop`
- **Buckets:** all → A
- **Verdict:** PARTIAL SUPPORT -- events covered, payload extension lost
- **Notes:** Uses literal pipe-alternation matchers (`"matcher": "Edit|Write|MultiEdit|NotebookEdit"` on PostToolUse, `"matcher": "Bash"` with `if: "Bash(git commit:*)"` and `if: "Bash(git push:*)"` glob conditions). Simple enough that a literal-OR + prefix-glob implementation covers it; no full regex engine needed. **The real issue:** the hook entries use Claude Code's `asyncRewake` / `rewakeMessage` / `rewakeSummary` fields, which run the security review in the background and re-inject findings into the next turn as a fresh system message. This is not a new hook event -- it's a payload extension on existing events. See [Hook-payload extensions](#hook-payload-extensions) below.

### Aggregated coverage table

| Plugin                   | Hook count | Buckets used | Verdict | Risk                          |
| ------------------------ | ---------- | ------------ | ------- | ----------------------------- |
| explanatory-output-style | 1          | A            | FULL    | none                          |
| learning-output-style    | 1          | A            | FULL    | none                          |
| ralph-wiggum             | 1          | A            | FULL    | none                          |
| hookify                  | 4          | A            | FULL    | none                          |
| security-guidance        | 4          | A            | PARTIAL | asyncRewake payload extension |

### Findings

- **The first-party catalog exercises only 5 distinct hook events:** SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, Stop. All five are in bucket A -- i.e. supportable with no Pi runtime changes. The [2026-11-15 amendment](#amendment-2026-11-15) counts nine in November 2026.
- **None of the 9 upstream-fixable blocker events are used, and none of the 5 H-bucket silently-dropped events are used either.** Notification, PermissionRequest, PermissionDenied, MessageDisplay, TeammateIdle, Elicitation, ElicitationResult, WorktreeCreate, WorktreeRemove (E + F + G); ConfigChange, Setup, InstructionsLoaded, TaskCreated, TaskCompleted (H): all zero usage in the first-party marketplace. The unsupported events exist but the official catalog doesn't surface any of them as user-visible breakage. This was the June 2026 state: `claude-security` now uses `PermissionRequest` (see the [2026-11-15 amendment](#amendment-2026-11-15)).
- **`Stop` ships as bucket A with full decision control.** 3 of 5 hook-using plugins (`ralph-wiggum`, `hookify`, `security-guidance`) hook Stop; the hook runs before the run settles, and a block continues the same run with a hidden message (D-PG5-01), so it is no longer a lossy synthesis. See [issue-103](issue-103-stop-stopfailure-promotion.md).
- **Matcher complexity is bounded.** Only `security-guidance` uses matchers; all are pipe-alternation literals or prefix-glob `if` conditions. No full regex appears in the first-party marketplace. A literal-OR + prefix-glob matcher implementation gives 100% first-party coverage; full regex can be deferred.
- **Near-misses: none.** No plugin is "one event away" from working. Removing the `asyncRewake` payload from `security-guidance` would move it to FULL SUPPORT with the only loss being async-injection UX.
- **Manifest-shape edge case:** `plugin-dev` has no `plugin.json` in tree but is listed in the marketplace. The bridge's resolver should handle this case (probably falls under "metadata implicitly from marketplace entry").

### Hook-payload extensions

The audit surfaced a category of incompatibility risk we hadn't catalogued: **hook-payload extensions** -- fields added to existing hook entries that change *how* the hook behaves, without being new events. `asyncRewake` / `rewakeMessage` / `rewakeSummary` on `security-guidance` is the example.

These are distinct from the bucket-E/F event blockers:

- The event itself (`PostToolUse`, `Stop`) is in bucket A or D.
- The bridge's payload translator handles the standard input/output fields.
- The extension fields request **behavior the bridge can't deliver** -- in this case, running a side-process asynchronously and re-injecting its output into the next turn.

Without runtime support, the bridge has three options:

1. **Drop the extension silently** -- hook fires synchronously, plugin behavior degrades but doesn't crash.
2. **Drop the extension with a warning** -- same, but tell the user once at install time which fields are being ignored.
3. **Refuse to install** -- strictly fail the install. Probably too aggressive.

Option 2 is the right default. The bridge should maintain a list of known payload extensions and report ignored ones via `ctx.ui.notify` at install or `/reload`.

Future-proofing: the bridge's hook-entry parser should round-trip unknown payload fields by ignoring them silently (matching Claude Code's tolerant parsing) but log the unknown field names at debug level. This lets us detect new payload extensions in the wild without each one breaking installation.

## Soft-dep extension event surfaces

The bucket-F and bucket-G classifications above assumed only `pi-coding-agent` itself as the host runtime. Two soft-dep extensions this project already treats as first-class (`pi-subagents`, `pi-mcp-adapter`) add surface that changes the picture for four events. Audited 2026-06-13 against the locally-installed copies at `~/.npm-global/lib/node_modules/{pi-subagents,pi-mcp-adapter}/`.

### pi-subagents (v0.24.3)

- **Entry point:** `src/extension/index.ts` (TS-stripped at load time).
- **Observable subagent lifecycle:** PARTIAL.
- **Mechanism:** publishes to the shared `pi.events: EventBus` (`@earendil-works/pi-coding-agent` `types.d.ts:962`). Event-name constants exported from `src/shared/types.ts:443-447`:
  - `subagent:async-started` -- emitted at `src/runs/background/async-execution.ts:445` and `:596`. Payload includes `{ id, pid, sessionId, mode, agent, agents, task, chain, chainStepCount, parallelGroups, ... }`. Fires **only when `async: true`**.
  - `subagent:async-complete` -- emitted at `src/runs/background/result-watcher.ts:147`. Fires when the watcher observes a final result file.
  - `subagent:control-event` -- only fires for the two hardcoded types in `src/runs/shared/subagent-control.ts:10` (`active_long_running`, `needs_attention`). Not lifecycle.
- **Sync-mode lifecycle:** No published events. A foreground sync run goes through `executor.execute(...)` at `src/extension/index.ts:435` and returns an `AgentToolResult`; pi-subagents itself observes its own runs via the host's generic `pi.on("tool_result", ...)` with `event.toolName === "subagent"` (see `src/extension/index.ts:511`).
- **Bridge feasibility for `SubagentStart` / `SubagentStop`:**
  - **Async runs:** direct subscribe via `pi.events.on("subagent:async-started", ...)` and `pi.events.on("subagent:async-complete", ...)`. Both names are stable exported constants. **Perfect fidelity today**, no upstream change.
  - **Sync runs:** synthesize via `pi.on("tool_call", ...)` (start) and `pi.on("tool_result", ...)` (stop), filtered on `event.toolName === "subagent"`. Works today without an upstream change; the "event" is really a host tool-event, not a pi-subagents-emitted lifecycle event. Cleaner long-term: a small PR to pi-subagents adding `subagent:foreground-started` / `subagent:foreground-complete` on `pi.events`.

### pi-mcp-adapter (v2.6.1)

- **Entry point:** `./index.ts` (TS-stripped at load time).
- **Observable MCP elicitation:** NO.
- **Evidence (verified by grep across the 36-file source tree):**
  - Zero references to `Elicit*` in pi-mcp-adapter source. The MCP SDK ships `ElicitRequestSchema` at `node_modules/@modelcontextprotocol/sdk/dist/esm/types.js:1783` but the adapter never imports or wires it.
  - Zero `pi.events.emit` and zero `pi.events.on` calls anywhere in the adapter's `*.ts` files.
  - The only MCP request handler the adapter registers on the SDK `Client` is `CreateMessageRequestSchema` (sampling) at `sampling-handler.ts:26`, wired by `server-manager.ts:157` only when a `samplingConfig` is provided. That handler also bypasses any event bus -- it calls `ctx.ui.confirm(...)` directly at `sampling-handler.ts:174`.
  - Public surface is: a `mcp` proxy tool (`index.ts:250`), per-server direct tools (`index.ts:70`), and slash commands `/mcp`, `/mcp-auth` (`index.ts:155,218`). None of these relate to elicitation.
- **Bridge feasibility for `Elicitation` / `ElicitationResult`:** **Impossible today.** Two PRs required upstream:
  1. Register an `ElicitRequestSchema` handler in `server-manager.ts` and bridge requests through `ctx.ui`, mirroring the existing sampling handler.
  2. Publish `pi.events.emit("mcp:elicit-request", ...)` and `"mcp:elicit-result"` so other extensions can observe.

### Reclassification

Of the 5 previously-blocked or unknown events covered by this audit:

| Claude event        | Original bucket         | After audit                                                                                                                                                |
| ------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SubagentStart`     | F (need new Pi feature) | **A** when pi-subagents installed (async) + **B** (sync runs synthesized from `tool_call` filtered on `toolName === "subagent"`); conditional on soft dep. |
| `SubagentStop`      | F (need new Pi feature) | **A** (async, `subagent:async-complete`) + **B** (sync, `tool_result` filtered).                                                                           |
| `TeammateIdle`      | F (need new Pi feature) | **F unchanged.** pi-subagents has chains and parallel groups but no agent-team primitive matching Claude's "teammate" semantic.                            |
| `Elicitation`       | G (status unknown)      | **E equivalent at the pi-mcp-adapter level.** Two specific upstream PRs known.                                                                             |
| `ElicitationResult` | G (status unknown)      | **E equivalent at the pi-mcp-adapter level.** Same PRs.                                                                                                    |

**Net change to feasibility totals after the soft-dep audit + the H-bucket reclassification:**

- Buckets A + B + D + soft-dep: **16 of 30 events** supported in v1.13. Bucket C is empty.
- Upstream-fixable blockers (E + F + G): **9 events** -- 4 pi-coding-agent runtime exposures, 1 Pi product feature addition (`TeammateIdle`), 2 specific pi-mcp-adapter PRs, 2 events covered by 1 pi-worktrees PR.
- Semantically-inapplicable (H): **5 events** silently dropped. No upstream PR would unlock them -- Pi's runtime model doesn't share the semantics they're named for.
- The 2 events `SubagentStart` / `SubagentStop` become **conditional on `pi-subagents` being installed**, matching this project's existing soft-dep pattern: when present, hooks fire at perfect fidelity; when absent, the bridge degrades silently with a per-row `{requires pi-subagents}` marker (already plumbed for agents-bridge soft-degrade).

The current answer to "perfect fidelity?" is: **16/30 today** (conditional on the already-installed soft dep) plus 4 small Pi runtime PRs, 3 soft-dep extension PRs (2 to pi-mcp-adapter + 1 to pi-worktrees), and 1 large Pi feature addition (`TeammateIdle` / agent teams) for everything except the 5 H-bucket events, which are permanently out of scope.

## Plugin lifecycle and hook routing

### Constraint: `pi.on()` is non-removable

Verified from `@earendil-works/pi-coding-agent` `types.d.ts` at the peer-dep version this project targets: every `ExtensionAPI.on(event, handler)` overload returns `void`. There is no unsubscribe function. The only API calls that take effect post-extension-load are `registerProvider` / `unregisterProvider`; `pi.on`, `pi.registerTool`, `pi.registerCommand`, `pi.registerShortcut`, and friends are all load-time-only.

This means runtime hot-swap of which plugins' hooks fire is structurally impossible. Every install / uninstall / enable / disable must go through `/reload`. That happens to match the existing Pi `/plugin` UX and the PRD's NFR-2 ("Run `/reload` must suffice"), so the constraint costs nothing operationally -- but it removes any temptation to design a "live" hot-swap path.

### State layout

```text
<scopeRoot>/pi-claude-marketplace/
  state.json                     # source of truth: installed + enabled flags per plugin
  plugins/
    <plugin-id>/                 # extracted Claude plugin tree, one dir per installed plugin
      .claude-plugin/plugin.json
      hooks/hooks.json
      hooks/*.sh                 # hook command scripts, shipped by the plugin
      ...
```

`state.json` shape (illustrative; final schema deferred to plan phase):

```json
{
  "version": 1,
  "plugins": {
    "explanatory-output-style@anthropic": {
      "installed": true,
      "enabled": true,
      "path": "plugins/explanatory-output-style"
    },
    "hookify@anthropic": {
      "installed": true,
      "enabled": false,
      "path": "plugins/hookify"
    }
  }
}
```

All `state.json` writes go through `write-file-atomic` per NFR-1.

### Lifecycle operations

| Command            | State mutation                            | Disk mutation                          | `/reload` advisory |
| ------------------ | ----------------------------------------- | -------------------------------------- | ------------------ |
| `install foo@mp`   | Add entry; `installed=true, enabled=true` | Extract plugin tree to `plugins/<id>/` | Yes                |
| `uninstall foo@mp` | Remove entry                              | Optionally remove `plugins/<id>/`      | Yes                |
| `enable foo`       | Flip `enabled=true`                       | None                                   | Yes                |
| `disable foo`      | Flip `enabled=false`                      | None                                   | Yes                |

The bridge surfaces a clear post-command message via `ctx.ui.notify` telling the user to run `/reload`. Same UX users already accept for Pi's built-in `/plugin`.

### Load-time wiring

When the bridge extension loads (startup, `/reload`, or `session_start` with `reason: "reload"`):

1. Read `state.json` → get the list of enabled plugins.

2. For each enabled plugin, read its `hooks/hooks.json` (or `plugin.json` `hooks` block); parse, validate against the Claude hook schema, warn on unknown payload-extension fields (see [Hook-payload extensions](#hook-payload-extensions)).

3. Build a dispatch table:

   ```ts
   Map<piEvent, Array<{
     plugin: string,                // plugin id
     hookEntry: ClaudeHookEntry,
     matcher: CompiledMatcher,      // null when event has no matcher
     command: string,               // absolute path to hook script
   }>>
   ```

4. For every Pi event the table touches, register **exactly one composite handler** via `pi.on(piEvent, dispatcher)`. The dispatcher iterates the table entries for that event, applies matcher filtering, shells out in declared order, aggregates return values per the Claude hook contract, and translates back to Pi's return shape.

Plugins not in `state.json` or marked `enabled: false` never appear in the dispatch table. Their hooks simply don't fire -- no special handling needed at the dispatcher.

The bridge registers at most 30 `pi.on(...)` handlers (one per Pi event type it bridges) regardless of how many plugins are installed. Per-plugin granularity is internal to the dispatcher.

### Per-plugin file isolation

Both hook declarations and hook command scripts stay inside each plugin's own directory tree under `plugins/<id>/`. The bridge:

- reads each plugin's `hooks/hooks.json` separately -- there is no consolidated registry file
- exec's each hook script by absolute path inside the plugin's tree -- no copying or relocation
- treats the plugin tree as read-only after extraction

The bridge's own TypeScript lives in its extension directory (`~/.pi/agent/extensions/pi-claude-marketplace/` for user scope, `<cwd>/.pi/extensions/pi-claude-marketplace/` for project scope). Plugin data and code live in the bridge's data dir under `<scopeRoot>/pi-claude-marketplace/plugins/`. No commingling.

### Cross-plugin ordering and aggregation

When two enabled plugins both hook the same event with overlapping matchers (e.g., both want `PostToolUse` for `Edit`), execution order matters. Claude Code orders by marketplace declaration / settings precedence. The bridge needs to commit to a deterministic rule; matching Claude Code's order preserves plugin author intent and is the safe default.

Aggregation rules per return type, across plugins for the same event:

| Return type                                       | Aggregation                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------- |
| Block (`decision: "block"` / exit 2)              | First plugin to block wins; subsequent plugins for this event are skipped.      |
| Modify input (`PreToolUse.updatedInput`)          | Modifications chain in declared order; each plugin sees prior plugins' changes. |
| Modify output (`PostToolUse.updatedToolOutput`)   | Same chain semantics in declared order.                                         |
| Inject context (`SessionStart.additionalContext`) | Concatenated in declared order.                                                 |
| Observation only                                  | All run; return values ignored.                                                 |

These rules track the existing semantics within a single Claude Code session -- the bridge isn't inventing a model, it's preserving one.

### Operational gotchas

1. **Hook script exec bits.** Plugin trees as distributed may not have `+x` on hook scripts. The bridge needs to `chmod` on install (Unix) or invoke via the shebang interpreter directly. Windows requires the interpreter-invocation path, since `chmod` is a no-op there.
2. **In-flight hooks during disable.** A long-running `PostToolUse` shell-out that started before `/reload` completes naturally; no new dispatches happen after `/reload`. The dispatcher doesn't need cancellation logic for disable -- it just stops appearing in the new dispatch table.
3. **Atomic `state.json` writes.** Mutations must be atomic per NFR-1; reuse `write-file-atomic` already adopted for `mcp.json`.
4. **Sparse plugin trees.** `plugin-dev` has no `plugin.json` in tree (see [Plugins without hooks](#plugins-without-hooks-8)). The hook-loading path must tolerate plugins with no `hooks/hooks.json` -- they contribute no entries to the dispatch table. The "iterate, parse if present" pattern handles this cleanly.
5. **State schema evolution.** Adding per-plugin metadata later (e.g., hook execution stats, last-fired timestamps, payload-extension warning history) means schema versioning. The state loader should bump the `version` field, migrate forward, and fail clean on unknown future versions -- same pattern as V1 already uses elsewhere.
6. **Disable as quasi-uninstall.** Because `disable` requires `/reload` to take effect, the practical UX between "disable foo" and "uninstall foo" is identical from the user's perspective: both require a `/reload` and the plugin's hooks stop firing afterwards. The bridge can frame `disable` honestly as "uninstall without deleting the on-disk tree".

## Bridge implications (general)

Independent of the fidelity analysis above:

1. **Matcher translation is trivial.** Both systems are globally-scoped; Claude's `matcher` regex collapses to a string check inside the Pi handler. No activation tracking, no per-component scoping logic.

2. **Mutation semantics differ in one important way.** Pi's `tool_call` mutates `event.input` in place; Claude's `PreToolUse` returns `updatedInput` inside `hookSpecificOutput`. The bridge has to write the parsed return value back onto `event.input` mutably. Easy mechanically, but a footgun if anyone reads the bridge by analogy to Pi's typical return-value handlers.

3. **Process-spawn cost is paid per event.** Claude hooks are shell commands; the bridge spawns them. `PreToolUse` (→ `tool_call`) fires on every LLM tool turn, so a slow hook directly slows the agent loop. This is the same trade-off Claude Code itself makes; not novel, but worth surfacing.

4. **Return-shape evolution risk.** Claude's PreToolUse block shape has evolved over time (the `permissionDecision` / `hookSpecificOutput` redesign). The bridge's payload translator should be version-aware per event type rather than a single generic adapter.

## Open questions

- ~~For the V1 bridge: literal-tool-name matchers only, or full regex matcher patterns?~~ **Answered for first-party** by the marketplace audit: only `security-guidance` uses matchers, all are pipe-alternation literals (`Edit|Write|MultiEdit|NotebookEdit`, `Bash`) and prefix-glob `if` conditions. A literal-OR + prefix-glob implementation gives 100% first-party coverage. Full regex remains open for the third-party ecosystem and should be settled by a separate third-party audit before V2.
- Is `pi-coding-agent` upstream open to accepting patches for the 4 E-bucket runtime exposures (`Notification`, `PermissionRequest`, `PermissionDenied`, `MessageDisplay`)? If yes, the bridge can be designed with those events as forward-compatible no-ops that flip on at a known peer-dep version. Urgency is low -- in June 2026 no first-party plugin used an E-bucket event. Since then `claude-security` uses `PermissionRequest` (see the [2026-11-15 amendment](#amendment-2026-11-15)). `Setup` is no longer on this list; it's in bucket H now (semantically inapplicable).
- For C-bucket "bridge ships the feature": one mega-extension or composable sub-extensions? `TaskCreate` and worktree commands are genuinely useful outside the hook context, so they could be split off and reused. Note: no first-party plugin uses C-bucket events, so this can defer entirely until a third-party plugin needs it.
- For B-bucket synthesis: best-effort with documentation, or refuse to install plugins whose hooks depend on the brittle synthesized events? Probably the former for V1, but the policy should be explicit.
- ~~Are MCP elicitation hooks already plumbed through `pi-mcp-adapter`?~~ **Answered** by the [soft-dep audit](#soft-dep-extension-event-surfaces): no, pi-mcp-adapter neither registers the MCP `ElicitRequestSchema` handler nor exposes a `pi.events` surface. Two specific PRs to pi-mcp-adapter would unlock the pair; until then the events cannot fire under Pi.
- What other hook-payload extensions exist beyond `asyncRewake` (in the wider non-Anthropic plugin ecosystem)? The marketplace audit caught one because we read it; the bridge needs a strategy for detecting future ones (debug-log unknown payload fields is the minimum bar).
- **V1 scope question.** Given the marketplace audit shows only 5 distinct hook events used by Anthropic's plugins (nine since the [2026-11-15 amendment](#amendment-2026-11-15)), should the alpha bridge implement just those 5 (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop`) and defer the rest of buckets A / B / C / D to V2? Tradeoff: smaller alpha surface vs slower unlocks for third-party plugins.
- Should the bucket-H drop be debug-log only, or should the bridge keep a per-plugin counter and surface it on demand via `/claude:plugin info`? Useful telemetry; small implementation cost; visible to the operator without spamming install-time output.
- Should the bridge maintain a **plugin compatibility matrix** in the repo, refreshed periodically (CI job?) against the live marketplace? Would surface third-party drift before users hit it.
