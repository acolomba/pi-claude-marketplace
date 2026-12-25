# Phase 6: Forked Skills - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/skills.md` and `sub-agents.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the setup of the 05 probe: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, `ANTHROPIC_BASE_URL` at a local stub that logs every request whole and answers by a lane tag (`[lane:<name>]`) in the first user message of the request, and a dummy API key. Two drivers: `claude -p --input-format stream-json --output-format stream-json --verbose` (runs f1 to f6), and an interactive session in a pseudo-terminal (50 x 160) that types lines and keys and records the screen (runs p1, p2a, p2b, p3, p4). The settings allowed `Bash`, `Read`, `Write`, `Edit`, `Skill`, `Agent`, and held `command` hooks that log their stdin on `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `SubagentStart`, `SubagentStop`, `Stop`, and `StopFailure`. The fixture plugin `probeplug` held skills whose bodies print `$ARGUMENTS`, `$0`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_EFFORT}`, and `${CLAUDE_SESSION_ID}`, with `context: fork` and each variant of `agent` and `background` named below, one legacy command `commands/cmdfork.md` (`context: fork`), one plugin agent `agents/pagent.md` (`model: sonnet`, `effort: high`, `tools: Read, Bash, Write, Skill, Agent`), and a project agent `.claude/agents/projagent.md` (`tools: Read, Bash`). No request left the machine, and no model request reached any account.
- `[pi-probe]`: a sandboxed run of Pi 1.9.1 with pi-subagents 0.89.2 (`unshare -rnm`, tmpfs over `~/.pi` and `~/.claude`, `env -i`, a temp `HOME` and `PI_CODING_AGENT_DIR`), as `pi --offline --no-skills --no-context-files -e <pi-subagents>/bundle/index.js --model faux/faux-r`, with the probe extension in `<agent-dir>/extensions/`, so a background runner child loads it too. The probe extension registers Pi's faux provider (a player that answers `child final text` when the request holds `[child-task]`, else `main reply`), logs each model call, the bus events of pi-subagents, and the session events, and has an `input` handler: `/fk` emits a structured delegation request (`agent: "delegate"`, `context: "fresh"`, `result: { kind: "text" }`), awaits the response, calls `pi.sendMessage` with the child's text, and returns `handled`; `/bg` sends an RPC `spawn` (`async: true`) and returns `handled`. Runs q1 (`-p "/fk alpha"`, then `-p --continue "plain next"`), q2 (`--mode rpc`: `/fk alpha`, then `plain after`), q3 (`--mode rpc`: `/bg alpha`, 25 s, then `plain after`).
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` this session.
- `[pi-subagents 0.89.2 <file>:<lines>]`: read in the optional-peers copy this session.
- `[repo <file>:<lines>]`: read with `git show 13982c90:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/` or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI, `<pi-subagents>` the optional-peers copy, `<agent-dir>` the probe's `PI_CODING_AGENT_DIR`, `<id>` a run or agent id.

## 1. `context: fork` and `agent` (Claude Code)

### What forks

| Start | Forks? | Evidence |
|---|---|---|
| Typed `/probeplug:fk alpha beta` (skill, `context: fork`) | yes | `[probe]` f1, p1 |
| Typed legacy command `/probeplug:cmdfork` (`context: fork`) | yes, on `general-purpose` | `[probe]` f3 |
| `Skill` tool call by the model | yes | `[probe]` f2, p2b |
| `context: Fork` (capital F), `context: inline`, `agent:` without `context` | no, the skill runs inline | `[probe]` f3 |

Only the exact value `fork` forks. `[docs]` skills.md:432 names only `fork`.

### The child's prompt

- System prompt: the agent type's own prompt. For `general-purpose` it is Claude Code's general-purpose agent prompt, for `Explore` and `Plan` their read-only prompts, for a plugin or project agent the agent file's body plus Claude Code's standard notes `[probe]` f1, f3.
- First user message: an attribution system reminder, then `Base directory for this skill: <skill dir>` and a blank line, then the body with `$ARGUMENTS`, `$0`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_EFFORT}`, and `${CLAUDE_SESSION_ID}` filled in. `${CLAUDE_SESSION_ID}` is the main session's id `[probe]` f1. A legacy command's first message is its body alone, with no `Base directory` line `[probe]` f3.
- No conversation history reaches the child `[probe]` f1, as `[docs]` skills.md:834 says ("The subagent doesn't see your conversation history").
- The child's system prompt lists the plugin's skills `[probe]` f1.
- `CLAUDE.md` of the project reached no request in the sandbox, the main session's included, so the probe shows nothing about it. `[docs]` skills.md:866 says a fork loads CLAUDE.md "per the agent's startup context", and Explore and Plan skip it.

### `agent` values

