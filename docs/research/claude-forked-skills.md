# Claude Code forked skills -- evidence

This report is from 2026-12-16, with an update of 2026-12-24. The parity ledger under `docs/parity/` holds the current state.

This file records what Claude Code does with a skill or command whose frontmatter says `context: fork`: what forks, what the child gets, how a fork runs in the background or waits, what the user and the model see, which hooks run, and how deep a chain of forks goes. It also records what Pi 1.9.1 and pi-subagents 0.89.2 give an extension for the same work. The extension follows it in `extensions/pi-claude-marketplace/orchestrators/fork/`, `extensions/pi-claude-marketplace/fork-child.ts`, and the fork code of `extensions/pi-claude-marketplace/edge/` (FMRUN-04, HTYP-08, D-RG6-01 to D-RG6-07). The compatibility rules are in [`docs/skills-commands-compatibility.md`](../skills-commands-compatibility.md#forked-skills-and-commands).

## Source

- Claude Code version: 2.1.348, the installed command-line tool, for the probe, on 2026-12-16.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1, the installed package.
- pi-subagents version: 0.89.2, the floor of this extension (D-CPR-01), as the integration tests install it.
- The probe ran ten runs of Claude Code (f1 to f6, p1, p2a, p2b, p3, p4) and three runs of Pi with pi-subagents (q1, q2, q3), all on 2026-12-16.
- The research ran eight more runs of Pi with pi-subagents and a copy of this extension on 2026-12-16: full, rt, collide, print, json, bind, bind2, and bind3.
- The method of `.agents/skills/claude-code-compat-research`. The binary holds its code as bytecode, so only its strings can be read.
- Each fact carries a tag:
  - `[docs]` is a public page under `code.claude.com/docs/en/`: `skills.md` and `sub-agents.md`, read on 2026-12-16. A line number is a line of the page as it was read.
  - `[binary-read]` is a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`).
  - `[probe fN]` is a run of the 2.1.348 binary in a sandbox, in its print mode with stream-json input and output. `[probe pN]` is a run of the same binary in an interactive session in a pseudo-terminal (50 by 160) that typed lines and keys and recorded the screen. The sandbox had only a loopback network, a throwaway home directory and `CLAUDE_CONFIG_DIR`, and a local stub server in place of the model API. The stub logged each request whole and answered by a lane tag in the first user message. Command hooks on `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `SubagentStart`, `SubagentStop`, `Stop`, and `StopFailure` logged their input. The fixture plugin `probeplug` held skills with `context: fork` and each variant of `agent` and `background` below, one command file `commands/cmdfork.md` with `context: fork`, and one plugin agent `agents/pagent.md` (`model: sonnet`, `effort: high`, `tools: Read, Bash, Write, Skill, Agent`). The project held one agent `.claude/agents/projagent.md` (`tools: Read, Bash`). No request left the machine.
  - `[pi-probe qN]` is a run of Pi 1.9.1 with pi-subagents 0.89.2 in the same kind of sandbox, with Pi's faux model provider and a small probe extension. The extension started a waiting child through a structured delegation (`/fk`) or a background child through an RPC `spawn` (`/bg`), and logged each model call and each bus event.
  - `[run <name>]` is a run of the research: Pi 1.9.1 with pi-subagents 0.89.2, a copy of this extension, a probe extension, Pi's faux model provider, and a fixture plugin with a skill that forks, in the same kind of sandbox. Run bind also used a small child-only entry, the model of `fork-child.ts`.
  - `[pi-subagents 0.89.2 <file>:<lines>]` is a read of the installed package, with the file inside the package.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi package, under `dist/`.
- Where a run printed a path or an id of the probe machine, this file shows a placeholder: `<claude-binary>` for the installed command-line tool, `<pi-subagents>` for the installed package, `<project>` for the probe project, `<skill dir>` for a skill folder, `<sessions>` for Pi's session folder, and `<id>` for a run or an agent id.

## 1. What forks

| Start                                                                       | Forks?                                 | Evidence          |
| --------------------------------------------------------------------------- | -------------------------------------- | ----------------- |
| A typed skill with `context: fork`                                          | yes                                    | `[probe f1, p1]`  |
| A typed command file with `context: fork`                                   | yes, on `general-purpose`              | `[probe f3]`      |
| The model's call of the `Skill` tool                                        | yes                                    | `[probe f2, p2b]` |
| `context: Fork` (capital F), `context: inline`, or `agent:` with no context | no. The skill runs in the main session | `[probe f3]`      |

Only the exact value `fork` forks. `[docs]` skills.md:432 names only `fork`.

### The child's prompt

- The system prompt is the agent's own prompt. For `general-purpose`, it is Claude Code's general-purpose prompt. For `Explore` and `Plan`, it is their read-only prompt. For a plugin or project agent, it is the agent file's body and Claude Code's standard notes `[probe f1, f3]`.
- The first user message is an attribution reminder, then `Base directory for this skill: <skill dir>` and a blank line, then the body with `$ARGUMENTS`, `$0`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_EFFORT}`, and `${CLAUDE_SESSION_ID}` filled in. `${CLAUDE_SESSION_ID}` is the main session's id `[probe f1]`. A command file's first message is its body alone, with no `Base directory` line `[probe f3]`.
- No part of the conversation reaches the child `[probe f1]`. `[docs]` skills.md:834 says "The subagent doesn't see your conversation history".
- The child's system prompt lists the plugin's skills `[probe f1]`.

### `agent` values

| `agent`                                 | Child                                                                                                                                 | `agent_type` of the subagent hooks | Evidence     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------ |
| none                                    | `general-purpose`, with the tools `Agent`, `Bash`, `Edit`, `ListAgents`, `Read`, `ReportFindings`, `Skill`, `ToolSearch`, and `Write` | `general-purpose`                  | `[probe f1]` |
| `Explore`                               | the Explore prompt ("READ-ONLY MODE"), with the tools `Bash`, `ListAgents`, `Read`, `ReportFindings`, `Skill`, and `ToolSearch`       | `Explore`                          | `[probe f3]` |
| `Plan`                                  | the Plan prompt ("READ-ONLY"), with the tools of Explore                                                                              | `Plan`                             | `[probe f3]` |
| `general-purpose`                       | the same as none                                                                                                                      | `general-purpose`                  | `[probe f3]` |
| `probeplug:pagent`, a plugin agent      | the agent's body, tools, model, and effort                                                                                            | `probeplug:pagent`                 | `[probe f3]` |
| `pagent`, a plugin agent with no prefix | `general-purpose`                                                                                                                     | `general-purpose`                  | `[probe f3]` |
| `projagent`, a project agent            | the agent, with the tools `Read` and `Bash`                                                                                           | `projagent`                        | `[probe f3]` |
| `nosuchagent`                           | `general-purpose`                                                                                                                     | `general-purpose`                  | `[probe f3]` |

The fallback writes one debug line and nothing in the session: `Forked command probeplug:fkpab: agent 'pagent' is not available as a fork base, running on 'general-purpose'` `[probe f3]`. The binary also holds `No agent available for forked execution` `[binary-read]`.

### Model, effort, and tools

The skill `fkset` named `agent: probeplug:pagent` (sonnet, effort `high`) and set `model: haiku`, `effort: low`, `allowed-tools: Bash`, and `disallowed-tools: Write`.

- The skill's model wins over the agent's `[probe f3]`.
- The skill's effort wins over the agent's, and `${CLAUDE_EFFORT}` in the body reads `low` `[probe f3]`. `[docs]` skills.md:431-434 says that `effort` and `model` with `fork` set the fork's.
- The agent's tool list stays. `allowed-tools` does not narrow it. `Write` stays listed, and its call is refused `[probe f3]`. `[docs]` skills.md:660 says that `disallowed-tools` with a fork applies to the forked subagent.
- A background fork has fewer tools than a waiting one: `general-purpose` in the background had no `ListAgents` and no `ReportFindings` `[probe p1]`.

## 2. Background and waiting

- In an interactive session, a fork runs in the background by default `[probe p1]`. `[docs]` skills.md:838 and the frontmatter table give `background` the default `true`.
- `background: false`, `background: "false"`, and `background: no` each made the fork wait `[probe p2a]`.
- Print mode (`-p`) always waits, whatever `background` says `[probe f1, f2]`. `[docs]` skills.md:840-845 also names VS Code, the SDK, `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, a second start of a skill that still runs, and a scheduled task.
- A second typed start of a skill whose first fork still ran in the background waited `[probe p4]`. `[docs]` skills.md:844 says the same.

