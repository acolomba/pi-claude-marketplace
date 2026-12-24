# Claude Code subagent hooks -- evidence

This file records what Claude Code does when a subagent starts and ends: the input and the response of the `Agent` tool, the names `Agent` and `Task` in a matcher and in `if`, the input and the output of the `SubagentStart` and `SubagentStop` hooks, and their order and count. It also records how pi-subagents 0.89.2 runs a child, and what a parent extension can see of each child in Pi 1.9.1. The hooks bridge follows it in `extensions/pi-claude-marketplace/bridges/hooks/` (HMAT-01 to HMAT-03, HEVT-05 to HEVT-08, D-RG4-01 to D-RG4-05). The compatibility rules are in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#subagent-hooks).

## Source

- Claude Code version: 2.1.347, the installed command-line tool. The probe of the model switch hooks used 2.1.346. The installed version moved during the milestone.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-agent-core` 1.9.1, the installed packages.
- pi-subagents version: 0.89.2, the floor of this extension (D-CPR-01), as the integration tests install it.
- Date probed: 2026-12-15. Four more runs of Claude Code, p10 to p13, ran on 2026-12-16. The runs of pi-subagents, 1 to 9, ran on 2026-12-15, and the run 8a on 2026-12-16.
- The method of `.agents/skills/claude-code-compat-research`. The binary holds its code as bytecode, so only its strings can be read.
- Each fact carries a tag:
  - `[docs]` is a public page under `code.claude.com/docs/en/`: `hooks.md`, `sub-agents.md`, `hooks-guide.md`, `tools-reference.md`, and `changelog.md`, read on 2026-12-15.
  - `[binary-read]` is a string constant in the 2.1.347 binary.
  - `[probe pN]` is a run of the 2.1.347 binary in a sandbox. The sandbox had only a loopback network, a throwaway home directory and `CLAUDE_CONFIG_DIR`, and a local stub server in place of the model API. The stub logged each request and answered from a script of the run: a tool call, a text, or an HTTP 400. The binary ran in its print mode with stream-json output. The fixture held a project agent `reviewer`, a plugin `probeplug` with the agent `pagent`, and, for one run, a user agent. Each hook was a `command` hook of one Node script that added its stdin to a log, and then printed context, blocked once or always, exited 2, denied, or rewrote the input, as the run asked. Runs p1 to p9 used that fixture. Runs p10 to p13 used a smaller one: no agent and no plugin, one `Stop` or `SubagentStop` hook, and a stub that answered `Done.`, or for a `SubagentStop` run first gave one `Agent` call. No request left the machine.
  - `[pi-subagents 0.89.2 <file>:<lines>]` is a read of the installed package, with the file inside the package.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi packages.
  - `[run N]` is a run of the real pi-subagents 0.89.2 under Pi 1.9.1, with this extension, a scripted model on loopback, and a recording hook.
- Where Claude Code printed a path or an id of the probe machine, this file shows a placeholder: `<tmp>` for the probe tree, `<config>` for its `CLAUDE_CONFIG_DIR`, `<project>`, `<session id>`, and `<agent id>`.

## 1. The Agent tool

### The tool name

The hooks and the model API see `Agent`. The stream-json `init` message lists the tool as `Task`, its SDK name `[probe p1, p2]`. The tool was renamed from `Task` to `Agent` in 2.1.63, and "Existing `Task(...)` references in settings and agent definitions still work as aliases" `[docs]` sub-agents.md:536.

### The input

The schema that the print-mode session sent to the model `[probe p1]`:

| Field               | Type                                  | Required | Note                                                                                                                   |
| ------------------- | ------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `description`       | string                                | yes      | "A short (3-5 word) description of the task"                                                                           |
| `prompt`            | string                                | yes      | "The task for the agent to perform"                                                                                    |
| `subagent_type`     | string                                | no       | when it is left out, the child runs as `general-purpose` `[probe p9]`. `"fork"` gives `agent_type` `fork` `[probe p9]` |
| `model`             | `sonnet`, `opus`, `haiku`, or `fable` | no       |                                                                                                                        |
| `effort`            | `low` to `max`                        | no       |                                                                                                                        |
| `run_in_background` | boolean                               | no       | "Agents run in the background by default": a call that leaves it out runs in the background in print mode `[probe p1]` |
| `isolation`         | `worktree` or `remote`                | no       |                                                                                                                        |

The schema allows no other field. It has no `name`, `cwd`, or `mode`. The binary holds a `name` description ("Name for the spawned agent...") that belongs to agent teams `[binary-read]`. When a call leaves out `subagent_type`, the `tool_input` of its `PreToolUse` has no `subagent_type` key `[probe p9]`.

### The response

| Run                        | `tool_response` of `PostToolUse`                                                                                                                                                                                                                                                               | Evidence     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Foreground, success        | `{status:"completed", prompt, agentId, agentType, toolsUsed, harnessNoteCount, harnessTailCount, adviceNotes, harnessSectionHash, content:[{type:"text", text}], resolvedModel, totalDurationMs, totalTokens, totalToolUseCount, usage{...}, toolStats{...}, toolsUsedLine, canContinueAgent}` | `[probe p2]` |
| Background launch          | `{isAsync:true, status:"async_launched", agentId, description, resolvedModel, prompt, outputFile, canReadOutputFile:true, canContinueAgent:true}`                                                                                                                                              | `[probe p1]` |
| Unknown `subagent_type`    | no `PostToolUse`. `PostToolUseFailure` with the `error` "Agent type 'nosuch' not found. Available agents: ..." and `is_interrupt: false`. No `SubagentStart`                                                                                                                                   | `[probe p3]` |
| The child gets an HTTP 400 | `PostToolUseFailure` with the `error` "Agent terminated early due to an API error: API Error: 400 ..."                                                                                                                                                                                         | `[probe p3]` |

`agentId` is 17 hexadecimal characters, and it equals the `agent_id` of the same child's `SubagentStart` and `SubagentStop` `[probe p1, p2]`.

### What `PreToolUse` can do

- `permissionDecision: "deny"` starts no child and runs no `SubagentStart`. The model gets an error tool result, "PreToolUse:Agent hook error: DENIED ..." `[probe p3]`.
- An exit 2 does the same, with the text `PreToolUse:Agent hook error: [<command>]: <stderr>` `[probe p3]`.
- `updatedInput` applies. A rewrite of `subagent_type` to `probeplug:pagent` and of `prompt` ran the plugin agent with the new prompt, and `PostToolUse` showed the rewritten `tool_input` `[probe p3]`.

## 2. `Agent` and `Task` in a matcher and in `if`

Each row is a real `Agent` call: p1 calls the project agent `reviewer` in the background, p2 calls the plugin agent `probeplug:pagent` in the foreground, and p3 tests the regular expressions.

| Hook field | Value                                      | Runs on an `Agent` call          | Run |
| ---------- | ------------------------------------------ | -------------------------------- | --- |
| `matcher`  | `Agent`, `Agent\|Task`, `*`                | yes                              | p1  |
| `matcher`  | `Task`                                     | yes                              | p1  |
| `matcher`  | `Task\|Edit`                               | yes                              | p1  |
| `matcher`  | `^Task$`                                   | yes                              | p1  |
| `matcher`  | `^T`, `.*ask$`                             | yes                              | p3  |
| `matcher`  | `Tas`                                      | no                               | p3  |
| `matcher`  | `Task(reviewer)`                           | no, on a `reviewer` call         | p1  |
| `if`       | `Agent`, `Task`                            | yes                              | p2  |
| `if`       | `Agent(*)`, `Task(*)`                      | yes                              | p1  |
| `if`       | `Agent(reviewer)`, `Task(reviewer)`        | no, on a `reviewer` call         | p1  |
| `if`       | `Agent(other)`                             | no                               | p1  |
| `if`       | `Agent(probeplug:pagent)`, `Agent(pagent)` | no, on a `probeplug:pagent` call | p2  |

`PostToolUse` and `PostToolUseFailure` follow the same rules `[probe p1, p3]`.

So an exact list member `Task` selects the `Agent` tool, and a regular expression is tested against `Agent` and against the alias `Task`. `^T` and `.*ask$` match. `Tas` does not, because `Tas` is an exact list member that names no tool. `tool_name` in the stdin stays `Agent`, whichever name the matcher used. In `if`, the bare name and `(*)` select every call, and any other argument selects none: Claude Code 2.1.347 does not match an agent name in `Agent(<x>)`. The hooks guide agrees: it lists the tools whose `if` argument is read (Bash, PowerShell, Monitor, Read, Edit, Write, NotebookEdit, Grep, Glob) and says "For other tools, use the tool's full name alone" `[docs]` hooks-guide.md:788-797.

## 3. The input of `SubagentStart` and `SubagentStop`

### SubagentStart

The keys of a run: `session_id` and `transcript_path`, both of the main session, `cwd`, `prompt_id`, `agent_id`, `agent_type`, and `hook_event_name`. The input has no `permission_mode`, `effort`, or `model` `[probe p1]`. The documents list the common fields plus `agent_id` and `agent_type` `[docs]` hooks.md:2787-2800.

### SubagentStop

The keys of a run: `session_id` and `transcript_path` of the main session, `cwd`, `prompt_id`, `permission_mode`, `agent_id`, `agent_type`, `effort`, `model`, `context_window`, `hook_event_name`, `stop_hook_active`, `agent_transcript_path` (`<config>/projects/<project>/<session id>/subagents/agent-<agent id>.jsonl`), `last_assistant_message`, `background_tasks`, and `session_crons` `[probe p1]`. For a background child, `background_tasks` held the child itself as `running`, with the type `subagent` and its `agent_type` `[probe p1]`. The documents say that `background_tasks` and `session_crons` "are scoped to the parent session" `[docs]` hooks.md:2837.

### The matcher

| Agent                                   | `agent_type`                             | Evidence                             |
| --------------------------------------- | ---------------------------------------- | ------------------------------------ |
| built in, with `subagent_type` left out | `general-purpose`                        | `[probe p9]`                         |
| the built-in fork                       | `fork`                                   | `[probe p9]`                         |
| a project agent                         | its frontmatter `name`, `reviewer`       | `[probe p1]`                         |
| a plugin agent                          | `probeplug:pagent`, with the plugin name | `[probe p2]`, `[docs]` hooks.md:2781 |

On `probeplug:pagent` `[probe p2]`, a hook ran for no matcher, for `""`, for `probeplug:pagent` (it holds `:`, so it is a regular expression), for `^probeplug:pagent$`, and for `reviewer|probeplug:pagent`. A hook did not run for `pagent`, `^pagent$`, `probeplug`, or `probeplug_pagent`. So an exact list compares the whole name, and the colon sends a plugin agent's name to an unanchored regular expression, as the documents warn: "anchor the matcher with `^` and `$`" `[docs]` hooks.md:2781. A matcher that names an agent does not match an empty `agent_type` `[docs]` hooks.md:2833.

## 4. The output

### SubagentStart

| Output                                 | Effect                                                                                                                                          | Evidence                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `hookSpecificOutput.additionalContext` | reaches the child in its first request, as a system message `SubagentStart hook additional context: <text>`, after the user message of the task | `[probe p1]`                                                                                                  |
| plain stdout on exit 0                 | not sent to the child                                                                                                                           | `[probe p2]`                                                                                                  |
| exit 2                                 | the child runs. The debug log reads "Hook SubagentStart:\<agent_type> (SubagentStart) error: status code 2"                                     | `[probe p5]`, `[docs]` hooks.md:1093 "Shows stderr to user only"                                              |
| a block                                | not possible: "SubagentStart hooks can't block subagent creation"                                                                               | `[docs]` hooks.md:2802                                                                                        |
| waiting                                | the child waits: a hook that slept 3 seconds delayed the child's first request                                                                  | `[probe p9]`                                                                                                  |
| a second run                           | the context goes in again only when the child's context no longer holds the earlier copy                                                        | `[docs]` hooks.md:2817, `[probe p6]`: a resume ran `SubagentStart` again, and the context did not go in twice |

### SubagentStop

| Output                                 | Effect                                                                                                                                                                              | Evidence                                                                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `decision: "block"` with a `reason`    | the child goes on. It gets a user `<system-reminder>` `Stop hook feedback:\n<reason>`, and a system message "SubagentStop hook blocking error from command: ..."                    | `[probe p2]`                                                                                                                                          |
| `decision: "block"` with no `reason`   | the child goes on. The user text is `Stop hook feedback:\nBlocked by hook`, and the system message is `SubagentStop hook blocking error from command: "<command>": Blocked by hook` | `[probe p12]`                                                                                                                                         |
| exit 2                                 | the child goes on once. The feedback is `Stop hook feedback:\n[<command>]: <stderr>`                                                                                                | `[probe p5, p13]`: with the stderr `fix it`, `Stop hook feedback:\n[<command>]: fix it`. `[docs]` hooks.md:1081 "Prevents the subagent from stopping" |
| `hookSpecificOutput.additionalContext` | the child goes on once. The feedback is a user `<system-reminder>` "SubagentStop hook additional context: ..."                                                                      | `[probe p5]`, `[docs]` hooks.md:2856                                                                                                                  |
| `continue: false` with a block         | the child ends with no continuation                                                                                                                                                 | `[probe p5]`                                                                                                                                          |
| plain stdout                           | no effect, and not sent                                                                                                                                                             | `[probe p5]`                                                                                                                                          |
| a block on every run                   | 9 runs: 8 continuations, and the ninth block is overridden, the same cap of 8 as `Stop`                                                                                             | `[probe p5]`, `[binary-read]` "For Stop/SubagentStop hooks, check stop_hook_active ... CLAUDE_CODE_STOP_HOOK_BLOCK_CAP"                               |
| `stop_hook_active`                     | `false` on the first run, `true` on a run after a block                                                                                                                             | `[probe p2]`                                                                                                                                          |
| a missing script                       | an exit 2 with an empty stdout and a stderr that holds `No such file` or `can't open` is an error that does not block                                                               | `[docs]` hooks.md:849, not probed                                                                                                                     |
| waiting                                | `SubagentStop` ended before `PostToolUse` of the `Agent` call started                                                                                                               | `[probe p9]`                                                                                                                                          |

