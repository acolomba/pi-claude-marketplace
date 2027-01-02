<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->

# Tool names and notification types in hooks

Each row is a name of Claude Code that a hook can match: a tool, or the type of a notification.

This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.

## Open (2)

This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.notification.auth_storage_failure` | Runs the hook when a sign-in succeeds but its credentials cannot be saved. Proposed: declined. This is rare, and Pi shows the user the error itself. | PLDG-09 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.auth_success` | Runs the hook when a sign-in is complete. Proposed: deferred. A plugin gains little from it. PHEV-12 adds it when the maintainer wants it. | PLDG-09 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |

## Works, with a limit (7)

It works, but not in every case. Each limit has a reason: a gap, a decision, or a requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.notification.idle_prompt` | Runs the hook when Claude finished its answer about 60 seconds ago and the user has typed nothing since. The scenarios set a shorter time. A unit test checks the 60 seconds. | After a reload or a restart of Pi, the hook does not wait for a background subagent that was started before. Reason: PLDG-07<br>A key that another extension takes for itself does not count as typing, so the hook can run although the user is typing. Reason: PLDG-09<br>[A Notification hook whose matcher names another notification type does not run beside one for idle\_prompt](../../features/hook/idle-notification.feature)<br>[A Notification hook for idle\_prompt runs once after a run ends and the terminal stays idle](../../features/hook/idle-notification.feature)<br>[The first key after a run ends cancels the Notification hook for idle\_prompt](../../features/hook/idle-notification.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.permission_prompt` | Runs the hook when a question for permission to use a tool has waited about six seconds for the user. | Only the extension's own permission dialog is observable. Reason: pi-mcp-adapter 7.0.1 lacks this: The broker cannot tell whether a tool needs a prompt before settings and grants are checked. (read: tool-approval.ts, requestBrokerApproval and McpToolApprovalRequest)<br>[A Notification hook runs once while a permission question waits for the user](../../features/hook/permission-requests.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.tool.Agent` | Selects the calls of the tool that starts a subagent. In Pi this is the tool `subagent` of pi-subagents. One of its calls can start several agents. `PreToolUse` then runs once for each agent, and no `PostToolUse` hook on `Agent` runs. | A hook sees no start of an agent by a workflow that a background subagent runs, or by a workflow in a session whose list of tools leaves out `subagent_launch`, so it blocks none of them. Reason: PLDG-09<br>[A single Agent call under a tool allowlist without subagent\_launch reaches the tool hooks as Agent](../../features/hook/agent-tool.feature)<br>[A failed Agent call reaches PostToolUseFailure as Agent](../../features/hook/agent-tool.feature)<br>[An if of Agent or Task that names no agent runs on an Agent call and not on a call of another tool](../../features/hook/agent-tool.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#agent-tool-behavior) |
| `hook.tool.ListMcpResourcesTool` | Selects the calls of the tool that lists the resources of the connected MCP servers. | Only built-in MCP exposes this operation as a separate tool. pi-mcp-adapter exposes individual resources instead. Reason: D-CPL-06<br>[ToolSearch and resource hooks distinguish tool discovery, resource lists and reads](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ReadMcpResourceTool` | Selects the calls of the tool that reads one resource of an MCP server. | Only built-in MCP exposes this operation as a separate tool. pi-mcp-adapter exposes individual resources instead. Reason: D-CPL-06<br>[ToolSearch and resource hooks distinguish tool discovery, resource lists and reads](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SendMessage` | Selects the calls of the tool that sends a message to a subagent, a teammate, or another session. A `SendMessage` hook receives Pi's `id` as `to` and keeps the `message` field (D-CPL6-06). | Pi can steer or resume subagents. It has no teammate or cross-session messaging tool. Reason: D-CPL-06<br>[SendMessage and TaskStop hooks select messages and stops independently](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.TaskStop` | Selects the calls of the tool that stops a task in the background, also a teammate or an agent. For one subagent the hook can read and change `task_id`. For several it receives Pi's `ids` list (D-CPL6-06). | Pi can stop a background subagent. It has no background shell or teammate tool. Reason: D-CPL-06<br>[SendMessage and TaskStop hooks select messages and stops independently](../../features/hook/equivalent-tools.feature)<br>[A TaskStop hook reads and rewrites a single target in Claude Code form](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |

## Deferred (43)

The maintainer put this off. It does not count as closed.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.notification.agent_completed` | Runs the hook when a background session finishes or fails while the agent view is open. Pi has no background sessions with a view of their own. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.agent_needs_input` | Runs the hook when a background session starts to wait for the user while the agent view is open. Pi has no background sessions with a view of their own. Claude Code also sends this type for a question of an agent team and for a notice of auto mode. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.elicitation_complete` | Runs the hook when an MCP server reports that the user has finished the step in the browser that it asked for. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.elicitation_dialog` | Runs the hook when the form of an MCP server waits for the user, who has typed nothing for about six seconds. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.elicitation_response` | Runs the hook when the answer to the question of an MCP server goes back to the server. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.elicitation_url_dialog` | Runs the hook when an MCP server asks the user to open an address in the browser and the user has typed nothing for about six seconds. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.quota_auto_resume_disabled` | Runs the hook when Claude Code stops to wait for the reset of a usage limit and does not go on with the task. Pi has no wait for a usage limit. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.quota_auto_resume_fired` | Runs the hook when Claude Code goes on with a task that a usage limit had paused. Pi has no wait for a usage limit. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.notification.quota_auto_resume_stale` | Runs the hook when a usage limit was reset while the computer slept, and Claude Code waits for the user to go on. Pi has no wait for a usage limit. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.tool.AskUserQuestion` | Selects the calls of the tool that asks the user questions with a choice of answers. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#askuserquestion-tool-behavior) |
| `hook.tool.BashOutput` | Selects the calls of the older tool that read the output of a shell command in the background. Claude Code 2.1.358 has no tool with this name. | D-CPL-03 | 2.1.358 (`binary:BashOutput`) |
| `hook.tool.CronCreate` | Selects the calls of the tool that plans a prompt for later in the same session. Pi lacks a session prompt scheduler. An exact matcher that names only Cron tools requires `--partial`, even with pi-subagents. See `features/hook/equivalent-tools.feature`. | D-CPL6-04 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.CronDelete` | Selects the calls of the tool that cancels a planned prompt. Pi lacks a session prompt scheduler. An exact matcher that names only Cron tools requires `--partial`, even with pi-subagents. See `features/hook/equivalent-tools.feature`. | D-CPL6-04 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.CronList` | Selects the calls of the tool that lists the planned prompts of the session. Pi lacks a session prompt scheduler. An exact matcher that names only Cron tools requires `--partial`, even with pi-subagents. The `subagent_schedule` tool lists schedules for workflow scripts. See `features/hook/rewrite-identity.feature`. | D-CPL6-04 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.EnterPlanMode` | Selects the calls of the tool that starts plan mode. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.EnterWorktree` | Selects the calls of the tool that moves the session into a git worktree. Pi cannot move a session to another folder. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/tools-reference#enterworktree-tool-behavior) |
| `hook.tool.ExitPlanMode` | Selects the calls of the tool that shows a plan for approval and ends plan mode. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ExitWorktree` | Selects the calls of the tool that leaves the worktree of the session and goes back to the first folder. Pi cannot move a session to another folder. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.KillBash` | Selects the calls of the older tool that stopped a shell command in the background. Claude Code 2.1.358 has no tool with this name. The tool is now `TaskStop`. | D-CPL-03 | 2.1.358 (`binary:KillBash`) |
| `hook.tool.KillShell` | Selects the calls of the older tool that stopped a shell command in the background, after it had the name `KillBash`. Claude Code 2.1.358 has no tool with this name. The tool is now `TaskStop`. | D-CPL-03 | 2.1.358 (`binary:KillShell`) |
| `hook.tool.ListAgents` | Selects the calls of the tool that lists the agents and sessions that can get a message. Pi has no tool that lists cross-session message recipients. subagent\_status reports on runs. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.McpEvents` | Selects the calls of the tool that lists the events of MCP servers and subscribes to one. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.Monitor` | Selects the calls of the tool that watches a command in the background and gives each new line to Claude. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#monitor-tool) |
| `hook.tool.NotebookEdit` | Selects the calls of the tool that changes a cell of a Jupyter notebook. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#notebookedit-tool-behavior) |
| `hook.tool.PushNotification` | Selects the calls of the tool that sends a notification to the desktop or the phone of the user. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.REPL` | Selects the calls of the tool that runs the JavaScript that Claude writes in Code Mode. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ReadMcpResourceDirTool` | Selects the calls of the tool that lists the contents of a folder among the resources of an MCP server. | D-CPL-03 | 2.1.358 (`binary:ReadMcpResourceDirTool`) |
| `hook.tool.ReadNotifications` | Selects the calls of the tool that reads MCP events and the waiting notifications of a cloud or Remote Control session. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ReportFindings` | Selects the calls of the tool that reports the findings of a code review as a list. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ScheduleWakeup` | Selects the calls of the tool that sets the time of the next round of `/loop`. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SendUserFile` | Selects the calls of the tool that sends a file of the session to the Claude app. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SendUserMessage` | Selects the calls of the tool by which Claude writes a message to the user, when the session turns it on. | D-CPL-03 | 2.1.358 (`binary:SendUserMessage`) |
| `hook.tool.SetGoal` | Selects the calls of the tool that sets the goal of the session, as `/goal` does. | D-CPL-03 | 2.1.358 (`binary:SetGoal`) |
| `hook.tool.SubagentHandback` | Selects the calls of the tool that gives the final report of a subagent in auto mode. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.TaskCreate` | Selects the calls of the tool that adds a task to the task list. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#task-tool-availability) |
| `hook.tool.TaskGet` | Selects the calls of the tool that reads the details of one task. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#task-tool-availability) |
| `hook.tool.TaskList` | Selects the calls of the tool that lists all tasks with their status. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#task-tool-availability) |
| `hook.tool.TaskOutput` | Selects the calls of the tool that read the output of a task in the background, which Claude Code 2.1.277 removed. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.TaskUpdate` | Selects the calls of the tool that changes the status or the details of a task, or deletes it. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#task-tool-availability) |
| `hook.tool.TodoWrite` | Selects the calls of the tool that writes the checklist of the session. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.WaitForMcpServers` | Selects the calls of the tool that waits for MCP servers that are still connecting. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.WebFetch` | Selects the calls of the tool that reads the page at a web address. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#webfetch-tool-behavior) |
| `hook.tool.WebSearch` | Selects the calls of the tool that searches the web. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/tools-reference#websearch-tool-behavior) |

## Declined (2)

The maintainer decided against this.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.notification.plugin_notification` | Runs the hook when a hooks module of a plugin shows a notification. Hooks modules are not supported, so nothing can send this type. | D-CPL-02 | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |
| `hook.tool.LSP` | Selects the calls of the tool that asks a language server about the code. Language servers of a plugin are not supported. | D-CPL-02 | [2.1.358](https://code.claude.com/docs/en/tools-reference#lsp-tool-behavior) |

## Not applicable (20)

This has no meaning for a plugin on Pi, and the maintainer approved that answer.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.tool.Artifact` | Selects the calls of the tool that publishes a page on claude.ai. | Pi has no claude.ai account to publish to.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ClaudeDesign` | Selects the calls of the tool that works with the design service of Claude. | Pi has no access to that service.<br>D-CPL-07 | 2.1.358 (`binary:ClaudeDesign`) |
| `hook.tool.CodeHost` | Selects the calls of the tool that comments on a merge request or runs a failed check again during a `/ship` or `/steward` watch. | Pi has no such watch.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.EndConversation` | Selects the calls of the tool that ends the session. | Claude Code runs no hook for this tool.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference#endconversation-tool-behavior) |
| `hook.tool.ListConnectors` | Selects the calls of the tool that lists the connectors of the claude.ai account. | It works only in a cloud session of Claude Code.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ListPlugins` | Selects the calls of the tool that lists the plugins of the claude.ai account. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ListSkills` | Selects the calls of the tool that lists the skills of the claude.ai account. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.OfferChromeSetup` | Selects the calls of the tool that offers the user the setup of Claude in Chrome. | Pi has no such browser extension.<br>D-CPL-07 | 2.1.358 (`binary:OfferChromeSetup`) |
| `hook.tool.Projects` | Selects the calls of the tool that works with the files of a project on claude.ai. | Pi has no claude.ai account.<br>D-CPL-07 | 2.1.358 (`binary:Projects`) |
| `hook.tool.RemoteTrigger` | Selects the calls of the tool that plans and runs tasks in the cloud on claude.ai. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SearchMcpRegistry` | Selects the calls of the tool that searches for connectors of claude.ai. | It works only in a cloud session of Claude Code.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SearchPlugins` | Selects the calls of the tool that searches the plugin catalog of the claude.ai account. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SearchSkills` | Selects the calls of the tool that searches the skills of claude.ai. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SendFeedback` | Selects the calls of the tool that wrote a report for Anthropic, which Claude Code removed on December 7, 2026. | It sent its reports to Anthropic, and it no longer exists.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference#sendfeedback-tool-behavior) |
| `hook.tool.ShareOnboardingGuide` | Selects the calls of the tool that shares a guide for new teammates by a link. | The link opens in Claude Code and needs a claude.ai plan for a team.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.ShowOnboardingRolePicker` | Selects the calls of the tool that lets the user choose a role during the first steps with Claude. | Pi has no such first steps.<br>D-CPL-07 | 2.1.358 (`binary:ShowOnboardingRolePicker`) |
| `hook.tool.SuggestConnectors` | Selects the calls of the tool that suggests connectors of claude.ai. | It works only in a cloud session of Claude Code.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SuggestPluginInstall` | Selects the calls of the tool that shows the user a card with plugins to add. | It suggests plugins for the claude.ai account, which Pi does not have.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.SuggestSkills` | Selects the calls of the tool that shows the user a card with skills of claude.ai to add. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.propose_skills` | Selects the calls of the tool that shows the user a card with new skills to save to the claude.ai account. | Pi has no claude.ai account.<br>D-CPL-07 | [2.1.358](https://code.claude.com/docs/en/tools-reference) |

## Works (13)

It works, and the behavioral scenarios of the row run it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.tool.Bash` | Selects the calls of the tool that runs a shell command. | [A PreToolUse hook runs once for a scripted bash call with Claude's tool name and input](../../features/hook/tool-use.feature)<br>[A spaced comma or pipe matcher selects its exact tools](../../features/hook/matchers.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#bash-tool-behavior) |
| `hook.tool.Edit` | Selects the calls of the tool that replaces a text in a file. Pi's `edit` can change several places in one call. The hook then runs once for each place. | [A spaced comma or pipe matcher selects its exact tools](../../features/hook/matchers.feature)<br>[A hook sees each edit pair before the batch runs](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#edit-tool-behavior) |
| `hook.tool.Glob` | Selects the calls of the tool that finds files by a pattern of their names. In Pi this is the tool `find`. | [A Glob hook rewrites the search pattern](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#glob-tool-behavior) |
| `hook.tool.Grep` | Selects the calls of the tool that searches in the contents of files. | [A Grep hook rewrites equivalent content options](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#grep-tool-behavior) |
| `hook.tool.LS` | Selects the calls of the older tool that listed the files of a folder. Claude Code 2.1.358 has no tool with this name. A hook written for it still runs here, on the tool `ls` of Pi. | [A hook on LS receives the folder that pi's ls tool lists](../../features/hook/tool-use.feature) | [2.1.358](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) |
| `hook.tool.MultiEdit` | Selects the calls of the older tool that made several changes in one file. | [MultiEdit hooks select edits and ignore ordinary reads](../../features/hook/equivalent-tools.feature) | 2.1.358 (`binary:MultiEdit`) |
| `hook.tool.PowerShell` | Selects the calls of the tool that runs a PowerShell command. | [A PreToolUse hook on PowerShell runs for the commands that its if condition names and can stop the call](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#powershell-tool) |
| `hook.tool.Read` | Selects the calls of the tool that reads a file. A read of an installed skill's staged `SKILL.md` counts only as `Skill` for hooks. Other file reads still match `Read` (D-CPL6-05). | [A Read hook receives and rewrites a Claude file input](../../features/hook/tool-use.feature)<br>[A failed read runs the PostToolUseFailure hooks its matchers select and no PostToolUse hook](../../features/hook/tool-failure.feature)<br>[Skill hooks select staged skill reads and plugin commands](../../features/hook/equivalent-tools.feature)<br>[A hook cannot turn an ordinary read into a staged skill invocation](../../features/hook/rewrite-identity.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#read-tool-behavior) |
| `hook.tool.Skill` | Selects the calls of the tool by which Claude starts a skill or a command. Pi starts an installed skill by reading its staged `SKILL.md`. Only `Skill` matches that invocation (D-CPL6-05). The `skill` field names the skill or plugin command (D-CPL6-06). | [Skill hooks select staged skill reads and plugin commands](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.Task` | Selects the calls of the tool that starts a subagent also by its older name, so that a matcher `Task` works as `Agent`. The input of the hook always names the tool `Agent`. | [A PreToolUse hook whose matcher names Task blocks an Agent call](../../features/hook/agent-tool.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#agent-tool-behavior) |
| `hook.tool.ToolSearch` | Selects the calls of the tool that finds and loads a tool that is not loaded yet. A `ToolSearch` hook receives Pi's `limit` as `max_results` and keeps the `query` field (D-CPL6-06). | [ToolSearch and resource hooks distinguish tool discovery, resource lists and reads](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.Workflow` | Selects the calls of the tool that runs a workflow script with many subagents. | [Workflow hooks select the workflow engine](../../features/hook/equivalent-tools.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference) |
| `hook.tool.Write` | Selects the calls of the tool that writes a whole file. | [A Write hook changes the bytes written to disk](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/tools-reference#write-tool-behavior) |