### What the user and the model see

| Case                     | The user sees                                                                                           | The conversation holds                                                                                                                         | Model turn                                                                        | Evidence          |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------- |
| Typed, waiting           | the child's last text, `⎿ <text>`                                                                       | the typed line, then `<local-command-stdout><text></local-command-stdout>`. In `-p`, the result is a synthetic assistant message               | none at the start and none at the end                                             | `[probe f1, p2a]` |
| Typed, in the background | `⎿ Running in the background as @probeplug-fk`, and later `● Agent "/probeplug:fk alpha" finished · 6s` | a local command row with the launch line and a `<forked-skill-launch>` block                                                                   | none at the launch. At the end, a queued `<task-notification>` message starts one | `[probe p1]`      |
| `Skill` tool, waiting    | the tool result                                                                                         | `Skill "probeplug:fk" completed (forked execution).`, a blank line, `Result:`, and the text                                                    | the same turn goes on                                                             | `[probe f2, p2b]` |
| `Skill` tool, background | the tool result, and later the notification                                                             | `Skill "probeplug:fk" launched (forked execution, running in the background).`, a blank line, and `Running in the background as @probeplug-fk` | the turn goes on, and the notification starts a new turn                          | `[probe p2b]`     |

The background notification is a user message in a system reminder that begins `[SYSTEM NOTIFICATION - NOT USER INPUT] This is an automated background-task event, NOT a message from the user.`. Then a `<task-notification>` holds `<task-id>`, `<output-file>`, `<status>completed</status>`, `<summary>Agent "/probeplug:fk alpha" finished</summary>`, `<result>` with the child's last text, and `<usage>` `[probe p1]`. While a background fork runs, the user can type, and the screen shows `Waiting for 1 background agent to finish` `[probe p1]`.

