# Parity ledger: hooks

**Milestone:** parity-ledger (D-CPL-01)
**Researched:** 2026-12-26
**Upstream:** Claude Code 2.1.358
**Read against:** Pi 1.11.0 (the floor) and 1.12.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.19.1

## How to read this file

Each row has one state. The states are those of the brief.

| State | Meaning |
|---|---|
| SHIPPED | Works today. The row names the code or the scenario. |
| SHIPPED-WITH-LIMIT | Works, with the limit that the row names. |
| OPEN-BUILDABLE | Not done. The row names the API that can carry it. |
| GAP-PI, GAP-COMPANION | No API carries it. The row names the missing API. |
| DECLINED | A recorded decision says no. |
| QUESTION | Only a project rule or an earlier exclusion stands in the way. |
| NOT-APPLICABLE | It has no meaning for a plugin on Pi. |

Short names: `EXT` is `extensions/pi-claude-marketplace`. `F` is `features`. `types.d.ts` is Pi's `dist/core/extensions/types.d.ts`. A row that says "EV-06" takes its reason from that row.

### Counts

The rows of a field or an exit code follow the state of their event. So one missing event counts several times.

| Part | SHIPPED | SHIPPED-WITH-LIMIT | OPEN-BUILDABLE | GAP-PI | GAP-COMPANION | DECLINED | QUESTION | NOT-APPLICABLE |
|---|---|---|---|---|---|---|---|---|
| Events (EV) | 14 | 1 | 11 | 6 | 5 |  | 2 |  |
| Common stdin fields (CI) | 5 | 2 | 4 |  |  | 1 |  |  |
| Stdin fields per event (IE) | 33 | 5 | 48 | 17 | 14 |  | 6 | 1 |
| Output fields for every event (OU) | 10 |  | 7 |  |  |  | 1 |  |
| `hookSpecificOutput` fields (OH) | 19 |  | 19 | 6 | 2 |  |  | 3 |
| Exit codes (EX) | 20 |  | 16 | 5 | 3 |  | 2 |  |
| Handler types (HT) | 9 |  |  | 1 | 1 |  |  |  |
| Handler fields (HF) | 26 | 5 | 3 |  | 2 | 1 |  |  |
| Matchers (MA) | 16 |  | 10 | 2 | 1 |  | 1 |  |
| `if` forms (IF) | 11 | 2 | 8 | 4 |  |  |  |  |
| Tool names (TN) | 11 |  | 12 | 31 |  |  | 1 | 20 |
| Notification types (NT) | 1 |  | 2 | 5 | 4 |  |  | 2 |
| Environment (EN) | 15 |  | 8 | 1 |  | 1 |  | 3 |
| Background hooks and timeouts (AS) | 9 | 1 | 6 |  |  |  |  |  |
| Hook sources (SRC) | 9 | 1 | 2 |  |  |  | 5 | 3 |
| Skills and agents (FM) | 6 | 1 | 3 |  |  |  |  |  |
| **All** | **214** | **18** | **159** | **78** | **32** | **3** | **18** | **32** |

All rows: 554.

### What was checked, and how

- **Claude Code docs.** Fetched as Markdown from code.claude.com on 2026-12-26: hooks, hooks-guide, skills, sub-agents, env-vars, tools-reference, and the plugin pages components, manifest-reference, loading, mods/overview and mods/events. The changelog was searched for hook changes.
- **Claude Code binary.** Read with `strings` only. Its code is bytecode, so it confirms names and texts.
- **Claude Agent SDK 0.3.358.** The type files of the release that belongs to 2.1.358. They give the exact fields and enum values.
- **Pi.** Type declarations and source. `types.d.ts` of 1.11.0 and 1.12.0 are the same file byte for byte.
- **Companions.** Source and docs, read and not run.
- **Our code.** Read. Scenarios are cited from their titles. Nothing was run.
- An API named in an OPEN-BUILDABLE row was read, not tried. Section 16 lists the rows that need a trial first.

## 1. Hook events

**No unknown event.** Claude Code 2.1.358 has 35 hook events. `HOOK_EVENTS` in the SDK types, the table in the docs, and `EXT/domain/components/hooks/claude-hook-events.ts` hold the same 35 names. The binary holds each name too. Only the version in our file's comment is old (2.1.348).

We run 15 events and leave out 20. A plugin that names a left-out event is `(partially-available) {unsupported hooks}` (D-CF5-19, `F/hook/configuration.feature:219`). `EXT/domain/components/hook-events.ts` holds the 15 in `ADMITTED_EVENT_NAMES`.

| ID | Event | State | Evidence, limit or API |
|---|---|---|---|
| EV-01 | `SessionStart` | SHIPPED | `EXT/bridges/hooks/payloads/session-start.ts:109`, `F/hook/session.feature:7,85,351,428,444`. Fields and outputs have their own rows. |
| EV-02 | `Setup` | OPEN-BUILDABLE | `pi.registerFlag` (`types.d.ts:1311`) can add `--init`, `--init-only` and `--maintenance`. `pi.getFlag` reads them at `session_start`, and `ctx.shutdown()` ends an init-only run. This adds flags to Pi's command line, so the maintainer should see the names first. |
| EV-03 | `SessionEnd` | SHIPPED | `EXT/bridges/hooks/payloads/session-end.ts:65`, `F/hook/session-end.feature:7,27`, `F/hook/session.feature:374,410` |
| EV-04 | `UserPromptSubmit` | SHIPPED | `EXT/bridges/hooks/payloads/user-prompt-submit.ts:23`, `F/hook/messages.feature:122` |
| EV-05 | `UserPromptExpansion` | SHIPPED | `EXT/bridges/hooks/payloads/user-prompt-expansion.ts:48`, `F/hook/prompt-expansion.feature:8,82` |
| EV-06 | `PreSkillShellCommand` | OPEN-BUILDABLE | SKILLSHELLHOOK-01. We run the `!` commands of skills and commands ourselves in `EXT/platform/prompt-shell.ts` (D-CF1-02), so no Pi API is needed. The contract is measured in `docs/research/claude-hooks-vs-pi-events.md:274`. |
| EV-07 | `PreToolUse` | SHIPPED | `EXT/bridges/hooks/payloads/pre-tool-use.ts:45`, `F/hook/tool-use.feature:837,901,928` |
| EV-08 | `PermissionRequest` | OPEN-BUILDABLE | Two dialogs exist. One is our own `ask` dialog (`EXT/bridges/hooks/event-adapters.ts:325`). The other is pi-mcp-adapter's approval, which emits `pi-mcp-adapter:tool-approval-request` with a `claim(handler)` before a tool runs (`types.ts:590`, `tool-approval.ts:188` of 7.0.1). Pi itself never asks. The adapter's event does not say whether a dialog would follow. |
| EV-09 | `PermissionDenied` | GAP-PI | It fires only when Claude Code's auto-mode classifier denies a call. Pi 1.11.0 has no permission modes and no classifier. |
| EV-10 | `PostToolUse` | SHIPPED | `EXT/bridges/hooks/payloads/post-tool-use.ts:67`, `F/hook/tool-use.feature:1589,1616` |
| EV-11 | `PostToolUseFailure` | SHIPPED | `EXT/bridges/hooks/payloads/post-tool-use-failure.ts:64`, `F/hook/tool-failure.feature:146,199` |
| EV-12 | `PostToolBatch` | OPEN-BUILDABLE | HOOK-08. `turn_end` carries `toolResults` and may return entries for the next call (`types.d.ts:879`). A stop would use `ctx.abort()`, which marks the run aborted. That is a limit. |
| EV-13 | `MessageDisplay` | OPEN-BUILDABLE | Pi awaits an extension's `message_update` and `message_end` handlers before the screen gets the event (`dist/core/agent-session.js:858`). `pi.registerMarkdownTransformer` (`types.d.ts:1328`) then replaces the text on the screen. The transformer is synchronous, so the hook must run in the event handler. Needs a trial for speed. |
| EV-14 | `Notification` | SHIPPED-WITH-LIMIT | Only the type `idle_prompt` (D-RG9-01), `F/hook/idle-notification.feature:10`. Section 9 has a row for each other type. |
| EV-15 | `SubagentStart` | SHIPPED | `EXT/bridges/hooks/payloads/subagent-start.ts:31`, `F/hook/foreground-children.feature:169`. Children of pi-dynamic-workflows are EV-36. |
| EV-16 | `SubagentStop` | SHIPPED | `EXT/bridges/hooks/payloads/subagent-stop.ts:39`, `F/hook/foreground-children.feature:169`, `F/plugin/subagent-child.feature` |
| EV-17 | `TaskCreated` | QUESTION | Pi and the companions have no task list. The extension could register Claude's task tools with `pi.registerTool` and run the event itself. See TN-90. |
| EV-18 | `TaskCompleted` | QUESTION | Same as EV-17. |
| EV-19 | `Stop` | SHIPPED | `EXT/bridges/hooks/payloads/stop.ts:35`, `F/hook/prompt-and-stop.feature:8,39,178` |
| EV-20 | `StopFailure` | SHIPPED | `EXT/bridges/hooks/payloads/stop-failure.ts:51`, `F/hook/stop-failure.feature:7,27` |
| EV-21 | `Interrupt` | OPEN-BUILDABLE | INTERRUPTHOOK-01. `agent_settled.aborted` (`types.d.ts:852`) says that the user stopped the run. It carries source `user`. Pi does not name the client (`via`) or a session switch as the cause. |
| EV-22 | `TeammateIdle` | GAP-COMPANION | Neither Pi 1.11.0 nor pi-subagents 0.91.0 has a teammate that stays alive and goes idle. A subagent ends. |
| EV-23 | `InstructionsLoaded`, load reason `session_start` and `compact` | OPEN-BUILDABLE | HOOK-22. `before_agent_start` gives `systemPromptOptions.contextFiles` (`system-prompt.d.ts:56`) with the path of each `CLAUDE.md` and `AGENTS.md`. The hook only observes, so the later moment does no harm. |
| EV-24 | `InstructionsLoaded`, load reasons `nested_traversal`, `path_glob_match` and `include` | GAP-PI | Pi 1.11.0 loads no file when the agent enters a folder, has no path rules, and has no `@` include. |
| EV-25 | `ConfigChange` | OPEN-BUILDABLE | `node:fs` can watch Pi's user and project `settings.json` and the skill folders. The sources `user_settings`, `project_settings` and `skills` have a Pi file. `local_settings` and `policy_settings` have none. A block cannot stop Pi from reading its own file. |
| EV-26 | `CwdChanged` | GAP-PI | A Pi session has one fixed working folder. A `cd` in Pi's bash tool ends with the call, so nothing changes. |
| EV-27 | `DirectoryAdded` | GAP-PI | Pi 1.11.0 has no `/add-dir` and no list of extra folders. |
| EV-28 | `FileChanged` | OPEN-BUILDABLE | HOOK-18. `node:fs` can watch the named files from `session_start` to `session_shutdown`. Pi ships the same kind of watcher (`dist/utils/fs-watch.js`). |
| EV-29 | `WorktreeCreate`, for a direct `subagent` call with `worktree: true` | OPEN-BUILDABLE | The `tool_call` handler can run the hook, then replace `worktree: true` with `cwd: <path>`. Both are parameters of the `subagent` tool. Needs a trial. |
| EV-30 | `WorktreeCreate`, for a workflow child | GAP-COMPANION | pi-subagents 0.91.0 keeps only changes of `task` and `agent` in a `subagent_launch` call (`docs/workflows.md:155`). Its `worktreeSetupHook` is a user setting and does not replace git. pi-dynamic-workflows 3.19.1 makes the worktree itself (`src/worktree.ts`) with no event. |
| EV-31 | `WorktreeRemove` | GAP-PI | Claude Code runs it for a worktree session, `ExitWorktree` and a background session. It does not run it for a subagent. Pi 1.11.0 has none of the three. |
| EV-32 | `PreCompact` | SHIPPED | `EXT/bridges/hooks/payloads/pre-compact.ts:30`, `F/hook/session.feature:112,180` |
| EV-33 | `PostCompact` | SHIPPED | `EXT/bridges/hooks/payloads/post-compact.ts:32`, `F/hook/compaction.feature:7,29` |
| EV-34 | `PreModelSwitch` | OPEN-BUILDABLE | HEVT-04 closed this as a Pi gap. Pi has no event before the switch, but `model_select` carries `previousModel`, and `pi.setModel(previousModel)` undoes the switch (`types.d.ts:1389`). `EXT/shared/own-model-switch.ts` already marks our own switches. Limit: the new model is active for the time of the hook. |
| EV-35 | `PostModelSwitch` | SHIPPED | `EXT/bridges/hooks/payloads/post-model-switch.ts:43`, `F/hook/model-switch.feature:11,77,119` |
| EV-36 | Tool, start and stop hooks in an agent of pi-dynamic-workflows | GAP-COMPANION | Version 3.19.1 starts its agents with `noExtensions: true` (`src/agent.ts:1000`). Only paths that the user lists as provider middleware load. |
| EV-37 | `Elicitation`, server under pi-mcp-adapter | GAP-COMPANION | 7.0.1 answers through its own `ui.select` and `ui.input` calls (`init.ts:197`). It emits no event and takes no answer from outside. |
| EV-38 | `Elicitation`, server under Pi's built-in MCP | GAP-PI | The built-in MCP does not support elicitation (`docs/mcp.md:115`). |
| EV-39 | `ElicitationResult` | GAP-COMPANION | Same as EV-37. |