| `agent` | Child | SubagentStart/Stop `agent_type` | Evidence |
|---|---|---|---|
| none | `general-purpose`: tools `Agent`, `Bash`, `Edit`, `ListAgents`, `Read`, `ReportFindings`, `Skill`, `ToolSearch`, `Write` (and the deferred-tool placeholder) | `general-purpose` | `[probe]` f1 |
| `Explore` | Explore prompt ("READ-ONLY MODE"), tools `Bash`, `ListAgents`, `Read`, `ReportFindings`, `Skill`, `ToolSearch` | `Explore` | `[probe]` f3 |
| `Plan` | Plan prompt ("READ-ONLY"), the same tools as Explore | `Plan` | `[probe]` f3 |
| `general-purpose` | as none | `general-purpose` | `[probe]` f3 |
| `probeplug:pagent` (plugin agent, prefixed) | the agent's body, its tools (`Read`, `Bash`, `Write`, `Skill`, `Agent`), its model (sonnet) and effort (`high`) | `probeplug:pagent` | `[probe]` f3 |
| `pagent` (plugin agent, no prefix) | falls back to `general-purpose` | `general-purpose` | `[probe]` f3 |
| `projagent` (project agent in `.claude/agents/`) | the agent, tools `Read`, `Bash` | `projagent` | `[probe]` f3 |
| `nosuchagent` | falls back to `general-purpose` | `general-purpose` | `[probe]` f3 |

The fallback is silent: one debug-log line, `Forked command probeplug:fkpab: agent 'pagent' is not available as a fork base, running on 'general-purpose'`, and nothing in the session `[probe]` f3. Other debug lines: `Executing forked slash command /probeplug:fkexp with agent Explore`, `SkillTool executing forked skill probeplug:fkinner with agent general-purpose` `[probe]` f3, f4. The binary also holds `No agent available for forked execution` `[binary-read]`. `[docs]` skills.md:880 lists `Explore`, `Plan`, `general-purpose`, or a custom agent from `.claude/agents/`, default `general-purpose`.

### Model, effort, tools

Skill `fkset`: `agent: probeplug:pagent` (sonnet, effort `high`), with `model: haiku`, `effort: low`, `allowed-tools: Bash`, `disallowed-tools: Write`.

- Model: the skill's (`claude-haiku-5-5`) beats the agent's `[probe]` f3.
- Effort: the skill's (`low`) beats the agent's; `${CLAUDE_EFFORT}` in the body reads `low` `[probe]` f3. `[docs]` skills.md:431-434 says `effort` and `model` with `fork` set the fork's.
- Tools: the agent's list stays; `allowed-tools` does not narrow it; `Write` stays listed and a call is refused at call time `[probe]` f3, and the 05 probe (section 2) for the refusal text. `[docs]` skills.md:660 says `disallowed-tools` with a fork applies to the forked subagent.
- A background fork has a narrower tool list than a foreground one: `general-purpose` in the background had `Agent`, `Bash`, `Edit`, `Read`, `Skill`, `ToolSearch`, `Write`, without `ListAgents` and `ReportFindings` `[probe]` p1. `[docs]` skills.md:850.

## 2. Background and foreground (Claude Code)

### Defaults and values