`PostToolUse` of a `Skill` call gets `tool_response` `{"success":true,"commandName":"probeplug:fk","status":"forked","agentId":"<id>","result":"<text>"}`, with `"background":true` for a background launch `[probe f2, p2b]`.

### Failures

| Case                        | Result text                                                                                 | Hooks                                                                                                    | Evidence     |
| --------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------ |
| The child's request fails   | `API Error: 400 probe stub error`, as the local command output. The task status is `failed` | `StopFailure` with `agent_type: general-purpose`, then the main `Stop` with that text. No `SubagentStop` | `[probe f6]` |
| The child ends with no text | `Command completed`                                                                         | `SubagentStop` with `last_assistant_message: ""`                                                         | `[probe f6]` |
| An interrupt while it runs  | the task stops. The conversation holds `[Request interrupted by user]`                      | no `SubagentStop` and no `Stop`                                                                          | `[probe f6]` |

### Several forks at once

A typed `/fkslow` while an earlier `/fkslow` ran in the background waited (`⎿ slow done`). A third typed line went to the queue (`Queued · ctrl+x ctrl+s to send now`) until the waiting fork ended. Each background end gave its own notification turn `[probe p4]`.

## 3. The hooks of a fork

- A typed fork runs, in order: `UserPromptExpansion` (`expansion_type: "slash_command"`), `UserPromptSubmit`, `SubagentStart` with `agent_id` and `agent_type`, the child's `PreToolUse` and `PostToolUse` with `agent_id` and `agent_type`, `SubagentStop` with `last_assistant_message`, `stop_hook_active: false`, and `agent_transcript_path`, and then the main `Stop`, whose `last_assistant_message` is the fork's result `[probe f1]`.
- A fork of the `Skill` tool runs the main `PreToolUse` of `Skill` (no `agent_id`), `SubagentStart`, `SubagentStop`, the main `PostToolUse` of `Skill`, and `Stop` `[probe f2]`.
- An interactive background fork runs no `Stop` at its launch, because no model turn runs. It runs `SubagentStop` at the child's end, `UserPromptSubmit` for the notification text, and `Stop` after that turn `[probe p1]`.

## 4. Depth

- The same skill started inside its own fork is refused. The tool result is `<tool_use_error>Skill probeplug:fkself is already executing in this forked context -- you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.</tool_use_error>` `[probe f4, f5]`. Claude Code writes an em dash (U+2014) where this file shows `--`.
- Another forked skill started inside a fork runs `[probe f4]`.
- Two skills that start each other had no limit. In `-p` the chain reached a `spawn_depth` of 643 in about 90 seconds, when the driver's time limit ended it. In an interactive session, it reached about 300 levels in 40 seconds `[probe f4, p3]`.
- Forked skills add no depth: a typed fork reported `spawn_depth: 1`, and a fork inside it also reported 1 `[probe f4, f5]`. An `Agent` call adds depth, and at depth 3 the child has no `Agent` tool `[probe f5]`. `[docs]` sub-agents.md:1098-1113 gives the default of three levels.
- The binary holds `forked_skill_depth_cap`, `forked_skill_live_duplicate`, and `Fork is not available inside a forked worker. Complete your task directly using your tools.` `[binary-read]`. The probe met no cap on forked skills.