## 2. Common stdin fields

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| CI-01 | `session_id` | SHIPPED | `EXT/bridges/hooks/translation-context.ts` |
| CI-02 | `transcript_path` | SHIPPED-WITH-LIMIT | A session with `--no-session` sends an empty string, because it has no file. The file has Pi's format. The limit is Pi's (D-CF5-07). |
| CI-03 | `cwd` | SHIPPED | All files in `EXT/bridges/hooks/payloads/` |
| CI-04 | `hook_event_name` | SHIPPED | Same |
| CI-05 | `prompt_id` | OPEN-BUILDABLE | The bridge can make a UUID on each `input` event and keep it for the turn. Claude Code's is a UUID too, absent before the first prompt. |
| CI-06 | `scratchpad_dir` | OPEN-BUILDABLE | Pi has no scratch folder. The field is optional and names a folder for temporary files. The extension can make one with `node:fs` in its own data folder and name it. The model would not know the folder unless we tell it. |
| CI-07 | `permission_mode` | DECLINED | D-PG6-11, confirmed by the maintainer. Pi has no permission modes. |
| CI-08 | `effort.level` | SHIPPED-WITH-LIMIT | Sent where Claude Code sends it, `F/hook/tool-use.feature:1957`. Pi's levels `off` and `minimal` have no Claude name, so the field is absent there. The limit cannot be closed. |
| CI-09 | `model` on events other than `SessionStart` | OPEN-BUILDABLE | New in 2.1.345. `ctx.model` gives the id. |
| CI-10 | `context_window.context_window_size` | OPEN-BUILDABLE | New in 2.1.345. `ctx.getContextUsage()` (`types.d.ts:274`) and `ctx.model.contextWindow` give the size. |
| CI-11 | `agent_id` | SHIPPED | `F/hook/foreground-children.feature:8` |
| CI-12 | `agent_type` | SHIPPED | Same |

## 3. Stdin fields per event

| ID | Event and field | State | Evidence, limit or API |
|---|---|---|---|
| IE-01 | SessionStart `source` | SHIPPED | `EXT/bridges/hooks/payloads/session-start.ts:92` |
| IE-02 | SessionStart `model` | SHIPPED | `F/hook/session.feature:135` |
| IE-03 | SessionStart `session_title` | SHIPPED | `F/hook/session.feature:135,465` |
| IE-04 | SessionStart `agent_type` | NOT-APPLICABLE | It names the agent of `claude --agent`. Pi has no such start option, and the field is optional. |
| IE-05 | SessionStart `seconds_since_last_response` | OPEN-BUILDABLE | The time of the last assistant message is in `ctx.sessionManager.getEntries()`. |
| IE-06 | SessionStart `context_tokens` | OPEN-BUILDABLE | `ctx.getContextUsage()` |
| IE-07 | SessionStart `prompt_cache_likely_expired` | OPEN-BUILDABLE | `EXT/bridges/hooks/model-switch-cost.ts` already works out the cache life. |
| IE-08 | SessionStart `estimated_cache_write_usd` | OPEN-BUILDABLE | Same file |
| IE-09 | SessionEnd `reason` | SHIPPED | `EXT/bridges/hooks/payloads/session-end.ts:49`. `logout` never occurs on Pi. |
| IE-10 | UserPromptSubmit `prompt` | SHIPPED | `EXT/bridges/hooks/payloads/user-prompt-submit.ts:32` |
| IE-11 | UserPromptSubmit `session_title` | SHIPPED | `F/hook/session.feature:159` |
| IE-12 | UserPromptSubmit `attachments` | OPEN-BUILDABLE | New in 2.1.348. The `input` event has `images`. A document has no Pi source. |
| IE-13 | UserPromptSubmit `source` | OPEN-BUILDABLE | In the SDK types, not in the docs. The `input` event has `source` with `interactive`, `rpc` and `extension`, for `user`, `sdk` and `system`. |
| IE-14 | UserPromptExpansion `expansion_type` | SHIPPED-WITH-LIMIT | Always `slash_command` (`user-prompt-expansion.ts:57`). `mcp_prompt` needs MCP prompts as commands, which belongs to the MCP ledger. |
| IE-15 | UserPromptExpansion `command_name` | SHIPPED | `F/hook/prompt-expansion.feature:82` |
| IE-16 | UserPromptExpansion `command_args` | SHIPPED | Same |
| IE-17 | UserPromptExpansion `command_source` | SHIPPED | Same |
| IE-18 | UserPromptExpansion `prompt` | SHIPPED | `user-prompt-expansion.ts:61` |
| IE-19 | Tool events `tool_name` | SHIPPED | `EXT/domain/components/hook-tool-names.ts` |
| IE-20 | Tool events `tool_input` | SHIPPED | `F/hook/tool-use.feature:1359,1388,1417,1721,1750` |
| IE-21 | Tool events `tool_use_id` | SHIPPED | `F/hook/tool-use.feature:864` |
| IE-22 | Tool events `mcp_server`, plugin server | SHIPPED | `F/hook/mcp-tool-names.feature:38,61` |
| IE-23 | Tool events `mcp_server`, the user's own server | QUESTION | HOOKMCPSERVERSCOPE-01. D-PG6-07 leaves it out. The extension can read the user and project `mcp.json` files that name the server, so no API is missing. |
| IE-24 | PostToolUse `tool_response` | SHIPPED-WITH-LIMIT | `F/hook/tool-use.feature:1809,1834,1907,1932`. Pi's bash joins stdout and stderr. HOOKRESULT-01 holds the other missing facts. A bash tool of our own could close part of it. |
| IE-25 | PostToolUse `tool_response.bashEditDiff` | OPEN-BUILDABLE | Claude Code compares the git state around a Bash call, and only when `bashEditDiffEnabled` or its variable is on. The extension can do the same in `tool_call` and `tool_result` with `EXT/platform/git.ts`. It costs git runs on each call. |
| IE-26 | PostToolUse of `Agent`: `status`, `agentId`, `content`, `resolvedModel`, `totalDurationMs`, `totalToolUseCount` | SHIPPED | `EXT/bridges/hooks/tool-result-agent.ts:35`, `F/hook/agent-tool.feature:8,74` |
| IE-27 | PostToolUse of `Agent`: `totalTokens`, `usage`, `modelsUsed` | OPEN-BUILDABLE | Our page says they are left out and names SAGAP-05. The result of a finished child has `usage` with input, output and cache tokens, and `model` (pi-subagents 0.91.0, `SingleResult` in `src/shared/types.d.ts`). |
| IE-27a | PostToolUse of a background `Agent`: `agentId` | GAP-COMPANION | SAGAP-05. The launch result of pi-subagents 0.91.0 gives a run id and no child session id. |
| IE-27b | PostToolUse of a background `Agent`: `outputFile` | OPEN-BUILDABLE | The launch result names the run folder (`asyncDir`), which holds the output log. The file name needs a check. |
| IE-28 | PostToolUse and PostToolUseFailure `duration_ms` | SHIPPED-WITH-LIMIT | The value can hold the time of other extensions' handlers. `tool_execution_end.durationMs` is exact, but Pi sends it after `tool_result`. The limit is Pi's. |
| IE-29 | PostToolUseFailure `error` | SHIPPED | `F/hook/tool-failure.feature:71` |
| IE-30 | PostToolUseFailure `is_interrupt` | SHIPPED | Always `false`. An interrupt runs no such hook, as upstream (D-BG-402, `F/hook/tool-failure.feature:94`). |
| IE-31 | Notification `message` | SHIPPED | `EXT/bridges/hooks/payloads/notification.ts:40` |
| IE-32 | Notification `notification_type` | SHIPPED | Same file |
| IE-33 | Notification `title` | SHIPPED | Optional, and Claude Code sends none for `idle_prompt` (D-RG9-02). |
| IE-34 | SubagentStop `stop_hook_active` | SHIPPED | `EXT/bridges/hooks/payloads/subagent-stop.ts:50` |
| IE-35 | SubagentStop `agent_transcript_path` | SHIPPED | Same file |
| IE-36 | SubagentStop `last_assistant_message` | SHIPPED | Same file |
| IE-37 | Stop `stop_hook_active` | SHIPPED | `EXT/bridges/hooks/payloads/stop.ts:42` |
| IE-38 | Stop `last_assistant_message` | SHIPPED | Same file |
| IE-39 | Stop and SubagentStop `background_tasks` | OPEN-BUILDABLE | pi-subagents answers `status` on its bus event `subagents:rpc:v1:request`. Our `EXT/platform/subagent-bus.ts` already counts the background runs. Pi has no background shell to list. |
| IE-40 | Stop and SubagentStop `session_crons` | OPEN-BUILDABLE | The same bus takes `manage` with `schedule.list`. |
| IE-41 | StopFailure `error` | SHIPPED-WITH-LIMIT | `F/hook/stop-failure.feature:27`. Pi's error text never names `oauth_org_not_allowed`, `account_on_hold`, `verification_required` or `cloud_credential_error`. The limit is Pi's. |
| IE-42 | StopFailure `error_details` | SHIPPED | `stop-failure.ts:61` |
| IE-43 | StopFailure `last_assistant_message` | SHIPPED | `F/hook/stop-failure.feature:257` |
| IE-44 | PreCompact `trigger` | SHIPPED | `F/hook/session.feature:264` |
| IE-45 | PreCompact `custom_instructions` | SHIPPED | `F/hook/session.feature:112` |
| IE-46 | PostCompact `trigger` | SHIPPED | `F/hook/compaction.feature:7` |
| IE-47 | PostCompact `compact_summary` | SHIPPED | `post-compact.ts:42` |
| IE-48 | PostModelSwitch `from_model`, `to_model`, `requested_model` | SHIPPED | `F/hook/model-switch.feature:11` |
| IE-49 | PostModelSwitch `source` | SHIPPED-WITH-LIMIT | `command`, `picker`, `sdk` and `resume`. Never `auto`, because Pi does not change the model by itself. |
| IE-50 | PostModelSwitch `context_tokens`, `prompt_cache_warm`, `cache_ttl`, `estimated_cache_write_usd` | SHIPPED | `F/hook/model-switch.feature:140,163,209` |
| IE-51 | PostModelSwitch `pricing` | GAP-PI | `Model.cost` in Pi 1.11.0 does not say whether the price is Pi's own or the user's. |