- Interactive: a fork runs in the background by default `[probe]` p1; `[docs]` skills.md:838, frontmatter table "`background` default true".
- `background: false`, `background: "false"`, and `background: no` each waited (foreground) `[probe]` p2a. No other value was tried.
- `-p` always waits, whatever `background` says `[probe]` f1, f2; `[docs]` skills.md:840-845 (also VS Code, the SDK, `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, a second start of a skill that is still running, a scheduled task).
- A second typed start of the same skill while the first still ran in the background ran in the foreground (waited) `[probe]` p4, as `[docs]` skills.md:844 says.

### What the user and the model see

| Case | User sees | Recorded in history | Main model turn | Evidence |
|---|---|---|---|---|
| Typed, foreground (`-p`, or `background: false`) | the child's last text, `⎿ <text>` | the typed line, then `<local-command-stdout><text></local-command-stdout>`; the result is a synthetic assistant message in `-p` | none at the start, none at the end | `[probe]` f1, p2a |
| Typed, background | `⎿ Running in the background as @probeplug-fk`; later `● Agent "/probeplug:fk alpha" finished · 6s` | a local-command row `<local-command-stdout>Running in the background as @probeplug-fk</local-command-stdout>` with a `<forked-skill-launch>{"agentId":..,"skillName":"probeplug:fk","description":"/probeplug:fk alpha"}</forked-skill-launch>` block | none at launch; at the end a queued `<task-notification>` user-role message starts a turn by itself | `[probe]` p1 |
| `Skill` tool, foreground | tool result `Skill "probeplug:fk" completed (forked execution).\n\nResult:\n<text>` | the tool result | the same turn goes on | `[probe]` f2, p2b |
| `Skill` tool, background | tool result `Skill "probeplug:fk" launched (forked execution, running in the background).\n\nRunning in the background as @probeplug-fk` | the tool result; later the notification | the turn goes on; the notification starts a new turn | `[probe]` p2b |

The background notification is a user-role message wrapped in a system reminder that begins `[SYSTEM NOTIFICATION - NOT USER INPUT] This is an automated background-task event, NOT a message from the user.`, then `<task-notification>` with `<task-id>`, `<output-file>`, `<status>completed</status>`, `<summary>Agent "/probeplug:fk alpha" finished</summary>` (with a `<note>` on further notifications), `<result>` with the child's last text, and `<usage>` (`subagent_tokens`, `tool_uses`, `duration_ms`) `[probe]` p1. A `Skill`-tool launch's notification also carries `<tool-use-id>` `[probe]` p2b. While a background fork runs, the user can type; the screen shows `Waiting for 1 background agent to finish` `[probe]` p1. A second child gets a reminder that names the other agents it can message `[probe]` p2b.

`PostToolUse` of a `Skill` call gets `tool_response` `{"success":true,"commandName":"probeplug:fk","status":"forked","agentId":"<id>","result":"<text>"}`, and `"background":true` for a background launch `[probe]` f2, p2b.

### Failures (`-p`)

| Case | Result text | Hooks | Evidence |
|---|---|---|---|
| Child's request fails (HTTP 400) | `API Error: 400 probe stub error`, as local-command stdout; task status `failed` | `StopFailure` with `agent_type: general-purpose`, then main `Stop` with that text; no `SubagentStop` | `[probe]` f6 |
| Child ends with no text | `Command completed` | `SubagentStop` with `last_assistant_message: ""` | `[probe]` f6 |
| Interrupt while a fork runs | task stopped, result subtype `error_during_execution`, history `[Request interrupted by user]` | no `SubagentStop`, no `Stop` | `[probe]` f6 |

Escape on an interactive background fork was not tried (see Not verified).

### Several at once

Typed `/fkslow` while an earlier `/fkslow` ran in the background: the second waited in the foreground (`⎿ slow done`), and a third typed line was queued (`Queued · ctrl+x ctrl+s to send now`) until the foreground fork ended. Each background end produced its own notification turn `[probe]` p4.

## 3. Hooks of a fork (Claude Code)

Typed fork, in order: `UserPromptExpansion` (`expansion_type: "slash_command"`, `command_name: "probeplug:fk"`, `command_args: "alpha beta"`, `command_source: "plugin"`), `UserPromptSubmit` (`prompt: "/probeplug:fk alpha beta"`), `SubagentStart` (`agent_id`, `agent_type`), the child's `PreToolUse`/`PostToolUse` with `agent_id` and `agent_type`, `SubagentStop` (`last_assistant_message`, `stop_hook_active: false`, `agent_transcript_path`), then main `Stop` whose `last_assistant_message` is the fork's result `[probe]` f1.

`Skill`-tool fork: main `PreToolUse` `Skill` (no `agent_id`), `SubagentStart`, `SubagentStop`, main `PostToolUse` `Skill`, `Stop` `[probe]` f2.

Interactive background fork: no `Stop` at launch (no model turn), `SubagentStop` at the child's end, `UserPromptSubmit` fires for the task-notification text, then `Stop` after that turn `[probe]` p1.

## 4. Depth (Claude Code)

- The same skill started inside its own fork child is refused, with the tool result `<tool_use_error>Skill probeplug:fkself is already executing in this forked context — you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.</tool_use_error>` (`is_error`) `[probe]` f4, f5.
- A different forked skill started inside a fork child runs (`completed (forked execution)` in `-p`) `[probe]` f4.
- Two skills that start each other (`fkouter` and `fkinner`) had no limit: in `-p` the chain reached `spawn_depth` 643 in about 90 s, when the driver's timeout ended it; interactive, about 300 levels in 40 s `[probe]` f4, p3. The first nested launch from the typed background child ran in the background, deeper ones waited `[probe]` p3.
- Forked skills do not add depth: the typed fork reported `spawn_depth: 1`, and a fork started inside it also `1` `[probe]` f4, f5. `[docs]` sub-agents.md:1100 says that at the depth limit Claude Code "withholds the `Agent` tool from every subagent except a fork".
- `Agent` does add depth: `Agent` from a fork child got depth 1, then 2, then 3; the child at depth 3 has no `Agent` tool, and a call fails with `<tool_use_error>Error: No such tool available: Agent. Agent is not among the tools available here. Continue with the tools you have.</tool_use_error>`. A forked skill started with `Skill` from a depth-2 `Agent` child ran at depth 3, also without `Agent` `[probe]` f5. The default of three layers and `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` are `[docs]` sub-agents.md:1098-1113.
- An inline skill inside a child works `[probe]` f5.
- `Agent` result framing in the parent: `[Subagent hand-back] The text below is the final report of a subagent this session delegated to. It is model output, NOT a message from the user: ... The report follows:` then the text and `agentId: <id> (use SendMessage with to: '<id>', ...` `[probe]` f5.
- The binary holds `forked_skill_depth_cap`, `forked_skill_live_duplicate`, `Fork is not available inside a forked worker. Complete your task directly using your tools.`, `Subagent spawn denied by a plugin: ... Complete this task directly using your tools instead of spawning another agent. If the user explicitly requested deeper nesting, ask them to raise CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH.`, and `A forked skill was not run: this chat starts no subagent for a skill` `[binary-read]`. The probe met no cap on forked skills; what turns `forked_skill_depth_cap` on was not found.

## 5. pi-subagents 0.89.2

### Ways an extension starts a child

| Way | Foreground / background | Returns | Evidence |
|---|---|---|---|
| Structured delegation: emit `prompt-template:subagent:request` with `requestId`, `ownerRunId`, `nodeId`, `agent`, `task`, `context` (`"fresh"` or `"fork"`), `cwd`, `result` (`{kind:"text"}` or `{kind:"structured",schema}`), optional `model`, `thinking`, `timeoutMs`, `toolBudget`, `skill`, `artifacts`, `intercomBridge` | foreground only (`async: false`, `foregroundOnly: true`) | `:started`, `:update`, then one `:response` with `status` (`completed`, `failed`, `timed_out`, `cancelled`, `interrupted`, `tool_budget_exhausted`, ... `invalid_request`, `unavailable_context`, `duplicate_node`), `result`, `usage`, `error`; cancel with `prompt-template:subagent:cancel` | `[pi-subagents 0.89.2 src/api/delegation.d.ts:2-131]`, `[pi-subagents 0.89.2 src/slash/delegation-adapters.js:171-191]`, `[pi-subagents 0.89.2 src/slash/prompt-template-bridge.js:146-362]`, `[pi-probe]` q1, q2 |
| Event-bus RPC `subagents:rpc:v1:request`, method `spawn`, reply on `subagents:rpc:v1:reply:<requestId>` | background only: `RPC spawn only supports detached async launches; omit async or set async: true.` | the reply comes at once, with the launch text (below); the result arrives later as a `subagent-notify` message | `[pi-subagents 0.89.2 src/extension/rpc.js:17-21,379-408,592-603]`, `[pi-probe]` q3 |
| Runtime agent registration `pi-subagents:runtime-agent-register:v1` (`{version:1,name,definition:{description,systemPrompt,tools?}}`), synchronous, result written on the request | registers an agent, starts nothing | `{ok:true, registration:{dispose()}}`; no result means no owner | `[pi-subagents 0.89.2 docs/extension-api.md:187-224]` |
| Legacy unversioned `prompt-template:subagent:request` | removed: `Legacy prompt-template direct delegation was removed; use a workflow script through the subagent tool or structured delegation.` | | `[pi-subagents 0.89.2 src/slash/prompt-template-bridge.js:180-202]` |
| `subagent:slash:request` | the bridge of pi-subagents' own slash commands | | `[pi-subagents 0.89.2 src/extension/index.js:672-676]`, `src/shared/types.js:122-126` |

Delegation and RPC both run only while pi-subagents holds a session context (`state.lastUiContext`, set at `session_start` and on a `subagent` tool result with a UI): with none, delegation answers `unavailable_context` (`No active extension context for delegated subagent execution.`) and RPC answers `no_active_session` `[pi-subagents 0.89.2 src/slash/prompt-template-bridge.js:239-258]`, `[pi-subagents 0.89.2 src/extension/rpc.js:592-597]`, `[pi-subagents 0.89.2 src/extension/index.js:677-694,920-930]`. The docs ask a caller to "Emit requests from a supported event callback or queued application step, not by recursively invoking the `subagent` tool inside another tool's `tool_call` hook" `[pi-subagents 0.89.2 docs/extension-api.md]` (structured delegation section).

The delegation's child is told `Task: <task>` as its first user message (no preamble for `context: "fresh"`; `"fork"` wraps the task with a fork preamble and gives the child the parent's conversation) `[pi-probe]` q1, `[pi-subagents 0.89.2 src/shared/types.js:153-161]`. pi-subagents' `context: "fork"` is the parent conversation; Claude Code's skill fork is a fresh child (section 1), so the match is `"fresh"`.

### Where the child runs

- Foreground (delegation): in Pi's own process, a new session whose resource loader has `noExtensions: !launch.ambientExtensions`, and `ambientExtensions` is true only for the runner host, so the foreground child loads no ambient extension, this one included `[pi-subagents 0.89.2 src/runs/shared/child-session.js:455-475]`, `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:206-230]`. The q1 child ran in the main pid and used the main process's faux provider `[pi-probe]` q1.
- Background (RPC spawn): a runner process (`subagent-runner.js` sets `PI_SUBAGENT_CHILD=1`) whose child session loads the ambient extensions; the q3 child session loaded the probe extension with `PI_SUBAGENT_CHILD=1`, and its `input` event carried `Task: [child-task] Do the background fork body.` with `source: "interactive"` `[pi-subagents 0.89.2 src/runs/background/subagent-runner.js:92]`, `[pi-probe]` q3.
- In a process with `PI_SUBAGENT_CHILD=1`, pi-subagents' entry point returns at once: no delegation bridge, no RPC bridge `[pi-subagents 0.89.2 src/extension/index.js:216-219]`. A fan-out-authorized child gets a reduced `subagent` tool from `fanout-child.js`, which registers no delegation or RPC listener `[pi-subagents 0.89.2 src/extension/fanout-child.js:194-229]`.

### What comes back

- Delegation: the q1/q2 response was `status: "completed"`, `result: {kind:"text", text:"child final text"}`, with `runId`, `agent`, `model`, `exitCode`, `launchContractDigest`, `usage` `[pi-probe]` q1.
- RPC spawn reply `data.text`: `Run fan-out: 1/64 used, 63 remaining\nAsync: delegate [<id>]\n\nDetached. Return control now: native completion wakes you, so do not sleep, poll, or call bg_wait for it.\nOne-shot check: subagent({ action: "status", id: "..." }).\nMission: <id> (active)` `[pi-probe]` q3.
- Background end: a custom message `customType: "subagent-notify"`, sent with `pi.sendMessage(..., { triggerTurn })`. Its content begins `Background task completed: **<agent>**`, then the agent name and its last text, the async directory, the session file, and `Parent action: Read the saved results above and resume the already-authorized parent task, or report completion. If approval is required, explicitly ask the user. Do not silently yield, rerun completed work, or infer new authorization.` `[pi-subagents 0.89.2 src/runs/background/notify.js:215-240,469-490]`, `[pi-subagents 0.89.2 src/shared/parent-wake.js:3]`, `[pi-probe]` q3. In q3 it started a main turn by itself; the model saw it as a user-role message wrapped in `<pi_subagents_notice type="subagent-notify" origin="automated message from the pi-subagents extension, not typed by the user">` `[pi-probe]` q3. `details.runs[]` carries `runId`, `agent`, `status` for matching `[pi-subagents 0.89.2 docs/extension-api.md]` ("Host session lifetime and completion wakes").
- After the user stops the parent turn, notices are only appended, with `Parent action: The user stopped the parent turn. Report these results at the user's next prompt and do not resume the stopped task unless asked.` `[pi-subagents 0.89.2 src/runs/background/notify.js:469]`.
- Timeouts: foreground and single async runs use config `timeoutMs`, else 30 minutes `[pi-subagents 0.89.2 src/extension/schemas.js:222]`.

### Phase 4 hooks for these children

- The main-session lifecycle follows only calls of the `subagent` tool (`toolName === SUBAGENT_TOOL_NAME`) `[repo bridges/hooks/subagent-lifecycle.ts:328-341,720-728]`. A delegation request is no tool call, so today a foreground fork child gets no `SubagentStart` or `SubagentStop`.
- A background child loads this extension, and HEVT-05/HEVT-06 run its own `SubagentStart` and `SubagentStop` there with pi-subagents' agent name (`[repo bridges/hooks/subagent-start.ts:36-38,79-109]`). Whether that fires for an RPC-spawned child was not run with the real extension (see Not verified).

### pi-subagents' own depth limit

- `DEFAULT_SUBAGENT_MAX_DEPTH = 2` `[pi-subagents 0.89.2 src/shared/types.js:130]`. The top-level parent reads `PI_SUBAGENT_MAX_DEPTH`, then config `maxSubagentDepth`, then the default; a child takes its limit from its runtime config; an agent's own `maxSubagentDepth` can only lower it (`Math.min`) `[pi-subagents 0.89.2 src/shared/types.js:172-200]`.
- Count: the top-level parent is depth 0; each child is its launcher's depth + 1; a call is blocked when `depth >= maxDepth` `[pi-subagents 0.89.2 src/shared/types.js:183-200]`.
- Text: `Nested subagent call blocked (depth=<d>, max=<m>). You are running at the maximum subagent nesting depth. Complete your current task directly without delegating to further subagents.` (`isError`) `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7248-7261]`; for resume, `Nested subagent resume blocked (depth=<d>, max=<m>). Complete the follow-up directly instead.` (`:1515`, `:1692`).
- A per-run fan-out budget, default 64 (`DEFAULT_MAX_SUBAGENT_SPAWNS_PER_RUN`), and an optional per-session limit (`PI_SUBAGENT_MAX_SPAWNS_PER_SESSION`, config) `[pi-subagents 0.89.2 src/shared/types.js:201-212]`; the q3 reply showed `1/64` `[pi-probe]` q3.
- Delegation from the main session runs at depth 0 through the same executor (`executeDelegated` calls `execute`, which runs `checkSubagentDepth`) `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:8002-8022]`.

### Agents it ships

From the frontmatter of `<pi-subagents>/agents/*.md`:

| Agent | Tools | Notes |
|---|---|---|
| `delegate` | `read, grep, find, ls, bash, edit, write, contact_supervisor` | "inherits the parent model with no default reads", `systemPromptMode: append` |
| `scout` | `read, grep, find, ls, bash, write, contact_supervisor` | "Fast codebase recon", `thinking: low` |
| `worker` | `read, grep, find, ls, bash, edit, write, contact_supervisor` | implementation, `thinking: high`, `defaultContext: fresh` |
| `reviewer` | `read, grep, find, ls, watchdog_diff, contact_supervisor` | review, `thinking: high` |
| `oracle` | `read, grep, find, ls, bash` | decision consistency, `defaultContext: fork` |
| `researcher` | `read, write, web_search, fetch_content, get_search_content, source_check` | web research |
| `evidence-auditor` | `read, web_search, fetch_content, get_search_content, source_check` | evidence review |
| `claude-code`, `claude-code-writer`, `codex-exec`, `codex-exec-writer`, `cursor-agent`, `cursor-agent-writer` | (external CLIs) | run another CLI |

None is read-only with `bash` and without `write` the way Claude Code's Explore and Plan are (`Bash`, `Read`, no `Write`/`Edit`, section 1). The closest to `general-purpose` is `delegate` (all file tools, the parent's model).