## 5. pi-subagents 0.89.2

### Two lanes

| Lane                                                        | Waits or not                                                                                                                          | What comes back                                                                                                                   | Evidence                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A structured delegation, `prompt-template:subagent:request` | waits only. The child runs in Pi's own process                                                                                        | `:started`, `:update`, and one `:response` with a `status`, the result, and a `runId`. `prompt-template:subagent:cancel` stops it | `[pi-subagents 0.89.2 src/api/delegation.d.ts:2-131]`, `[pi-probe q1, q2]`          |
| An RPC `spawn` on `subagents:rpc:v1:request`                | background only: `RPC spawn only supports detached async launches; omit async or set async: true.` The child runs in a runner process | a reply at once with the launch text, and later a `subagent-notify` message that starts a model turn                              | `[pi-subagents 0.89.2 src/extension/rpc.js:17-21,379-408,592-603]`, `[pi-probe q3]` |

- An `input` handler, a tool's `execute`, and a `tool_result` handler can each await a delegation, and the main session runs no model turn for it `[run full]`.
- The end of a `spawn` always wakes the main model through pi-subagents' notice. No option of the request and no field of the notice turns that off `[run full]`, `[pi-subagents 0.89.2 src/runs/background/notify.js:792]`.
- At `session_shutdown`, pi-subagents drops a waiting delegation with no answer `[pi-subagents 0.89.2 src/slash/prompt-template-bridge.js:364-376]`.
- In a process with `PI_SUBAGENT_CHILD=1`, pi-subagents registers no delegation and no RPC listener `[pi-subagents 0.89.2 src/extension/index.js:216-219]`.
- The notice begins `Background task completed: **<agent>**`, then the child's last text, and ends with `Parent action: Read the saved results above and resume the already-authorized parent task, or report completion. If approval is required, explicitly ask the user. Do not silently yield, rerun completed work, or infer new authorization.` `[pi-subagents 0.89.2 src/runs/background/notify.js:215-240]`, `[pi-probe q3]`.
- A failed waiting child's error holds the model error, a blank line, and a paragraph of pi-subagents' advice. A child with no text fails with `Subagent produced no output (possible model cold-start or empty response).` A cancelled child gives `Subagent stopped before completion.` `[run full]`.

### Runtime agents

- An extension registers an agent through `pi-subagents:runtime-agent-register:v1`. The answer is written on the request during the emit, with a `dispose()` `[run rt]`.
- Both lanes run a runtime agent with its prompt and tools `[run rt]`.
- A runtime agent named like a user's own agent file, such as `Explore`, made every later launch fail, `delegate` included: `Runtime agent 'Explore' collides with configured agent 'Explore' on name or alias 'Explore'.` The registration still answered `ok: true` `[run collide]`. Names compare whole and in the same letter case, and a name holds at most 128 characters `[pi-subagents 0.89.2 src/agents/runtime-agent-registry.js:9,249-251,327]`.
- A disposed name fails a later launch with `Unknown agent: <name>.` `[run bind3]`. A process holds at most 200 runtime agents `[pi-subagents 0.89.2 src/agents/runtime-agent-registry.js:8,336-337]`.

### The child-only entry

An agent's `subagentOnlyExtensions` names extension files that pi-subagents loads only in that agent's children. Run bind used a runtime agent that named a small entry file. This is what the entry saw:

| Fact                                        | Waiting fork (delegation child)                                                         | Background fork (runner child)                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Process                                     | Pi's own process. The entry loaded once for each child                                  | the runner's process. The extensions of the settings, this one included, load after the entry |
| `PI_SUBAGENT_CHILD`                         | not set                                                                                 | `1`                                                                                           |
| `PI_SUBAGENT_EXTENSION_BINDINGS`            | not set. A delegation cannot carry it                                                   | the bindings, in the factory, at `session_start`, and at `tool_call`                          |
| Agent name                                  | `<active_agent name="..."/>` at the start of the system prompt, at `before_agent_start` | the same                                                                                      |
| The main session's `globalThis`             | visible                                                                                 | not visible: another process                                                                  |
| A `.ts` module that the main session loaded | a new, empty copy `[run bind2]`                                                         | another copy                                                                                  |
| A `tool_call` block                         | the model got the block's reason as the tool result                                     | the same. The entry's block came before this extension's `PreToolUse` hooks                   |
| The agent's `thinking`                      | reached the model call                                                                  | reached the model call                                                                        |

Evidence: `[run bind]`. Two waiting forks at once, one with a block and one without, stayed apart by their agent names `[run bind]`. Pi loads an extension with `moduleCache: false`, so a module of the main session is not the child's `[Pi 1.9.1 core/extensions/loader.js:508-509]`.

### Extension bindings

- The delegation refuses them: `Unsupported delegation field: extensionBindings.` `[run bind]`. So a waiting fork carries its launch in a `globalThis` registry, found by the child's agent name.
- RPC `spawn` takes `extensionBindings` at the top level of its parameters. The runner child read them in its factory `[run bind]`. Under `options`, the spawn ignored them with no error `[run bind]`.
- The value takes a namespace such as `pi-claude-marketplace/1` and at most 16,384 bytes of canonical JSON. A larger value fails the launch `[pi-subagents 0.89.2 src/runs/shared/extension-bindings.js:1-6,54-75]`.
- pi-subagents keeps the main session's own bindings out of the runner's copy of the environment `[pi-subagents 0.89.2 src/runs/background/async-execution.js:542-555]`.

### The order of a waiting child's events

The end check of a waiting fork relies on this order. pi-subagents sends a delegation update at the child's `tool_execution_start`, before the tool runs, and Pi awaits that emit. So the main session sees the first update that shows the child's work before the child's first tool call runs. Before that update, the child's model reads the task and writes one reply. Evidence: the update path of pi-subagents 0.89.2, read in its source, and the unit tests of `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts`.

### Timings

With the faux provider, a delegation returned in 184 to 357 ms, or 137 to 557 ms with a child-only entry. An RPC `spawn` replied in 17 to 101 ms. A runner child's first model call came 3.3 to 3.5 seconds after the reply. `subagent:async-complete` came 0.3 to 0.4 seconds after the child's last call `[run full, rt]`.

## 6. Pi 1.9.1

- An `input` handler can await a child for its whole run. Print mode waited for it and then exited. RPC mode answered the `prompt` command after the handler returned `[pi-probe q1, q2]`.
- While an `input` handler waits, the session does not stream, and Pi's Escape does nothing for it. Pi gives the user no key that stops the wait `[Pi 1.9.1 modes/interactive/interactive-mode.js:2594-2625]`.
- `pi.sendMessage` with no `triggerTurn` adds a custom message that the next model call reads. RPC mode emitted it as message events `[pi-probe q2]`. JSON mode printed it `[run json]`.
- In print mode, `ctx.ui.notify` does nothing, and `pi.sendMessage` printed nothing `[Pi 1.9.1 core/extensions/runner.js:133-137]`, `[run print]`. Print mode writes only the last assistant message `[Pi 1.9.1 modes/print-mode.js:117-137]`.
- Pi does not record the typed line of an input that a handler handles `[pi-probe q2]`.

## What this extension does

