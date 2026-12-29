# Gap review: a second reading of ten hook events

Date: 2026-12-26 (UTC). Versions: Claude Code 2.1.358, Pi 1.11.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, and pi-dynamic-workflows 3.19.1. I also compared Pi 1.12.0.

## Results

For none of the ten events is it true that no API can carry it, so no case gets `NO ROUTE`. No case gets a plain `ROUTE` either, because each route loses something or needs a thing that we must build first.

| # | Event and case | Exists on Pi today | Verdict | In one line | Build |
| --- | --- | --- | --- | --- | --- |
| 1a | `PermissionDenied`, child of pi-subagents | yes | `ROUTE WITH LIMIT` | A permission rule `ask` lets a model judge a tool call of a child. Our bridge in the child sees the refused call. | small |
| 1b | `PermissionDenied`, main session | no | `ROUTE WITH LIMIT` | It needs an auto mode first. Pi has the parts for it: `tool_call` and `classify()`. | medium |
| 2 | `TeammateIdle` | no | `ROUTE WITH LIMIT` | It needs agent teams first. Pi can keep a second session alive and hold it at the end of a turn. | large |
| 3 | `CwdChanged` | no | `ROUTE WITH LIMIT` | It needs a `cd` that carries over to the next bash call. A rewrite of the command gives that. | small |
| 4 | `DirectoryAdded` | no | `ROUTE WITH LIMIT` | It needs an `/add-dir` command first. An extension can register one. | small |
| 5 | `WorktreeRemove` | no | `ROUTE WITH LIMIT` | It needs a worktree session first. An extension can move a session into another folder and back. | medium |
| 6a | `WorktreeCreate`, `subagent` with `tasks` | yes | `ROUTE WITH LIMIT` | pi-subagents offers each start to our handler and waits. The handler makes the folder at that moment. | small |
| 6b | `WorktreeCreate`, script of `subagent_workflow` | yes | `ROUTE WITH LIMIT` | The same offer, with a few lines of ours before the script. | medium |
| 6c | `WorktreeCreate`, script of pi-dynamic-workflows | yes | `ROUTE WITH LIMIT` | A few lines before the script, with a function of ours in `args`. | medium |
| 7 | `Elicitation`, pi-mcp-adapter | yes | `ROUTE WITH LIMIT` | A small proxy in the server entry that we write sees the request and can answer it. | medium |
| 8 | `Elicitation`, Pi's built-in MCP | in part: the server asks, Pi refuses | `ROUTE WITH LIMIT` | Pi's public `createMcpExtension({ createTransport })` puts our code between Pi and each server. | medium |
| 9a | `ElicitationResult`, pi-mcp-adapter | yes | `ROUTE WITH LIMIT` | The same proxy sees the answer of the adapter's own dialog on its way back. | with 7 |
| 9b | `ElicitationResult`, Pi's built-in MCP | in part | `ROUTE WITH LIMIT` | The same transport as in 8. We must also show the dialog. | with 8 |
| 10a | `InstructionsLoaded`, `nested_traversal` | no | `ROUTE WITH LIMIT` | It needs a loader for nested files first. A `tool_result` handler can add them. | medium |
| 10b | `InstructionsLoaded`, `path_glob_match` | no | `ROUTE WITH LIMIT` | It needs a loader for `.claude/rules` first. The same handler can add them. | with 10a |
| 10c | `InstructionsLoaded`, `include` | no | `ROUTE WITH LIMIT` | It needs a reader for `@path` imports first. A `before_agent_start` handler can add the files. | small |

A small build is one or two handlers. A medium build has several parts or a program of its own. A large build is a feature of its own.

## What the verdicts mean

| Verdict | Meaning here |
| --- | --- |
| `ROUTE` | The thing exists today, and public API carries the event with its full effect. |
| `ROUTE WITH LIMIT` | Public API carries the event, but something is lost, or our extension must first build the thing that the event reports. |
| `NO ROUTE` | No public API can carry the event, even if we build the thing. |

Private fields, patches of another package's module, and copies of its internals do not count as API. Where only such a way exists, the text says "only by patching".

## What this means for the ledger

The cases form two groups:

- The thing exists today, and only the event is missing: 1a, 6a, 6b, 6c, 7, 8, and 9.
- The thing does not exist on Pi today, so there is nothing to report yet: 1b, 2, 3, 4, 5, and 10. Our extension can build the thing with public API and then report it.

By D-CPL1-08, a row with a route becomes `open` and gets a requirement. That fits both groups. If the project does not want to build a thing of the second group, the honest states are `declined` and `deferred`. Both need a decision of the maintainer. There is an example: the maintainer deferred `TaskCreated` and `TaskCompleted` together with the task tools that they need (D-CPL-03). A `gap` row says that Pi or a companion stands in the way, and that is not so.

The sections of the second group still end with the fields of a `gap` row. They are true for today. Use them only if the project decides that "the thing does not exist on Pi" is enough for a `gap`. `TeammateIdle` is the case where that reading is easiest to defend, because a whole feature is missing there.

## How I worked

I wrote sections 1 to 10 before I opened the rows of the first reader. For the states of the ledger I read `01-CONTEXT.md` when my answers stood. That file names the events that the first reader calls gaps, but not the reasons. After the comparison I corrected some details in my sections. The last section names them. No verdict changed.