### Fields of the events that we do not run

Each row takes the state of its event, unless the field itself has no source.

| ID | Event and field | State | Source of the value |
|---|---|---|---|
| IE-60 | Setup `trigger` | OPEN-BUILDABLE | From the flag, EV-02. |
| IE-61 | InstructionsLoaded `file_path` | OPEN-BUILDABLE | `contextFiles[].path` |
| IE-62 | InstructionsLoaded `memory_type` | OPEN-BUILDABLE | From the path: the agent folder is `User`, a project path is `Project`. `Local` and `Managed` do not occur. |
| IE-63 | InstructionsLoaded `load_reason` | OPEN-BUILDABLE | `session_start` and `compact` only, EV-24. |
| IE-64 | InstructionsLoaded `globs` | GAP-PI | Pi 1.11.0 has no path rules. |
| IE-65 | InstructionsLoaded `trigger_file_path` | GAP-PI | Pi loads no file on a file access. |
| IE-66 | InstructionsLoaded `parent_file_path` | GAP-PI | Pi has no `@` include. |
| IE-67 | PreSkillShellCommand `tool_name` | OPEN-BUILDABLE | `Bash` or `PowerShell`, known to `EXT/platform/prompt-shell.ts:36`. |
| IE-68 | PreSkillShellCommand `tool_input.command` | OPEN-BUILDABLE | Same |
| IE-69 | PreSkillShellCommand `tool_use_id` | OPEN-BUILDABLE | An id that we make. |
| IE-70 | PreSkillShellCommand `command_name` | OPEN-BUILDABLE | The name of the skill or command. |
| IE-71 | PreSkillShellCommand `command_source` | OPEN-BUILDABLE | `plugin` |
| IE-72 | PreSkillShellCommand `invoked_by` | OPEN-BUILDABLE | A typed line is `user`. A model start is `claude`. |
| IE-73 | MessageDisplay `turn_id` | OPEN-BUILDABLE | An id that we make at `turn_start`. |
| IE-74 | MessageDisplay `message_id` | OPEN-BUILDABLE | An id that we make at `message_start`. |
| IE-75 | MessageDisplay `index` | OPEN-BUILDABLE | A count that we keep. |
| IE-76 | MessageDisplay `final` | OPEN-BUILDABLE | `message_end` |
| IE-77 | MessageDisplay `delta` | OPEN-BUILDABLE | `assistantMessageEvent` of `message_update` |
| IE-78 | PermissionRequest `tool_name` | OPEN-BUILDABLE | Known at both dialogs of EV-08. |
| IE-79 | PermissionRequest `tool_input` | OPEN-BUILDABLE | Same |
| IE-80 | PermissionRequest `mcp_server` | OPEN-BUILDABLE | The adapter event has `serverName`. |
| IE-81 | PermissionRequest `permission_suggestions` | GAP-PI | Pi 1.11.0 has no permission rules to suggest. |
| IE-82 | PostToolBatch `tool_calls[].tool_name` | OPEN-BUILDABLE | `turn_end.toolResults` |
| IE-83 | PostToolBatch `tool_calls[].tool_input` | OPEN-BUILDABLE | The tool calls of `turn_end.message` |
| IE-84 | PostToolBatch `tool_calls[].tool_use_id` | OPEN-BUILDABLE | Same |
| IE-85 | PostToolBatch `tool_calls[].tool_response` | OPEN-BUILDABLE | `turn_end.toolResults` |
| IE-86 | PermissionDenied `tool_name` | GAP-PI | No classifier, EV-09. |
| IE-87 | PermissionDenied `tool_input` | GAP-PI | No classifier, EV-09. |
| IE-88 | PermissionDenied `tool_use_id` | GAP-PI | No classifier, EV-09. |
| IE-89 | PermissionDenied `reason` | GAP-PI | No classifier, EV-09. |
| IE-90 | PermissionDenied `mcp_server` | GAP-PI | No classifier, EV-09. |
| IE-91 | TaskCreated and TaskCompleted `task_id` | QUESTION | EV-17 |
| IE-92 | TaskCreated and TaskCompleted `task_subject` | QUESTION | EV-17 |
| IE-93 | TaskCreated and TaskCompleted `task_description` | QUESTION | EV-17 |
| IE-94 | TaskCreated and TaskCompleted `teammate_name` | QUESTION | EV-17 |
| IE-95 | TaskCreated and TaskCompleted `team_name` | QUESTION | EV-17 |
| IE-96 | TeammateIdle `teammate_name` | GAP-COMPANION | EV-22 |
| IE-97 | TeammateIdle `team_name` | GAP-COMPANION | EV-22 |
| IE-98 | Interrupt `source` | OPEN-BUILDABLE | `user` only. |
| IE-99 | Interrupt `reason` | OPEN-BUILDABLE | `stop`. A denied `ask` of ours can be `permission_denied`. |
| IE-100 | Interrupt `via` | GAP-PI | Pi does not say which client stopped the run. The field is optional. |
| IE-101 | ConfigChange `source` | OPEN-BUILDABLE | From the watched path. |
| IE-102 | ConfigChange `file_path` | OPEN-BUILDABLE | The watched path. |
| IE-103 | CwdChanged `old_cwd` | GAP-PI | EV-26 |
| IE-104 | CwdChanged `new_cwd` | GAP-PI | EV-26 |
| IE-105 | DirectoryAdded `directory` | GAP-PI | EV-27 |
| IE-106 | DirectoryAdded `source` | GAP-PI | EV-27 |
| IE-107 | FileChanged `file_path` | OPEN-BUILDABLE | The watched path. |
| IE-108 | FileChanged `event` | OPEN-BUILDABLE | `change`, `add` or `unlink`, from a `stat` after each watcher event. |
| IE-109 | WorktreeCreate `name` | OPEN-BUILDABLE | A slug that we make, for a direct `subagent` call. |
| IE-110 | WorktreeRemove `worktree_path` | GAP-PI | EV-31 |
| IE-111 | PreModelSwitch `from_model` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-112 | PreModelSwitch `to_model` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-113 | PreModelSwitch `requested_model` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-114 | PreModelSwitch `context_tokens` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-115 | PreModelSwitch `prompt_cache_warm` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-116 | PreModelSwitch `cache_ttl` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-117 | PreModelSwitch `estimated_cache_write_usd` | OPEN-BUILDABLE | The code of `PostModelSwitch` builds it. |
| IE-118 | PreModelSwitch `source` | OPEN-BUILDABLE | `command`, `picker` and `sdk` |
| IE-119 | PreModelSwitch `pricing` | GAP-PI | Same as IE-51. |
| IE-120 | Elicitation `mcp_server_name` | GAP-COMPANION | EV-37 |
| IE-121 | Elicitation `message` | GAP-COMPANION | EV-37 |
| IE-122 | Elicitation `mode` | GAP-COMPANION | EV-37 |
| IE-123 | Elicitation `url` | GAP-COMPANION | EV-37 |
| IE-124 | Elicitation `elicitation_id` | GAP-COMPANION | EV-37 |
| IE-125 | Elicitation `requested_schema` | GAP-COMPANION | EV-37 |
| IE-126 | ElicitationResult `mcp_server_name` | GAP-COMPANION | EV-39 |
| IE-127 | ElicitationResult `action` | GAP-COMPANION | EV-39 |
| IE-128 | ElicitationResult `mode` | GAP-COMPANION | EV-39 |
| IE-129 | ElicitationResult `elicitation_id` | GAP-COMPANION | EV-39 |
| IE-130 | ElicitationResult `content` | GAP-COMPANION | EV-39 |

## 4. Output fields