A background child can be blocked too `[probe p6]`.

### Stop of the main session

| Output                               | Effect                                                                                                                                                                    | Evidence      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| exit 2 with the stderr `fix it`      | the run goes on. The user text is `Stop hook feedback:\n[<command>]: fix it`, where `<command>` is the hook's command as declared                                         | `[probe p10]` |
| `decision: "block"` with no `reason` | the run goes on. The user text is `Stop hook feedback:\nBlocked by hook`, and the system message is `Stop hook blocking error from command: "<command>": Blocked by hook` | `[probe p11]` |

In p10 to p13 the user text is inside a `<system-reminder>`, after Claude Code's sentence that the text is the output of a hook. So `Stop` and `SubagentStop` word an exit 2 and a block with no reason by the rule of the other events: the reason of an exit 2 follows the command in brackets, and a block with no reason reads "Blocked by hook".

## 5. Order and count

| Run                                                                               | Order                                                                                                                                                                                                                                                                                                                                                                             | Evidence     |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Foreground                                                                        | `PreToolUse` of `Agent`, `SubagentStart`, the child's tool hooks, `SubagentStop` (once for each block, and once at the end), `PostToolUse` of `Agent`, then `Stop` of the main session                                                                                                                                                                                            | `[probe p2]` |
| Background, the default in print mode                                             | `PreToolUse` of `Agent`, then `PostToolUse` of `Agent` and `SubagentStart` at the same time. The main turn ends and `Stop` runs. Later `SubagentStop` runs, a task notification reaches the main session as a user message, a new main turn starts, and `Stop` runs again                                                                                                         | `[probe p1]` |
| Two foreground calls in one message                                               | each call has its own `PreToolUse`, `SubagentStart`, `SubagentStop`, and `PostToolUse`                                                                                                                                                                                                                                                                                            | `[probe p4]` |
| Nested: a child calls `Agent`                                                     | the nested `PreToolUse` of `Agent` carries the calling child's `agent_type` and `agent_id`. The nested `SubagentStart` and `SubagentStop` carry the nested child's `agent_id` and the main session's `session_id`                                                                                                                                                                 | `[probe p4]` |
| Resume: `SendMessage {to, message, summary}` to a background agent that has ended | `SubagentStart` runs again with the same `agent_id`, then `SubagentStop` again, with `stop_hook_active` back at `false`. The child gets `The coordinator sent a message while you were working:\n<msg>\n\nAddress this before completing your current task.` The response of `SendMessage` is `{success:true, message:"Resuming agent ...", resumedAgentId, revivedAgentId, ...}` | `[probe p6]` |
| The child fails with an API error                                                 | `SubagentStart`, then `StopFailure` inside the child, with `agent_id`, `agent_type`, `error: "unknown"`, and `last_assistant_message: "API Error: 400 probe stub error"`. No `SubagentStop`. Then `PostToolUseFailure` of `Agent`. The stub saw 4 requests of the child, with retries                                                                                             | `[probe p3]` |
| The child is stopped with `TaskStop {task_id}`                                    | the stopped child runs no `SubagentStop`, no `StopFailure`, and no `PostToolUse` for its running Bash call. The response of `TaskStop` is `{message:"Successfully stopped task: <id> (<description>)", task_id, task_type:"local_agent", command}`. A sibling child ends normally                                                                                                 | `[probe p7]` |

