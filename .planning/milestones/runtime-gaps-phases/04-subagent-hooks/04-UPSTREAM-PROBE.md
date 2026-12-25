# Phase 4: Subagent Hooks - Upstream Probe

**Probed:** 2026-12-15, Claude Code 2.1.347 (the installed CLI; not 2.1.346, which the 03 probe used), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, which matches `test/integration/optional-peer-suite-versions.json`), Pi `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-agent-core` (the installed packages).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `sub-agents.md`, `hooks-guide.md`, `tools-reference.md`, `changelog.md`, downloaded 2026-12-15. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.347 binary. The binary holds compiled bytecode, so no code is quoted.
- `[probe]`: a sandboxed run of the 2.1.347 binary. Setup: `unshare -rnm` (loopback only, and a namespace-local tmpfs mounted over the operator's home, so the probe could not read `~/.claude` or `~/.pi`), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR` in a temp tree, `ANTHROPIC_BASE_URL` pointed at a local stub (`http://127.0.0.1:<port>`) that logs every request and answers from a per-run script (a tool call, a text, or an HTTP 400), and a dummy `ANTHROPIC_API_KEY`. The binary ran as `claude -p --input-format stream-json --output-format stream-json --verbose --settings <tmp>/settings.json --plugin-dir <tmp>/plugin --debug-file <tmp>/debug.log`. The fixture held a project agent `reviewer` (`<tmp>/proj/.claude/agents/reviewer.md`), a plugin `probeplug` with the agent `pagent`, and, for one run, a user agent in `<config>/agents`. Hooks were `command` hooks of one Node script that appends its stdin to a log and then logs, prints context, blocks once or always, exits 2, denies, or rewrites, as the run's spec says. Nine runs (p1 to p9). No request left the machine, and no model request reached any account. Four later runs (p10 to p13, 2026-12-16) used the same sandbox with a smaller fixture: no agent and no plugin, one `Stop` or `SubagentStop` command hook in `--settings`, the prompt as `claude -p "<text>"` with `--output-format stream-json --verbose`, and a stub that answers "Done.", or for a `SubagentStop` run first gives one `Agent` tool call (`subagent_type` `general-purpose`). The hook blocks on its first run only (`stop_hook_active` false).
- `[pi-subagents 0.89.2 <file>:<lines>]`: read in `node_modules/.cache/optional-peers/node_modules/pi-subagents/` this session. `<file>` is relative to the package root.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/...` this session.
- `[repo <file>:<lines>]`: read in this worktree this session.

Paths: `<tmp>` is a probe tree, `<config>` its `CLAUDE_CONFIG_DIR`, `<claude-binary>` the installed CLI.

## 1. The Agent tool (Claude Code)

### tool_name

The hooks and the API see `Agent`. The stream-json `init` message names the tool `Task` (the SDK name) in its `tools` list. `[probe]` p1, p2. The tool was renamed from `Task` to `Agent` in 2.1.63, and "Existing `Task(...)` references in settings and agent definitions still work as aliases" `[docs]` sub-agents.md:536.

### tool_input

The schema the `-p` session sent to the model `[probe]` p1 (captured from the stub's request log):

| Field | Type | Required | Note |
|---|---|---|---|
| `description` | string | yes | "A short (3-5 word) description of the task" |
| `prompt` | string | yes | "The task for the agent to perform" |
| `subagent_type` | string | no | omitted: the child runs as `general-purpose` `[probe]` p9; `"fork"` gives `agent_type` `fork` `[probe]` p9 |
| `model` | enum `sonnet`, `opus`, `haiku`, `fable` | no | |
| `effort` | enum `low` .. `max` | no | |
| `run_in_background` | boolean | no | "Agents run in the background by default": omitted means background in `-p` `[probe]` p1 |
| `isolation` | enum `worktree`, `remote` | no | |

`additionalProperties: false`. No `name`, `cwd`, or `mode` was in this session's schema. The binary holds a `name` description ("Name for the spawned agent...") that belongs to agent teams `[binary-read]`. A `PreToolUse` for a call that omits `subagent_type` has no `subagent_type` key in `tool_input` `[probe]` p9.

### tool_response

| Run | `PostToolUse` `tool_response` | Evidence |
|---|---|---|
| Foreground, success | `{status:"completed", prompt, agentId, agentType, toolsUsed, harnessNoteCount, harnessTailCount, adviceNotes, harnessSectionHash, content:[{type:"text", text}], resolvedModel, totalDurationMs, totalTokens, totalToolUseCount, usage{...}, toolStats{...}, toolsUsedLine, canContinueAgent}` | `[probe]` p2 |
| Background launch | `{isAsync:true, status:"async_launched", agentId, description, resolvedModel, prompt, outputFile, canReadOutputFile:true, canContinueAgent:true}` | `[probe]` p1 |
| Unknown `subagent_type` | no `PostToolUse`; `PostToolUseFailure` with `error` "Agent type 'nosuch' not found. Available agents: ...", `is_interrupt: false`; no `SubagentStart` | `[probe]` p3 |
| Child API error (HTTP 400) | `PostToolUseFailure` with `error` "Agent terminated early due to an API error: API Error: 400 ..." | `[probe]` p3 |

`agentId` is 17 hex characters, such as `a1d13ad900de4f8cd`, and it equals the `agent_id` of the child's `SubagentStart` and `SubagentStop` `[probe]` p1, p2.

### What PreToolUse can do

- `permissionDecision: "deny"`: no `SubagentStart`, no child; the model gets an `is_error` tool result "PreToolUse:Agent hook error: DENIED ..." `[probe]` p3.
- Exit 2: the same, with the text "PreToolUse:Agent hook error: [<command>]: <stderr>" `[probe]` p3.
- `updatedInput`: applied. A rewrite of `subagent_type` to `probeplug:pagent` and of `prompt` ran the plugin agent with the new prompt, and `PostToolUse` showed the rewritten `tool_input` `[probe]` p3.

## 2. Tool matchers and `if` on the Agent tool (closes HMAT-02)

All rows are `[probe]` on a real `Agent` call (p1: project agent `reviewer`, background; p2: plugin agent `probeplug:pagent`, foreground; p3: regex rows).

| Hook field | Value | Fires on an `Agent` call | Run |
|---|---|---|---|
| `matcher` | `Agent`, `Agent\|Task`, `*` | yes | p1 |
| `matcher` | `Task` | yes | p1 |
| `matcher` | `Task\|Edit` | yes | p1 |
| `matcher` | `^Task$` | yes | p1 |
| `matcher` | `^T`, `.*ask$` | yes | p3 |
| `matcher` | `Tas` | no | p3 |
| `matcher` | `Task(reviewer)` | no (on a `reviewer` call) | p1 |
| `if` | `Agent`, `Task` (bare) | yes | p2 |
| `if` | `Agent(*)`, `Task(*)` | yes | p1 |
| `if` | `Agent(reviewer)`, `Task(reviewer)` | no, on a `reviewer` call | p1 |
| `if` | `Agent(other)` | no | p1 |
| `if` | `Agent(probeplug:pagent)`, `Agent(pagent)` | no, on a `probeplug:pagent` call | p2 |

`PostToolUse` and `PostToolUseFailure` matched by the same rules `[probe]` p1, p3.

Reading: an exact-list member `Task` selects the `Agent` tool, and a regular expression is tested against both `Agent` and the alias `Task` (`^T` and `.*ask$` match, `Tas` does not, since `Tas` is an exact-list member that names no tool). `tool_name` in the stdin stays `Agent` whichever name the matcher used. In `if`, the bare name and `(*)` select every call, and an argument other than `*` selects none: Claude Code 2.1.347 does not match an agent name in `Agent(<x>)`. That agrees with `[docs]` hooks-guide.md:788-797, which lists the tools whose `if` pattern is read (Bash, PowerShell, Monitor, Read, Edit, Write, NotebookEdit, Grep, Glob) and says "For other tools, use the tool's full name alone".

## 3. SubagentStart and SubagentStop input

### SubagentStart

Keys seen: `session_id`, `transcript_path` (both the main session's), `cwd`, `prompt_id`, `agent_id`, `agent_type`, `hook_event_name`. No `permission_mode`, `effort`, or `model` `[probe]` p1. Docs list the common fields plus `agent_id` and `agent_type` `[docs]` hooks.md:2787-2800.

### SubagentStop

Keys seen: `session_id`, `transcript_path` (main), `cwd`, `prompt_id`, `permission_mode`, `agent_id`, `agent_type`, `effort`, `model`, `context_window`, `hook_event_name`, `stop_hook_active`, `agent_transcript_path` (`<config>/projects/<project>/<session id>/subagents/agent-<agent id>.jsonl`), `last_assistant_message`, `background_tasks`, `session_crons` `[probe]` p1. For a background child, `background_tasks` held the child itself as `running`, type `subagent`, with its `agent_type` `[probe]` p1. Docs: `background_tasks` and `session_crons` "are scoped to the parent session" `[docs]` hooks.md:2837.

### The matcher string

| Agent | `agent_type` | Evidence |
|---|---|---|
| built-in, `subagent_type` omitted | `general-purpose` | `[probe]` p9 |
| built-in fork | `fork` | `[probe]` p9 |
| project agent | its frontmatter `name`, `reviewer` | `[probe]` p1 |
| plugin agent | `probeplug:pagent` (plugin-scoped) | `[probe]` p2, `[docs]` hooks.md:2781 |

Matcher semantics on `probeplug:pagent` `[probe]` p2: fired for no matcher, `""`, `probeplug:pagent` (it holds `:`, so it is a regular expression), `^probeplug:pagent$`, `reviewer|probeplug:pagent`. Did not fire for `pagent`, `^pagent$`, `probeplug`, `probeplug_pagent`. So the exact-list path compares the whole name, and the colon sends a plugin name to the unanchored regex path, as `[docs]` hooks.md:2781 warns ("anchor the matcher with `^` and `$`"). A named matcher does not match an empty `agent_type` `[docs]` hooks.md:2833.

## 4. Outputs

### SubagentStart

| Output | Effect | Evidence |
|---|---|---|
| `hookSpecificOutput.additionalContext` | reaches the child in its first request, as a role `system` message "SubagentStart hook additional context: <text>", after the task's user message | `[probe]` p1 |
| plain stdout, exit 0 | not sent to the child | `[probe]` p2 |
| exit 2 | the child runs; the debug log reads "Hook SubagentStart:<agent_type> (SubagentStart) error: status code 2" | `[probe]` p5; `[docs]` hooks.md:1093 "Shows stderr to user only" |
| block | not possible: "SubagentStart hooks can't block subagent creation" | `[docs]` hooks.md:2802 |
| awaited | yes: a 3-second sleep delayed the child's first request | `[probe]` p9 |
| repeat run | context is injected again only when the child's context no longer holds the earlier copy | `[docs]` hooks.md:2817; `[probe]` p6 (a resume ran `SubagentStart` again and the context was not injected twice) |

### SubagentStop

| Output | Effect | Evidence |
|---|---|---|
| `decision: "block"` + `reason` | the child continues; it gets a user `<system-reminder>` "Stop hook feedback:\n<reason>", plus a system message "SubagentStop hook blocking error from command: ..." | `[probe]` p2 |
| `decision: "block"` with no `reason` | the child continues; the user text is "Stop hook feedback:\nBlocked by hook", plus a system message "SubagentStop hook blocking error from command: \"<command>\": Blocked by hook" | `[probe]` p12 |
| exit 2 | continues once; feedback "Stop hook feedback:\n[<command>]: <stderr>" | `[probe]` p5, p13 (stderr `fix it`: "Stop hook feedback:\n[<command>]: fix it"); `[docs]` hooks.md:1081 "Prevents the subagent from stopping" |
| `hookSpecificOutput.additionalContext` | continues once; feedback is a user `<system-reminder>` "SubagentStop hook additional context: ..." | `[probe]` p5; `[docs]` hooks.md:2856 |
| `continue: false` with a block | the child ends with no continuation | `[probe]` p5 |
| plain stdout | no effect, not sent | `[probe]` p5 |
| block every time | 9 runs: 8 continuations, the 9th block is overridden (the same cap of 8 as `Stop`) | `[probe]` p5; `[binary-read]` "For Stop/SubagentStop hooks, check stop_hook_active ... CLAUDE_CODE_STOP_HOOK_BLOCK_CAP" |
| `stop_hook_active` | `false` on the first run, `true` on a run after a block | `[probe]` p2 |
| missing script | exit 2 with blank stdout and stderr holding `No such file` or `can't open` is a non-blocking error | `[docs]` hooks.md:849 (not probed) |
| awaited | yes: `SubagentStop` finished before `PostToolUse(Agent)` started | `[probe]` p9 |

A background child can be blocked too `[probe]` p6.

### Stop (main session)

| Output | Effect | Evidence |
|---|---|---|
| exit 2, stderr `fix it` | the run continues; the user text is "Stop hook feedback:\n[<command>]: fix it", where `<command>` is the hook's command as declared | `[probe]` p10 |
| `decision: "block"` with no `reason` | the run continues; the user text is "Stop hook feedback:\nBlocked by hook", plus a system message "Stop hook blocking error from command: \"<command>\": Blocked by hook" | `[probe]` p11 |

In p10 to p13 the user text is inside a `<system-reminder>`, after Claude Code's sentence that the text is a hook's output. The rule is the one `blockMessage` in `[repo extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts:77-85]` writes for the other events: an exit 2 reason follows the bracketed command, and a block with no reason reads "Blocked by hook".

## 5. Order and count

| Run | Order seen | Evidence |
|---|---|---|
| Foreground | `PreToolUse(Agent)` -> `SubagentStart` -> the child's tool hooks -> `SubagentStop` (once per block, plus the last) -> `PostToolUse(Agent)` -> `Stop` (main) | `[probe]` p2 |
| Background (default in `-p`) | `PreToolUse(Agent)` -> `PostToolUse(Agent)` and `SubagentStart` concurrently -> main turn ends, `Stop` (main) -> ... -> `SubagentStop` -> a task-notification user message reaches main -> a new main turn -> `Stop` again | `[probe]` p1 |
| Two foreground calls in one message | each call has its own `PreToolUse`, `SubagentStart`, `SubagentStop`, `PostToolUse` | `[probe]` p4 |
| Nested (a child calls Agent) | the nested `PreToolUse(Agent)` carries the calling child's `agent_type` and `agent_id`; the nested `SubagentStart`/`SubagentStop` carry the nested `agent_id` and main's `session_id` | `[probe]` p4 |
| Resume (`SendMessage {to, message, summary}` to a finished background agent) | `SubagentStart` again with the same `agent_id`, then `SubagentStop` again, starting from `stop_hook_active: false`; the child gets "The coordinator sent a message while you were working:\n<msg>\n\nAddress this before completing your current task." `PostToolUse(SendMessage)` response `{success:true, message:"Resuming agent ...", resumedAgentId, revivedAgentId, ...}` | `[probe]` p6 |
| Child fails (API error) | `SubagentStart`, then `StopFailure` inside the child (with `agent_id`, `agent_type`, `error: "unknown"`, `last_assistant_message: "API Error: 400 probe stub error"`), no `SubagentStop`, then `PostToolUseFailure(Agent)`. The stub saw 4 child requests (retries) | `[probe]` p3 |
| Child stopped (`TaskStop {task_id}`) | the stopped child fires no `SubagentStop`, no `StopFailure`, and no `PostToolUse` for its running Bash; `TaskStop` response `{message:"Successfully stopped task: <id> (<description>)", task_id, task_type:"local_agent", command}`; a sibling child completes normally | `[probe]` p7 |

Other rules:

- `Stop` never fires for a child; the child's end is `SubagentStop` only `[probe]` p4.
- Child tool hooks carry `agent_id` and `agent_type`, and `session_id` is main's `[probe]` p1.
- `PostToolBatch` fires in children too `[probe]` p4 (the bridge admits no `PostToolBatch` today).
- Plugin agent frontmatter `hooks` (Stop, SubagentStop, PreToolUse) were ignored `[probe]` p8, as `[docs]` sub-agents.md:239 says. A user agent's frontmatter hooks ran, and its frontmatter `Stop` ran as `hook_event_name: "SubagentStop"`; the debug log read "Registered 3 frontmatter hook(s) from agent 'fmagent'" `[probe]` p8, `[docs]` hooks.md:711. The agents bridge already drops agent-level `hooks` for this reason `[repo extensions/pi-claude-marketplace/bridges/agents/convert.ts:1265-1266]`.
- The built-in `web-fetch` subagent runs these two events only from managed settings `[docs]` hooks.md:2785, 2825.

### The error type of an HTTP 400 (p14 to p17)

Four runs on 2026-12-16 used the p10 sandbox (`unshare -rnm`, a tmpfs over the operator's home, `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a loopback stub, a dummy `ANTHROPIC_API_KEY`, no request off the machine). Each had `StopFailure`, `SubagentStop`, and `PostToolUseFailure` command hooks in `--settings` that log their stdin. In a main-session run the stub answered every model call with an HTTP 400. In a subagent run it gave the main session one `Agent` call (`subagent_type` `general-purpose`, `run_in_background` false) and answered each call of the child with the 400. Two bodies:

- real: `{"type":"error","error":{"type":"invalid_request_error","message":"probe stub error"}}`, the form of the Anthropic API. The p3 run used this body too.
- bare: `{"error":{"message":"probe stub error"}}`, the body of the earlier pi-subagents probe (R3), whose child error reads `400: {"message":"probe stub error"}`.

| Run | Lane | Body | Model calls | `StopFailure` stdin |
|---|---|---|---|---|
| p14 | main | real | 4 (retries) | `error: "unknown"`, `last_assistant_message: "API Error: 400 probe stub error"` |
| p15 | main | bare | 4 (retries) | `error: "unknown"`, `last_assistant_message: "API Error: 400 probe stub error"` |
| p16 | subagent | real | 1 main, 8 child | in the child: `error: "unknown"`, `agent_id`, `agent_type: "general-purpose"`, the same `last_assistant_message`; then `PostToolUseFailure(Agent)` with `"Agent terminated early due to an API error: API Error: 400 probe stub error (error type unknown, HTTP 400, ...)"`; then the main session's own `StopFailure`, `error: "unknown"` |
| p17 | subagent | bare | 1 main, 8 child | as p16 |

`[probe]` p14 to p17. No run fired `SubagentStop`. So Claude Code 2.1.347 gives `unknown` for a 400 with this message in both lanes and with both bodies. Neither the status nor the `invalid_request_error` type of the body makes it `invalid_request`.

The bridge's `classifyStopFailure` gives `invalid_request` for each of these texts, because its table maps any `400` and the words `invalid request` to that type `[repo extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts]` (D-88-02). The difference exists in the main session too, so it is older than this phase: it comes from the D-88-02 table, which D-BG-304 pins with the message `Invalid request (400)` and P3-DC-04 keeps as it is. The probe shows one message only. It does not show which 400s Claude Code calls `invalid_request`, so it cannot give a correct table. The bridge keeps its table; the review fix report names the difference.

## 6. Handler types, timeouts, async

| Event | Handler types | Evidence |
|---|---|---|
| `SubagentStart` | `command`, `http`, `mcp_tool` | `[docs]` hooks.md:4222-4245 (the `command`, `http`, `mcp_tool` list) |
| `SubagentStop` | all five (`command`, `http`, `mcp_tool`, `prompt`, `agent`) | `[docs]` hooks.md:4205-4218 |

Default timeouts: `command`, `http`, `mcp_tool` 600 s, `prompt` 30 s, `agent` 60 s, with no event-specific default for either event `[docs]` hooks.md:937. The repo keeps the same per-type defaults `[repo extensions/pi-claude-marketplace/bridges/hooks/timeout.ts:30-45]` and runs `command` only (`RUNNABLE_HANDLER_TYPES = ["command"]`) `[repo extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts:44]`. `EVENT_HANDLER_TYPES` is a total `Record<BucketAEvent, ...>` `[repo handler-types.ts:28-41]`, so a new event forces its row. `async: true` makes a hook unable to block or change anything `[docs]` hooks.md:4389; not probed on these events.

## 7. The lane table (pi-subagents 0.89.2)

Shorthand: P = the parent Pi process, R = a background runner process. "Loads us" = whether this extension is loaded in the child session. Every cell names its source.

How a child is hosted:

- Foreground children run in P as an in-process `AgentSession`. `ambientExtensions = input.host === "runner" && ...` `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:206]`, and the session factory passes `noExtensions: !launch.ambientExtensions` `[pi-subagents 0.89.2 src/runs/shared/child-session.js:456-460]`. "Foreground children load no ambient extensions" `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:111]`; `docs/tool-reference.md:105`. A foreground child gets only `PI_SUBAGENT_EXTENSION_BINDINGS` in its env, restored after start (`restoreProcessEnv: true`) `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:232-236]`; no `PI_SUBAGENT_CHILD`.
- Background children run in R, which `async-execution.js` spawns `[pi-subagents 0.89.2 src/runs/background/async-execution.js:557]`. R sets `process.env.PI_SUBAGENT_CHILD = "1"` `[pi-subagents 0.89.2 src/runs/background/subagent-runner.js:89-92]` and loads ambient extensions into each child session, so this extension loads once per child session, all in the same R process. R's env carries `PI_SUBAGENT_PARENT_SESSION` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:553-555]`.
- Both lanes tag the child's system prompt `<active_agent name="<agent.name>"/>\n\n<prompt>` `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:214-216]`. `agent.name` is the frontmatter `name` when the agent has no `package` `[pi-subagents 0.89.2 src/agents/identity.js:18-21]`, and our generated agents declare `<plugin>:<agent>` `[repo extensions/pi-claude-marketplace/domain/name.ts:614-660]`, so the tag already holds Claude Code's `agent_type` for a plugin agent.
- The lane of a single call is `params.async ?? deps.asyncByDefault` after agent launch defaults `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7393, 7865]`; `async` is "default-on" `[pi-subagents 0.89.2 docs/tool-reference.md:105]`. The parent cannot know the lane from the `tool_call` input alone when `async` is omitted.

| Run kind | Process | Loads us | Start signal | End signal | Events that dispatch today, and where | Where start context could go / where a stop could be blocked |
|---|---|---|---|---|---|---|
| Foreground single (`async: false`) | P, in-process | no | P `tool_call` `subagent` (Pi) | P `tool_result` `subagent`; returned by `runSinglePath` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:3619, 4059-4124]` | P: `PreToolUse`/`PostToolUse`(`Failure`) with `tool_name: "subagent"`; the child's tools: none `[repo features/plugin/subagent-child.feature:584-605]` | context: only by rewriting `input.task` in P's `tool_call` handler (Pi runs `execute` with the handlers' input `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:28]`); block: impossible, the child has finished before `tool_result` |
| Foreground chain / parallel | P; at the floor the model's schema has no `chain` or `tasks` unless `workflow-scripts` is disabled `[pi-subagents 0.89.2 src/extension/schemas.js:272-307]`, so chain and parallel are `workflow` calls (`workflow: true` with a script, or the named `parallel` with `args.tasks`) `[pi-subagents 0.89.2 docs/workflows.md:140-147]`. Each child follows its own `async ?? asyncByDefault` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4192-4200]` | per child (in-process: no; R: yes) | P: the outer `tool_call` `subagent`; per child, a nested `subagent_launch` tool call made through `ctx.executeTool` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:5992, 6330; src/extension/subagent-launch-tool.js:22-55]`, input `{workflowRunId, key, agent?, task?, cwd?, model?, async?, worktree?, resume?, commands?, output?}` `[pi-subagents 0.89.2 docs/workflows.md:152]`, carrying `parentToolCallId` `[Pi 1.9.1 dist/core/extensions/types.d.ts:298-306]` | P: outer `tool_result`, `details.mode: "workflow"`, `results` = the children `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:6450, 6484]`; no per-child end event | P: `PreToolUse`/`PostToolUse` for `subagent` and for each `subagent_launch` (a `*` matcher sees `subagent_launch` today) | per child: `subagent_launch` can refuse the child and rewrite its `task` `[pi-subagents 0.89.2 docs/workflows.md:152-154]`; block at end: impossible for in-process children |
| Background single | R | yes, `PI_SUBAGENT_CHILD=1` | P: `tool_result` at launch, `details {mode:"single", runId, results:[], asyncId, asyncDir, ...}` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:2178-2183]`; P bus `subagent:async-started` `{id, pid, sessionId, mode:"single", toolCallId?, agent, cwd, asyncDir, ...}` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:2157-2175]`; R: child `session_start` / `before_agent_start` | R: child `agent_before_settle` / `agent_settled`; P bus `subagent:async-complete` `{...result, runId, triggerTurn, results[]?}` `[pi-subagents 0.89.2 src/runs/background/result-watcher.js:555-572]` | R: tool events only, with child identity (`CHILD_EVENT_POLICY`) `[repo extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:183-199]`; P: `Pre`/`PostToolUse` `subagent` | context: child `before_agent_start` (the SessionStart context path, now suppressed); block: child `agent_before_settle` `continue: true` (the D-PG5-01 Stop path, now suppressed) |
| Background chain / parallel (structured `chain`/`tasks`) | one R per run, children as sessions of it | yes | P `tool_result` `{mode, runId, results:[], asyncId, ...}` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1572-1577]`; one `subagent:async-started` per run with `agents`, `chain`, `parallelGroups` `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1546-1570]` | per child: R `agent_before_settle`; per run: P `subagent:async-complete` | as background single, per child session | as background single |
| Background workflow | P runs the script ("The runner does not execute workflow scripts") `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:5466-5467]`; children per their own lane | per child | P `subagent:async-started` `mode:"workflow"` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:5440-5455]`; per child `subagent_launch` in P | per child: R `agent_before_settle` for R children; workflow result file -> `subagent:async-complete` | as the foreground workflow row | as the rows of each child's lane |
| Nested (a child calls `subagent`) | R child: its runtime `subagent` tool (pi-subagents' ambient copy "registers nothing" under `PI_SUBAGENT_CHILD` `[pi-subagents 0.89.2 src/extension/index.js:217]`; children "do not register `subagent_launch`" `[pi-subagents 0.89.2 docs/workflows.md:161]`) | as its own lane | R: the calling child's `tool_call` `subagent` | R: the calling child's `tool_result` | R: `PreToolUse`/`PostToolUse` `subagent` with the calling child's identity, which matches Claude Code's nested shape (section 5) | not verified |
| Delegation (`prompt-template:subagent:request`) | `executeSubagentCollapsed` without a Pi tool call `[pi-subagents 0.89.2 src/extension/index.js:677-686; src/slash/prompt-template-bridge.js:294-300]`; events `prompt-template:subagent:{request,started,update,response,cancel}` `[pi-subagents 0.89.2 src/api/delegation.js:4-8]` | per lane | P bus `prompt-template:subagent:started` | P bus `prompt-template:subagent:response` | no `tool_call`/`tool_result` in P, so no `PreToolUse`/`PostToolUse`; R children as background | as the lane |
| Resumed (`action: "resume"`) | "starts a new child session from the old session context" `[pi-subagents 0.89.2 docs/tool-reference.md:377-386]` | per lane | P `tool_call` `subagent` with `action`, `id`, `message` | as the lane | as the lane | as the lane; the new session has a new Pi session id, so `agent_id` changes, while Claude Code keeps it (section 5) |
| Steered (`action: "steer"`) | delivers user input to a live child `[pi-subagents 0.89.2 docs/tool-reference.md:401-411]` | -- | P `tool_call` `subagent` | -- | P: `Pre`/`PostToolUse` `subagent` | no new start, so no `SubagentStart` |

Stdin field sources, per lane:

| Field | Background lane (R child) | Foreground lane (P only) |
|---|---|---|
| `session_id`, `transcript_path` | root session, already resolved (D-PG6-01, D-PG6-02) `[repo extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts:43-147]` | P's own |
| `agent_type` | the `<active_agent>` tag `[repo extensions/pi-claude-marketplace/bridges/hooks/runtime.ts:54-75, 615-641]` | `tool_call`: `input.agent`; `tool_result`: `details.results[i].agent` `[pi-subagents 0.89.2 src/shared/types.d.ts:1168-1260]` |
| `agent_id` | the child's Pi session id (D-PG6-01) | `tool_call`: missing; `tool_result`: the session id in the header of `details.results[i].sessionFile` |
| `agent_transcript_path` | the child's own session file | `details.results[i].sessionFile` (or `transcriptPath`) |
| `last_assistant_message` | the child's last assistant text at settle | `details.results[i].finalOutput` |
| `stop_hook_active` | the bridge's Stop sequence state | always `false` (no block is possible) |
| `background_tasks`, `session_crons` | missing (the parent's view is in P) | missing |
| `permission_mode`, `effort`, `model` | as the bridge builds them for Stop | as for P |

On failure, P's `tool_result` loses `details`: pi-subagents returns `isError: true` with `details` for a failed single `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4115-4119]`, and the registered tool's `finalizeToolResult` turns any `isError` result into a thrown `Error` `[pi-subagents 0.89.2 src/extension/tool-result.js:8-16; src/extension/index.js:704-705]`, which Pi turns into `{content:[{type:"text", text: message}], details: {}}` `[Pi 1.9.1 @earendil-works/pi-agent-core/dist/agent-loop.js:584-591, 640-645]`. So a foreground failure has no agent, session file, or final output at `tool_result`.

## 8. The `subagent` tool at the floor

### Input schema

The model sees `agent`, `task`, `workflow`, `args`, `async`, `model`, `cwd`, `worktree`, `output`, `action`, `id`, `message`, plus `options`, an object for every other field `[pi-subagents 0.89.2 src/extension/schemas.js:272-276]`; the full flat set is `SubagentParamProperties` `[pi-subagents 0.89.2 src/extension/schemas.js:135-263]`, flattened back by `flattenSubagentToolOptions` before execution `[pi-subagents 0.89.2 src/extension/index.js:704-705]`. `runId`, `maxRuntimeMs`, and `isolation` are dropped from the model's properties `[pi-subagents 0.89.2 src/extension/schemas.js:267-268]`. Descriptions: `agent` "One-child agent or management target."; `task` "One-child task; requires agent."; `action` "Management/control only; omit for execution."; `async` "Background; default asyncByDefault. false only to block parent."; `message` "resume/steer guidance or project.open prompt." `[pi-subagents 0.89.2 src/extension/schemas.js]`.

- Single: `{agent, task, async?, model?, cwd?, worktree?, output?, options?}`.
- Chain and parallel: a `workflow` call (section 7). With `disabledFeatures` `workflow-scripts`, `createSubagentParamsSchema` adds `tasks` (items `{agent, task, cwd?, model?}`, `agent` and `task` required) and `chain` (steps `{agent, task?, as?, cwd?, model?}` or `{parallel: [...]}`) `[pi-subagents 0.89.2 src/extension/schemas.js:277-307]`.
- Management: `action` with `id`, `message`, `options` (`resume`, `steer` with `options.mode` `steer|follow_up|auto|plan|apply`, `stop`, `status`, `list`, `guide`, schedules, missions, and more) `[pi-subagents 0.89.2 docs/tool-reference.md:72-99, 342-411]`.
- Pi also registers `subagent_launch` (not declared to the model, `exposure: "deferred"`) `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:21-33]` and a wait tool `[pi-subagents 0.89.2 src/extension/schemas.js:308-315]`.

### What a `tool_result` handler sees

`Details` `{mode: "single"|"parallel"|"chain"|"workflow"|"management", runId?, toolCallId?, results: SingleResult[], asyncId?, asyncDir?, background?, progress?, artifacts?, totalChildUsage?, totalCost?, workflowChildren?, ...}` `[pi-subagents 0.89.2 src/shared/types.d.ts:379-380, 1371-1460]`.

| Form | `details` at `tool_result` |
|---|---|
| Foreground single, success | `{mode:"single", runId, results:[r], totalChildUsage, totalCost, ...}` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4059-4071]`. Each `r` is compacted: `task: "[prompt redacted]"`, `messages: undefined`, `progress: undefined` `[pi-subagents 0.89.2 src/shared/utils.js:407-427]`; it keeps `index`, `agent`, `exitCode`, `usage`, `model`, `sessionFile`, `transcriptPath`, `finalOutput`, `toolCalls`, `artifactPaths` `[pi-subagents 0.89.2 src/shared/types.d.ts:1168-1260]` |
| Background launch (single) | `{mode:"single", runId, results:[], asyncId, asyncDir, ...}`; content "Async: <agent> [<id>]" `[pi-subagents 0.89.2 src/runs/background/async-execution.js:2178-2183]` |
| Background launch (chain/parallel) | `{mode, runId, results:[], asyncId, asyncDir, workflowGraph, ...}`; content "Async <mode>: <a -> [b+c]> [<id>]" `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1572-1577]` |
| Workflow, foreground | `{mode:"workflow", runId, results: <children>, workflowChildren, workflow{...}, ...}` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:6450, 6484]` |
| Workflow, background launch | `{mode:"workflow", runId, asyncId, results:[], workflowChildren, ...}` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:6211]` |
| Any failure (`isError`) | `{}`; only the text in `content` `[pi-subagents 0.89.2 src/extension/tool-result.js:8-16]`, `[Pi 1.9.1 @earendil-works/pi-agent-core/dist/agent-loop.js:584-591, 640-645]` |