### Fields that every event may give

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| OU-01 | `continue: false` on PreToolUse, UserPromptSubmit, UserPromptExpansion, Stop and SubagentStop | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:297`, `F/hook/tool-use.feature:1566`, `F/hook/messages.feature:183,266` |
| OU-02 | `continue: false` on PostToolUse and PostToolUseFailure | OPEN-BUILDABLE | HOOKPOSTSTOP-01. Today it is a debug line (`EXT/bridges/hooks/event-adapters.ts:552`). `ctx.abort()` stops the run. The run then counts as aborted, so `Stop` hooks do not run. |
| OU-03 | `stopReason` | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:298`, `F/hook/messages.feature:286` |
| OU-04 | `suppressOutput` | SHIPPED | Claude Code's docs say that it has no effect. `EXT/bridges/hooks/wire-protocol.ts:285` accepts it. |
| OU-05 | `systemMessage` | SHIPPED | `F/hook/messages.feature:7,53,83` |
| OU-06 | `decision: "block"` | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:302`, `F/hook/tool-use.feature:1589` |
| OU-07 | `decision: "approve"` | SHIPPED | The old word for allow. It changes nothing on Pi, which never asks. |
| OU-08 | `reason` | SHIPPED | `F/hook/prompt-and-stop.feature:8,63` |
| OU-09 | `terminalSequence`: the title sequences OSC 0 and OSC 2 | OPEN-BUILDABLE | `ctx.ui.setTitle()` sets the terminal title. |
| OU-10 | `terminalSequence`: OSC 1, 9, 99, 777 and the bell | QUESTION | No Pi method sends them. Node can write them to the terminal, but the rule IL-2 forbids `process.stdout` in the extension. A write while Pi draws needs a trial too. |
| OU-11 | `{"async": true}` on stdout, which moves a running hook to the background | OPEN-BUILDABLE | We read only the declared `async` field. The hook process is ours, so `EXT/bridges/hooks/dispatch-exec.ts` can hand it to `async-rewake/registry.ts` when the first line arrives. |
| OU-12 | `asyncTimeout` beside it | OPEN-BUILDABLE | Same place |
| OU-13 | Top-level `additionalContext` is not read | SHIPPED | As upstream. `F/hook/model-switch.feature:370` |
| OU-14 | A wrong `hookSpecificOutput.hookEventName` makes the whole output invalid | OPEN-BUILDABLE | `EXT/bridges/hooks/wire-protocol.ts:228` ignores only `suppressOriginalPrompt`. The check is ours to make. No row in `.planning/BACKLOG.md` holds it. |
| OU-15 | JSON that breaks the event's output schema is a failure under `onFailure: "block"` | OPEN-BUILDABLE | HOOKSCHEMAFAIL-01. MCP tool hooks have the check already (`hookOutputForm`). |
| OU-16 | Several JSON lines on stdout read as plain text | OPEN-BUILDABLE | HOOKJSONLINES-01. The reading of stdout is ours. Needs an upstream probe first. |
| OU-17 | Text over 10,000 characters goes to a file with a 2,000-character preview | SHIPPED | `EXT/bridges/hooks/context-cap.ts:16,18`, `F/hook/additional-context.feature:120` |
| OU-18 | Plain stdout is context on SessionStart, UserPromptSubmit, UserPromptExpansion and PostModelSwitch | SHIPPED | `F/hook/additional-context.feature:28`, `F/hook/model-switch.feature:349` |

### `hookSpecificOutput`, per event

| ID | Event and field | State | Evidence, limit or API |
|---|---|---|---|
| OH-01 | SessionStart `additionalContext` | SHIPPED | `F/hook/additional-context.feature:140,183,279` |
| OH-02 | SessionStart `initialUserMessage` | OPEN-BUILDABLE | `pi.sendUserMessage` (`types.d.ts:1343`) in print, JSON and RPC mode. Pi sends the command-line prompt after `session_start` (`dist/modes/print-mode.js:73,111`), which is the upstream order. Needs a trial, because `sendUserMessage` does not wait for the turn. |
| OH-03 | SessionStart `sessionTitle` | OPEN-BUILDABLE | HOOK-12. `pi.setSessionName` (`types.d.ts:1355`). |
| OH-04 | SessionStart `watchPaths` | OPEN-BUILDABLE | With EV-28 |
| OH-05 | SessionStart `reloadSkills` | OPEN-BUILDABLE | Pi runs `session_start` first and asks for resources after it (`dist/core/agent-session.js:2872`). So our `resources_discover` answer can name a skill or command that the hook just wrote to Pi's folders. Needs a check that no skill is listed twice. |
| OH-06 | Setup `additionalContext` | NOT-APPLICABLE | Claude Code accepts the field and throws it away. |
| OH-07 | UserPromptSubmit `additionalContext` | SHIPPED | `F/hook/additional-context.feature:7,49,77`. HOOKFOLLOWUP-01 lists four rare queue cases that lose it. They can be closed. |
| OH-08 | UserPromptSubmit `sessionTitle` | OPEN-BUILDABLE | HOOK-12. Same method as OH-03. Our page does not list this field. |
| OH-09 | UserPromptSubmit `suppressOriginalPrompt` | SHIPPED | `F/hook/messages.feature:142` |
| OH-10 | UserPromptExpansion `additionalContext` | SHIPPED | `F/hook/prompt-expansion.feature:220` |
| OH-11 | UserPromptExpansion `suppressOriginalPrompt` | SHIPPED | `F/hook/prompt-expansion.feature:53` |
| OH-12 | PreToolUse `permissionDecision: "allow"` | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:361`. Pi never asks, so it changes nothing by itself. |
| OH-13 | PreToolUse `permissionDecision: "allow"` skips pi-mcp-adapter's approval dialog | OPEN-BUILDABLE | The adapter's approval event takes `allow_once` from a handler (`tool-approval.ts:150` of 7.0.1). |
| OH-14 | PreToolUse `permissionDecision: "deny"` | SHIPPED | `F/hook/tool-use.feature:901` |
| OH-15 | PreToolUse `permissionDecision: "ask"` | SHIPPED | `EXT/bridges/hooks/event-adapters.ts:325`, `F/hook/tool-use.feature:1332` |
| OH-16 | PreToolUse `permissionDecision: "defer"` | GAP-PI | D-CF5-11. Print mode only. Pi 1.11.0 cannot end a run with an open tool call and take it up again. |
| OH-17 | PreToolUse `permissionDecisionReason` | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:363` |
| OH-18 | PreToolUse `updatedInput` | SHIPPED | `F/hook/tool-use.feature:1537` |
| OH-19 | PreToolUse `additionalContext` | SHIPPED | `F/hook/tool-use.feature:1643,1671` |
| OH-20 | PreToolUse `permissionDisplay` | NOT-APPLICABLE | The SDK types mark it as internal to the Claude desktop app. |
| OH-21 | PostToolUse `additionalContext` | SHIPPED | `F/hook/tool-use.feature:1643` |
| OH-22 | PostToolUse `updatedToolOutput` | SHIPPED | `F/hook/tool-use.feature:1616,296,499` |
| OH-23 | PostToolUse `updatedMCPToolOutput` | SHIPPED | `F/hook/tool-use.feature:12,182,265` |
| OH-24 | PostToolUse `classifierContext` | GAP-PI | It is text for the auto-mode classifier. Pi has none. |
| OH-25 | PostToolUseFailure `additionalContext` | SHIPPED | `F/hook/tool-failure.feature:199` |
| OH-26 | PostToolBatch `additionalContext` | OPEN-BUILDABLE | `turn_end` may return entries for the next model call. |
| OH-27 | Notification `additionalContext` | NOT-APPLICABLE | Claude Code throws it away. So do we. |
| OH-28 | SubagentStart `additionalContext` | SHIPPED | `EXT/bridges/hooks/subagent-start.ts` |
| OH-29 | SubagentStop `additionalContext` | SHIPPED | `EXT/bridges/hooks/settle.ts` |
| OH-30 | Stop `additionalContext` | SHIPPED | `F/hook/prompt-and-stop.feature:124` |
| OH-31 | PostModelSwitch `additionalContext` | SHIPPED | `F/hook/model-switch.feature:320` |
| OH-32 | PreModelSwitch `permissionDecision` | OPEN-BUILDABLE | `deny` switches back. `ask` uses `ctx.ui.confirm`. |
| OH-33 | PreModelSwitch `permissionDecisionReason` | OPEN-BUILDABLE | With EV-34 |
| OH-34 | PreSkillShellCommand `permissionDecision` | OPEN-BUILDABLE | With EV-06 |
| OH-35 | PreSkillShellCommand `permissionDecisionReason` | OPEN-BUILDABLE | With EV-06 |
| OH-36 | PreSkillShellCommand `updatedInput` | OPEN-BUILDABLE | Claude Code never applies it. It blocks the command instead. |
| OH-37 | PermissionRequest `decision.behavior` | OPEN-BUILDABLE | With EV-08 |
| OH-38 | PermissionRequest `decision.updatedInput` | OPEN-BUILDABLE | For our own dialog. The adapter's answer has no place for a new input. |
| OH-39 | PermissionRequest `decision.message` | OPEN-BUILDABLE | The adapter takes `{decision: "deny", reason}`. |
| OH-40 | PermissionRequest `decision.interrupt` | OPEN-BUILDABLE | `ctx.abort()` |
| OH-41 | PermissionRequest `decision.updatedPermissions` | GAP-PI | Pi has no permission rules and no permission modes to change. |
| OH-42 | PermissionDenied `retry` | GAP-PI | With EV-09 |
| OH-43 | CwdChanged `watchPaths` | GAP-PI | With EV-26 |
| OH-44 | FileChanged `watchPaths` | OPEN-BUILDABLE | With EV-28 |
| OH-45 | WorktreeCreate `worktreePath`, or the path on stdout | OPEN-BUILDABLE | With EV-29 |
| OH-46 | MessageDisplay `displayContent` | OPEN-BUILDABLE | With EV-13 |
| OH-47 | Elicitation `action`, `content` | GAP-COMPANION | With EV-37 |
| OH-48 | ElicitationResult `action`, `content` | GAP-COMPANION | With EV-39 |
| OH-49 | PreCompact: stdout is an instruction for the summary | GAP-PI | HOOKPRECOMPACT-01. `session_before_compact` returns only `cancel` or a finished `compaction`. The extension could run Pi's exported `compact()` itself with the text and return the result. That would replace Pi's own compaction call, its retries and its settings, so it needs a trial and a decision. |

## 5. Exit codes

Exit 0 is a success. Exit 2 has the meaning below. Any other code is an error that does not block.

| ID | Event | Exit 2 in Claude Code | State | Evidence or API |
|---|---|---|---|---|
| EX-01 | PreToolUse | blocks the call | SHIPPED | `F/hook/tool-use.feature:928` |
| EX-02 | UserPromptSubmit | blocks the prompt | SHIPPED | `F/hook/failures.feature:7`, `F/hook/messages.feature:122` |
| EX-03 | UserPromptExpansion | blocks the expansion | SHIPPED | `F/hook/prompt-expansion.feature:8` |
| EX-04 | Stop | the run goes on | SHIPPED | `F/hook/prompt-and-stop.feature:39` |
| EX-05 | SubagentStop | the subagent goes on | SHIPPED | `EXT/bridges/hooks/settle.ts` |
| EX-06 | PreCompact | blocks the compaction | SHIPPED | `F/hook/session.feature:180` |
| EX-07 | PostToolUse | stderr to the model | SHIPPED | `EXT/bridges/hooks/event-adapters.ts:533` |
| EX-08 | PostToolUseFailure | stderr to the model | SHIPPED | `F/hook/tool-failure.feature:269` |
| EX-09 | SessionStart | stderr to the user | SHIPPED | `F/hook/messages.feature:163` |
| EX-10 | SessionEnd | stderr to the user | SHIPPED | `F/hook/session-end.feature:157` |
| EX-11 | SubagentStart | stderr to the user | SHIPPED | `EXT/bridges/hooks/subagent-start.ts` |
| EX-12 | PostCompact | stderr to the user | SHIPPED | `F/hook/compaction.feature:29,92` |
| EX-13 | PostModelSwitch | stderr to the user | SHIPPED | `F/hook/model-switch.feature:574` |
| EX-14 | StopFailure | ignored | SHIPPED | `F/hook/stop-failure.feature:102` |
| EX-15 | Notification | ignored | SHIPPED | D-RG9-02 |
| EX-16 | PreSkillShellCommand | blocks the command | OPEN-BUILDABLE | EV-06 |
| EX-17 | PostToolBatch | stops the loop before the next model call | OPEN-BUILDABLE | EV-12 |
| EX-18 | PreModelSwitch | blocks the switch | OPEN-BUILDABLE | EV-34 |
| EX-19 | ConfigChange | the change is not applied | GAP-PI | An extension cannot stop Pi 1.11.0 from reading its settings. The hook can still run (EV-25). |
| EX-20 | WorktreeCreate | any code but 0 fails the creation | OPEN-BUILDABLE | EV-29, by blocking the `subagent` call |
| EX-21 | WorktreeRemove | any code but 0 is an error | GAP-PI | EV-31 |
| EX-22 | TeammateIdle | the teammate goes on | GAP-COMPANION | EV-22 |
| EX-23 | TaskCreated | the task is taken back | QUESTION | EV-17 |
| EX-24 | TaskCompleted | the task stays open | QUESTION | EV-17 |
| EX-25 | Elicitation | declines | GAP-COMPANION | EV-37 |
| EX-26 | ElicitationResult | declines | GAP-COMPANION | EV-39 |
| EX-27 | PermissionRequest | no decision | OPEN-BUILDABLE | EV-08 |
| EX-28 | PermissionDenied | ignored | GAP-PI | EV-09 |
| EX-29 | Setup | stderr to the user | OPEN-BUILDABLE | EV-02 |
| EX-30 | InstructionsLoaded | ignored | OPEN-BUILDABLE | EV-23 |
| EX-31 | MessageDisplay | ignored, the text stays | OPEN-BUILDABLE | EV-13 |
| EX-32 | Interrupt | ignored | OPEN-BUILDABLE | EV-21 |
| EX-33 | CwdChanged | stderr to the user | GAP-PI | EV-26 |
| EX-34 | DirectoryAdded | debug log | GAP-PI | EV-27 |
| EX-35 | FileChanged | stderr to the user | OPEN-BUILDABLE | EV-28 |

| ID | Other exit rule | State | Evidence, limit or API |
|---|---|---|---|
| EX-40 | A code other than 0 and 2 shows `<label> hook error` and does not block | SHIPPED | `F/hook/failures.feature:58` |
| EX-41 | The same notice for a failed SessionEnd hook | OPEN-BUILDABLE | HOOKERRNOTE-01. Claude Code writes it to stderr after the session. Our notice channel is still open in `session_shutdown`. |
| EX-42 | A JSON deny counts at any exit code | SHIPPED | `F/hook/tool-use.feature:901` |
| EX-43 | Exit 2 with a missing script does not block on Stop and UserPromptSubmit | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:80`, `F/hook/failures.feature:84,110` |
| EX-44 | The same rule on SubagentStop | SHIPPED | `EXT/bridges/hooks/wire-protocol.ts:74`. Our page leaves SubagentStop out. |
| EX-45 | The missing-script rule after a timeout | OPEN-BUILDABLE | HOOKTIMEDOUTEXIT2-01. In our own code. |
| EX-46 | At most 8 Stop blocks in a row, and a tool call resets the count | SHIPPED | `F/hook/prompt-and-stop.feature:178,218` |
| EX-47 | `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` changes the 8, and `0` turns it off | OPEN-BUILDABLE | HOOK-13 asked for it. D-PG5-04, a planning note and not a row of PROJECT.md, left it out. It is one read of `process.env` in `EXT/bridges/hooks/runtime.ts`. |
| EX-48 | A blocking Stop hook shows a notice to the user | OPEN-BUILDABLE | HOOKSTOPNOTE-01. `notifyHookNotice`. |
| EX-49 | A timed-out UserPromptSubmit hook shows a notice | OPEN-BUILDABLE | HOOKTIMEOUTNOTE-01. Same function. |
| EX-50 | Notices are errors, warnings or information | OPEN-BUILDABLE | HOOKSEV-01. `ctx.ui.notify` takes a severity. |