Other rules:

- `Stop` never runs for a child. A child's end is `SubagentStop` only `[probe p4]`.
- The tool hooks of a child carry `agent_id` and `agent_type`, and `session_id` names the main session `[probe p1]`.
- `PostToolBatch` runs in children too `[probe p4]`. This extension does not run `PostToolBatch`.
- The frontmatter `hooks` of a plugin agent (`Stop`, `SubagentStop`, `PreToolUse`) did not run `[probe p8]`, as the documents say `[docs]` sub-agents.md:239. The frontmatter hooks of a user agent ran, and its frontmatter `Stop` ran as `hook_event_name: "SubagentStop"`. The debug log read "Registered 3 frontmatter hook(s) from agent 'fmagent'" `[probe p8]`, `[docs]` hooks.md:711. The agents bridge of this extension drops the `hooks` of a plugin agent for this reason.
- The built-in `web-fetch` subagent runs the two events only from managed settings `[docs]` hooks.md:2785, 2825.

## 6. Handler types and time limits

| Event           | Handler types                                              | Evidence                    |
| --------------- | ---------------------------------------------------------- | --------------------------- |
| `SubagentStart` | `command`, `http`, `mcp_tool`                              | `[docs]` hooks.md:4222-4245 |
| `SubagentStop`  | all five: `command`, `http`, `mcp_tool`, `prompt`, `agent` | `[docs]` hooks.md:4205-4218 |