## 9. This codebase: tool matchers and payloads

Every place a `subagent` -> `Agent` mapping touches, and what it needs:

| Place | Today | What an `Agent` mapping needs |
|---|---|---|
| `PI_TO_CLAUDE_TOOL_NAMES` / `CLAUDE_TO_PI_TOOL_NAMES` `[repo extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts:72-105]` | eight Pi built-ins, typed by `PiToolName`, which Pi's `ToolCallEvent` literal arms define; `subagent` is not one | cannot hold `subagent` (the type gate rejects it). A separate companion table is needed, consulted only when the event's tool is pi-subagents' own |
| `mapPiToClaudeToolName` `[repo hook-tool-names.ts:131-133]`, used by the three translators for `tool_name` `[repo extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-tool-use.ts:52; post-tool-use.ts:74; post-tool-use-failure.ts:72]` | passes `subagent` through | name the call `Agent` when it is an Agent call (decision (a)) |
| `parseMatcher` / `classifyAlternative` `[repo extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts:49-56, 92-123]` | `Agent` and `Task` are discarded; a matcher of only those is `unmapped`, and admission drops the group as `unmapped-tool` `[repo extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:52-63]` | `Agent` and `Task` map to the companion tool |
| `matcherFiresOnToolEvent` `[repo extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:159-172]` | a regex is tested against one name, `mapPiToClaudeToolName(claudeFormToolName(tool))` | test a regex against `Agent` and `Task` (section 2: `^T` fires) |
| `toolEventView` / `HookToolView.identify` `[repo dispatch.ts:1625-1642; extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts:20-49]` | identifies MCP tools by `sourceInfo.path` | identify pi-subagents' `subagent` by its `sourceInfo` (Pi keeps the first registration of a name `[Pi 1.9.1 dist/core/extensions/runner.js:418-428]`, and `ToolInfo` carries `sourceInfo {path, source, scope, origin}` `[Pi 1.9.1 dist/core/extensions/types.d.ts:1590-1595]`) |
| `toHookToolInput` / `decodeHookToolInput` `[repo extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts:72-95, 221-257]` | unknown tools pass through; a rewrite of an unknown tool is accepted as given | an Agent codec: `task`->`prompt`, `agent`->`subagent_type`, `async`->`run_in_background`, `model`->`model`, and the reverse for `updatedInput`; `description` has no source |
| `nativeToolResponse` `[repo extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use.ts:47-63]` | `content` for a non-MCP tool | an Agent response from `details` (section 8), or keep `content` |
| `if` compiler `[repo extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts:274-310]` and `IF_PREFIX_TARGETS` `[repo extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts:86-107]` | bare `Agent`/`Task` and `Agent(<x>)` fall open (match all), on every tool `[repo docs/hooks-compatibility.md:424-427]` | upstream: bare and `(*)` select Agent calls; any other argument selects none (section 2). On other tools, not probed |
| `CLAUDE_TO_PI` agent tool map `[repo extensions/pi-claude-marketplace/bridges/agents/convert.ts:97-107]` | `Agent` and `Task` -> `subagent` for agent frontmatter `tools` (D-PG7-08) | the same pairing, already decided for agents |
| `hasLoadedPiSubagents` `[repo extensions/pi-claude-marketplace/platform/pi-api.ts:236-245]` | true for any tool named `subagent` | the hook mapping needs the stricter source check above |