## 6. Handler types and their fields

### Types

| ID | Type or rule | State | Evidence, limit or API |
|---|---|---|---|
| HT-01 | `command` | SHIPPED | `EXT/bridges/hooks/dispatch-exec.ts`, `F/hook/process.feature:7` |
| HT-02 | `http` | SHIPPED | `EXT/bridges/hooks/http-exec.ts`, `F/hook/http.feature:30` |
| HT-03 | `mcp_tool` with pi-mcp-adapter | SHIPPED | `EXT/bridges/hooks/mcp-tool-exec.ts`, `F/hook/mcp-tool-hooks.feature:9` |
| HT-04 | `mcp_tool` with Pi's built-in MCP | GAP-PI | MCPTOOLHOOK-04. Pi 1.11.0 and 1.12.0 give an event handler no call to an MCP tool. |
| HT-05 | `prompt` | SHIPPED | `EXT/bridges/hooks/dispatch-prompt.ts`, `F/hook/prompt-hooks.feature:69` |
| HT-06 | `agent` | SHIPPED | `EXT/bridges/hooks/dispatch-agent.ts`, `F/hook/agent-hooks.feature:45`. It needs pi-subagents. |
| HT-07 | `agent` on SubagentStop | GAP-COMPANION | D-RG13-04. A background child runs its own SubagentStop hooks, and pi-subagents 0.91.0 starts no nested structured child there. For a child in Pi's own process the main session could run the check, so part of this may be closable. |
| HT-08 | Which types run on which event | SHIPPED | `EVENT_HANDLER_TYPES` in `EXT/domain/components/hooks/handler-types.ts`, `F/hook/handler-types.feature:142,209` |
| HT-09 | At most 12 prompt and agent hooks at once | SHIPPED | `EXT/bridges/hooks/dispatch.ts:277`, `F/hook/prompt-hooks.feature:660` |
| HT-10 | Equal hooks run once | SHIPPED | `EXT/bridges/hooks/dispatch.ts:237`, `F/hook/tool-use.feature:1165` |
| HT-11 | Matching hooks run in parallel | SHIPPED | `F/hook/tool-use.feature:1142` |

### Common fields

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| HF-01 | `type` | SHIPPED | `EXT/domain/components/hooks/schema.ts` |
| HF-02 | `if` | SHIPPED | Section 8 |
| HF-03 | `timeout` | SHIPPED | `EXT/bridges/hooks/timeout.ts`. Section 11 has each default. |
| HF-04 | `statusMessage` | OPEN-BUILDABLE | HOOK-17. `ctx.ui.setWorkingMessage()` (`types.d.ts:103`) changes the spinner text while a run is active. `ctx.ui.setStatus()` shows it in the footer at other times. |
| HF-05 | `once` in a skill | SHIPPED-WITH-LIMIT | `F/skill/hooks.feature:275`. A success removes the hook whatever its matcher is. In the recorded runs, Claude Code did so only when the matcher was the exact tool name. D-RG17-07 chose this. The limit can be closed. |
| HF-06 | `once` in a plugin's hooks file is ignored | SHIPPED | `F/hook/configuration.feature:196` |

### Fields of `command`

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| HF-10 | `command` | SHIPPED | `EXT/bridges/hooks/spawn-helpers.ts:97` |
| HF-11 | `args` | SHIPPED | `EXT/bridges/hooks/spawn-helpers.ts:82`, `F/hook/process.feature:7` |
| HF-12 | `shell: "bash"` on macOS and Linux | SHIPPED-WITH-LIMIT | Claude Code runs `sh`. We pass the word to `spawn`, so `bash` runs. With no `shell` we run `sh`, as Claude Code does. The limit can be closed in `spawn-helpers.ts:96`. |
| HF-13 | `shell: "powershell"` | SHIPPED-WITH-LIMIT | We pass the word to `spawn`. On macOS and Linux the program is named `pwsh`, so the hook does not start. The limit can be closed: `EXT/platform/prompt-shell.ts` already chooses the program for `!` commands. |
| HF-14 | The default shell on Windows: Git Bash, else PowerShell | OPEN-BUILDABLE | We use Node's default, which is `cmd.exe`. Pi exports `getShellConfig` and `getPowerShellConfig`. |
| HF-15 | On Windows without Git Bash, a failed PreToolUse hook blocks | OPEN-BUILDABLE | Follows from HF-14. The rule is in our own exit reader. |
| HF-16 | `shell` with a path | SHIPPED | More than upstream, which takes only `bash` and `powershell`. |
| HF-17 | `onFailure` | SHIPPED | `EXT/bridges/hooks/on-failure.ts`, `F/hook/failures.feature:7`, `F/hook/tool-use.feature:980`. OU-15 holds the one open case. |
| HF-18 | `async` | SHIPPED-WITH-LIMIT | `F/hook/async.feature:208,234`. The answer waits for the next model call. Claude Code can add it inside a running turn. D-BG-205 calls this a Pi gap. `pi.sendMessage` with `deliverAs: "steer"` reaches a running turn, as our `asyncRewake` does (`F/hook/async.feature:608`), so the limit can likely be closed. |
| HF-19 | `asyncRewake` | SHIPPED | `F/hook/async.feature:88,123,321` |
| HF-20 | `rewakeMessage` | SHIPPED | `F/hook/async.feature:123` |
| HF-21 | `rewakeSummary` | SHIPPED | `F/hook/async.feature:88` |

### Fields of `http`

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| HF-30 | `url` | SHIPPED | `F/hook/http.feature:30,121` |
| HF-31 | `headers` | SHIPPED | `EXT/bridges/hooks/http-headers.ts`, `F/hook/http-settings.feature:302` |
| HF-32 | `allowedEnvVars` | SHIPPED | Same scenario |
| HF-33 | `onFailure` | SHIPPED | `F/hook/http-answers.feature:329` |
| HF-34 | Setting `allowedHttpHookUrls` | SHIPPED | `EXT/persistence/config-io.ts:79`, `F/hook/http-settings.feature:46,181` |
| HF-35 | Setting `httpHookAllowedEnvVars` | SHIPPED | `EXT/persistence/config-io.ts:80` |

### Fields of `mcp_tool`

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| HF-40 | `server` | SHIPPED | `F/hook/mcp-tool-hooks.feature:75` |
| HF-41 | `tool` | SHIPPED | `F/hook/mcp-tool-hooks.feature:9` |
| HF-42 | `input` with `${path}` references | SHIPPED | `EXT/domain/components/hooks/mcp-tool-input.ts` |
| HF-43 | `onFailure` | SHIPPED | `EXT/bridges/hooks/on-failure.ts:125` |
| HF-44 | A second try when the server restarts (2.1.354) | DECLINED | D-RG14-05. The call may have run already. |
| HF-45 | The server's own error text | GAP-COMPANION | MCPTOOLHOOK-02. pi-mcp-adapter 7.0.1 drops the text. A draft request exists. |
| HF-46 | Stop the call at the timeout | GAP-COMPANION | MCPTOOLHOOK-01. The adapter's call event takes no cancel signal. A draft request exists. |