## 6. Pi 1.9.1

- `input` result is `continue`, `transform` (`text`, `images`), or `handled` `[Pi 1.9.1 core/extensions/types.d.ts:951-959]`. `prompt()` awaits the handlers (`_runInputHandlers`) inside its preflight, and `handled` ends the prompt with no model run `[Pi 1.9.1 core/agent-session.js:1688-1700,1728-1760]`.
- Waiting: an `input` handler may await a child for its whole run. `-p` waited for it and then exited; RPC mode answered the `prompt` command only after the handler returned `[pi-probe]` q1, q2.
- While the handler waits, the session is not streaming. The interactive main loop awaits `session.prompt()` before it takes the next input, so a second typed line waits until the fork ends `[Pi 1.9.1 modes/interactive/interactive-mode.js:1015-1025]`. Escape acts only while streaming, on bash, or in bash mode; otherwise it starts the double-Escape action, whose tree navigation refuses during a preflight (`Wait for the current response to finish before navigating the session tree.`) `[Pi 1.9.1 modes/interactive/interactive-mode.js:2594-2625]`, `[Pi 1.9.1 core/agent-session.js:3418-3420]`. So Pi gives the user no way to stop a foreground fork from the keyboard; the extension would have to offer one.
- Putting the result in the session: `pi.sendMessage({customType, content, display, details}, {triggerTurn?, deliverAs?: "steer" | "followUp" | "nextTurn"})`, `pi.sendUserMessage(content, {deliverAs?})` (always starts a turn), `pi.appendEntry(customType, data)` (not sent to the model) `[Pi 1.9.1 core/extensions/types.d.ts:1311-1326]`.
  - `sendMessage` with no `triggerTurn` while idle: in RPC mode Pi emitted `message_start`/`message_end` with `role: "custom"`, wrote a `custom_message` entry (`display: true`), and the next model call carried it as a user-role message `[pi-probe]` q2.
  - In `-p`, the same message printed nothing, and because no assistant message followed, Pi wrote no session file: `--continue` then started an empty session `[pi-probe]` q1. A `-p` fork's result shows only if the extension starts a turn or prints it another way.
  - The typed line of a `handled` input is not recorded in the session `[pi-probe]` q2. Claude Code records the typed line and the stdout (section 2).