To leave another extension's `subagent` tool unchanged: key the mapping on the tool's `sourceInfo`, not on its name, so a foreign `subagent` keeps `tool_name: "subagent"`, raw `tool_input`, `content` as `tool_response`, and no `Agent`/`Task` matcher reaches it (it is reachable today only by `*`, a regex, or an exact `subagent`, which `classifyAlternative` discards, so only `*` and regexes see it).

Admission sites a new event must reach (the 03 probe's list, re-read): `routedMatcher` `[repo extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:585-596]`, `matcherCondition` (was `nonToolMatcherCondition`) `[repo partition.ts:84-109]`, `entryFires` `[repo dispatch.ts:1665-1690]`. `MATCHER_RULES` `[repo extensions/pi-claude-marketplace/domain/components/hook-events.ts:182-195]` and `PLAIN_STDOUT_IS_CONTEXT` `[repo extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:50-63]` are now total `Record<BucketAEvent, ...>`, so the compiler forces them; `SubagentStart` must be `false` there (section 4: plain stdout is not sent). A matcher rule for agent type: exact list compares the whole name, regex otherwise, no tool map; that is `parseNameMatcher` / `matcherFiresOnCommandName` `[repo matcher.ts:130-154]`.

## 10. This codebase: child events and identity

- `CHILD_EVENT_POLICY` `[repo extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:183-199]`: in a process with `PI_SUBAGENT_CHILD=1`, only `PreToolUse`, `PostToolUse`, `PostToolUseFailure` dispatch. `SessionStart` is marked `"SubagentStart"` and `Stop` `"SubagentStop"`, and `dispatchesInCurrentSession` treats both as suppress `[repo event-router.ts:208-210]`. `StopFailure` is `suppress`, while Claude Code fires `StopFailure` inside a failed child with its identity (section 5).
- What a background child dispatches today: its own tool events, with `agent_type`, `agent_id` = its Pi session id, and the root session's `session_id`/`transcript_path` `[repo features/plugin/subagent-child.feature:534-582]`.
- Agent name: `captureChildIdentity` reads the `<active_agent>` tag from `customPrompt` or `appendSystemPrompt` at `before_agent_start` `[repo extensions/pi-claude-marketplace/bridges/hooks/runtime.ts:615-641]`. The tag holds pi-subagents' `agent.name`, which for a generated agent is its declared `<plugin>:<agent>` (`declaredAgentName`) `[repo extensions/pi-claude-marketplace/domain/name.ts:642-660]`, not the file name `pi-claude-marketplace-<plugin>-<agent>` (`generatedAgentName`) `[repo name.ts:599-612]`. The harness confirms `agent type` `demo:runner` `[repo features/plugin/subagent-child.feature:544-549]`. So no reverse mapping is needed for plugin agents; a Pi-native agent (`worker`, `scout`) keeps its Pi name.
- Run id: no current source in the child; `subagent:async-started` and `details.runId` carry it in P only.
- Root session: `PI_SUBAGENT_PARENT_SESSION`, else the header's `parentSession` (D-PG6-02) `[repo extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts]`, `[repo event-router.ts:239, 433]`.
- `platform/subagent-child.ts` reads `PI_SUBAGENT_CHILD` and `PI_SUBAGENT_PARENT_SESSION` `[repo extensions/pi-claude-marketplace/platform/subagent-child.ts:17-50]`.

## 11. This codebase: the cucumber harness

- `runRealSubagentChild` `[repo features/lib/real-subagent-child.ts:932]` starts a main Pi in RPC mode with the real extension, pi-subagents, and the MCP implementation from the optional peer cache, installs plugin `demo` through `/claude:plugin`, and has a scripted OpenAI-compatible provider on loopback answer the main model with a `subagent` call per agent (`{agent, task}`, no launch mode) `[repo real-subagent-child.ts:1-52, 675]`. The lane is chosen by agent frontmatter (`background`) and pi-subagents' `asyncByDefault`, which the fixture writes `[repo real-subagent-child.ts:186-200, 498]`. A background child is waited for until its runner exits; a foreground child returns in the main turn.
- `runConcurrentRealSubagentChildren` `[repo real-subagent-child.ts:1070]` starts one runner process with pi-subagents' child marker that builds child sessions through pi-subagents' launch module.
- `subagent-hook-session.ts` runs stand-in children (`PI_SUBAGENT_CHILD=1`, an `<active_agent>` tag through `SYSTEM.md` / `APPEND_SYSTEM.md`) `[repo features/lib/subagent-hook-session.ts:1-40]`.
- Observable: every hook run's full stdin, arguments, and `CLAUDE_*` env (`HookRun`) `[repo features/lib/hook-recorder.ts:61-70]`; the main and startup session ids and file; per detached child its mode, state, runner process, and session id from the recorded session file `[repo real-subagent-child.ts:228-270]`. The provider keeps each request's model, last user text, and tool names, never a system prompt `[repo real-subagent-child.ts:20-29]`. So a scenario can assert `SubagentStart`/`SubagentStop` stdin and counts today, and a block's continuation by the extra child request's last user text; asserting that start context reached the child needs the provider to record more than the last user text (Pi may deliver the context as a hidden custom message).
- Existing coverage that changes with this phase: "A real foreground child ... runs no plugin hook for its tool calls" records `PreToolUse`/`PostToolUse` with tool name `subagent` `[repo features/plugin/subagent-child.feature:584-605]`; an Agent mapping changes that table.

## Decision inputs

### (a) Which `subagent` calls count as an Agent call

- Options: A. a call with `agent` and no `action` and no `workflow` (one child); B. A plus every workflow child, through its `subagent_launch` nested call; C. every `subagent` call, management actions included.
- Claude Code: `Agent` spawns exactly one child. Resume is `SendMessage`, stop is `TaskStop`, each its own tool (section 5).
- Recommendation: A. Every other `subagent` call keeps `tool_name: "subagent"` and its raw input, as today, because Claude Code has no tool of that shape. B adds a second, Pi-only tool to the Agent name and gives no `PostToolUse` at the child's end.

### (b) tool_input and tool_response of a chain or parallel call

- Options: A. keep `subagent` with raw input and `content` (today); B. one synthetic Agent `PreToolUse` per child from `args.tasks` / `chain`; C. the `subagent_launch` call per child as the Agent `PreToolUse` (it can refuse the child and rewrite `task`), with no per-child `PostToolUse`.
- Claude Code: no call of this shape; a chain is several model turns of `Agent`, a parallel run several `Agent` calls in one message, each with its own four events (section 5).
- Recommendation: A for the tool events, recorded as a divergence (a Pi capability with no upstream tool), with `SubagentStart`/`SubagentStop` per child wherever the child's lane allows (c). C is the closest per-child match, but it hooks a tool the model never called and has no end event.

### (c) Who owns each event in each lane

- Background lane: the child owns `SubagentStart` (at its first `before_agent_start`, where SessionStart context goes today) and `SubagentStop` (at `agent_before_settle`, the D-PG5-01 path, so `block`, exit 2, `additionalContext`, `continue: false`, `stop_hook_active`, and the cap of 8 all carry over). This replaces the two suppressions in `CHILD_EVENT_POLICY`. P fires neither for a background launch (`details.asyncId` set). This matches Claude Code's background order (section 5). Also: let `StopFailure` dispatch in the child with its identity, as Claude Code does (section 5); today it is suppressed.
- Foreground lane: P owns both. The lane is known only at `tool_result` (`details` has no `asyncId`), because the `tool_call` input omits `async` by default (section 7).
- Exactly once: P keys on `details.asyncId` to stand aside for a background launch; the child keys on `PI_SUBAGENT_CHILD=1` and a known identity. A resumed child is a new session, so it fires `SubagentStart` again, as Claude Code does, but with a new `agent_id` (a divergence to record). A steer fires neither.
- Delegation (`prompt-template:subagent:request`) has no P tool events; its background children still fire in R.

### (d) Where start context or a block is impossible

Foreground lane at the floor: the child runs in P with no ambient extension, so nothing of ours runs inside it.

- Options: A. fire neither event (a documented gap); B. fire `SubagentStop` only, at `tool_result`, before `PostToolUse`, observation only; C. fire `SubagentStart` then `SubagentStop` at `tool_result`, before `PostToolUse`, observation only, dropping `additionalContext` and `block` with a debug line and a compatibility row; D. carry start context by rewriting `input.task` at `tool_call` (only safe when `async === false` is explicit, else a background child would get it twice); E. run inside the foreground child through `registerRequiredChildExtensions` `[pi-subagents 0.89.2 src/shared/required-child-extensions.js:60-80]`, which needs a child signal that a foreground child does not get (no `PI_SUBAGENT_CHILD`; the bindings env is restored after start).
- Claude Code: both events fire and both act (sections 4, 5).
- Recommendation: C, because parity is the default and C keeps the count, order relative to `PostToolUse`, and payload (`agent_type`, `agent_id` from the session file header, `agent_transcript_path`, `last_assistant_message` from `details.results[i]`); its divergences are timing and the two lost outputs. On a foreground failure `details` is `{}` (section 7), so C can fire nothing useful there; Claude Code fires `StopFailure` in the child and no `SubagentStop` (section 5), so firing nothing on failure matches the count. Draft a pi-subagents request (a companion gap, allowed): give required child extensions of a foreground child a stable child marker and the agent name, or a per-child start/stop hook that can inject context and block, so E becomes possible.

### (e) Task

- Claude Code: `Task` is a live alias. An exact `Task` matcher selects `Agent` calls; a regex is tested against both names; `if: "Task"` and `Task(*)` fire; `tool_name` stays `Agent` (section 2).
- Today: a `Task` or `Agent` matcher is dropped at install as `unmapped-tool` (section 9).
- Recommendation: map both `Agent` and `Task` to pi-subagents' `subagent` in the hook companion table, test a regex against `Agent` and `Task`, and send `tool_name: "Agent"`. In `if`, treat bare `Agent`/`Task` and `(*)` as "every Agent call" and any other argument as "no call", as 2.1.347 does; that closes HMAT-02 and changes today's fall-open for `Agent(<name>)` on Agent calls.

## Not verified

- `async: true` on `SubagentStart`/`SubagentStop`; `http`, `mcp_tool`, `prompt`, and `agent` handlers on them (docs only).
- `SubagentStart` re-injection after auto-compaction (docs only).
- An empty `agent_type` (internal agents), agent teams and teammates, and the `name` input.
- `cwd` and `isolation` inputs; the `isolation: "remote"` response; a worktree run.
- A foreground run moved to the background mid-run; interactive mode, where the default may differ from `-p`.
- An invalid-regex matcher on these events; the missing-script rule on `SubagentStop` (docs only).
- How `systemMessage` from these events is shown.
- An `if` of `Agent(<x>)` or `Task(<x>)` on a non-Agent tool call (does it fire on Bash?).
- pi-subagents nested launches: which lane a nested child takes in R, and whether its events reach our extension in the nested child.
- Whether each background workflow child emits its own `subagent:async-complete`.
- pi-subagents 0.90.0 `task:subagent:lifecycle` (prior research, not re-read; above the floor).
- Whether Pi can deliver `SubagentStart` context to a background child as Claude Code does (a system message after the task); the SessionStart path's message role and placement were not compared.
- What a foreign extension's `subagent` tool looks like in `sourceInfo`, and how pi-subagents' own `sourceInfo.source` reads for an npm install.