- A skill or command forks only for the exact value `context: fork`: typed, read whole by the model, or run with `run_plugin_command` (D-RG6-01). The child gets the filled body as its task, after `Base directory for this skill: <dir>` and a blank line for a skill. It sees nothing of the conversation (pi-subagents' `context: "fresh"`).
- A fork waits in a structured delegation, or runs in the background through an RPC `spawn`. In the terminal and in RPC mode, the default is the background, and `false`, `"false"`, and `no` make it wait. Print and JSON mode always wait. A second start of a skill whose background fork still runs waits (D-RG6-02).
- A waiting typed fork starts no model turn. Its result goes into the conversation under the typed line. A background fork posts `Running in the background as <async id>`, and pi-subagents' notice wakes the model at its end.
- Each fork runs on a runtime agent that the extension registers for that fork and removes at its end. `general-purpose`, `Explore`, `Plan`, and `<plugin>:<agent>` are its agents. Any other value runs as `general-purpose`, with Claude Code's debug line (D-RG6-03).
- The skill's effort sets the agent's thinking level. The skill's `disallowed-tools` and the open run's limits hold in the child: a waiting child loads `fork-child.ts`, and a background child reads them from its extension bindings (D-RG6-04).
- Without pi-subagents, the body runs in the main session with its settings and one notice (D-RG6-05).
- A session that is a pi-subagents child starts no fork. Inside a background fork's child, a start of the fork's own skill gets Claude Code's refusal (D-RG6-06).
- Install names a `context` value other than `fork`, and a plugin that forks needs pi-subagents (D-RG6-07).

## Where this extension departs

| Case                                                            | Claude Code                                                | This extension                                                                                                                                                                                                                            | Reason                                                                                 |
| --------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| The end of a background fork                                    | a `<task-notification>` in Claude Code's words             | pi-subagents' own completion notice, in its words                                                                                                                                                                                         | Companion gap: the notice is the only wake (SAGAP-08). D-RG6-02                        |
| The launch text                                                 | names an agent id with `@`, such as `@probeplug-fk`        | names pi-subagents' async id, with no `@`, the id that pi-subagents' own commands take                                                                                                                                                    | D-RG6-02                                                                               |
| Stopping a waiting typed fork                                   | an interrupt stops it `[probe f6]`                         | in the terminal, a lone Escape stops it, and the footer status `claude-fork` says so. Pi's own Escape handling does not run during the wait. In RPC mode nothing stops it. The wait also ends at `session_shutdown`                       | Pi gap: Pi gives an `input` handler no stop. D-RG6-02                                  |
| The main `Stop` after a waiting typed fork                      | runs, with the fork's result as `last_assistant_message`   | does not run                                                                                                                                                                                                                              | Not built: it needs a change to the settle code of the hooks bridge. D-RG6-02          |
| The agent's name in the child's prompt                          | the agent's own name                                       | a per-fork name that starts with Claude Code's name. A user's pi-subagents override of the original agent name does not apply                                                                                                             | D-RG6-03: one runtime agent for each fork                                              |
| The agents                                                      | Claude Code's built-in agents and prompts                  | per-fork copies: `general-purpose` copies the fields of pi-subagents' `delegate`. `Explore` and `Plan` get `read`, `grep`, `find`, `ls`, and `bash`. A plugin agent is a copy of its generated file. The prompts are this extension's own | D-RG6-03                                                                               |
| A waiting fork's result in print mode                           | printed as the result                                      | not printed. It goes into the session and out as the notice `fork-result`, which Pi's print mode does not show                                                                                                                            | Pi gap: no extension output in print mode. D-RG6-02                                    |
| A second start after `/reload`                                  | not probed                                                 | does not wait for a background fork that started before the reload                                                                                                                                                                        | D-RG6-02: the running forks are kept in memory                                         |
| A typed start of a fork's own skill inside its background child | no such case: a typed line has no `Skill` call             | runs the body in the child, with the child notice                                                                                                                                                                                         | D-RG6-06                                                                               |
| Plugin MCP tools in a waiting fork's child                      | are offered                                                | are not offered. The plugin hooks do run in the child since 2026-12-24 (D-FCH-03)                                                                                                                                                         | Work that is not built (FGCHILDHOOK-01). D-RG6-04                                      |
| A child that a fork with tool limits starts                     | runs, and gets the limits                                  | refused: the launch rules end with the whole rules `Agent` and `Workflow`                                                                                                                                                                 | Pi gap: no grandchild and no workflow agent loads this extension's judge. D-RG6-04     |
| A fork inside a fork                                            | runs, with no depth limit (643 levels seen)                | runs in the child's own session with a notice in a background child, and has no start point in a waiting child, so a chain ends at one level                                                                                              | HTYP-08, D-RG6-06                                                                      |
| `agent_id` of the subagent hooks of a waiting fork              | the agent's id                                             | the id of the child's Pi session. When the hooks could not start in the child, the main session runs the events with the fork's request id                                                                                                | D-FCH-04, D-RG6-03: the request id is the one id the main session knows at both events |
| `agent_transcript_path` of a waiting fork                       | the child's transcript                                     | the child's session file, `<sessions>/<cwd dir>/<session stem>/<run id>/run-0/session.jsonl`, only when the file exists as the hooks run                                                                                                  | D-FCH-04. The path is the same when the main session runs the events (SAGAP-04)        |
| `SubagentStart` context of a waiting fork                       | reaches the child as a system message, as for any subagent | reaches the child as a user message after the task. It does not reach a child in which the hooks could not start                                                                                                                          | Pi gap: an extension cannot add a system message there. D-FCH-04                       |
| The model's start of a skill fork                               | the `Skill` tool                                           | a whole read of the staged `SKILL.md`, or `run_plugin_command`. A read with an offset or a limit does not fork. The `PostToolUse` hooks of the read see the file, not the result                                                          | Pi gap: Pi has no Skill tool. D-RG6-01                                                 |
| A fork without pi-subagents                                     | not applicable                                             | runs in the main session with one notice                                                                                                                                                                                                  | D-RG6-05                                                                               |
| A `context` value other than `fork`                             | the skill runs in the main session `[probe f3]`            | the same, and install names the value                                                                                                                                                                                                     | D-RG6-07: install is this extension's own surface                                      |
| A plugin installed before this release                          | not applicable                                             | shows no `{requires pi-subagents}` for its forks until a reinstall or an update                                                                                                                                                           | D-RG6-07: the record holds no fork count                                               |
| A stop during the background launch                             | not probed                                                 | the registration goes. If pi-subagents launched the run, the run goes on with its limits, and its notice comes later with no launch line                                                                                                  | D-RG6-02                                                                               |
| The tools of a background `general-purpose` fork                | fewer than a waiting one `[probe p1]`                      | the same as a waiting one                                                                                                                                                                                                                 | D-RG6-03                                                                               |

## Not verified

No scenario of this extension pins an item of these lists.

### From the probe (Claude Code 2.1.348, Pi 1.9.1, pi-subagents 0.89.2, 2026-12-16)

- `CLAUDE.md` in a fork's child: no request carried it in the sandbox, the main session's included.
- Escape on an interactive background fork and on an interactive waiting fork, in Claude Code.
- `background` values other than `false`, `"false"`, and `no`.
- What turns on `forked_skill_depth_cap`.
- The interactive runs used the permission mode `auto`. Its classifier's requests failed against the stub. The probe does not show whether this changed anything else.
- What Pi's terminal shows while an `input` handler awaits a waiting fork. The research read the source, which shows no loader, and the screen was not driven.

These items of the probe's list were settled later, and the sections above hold them:

- A runtime agent runs in a background launch: run rt (section 5).
- A delegation can be awaited from a tool's `execute` and from a `tool_result` handler: run full (section 5).
- This extension's `SubagentStart` and `SubagentStop` run in a child that an RPC `spawn` starts: run full, and the scenario "A typed skill that forks in the background runs in a real child under its Claude agent's name, keeps its limits, and wakes the model with pi-subagents' notice" in `features/skill/fork.feature`.
- The names of a runtime agent `Explore` or `Plan`: run collide and the code of pi-subagents (section 5).
- Whether `ctx.hasUI` tells print mode from the terminal: the extension reads `ctx.mode` instead, and the JSON mode scenario of `features/skill/fork.feature` pins the wait in JSON mode.

### From the runs of the research (Pi 1.9.1, pi-subagents 0.89.2, 2026-12-16)

- `SubagentStart` context and a `SubagentStop` block in a waiting fork's child. They run through the same code as in every other child in Pi's own process, and the scenarios of [`features/plugin/subagent-child.feature`](../../features/plugin/subagent-child.feature) prove them there. The plugin tool hooks of a waiting fork are settled: since 2026-12-24 they run in the child, which judges the limits before and after them, and three scenarios of [`features/skill/fork.feature`](../../features/skill/fork.feature) prove it (D-FCH-03).
- Plugin MCP servers in a waiting child, through the child entry.
- How long the real `fork-child.ts` takes to load in each waiting child.
- An RPC `abort` while an `input` handler waits. The source shows that it does not reach the wait, and no run tried it.
- The stop of a `run_plugin_command` call that awaits a fork, end to end. Unit tests send the cancel.
- A launch that pi-subagents refuses for its depth limit or its spawn budget, and a `spawn` that never replies.
- A runtime agent with an absolute `skillPath`, as a plugin agent's fork copy has.
- A plugin agent with `mcp:` tools in a waiting fork. pi-subagents' documents say that it refuses such a selection in the foreground.
- A child whose model lacks the thinking level of the skill's effort, such as `xhigh` or `max`.