The default time limits are 600 seconds for `command`, `http`, and `mcp_tool`, 30 seconds for `prompt`, and 60 seconds for `agent`. Neither event has a default of its own `[docs]` hooks.md:937. With `async: true`, a hook cannot block or change anything `[docs]` hooks.md:4389. That was not probed on these events.

## 7. How pi-subagents 0.89.2 runs a child

### Where a child runs

- A foreground child runs in the parent Pi process, as an in-process session. "Foreground children load no ambient extensions" `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:111]`. The launch sets `ambientExtensions` only for the runner host `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:206]`, and the session factory passes `noExtensions: !launch.ambientExtensions` `[pi-subagents 0.89.2 src/runs/shared/child-session.js:456-460]`. A foreground child gets only `PI_SUBAGENT_EXTENSION_BINDINGS` in its environment, and the parent's environment comes back after the start `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:232-236]`. It gets no `PI_SUBAGENT_CHILD`.
- A background child runs in a runner process that pi-subagents starts `[pi-subagents 0.89.2 src/runs/background/async-execution.js:557]`. The runner sets `PI_SUBAGENT_CHILD=1` `[pi-subagents 0.89.2 src/runs/background/subagent-runner.js:89-92]` and loads the ambient extensions into each child session, so this extension loads once for each child session. The runner's environment holds `PI_SUBAGENT_PARENT_SESSION` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:553-555]`.
- Both lanes put `<active_agent name="<agent>"/>` and a blank line in front of the child's system prompt `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:214-216]`. The name is the frontmatter `name` of an agent that has no `package` `[pi-subagents 0.89.2 src/agents/identity.js:18-21]`. The agents that this extension generates declare `<plugin>:<agent>`, so the tag holds Claude Code's `agent_type` of a plugin agent.
- The lane of a single call is `params.async ?? deps.asyncByDefault` after the agent's launch defaults `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7393, 7865]`, and `async` is "default-on" `[pi-subagents 0.89.2 docs/tool-reference.md:105]`. When the call leaves `async` out, the parent cannot know the lane from the input at `tool_call`.