- `registerMessageRenderer(customType, renderer)` draws a custom message in the TUI `[Pi 1.9.1 core/extensions/types.d.ts:1300]`.

## 7. This codebase (commit `13982c90`)

### Start points

| Start | Where it would branch | Evidence |
|---|---|---|
| Typed skill (`/skill:<name>` or a plugin alias) | the `input` handler of `registerSkillAliases`, which calls `invokeBridgedSkill` and maps its outcome to `transform` or `handled` (`inputResult`) | `[repo edge/skill-aliases.ts:119-137,157,215-253]`, `[repo orchestrators/skill-invocation.ts:265]` |
| Typed command | the `input` handler of `registerCommandInvocation` | `[repo edge/command-invocation.ts:80-95,123]`, `[repo orchestrators/command-invocation.ts:320,338]` |
| `run_plugin_command` | the tool registered at the first `before_agent_start` | `[repo edge/command-tool.ts:103-161]` |
| Model reads a staged `SKILL.md` | the `tool_result` handler of `registerSkillReadFill` | `[repo edge/skill-read.ts:50-82]`, `[repo orchestrators/skill-invocation.ts:389]` |

`input` events with `source: "extension"` pass through the alias handler unchanged `[repo edge/skill-aliases.ts:215-218]`. A background runner child's first input (`Task: ...`, `source: "interactive"`) starts with `Task:`, so it matches no alias `[pi-probe]` q3.

