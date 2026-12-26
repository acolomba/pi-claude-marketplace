<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->

# Hook events

Each row is one hook event of Claude Code. Its state says whether a plugin's hooks run on the event with the effect that the row describes. It does not cover every field of the event's input and output.

This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.

## Open (18)

This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.event.ConfigChange` | Runs a hook when a settings file or a skill, command, or agent file changes during a session, and the hook can stop the reload that follows. | PHEV-05 | [2.1.358](https://code.claude.com/docs/en/hooks#configchange) |
| `hook.event.CwdChanged` | Runs a hook when a shell command of the main conversation changes the working folder, and the hook can set variables for later commands and name files to watch. | PHEV-16 | [2.1.358](https://code.claude.com/docs/en/hooks#cwdchanged) |
| `hook.event.DirectoryAdded` | Runs a hook in the background after a working folder is added during a session, with `/add-dir` or by an SDK client. | PHEV-16 | [2.1.358](https://code.claude.com/docs/en/hooks#directoryadded) |
| `hook.event.Elicitation` | Runs a hook when an MCP server asks the user for input, and the hook can answer, decline, or cancel, so that no dialog appears. PHEV-14 covers the servers of a plugin. Claude Code also runs the hook for a server that the user configured, and no requirement covers that part. | PHEV-14 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation) |
| `hook.event.ElicitationResult` | Runs a hook after the user answers an MCP server and before the server gets the answer, and the hook can change or block the answer. PHEV-14 covers the servers of a plugin. Claude Code also runs the hook for a server that the user configured, and no requirement covers that part. | PHEV-14 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult) |
| `hook.event.FileChanged` | Runs a hook when a watched file changes on disk, whatever program changed it, and the hook can change the list of watched files. | PHEV-04 | [2.1.358](https://code.claude.com/docs/en/hooks#filechanged) |
| `hook.event.InstructionsLoaded` | Runs a hook in the background when an instruction file, such as CLAUDE.md or a rule file, goes into the context, at the session start or later. PHEV-03 covers the files that load at the session start and after a compaction. The load reasons `nested_traversal`, `path_glob_match`, and `include` wait for PHEV-16. | PHEV-03 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded) |
| `hook.event.Interrupt` | Runs a hook when an interrupt, such as the Esc key, ends the turn of the main conversation. | PHEV-09 | [2.1.358](https://code.claude.com/docs/en/hooks#interrupt) |
| `hook.event.MessageDisplay` | Runs a hook on the text of a model message while it appears on the screen, and the hook can change what the user sees but not what the model reads. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay) |
| `hook.event.PermissionDenied` | Runs a hook when auto mode denies a tool call, and the hook can tell the model that it may try the call again. PHEV-15 covers the tool calls of a subagent. The main session waits for PHEV-16. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied) |
| `hook.event.PermissionRequest` | Runs a hook when Claude Code is about to ask the user for permission to use a tool, and the hook can allow or deny for the user. | PHEV-02 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest) |
| `hook.event.PostToolBatch` | Runs a hook once after every tool call of a batch has ended and before the next model call, and the hook can add context or stop the run. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch) |
| `hook.event.PreModelSwitch` | Runs a hook before a model switch that the user or a client asked for, and the hook can refuse the switch or ask the user to confirm it. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch) |
| `hook.event.PreSkillShellCommand` | Runs a hook before a shell command that a skill or command runs while it loads, and the hook can block that command. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand) |
| `hook.event.Setup` | Runs a hook when Claude Code starts with `--init-only`, or with `--init` or `--maintenance` in print mode, for setup or cleanup work in CI and scripts. | PHEV-10 | [2.1.358](https://code.claude.com/docs/en/hooks#setup) |
| `hook.event.TeammateIdle` | Runs a hook when a teammate of an agent team is about to go idle, and the hook can send it back to work with feedback. | PHEV-16 | [2.1.358](https://code.claude.com/docs/en/hooks#teammateidle) |
| `hook.event.WorktreeCreate` | Runs a hook in place of `git worktree` when Claude Code needs a separate working folder, and uses the folder that the hook returns. PHEV-11 covers the worktree of a subagent call and of a workflow agent. Claude Code also runs the hook for a session in its own worktree. Pi has no such session, and `hook.event.WorktreeRemove` waits for the decision about it (PHEV-16). | PHEV-11 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreecreate) |
| `hook.event.WorktreeRemove` | Runs a hook when Claude Code removes a worktree that a `WorktreeCreate` hook made, and the hook deletes the folder. | PHEV-16 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreeremove) |

## Works, with a limit (1)

It works, but not in every case. Each limit has a reason: a gap, a decision, or a requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.event.Notification` | Runs a hook when Claude Code sends a notification, and a matcher selects the hook by the type of the notification. The notification types about an elicitation wait for PHEV-14. | Only `idle_prompt` runs a hook: the model has finished, and the user has typed nothing since. The other types run no hook. Reason: PHEV-12<br>[A Notification hook for idle\_prompt runs once after a run ends and the terminal stays idle](../../features/hook/idle-notification.feature)<br>[A Notification hook for idle\_prompt runs once after a run that ends in an error](../../features/hook/idle-notification.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#notification) |

## Deferred (2)

The maintainer put this off. It does not count as closed.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.event.TaskCompleted` | Runs a hook when a task is marked as completed, and the hook can keep the task open. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted) |
| `hook.event.TaskCreated` | Runs a hook when the model creates a task with the TaskCreate tool, and the hook can refuse the task. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated) |

## Works (14)

It works, and the behavioral scenarios of the row run it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.event.PostCompact` | Runs a hook after a manual or automatic compaction, and gives it the summary. | [A turn that fills the context window runs PostCompact with trigger auto](../../features/hook/compaction.feature)<br>[After a manual compaction one notice lists how each PostCompact hook ended](../../features/hook/compaction.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#postcompact) |
| `hook.event.PostModelSwitch` | Runs a hook after the session's model changes, and adds the hook's output to the next request. | [A model switch runs the PostModelSwitch hook with the switch in its input](../../features/hook/model-switch.feature)<br>[Switching the model in the terminal runs the PostModelSwitch hook with source command and cycling runs it with source picker](../../features/hook/model-switch.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#postmodelswitch) |
| `hook.event.PostToolUse` | Runs a hook after a tool call succeeds, and the hook can add feedback or replace the output that the model reads. | [A PostToolUse block keeps the tool output and adds the hook's feedback](../../features/hook/tool-use.feature)<br>[A PostToolUse hook's updated tool output replaces what the model reads](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#posttooluse) |
| `hook.event.PostToolUseFailure` | Runs a hook after a tool that started has failed, and the hook can add context next to the error. | [A failed read runs the PostToolUseFailure hooks its matchers select and no PostToolUse hook](../../features/hook/tool-failure.feature)<br>[A PostToolUseFailure hook's additional context reaches the model after the failed result](../../features/hook/tool-failure.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolusefailure) |
| `hook.event.PreCompact` | Runs a hook before a manual or automatic compaction, and the hook can stop the compaction. | [A compaction with instructions gives the PreCompact hook the instructions](../../features/hook/session.feature)<br>[A PreCompact hook that exits 2 blocks the compaction](../../features/hook/session.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#precompact) |
| `hook.event.PreToolUse` | Runs a hook after the model has chosen a tool's input and before the tool runs, and the hook can block the call or change the input. | [A PreToolUse hook that exits 2 blocks the tool call with its command and stderr](../../features/hook/tool-use.feature)<br>[A PreToolUse hook runs once for a scripted bash call with Claude's tool name and input](../../features/hook/tool-use.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#pretooluse) |
| `hook.event.SessionEnd` | Runs a hook when a session ends, and tells it why the session ended. | [Resuming a saved session runs SessionEnd with reason resume and SessionStart with source resume](../../features/hook/session-end.feature)<br>[A SessionEnd matcher selects only the clear run of a new session](../../features/hook/session-end.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#sessionend) |
| `hook.event.SessionStart` | Runs a hook when a session starts, resumes, is cleared, is compacted, or is forked, and adds the hook's output to the model's context. | [A new session runs SessionEnd with reason clear and SessionStart with source clear](../../features/hook/session.feature)<br>[Forking a session runs SessionEnd with reason resume and SessionStart with source fork](../../features/hook/session.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#sessionstart) |
| `hook.event.Stop` | Runs a hook when the model has finished its answer in the main conversation, and the hook can make it continue with a reason. | [Every blocking stop hook's reason reaches the model in one feedback message](../../features/hook/prompt-and-stop.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#stop) |
| `hook.event.StopFailure` | Runs a hook in place of `Stop` when an API error ends the turn. | [A turn the model ends in an authentication error runs the StopFailure hook](../../features/hook/stop-failure.feature)<br>[An error turn of type \<error type> runs only the StopFailure hook whose matcher names it](../../features/hook/stop-failure.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#stopfailure) |
| `hook.event.SubagentStart` | Runs a hook when a subagent starts, and adds the hook's context to the subagent. | [A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more](../../features/plugin/subagent-child.feature)<br>[A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more](../../features/plugin/subagent-child.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#subagentstart) |
| `hook.event.SubagentStop` | Runs a hook when a subagent has finished its answer, and the hook can make it continue. | [A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more](../../features/plugin/subagent-child.feature)<br>[A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more](../../features/plugin/subagent-child.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#subagentstop) |
| `hook.event.UserPromptExpansion` | Runs a hook when a command that the user typed expands into a prompt, and the hook can block the expansion or add context. | [An expansion hook with the matcher demo:deploy blocks the typed command](../../features/hook/prompt-expansion.feature)<br>[An expansion hook records the typed plugin \<typed kind>, and the model gets the expanded text](../../features/hook/prompt-expansion.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#userpromptexpansion) |
| `hook.event.UserPromptSubmit` | Runs a hook when a prompt is submitted and before the model reads it, and the hook can block the prompt or add context. | [A blocked prompt shows the user why and does not reach the model](../../features/hook/messages.feature) | [2.1.358](https://code.claude.com/docs/en/hooks#userpromptsubmit) |