### The lanes

P is the parent Pi process. R is a background runner process.

| Run kind                                                                                                                                          | Where it runs                                          | Loads this extension            | Start signal in the parent                                                                                                                                                                           | End signal                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Foreground single (`async: false`)                                                                                                                | P, in process                                          | no                              | `tool_call` of `subagent`, then `tool_execution_update` of that call, about one per second while the child runs, and one at its end                                                                  | `tool_result` of `subagent`. A failed call loses its `details` there                                |
| Foreground workflow (`workflow` with a script, the named `parallel` with `args.tasks`, or `tasks` and `chain` when workflow scripts are disabled) | each child in its own lane: P in process, or R         | in R only                       | for each child, a nested `subagent_launch` call made through `ctx.executeTool`, with `parentToolCallId` naming the outer call. In-process children show in `tool_execution_update` of the outer call | the outer `tool_result`, whose `results` lists the children. No end event of its own for each child |
| Background single                                                                                                                                 | R                                                      | yes, with `PI_SUBAGENT_CHILD=1` | the launch `tool_result`, with `details.asyncId`, and `subagent:async-started` on `pi.events`. In R, the child's own session start                                                                   | in R, the child's own settle events. In P, `subagent:async-complete`                                |
| Background `tasks` or `chain`                                                                                                                     | one R for the run, each child a session of it          | yes                             | the launch `tool_result` and one `subagent:async-started`                                                                                                                                            | each child's own settle events in R                                                                 |
| Background workflow                                                                                                                               | P runs the script, and each child follows its own lane | in R only                       | `subagent:async-started` with `mode: "workflow"`, and a `subagent_launch` call in P for each child                                                                                                   | each R child's own settle events                                                                    |
| Nested: a child calls `subagent`                                                                                                                  | its own lane                                           | as its lane                     | the calling child's `tool_call` of `subagent`                                                                                                                                                        | the calling child's `tool_result`                                                                   |
| Delegation (`prompt-template:subagent:request`)                                                                                                   | as its lane, with no tool call                         | as its lane                     | `prompt-template:subagent:started` on `pi.events`, which names no child session                                                                                                                      | `prompt-template:subagent:response`                                                                 |
| Resume (`action: "resume"`)                                                                                                                       | a new child session from the old context               | as its lane                     | `tool_call` of `subagent` with `action`, `id`, and `message`                                                                                                                                         | as the lane                                                                                         |
| Steer (`action: "steer"`)                                                                                                                         | input to a live child                                  | --                              | `tool_call` of `subagent`                                                                                                                                                                            | --                                                                                                  |

Sources: `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:3619, 4059-4124, 4192-4200, 5440-5467, 5992, 6330, 6450, 6484]`, `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1546-1577, 2157-2183]`, `[pi-subagents 0.89.2 src/runs/background/result-watcher.js:555-572]`, `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:22-55]`, `[pi-subagents 0.89.2 src/extension/index.js:217, 677-686]`, `[pi-subagents 0.89.2 src/api/delegation.js:4-8]`, `[pi-subagents 0.89.2 docs/workflows.md:140-161]`, `[pi-subagents 0.89.2 docs/tool-reference.md:377-411]`, `[Pi 1.9.1 dist/core/extensions/types.d.ts:298-306]`.

A runner child "registers nothing" of pi-subagents' own tools under `PI_SUBAGENT_CHILD` `[pi-subagents 0.89.2 src/extension/index.js:217]`, and runner children "do not register `subagent_launch`" `[pi-subagents 0.89.2 docs/workflows.md:161]`. So a workflow that a background child starts asks for no approval of its children.