### Agent names

A bridged agent's file is `pi-claude-marketplace-<plugin>-<agent>` (`generatedAgentName`), and its frontmatter `name` is `<plugin>:<agent>` (`declaredAgentName`), which pi-subagents reads as the agent's `localName` `[repo domain/name.ts:586-656]`, `[repo bridges/agents/convert.ts:994]`. So `agent: probeplug:pagent` names a pi-subagents agent as written. Claude Code's project agents in `.claude/agents/` are not bridged.

### Install warning today

`UNHONORED_FIELDS` lists `disallowed-tools`, `model`, `effort`, `agent`, `context`, `background`, `hooks`, `paths`, and `droppedInvocationFieldsWarning` returns `[<source name>] dropped fields: <fields>` `[repo domain/invocation-frontmatter.ts:7-41]`. Phase 5 is changing this list in the working tree now.

### Fields that reach a child

- pi-subagents is detected by a tool named `subagent` (`softDepStatus`, RH-3) `[repo platform/pi-api.ts:237-242]`. In a fan-out-authorized background child the reduced `subagent` tool exists while no delegation or RPC listener does (section 5), so this check reads "loaded" where a fork cannot start.
- `PI_SUBAGENT_CHILD` is read by `isSubagentChild` `[repo platform/subagent-child.ts:20-29]`.
- Phase 5 (R11 of `.planning/phases/05-skill-effort-and-tool-limits/05-CONTEXT.md:97-115`) carries tool limits to a background child through `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, which the runner copies from Pi's environment; a foreground child loads no extension (SAGAP-01), and effort does not reach a child (SKEFFCHILD-01). The variable is not at `13982c90`.
- The delegation request has `model` and `thinking`; RPC spawn has `model` with a `:<level>` suffix for thinking `[pi-subagents 0.89.2 src/api/delegation.d.ts:28-29]`, `[pi-subagents 0.89.2 src/extension/schemas.js:251]`. Neither takes a tool list or a deny list; `toolBudget.block` blocks tools by name once a budget runs out `[pi-subagents 0.89.2 src/api/delegation.d.ts:7-11]`.

## Decision inputs

### (a) How a typed fork starts

- Options: A. background by default through RPC `spawn`, `background: false` through delegation (Claude Code's split); B. always foreground through delegation; C. always background.
- Claude Code: A interactive, always foreground in `-p` (section 2).
- Pi/pi-subagents: delegation is foreground only, RPC spawn is background only (section 5); an `input` handler can await a delegation in every mode (q1, q2); RPC spawn returns at once and the result wakes the main session (q3). In `-p`, Pi exits as soon as the prompt returns, so a background fork's notice would reach no one.
- Recommendation: A, with `-p` (and json) forced to the foreground as Claude Code does. Pi does not tell an extension which mode it runs in through `ctx`; `ctx.hasUI` was `false` in `-p` and `true` in RPC (q1, q2), which may serve as the test (to confirm in discuss).

### (b) How the result returns

- Options: A. foreground: `sendMessage` a custom message whose content holds the typed line and the child's text, no turn (Claude Code's local-command stdout); B. foreground: `transform` into a user message that holds the result, which starts a model turn Claude Code does not have; C. background: rely on pi-subagents' `subagent-notify` wake.
- Claude Code: foreground shows the text and starts no turn; background starts a turn with a `<task-notification>` (section 2).
- Pi: A shows in RPC and the TUI and reaches the next model call as user-role context, but prints nothing in `-p` and is lost there if no turn follows (q1, q2). C is what q3 showed: a turn starts by itself, with pi-subagents' own wording, which asks the model to resume the parent task.
- Recommendation: A for the foreground, with a renderer (`registerMessageRenderer`), and in `-p` also the printed text through the extension's output path (to confirm: the `-p` output channel rules of IL-2). C for the background: pi-subagents' notice is the only wake there is, and its wording differs from Claude Code's (a Pi capability gap to record).

### (c) Built-in agent names

- Options: A. map `general-purpose` to `delegate`, `Explore` and `Plan` to `scout`; B. register runtime agents (`pi-subagents:runtime-agent-register:v1`) named for the three built-ins, with read-only tool lists (`read, grep, find, ls, bash`) for Explore and Plan and short prompts written for this project; C. pass the name through and fail when pi-subagents has no such agent.
- Claude Code: three built-ins with their own prompts and tool sets; an unknown or unprefixed name falls back to `general-purpose` silently (section 1).
- pi-subagents: no read-only agent with `bash` ships; `scout` has `write` (section 5). Runtime agents are process-local and need a re-registration at each `session_start`; the parent resolves the system prompt before an async launch (`async-execution.js:942,1083`), so a background run should get it (not probed).
- Recommendation: B for `Explore` and `Plan` (tools match Claude Code; Claude Code's prompts are not copied), A's `delegate` for `general-purpose` and for any unknown name, with a debug line like Claude Code's. If the discuss prefers no runtime agents, A, with the `write` tool of `scout` recorded as a divergence.

### (d) A fork the model starts

- Options: A. `run_plugin_command` and the `SKILL.md` read start a foreground delegation and return its text (Claude Code's `completed (forked execution)` result); B. they tell the model to call the `subagent` tool itself; C. they run the body inline with a notice.
- Claude Code: the `Skill` tool forks, foreground in `-p`, background interactive (section 2).
- pi-subagents: awaiting a delegation from a tool's `execute` or a `tool_result` handler was not tried; the docs ask callers not to start the `subagent` tool inside a `tool_call` hook (section 5). Phase 4 already turns a model's `subagent` call into `Agent` for hooks.
- Recommendation: A for `run_plugin_command` (a tool's `execute` is an ordinary async step, and the tool's abort signal can send `prompt-template:subagent:cancel`); for the `SKILL.md` read, A in the `tool_result` handler if a spike shows it works, else C. Background launches from the model (Claude Code's interactive default) need RPC spawn and add a second, later notice; leave them to discuss.

### (e) Without pi-subagents

- Options: A. probe with RPC `ping` (`subagents:rpc:v1:request`, reply on `:reply:<id>`) before each fork, and run inline with a notice when no reply comes; B. trust `softDepStatus` (`subagent` tool present).
- Evidence: in a child with `PI_SUBAGENT_CHILD=1` no listener answers, but a fan-out child can still have a `subagent` tool (section 5).
- Recommendation: A. The notice FMRUN-04 asks for is then also the answer in a background child.

### (f) Depth limit and marker (HTYP-08)

- Options: A. this extension's forks only from a session without `PI_SUBAGENT_CHILD=1`, which with (e) already stops any chain at one level; B. an own counter in an environment variable that the runner copies, with its own limit and text; C. rely on pi-subagents' limit.
- Claude Code: forked skills are not counted and have no limit; only the same skill inside its own fork is refused (section 4). `Agent` stops at three layers.
- pi-subagents: a foreground child loads no extension, so it cannot start a fork through this extension at all; a background child loads it, but pi-subagents is inert there, so delegation and RPC have no listener (section 5). Its own limit (2) counts only `subagent` tool calls.
- Recommendation: A plus Claude Code's same-skill refusal, with `PI_SUBAGENT_CHILD` as the marker (D-MB-12 already reads it). The chain cannot pass one level in Pi today, so a separate counter adds nothing until Phase 13 starts children from hooks; Phase 13 can add B if it needs depth beyond one. This is stricter than Claude Code: a fork inside a fork runs inline with a notice (Pi capability gap).

### (g) Fields passed on

- `model` and `effort`: Claude Code gives the skill's values precedence over the agent's (section 1). The delegation request carries `model` and `thinking`, RPC spawn `model` with a `:<level>` suffix; pass them on (effort mapped through the Phase 5 table).
- `disallowed-tools`: Claude Code enforces it in the fork. A background child reads `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` (Phase 5 R11); the variable is process-wide, so two concurrent background forks with different limits would race unless it is set only around each spawn call. A foreground child loads no extension, so no limit reaches it (SAGAP-01).
- `allowed-tools`: Claude Code does not narrow the agent's tools with it; pass nothing.
- Arguments and variables: fill the body as for an inline skill, with `${CLAUDE_SESSION_ID}` the main session's id, and send it as the task; prefix `Base directory for this skill: <dir>` and a blank line for a skill, not for a command.
- The install warning stops for `context`, `agent`, and `background` when pi-subagents is the target, keeping the others Phase 5 still drops.

### (h) Hooks

- Claude Code runs `UserPromptExpansion`, `UserPromptSubmit`, `SubagentStart`/`SubagentStop` (agent type as resolved, `general-purpose` after a fallback), and `Stop` with the fork's result for a typed foreground fork; no `Stop` at a background launch (section 3).
- Pi today: no `SubagentStart`/`SubagentStop` for a delegation child (section 5).
- Recommendation: run `SubagentStart` and `SubagentStop` from the main session around a foreground delegation, with the resolved agent type; leave the background child's own lane (HEVT-05/06) as it is, after a check that it fires for an RPC-spawned child.

## Not verified

- `CLAUDE.md` in a fork child: no request carried it in the sandbox, the main session's included.
- Escape on an interactive background fork, and Escape on an interactive foreground fork.
- `background` values other than `false`, `"false"`, `no`.
- What turns on `forked_skill_depth_cap`.
- The interactive runs used permission mode `auto`; its safety classifier's requests failed against the stub, and background notifications carried a note that the classifier was unavailable. The probe does not show whether this changed anything else.
- Whether a runtime agent registered by an extension runs in a background (RPC) launch; source says the parent resolves its prompt.
- Whether a delegation can be awaited from a tool's `execute` or a `tool_result` handler; only the `input` handler was probed.
- Whether this extension's HEVT-05/06 lane runs `SubagentStart`/`SubagentStop` in an RPC-spawned child; the probe loaded only the probe extension there.
- What the TUI shows while an `input` handler awaits a foreground delegation; the interactive Pi screen was not driven.
- Whether `ctx.hasUI` tells `-p` from the TUI reliably (it was `false` in `-p` and `true` in RPC).
- pi-subagents' agent name rules for a runtime agent named `Explore` or `Plan` (case, collisions with a user's own agents).