### Fields of `prompt` and `agent`

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| HF-50 | `prompt` with `$ARGUMENTS` | SHIPPED | `EXT/bridges/hooks/prompt-request.ts:9`, `F/hook/prompt-hooks.feature:319` |
| HF-51 | `prompt` hook `model` | SHIPPED | `EXT/bridges/hooks/hook-model.ts:33`, `F/hook/prompt-hooks.feature:357,394` |
| HF-52 | `prompt` hook `continueOnBlock` | SHIPPED | `F/hook/prompt-hooks.feature:138` |
| HF-53 | `agent` hook `model` | SHIPPED | `EXT/bridges/hooks/dispatch-agent.ts` |
| HF-54 | `agent` hook limit of 50 turns | SHIPPED | `EXT/bridges/hooks/agent-delegation.ts:67` |
| HF-55 | `agent` hook tools | SHIPPED-WITH-LIMIT | Only `read`, `grep`, `find` and `ls` (D-RG13-01, still open for the maintainer's review). Claude Code also gives Bash, Edit and Write. The limit is our choice. pi-subagents can give the child more tools. |

## 7. Matchers

| ID | Form | State | Evidence, limit or API |
|---|---|---|---|
| MA-01 | No matcher, `""` or `*` matches all | SHIPPED | `EXT/domain/components/hooks/matcher.ts:102` |
| MA-02 | An exact name | SHIPPED | Same |
| MA-03 | A list with `\|` or `,` | SHIPPED | `F/hook/matchers.feature:6` |
| MA-04 | A regular expression on tool events | SHIPPED | `F/hook/matchers.feature:70,108`. HOOKMATCHRUN-01: it has no time limit, and `EXT/domain/components/hooks/name-verdicts.ts` has the means to add one. |
| MA-05 | A regular expression on SessionStart, SessionEnd, PreCompact, PostCompact and StopFailure | OPEN-BUILDABLE | `closedSetMatcherValues` in `EXT/domain/components/hook-events.ts` reads lists only, so `start.*` drops its group. The comment names MATCH-V2-01, which has since been reopened for tool events only. |
| MA-06 | An invalid regular expression | SHIPPED | It drops its group. `F/hook/matchers.feature:130` |
| MA-07 | `mcp__<server>__<tool>` | SHIPPED | `F/hook/mcp-tool-names.feature:10` |
| MA-08 | `mcp__plugin_<plugin>_<server>__<tool>` | SHIPPED | `F/hook/mcp-tool-names.feature:10,133` |
| MA-09 | `mcp__<server>` alone matches nothing | SHIPPED | `EXT/domain/components/hooks/matcher.ts` |
| MA-10 | SessionStart: `source` | SHIPPED | `F/hook/session.feature:26` |
| MA-11 | SessionEnd: `reason` | SHIPPED | `F/hook/session.feature:46` |
| MA-12 | PreCompact and PostCompact: `trigger` | SHIPPED | `F/hook/session.feature:264` |
| MA-13 | StopFailure: `error` | SHIPPED | `F/hook/stop-failure.feature:27,161` |
| MA-14 | SubagentStart and SubagentStop: `agent_type` | SHIPPED | `MATCHER_RULES` in `EXT/domain/components/hook-events.ts` |
| MA-15 | UserPromptExpansion: `command_name` | SHIPPED | `F/hook/prompt-expansion.feature:8` |
| MA-16 | PostModelSwitch: the model's name | OPEN-BUILDABLE | HKMS-02. The code works (`F/hook/model-switch.feature:51`), but the table `EXT/domain/components/hooks/claude-model-names.ts` is of 2.1.346. The binary of 2.1.358 also names `claude-opus-5-6` and `claude-sonnet-5-6`. A hook for another model runs on these two. |
| MA-17 | Notification: `notification_type` | SHIPPED | `F/hook/idle-notification.feature:10` |
| MA-18 | UserPromptSubmit and Stop ignore the matcher | SHIPPED | `F/hook/matchers.feature:169` |
| MA-19 | Setup: `trigger` | OPEN-BUILDABLE | EV-02 |
| MA-20 | PreModelSwitch: the model's name | OPEN-BUILDABLE | EV-34 |
| MA-21 | ConfigChange: `source` | OPEN-BUILDABLE | EV-25 |
| MA-22 | FileChanged: file names, which also build the watch list | OPEN-BUILDABLE | EV-28 |
| MA-23 | Interrupt: `source` | OPEN-BUILDABLE | EV-21 |
| MA-24 | InstructionsLoaded: `load_reason` | OPEN-BUILDABLE | EV-23 |
| MA-25 | PreSkillShellCommand: `Bash` or `PowerShell` | OPEN-BUILDABLE | EV-06 |
| MA-26 | PermissionRequest: the tool name | OPEN-BUILDABLE | EV-08 |
| MA-27 | PermissionDenied: the tool name | GAP-PI | EV-09 |
| MA-28 | DirectoryAdded: `source` | GAP-PI | EV-27 |
| MA-29 | Elicitation and ElicitationResult: the server name | GAP-COMPANION | EV-37 |
| MA-30 | A hook on a tool that Pi does not have does not make the plugin partial | QUESTION | D-CF5-19. Claude Code loads such a hook and it never runs. Here the plugin needs `--partial`. No API is missing. |

## 8. The `if` field

| ID | Form | State | Evidence, limit or API |
|---|---|---|---|
| IF-01 | On PreToolUse, PostToolUse and PostToolUseFailure | SHIPPED | `F/hook/configuration.feature:147` |
| IF-02 | On an event with no tool, the hook does not run | SHIPPED | `F/hook/configuration.feature:129`. HOOKIFBLANK-01 asks about a blank `if`. |
| IF-03 | On PermissionRequest | OPEN-BUILDABLE | EV-08 |
| IF-04 | On PreSkillShellCommand | OPEN-BUILDABLE | EV-06 |
| IF-05 | On PermissionDenied | GAP-PI | EV-09 |
| IF-06 | `Bash(<pattern>)` | SHIPPED | `EXT/bridges/hooks/if-field/bash.ts`, `F/hook/tool-use.feature:955` |
| IF-07 | `PowerShell(<pattern>)` | SHIPPED | `EXT/bridges/hooks/if-field/powershell.ts` |
| IF-08 | `Monitor(<pattern>)` | GAP-PI | Pi has no such tool. |
| IF-09 | `Read(<path>)` | SHIPPED-WITH-LIMIT | `F/hook/configuration.feature:169`. It also selects `grep`, `find` and `ls`. The 2.1.358 docs match `Read` rules against the Read tool, and `Grep` and `Glob` rules against `pattern`. `IF_PREFIX_TARGETS` in `EXT/domain/components/hook-if-targets.ts` can be narrowed. Probe Claude Code first. |
| IF-10 | `Edit(<path>)` | SHIPPED-WITH-LIMIT | It also selects `write`. The 2.1.358 docs say to use two handlers for the two tools. Same table, same probe. |
| IF-11 | `Write(<path>)` | SHIPPED | Same table |
| IF-12 | `Grep(<pattern>)` | OPEN-BUILDABLE | Today the hook runs on every call that its matcher selects. Pi's `grep` input has `pattern`. |
| IF-13 | `Glob(<pattern>)` | OPEN-BUILDABLE | Same, with Pi's `find` |
| IF-14 | `NotebookEdit(<path>)` | GAP-PI | Pi has no such tool. |
| IF-15 | A bare tool name, such as `Read` | OPEN-BUILDABLE | Today the hook runs on every call, also of another tool. The name table is `EXT/domain/components/hook-tool-names.ts`. |
| IF-16 | `mcp__<server>__<tool>` | SHIPPED | `EXT/bridges/hooks/if-field/index.ts` |
| IF-17 | `mcp__<server>` and `mcp__<server>__*` | SHIPPED | Same |
| IF-18 | `mcp__*` and a wildcard inside a tool name | OPEN-BUILDABLE | Today the hook runs on every call. The tool name is known. |
| IF-19 | `Agent`, `Agent(*)`, `Task`, `Task(*)` | SHIPPED | `F/hook/agent-tool.feature:282` |
| IF-20 | `Agent(<type>)` selects no call | SHIPPED | As in 2.1.347 (D-RG4-01) |
| IF-21 | `Skill(<name>)` | OPEN-BUILDABLE | Pi has no Skill tool, but a read of a staged skill file stands for one. `EXT/orchestrators/skill-invocation.ts` finds the name. |
| IF-22 | `WebFetch(domain:<host>)` | GAP-PI | No session tool of that kind, see TN-25. |
| IF-23 | A parameter, such as `Bash(run_in_background:true)` | OPEN-BUILDABLE | Today the hook runs on every call. The input is known. Pi's bash has no such parameter, so this one form would never match. |
| IF-24 | A rule that does not parse runs the hook | SHIPPED | `EXT/bridges/hooks/if-field/index.ts` |
| IF-25 | `dir/**` and `**/dir/**` path forms | SHIPPED | `EXT/bridges/hooks/if-field/glob.ts` |

## 9. Tool names and notification types

### Tool names that a matcher can name

The names come from the tools page of the docs, `BUILTIN_TOOL_NAMES` and the old-name table in SDK 0.3.358. The table `EXT/domain/components/hook-tool-names.ts` maps ours. A matcher drops an unknown name from its list. A GAP-PI row means that no such tool exists in Pi 1.11.0, 1.12.0 or a companion.

| ID | Claude Code tool | State | On Pi |
|---|---|---|---|
| TN-01 | `Agent` | SHIPPED | `subagent` of pi-subagents. `F/hook/agent-tool.feature:8` |
| TN-02 | `Task` | SHIPPED | The old name of `Agent`. `F/hook/agent-tool.feature:249` |
| TN-03 | `Bash` | SHIPPED | `bash` |
| TN-04 | `PowerShell` | SHIPPED | `powershell` |
| TN-05 | `Read` | SHIPPED | `read` |
| TN-06 | `Edit` | SHIPPED | `edit` |
| TN-07 | `Write` | SHIPPED | `write` |
| TN-08 | `Grep` | SHIPPED | `grep` |
| TN-09 | `Glob` | SHIPPED | `find` |
| TN-10 | `mcp__<server>__<tool>` | SHIPPED | The MCP tool of either implementation. Section 7 |
| TN-11 | `LS` | SHIPPED | `ls`. An old name. 2.1.358 has no such tool. |
| TN-12 | `MultiEdit` | OPEN-BUILDABLE | An old name. 2.1.358 has no such tool. Pi's `edit` takes several pairs, so the name could select it. Low value. |
| TN-13 | `ToolSearch` | OPEN-BUILDABLE | HOOKTOOLSEARCH-01. Pi's own `tool_search` (`dist/extensions/tool-search/tool.js:13`). Add it to `EXT/domain/components/hook-tool-names.ts`. |
| TN-14 | `Workflow` | OPEN-BUILDABLE | pi-dynamic-workflows' `workflow` tool. `EXT/bridges/hooks/agent-tool-source.ts:178` already proves whose tool it is. |
| TN-15 | `ListMcpResourcesTool` | OPEN-BUILDABLE | Pi's built-in MCP has `list_mcp_resources` (`dist/extensions/mcp/resources.js`). The adapter serves resources through its own tools. |
| TN-16 | `ReadMcpResourceTool` | OPEN-BUILDABLE | Pi's built-in MCP has `read_mcp_resource`. |
| TN-17 | `ReadMcpResourceDirTool` | GAP-PI | Pi has no tool that lists a resource folder. |
| TN-18 | `Skill` | OPEN-BUILDABLE | Pi's `read` of a staged skill file. `EXT/orchestrators/skill-invocation.ts` finds these reads. `run_plugin_command` of ours is the same for commands. |
| TN-19 | `TaskStop` | OPEN-BUILDABLE | pi-subagents' `subagent_stop` ends a background agent. The input differs (`ids`), so it needs a translation. |
| TN-20 | `SendMessage` | OPEN-BUILDABLE | pi-subagents' `subagent_steer` and `subagent_resume` send a message to an agent. Needs a translation. |
| TN-21 | `ListAgents` | OPEN-BUILDABLE | pi-subagents' `subagent_status` lists the runs. Check first what `ListAgents` returns upstream. |
| TN-22 | `CronCreate` | OPEN-BUILDABLE | pi-subagents' `subagent_schedule` with `op: create`. It runs a workflow script and not a prompt, so the input fits only in part. |
| TN-23 | `CronDelete` | OPEN-BUILDABLE | `subagent_schedule` with `op: delete` |
| TN-24 | `CronList` | OPEN-BUILDABLE | `subagent_schedule` with `op: list` |
| TN-25 | `WebFetch` | GAP-PI | No tool in a Pi session. pi-dynamic-workflows gives `web_fetch` only to its own agents, where no hook runs (EV-36). |
| TN-26 | `WebSearch` | GAP-PI | Same, with `web_search`. |
| TN-27 | `AskUserQuestion` | GAP-PI | No tool of this kind. |
| TN-28 | `NotebookEdit` | GAP-PI | No tool of this kind. |
| TN-29 | `LSP` | GAP-PI | No tool of this kind. |
| TN-30 | `Monitor` | GAP-PI | No tool of this kind. |
| TN-31 | `EnterPlanMode` | GAP-PI | Pi has no plan mode. |
| TN-32 | `ExitPlanMode` | GAP-PI | Pi has no plan mode. |
| TN-33 | `EnterWorktree` | GAP-PI | Pi has no worktree session. |
| TN-34 | `ExitWorktree` | GAP-PI | Pi has no worktree session. |
| TN-35 | `TodoWrite` | GAP-PI | No tool of this kind. |
| TN-36 | `TaskCreate` | GAP-PI | No tool of this kind. |
| TN-37 | `TaskGet` | GAP-PI | No tool of this kind. |
| TN-38 | `TaskList` | GAP-PI | No tool of this kind. |
| TN-39 | `TaskUpdate` | GAP-PI | No tool of this kind. |
| TN-40 | `TaskOutput` | GAP-PI | Removed in 2.1.277. Pi has no background shell. |
| TN-41 | `BashOutput` | GAP-PI | An old name. Pi has no background shell. |
| TN-42 | `KillShell` | GAP-PI | An old name of `TaskStop`. Pi has no background shell. |
| TN-43 | `KillBash` | GAP-PI | An old name of `TaskStop`. Pi has no background shell. |
| TN-44 | `ScheduleWakeup` | GAP-PI | No tool of this kind. |
| TN-45 | `REPL` | GAP-PI | No tool of this kind. Pi's `codemode` runs scripts but has another purpose and input. |
| TN-46 | `ReportFindings` | GAP-PI | No tool of this kind. |
| TN-47 | `SetGoal` | GAP-PI | No tool of this kind. |
| TN-48 | `SubagentHandback` | GAP-PI | An auto-mode tool. pi-subagents' `structured_output` runs in the child for another purpose. |
| TN-49 | `SendUserMessage` | GAP-PI | No tool of this kind. |
| TN-50 | `SendUserFile` | GAP-PI | No tool of this kind. |
| TN-51 | `PushNotification` | GAP-PI | No tool of this kind. |
| TN-52 | `ReadNotifications` | GAP-PI | No tool of this kind. |
| TN-53 | `WaitForMcpServers` | GAP-PI | No tool of this kind. |
| TN-54 | `McpEvents` | GAP-PI | No tool of this kind. |
| TN-55 | `EndConversation` | NOT-APPLICABLE | Claude Code runs no hooks for it. |
| TN-56 | `SendFeedback` | NOT-APPLICABLE | It sends a report to Anthropic. |
| TN-57 | `Artifact` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-58 | `ClaudeDesign` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-59 | `CodeHost` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-60 | `ListConnectors` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-61 | `ListPlugins` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-62 | `ListSkills` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-63 | `OfferChromeSetup` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-64 | `Projects` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-65 | `propose_skills` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-66 | `RemoteTrigger` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-67 | `SearchMcpRegistry` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-68 | `SearchPlugins` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-69 | `SearchSkills` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-70 | `ShareOnboardingGuide` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-71 | `ShowOnboardingRolePicker` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-72 | `SuggestConnectors` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-73 | `SuggestPluginInstall` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-74 | `SuggestSkills` | NOT-APPLICABLE | It works with an Anthropic service or app that Pi does not have. |
| TN-90 | Should the extension itself register tools that Pi does not have, such as the task tools? | QUESTION | `pi.registerTool` (`types.d.ts`) can. The tool rows above would then become buildable. No decision says yes or no. |

### Notification types

| ID | Type | State | Evidence, limit or API |
|---|---|---|---|
| NT-01 | `idle_prompt` | SHIPPED | `EXT/bridges/hooks/idle-notification.ts`, `F/hook/idle-notification.feature:10` |
| NT-02 | `permission_prompt` | OPEN-BUILDABLE | `ui_prompt_start` (`types.d.ts:859`) tells that a dialog waits. For our `ask` dialog and the adapter's approval we know that it is a permission. The 6-second wait can use the idle clock. |
| NT-03 | `elicitation_dialog` | GAP-COMPANION | `ui_prompt_start` fires, but nothing says that the dialog is an elicitation. Only its title could be guessed. |
| NT-04 | `elicitation_url_dialog` | GAP-COMPANION | Same |
| NT-05 | `elicitation_complete` | GAP-COMPANION | Same |
| NT-06 | `elicitation_response` | GAP-COMPANION | Same |
| NT-07 | `agent_needs_input` | NOT-APPLICABLE | Claude Code raises it only while its agent view is open. Pi has no agent view. |
| NT-08 | `agent_completed` | NOT-APPLICABLE | Same |
| NT-09 | `auth_success` | GAP-PI | Pi 1.11.0 has no event for a finished `/login`. |
| NT-10 | `auth_storage_failure` | GAP-PI | Same |
| NT-11 | `quota_auto_resume_fired` | GAP-PI | Pi does not wait for a quota and go on by itself. |
| NT-12 | `quota_auto_resume_stale` | GAP-PI | Same |
| NT-13 | `quota_auto_resume_disabled` | GAP-PI | Same |
| NT-14 | `plugin_notification` | OPEN-BUILDABLE | The binary names it, and a mod raises it. It has a use only with SRC-10. |

## 10. Environment of a hook

`EXT/bridges/hooks/hook-env.ts` builds it.

| ID | Variable or placeholder | State | Evidence, limit or API |
|---|---|---|---|
| EN-01 | `CLAUDE_PROJECT_DIR` | SHIPPED | `hook-env.ts:118` |
| EN-02 | `CLAUDE_PLUGIN_ROOT` | SHIPPED | `hook-env.ts:119` |
| EN-03 | `CLAUDE_PLUGIN_DATA` | SHIPPED | `hook-env.ts:120`. A skill's hook gets none, as upstream (`F/skill/hooks.feature:201`). |
| EN-04 | `CLAUDE_PLUGIN_OPTION_<KEY>` | SHIPPED | `F/hook/process.feature:110`. The value is the option's default. Saved values belong to the ledger of the plugin options. |
| EN-05 | `CLAUDE_EFFORT` | SHIPPED | `F/hook/process.feature:306` |
| EN-06 | `CLAUDE_CODE_CHILD_SESSION` | SHIPPED | `hook-env.ts:128` |
| EN-07 | `CLAUDE_PID` | SHIPPED | `hook-env.ts:129` |
| EN-08 | `CLAUDE_CODE_SESSION_ID` | SHIPPED | `docs/hooks-compatibility.md`, Environment variables |
| EN-09 | `CLAUDECODE` | SHIPPED | Same |
| EN-10 | `CLAUDE_CODE_SESSION_ATTENDED` | DECLINED | D-RG1-01 |
| EN-11 | `CLAUDE_CODE_REMOTE` | NOT-APPLICABLE | It marks a Claude Code cloud session. Unset is the right value. |
| EN-12 | `CLAUDE_CODE_BRIDGE_SESSION_ID` | NOT-APPLICABLE | It names a Remote Control connection. |
| EN-13 | `CLAUDE_CODE_MESSAGING_SOCKET`, `CLAUDE_CODE_MESSAGING_TOKEN` | NOT-APPLICABLE | They name an inbox between Claude Code sessions. Unset is what a session without one has. |
| EN-14 | `CLAUDE_ENV_FILE` given to a SessionStart hook | SHIPPED | `hook-env.ts:145` |
| EN-15 | `CLAUDE_ENV_FILE` applied to later Bash calls | OPEN-BUILDABLE | HOOK-10. Nothing reads the file today. `createBashToolDefinition` takes a `spawnHook` that may change the command and the environment of each call (`dist/core/tools/bash.d.ts:72,82`). A `tool_call` handler may also put `. <file>` before the command, which then shows in the transcript. |
| EN-16 | The same for PowerShell calls: plain assignments only | OPEN-BUILDABLE | `createPowerShellTool` takes the same hook. |
| EN-17 | `CLAUDE_ENV_FILE` for Setup and FileChanged | OPEN-BUILDABLE | EV-02, EV-28 |
| EN-18 | `CLAUDE_ENV_FILE` for CwdChanged | GAP-PI | EV-26 |
| EN-19 | A PowerShell hook gets no `CLAUDE_ENV_FILE` | OPEN-BUILDABLE | We set it for every SessionStart hook. One check in `hook-env.ts`. |
| EN-20 | `CLAUDE_EFFORT`, `CLAUDE_PID`, `CLAUDE_CODE_CHILD_SESSION` for Bash tool commands | OPEN-BUILDABLE | HOOKENV-01 and D-RG1-03 call this a Pi gap. That is wrong: the `spawnHook` of EN-15 sets the environment of one call. D-RG1-03 left a bash tool of our own out of that milestone only. |
| EN-21 | `CLAUDE_CODE_SHELL_PREFIX` wraps hook commands | OPEN-BUILDABLE | A user's variable. Our own `spawn` can read it. |
| EN-22 | `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` removes credentials from hook processes | OPEN-BUILDABLE | A user's variable. `hook-env.ts` builds the environment, so it can leave names out. |
| EN-23 | `OTEL_*` and `CLAUDE_CODE_OAUTH_TOKEN` are removed from a hook's environment | OPEN-BUILDABLE | `hook-env.ts` copies the whole environment of Pi. I found no removal there. |
| EN-24 | `${CLAUDE_PROJECT_DIR}` in `command` and `args` with `args` set | SHIPPED | `F/hook/process.feature:7` |
| EN-25 | `${CLAUDE_PLUGIN_ROOT}`, same place | SHIPPED | `F/hook/process.feature:64` |
| EN-26 | `${CLAUDE_PLUGIN_DATA}`, same place | SHIPPED | `EXT/bridges/hooks/spawn-helpers.ts:82` |
| EN-27 | `${user_config.*}`, same place | SHIPPED | `F/hook/process.feature:30`, `F/hook/failures.feature:208` |
| EN-28 | `${user_config.*}` without `args` stops the hook | SHIPPED | `F/hook/failures.feature:279` |

## 11. Background hooks and timeouts

| ID | Rule | State | Evidence, limit or API |
|---|---|---|---|
| AS-01 | An `async` hook runs in the background and has no timeout | SHIPPED | `EXT/bridges/hooks/async-rewake/registry.ts`, `F/hook/async.feature:208,294` |
| AS-02 | An `async` hook that never ends goes on over a reload | SHIPPED-WITH-LIMIT | On Linux, a reload and the next start stop it. On macOS and Windows nothing stops it, as in Claude Code. D-62-05 chose this, so that no process is left behind. |
| AS-03 | `asyncRewake` with exit 2 wakes the model | SHIPPED | `F/hook/async.feature:88,123` |
| AS-04 | `asyncRewake` wakes a running turn | SHIPPED | `F/hook/async.feature:608` |
| AS-05 | `async` does nothing on Interrupt | OPEN-BUILDABLE | EV-21 |
| AS-06 | `async` counts for `command` only | SHIPPED | `F/hook/http.feature:155`, `F/hook/mcp-tool-hooks.feature:404` |
| AS-07 | A hook that ends but leaves its output open is waited for at most 10 seconds | OPEN-BUILDABLE | HKDR-01. We wait for the `close` event of the process (`EXT/bridges/hooks/exec-timer.ts:14`), so a process that left the group holds the turn. Node's `exit` event gives the earlier moment. |
| AS-08 | Default 600 s for `command`, `http` and `mcp_tool` | SHIPPED | `EXT/bridges/hooks/timeout.ts:38` |
| AS-09 | Default 30 s for `prompt` | SHIPPED | `EXT/bridges/hooks/timeout.ts:41` |
| AS-10 | Default 60 s for `agent` | SHIPPED | D-RG13-02 |
| AS-11 | Default 30 s on UserPromptSubmit and PostModelSwitch | SHIPPED | `EXT/bridges/hooks/timeout.ts:75,85` |
| AS-12 | Default 30 s on PreModelSwitch and Interrupt | OPEN-BUILDABLE | EV-34, EV-21 |
| AS-13 | Default 10 s on MessageDisplay | OPEN-BUILDABLE | EV-13 |
| AS-14 | 1.5 s for all SessionEnd hooks together | SHIPPED | `EXT/bridges/hooks/timeout.ts:81`, `F/hook/session-end.feature:131` |
| AS-15 | `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS` changes the 1.5 s | OPEN-BUILDABLE | SESSIONENDENV-01. D-BG-605 put it off and did not decline it. One read of `process.env` in `timeout.ts`. |
| AS-16 | A hook that ignores SIGTERM does not hold the end of the session | OPEN-BUILDABLE | D-BG-605 put it off too. It still holds for 5 more seconds. The timer is ours. |

## 12. Where hooks come from

| ID | Form | State | Evidence, limit or API |
|---|---|---|---|
| SRC-01 | `hooks/hooks.json` with the `hooks` key | SHIPPED | `EXT/domain/components/hooks.ts` |
| SRC-02 | `hooks` in `plugin.json`: a path | SHIPPED | `F/hook/sources.feature:228` |
| SRC-03 | `hooks` in `plugin.json`: an inline object | SHIPPED | `F/hook/sources.feature:7` |
| SRC-04 | `hooks` in `plugin.json`: a list of both | SHIPPED | `F/hook/sources.feature:252` |
| SRC-05 | All sources add up, `hooks/hooks.json` first | SHIPPED | `EXT/domain/hooks-composition.ts:309`, `F/hook/sources.feature:280` |
| SRC-06 | `hooks` in the marketplace entry: an inline object that replaces the events it names | SHIPPED | `EXT/domain/hooks-composition.ts:341`, `F/hook/sources.feature:627` |
| SRC-07 | `hooks` in the marketplace entry: a path or a list | SHIPPED-WITH-LIMIT | Claude Code does not load these forms either. The plugin is partial here (`F/hook/sources.feature:709`). |
| SRC-08 | A path that names `hooks/hooks.json` again is skipped | SHIPPED | `EXT/domain/hooks-composition.ts:183`. HOOKSRCCASE-01: two spellings of one file on macOS and Windows load it twice. `stat` can close that. |
| SRC-09 | `description` beside `hooks` | SHIPPED | `EXT/domain/components/hooks.ts` |
| SRC-10 | `modules`: a hooks module, which makes the plugin a mod | QUESTION | See the text under this table. |
| SRC-11 | One bad source leaves the other sources working | QUESTION | HOOKSRCLENIENT-01. D-RG2-02 makes the whole plugin unavailable. The maintainer has not reviewed it. No API is missing. |
| SRC-12 | One bad hook in an inline object leaves the others working, except on PreToolUse, PermissionRequest and PreSkillShellCommand | QUESTION | Same decision |
| SRC-13 | A hooks file with no `hooks` key is refused | OPEN-BUILDABLE | HOOKBAREFILE-01. `hooksCandidate` in `EXT/domain/components/hooks.ts:159` still accepts a bare event map in `hooks/hooks.json`. Some installed plugins could stop working. |
| SRC-14 | A symbolic link in a hooks path is followed | QUESTION | HOOKSRCSYMLINK-01. The containment rules D-14 and NFR-10 stand in the way. |
| SRC-15 | An event that Claude Code does not know is ignored | SHIPPED | `F/skill/hooks.feature:790` for a skill. |
| SRC-16 | When two enabled plugins share a manifest name, only one runs its hooks | OPEN-BUILDABLE | From `plugins/loading.md`, with a note since 2.1.296. I found no such rule in `EXT/bridges/hooks` or `EXT/orchestrators/plugin`. Our records know both names. |
| SRC-17 | A `{"disableAllHooks": true}` setting | QUESTION | A user setting and not a part of a plugin. The config file `claude-plugins.json` could hold it, as it holds the two HTTP lists. |
| SRC-18 | `allowManagedHooksOnly` and managed policy hooks | NOT-APPLICABLE | Pi has no managed settings. |
| SRC-19 | Hooks in the user's `settings.json` files | NOT-APPLICABLE | They belong to the user and to no plugin. |
| SRC-20 | The `/hooks` screen | NOT-APPLICABLE | It edits the user's own hooks. `plugin info` lists a plugin's hooks. |

**Hooks modules (SRC-10).** A mod is a plugin whose `hooks/hooks.json` lists JavaScript files under `modules`. Claude Code calls `register(on)` in each file. The functions then handle events that no command hook has. The docs pages that I read name `tool.call`, `tool.check`, `prompt.submit`, `prompt.context`, `prompt.section`, `skill.prompt`, `turn.start`, `turn.step`, `turn.complete`, `session.start`, `settings.read`, `config.set`, `command.run`, `agent.spawn`, `plugin.register`, `ui.render`, `ui.press`, `ui.input`, `ui.focus` and `ui.select`. A mod can also handle each event of section 1 as `classic.<Event>`.

We detect such a file (`EXT/domain/components/hooks.ts:141`) and never load it. No decision row says why. Pi has events for part of the list: `tool_call`, `input`, `turn_start`, `turn_end`, `before_provider_request` and `registerCommand`. Drawing into Pi's own screen parts has no match. A mod gets everything through Claude Code's mods API, so we would have to write that API. This needs its own ledger. It also needs a decision, because the code would run inside the Pi process.

HOOKCHAINLIMITS-01, the limits of 100,000 and 200,000 characters, belongs to hooks modules too.

## 13. Hooks in skills and agents

| ID | Rule | State | Evidence, limit or API |
|---|---|---|---|
| FM-01 | `hooks` in a skill or command | SHIPPED | `EXT/orchestrators/skill-hooks.ts`, `F/skill/hooks.feature:7` |
| FM-02 | They start when the skill starts | SHIPPED-WITH-LIMIT | Pi has no Skill tool. The model's read of the file starts them, so a tool call in the same message as the read is not covered (`F/skill/hooks.feature:114`). The limit is Pi's. |
| FM-03 | They end with `/clear`, `/resume` and the exit | SHIPPED | `F/skill/hooks.feature:481,510,539` |
| FM-04 | At most 1,024 hooks and 16,384 matcher characters | SHIPPED | `F/skill/hooks.feature:378` |
| FM-05 | Events that never run from a skill: SessionStart, SubagentStart, SubagentStop, Notification | SHIPPED | D-RG10-03 |
| FM-06 | The events of section 1 that we do not run, in a skill | OPEN-BUILDABLE | They follow the state of each event. |
| FM-07 | A `Stop` prompt hook of a skill is removed after a success | OPEN-BUILDABLE | Claude Code did this in the recorded runs. D-RG17-07 keeps the hook. |
| FM-08 | A skill that an agent preloads starts no hooks | SHIPPED | `docs/hooks-compatibility.md`, Skill hooks |
| FM-09 | `hooks` in a plugin's agent file | SHIPPED | Claude Code ignores it for plugin agents. So do we, with a warning (`EXT/bridges/agents/convert.ts:1218`). |
| FM-10 | A skill's `disallowed-tools` in a subagent of Pi's own process | OPEN-BUILDABLE | FGCHILDLIMIT-01. `EXT/child-hooks.ts` loads in each such child and checks no limit. `EXT/fork-child.ts` shows the way. This is row SK-13 of the skills ledger too. |

## 14. Our earlier lists against this one

### PRD rows HOOK-*

Closed: HOOK-01 to HOOK-06, HOOK-07a, HOOK-07b, HOOK-09, HOOK-11, HOOK-13 (but not its variable, EX-47), HOOK-14, HOOK-15, HOOK-19, HOOK-20, HOOK-21 and HOOK-23.

| PRD row | Now | Rows here |
|---|---|---|
| HOOK-08 | open, buildable | EV-12 |
| HOOK-10 | open, buildable | EN-15 |
| HOOK-12 | open, buildable | OH-03, OH-08 |
| HOOK-16 | open for `ToolSearch` only | TN-13 |
| HOOK-17 | open, buildable | HF-04 |
| HOOK-18 | open, buildable | EV-28, OH-04, OH-44 |
| HOOK-22 | open, buildable for two load reasons | EV-23 |

### Backlog items

| Item | Row | Verdict |
|---|---|---|
| INTERRUPTHOOK-01 | EV-21 | buildable for source `user` |
| SKILLSHELLHOOK-01 | EV-06 | buildable, all in our code |
| HOOKSRCLENIENT-01 | SRC-11, SRC-12 | question |
| HOOKBAREFILE-01 | SRC-13 | buildable |
| HOOKSRCSYMLINK-01 | SRC-14 | question |
| FGCHILDLIMIT-01 | FM-10 | buildable |
| HOOKENV-01 | EN-20 | buildable. The item says that it is a Pi gap. |
| HOOKPOSTSTOP-01 | OU-02 | buildable, with a limit |
| HOOKPRECOMPACT-01 | OH-49 | Pi gap for the instructions. The notice lines after `/compact` are buildable. |
| HOOKTOOLSEARCH-01 | TN-13 | buildable |
| HOOKMCPSERVERSCOPE-01 | IE-23 | question |
| HOOKSCHEMAFAIL-01 | OU-15 | buildable |
| HOOKJSONLINES-01 | OU-16 | buildable |
| HOOKERRNOTE-01 | EX-41 | buildable |
| HOOKSTOPNOTE-01 | EX-48 | buildable |
| HOOKTIMEOUTNOTE-01 | EX-49 | buildable |
| HOOKSEV-01 | EX-50 | buildable |
| HOOKTIMEDOUTEXIT2-01 | EX-45 | buildable |
| HOOKIFBLANK-01 | IF-02 | needs a probe |
| HOOKFOLLOWUP-01 | OH-07 | buildable |
| HOOKSRCCASE-01 | SRC-08 | buildable |
| HOOKMATCHRUN-01 | MA-04 | buildable |
| HKMS-02 | MA-16 | due now: two new models |
| HKDR-01 | AS-07 | buildable |
| SESSIONENDENV-01 | AS-15 | buildable |
| HOOKCHAINLIMITS-01 | SRC-10 | with hooks modules |
| HOOKRESULT-01 | IE-24 | partly buildable |
| HOOKOPTFAIL-01 | EN-27 | wording of one message, buildable |
| FGCHILDHOOK-01 | | hooks part done. The MCP part belongs to the MCP ledger. |
| MCPTOOLHOOK-01, -02 | HF-46, HF-45 | companion gaps |
| MCPTOOLHOOK-03, -05 | HF-40 | companion limits of pi-mcp-adapter |
| MCPTOOLHOOK-04 | HT-04 | Pi gap |

## 15. Where our documents are wrong

| Document | It says | What is true |
|---|---|---|
| `docs/hooks-compatibility.md:1350` | `statusMessage`: Pi has no per-handler spinner surface | `ctx.ui.setWorkingMessage` and `ctx.ui.setStatus` exist. |
| `:165`, `:663` | Pi has no event for the permission dialog | Our own `ask` dialog is one, and pi-mcp-adapter 7.0.1 emits an event before its dialog. |
| `:166`, `:665`, and `EXT/bridges/hooks/timeout.ts` | Pi has no render-time hook on assistant messages | `registerMarkdownTransformer` and the awaited `message_update`. |
| `:169`, `:655` | Pi emits no event when the working folder changes | The folder never changes in a Pi session. |
| `:174`, `:670` | Worktree events wait for `pi-worktrees` | pi-subagents makes the worktrees. A direct call is buildable. A workflow child is not. |
| `:177`, `:674` | `ConfigChange` can never apply | Three of its five sources have a Pi file. |
| `:178`, `:675` | `Setup`: Pi has no init-only mode | An extension can add the flags. |
| `:179`, `:676` | `InstructionsLoaded` can never apply, because Pi reads other files | Pi reads `CLAUDE.md` and `AGENTS.md` and gives their paths. |
| `:172`, `:399`, `:667`, and HEVT-04 | `PreModelSwitch` is a Pi gap | The switch can be undone. |
| `:1431` and the text at `:218` | Only SessionStart has `sessionTitle` | UserPromptSubmit has it too. Both are buildable. |
| `:1415`, `:1518` | Only `Stop` and `UserPromptSubmit` | The code has `SubagentStop` too. The code is right. |
| Environment table, `${tool_input.*}` in `command` and `args` | Claude Code supports it | The 2.1.358 docs give it for the `input` of an `mcp_tool` hook only. We support that. |
| Environment table, `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID`; HOOKENV-01; D-RG1-03 | Bash commands cannot get them, a Pi gap | The `spawnHook` of Pi's bash tool sets them. |
| `:738`, `:743`, `:744` | Write `Grep(...)` as `Read(...)`, and `Edit(...)` covers `write` | The 2.1.358 docs give each tool its own rule. |
| `:433` | The `Agent` response has no `usage` because of SAGAP-05 | pi-subagents 0.91.0 reports the usage of a finished child. |
| `:369` | Pi has no prompt id | True, but Claude Code's is only a UUID that we can make. |
| `:1346` | A shell path works | `powershell` on macOS and Linux names a program that is not there, and Windows gets `cmd.exe`. |
| `.planning/PROJECT.md:2349` | Five events can never apply | Three are buildable. Two are a question. |
| `docs/research/parity-gaps/hooks.md:148` | The adapter has no event that others can answer | 7.0.1 has `tool-approval-request`. |
| `docs/research/parity-gaps/hooks.md:430,436` | `reloadSkills`, `prompt_id`, `background_tasks`, `session_crons` and `scratchpad_dir` have no source | Each has one. See OH-05, CI-05, IE-39, IE-40 and CI-06. |
| `EXT/domain/components/hooks/claude-hook-events.ts` | Version 2.1.348 | The list also holds for 2.1.358. |

## 16. What I could not verify

- The JavaScript in the binary is bytecode. I read its texts only. Field names, enum values and types come from the SDK types 0.3.358, which is the release of the same day and number, and from the docs.
- I ran no scenario, no test and no probe. SHIPPED means that I read the code or the title of a scenario.
- These buildable rows need a trial before a plan relies on them: EV-13 (speed and the first drawn text), EV-29 (does pi-subagents take the changed input), EV-34 (does the switch back change the saved default model), OH-02 (order of the two prompts), OH-05 (double entries), HF-18 (a steer from a background hook) and EN-15 (our own bash tool beside another extension's).
- These rows need an upstream probe first: IF-09 and IF-10 (the docs changed, the runs we have are older), IF-02, OU-16, EX-49 and TN-21.
- The docs do not list `source` of UserPromptSubmit. The SDK types do. It may not be public.
- I did not read the full reference of the mods API. Its rows belong to a ledger of their own.
