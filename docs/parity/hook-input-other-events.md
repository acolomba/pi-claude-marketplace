<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->

# Hook input of the other events

Each row is a field that an event gives its hooks. The extension does not run these events yet.

This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.

## Open (55)

This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.input.ConfigChange.file_path` | Gives the path of the configuration file that changed. The field can be missing. | PHEV-05 | [2.1.358](https://code.claude.com/docs/en/hooks#configchange-input) |
| `hook.input.ConfigChange.hook_event_name` | Names the event, `ConfigChange`, so that one script can serve several events. | PHEV-05 | [2.1.358](https://code.claude.com/docs/en/hooks#configchange-input) |
| `hook.input.ConfigChange.source` | Says which kind of configuration changed: `user_settings`, `project_settings`, `local_settings`, `policy_settings`, or `skills`. A matcher selects by this value. | PHEV-05 | [2.1.358](https://code.claude.com/docs/en/hooks#configchange-input) |
| `hook.input.FileChanged.event` | Says what happened to the file: `change` for a changed file, `add` for a new one, or `unlink` for a deleted one. | PHEV-04 | [2.1.358](https://code.claude.com/docs/en/hooks#filechanged-input) |
| `hook.input.FileChanged.file_path` | Gives the absolute path of the watched file that changed. | PHEV-04 | [2.1.358](https://code.claude.com/docs/en/hooks#filechanged-input) |
| `hook.input.FileChanged.hook_event_name` | Names the event, `FileChanged`, so that one script can serve several events. | PHEV-04 | [2.1.358](https://code.claude.com/docs/en/hooks#filechanged-input) |
| `hook.input.InstructionsLoaded.file_path` | Gives the absolute path of the instruction file that went into the context. | PHEV-03 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.InstructionsLoaded.hook_event_name` | Names the event, `InstructionsLoaded`, so that one script can serve several events. | PHEV-03 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.InstructionsLoaded.load_reason` | Says why the file was loaded: `session_start`, `compact`, `nested_traversal`, `path_glob_match`, or `include`. A matcher selects by this value. PHEV-03 covers `session_start` and `compact`. The other three values have their own rows, such as `hook.event.InstructionsLoaded.include`. | PHEV-03 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.InstructionsLoaded.memory_type` | Says to whom the instruction file belongs: `User`, `Project`, `Local`, or `Managed`. | PHEV-03 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.Interrupt.hook_event_name` | Names the event, `Interrupt`, so that one script can serve several events. | PHEV-09 | [2.1.358](https://code.claude.com/docs/en/hooks#interrupt-input) |
| `hook.input.Interrupt.reason` | Says what ended the turn: `stop` for a stop key or request, `permission_denied` for a refused permission, `rewind` for a return to an earlier message, or `other`. | PHEV-09 | [2.1.358](https://code.claude.com/docs/en/hooks#interrupt-input) |
| `hook.input.Interrupt.source` | Says who stopped the turn: `user` for a person, `session` for Claude in another session, or `system` for a hook, a plugin, a permission check, or a service. A matcher selects by this value. Pi can supply only `user`. | PHEV-09 | [2.1.358](https://code.claude.com/docs/en/hooks#interrupt-input) |
| `hook.input.Interrupt.via` | Says where the interrupt came from: `terminal` for the session's own terminal, or `client` for an app or a service. The field can be missing. | PHEV-09 | [2.1.358](https://code.claude.com/docs/en/hooks#interrupt-input) |
| `hook.input.MessageDisplay.delta` | Holds the new lines of the message since the part before. In a run without a terminal it holds the whole message. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.MessageDisplay.final` | Is `true` for the last part of a message, so that a script knows that the message is complete. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.MessageDisplay.hook_event_name` | Names the event, `MessageDisplay`, so that one script can serve several events. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.MessageDisplay.index` | Counts the parts of one message from 0, so that a script knows the place of this part. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.MessageDisplay.message_id` | Identifies the message on the screen with a UUID, which stays the same for every part of that message. It is not the message id of the API. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.MessageDisplay.turn_id` | Identifies the current turn with a UUID, so that a script can keep the messages of one turn together. | PHEV-08 | [2.1.358](https://code.claude.com/docs/en/hooks#messagedisplay-input) |
| `hook.input.PermissionDenied.hook_event_name` | Names the event, `PermissionDenied`, so that one script can serve several events. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionDenied.mcp_server` | Says for a tool of an MCP server which server it belongs to, and with `source` where the server's definition comes from. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionDenied.reason` | Says why auto mode denied the call, such as the rule that matched, or that the check itself was unavailable. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionDenied.tool_input` | Holds the arguments of the denied call. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionDenied.tool_name` | Names the tool whose call was denied, such as `Bash`, `Edit`, or `mcp__<server>__<tool>`. A matcher selects by this name. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionDenied.tool_use_id` | Identifies the denied call. PHEV-15 covers the tool calls of a subagent. The main session has its own row, `hook.event.PermissionDenied.main-session`. | PHEV-15 | [2.1.358](https://code.claude.com/docs/en/hooks#permissiondenied-input) |
| `hook.input.PermissionRequest.hook_event_name` | Names the event, `PermissionRequest`, so that one script can serve several events. | PHEV-02 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest-input) |
| `hook.input.PermissionRequest.mcp_server` | Says for a tool of an MCP server which server it belongs to, and with `source` where the server's definition comes from. | PHEV-02 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest-input) |
| `hook.input.PermissionRequest.tool_input` | Holds the arguments of the call that needs the permission, so that a script can judge it. | PHEV-02 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest-input) |
| `hook.input.PermissionRequest.tool_name` | Names the tool that needs the permission, such as `Bash`, `Edit`, or `mcp__<server>__<tool>`. A matcher selects by this name. | PHEV-02 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest-input) |
| `hook.input.PostToolBatch.hook_event_name` | Names the event, `PostToolBatch`, so that one script can serve several events. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PostToolBatch.tool_calls` | Lists every tool call of the batch, so that one run of a script can look at all of them. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PostToolBatch.tool_calls.tool_input` | Holds the arguments of one call in the batch. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PostToolBatch.tool_calls.tool_name` | Names the tool of one call in the batch, such as `Read` or `mcp__<server>__<tool>`. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PostToolBatch.tool_calls.tool_response` | Holds the result of one call as the model reads it: a text or a list of content blocks, and not the object that a `PostToolUse` hook gets. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PostToolBatch.tool_calls.tool_use_id` | Identifies one call in the batch. | PHEV-01 | [2.1.358](https://code.claude.com/docs/en/hooks#posttoolbatch-input) |
| `hook.input.PreModelSwitch.cache_ttl` | Says how long the main conversation's prompt cache lives: `5m` or `1h`. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.context_tokens` | Counts the tokens that the next request sends to the new model again. The value is 0 before the first answer. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.estimated_cache_write_usd` | Estimates in US dollars what it costs to write the conversation into the prompt cache of the new model. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.from_model` | Names the model that the session uses now, before the switch. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.hook_event_name` | Names the event, `PreModelSwitch`, so that one script can serve several events. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.pricing` | Says which price the estimate uses: `configured`, `catalog`, or `default`. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.prompt_cache_warm` | Says whether the prompt cache of the current model is probably still warm, so that the switch would lose it. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.requested_model` | Gives the name with which the user asked for the model, such as `opus`, or `null` for the default model. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.source` | Says where the request came from: `command`, `picker`, or `sdk`. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreModelSwitch.to_model` | Names the model that the session would use after the switch. A matcher selects by the canonical name of this model. | PHEV-06 | [2.1.358](https://code.claude.com/docs/en/hooks#premodelswitch-input) |
| `hook.input.PreSkillShellCommand.command_name` | Names the skill or command that is loading, such as `my-plugin:deploy`. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.command_source` | Says where the skill or command comes from, such as `userSettings`, `projectSettings`, `plugin`, or `builtin`. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.hook_event_name` | Names the event, `PreSkillShellCommand`, so that one script can serve several events. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.invoked_by` | Says who started the skill or command: `user`, `claude`, or `other`, such as a subagent that loads the skill at its start. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.tool_input` | Holds the shell command in its field `command`, as it would run, with the arguments filled in. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.tool_name` | Names the shell tool that is about to run the command: `Bash` or `PowerShell`. A matcher selects by this name. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.PreSkillShellCommand.tool_use_id` | Identifies this command. The id belongs to no tool call in the transcript. | PHEV-07 | [2.1.358](https://code.claude.com/docs/en/hooks#preskillshellcommand-input) |
| `hook.input.WorktreeCreate.hook_event_name` | Names the event, `WorktreeCreate`, so that one script can serve several events. | PHEV-11 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreecreate-input) |
| `hook.input.WorktreeCreate.name` | Gives the short name of the new worktree, which the user chose or Claude Code made up, so that a script can name the folder after it. | PHEV-11 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreecreate-input) |

## Deferred (40)

The maintainer put this off. It does not count as closed.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.input.CwdChanged.hook_event_name` | Names the event, `CwdChanged`, so that one script can serve several events. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#cwdchanged-input) |
| `hook.input.CwdChanged.new_cwd` | Gives the folder that the session works in now, so that a script can load the settings that belong to it. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#cwdchanged-input) |
| `hook.input.CwdChanged.old_cwd` | Gives the folder that the session worked in before the change. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#cwdchanged-input) |
| `hook.input.DirectoryAdded.directory` | Gives the absolute path of the folder that was added to the session. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#directoryadded-input) |
| `hook.input.DirectoryAdded.hook_event_name` | Names the event, `DirectoryAdded`, so that one script can serve several events. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#directoryadded-input) |
| `hook.input.DirectoryAdded.source` | Says how the folder was added: `slash_command` for `/add-dir`, or `register_repo_root` for a request of an SDK client. A matcher selects by this value. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#directoryadded-input) |
| `hook.input.Elicitation.elicitation_id` | Holds the id that the MCP server gave to its request. The field can be missing. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.hook_event_name` | Names the event, `Elicitation`, so that one script can serve several events. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.mcp_server_name` | Names the MCP server that asks the user for input. A matcher selects by this name. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.message` | Holds the text with which the MCP server asks the user. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.mode` | Says how the server asks: `form` for values that the user types in, or `url` for a page that the user opens in a browser. The field can be missing. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.requested_schema` | Describes the fields of the form as a JSON schema, so that a script knows which values the server wants. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.Elicitation.url` | Gives the address of the page that the user has to open, such as a sign-in page, when the mode is `url`. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitation-input) |
| `hook.input.ElicitationResult.action` | Says what the user did with the request: `accept`, `decline`, or `cancel`. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.ElicitationResult.content` | Holds the values that the user typed into the form. The field can be missing. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.ElicitationResult.elicitation_id` | Holds the id that the MCP server gave to the request that the user answered. The field can be missing. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.ElicitationResult.hook_event_name` | Names the event, `ElicitationResult`, so that one script can serve several events. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.ElicitationResult.mcp_server_name` | Names the MCP server that gets the answer. A matcher selects by this name. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.ElicitationResult.mode` | Says how the server asked: `form` for values that the user types in, or `url` for a page that the user opens in a browser. The field can be missing. The MCP clients handle server questions without exposing the hook to this extension. | D-CPL21-04 | [2.1.358](https://code.claude.com/docs/en/hooks#elicitationresult-input) |
| `hook.input.InstructionsLoaded.globs` | Lists the path patterns from the `paths` field of the rule file, when a file that matches them made Claude Code load it. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.InstructionsLoaded.parent_file_path` | Gives the path of the instruction file that includes this one, when the file was loaded through an include. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.InstructionsLoaded.trigger_file_path` | Gives the path of the file whose use made Claude Code load the instruction file later in the session. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#instructionsloaded-input) |
| `hook.input.PermissionRequest.permission_suggestions` | Lists the changes of the permission settings that Claude Code suggests for this request, such as a new allow rule. A hook can return one of them as it is. The field needs permission rules, which Pi does not have. A hook that allows the call again at each question gives the user the same result. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#permissionrequest-input) |
| `hook.input.TaskCompleted.hook_event_name` | Names the event, `TaskCompleted`, so that one script can serve several events. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCompleted.task_description` | Holds the longer description of the task that is being completed. The field can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCompleted.task_id` | Identifies the task that is being completed. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCompleted.task_subject` | Holds the title of the task that is being completed. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCompleted.team_name` | Names the agent team, with a name that comes from the session. The field is deprecated, and it can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCompleted.teammate_name` | Names the teammate of an agent team that completes the task. The field can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcompleted-input) |
| `hook.input.TaskCreated.hook_event_name` | Names the event, `TaskCreated`, so that one script can serve several events. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TaskCreated.task_description` | Holds the longer description of the new task. The field can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TaskCreated.task_id` | Identifies the task that is being created. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TaskCreated.task_subject` | Holds the title of the new task, so that a script can check how it is written. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TaskCreated.team_name` | Names the agent team, with a name that comes from the session. The field is deprecated, and it can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TaskCreated.teammate_name` | Names the teammate of an agent team that creates the task. The field can be missing. | D-CPL-03 | [2.1.358](https://code.claude.com/docs/en/hooks#taskcreated-input) |
| `hook.input.TeammateIdle.hook_event_name` | Names the event, `TeammateIdle`, so that one script can serve several events. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#teammateidle-input) |
| `hook.input.TeammateIdle.team_name` | Names the agent team, with a name that comes from the session. The field is deprecated. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#teammateidle-input) |
| `hook.input.TeammateIdle.teammate_name` | Names the teammate that is about to go idle. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#teammateidle-input) |
| `hook.input.WorktreeRemove.hook_event_name` | Names the event, `WorktreeRemove`, so that one script can serve several events. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreeremove-input) |
| `hook.input.WorktreeRemove.worktree_path` | Gives the absolute path of the worktree that Claude Code removes. | D-CPL-06 | [2.1.358](https://code.claude.com/docs/en/hooks#worktreeremove-input) |

## Declined (2)

The maintainer decided against this.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `hook.input.Setup.hook_event_name` | Names the event, `Setup`, so that one script can serve several events. Pi keeps its own command line. The extension does not register Claude Code's Setup flags. | D-CPL10-01 | [2.1.358](https://code.claude.com/docs/en/hooks#setup-input) |
| `hook.input.Setup.trigger` | Says which kind of start runs the hook: `init` or `maintenance`. A matcher selects by this value. Pi keeps its own command line. The extension does not register Claude Code's Setup flags. | D-CPL10-01 | [2.1.358](https://code.claude.com/docs/en/hooks#setup-input) |