### The workflow approval

`approveWorkflowChildLaunch` offers each workflow child to the session's `tool_call` handlers as a `subagent_launch` call `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:35-55]`. The tool is not declared to the model (`exposure: "deferred"`). A refusal stops that child, and a changed `task` reaches it. The function returns at once, with no tool call, in two cases, and its own comment names them: a start with no tool call behind it (a schedule tick, an automatic resume, or RPC), and a tool allowlist that leaves `subagent_launch` out, which unregisters the tool `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:36-41]`. In both cases no extension sees the child before it starts.

### What the parent sees in each update and result

`details` of the `subagent` tool is `{mode, runId?, toolCallId?, results, asyncId?, asyncDir?, progress?, workflowChildren?, ...}` `[pi-subagents 0.89.2 src/shared/types.d.ts:379-380, 1371-1460]`. Each entry of `results` keeps `index`, `agent`, `exitCode`, `usage`, `model`, `sessionFile`, `transcriptPath`, `finalOutput`, `toolCalls`, and `artifactPaths`, and its `task` reads `[prompt redacted]` `[pi-subagents 0.89.2 src/shared/utils.js:407-427]`.

| Form                           | `details`                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foreground single, live update | `{mode:"single", results:[snapshot], progress}`. The first update came 171 ms after `tool_call`, before the child's first request. `progress[0]` holds `status` and `sessionFile` from the first update, and the header of that file can be read about one second later. The last update holds `finalOutput`, or `error` for a failed child `[run 1, 3]` |
| Foreground single, success     | `{mode:"single", runId, results:[r], totalChildUsage, totalCost, ...}` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4059-4071]`                                                                                                                                                                                                        |
| Background launch, single      | `{mode:"single", runId, results:[], asyncId, asyncDir, ...}`, with the text `Async: <agent> [<id>]` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:2178-2183]`                                                                                                                                                                             |
| Workflow, foreground           | `{mode:"workflow", runId, results: <children>, workflowChildren, workflow{...}, ...}` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:6450, 6484]`                                                                                                                                                                                        |
| Any failure                    | `{}`, with only the text in `content`. pi-subagents throws for an error result `[pi-subagents 0.89.2 src/extension/tool-result.js:8-16]`, and Pi turns the throw into an empty `details` `[Pi 1.9.1 @earendil-works/pi-agent-core/dist/agent-loop.js:584-591, 640-645]`                                                                                  |

So the facts of a failed foreground child are only in its last update `[run 3]`.

### The end of an in-process workflow child

Run 8a ran a foreground workflow with in-process children four times: as a two-step `chain` with workflow scripts disabled and as `parallel`, each once with every child answering and once with the first child getting an HTTP 400 `[run 8a]`.

- In all four runs, the row of each child turned `completed` or `failed` in a `tool_execution_update` of the outer call. In the chain, that update came before the `subagent_launch` call of the next step, and in every run it came before the outer tool call ended. Pi awaits the update handlers before `tool_result`.
- The end row holds `childId`, `state`, `runId`, and `sessionFile`, but no `agent` and no `activity`, and `details.results` stays `[]` in every update. A later update can show a child that has ended as `running` again, so the first end state counts.
- When a child fails, the workflow fails as a whole: its result has `isError: true` and an empty `details`. The chain stopped at the failed step. In `parallel`, the other child still ran, and its row turned `completed`.
- The child's session file ends with its last assistant message. For a completed child, its text blocks join to `Done.`, which equals the result's `finalOutput`. For the failed child, the message has an empty `content`, `stopReason: "error"`, and `errorMessage: "400: {\"message\":\"stub model error\"}"`, the text that pi-subagents also puts in the workflow's error.

## What this extension does

- `Agent` and `Task` in a tool matcher name pi-subagents' `subagent` tool, and a regular expression is tested against both names. `tool_name` is always `Agent` (D-RG4-01). In `if`, a bare `Agent` or `Task` and `Agent(*)` or `Task(*)` select every `Agent` call, and any other argument selects none, as in Claude Code. They select no call of another tool.
- The tool counts only when Pi says that it comes from pi-subagents: the nearest `package.json` above its source path has the name `pi-subagents`, or the path is the one that pi-subagents gives a fan-out child, `<inline:pi-subagents:fanout-child>`. Another extension's tool named `subagent` keeps its own name, input, and result (D-RG4-01).
- A call that starts exactly one child is an `Agent` call for the three tool events. A management call, a workflow, and a call with no `agent` keep the name `subagent`. `action: "resume"` and `action: "steer"` are management calls, so no `Agent` guard sees the message they send, as no `Agent` guard sees Claude Code's `SendMessage`. pi-subagents refuses a top-level `resume`, and a workflow launch that resumes a child still passes `PreToolUse` as `Agent`. A call whose input the bridge cannot read counts as an `Agent` call, so a guard still runs. Each workflow, `tasks`, or `chain` child passes `PreToolUse` as an `Agent` call through its `subagent_launch` call. A block stops that child, and only a changed `prompt` of a launch that resumes no child is applied (D-RG4-02).
- The input maps `task` to `prompt`, `agent` to `subagent_type`, `async` to `run_in_background`, and `model` to `model`, and the reverse for `updatedInput`. `description` has no source in pi-subagents, so it is left out. A completed child's response holds `status`, `prompt`, `agentId`, `agentType`, `content`, `resolvedModel`, `totalDurationMs`, and `totalToolUseCount` when their sources exist. A background launch's response holds `isAsync`, `status`, and `prompt` (D-RG4-03).
- A background child runs its own `SubagentStart` at its first run start, and its own `SubagentStop` where a main session runs `Stop`, with full effect: start context, a block, exit 2, `additionalContext`, `continue: false`, `stop_hook_active`, and the cap of 8. A failed background child runs `StopFailure` with its identity and no `SubagentStop`. The parent runs neither event for a launch whose `details` holds an `asyncId` (D-RG4-04).
- For a foreground child, the main session runs `SubagentStart` at the first update whose session header can be read, and `SubagentStop` at the result, before `PostToolUse` of `Agent`. A failed foreground child runs `StopFailure` in the main session with the child's identity, from the facts of its last update. A stopped, aborted, or detached child runs nothing. For a detached single child, pi-subagents emits `subagent:foreground-complete` on `pi.events` when the child ends, with the run id, the agent, the end state, the session file, and one summary text. This extension does not listen to that event. This was read in the code and not run `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:655]`. Start context and a block cannot reach the child, so the bridge writes a debug line (D-RG4-04).
- An in-process workflow child is observed the same way. It ends at the first update that shows its end state: `completed` runs `SubagentStop`, `failed` runs `StopFailure`, and every other end state runs nothing. The text and the error of the child come from the last line of its session file, read from the end, 1 MiB at most. The workflow's result ends only a child that no update ended. A runner child of a foreground workflow runs its own events in the runner, and the parent learns its run from `subagent:async-started`.
- An in-process child of a background workflow is observed through the run's `status.json`, because the call has no update after its result. The main session reads the file every half second, 8 MiB at most, and keeps the rows of `workflowChildren` whose step has `async: false`. A row runs the events that a live update's row runs, so the hooks come up to half a second after the child's start or end. The reads stop at the read that shows the run in an end state, at a bridge load, when the cap drops the call, or after 20 reads in a row that find no status. The launch of the next child reads the file once before it waits for the end hooks in progress.
- The next child of a workflow waits for the end hooks in progress of the same workflow call. Its `subagent_launch` call waits for them before its `PreToolUse` hooks run, and in a `parallel` workflow a child that starts while a sibling ends waits too. So the order is the order of Claude Code: one child's `SubagentStop` or `StopFailure` ends before the next child's `PreToolUse` and `SubagentStart`.
- `agent_type` and the matcher use pi-subagents' agent name, `<plugin>:<agent>` for a plugin agent. The matcher follows Claude Code's rules: an exact list compares the whole name, and any other matcher, one with a colon included, is an unanchored regular expression (D-RG4-05). `agent_id` is the id of the child's Pi session in both lanes.
- A plugin row says `{requires pi-subagents}` when a staged hook can run only with pi-subagents: a hook on one of the two events, or a tool hook whose matcher is an exact list of only `Agent` and `Task`.

## Where this extension departs

| Case                                                                                                                                 | Claude Code                                                                                                            | This extension                                                                                                                | Reason                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A foreground child                                                                                                                   | the two events act: start context reaches the child, and a block keeps it running                                      | the main session runs them as observers. Start context and a block have no effect, and the child's own tool calls run no hook | pi-subagents gap SAGAP-01, D-RG4-04                                                     |
| The fields of `SubagentStart`                                                                                                        | `prompt_id`                                                                                                            | left out                                                                                                                      | Pi has no prompt id, D-RG4-03                                                           |
| The fields of `SubagentStop`                                                                                                         | `prompt_id`, `permission_mode`, `model`, `context_window`, `background_tasks`, `session_crons`                         | left out                                                                                                                      | no source in Pi or pi-subagents, D-RG4-03                                               |
| The `Agent` input and response                                                                                                       | `description`, `effort`, `isolation`; `totalTokens`, `usage`, `toolStats`, `outputFile`, and the other response fields | left out. A background launch's response has no `agentId`                                                                     | no source in pi-subagents, D-RG4-03, SAGAP-05                                           |
| The role of start context                                                                                                            | a system message after the task                                                                                        | a user message after the task, first in the hidden hook context message, with Claude Code's label                             | Pi gap, the same as `SessionStart` context                                              |
| A child that a background child starts                                                                                               | its hooks name the main session in `session_id`                                                                        | they name the background child that started it                                                                                | project decision D-PG6-02: the bridge reads one hop                                     |
| A resumed child                                                                                                                      | the same `agent_id`                                                                                                    | a new `agent_id`, because pi-subagents resumes into a new session                                                             | pi-subagents design, D-RG4-04                                                           |
| A workflow that a background child starts                                                                                            | not applicable: every child is an `Agent` call                                                                         | no `Agent` guard sees its children                                                                                            | pi-subagents gap SAGAP-03                                                               |
| A workflow, `tasks`, or `chain` child under a tool allowlist without `subagent_launch`, or after a start with no tool call behind it | not applicable                                                                                                         | no `Agent` guard sees the child                                                                                               | pi-subagents gap SAGAP-07 (`pi-subagents 0.89.2 src/extension/subagent-launch-tool.js`) |
| An in-process workflow child whose end no update reports, and that has no entry in the result                                        | `SubagentStop` or `StopFailure`                                                                                        | no end event                                                                                                                  | pi-subagents gap SAGAP-02                                                               |
| An in-process workflow child that ends before an update shows it running, under a tool allowlist without `subagent_launch`           | both events                                                                                                            | neither event. With the launch call, both events run at the update that shows its end, one after the other                    | pi-subagents gaps SAGAP-02, SAGAP-07                                                    |
| A foreground delegation                                                                                                              | both events                                                                                                            | neither event, because no update names the child's session                                                                    | pi-subagents gap SAGAP-04                                                               |
| An in-process child of a background workflow                                                                                         | both events                                                                                                            | both events in the main session, as observers, from the run's status file read every half second, so up to half a second late | pi-subagents gap SAGAP-01                                                               |
| A single child that RPC `spawn`, `/run`, `/prompt-workflow`, or a delegation starts                                                  | an `Agent` call                                                                                                        | no `Agent` guard sees it, because no tool call starts it                                                                      | pi-subagents gap SAGAP-07                                                               |
| A resume or a steer of a child                                                                                                       | `SendMessage`, which no `Agent` guard sees                                                                             | `action: "resume"` or `"steer"` of `subagent`, which no `Agent` guard sees                                                    | none: the same reach                                                                    |
| A foreground child moved to the background                                                                                           | `SubagentStop` at its end                                                                                              | nothing, because this extension does not listen to `subagent:foreground-complete` (read in the code, not run)                 | not built here, and pi-subagents does not document the event (SAGAP-06)                 |

## Not verified

No scenario of this extension pins an item of these lists, except the two items marked as proved later.

### From the probe of Claude Code

- `async: true` on `SubagentStart` and `SubagentStop`, and `http`, `mcp_tool`, `prompt`, and `agent` handlers on them. The documents only.
- `SubagentStart` context after an automatic compaction. The documents only.
- An empty `agent_type` of an internal agent, agent teams and teammates, and the `name` input.
- The `cwd` and `isolation` inputs, the response of `isolation: "remote"`, and a run in a worktree.
- A foreground run moved to the background while it runs, and the interactive mode, where the default can differ from print mode.
- A matcher on these events that is not a valid regular expression, and the missing-script rule on `SubagentStop`. The documents only.
- How a `systemMessage` of these events shows.
- An `if` of `Agent(<x>)` or `Task(<x>)` on a call of another tool, such as Bash.
- Nested launches of pi-subagents: which lane a nested child takes in a runner, and whether its events reach this extension in the nested child.
- Whether each child of a background workflow emits its own `subagent:async-complete`.
- pi-subagents 0.90.0 `task:subagent:lifecycle`. It is above the floor, and it was not read again.
- Whether Pi can deliver `SubagentStart` context to a background child as Claude Code does, as a system message after the task. The role and the place of the `SessionStart` path's message were not compared.
- How a foreign extension's `subagent` tool shows in `sourceInfo`, and how pi-subagents' own `sourceInfo.source` reads for an npm install.

### From the runs of pi-subagents

- The `sourceInfo` of pi-subagents installed from npm or from git. Only `--extension` and a local package ran.
- The `sourceInfo` of a nested runner child's `subagent` tool, and the events of nested foreground and background children.
- `chain` children passing `subagent_launch`. Proved later by the scenario "A PreToolUse hook on Agent stops a tasks child and a chain child before they start" in `features/hook/agent-tool.feature`.
- A `subagent_launch` block in a run. Proved later by the scenarios of `features/hook/agent-tool.feature` that stop a workflow child.
- An abort, a time limit, a detach, and a steer of a foreground child, and how acceptance, `outputSchema`, and `toolBudget` work with a `SubagentStop` continuation.
- `if: "Agent"` or `"Agent(x)"` on a call of another tool in Claude Code.
- A matcher that is not a valid regular expression, and the missing-script rule, on the two events in Claude Code.
- How Claude Code adds up `totalTokens`, and which file is a background launch's `outputFile` in pi-subagents.
- `SubagentStart` context after a compaction in a child.
- pi-subagents 0.90.0 `task:subagent:lifecycle`.