What Claude Code does comes from its hooks reference (<https://code.claude.com/docs/en/hooks.md>, read on 2026-12-26), from the payload types of its SDK, and from its changelog. The binary holds the ten names only as strings, with no readable code around them.

I ran short trials against the installed Pi. I only read the companion packages and did not run them, so every route through a companion still needs a trial with the real package. pi-subagents runs from a bundle of its source. I read the source, and I found the texts that matter here in the bundle too.

Pi 1.12.0 adds no route. Its `dist/core/extensions/types.d.ts` is identical to that of 1.11.0, and so are the declarations of its MCP extension.

File names in the text start with one of these short names:

| Short name | Package | Where I read it |
| --- | --- | --- |
| `pi/` | `@earendil-works/pi-coding-agent` 1.11.0 | `/home/user/pi-claude-marketplace/node_modules/@earendil-works/pi-coding-agent/` |
| `agent-core/` | `@earendil-works/pi-agent-core` 1.11.0 | `/home/user/pi-claude-marketplace/node_modules/@earendil-works/pi-agent-core/` |
| `subagents/` | `pi-subagents` 0.91.0 | `/tmp/claude-0/s/516178347256/scratchpad/npm/pi-subagents-0.91.0/package/` |
| `adapter/` | `pi-mcp-adapter` 7.0.1 | `/tmp/claude-0/s/516178347256/scratchpad/npm/pi-mcp-adapter-7.0.1/package/` |
| `workflows/` | `@quintinshaw/pi-dynamic-workflows` 3.19.1 | `/tmp/claude-0/s/516178347256/scratchpad/npm/quintinshaw-pi-dynamic-workflows-3.19.1/package/` |
| `ours/` | this extension | `/home/user/pi-claude-marketplace/extensions/pi-claude-marketplace/` |

The folders under `/tmp` are temporary. The npm packages of these versions hold the same files.

In the tables with ledger fields, a path starts at the root of the package that the row names.

## 1. PermissionDenied

### What Claude Code does

The event runs when the auto mode classifier denies a tool call. The classifier is a model that judges tool calls in place of the user. The event also runs when the classifier gives no verdict or cannot be reached. It does not run when the user says no, when a `PreToolUse` hook blocks the call, or when a deny rule matches. The matcher is the tool name.

The payload holds `permission_mode`, `tool_name`, `tool_input`, `tool_use_id`, `reason`, and, for an MCP tool, `mcp_server`. A hook can return `retry: true`. Then the model gets a message that it may try again. The denial itself stands. A denial without a verdict ignores `retry`.

### Does the thing exist on Pi?

In the main session, no. Pi does not ask before a tool call (`pi/docs/security.md:3`), and no command, flag, or setting turns such a check on.

In a child of pi-subagents, yes. An agent file can hold `permission:` rules with `allow`, `ask`, or `deny` for each tool, and so can `~/.pi/agent/extensions/subagent/config.json` (`subagents/docs/watchdog.md:169-182`). `ask` sends the call to a model that answers `approve` or `deny` (`subagents/docs/watchdog.md:184`). The user must also turn on the watchdog for children (`subagents/docs/watchdog.md:144`), because `ask` denies every call while it is off.

### Routes

1. Our bridge in the child. This works. The gate blocks the call in its own `tool_call` handler (`subagents/src/runs/shared/subagent-prompt-runtime.js:604-656`). Pi stops at the first block (`pi/dist/core/extensions/runner.js:972-987`), so a later handler does not learn of it, and `tool_result` does not fire. But Pi still emits `tool_execution_start` with the arguments, and `tool_execution_end` with `isError: true`, without `durationMs`, and with the reason as text (`pi/dist/core/extensions/types.d.ts:904-933`, `agent-core/dist/agent-loop.js:380-460`). That fills `tool_name`, `tool_input`, `tool_use_id`, and `reason` honestly. Our tool events already fill `mcp_server` for the server of a plugin. `permission_mode` has no true value on Pi. Claude Code's types make it optional, and our other events leave it out too (`docs/hooks-compatibility.md:1406`). For `retry: true`, a `message_end` handler can replace the tool result with the same text and one more sentence (`pi/docs/extensions.md:758`). Trial 5 shows both. Our hooks already run in both kinds of children, through `ours/child-hooks.ts` and `ours/index.ts`.
2. An auto mode of our own in the main session. This works, but we must build it. A `tool_call` handler can block a call with a reason (`pi/docs/extensions.md:973`). A model can judge the call through `ctx.modelRegistry.classify()` (`pi/docs/models.md:158-205`) or through the model call that our prompt hooks already use. Then our own code denies the call, so every field and `retry` are ours to give.
3. Fire on every refused call. This fails, because it is not honest. Another extension can block a call after it asked the user, as Pi's example `pi/examples/extensions/permission-gate.ts` does. Claude Code does not fire in that case.
4. The approvals of pi-mcp-adapter. This fails, because the user or a rule decides there, and no model does (`adapter/docs/tools.md:217-260`).
5. pi-dynamic-workflows. This fails. An agent there has a list of allowed tools and no other check of a call (`workflows/src/agent.ts:988`).

### Verdict: ROUTE WITH LIMIT

A build for the child joins the two tool events by `toolCallId`, reads the reason, and fires the event.

The reason text is also the only sign of who denied the call. A deny rule ends with `'<tool>' is denied.` (`subagents/src/runs/shared/subagent-prompt-runtime.js:617`), and there the event must not fire. The texts `Watchdog permission arbiter failed closed` (line 644) and `cancelled` (lines 619 and 636) mean that there was no verdict, and there `retry` must do nothing.

What the build cannot do: it never sees bash, because this gate lets bash pass (`subagents/docs/watchdog.md:186`). It also depends on a text that pi-subagents does not promise to keep. The audit file of the gate holds the same facts in fields, but its path is not documented either.

The risk that needs a trial: a real child with `permission: { write: ask }` and a model that denies, once in the foreground and once in the background. The trial must also show in which order the gate and our `PreToolUse` hooks run.

### Fields for a gap row (main session only)

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | A check that approves or denies a tool call without the user, and an event for its denial. | `docs/security.md:3`, `docs/extensions.md:973-1010`, `dist/core/extensions/types.d.ts:1132`, `dist/core/slash-commands.js` |
| `pi-subagents` | 0.91.0 | The same check for the main session. Its rule `ask` holds for children only. | `docs/watchdog.md:169-188`, `src/runs/shared/subagent-prompt-runtime.js:604-656` |
| `pi-mcp-adapter` | 7.0.1 | A check that denies a call without the user or a rule. | `docs/tools.md:217-260`, `docs/configuration.md:210` |
| `@quintinshaw/pi-dynamic-workflows` | 3.19.1 | A check that a model makes for a single tool call. | `src/agent.ts:988` |

## 2. TeammateIdle

### What Claude Code does

The event runs when a teammate of an agent team is about to go idle after its turn. Agent teams are experimental and off by default. A teammate is a full session with a name. It stays alive after a turn, takes messages from the lead and from other teammates, and shares a task list with them. The event has no matcher.

The payload holds `teammate_name`, the deprecated `team_name`, and sometimes `agent_id`. With exit code 2 or `decision: "block"`, the teammate gets the reason as feedback and continues to work. With `continue: false`, it goes idle even if another hook blocks.

### Does the thing exist on Pi?

No. I searched all four packages for "teammate" and "agent team" and found no such feature. These are the nearest things, and none of them is a teammate:

- A child of pi-subagents that finished can be resumed by its parent (`subagents/docs/tool-reference.md:472-491`). It ended, so its event is `SubagentStop`.
- A child in a terminal pane can leave its idle Pi open (`subagents/docs/agents.md:301-303`). It belongs to nobody's team.
- An agent of pi-dynamic-workflows can keep a named thread for several calls (`workflows/src/workflow.ts:1042-1062`, `workflows/src/agent.ts:863-865`). Only the script calls it, one call at a time.

A `TeammateIdle` for one of these tells the hook about a teammate that nobody has.

### Routes

1. Build a teammate and hold it at the end of its turn. This works. An extension can create a second session with `createAgentSession`, keep it, and send it messages. In that session, a handler of `agent_before_settle` can return an entry and `continue: true` (`pi/dist/core/extensions/types.d.ts:843-850`). Our `Stop` hooks already hold a session in this way (`ours/bridges/hooks/settle.ts:277`). Trial 6 kept a named session alive over two messages, held it once with feedback, and then let it go idle.
2. Use children of pi-subagents as teammates. This fails today. A child can write to its parent with `contact_supervisor`, but not to another child (`subagents/docs/workflows.md:547`). A fourth package, `pi-intercom`, sends messages between sessions. It is not one of the three companions, and I did not read it.

### Verdict: ROUTE WITH LIMIT

This is the weakest of the ten. The event is easy to carry, but the thing that it reports is a feature of its own: named sessions that stay alive, messages between them, a shared task list, and a display. After that, the event is one handler with honest fields. The event without teams has no meaning.

In this milestone, decision D-CPL-03 stands in the way. The model needs tools to start a team and to write to a teammate, and the decision says that the extension registers no tool of Claude Code that Pi lacks.

The risk that needs a trial: several live sessions in one Pi process, with their cost, their limits, and their end when the main session ends.

### Fields for a gap row

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | Agents that have a name, stay alive after a turn, and take messages from each other. | `docs/extensions.md:448-1110`, `dist/core/extensions/types.d.ts:1132`, `dist/core/slash-commands.js` |
| `pi-subagents` | 0.91.0 | The same. A child ends with its task, and only its parent can resume it. | `docs/tool-reference.md:472-491`, `docs/agents.md:283-306`, `docs/workflows.md:547` |
| `@quintinshaw/pi-dynamic-workflows` | 3.19.1 | The same. A named thread keeps a session for the calls of one script, and no other agent can write to it. | `src/workflow.ts:1042-1062`, `src/agent.ts:863-865`, `src/agent.ts:1103-1122` |

pi-mcp-adapter starts no agents.

## 3. CwdChanged

### What Claude Code does

The event runs when a shell command of the main conversation changes the working directory, for example `cd src`. In Claude Code, the new directory holds for the next Bash call if the command ran in the foreground, ended with exit code 0, and stayed inside the project or an added directory. Otherwise the directory goes back, and the result says `Shell cwd was reset to <dir>`. Subagents never keep a new directory.

The payload holds `old_cwd` and `new_cwd`. The event has no matcher and cannot block. A hook can write variables to `CLAUDE_ENV_FILE`, and later Bash commands get them until the next `CwdChanged`. It can also return `watchPaths`, which belongs to the event `FileChanged`.

### Does the thing exist on Pi?

No. Each bash call of Pi starts a new process in the folder of the session (`pi/dist/core/tools/bash.js:78`, `pi/dist/core/tools/bash.js:201`), so a `cd` ends with its command. The same holds for `!` commands (`pi/dist/core/agent-session.js:3356-3364`). The folder of a session changes only when Pi switches to another session (`pi/dist/core/agent-session-runtime.js:156-170`), and that is a resume and not a `cd`.

### Routes

1. Rewrite the bash command. This works, and it gives Pi the behavior of Claude Code. A `tool_call` handler can change `event.input`, and Pi runs the changed command (`pi/docs/extensions.md:981-986`). Pi's own example puts a line before a bash command (`pi/docs/extensions.md:1001`). Our prefix enters the tracked folder and writes the last folder to a file when the shell ends. A `tool_result` handler reads that file, applies the rules above, and fires the event. Trial 1 shows this with the real bash tool: a `cd` carries over, a failed command and a subshell do not, and a `cd` out of the project goes back with the right text.
2. Replace the `bash` tool under its own name with `createBashToolDefinition` and its spawn hook (`pi/docs/extensions.md:2389`). This works too. It is weaker, because only one extension can own the name `bash`.
3. Report a `cd` that we find in the command text. This fails, because the directory does not change for the next call. The hook then hears of a change that did not happen.

### Verdict: ROUTE WITH LIMIT

A build tracks one folder for the main session, fires the event after the call, and puts the variables from `CLAUDE_ENV_FILE` into the prefix of later commands. Today our extension sets that variable only for `SessionStart` (`ours/bridges/hooks/hook-env.ts:142-146`).

What it cannot do:

- `ctx.cwd`, the footer, and the folder in Pi's prompt stay as they are. Relative paths of `read`, `edit`, `write`, `grep`, `find`, and `ls` still start at the session folder, unless we rewrite `input.path` too.
- When one reply holds several bash calls, Pi prepares all of them before it runs the first (`pi/docs/extensions.md:979`), so one call does not see the `cd` of another.
- A command that ends in `exec` leaves no record, and a command that sets its own `EXIT` trap can lose it.
- Windows PowerShell needs its own prefix.

No recorded decision forbids this. An old note only defers the event (`.planning/PROJECT.md:1269`). But a lasting `cd` changes how Pi's bash tool behaves, so the maintainer must decide.

The risk that needs a trial: other extensions that read the bash command after us, such as a permission gate, then see our prefix.

### Fields for a gap row

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | A shell folder that carries over from one bash call to the next, and an event for its change. | `dist/core/tools/bash.js:78`, `dist/core/tools/bash.js:201`, `dist/core/extensions/types.d.ts:247`, `dist/core/extensions/types.d.ts:1132`, `dist/core/agent-session-runtime.js:156-170` |

The companions do not own the bash tool of the main session.

## 4. DirectoryAdded

### What Claude Code does

The event runs after `/add-dir <path>` in a running session, or after an SDK client sends the request `register_repo_root`. The matcher is that source: `slash_command` or `register_repo_root`. The event does not run for the start flag `--add-dir`, for the `/permissions` tab, or for a folder inside a working directory.

The payload holds `directory` and `source`. The hook runs in the background and cannot block. For `slash_command`, Claude reads the `systemMessage` of the hook and the number of failures. An added folder widens file access, and its skills load.

### Does the thing exist on Pi?

No. Pi has no command (`pi/dist/core/slash-commands.js`), no flag (`pi/dist/cli/args.d.ts`), no setting (`pi/docs/settings.md:160-163` holds only paths for extensions, skills, prompts, and themes), and no RPC command (`pi/dist/modes/rpc/rpc-types.d.ts`) that adds a working folder. The three companions have none for the session either.

### Routes

1. Register `/add-dir`. This works. An extension can register a command (`pi/dist/core/extensions/types.d.ts:1304`). The command can keep the folder for the session, return its skills from `resources_discover` (`pi/docs/extensions.md:448`) after `ctx.reload()`, and tell the model about the folder. Then the event fires with the source `slash_command`. The skills are a real effect, so the event is honest.
2. Fire for `register_repo_root`. This fails, because Pi's RPC mode has no such request. An RPC client can send the text `/add-dir <path>` as a prompt, and that is the source `slash_command`.

### Verdict: ROUTE WITH LIMIT

What the build cannot do: the source `register_repo_root` has no counterpart. File access does not change, because Pi's tools have no limit on folders.

Decision D-CF5-19 records this event as a gap of Pi, so a build needs a change of that decision.

The risk that needs a trial: the reload that brings the new skills also runs `SessionStart` hooks, unless our bridge knows that it caused the reload.

### Fields for a gap row

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | Working folders that a user or a client adds to a running session, and an event for it. | `dist/core/slash-commands.js`, `dist/cli/args.d.ts`, `dist/modes/rpc/rpc-types.d.ts`, `docs/settings.md:160-163` |

## 5. WorktreeRemove

### What Claude Code does

The event runs when Claude Code cleans up a worktree that a `WorktreeCreate` hook made. That happens when the user leaves a worktree session and removes the worktree, when Claude calls `ExitWorktree` to remove it, when the user deletes a background session, and at the cleanup of `claude remote-control`.

One sentence of the reference decides this case. When a subagent or a workflow agent finishes, Claude Code keeps the worktree of the hook and does not run `WorktreeRemove`.

The payload holds `worktree_path`. The hook removes the folder itself. If it exits with a code other than 0 and the folder is still there, the removal fails and the worktree stays. Claude Code discards the JSON output.

### Does the thing exist on Pi?

No. Pi has no worktree session: no flag (`pi/dist/cli/args.d.ts`), no command (`pi/dist/core/slash-commands.js`), and no tool.

pi-subagents and pi-dynamic-workflows remove worktrees (`subagents/src/runs/shared/worktree.js:1040-1195`, `subagents/docs/tool-reference.md:704-717`, `workflows/src/worktree.ts:133-148`). Those are git worktrees that the package made for an agent. No hook made them, and in the same case Claude Code does not fire the event either. On the routes for `WorktreeCreate` in section 6, the companion gets a plain folder and never removes it. That already matches Claude Code.

### Routes

1. Fire when a companion removes a worktree. This fails for the reason above. Also, no companion emits an event for it.
2. Build a worktree session. This works. A command handler can make the folder through the `WorktreeCreate` hook, copy the session into it with the public `SessionManager.forkFrom(file, folder)` (`pi/dist/core/session-manager.d.ts:413`), and move there with `ctx.switchSession` (`pi/dist/core/extensions/types.d.ts:342`). The new session has the new `ctx.cwd`, bash runs there, and the conversation is kept. On the way back, the command asks whether to keep or remove the worktree, moves back, and runs the `WorktreeRemove` hook with `worktree_path`. Trial 4 shows the move in both directions.
3. The tools `EnterWorktree` and `ExitWorktree`. This works in a second step. A tool cannot switch the session itself, but Pi documents the way around it: the tool ends the turn, and a handler of `agent_settled` sends the command (`pi/docs/extensions.md:1538-1561`). In this milestone, decision D-CPL-03 stands in the way of these two tools. It does not touch the command of route 2.

### Verdict: ROUTE WITH LIMIT

What the build cannot do: when the user ends Pi, the terminal interface stops before `session_shutdown` fires (`pi/dist/modes/interactive/interactive-mode.js:3738-3748`). So the question "keep or remove?" cannot appear at that point. A build can remove a clean worktree there, or keep it and name it at the next start.

Each move also makes a new session file, and it fires `session_shutdown` and `session_start`. Our bridge must know its own moves. Without that, `SessionEnd` and `SessionStart` hooks run for them.

The risk that needs a trial: the same move in the real terminal interface, and with the companions loaded.

### Fields for a gap row

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | A session that runs in a worktree and removes it at the end, with an event for the removal. | `dist/cli/args.d.ts`, `dist/core/slash-commands.js`, `dist/core/agent-session-runtime.js:156-170` |
| `pi-subagents` | 0.91.0 | The same. It removes only its own git worktrees of agents, without an event. | `src/runs/shared/worktree.js:1040-1195`, `docs/tool-reference.md:704-717` |
| `@quintinshaw/pi-dynamic-workflows` | 3.19.1 | The same. | `src/worktree.ts:133-148` |

pi-mcp-adapter has no worktrees.

## 6. WorktreeCreate for the agent of a workflow

### What Claude Code does

The event runs in place of `git worktree add` when an agent of a workflow asks for its own worktree. The hook makes the folder and returns its path: a command hook prints it as the last line, and an HTTP hook returns `worktreePath`. The agent then runs in that folder. If the hook fails or gives no path, the creation fails. Because the hook replaces git, it also works for a project that is not a git repository.

The payload holds `name`, a short name that the user gave or that Claude Code made up.

### Does the thing exist on Pi?

Yes, in three forms:

- 6a: `subagent({ tasks: [...], worktree: true })`, which pi-subagents runs as a workflow with the name `parallel`.
- 6b: a script of `subagent_workflow` whose call or whose child has `worktree: true` (`subagents/docs/tool-reference.md:293`).
- 6c: a script of the tool `workflow` of pi-dynamic-workflows with `agent(prompt, { isolation: "worktree" })`, or with an agent type that has `isolation: worktree` (`workflows/src/agent-registry.ts:109-110`).

No package has an event or a setting that replaces git. pi-subagents runs a setup hook, but only after git made the worktree, and that hook cannot change the path (`subagents/src/runs/shared/worktree.js:751-789`).

### Routes for pi-subagents (6a and 6b)

1. Make the folder at the launch offer. This works, and it is the best route. Before a workflow starts a child, pi-subagents makes a nested tool call with the name `subagent_launch`, so that extensions see the start and can refuse it (`subagents/docs/workflows.md:155`). The call names the child's folder in `cwd`. pi-subagents waits for the handlers and starts the child after that (`subagents/src/runs/foreground/subagent-executor.js:6612-6654`). The test whether the folder exists comes only with the start (`subagents/src/runs/foreground/execution.js:1698`, `subagents/src/runs/background/async-execution.js:483`). So our extension can do this:
   - When the model calls `subagent` or `subagent_workflow`, our `tool_call` handler changes the call. Each child that wants a worktree gets `worktree: false` and a `cwd` in a folder of ours that does not exist yet.
   - When pi-subagents offers the start of that child, our handler sees our folder in `cwd`. It runs the `WorktreeCreate` hook and puts a link at that place. The link points to the folder that the hook made.
   - If the hook fails, our handler refuses the offer with the text of the hook, and only that child fails.

   For `tasks`, the handler sets `cwd` in each task and `worktree: false` on the call, because a task has no field for a worktree (`subagents/docs/tool-reference.md:48`). pi-subagents expects such changes (`subagents/src/extension/core-tools.js:150`). For a script, the handler puts a few lines before it. They replace `runs` with a wrapper that changes the fields of each child in `runs.run`, `runs.all`, and `runs.lanes`. The checks of pi-subagents allow a script that defines `runs` again (`subagents/src/workflows/scripted-workflow.js:1042-1044`). The script text is in the input, in a file, or in the reply, and a handler can read all three. A user can also turn worktrees on for every child (`subagents/docs/configuration.md:673`), so the handler must read that setting too.

   Trial 9 shows this order with a stand-in tool of mine. Two children ran in folders that a hook script made outside git, a child without a worktree stayed in the project, and a failing hook stopped only its own child.

   Our own scenarios already cover the offer with the real package. In one, a hook stops a child of `tasks` at the offer (`features/hook/agent-tool.feature:311`). In another, a hook changes the task of a child of a script there (`features/hook/agent-tool.feature:342`). I read them and did not run them. The change of `cwd` and the link are new.
2. A registered workflow with host commands (`subagents/docs/extension-api.md:5-92`). This works on paper, but it is worse. Our extension can register a workflow that returns the changed script, and such a workflow can run fixed commands that make the folder. But then a permission extension no longer sees that a model wrote the script (`subagents/docs/workflows.md:142-149`), and there is a limit of 32 commands.
3. A wrapper around `git` on the `PATH`. This fails, because it changes git for every other command too.

### Routes for pi-dynamic-workflows (6c)

1. The same wrapper around `agent`, with a function in `args`. This works. The tool passes `args` to the script by reference (`workflows/src/workflow-tool.ts:345`, `workflows/src/workflow-tool.ts:391`, `workflows/src/workflow.ts:2216`), and the script runs in Pi's own process (`workflows/src/workflow.ts:2230-2231`). So a `tool_call` handler can put a function of ours into `input.args`. For a call with a worktree, the wrapper awaits that function and then calls the real `agent` with `isolation: false` and `cwd: <path>`. `cwd` accepts an absolute existing folder, also outside git (`workflows/skills/workflow-authoring/references/capability-details.md:24`). Trial 5 shows the function in a script environment of the same form.
2. An offer as in pi-subagents. This fails, because this package makes no tool call before it starts an agent. Its one lifecycle event reports whole runs and no agents (`workflows/src/task-panel.ts:595-600`).

### Verdict: ROUTE WITH LIMIT

What the routes for pi-subagents cannot do:

- A start without a tool call gets no offer. These are schedules, automatic resumes, prompt templates, and launches by RPC or SDK (`subagents/docs/workflows.md:163`). Workflows inside a child get none either, nor does a session whose tool list leaves out `subagent_launch` (`subagents/docs/workflows.md:164`). If that tool is missing, our handler must not change the call. If pi-subagents resumes a changed script by itself, each new child in it fails with `cwd does not exist`.
- The child sees the path of our link, and not the path that the hook returned.
- pi-subagents looks for the agents of a project from the child's folder upward, by path name (`subagents/src/agents/agents.js:586-607`). If our link lies inside the project, those agents are found. But Pi then also loads the `AGENTS.md` of the project beside the copy in the new folder (trial 9). If the link lies outside the project, both effects turn around.
- The named workflows `review` and `run-ci`, and those of other extensions, hold their script themselves, so our handler cannot change it.
- pi-subagents does not collect a patch from the child, because it does not know of a worktree.
- A child with the field `machine` gets no worktree. pi-subagents refuses the two together (`subagents/src/runs/shared/herdr-machine.js:22-27`, `subagents/src/runs/shared/herdr-machine.js:432-433`), so our handler must leave such a call unchanged.

What the route for pi-dynamic-workflows cannot do:

- Saved commands (`/name`) and a script that calls a saved workflow do not pass a `tool_call` handler.
- After a resume from disk, the function in `args` is gone, because the package saves `args` as JSON.
- That `args` stays the same object is a fact of the code, and the documentation does not promise it.

Decision D-RG15-04 stands in the way of a neighbor of this case. It drops the field `isolation: worktree` of a plugin agent. Its main reason is that pi-subagents refuses a project with uncommitted changes, and it adds that the children of a workflow are missed. Neither holds for a folder from a hook, because our route passes `worktree: false` and the offer reaches the children of a workflow.

The risk that needs a trial: all three forms with the real packages, once in the foreground and once in the background.

## 7. Elicitation, server under pi-mcp-adapter

### What Claude Code does

The event runs when an MCP server asks the user for input during a tool call (`elicitation/create`). The matcher is the server name. The payload holds `mcp_server_name`, `message`, and, when present, `mode`, `url`, `elicitation_id`, and `requested_schema`.

A hook can answer for the user with `accept` and `content`, with `decline`, or with `cancel`. Then no dialog appears. Exit code 2 and `decision: "block"` decline. Without output, the user gets the dialog.

### Does the thing exist on Pi?

Yes. The adapter answers `elicitation/create` with its own dialogs (`adapter/elicitation-handler.ts:47-52`). It offers this to servers when Pi has a user interface and the setting `elicitation` is not `false` (`adapter/init.ts:197-198`).

### Routes

1. The extension points of the adapter. These fail. `createMcpAdapter` takes only configuration (`adapter/types.ts:755-758`). The event channels take server configuration and tool calls (`adapter/docs/extension-api.md`). The channel for protocol extensions reserves the name `elicitation` (`adapter/runtime-protocol.ts:55-73`), and its documentation excludes the replacement of a handler (`adapter/docs/protocol-extensions.md:33`).
2. Pi's event `ui_prompt_start`. This is not enough. The adapter's dialog is a normal Pi dialog, so its title gives the server and the message (`adapter/elicitation-handler.ts:154`). But the event carries only `kind` and `title` (`pi/dist/core/extensions/types.d.ts:857-871`). A hook cannot answer, and the schema is missing.
3. A proxy between the adapter and the server. This works. Our extension writes the adapter's entry for each plugin server itself (`ours/bridges/mcp/stage.ts`). The entry can name a small program of ours that starts the real server and passes every message on. When the server sends `elicitation/create`, the program asks our extension through a local socket. If a hook answers, the server gets that answer, and the adapter never sees the request. If no hook answers, the program passes the request on, and the adapter shows its dialog. While the hook runs, the program sends `notifications/progress`, and the adapter then starts its time limit again (`adapter/docs/servers.md:51`). Trial 3 shows all of this with a client that has its own dialog, as the adapter has.
4. The adapter's documented entry `pi-mcp-adapter/host-managed`. This works on paper, but it is worse. There an application builds the connection itself (`adapter/host-managed.ts:33-42`, `adapter/docs/extension-api.md:190-234`), so our code can sit inside it. But this mode is a second MCP client beside the user's adapter. It has no OAuth, no reconnect, no commands, and no dialog for elicitation, and it refuses each tool call that no approval handler allows.
5. Take over `ctx.ui.select` or the handler inside the adapter. Only by patching Pi or the adapter.

### Verdict: ROUTE WITH LIMIT

A build ships the small program, writes it into the entries of plugin servers, and answers its questions while a session is open.

What it cannot do:

- It covers only the servers that our extension writes. The user's own servers stay as they are, but in Claude Code the hook of a plugin also sees those.
- A server over HTTP needs a local HTTP proxy, and OAuth behind such a proxy is hard, because the login belongs to the address of the server.
- When Pi is a compiled program, the proxy needs a `node` on the machine.
- When the adapter offers no elicitation, for example without a user interface, the proxy must offer it to the server itself.

Two rules of this project need a change for it: `no-network-modules` bans `node:net`, and `child-process-chokepoint` names the files that can start a process.

The risk that needs a trial: the real adapter with an open dialog, its time limit, and its way to stop a server that now runs behind our program.

## 8. Elicitation, server under Pi's built-in MCP

### What Claude Code does

The same as in section 7.

### Does the thing exist on Pi?

In part. A server can ask, but Pi refuses. Pi's client offers no elicitation to the server and has no handler for it (`pi/dist/extensions/mcp/runtime.js:309-320`), and the documentation says that Pi does not support it (`pi/docs/mcp.md:115`). So a server that needs an answer fails its tool call.

### Routes

1. Pi's events and `pi.registerMcpServer`. These fail. No event of the extension API carries an MCP request (`pi/dist/core/extensions/types.d.ts:1132`), and the registration takes only configuration (`pi/dist/core/extensions/types.d.ts:1465-1483`).
2. Pi's own MCP extension with our transport. This works, and it is the best route. Pi exports `createMcpExtension` with the option `createTransport` (`pi/dist/index.d.ts:32-33`, `pi/dist/extensions/mcp/index.d.ts:39`). The option builds the connection to each server (`pi/dist/extensions/mcp/runtime.js:333`). Our function wraps the connection. It offers elicitation to the server, takes each `elicitation/create` out of the stream, runs the hook or a dialog, and sends the answer. Pi documents that an installed extension which registers `/mcp` replaces the built-in support (`pi/docs/mcp.md:293-297`), and here the replacement is Pi's own code. Trial 2 shows it with the installed Pi: the hook answers, a silent hook leads to our dialog, and a server from the user's own `mcp.json` works too. One hook took 2.5 seconds while the time limit of the call was 1 second.
3. The proxy of section 7, in the configuration that we register for a plugin server (`ours/bridges/mcp/builtin-registration.ts:84`). This works too, for plugin servers only. Trial 3 shows it.

### Verdict: ROUTE WITH LIMIT

What route 2 costs:

- Pi does not export its default transport (`pi/dist/extensions/mcp/runtime.js:64-84`). We must build the connection with the public package `@earendil-works/pi-mcp` and follow the documented rules for `${NAME}`, `!command`, `~/`, and `cwd` (`pi/docs/mcp.md:58-84`). Pi does not give that package to extensions, so we must ship it.
- Pi shows a warning at each start that the built-in `mcp` was not loaded (`pi/dist/core/resource-loader.js:102-109`). The adapter has the same problem and turns the built-in off in Pi's user settings (`adapter/docs/configuration.md:65-67`). Our containment rule (NFR-10) does not allow a write to that file today.
- `--no-mcp` and `-builtin:mcp` no longer turn MCP off (`pi/dist/main.js:710`), so our extension must read them itself.
- It must not happen while pi-mcp-adapter is loaded, because both register `/mcp`.
- We must supply the dialog.
- A server that speaks only the revision `2026-07-28` asks in another form: it returns a result that needs input. The wrapper needs a second path for that, which I did not test.

The connections to the servers then start in code that we ship, so the network rule (NFR-5) needs a new decision row.

The risk that needs a trial: a real start of Pi with our extension from a package folder, with and without the adapter, and a server with OAuth.

## 9. ElicitationResult

### What Claude Code does

The event runs after the user answered the dialog and before the answer goes to the server. It also runs when the user declines or cancels. It does not run when an `Elicitation` hook gave the answer. The matcher is the server name. The payload holds `mcp_server_name`, `action`, and, when present, `content`, `mode`, and `elicitation_id`. A hook can replace `action` and `content`, or block, which declines.

### Does the thing exist on Pi?

Under pi-mcp-adapter, yes: the user answers the adapter's dialog. Under Pi's built-in MCP, only after we add a dialog.

### Routes

1. Pi's event `ui_prompt_end`. This fails, because it has no answer in it (`pi/dist/core/extensions/types.d.ts:857-871`).
2. Under the adapter, the proxy of section 7. This works. The answer of the adapter's dialog goes back through our program. It runs the hook, changes the answer, and then passes it to the server. In trial 3, a hook changed the text that the user typed.
3. Under the built-in MCP, the transport of section 8. This works. Our own dialog gives the answer, and the hook runs before we send it. In trial 2, a hook changed the content.

### Verdict: ROUTE WITH LIMIT

The limits, the two rules of this project, and the risks are those of sections 7 and 8. The event adds none of its own.

## 10. InstructionsLoaded: nested_traversal, path_glob_match, include

### What Claude Code does

The event runs when an instruction file goes into the context: `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, or a file in `.claude/rules/`. The matcher is `load_reason`. The three reasons here are:

- `nested_traversal`: Claude reads or changes a file in a subfolder, and the instruction file of that subfolder loads.
- `path_glob_match`: Claude reads or changes a file that matches the `paths:` list of a rule file, and the rule loads.
- `include`: an instruction file names another file with `@path`, and that file loads too.

The payload holds `file_path`, `memory_type`, `load_reason`, and, when present, `globs`, `trigger_file_path`, and `parent_file_path`. The hook runs in the background and cannot change anything.

### Does the thing exist on Pi?

No. Pi loads one instruction file for each folder, from the agent folder, the working folder, and the folders above it, at the start (`pi/dist/core/resource-loader.js:129-149`, `pi/dist/core/resource-loader.js:179-216`). It puts the raw text into the prompt (`pi/dist/core/system-prompt.js:26-29`), so an `@path` stays as text. It loads no nested file and no rule file. Pi's example `pi/examples/extensions/claude-rules.ts` only lists the rule files for the model. The companions load the same files for their agents (`subagents/docs/agents.md:428-429`, `workflows/src/agent.ts:902`).

### Routes

1. Load nested files and rules ourselves, on `tool_result`. This works. A handler can add text to the result of `read`, `edit`, or `write` (`pi/docs/extensions.md:1040`). At the first use of a file in a subfolder, it adds the instruction file of that folder, or the rules whose `paths:` match, and fires the event with `trigger_file_path`. In trial 5, the model received the nested file, and every field was true.
2. Load imports ourselves, before a run. This works. A handler of `before_agent_start` can add a file to `systemPromptOptions.contextFiles`, which Pi documents as a list that extensions can change (`pi/docs/extensions.md:615-660`). Trial 7 added a file that `CLAUDE.md` named with `@`, and the model received both.
3. Fire when the model reads a nested `CLAUDE.md` on its own. This fails, because that is a normal read and not a load.

### Verdict: ROUTE WITH LIMIT

A build adds one loader with the rules of Claude Code: each file once, again after a compaction, imports up to four levels deep, no import inside code, and a question to the user before an import from outside the project loads.

What it cannot do: agents of pi-dynamic-workflows load no extension by default (`workflows/src/agent.ts:1000`), so nothing loads there. A user can name an extension in the setting `providerMiddlewareExtensions` (`workflows/README.md:253-259`). I did not try that.

It changes what the model reads, so the maintainer must decide. The rule of upstream parity speaks for it, because plugin users expect these files to load.

The risk that needs a trial: the size of the added text, and a project whose own extension already loads such files.

### Fields for a gap row

| `package` | `version` | `missing` | `read` |
| --- | --- | --- | --- |
| `@earendil-works/pi-coding-agent` | 1.11.0 | A loader for instruction files below the working folder, for rules with `paths:`, and for `@path` imports, with an event for each load. | `dist/core/resource-loader.js:129-149`, `dist/core/resource-loader.js:179-216`, `dist/core/system-prompt.js:26-29`, `docs/configuration.md:43` |
| `pi-subagents` | 0.91.0 | The same for its children. | `docs/agents.md:428-429` |
| `@quintinshaw/pi-dynamic-workflows` | 3.19.1 | The same for its agents. | `src/agent.ts:902` |

pi-mcp-adapter loads no instruction files.

## The trials

I ran nine short trials against the installed Pi 1.11.0, with a scripted model and without a network. All of them passed. The scripts are in `/tmp/claude-0/s/516178347256/scratchpad/gap-review/trial/`, which is a temporary folder. `run.sh <file>` starts one of them. Trial 8 also needs the path of `t8/a/node_modules/fake-peer/bundle/index.js` as its argument. Where a companion takes part in a route, my own stand-in took its place.

| Trial | File | What it shows |
| --- | --- | --- |
| 1 | `t1-cwd.mjs` | A rewritten bash command carries `cd` over with Claude Code's rules, and `CwdChanged` gets true fields. |
| 2 | `t2-builtin.mjs` | `createMcpExtension({ createTransport })` replaces Pi's MCP. Hooks answer an elicitation and change a result. The control run without it fails with "client offers no elicitation". |
| 3 | `t3-proxy.mjs`, `proxy.mjs` | A proxy program does the same for a client with its own dialog, and for Pi's built-in MCP. |
| 4 | `t4-worktree.mjs` | A command moves the running session into another folder and back, and keeps the conversation. |
| 5 | `t5-inputs.mjs` | A function in a tool's `args` reaches the tool. A blocked call can be seen and gets a retry note. A nested `CLAUDE.md` reaches the model. |
| 6 | `t6-teammate.mjs` | A second, named session stays alive, is held once at the end of a turn, and then goes idle. |
| 7 | `t7-include.mjs` | A file that `CLAUDE.md` imports reaches the model through the prompt. |
| 8 | `t8/b/ours.mjs` | A documented function of a package in another folder can be loaded from the path of its tool. Only the registered workflow in section 6 needs this. |
| 9 | `t9-offer.mjs`, `t9b-link-context.mjs` | A hook makes the folder of a child during the launch offer. A link inside the project makes Pi load two instruction files. |

## Claims in this repository that the source does not support

I met these claims and looked them up in the source. The ledger must not copy them.

| Claim | Where | What the source shows |
| --- | --- | --- |
| `PermissionDenied` needs a change in Pi, because Pi has no model that denies calls | `.planning/PROJECT.md:1280` (EPROM-01), `docs/hooks-compatibility.md:165`, `docs/hooks-compatibility.md:664`, `docs/research/parity-gaps/hooks.md:422` | pi-subagents has such a model for its children, and Pi reports the refused call. |
| `TeammateIdle` needs a new feature in Pi | `.planning/PROJECT.md:1281` (FPROM-01), `docs/hooks-compatibility.md:175`, `docs/research/parity-gaps/hooks.md:435` | It is true that no team exists. But an extension can build one with public API. |
| `Elicitation` and `ElicitationResult` need two changes in pi-mcp-adapter and are "impossible today" | `.planning/PROJECT.md:1282` (GPROM-01), `docs/hooks-compatibility.md:173`, `docs/research/claude-hooks-vs-pi-events.md:412`, `docs/research/claude-hooks-vs-pi-events.md:580`, `docs/research/parity-gaps/hooks.md:424` | The adapter supports elicitation now, a proxy needs no change in it, and Pi exports a transport option. |
| `WorktreeCreate` and `WorktreeRemove` wait for the package `pi-worktrees` | `.planning/PROJECT.md:1283` (GPROM-01), `docs/hooks-compatibility.md:174`, `docs/hooks-compatibility.md:670` | No route needs that package. |
| Pi has no worktrees, so `WorktreeCreate` has nothing to report | `docs/research/parity-gaps/hooks.md:435` | Two companions make worktrees for their agents. |
| `InstructionsLoaded` cannot apply, because Pi reads other files | `.planning/PROJECT.md:1288` (HPROM-01), `docs/hooks-compatibility.md:179`, `docs/hooks-compatibility.md:676`, `docs/research/claude-hooks-vs-pi-events.md:425` | Pi reads `CLAUDE.md` too, and an extension can add the other files. |
| Pi knows the folder but emits no event when it changes | `docs/hooks-compatibility.md:169`, `docs/hooks-compatibility.md:655` | The folder does not change at all. An extension can make a `cd` last and then report it. |
| `DirectoryAdded` is a gap of Pi | `.planning/PROJECT.md:2807` (D-CF5-19), `docs/hooks-compatibility.md:170`, `docs/hooks-compatibility.md:666` | Pi has no such command, but an extension can register it. |

## Where I differ from the first reader

I opened rows EV-09, EV-22 to EV-31, and EV-37 to EV-39 of `.planning/research/FEATURES-HOOKS.md` after sections 1 to 10 were complete. The first reader calls each of my cases a gap. I found a route for each one.

The facts in these rows are right, except for the small points in the table. The conclusions differ, because we asked different questions. The first reader asked whether Pi or a companion has a ready event for the hook. I also asked whether our extension can stand at the place where the thing happens, and whether it can build the thing.

| Row | First reader | The fact in the row | What I found |
| --- | --- | --- | --- |
| EV-09 `PermissionDenied` | `GAP-PI` | Right for the main session. "No classifier" is not exact, because Pi offers classifier models to extensions (`pi/docs/models.md:158-205`). | The row does not look at pi-subagents. There a model denies tool calls of a child today, and our bridge in the child can see that (section 1). |
| EV-22 `TeammateIdle` | `GAP-COMPANION` | Right. | An extension can build a teammate (section 2). If the row stays a gap, it needs the fields for Pi, pi-subagents, and pi-dynamic-workflows. |
| EV-24 `InstructionsLoaded`, three reasons | `GAP-PI` | Right. | An extension can load these files and report each load (section 10, trials 5 and 7). |
| EV-26 `CwdChanged` | `GAP-PI` | Right. | An extension can make a `cd` last and then report it (section 3, trial 1). |
| EV-27 `DirectoryAdded` | `GAP-PI` | Right. | An extension can register `/add-dir` and report its use (section 4). |
| EV-30 `WorktreeCreate`, child of a workflow | `GAP-COMPANION` | Right. The rule about `task` and `agent` is in `subagents/docs/workflows.md:157`, not in line 155. | The rule holds for the second call, `subagent_launch`. Our handler sets `cwd` in the first call and uses the second call only as the right moment (section 6, trial 9). For pi-dynamic-workflows, a function in `args` does the work. |
| EV-31 `WorktreeRemove` | `GAP-PI` | Right. The cleanup of `claude remote-control` is a fourth case. | An extension can move a session into a worktree and back (section 5, trial 4). |
| EV-37 `Elicitation`, pi-mcp-adapter | `GAP-COMPANION` | Right for the adapter. | Our extension writes the entry of each plugin server, so a proxy can stand between the adapter and the server (section 7, trial 3). |
| EV-38 `Elicitation`, built-in MCP | `GAP-PI` | Right for the MCP support that Pi loads by itself. | Pi exports the same code with the option `createTransport`, and the row does not name it (section 8, trial 2). |
| EV-39 `ElicitationResult` | `GAP-COMPANION` | Right for the adapter. The row says nothing about Pi's built-in MCP. | The same routes (section 9). The ledger needs one row for each of the two. |

### One rule for all rows

In other rows, the first reader accepts that an extension builds the missing thing. EV-02 calls `Setup` buildable, because an extension can add the missing flags. EV-17 calls `TaskCreated` a question, because the extension can register the task tools and run the event itself. The same argument fits EV-22, EV-24, EV-26, EV-27, EV-31, and the main session in EV-09. The ledger needs one rule for all of them.

I recommend `open` for EV-30, EV-37, EV-38, EV-39, and the children in EV-09, because the thing exists there today. For the others I recommend `open` too, unless the maintainer chooses `declined` or `deferred`. Two requirements exist for these events, and they hold only the known cases: PHEV-11 holds the direct call for `WorktreeCreate` (`.planning/REQUIREMENTS.md:58`), and PHEV-03 holds two load reasons (`.planning/REQUIREMENTS.md:50`). The other cases need requirements of their own.

### Rows that follow

The first reader gives 48 more rows a gap state for the same reasons. They change with the events:

| Event | Rows |
| --- | --- |
| `PermissionDenied` | IE-86 to IE-90, OH-42, EX-28, MA-27, IF-05 |
| `TeammateIdle` | IE-96, IE-97, EX-22 |
| `InstructionsLoaded` | IE-64 to IE-66 |
| `CwdChanged` | IE-103, IE-104, OH-43, EX-33, EN-18 |
| `DirectoryAdded` | IE-105, IE-106, EX-34, MA-28 |
| `WorktreeRemove` | IE-110, EX-21, and the tools TN-33 and TN-34 |
| `Elicitation` | IE-120 to IE-125, OH-47, EX-25, MA-29 |
| `ElicitationResult` | IE-126 to IE-130, OH-48, EX-26 |
| Notifications about an elicitation | NT-03 to NT-06 |

The proxy and the transport of sections 7 and 8 see each request and each answer, so the same code can also send the notifications of the last line. That is a conclusion from the design. I did not try it. Line 807 of the same file says that a workflow child is not buildable, and it changes too.

### What I corrected after the comparison

I corrected these details in my own sections:

- Section 1 says how a build fills `mcp_server` and `permission_mode`.
- Sections 2, 3, 4, and 5 name the decisions D-CPL-03 and D-CF5-19 and the old note about `CwdChanged`.
- Section 6 says where `worktree: false` goes for `tasks`. It also names the setting that turns worktrees on for every child, the field `machine`, and two scenarios of ours that cover the offer.
- Section 10 said that agents of pi-dynamic-workflows load no extension at all. Row EV-36 of the first reader showed me the setting that can load one.
- The table of claims names more places.

### Two rows outside my task

- EV-29, a direct `subagent` call: the first reader asks whether pi-subagents takes the changed input. The code says yes. Pi runs the tool with the changed input (`pi/docs/extensions.md:981-986`), and pi-subagents reads the fields only at that point (`subagents/src/extension/typed-tools.js:111-121`). I did not run it.
- EV-36, hooks in an agent of pi-dynamic-workflows: the row is a gap, but it also names a user setting that loads an extension there. The setting is documented (`workflows/README.md:253-259`). That looks like a route with a limit, because the user must opt in. This row needs a second look.
