# Phase 5: Skill Effort and Tool Limits - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.347 (the installed CLI; the downloaded changelog already lists 2.1.348), Pi `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-agent-core` (the installed packages), pi-mcp-adapter 7.0.1 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-mcp-adapter`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/skills.md`, `commands.md`, `model-config.md`, `hooks.md`, `env-vars.md`, `sub-agents.md`, `glossary.md`, `changelog.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.347 binary (`strings -n 6 <claude-binary>`). The binary holds compiled bytecode, so no code is quoted.
- `[probe]`: a sandboxed run of the 2.1.347 binary, the setup of the 04 probe: `unshare -rnm` (loopback only, and a namespace-local tmpfs over the operator's home, so the probe could not read `~/.claude` or `~/.pi`), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR` in a temp tree, `ANTHROPIC_BASE_URL` pointed at a local stub (`http://127.0.0.1:<port>`) that logs every request whole and answers from a per-run script (a tool call, a text, an HTTP 400 for the first N uses of a step, a delay, or a large `input_tokens` usage), and a dummy `ANTHROPIC_API_KEY`. The binary ran as `claude -p --input-format stream-json --output-format stream-json --verbose --model claude-opus-5-5 --settings <tmp>/settings.json --plugin-dir <tmp>/plugin --debug-file <tmp>/debug.log`, driven by a script that sends user messages, waits for each `result`, and can send an `interrupt` control request, a control request that changes a setting, or kill the process. The settings allowed `Bash`, `Read`, `Glob`, `Grep`, `Write`, `Edit`, `Skill`, and the probe MCP server, and held `command` hooks on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `StopFailure`, `SubagentStop`, `SessionStart`, and `PreCompact` that log `$CLAUDE_EFFORT` and their stdin. The fixture plugin `probeplug` held skills whose bodies print `Effort is ${CLAUDE_EFFORT}`, one legacy command (`commands/cmdeff.md`, `effort: max`, `disallowed-tools: Read`), and a stdio MCP server `probesrv` with the tools `ping` and `pong`. Session effort was the model's default, `medium`. Runs c1 to c20 (c10b, c11b, c11c, c13b are variants). No request left the machine, and no model request reached any account.
- `[pi-probe]`: a sandboxed run of Pi 1.9.1 (`unshare -rnm`, tmpfs over `~/.pi` and `~/.claude`, `env -i`, a temp `HOME` and `PI_CODING_AGENT_DIR`), as `pi -p --offline --no-extensions --no-skills --no-context-files -e <tmp>/probe-ext.ts --model faux/faux-r`, once with `--thinking medium` and the prompt `/fx`, then with `--continue` and a plain prompt. The probe extension registers Pi's faux provider the way `features/lib/scripted-model/extension.ts` does (a player that takes the next scripted step), with one model marked as reasoning, logs each model call's `reasoning` option and the tools the transcript declares, and calls `setThinkingLevel`, `setActiveTools`, and `appendEntry` in `input`, `setThinkingLevel` and `setActiveTools` in `tool_result`, and blocks two tools in `tool_call`. It is a smaller extension than the cucumber scripted model because the probe had to read the request's reasoning option, which that model does not log. Runs p1 and p2.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/` (or `pi-agent-core`, `pi-ai`, as named) this session.
- `[pi-mcp-adapter 7.0.1 <file>:<lines>]`: read in the optional-peers copy this session.
- `[repo <file>:<lines>]`: read with `git show HEAD:<path>` this session (commit `e5e70ae6`). `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/` or `.planning/`.

Paths: `<tmp>` is a probe tree, `<config>` its `CLAUDE_CONFIG_DIR`, `<claude-binary>` the installed CLI.

## 1. `effort` (Claude Code)

### Values

| Frontmatter value | `output_config.effort` of the requests | `${CLAUDE_EFFORT}` in the body, `$CLAUDE_EFFORT` in Bash and hooks, hook `effort.level` | Evidence |
|---|---|---|---|
| `high`, `low`, `max` | the value | the value | `[probe]` c1, c2, c3 |
| `XHigh` | `xhigh` (case is ignored) | `xhigh` | `[probe]` c2 |
| `banana`, `auto` | the session level (`medium`) | `medium` | `[probe]` c2 |
| `42` (an integer) | no `output_config` key at all | `high` | `[probe]` c2 |
| `med` | `medium`, also in a session whose level was `low` (`effortLevel: "low"` in `--settings`) | `medium` | `[probe]` c19, c20 |
| `minimal` | the session level | the session level, with the invalid-value debug line | `[probe]` c19 |

An invalid value is ignored, with one line in the debug log only, never in the session: `Plugin command probeplug:effbad has invalid effort 'banana'. Valid options: low, medium, high, xhigh, max or an integer` `[probe]` c2. The binary holds the same sentence in pieces (` has invalid effort '`, `'. Valid options: `) `[binary-read]`. Its frontmatter schema text reads "Thinking effort for the model: `low`, `medium`, `high`, `max`, or an integer." `[binary-read]`. The docs list the options `low`, `medium`, `high`, `xhigh`, `max` `[docs]` skills.md:431.

### Duration

The docs: "for the rest of the current turn. Overrides the session effort level, but not `CLAUDE_CODE_EFFORT_LEVEL`" `[docs]` skills.md:431; "A skill's effort applies until the end of the turn it runs in, or for the forked subagent's run" `[docs]` model-config.md:805-807. A turn is "one response from Claude, from your message until Claude finishes" `[docs]` glossary.md:439-441. The binary's schema text for `disallowed-tools` says "Cleared when the user sends the next message." `[binary-read]`.

| Start | First request at the skill's level | Last request at the skill's level | Evidence |
|---|---|---|---|
| Typed skill (`/probeplug:effhigh go`) | the turn's first request | the turn's last request | `[probe]` c1 |
| The model's `Skill` tool call | the request after the `Skill` tool result | the turn's last request | `[probe]` c3, c8 |
| Typed legacy command (`commands/cmdeff.md`) | the turn's first request | the turn's last request | `[probe]` c4 |
| The model's `Skill` call of that command | the request after the tool result | the turn's last request | `[probe]` c4 |

The next user message runs at the session level again in every case `[probe]` c1, c3, c4, c8.

What follows the skill's level during the turn: every request's `output_config.effort`, `$CLAUDE_EFFORT` in Bash (`echo E=$CLAUDE_EFFORT` printed `E=high`), `${CLAUDE_EFFORT}` in the skill body, and `effort.level` and `CLAUDE_EFFORT` of `PreToolUse`, `PostToolUse`, and `Stop` hooks `[probe]` c1, and of `StopFailure` `[probe]` c11c. `UserPromptSubmit` and `SessionStart` input carries no `effort` key, and their `CLAUDE_EFFORT` is unset `[probe]` c1, c2.

### Nesting, subagents, fork

- Nested: typed `/effhigh`, then the model's `Skill` call of `efflow` in the same turn: the requests after the `Skill` result run at `low` until the turn ends, and the next turn runs at `medium` `[probe]` c8. The last skill wins; nothing restores `high` inside the turn, because a skill has no end inside a turn.
- An `Agent` child started in a turn whose skill set `effort: low`, foreground or background, ran at `low` `[probe]` c7, as the docs say for a subagent without its own effort: it inherits "a level set only for the current turn, such as a skill's effort" `[docs]` sub-agents.md:433-441. A background child that outlived the turn kept `low`; the main session's next turn ran at `medium` `[probe]` c7.
- `context: fork` (`forkeff`, `effort: high`): the child ran at `high`; the main session stayed at `medium`, and its next turn's Bash printed `E=medium` `[probe]` c9. A typed fork skill sent no main-session request: the child's last text came back as `<local-command-stdout>fork done</local-command-stdout>` in the next turn's history `[probe]` c9.

### Session level, environment, and model

- A session-level change during a skill's turn (a control request setting `effortLevel: "low"` while the skill's `high` turn ran a tool): the rest of the turn stayed `high`; the next turn ran at the new session level `low`, not at the old `medium` `[probe]` c14.
- `CLAUDE_CODE_EFFORT_LEVEL=low` with a `high` skill: every surface read `low`, the body's `${CLAUDE_EFFORT}` included `[probe]` c16, as the docs say `[docs]` skills.md:431, model-config.md:805-807.
- A model that lacks the level: "the highest supported level at or below the one you set" `[docs]` model-config.md:692-700. On `claude-opus-4-6`, `xhigh` became `high` on every surface, the body included, and `max` stayed `max` `[probe]` c17.
- A model with no effort support (`claude-haiku-4-5`): the requests carried no `output_config` and a `thinking` budget the skill did not change; `$CLAUDE_EFFORT` was unset in Bash and hooks, and hooks had no `effort`; the body's `${CLAUDE_EFFORT}` still read `high` `[probe]` c18. The docs: `CLAUDE_EFFORT` "is only set when the model supports effort" `[docs]` env-vars.md:484.

## 2. `disallowed-tools` (Claude Code)

The docs: "Tools whose calls Claude Code denies while this skill is active ... Accepts a space- or comma-separated string, or a YAML list. Without `context: fork`, the restriction applies to calls Claude makes after you or Claude invoke the skill, for the rest of that turn" and it "can't block `EndConversation`" `[docs]` skills.md:429. Added in 2.1.152 ("remove tools from the model while the skill is active") `[docs]` changelog.md:11339. The binary's schema text: "Tools removed from the model while this file is active. Comma-separated string or YAML list. Cleared when the user sends the next message." `[binary-read]`.

### Forms (typed skill, then calls in the same turn)

| `disallowed-tools` | Call | Result | Evidence |
|---|---|---|---|
| `Bash` | `Bash` | refused | `[probe]` c5 |
| YAML list `Read`, `Bash(echo *)` | `echo hi` / `pwd` / `Read` | refused / ran / refused | `[probe]` c6 |
| `Bash(rm *), Write` | `echo` / `rm -f nofile` / `Write` | ran / refused / refused | `[probe]` c6 |
| `NoSuchTool,Bash` | `Bash` | refused; the unknown name is ignored with no message | `[probe]` c6 |
| `bash` (lower case) | `Bash` | ran: names are case-sensitive | `[probe]` c6 |
| `Agent Task` | `Agent` | refused | `[probe]` c6 |
| `mcp__probesrv__*`, `mcp__probesrv`, `mcp__probesrv__ping` | `mcp__probesrv__ping` | no such tool | `[probe]` c6 |
| `mcp__probesrv__ping` | `mcp__probesrv__pong` | ran (`pong ok`) | `[probe]` c6 |
| `Bash` with `allowed-tools: Bash` in the same skill | `Bash` | refused | `[probe]` c19 |
| `"Bash(git push, Write"`, a string whose parenthesis is not closed | `Write` / `echo hi` / `git push` | ran / ran / ran: the value is one entry that limits nothing | `[probe]` c21 (2.1.348, 2026-12-17) |
| YAML list `Bash(git push`, `Write` | `Write` / `echo hi` / `git push` | refused / ran / ran: each item is its own entry, and the unclosed one limits nothing | `[probe]` c21 (2.1.348, 2026-12-17) |

The binary's text for a skill's `allowed-tools` says "`--disallowedTools`, skill `disallowed-tools`, and other deny and ask rules from the command line or the current session still apply." `[binary-read]`.

### What the model sees

- A built-in tool stays in the request's tool list. Its call gets the tool result `Permission to use Bash has been denied.` (`is_error`), or with a specifier `Permission to use Bash with command rm -f nofile has been denied.` `[probe]` c5, c6. `PreToolUse` fires for the call; neither `PostToolUse` nor `PostToolUseFailure` does. The debug log says `Bash tool permission denied` `[probe]` c6. A `permission_denied` system message appears in the stream `[probe]` c12.
- An MCP tool (deferred in this session, so not in the tool list) behaves as absent: `<tool_use_error>Error: No such tool available: mcp__probesrv__ping</tool_use_error>`, and no `PreToolUse` fires. With no deny, the same direct calls ran (`ping ok`, `pong ok`), so the difference comes from the deny `[probe]` c6.
- In an `Agent` child started during the skill's turn (foreground and background), the denied tool is removed from the child's tool list, and a call gets `<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session, in subagents as well as here.</tool_use_error>` `[probe]` c7.
- In a `context: fork` child, the denied tool stays in the child's list and the call gets `Permission to use Bash has been denied.`; the main session can still call it `[probe]` c9.

### Duration and nesting

- Same as `effort`: from the first request of a typed skill's turn, or from the request after a `Skill` result, to the end of the turn. The next user message can call the tool again `[probe]` c3, c5, c8.
- Nested: typed `/denybash` (deny `Bash`), then the model's `Skill` call of `denyreadfx` (deny `Write`, effort `low`): both `Bash` and `Write` were refused after the inner skill, at `low`. The denials add up; the next turn ran both `[probe]` c8.
- A legacy command's `disallowed-tools: Read` refused `Read`, typed and through the `Skill` tool `[probe]` c4.

## 3. How a turn ends (Claude Code)

| End | The skill's effort and denial after it | Evidence |
|---|---|---|
| Finished | gone at the next user message | `[probe]` c1, c3, c5 |
| A user message sent during the turn | the message joins the running turn ("The user sent a new message while you were working ... within the running turn"), and the skill's settings stay (`E=low` after it, and `Write` still refused); `UserPromptSubmit` fires for it mid-turn; the next message after the turn runs at `medium` | `[probe]` c10b |
| Escape (`interrupt` during a tool run) | the tool result says the user stopped it; the next message runs at `medium` and `Write` (denied by the skill) runs; no `Stop` or `StopFailure` hook fired for the stopped turn | `[probe]` c10 |
| A `Stop` hook blocks (exit 2) | the continuation is the same turn: still `low`, and `Write` still refused; `Stop` fires again with `stop_hook_active: true`; the next message runs at `medium` | `[probe]` c12 |
| An HTTP 400 once | retried once in the same request ("HTTP 400 or 422 that no handler took; sending the same request once more"); the turn went on at the skill's level | `[probe]` c11 |
| HTTP 400 twice | after the replay, Claude Code sent the request again with optional API features off ("Optional API features are off after a refused request. /clear turns them back on.") and the turn went on at `low` | `[probe]` c11b |
| A failed turn (HTTP 400 four times) | the result was `API Error: 400 probe stub error`; `StopFailure` fired with `effort.level` `low`; the next message ran at `medium` | `[probe]` c11c |
| Auto-compaction during the turn (a tool call reporting 995,000 input tokens) | `PreCompact` (`trigger: auto`) and the compaction request ran at `low`; after it, the same turn stayed at `low` and `Write` was still refused; a system message listed the skill as invoked "EARLIER in this session ... not on the current turn" | `[probe]` c15 |
| Process killed during the turn, then `--resume` | the resumed session's next message ran at `medium` (`E=medium`) and `Write`, which the skill denied, ran; the cut tool call came back as "[Tool call interrupted: the session ended before this call's result was recorded ...]" followed by an assistant "No response requested." | `[probe]` c13, c13b |
| `/clear`, a session switch | not probed; each starts a new conversation, and the state is per turn | |

## 4. Pi 1.9.1

### The thinking level

- `setThinkingLevel(level)` sets the level at once: `getThinkingLevel()` (and so `ctx.thinkingLevel`) returns it in the same handler `[pi-probe]` p1. The model call uses it from the next model call, also in the middle of a run: set in `input`, every call of the run used `high`; set in a `tool_result` handler, the next call used `low` `[pi-probe]` p1, p2. Pi reads `agent.state.thinkingLevel` before each later turn (`prepareNextTurn`) `[Pi 1.9.1 dist/core/agent-session.js:607-640]` `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:84-160]`.
- It clamps to the model: a non-reasoning model gives `off`; an unsupported level goes to the nearest supported level above it first, then below `[Pi 1.9.1 pi-ai/dist/models.js:717-747]` `[Pi 1.9.1 dist/core/agent-session.js:2261-2281, 2323]`. Claude Code goes to the highest level at or below (section 1).
- When the level changes, Pi appends a `thinking_level_change` session entry and emits `thinking_level_select` to extensions; it writes the user's settings only with `persist`, which the extension API does not pass `[Pi 1.9.1 dist/core/agent-session.js:2261-2281, 2964]`.
- A resumed session takes the level of the last `thinking_level_change` entry on its branch `[Pi 1.9.1 dist/core/session-manager.js:146-160]` `[Pi 1.9.1 dist/core/sdk.js:121-143]`. In p2 the first process set `high` in `input` and ended without a restore; `pi --continue` started at `high` with no `--thinking` flag `[pi-probe]` p2. So a crash in a skill's run resumes at the skill's level unless the extension heals it.
- `session_start` of `pi -p --continue` had reason `startup`, not `resume` `[pi-probe]` p2.

### The active tools

- `setActiveTools(names)` changes the tools declared to the model from the next model call: after removing `bash` in `input`, the run's calls declared `read`, `edit`, `write`; after adding it back in `tool_result`, the next call could run `bash` `[pi-probe]` p1, p2. Pi records each change as a system message with `toolsAdded`/`toolsRemoved` in the transcript, and rebuilds the system prompt `[Pi 1.9.1 dist/core/agent-session.js:1204-1222, 1266-1313]`.
- A resumed session replays those system messages, including those before a compaction, and "Removed tools stay inactive" `[Pi 1.9.1 dist/core/agent-session.js:1485-1510]`; tree navigation does the same (line 3548). In p2 the resumed session still lacked `bash` `[pi-probe]` p2.
- A call of a tool that is not active fails with the tool result `Tool bash not found` `[pi-probe]` p2 `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:478-530]`.
- `codemode` and `deferred` tools stay callable through `ctx.executeTool` whether active or not; a `direct` tool only while active `[Pi 1.9.1 dist/core/agent-session.js:1244-1256]` `[Pi 1.9.1 dist/core/extensions/types.d.ts:410-421, 1341-1350]`. This extension registers plugin MCP servers with Pi's built-in MCP as `deferred`, or `direct` when `alwaysLoad` is set `[repo domain/mcp-builtin-translation.ts:86]`.

### Refusing a call

- `tool_call` returning `{ block: true, reason }` gives the model an error tool result whose text is the reason; with no reason the text is `Tool execution was blocked` `[pi-probe]` p2 `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:478-530, 640-645]`. The first blocking handler wins `[Pi 1.9.1 dist/core/extensions/runner.js:973-987]`.
- `tool_call` also fires for a nested call a tool makes through `ctx.executeTool`, with `parentToolCallId` `[Pi 1.9.1 dist/core/agent-session.js:398-418, 450-470]`.
- pi-mcp-adapter's proxy (`mcp` with `tool`) hands the call to the registered Pi tool through `ctx.executeTool` only when that tool is in `ctx.tools`; a tool "the host deactivated keeps today's proxy path", which runs inside the proxy and fires no nested `tool_call` `[pi-mcp-adapter 7.0.1 index.ts:965-1010]`. The adapter also activates a lazy direct tool itself after a successful `mcp({ tool })` call `[pi-mcp-adapter 7.0.1 index.ts:445-451]`. So under the adapter, removing an MCP tool from the active tools moves its proxied calls out of `tool_call`'s sight.

### Run boundaries

- One run is `_startRun`: retries, compaction, `agent_before_settle` continuations, and queued follow-up messages continue inside it, and `agent_settled` fires once in its `finally`, for a finished, stopped, or failed run `[Pi 1.9.1 dist/core/agent-session.js:1521-1570, 1629-1663]`. `agent_settled` carries `aborted` `[Pi 1.9.1 dist/core/agent-session.js:754-762]` `[Pi 1.9.1 dist/core/extensions/types.d.ts:826-834]`. `agent_end` fires for each continuation `[Pi 1.9.1 dist/core/extensions/types.d.ts:773-780]`.
- If `_prepareRun` (which runs `before_agent_start`) throws, the run ends with no `agent_settled` `[Pi 1.9.1 dist/core/agent-session.js:1521-1535]`.
- `/reload` is refused while a run streams ("Wait for the current response to finish before reloading."), and keeps the active tools `[Pi 1.9.1 dist/core/agent-session.js:3150-3183]`. A session switch (`new`, `resume`, `fork`) aborts the run, waits for it to settle (`agent_settled` with `aborted: true`), then fires `session_shutdown` and builds a new runtime with a new extension runner `[Pi 1.9.1 dist/core/agent-session-runtime.js:121-131, 147-200]`.
- Compaction events: `session_before_compact` (reason `manual`, `threshold`, `overflow`, with `willRetry`) and `session_compact` `[Pi 1.9.1 dist/core/extensions/types.d.ts:615-668]`.

### Frontmatter Pi reads

Pi reads a skill's `name`, `description`, and `disable-model-invocation` `[Pi 1.9.1 dist/core/skills.js:231-262]`, and a prompt template's `description` `[Pi 1.9.1 dist/core/prompt-templates.js:125]`. It reads neither `effort` nor `disallowed-tools`.

## 5. This codebase

### Start points

| Start | Where | When the extension knows |
|---|---|---|
| Typed command (`/<plugin>:<command>`) | `pi.on("input")` in `registerCommandInvocation` `[repo edge/command-invocation.ts:80-140]` | before the run, in `input` |
| Typed skill (`/skill:<name>` and its aliases) | `pi.on("input")` in `registerSkillAliases` `[repo edge/skill-aliases.ts:157-253]` | before the run, in `input` |
| The model runs a command | `run_plugin_command`, registered at the first `before_agent_start` of a session when commands are listed; commands only `[repo edge/command-tool.ts:1-20, 103-161]` | in the tool's `execute`, mid-run |
| The model reads a skill file itself | `pi.on("tool_result")` of `read` on a staged `SKILL.md` (D-CF1-03) `[repo edge/skill-read.ts:41-82]` | at the read's result, mid-run |

Pi has no Skill tool, so the last row is the only signal for a skill the model starts. It arrives where Claude Code's `Skill` result arrives: the next model call is the first that can follow it, which is where Claude Code starts the skill's settings (section 1). A read of a skill file for another reason also counts.

### Effort readers

- `${CLAUDE_EFFORT}` is `claudeEffort(pi.getThinkingLevel())`: `CLAUDE_EFFORTS` is `["low", "medium", "high", "xhigh", "max"]`, `off` and `minimal` map to `low`, anything else to `high` `[repo domain/argument-substitution.ts:51-62, 291-293]`; each start point reads the level at expansion `[repo edge/command-invocation.ts:62]` `[repo edge/command-tool.ts:120]` `[repo edge/skill-aliases.ts:203]` `[repo edge/skill-read.ts:71]`.
- Hook `effort` reads `ctx.thinkingLevel` at each dispatch through `hookEffortLevel` (a Claude level or nothing) `[repo bridges/hooks/translation-context.ts:92-105]` `[repo domain/argument-substitution.ts:303-305]`.
- So a `setThinkingLevel` call is seen by both with no further change. `$CLAUDE_EFFORT` in the Bash tool stays a Pi gap (D-RG1-03).

### Install warning today

`UNHONORED_FIELDS` is `disallowed-tools`, `model`, `effort`, `agent`, `context`, `background`, `hooks`, `paths`, and `droppedInvocationFieldsWarning` prints `[<source name>] dropped fields: <fields>` in frontmatter key order `[repo domain/invocation-frontmatter.ts:7-41]`; its callers are `bridges/commands/staged-command.ts` and `bridges/skills/stage.ts`. Scenarios that show it: `features/skill/frontmatter.feature:29` (`[review] dropped fields: model, effort`), `:57` (`[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools`), `features/slash-command/frontmatter.feature:26` (`[deploy] dropped fields: model, effort`), `:57` (the same `audit` line) `[repo]`.

### Maps to lift or reuse

- `MODEL_MAP` `[repo bridges/agents/convert.ts:67-74]`; `THINKING_VALUES` (`off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`) `[repo bridges/agents/convert.ts:166-174]`; `mapEffort` trims, lower-cases, maps `med` to `medium`, and drops any other value with ``unknown effort value "<raw>" -- omitted from generated frontmatter`` `[repo bridges/agents/convert.ts:703-722]`. The agent map accepts `off` and `minimal`, which Claude Code rejects for a skill (section 1).
- Tool names: `TOOL_MAP` maps `Agent` and `Task` to `subagent` beside the built-ins `[repo bridges/agents/convert.ts:97-107]`; `splitToolList` splits on commas and whitespace outside parentheses `[repo bridges/agents/convert.ts:233-253]`; `CLAUDE_TO_PI_TOOL_NAMES` is `Bash: "bash"`, `PowerShell: "powershell"`, `Read: "read"`, `Edit: "edit"`, `Write: "write"`, `Grep: "grep"`, `Glob: "find"`, `LS: "ls"` `[repo domain/components/hook-tool-names.ts:95-106]`.
- `Bash(<rule>)` matching: the hooks `if` compiler matches Claude Code permission rules against a call and falls open to "fires" on a malformed rule `[repo bridges/hooks/if-field/index.ts:1-40]`. Read as a deny, falling open means denying.
- MCP names: the Claude-form name of a built-in MCP tool is `claudeFormToolName` `[repo domain/components/hooks/builtin-mcp-tool-names.ts]`; the adapter's proxy call shape is `isMcpProxyCall` (D-CF5-12) `[repo bridges/hooks/dispatch.ts:952-991]`.

### Staged files keep the fields

The skills bridge rewrites only `name` and keeps every other frontmatter field `[repo bridges/skills/rewrite-frontmatter.ts:3-8, 58-60]`. The commands bridge rebuilds the frontmatter as one `"<key>": <JSON>` line per key Pi's parser gives `[repo bridges/commands/staged-command.ts:13-18]`. So the run-time code can read `effort` and `disallowed-tools` from the staged file it already parses (`prepareCommand` parses it `[repo orchestrators/command-invocation.ts:289-310]`).

## Decision inputs

### (a) When a skill's settings end

- Options: A. at `agent_settled` of the run (the ROADMAP note); B. at the next user `input`; C. at `agent_end`.
- Claude Code: the turn ends them; a message sent during the turn joins it and keeps them; a `Stop` block continues it and keeps them; Escape ends them (section 3).
- Pi: a run holds the same continuations (queued follow-ups, `agent_before_settle`, retry, compaction), and `agent_settled` fires once after all of them, for every ending (section 4). `agent_end` fires per continuation.
- Recommendation: A. Also close a frame still open at the next `input` or `before_agent_start` (a run whose `before_agent_start` threw has no `agent_settled`), and at `session_start` (resume after a crash).

### (b) Nested skills

- Options: A. a stack that restores each outer frame when an inner one ends (FMRUN-03 "nested skills restore in order"); B. Claude Code's rule: effort is the last skill's, denials add up, and all of it ends with the run.
- Claude Code: B (section 1, section 2, c8). A skill has no end inside a turn, so there is no point where an outer skill's level comes back.
- Recommendation: B. One record per run: the session's own level before the first skill, the current skill level, and the union of denials. FMRUN-03 says "nested skills restore in order"; B needs that wording changed, which this probe only proposes.

### (c) How a denied tool is stopped

- Options: A. remove it with `setActiveTools` and also refuse it in `tool_call` (the ROADMAP note); B. refuse it in `tool_call` only, and leave the declared tools alone.
- Claude Code: a denied built-in stays declared and its call is refused (`Permission to use Bash has been denied.`); a denied MCP tool reads as absent (section 2).
- Pi: `setActiveTools` writes system messages into the transcript that a resume replays, changes the declared tools (and the system prompt) for the rest of the session until undone, cannot stop `codemode` or `deferred` tools, and under pi-mcp-adapter moves a deactivated tool's proxied calls out of `tool_call`'s sight (section 4).
- Recommendation: B. Refuse in `tool_call`: the model's own call, any nested call (`parentToolCallId`), and the adapter's proxy call whose `tool` names a denied tool (the D-CF5-12 shape). Text: `Permission to use <tool> has been denied.` with the name the model called, for a built-in; for an MCP tool, Claude Code's `Error: No such tool available: <name>`. No tool state to restore, so nothing for a resume to replay.

### (d) Which names match

- Claude Code: exact, case-sensitive Claude names; unknown names ignored silently; `Bash(<rule>)` refuses only matching commands; `mcp__<server>__*` and `mcp__<server>` refuse the server's tools (section 2).
- Options for `Tool(<rule>)`: A. refuse the whole tool (as agents do, D-PG7-13); B. refuse only matching calls, with the hooks `if` rule matcher, which denies on a rule it cannot read.
- Recommendation: names through `CLAUDE_TO_PI_TOOL_NAMES`, `Agent`/`Task` to `subagent`, MCP names in Claude form under both implementations; unknown and lower-case names match nothing, as upstream; B for specifiers.

### (e) Effort values

- Claude Code: `low`..`max` in any case; an integer sends no effort but reports `high`; anything else is ignored with a debug line (section 1).
- Options for an integer: A. keep the session level and warn at install; B. use `high`.
- Recommendation: accept `low`, `medium`, `high`, `xhigh`, `max`, any case, trimmed; accept `med` as `medium`, as upstream does (c19, c20); ignore `off`, `minimal`, and other words, as upstream does. The lifted map must not keep the agent map's `off` and `minimal` for skills. For an integer, A: Pi has no "send no effort" level. Install keeps a warning only for a value that cannot apply (FMRUN-08: warn for what is not honored).

### (f) Where the run state is kept

- Pi already keeps the level (`thinking_level_change`) and a resume restores the last one (section 4), so a crash in a skill's run resumes at the skill's level.
- Options: A. a custom session entry with the level to restore when the run opens, and a closing entry; `session_start` restores an unclosed one (the ROADMAP note); B. in memory only.
- Claude Code: a resumed session ran at the session level (c13).
- Recommendation: A, for the level only. With (c) B, denials are in memory and a new process has none. Restore only when the current level is still the one the skill set, so a user's own change during the run is kept, as upstream keeps it for the next turn (c14). Upstream holds the skill's level for the rest of the turn even after that change; in Pi the user's change applies at the next model call, a small timing difference to record.

### (g) Unsupported levels

- Claude Code: highest supported at or below (docs, c17). Pi clamps up first. With the Claude levels, Pi goes up only when a lower level is missing from a model's map, so the cases differ rarely.
- Recommendation: pass the level to `setThinkingLevel` and record the difference, unless Pi's supported levels are readable through `platform/pi-api.ts`, in which case clamp down first.
- On a model with no reasoning, Pi clamps every level to `off`, so `${CLAUDE_EFFORT}` reads `low` (`off` maps to `low`) and hooks get no `effort`. Upstream also drops the hook `effort` and `$CLAUDE_EFFORT` there, but fills the body's `${CLAUDE_EFFORT}` with the skill's own value (c18). Recommendation: fill the body from the skill's value when the frontmatter sets one, not from the clamped level.

### (h) Subagents and forks

- Claude Code: an `Agent` child started in the skill's turn inherits its effort and its denials (removed from the child's tool list); a fork child gets the skill's own settings and the main session none (section 1, section 2).
- Pi: a pi-subagents child is another session; nothing here reaches it.
- Recommendation: record the child case as a divergence for this phase (FMRUN-02 holds in the main session); the fork case belongs to Phase 6.

### (i) A skill the model starts by reading its file

- Options: A. apply `effort` and `disallowed-tools` from the `read` result of a staged `SKILL.md` (the D-CF1-03 signal); B. apply nothing and record a Pi gap.
- Claude Code: the `Skill` call's settings start at the next request (section 1, section 2). The read result is the same point in Pi: the next model call is the first one it can change (section 4).
- Recommendation: A, from the next model call to the end of the run. A read for another reason also starts the settings; record that. For these two fields the model's read is no gap, so the Phase 17 Pi gap for the model's read covers the other fields only.

### (j) The install warning

- Today: `effort` and `disallowed-tools` are in `UNHONORED_FIELDS`, and four scenario lines show them (section 5).
- Recommendation: take both out of `UNHONORED_FIELDS`, and change the four lines (`[review] dropped fields: model`, `[deploy] dropped fields: model`, and the `audit` line without `effort` and `disallowed-tools`). Keep one install warning for an `effort` value that will not apply (an integer, `off`, `minimal`, or another word), naming the value: upstream ignores it with a debug line only, and install is this extension's own surface. The decision row amends D-CF1-05.

## Not verified

- Interactive mode: the `/effort` command, the status bar, Escape typed at the keyboard, and a message typed mid-turn (the probe used `-p` with stream-json and the `interrupt` control request).
- `/clear` and a session switch inside a running Claude Code session; `CLAUDE_CODE_SUBAGENT_EFFORT`; the `maxEffortLevel` cap; an `Agent` child that sets its own `effort` under a skill's level.
- What the API does with no `output_config` (the integer case): the stub cannot show a model's default.
- `disallowed-tools` with `Read(<path>)`, `WebFetch(domain:<host>)`, `PowerShell`, `EndConversation` (docs only), or an MCP tool that is not deferred; whether a denied deferred tool still shows in `ToolSearch` results.
- Hook `effort` on `PostToolUseFailure` and `SubagentStop`.
- In this sandbox Claude Code declared `Glob` and `Grep` in some runs and not in others, apart from any skill, so no probe relies on them.
- Pi: a session switch, `/reload`, compaction, and a failing `before_agent_start` during a run were read in the source, not run; pi-mcp-adapter's proxy hand-off and Pi's built-in MCP `codemode` path were read, not run; the `startup` reason of `--continue` was seen in print mode only.

## Addendum: rules of `Skill`, and a rewrite into a limited file (Claude Code 2.1.348)

Two more sandboxed runs, r3 and r4, with the rig of the research. Each skill of r3 was typed, and the model then called `probeplug:efflow` and `probeplug:effhigh`.

| `disallowed-tools` | `efflow` | `effhigh` |
| --- | --- | --- |
| `Skill(probeplug:*)` | blocked | blocked |
| `Skill(probeplug:eff:*)` | blocked | blocked |
| `Skill(probeplug:eff*)` | ran | ran |
| `Skill(probeplug:efflow *)` | blocked | ran |
| `Skill(probeplug:efflow:*)` | blocked | ran |
| `Skill(efflow)`, the name with no plugin | blocked | ran |
| `Skill(*)` and `Skill()` | refused with the text of the bare `Skill` | the same |

"Blocked" is `Skill execution blocked by permission rules`. So a trailing `:*` is a prefix of the name, and any other `*` inside the name matches nothing.

In r4 the limit was `Read(a.txt)`, and a `PreToolUse` hook rewrote a read of `b.txt` to `a.txt`. The read was refused with `PreToolUse hook for Read returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.` and a second line that says that the model's own input was valid. A read of `a.txt` itself was refused before the hook ran.

## Addendum: the forms of a shell command (Claude Code 2.1.348, 2026-12-17)

Runs c22, c30, and c33 typed a skill with `disallowed-tools: Bash(rm *)`; runs c23, c31, and c34 had no skill and a `PreToolUse` hook on `Bash` with `if: Bash(rm *)`. The rows from `sh -c` down come from c33 and c34. The last column is this extension after the fix.

| Command                                                                                                                                                                                                                        | Limit `Bash(rm *)` (c22, c30, c33)                                                                                                            | Hook with `if: Bash(rm *)` (c23, c31, c34) | This extension                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------- |
| `rm a`, `rm`, `rm  a`, `rm<TAB>a`, `true && rm a`                                                                                                                                                                              | refused                                                                                                                                       | ran                                        | the same                                             |
| `(rm a)`, `{ rm a; }`, `f() { rm a; }`, `! rm a`                                                                                                                                                                               | refused                                                                                                                                       | ran                                        | the same                                             |
| `if true; then rm a; fi`, `for f in a; do rm $f; done`, `while false; do rm a; done`, `until true; do rm a; done`, `case x in x) rm a;; esac`                                                                                  | refused                                                                                                                                       | ran                                        | the same                                             |
| `FOO=1 rm a`, `FOO="a b" rm a`                                                                                                                                                                                                 | refused                                                                                                                                       | ran                                        | the same                                             |
| `env rm a`, `env -i rm a`, `env -u X rm a`, `env FOO=1 rm a`, `/usr/bin/env rm a`                                                                                                                                              | refused                                                                                                                                       | ran                                        | the same                                             |
| `sudo rm a`, `sudo -u root rm a`, `sudo -n rm a`, `sudo env FOO=1 rm a`                                                                                                                                                        | refused                                                                                                                                       | ran                                        | the same                                             |
| `command rm a`, `command -p rm a`, `exec rm a`, `exec -a x rm a`                                                                                                                                                               | refused                                                                                                                                       | ran                                        | the same                                             |
| `time rm a`, `nice -n 5 rm a`, `nohup rm a`, `timeout 5 rm a`                                                                                                                                                                  | refused                                                                                                                                       | ran                                        | the same                                             |
| `command -v rm`                                                                                                                                                                                                                | ran                                                                                                                                           | did not run                                | the same                                             |
| `/bin/rm a`, `./rm a`                                                                                                                                                                                                          | refused                                                                                                                                       | did not run                                | the same                                             |
| `eval rm a`                                                                                                                                                                                                                    | ran                                                                                                                                           | did not run                                | the same                                             |
| `sh -c 'rm a'`, `sh -c "rm a"`, `sh -c 'rm a' x`, `/bin/sh -c 'rm a'`, `env sh -c 'rm a'`, `sh -xc 'rm a'`, `bash -c 'rm a'`, `bash -lc 'rm a'`, `bash -c 'echo ok; rm a'`, `zsh -c 'rm a'`, `dash -c 'rm a'`, `ksh -c 'rm a'` | refused with `A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. ...`  | did not run                                | the same                                             |
| `fish -c 'rm a'`, `sh -c 'echo ok'`                                                                                                                                                                                            | ran                                                                                                                                           | did not run                                | the same                                             |
| `r''m a`, `"rm" a`, `\rm a`, `\\rm a`, `r\m a`, `'r'm a`, `R=rm; $R a`, `R=rm; "$R" a`                                                                                                                                         | refused                                                                                                                                       | ran                                        | the same                                             |
| `$R a` and `${R} a` with no `R=` before them, `$(echo rm) a`, `$'rm' a`                                                                                                                                                        | ran                                                                                                                                           | ran                                        | the same                                             |
| `bash -c "$X"`                                                                                                                                                                                                                 | ran                                                                                                                                           | ran                                        | the same                                             |
| `R=ls; $R a`, `R=rm; echo $R`                                                                                                                                                                                                  | ran                                                                                                                                           | did not run                                | the same                                             |
| `echo ok`                                                                                                                                                                                                                      | ran                                                                                                                                           | did not run                                | the same                                             |

In run c32, hooks whose `if` names the form as written also ran: `Bash(sudo *)` for `sudo rm a`, `Bash(env *)` for `env rm a`, `Bash(timeout *)` for `timeout 5 rm a`, `Bash(nohup *)` for `nohup rm a`, `Bash(command *)` for `command rm a`, `Bash(/bin/rm *)` for `/bin/rm a`, and `Bash(FOO=1 *)` for `FOO=1 rm a` `[probe c32]`. So Claude Code judges a command as written and again behind each assignment and wrapper. A tool limit also judges a command by its name without its path. A hook's `if` does not.

Runs c33 to c37 added the forms that hide a command's name. Run c33 and c37 typed a skill with a limit: `Bash(rm *)` in c33, `Bash(ls *)` and `Read(./secret/**)` in c37. Run c34 had a hook with `if: Bash(rm *)` and run c36 one with `if: Bash(git *)` `[probe c33, c34, c36, c37]`. Claude Code reads a command's name as the shell reads it: without its quotes and backslashes, and with the value that an earlier `NAME=value` command of the call gives a variable. A name that holds any other expansion cannot be read. A limit then lets the command run, and a hook runs whatever its `if`. The hook also runs for `eval $X` and `bash -c "$X"` under `if: Bash(git *)`, and does not run for `eval git a` or `sh -c 'git a'` `[probe c36]`. A limit judges the commands of the script of a `sh`, `bash`, `zsh`, `dash`, or `ksh` `-c` call only when the script runs `rm` or `rmdir`: under `Bash(ls *)`, `sh -c 'ls a'` ran, and `sh -c 'rm a; ls a'`, `sh -c 'rmdir a; ls a'`, `sh -c 'ls a; /bin/rm a'`, and `sh -c 'rm -f a && ls a'` were refused with the text of a shell `-c` script. `sh -c 'echo rm; ls a'` and `sh -c 'ls a' rm` ran `[probe c35, c37]`. A hook's `if` does not read such a script.

## Addendum: how the text of a shell call is read (Claude Code 2.1.348, 2026-12-17)

Runs c40 to c54 probed how Claude Code reads the text of a call around the commands: heredocs, comments, quotes, redirections, line continuations, variables, and compound commands. Runs c40, c42, c44, c49, and c52 typed a skill with a limit: `Bash(rm *)`, except `Bash(git push *)` in c42. Runs c41, c43, c45, c46, c47, c48, c50, c51, c53, and c54 had no skill and a `PreToolUse` hook on `Bash` with `if: Bash(rm *)` (c41, c45, c47, c50, c53) or `if: Bash(git push *)` (c43, c46, c48, c51, c54). Run c52 set `RMV=rm` in the settings `env` `[probe c40 to c54]`. A dash marks a cell that no run probed. The extension now gives each verdict in this table, except the one that the paragraph after the table names.

| Command | Limit `Bash(rm *)` | Hook `Bash(rm *)` | Hook `Bash(git push *)` |
| --- | --- | --- | --- |
| ``git commit -m "$(cat <<'EOF'\nfix: rename the helper\n\n`helper` now takes a path.\nEOF\n)"``, `cat > f2.txt <<'EOF'\nrm a\nEOF`, `cat > f5.txt <<'EOF'\n$(rm a)\nEOF`, ``git commit -m 'docs: open it with `$EDITOR`'`` | ran | did not run | - |
| `cat > f3.txt <<EOF\nrm a\nEOF`, `cat <<-EOF\n\trm a\n\tEOF` | ran | ran | - |
| `cat <<EOF\nhello $HOME\nEOF`, `cat <<EOF\n$(pwd)\nEOF` | ran | ran | ran |
| `cat > f4.txt <<EOF\n$(rm a)\nEOF`, `cat <<'A' <<'B'\nx\nA\nrm a\nB`, `cat <<A <<B\nx\nA\nrm a\nB` | refused | ran | - |
| ``cat <<EOF\n`rm a`\nEOF``, ``cat <<'EOF'\n`rm a`\nEOF``, `cat <<'A' <<'B'\nx\nA\nit's\nB\nrm a` | ran | - | - |
| `# clean up, don't keep build\nrm -rf build`, `echo a; # don't\nrm -rf b`, `cat <<EOF\nit's\nEOF\nrm a`, `cat <<'EOF' > n.txt\nRemember: don't rm anything\nEOF\nrm -rf build` | refused | ran | - |
| `echo ok # ; rm a` | ran | did not run | - |
| `>out rm a`, `<in rm a`, `2>/dev/null rm a`, `2>&1 rm a`, `x=1 rm a 2>/dev/null`, `exec 3>&1; rm a` | refused | ran | - |
| `sudo \<NL>  rm -rf build`, `\<NL>rm a`, `r\<NL>m a; rm b` | refused | ran | - |
| `r\<NL>m a` | ran | ran | - |
| `ls; \<NL>ls` | - | did not run | did not run |
| `ls;\<NL>ls`, `echo a\<NL>b` | - | ran | ran |
| `env - rm a`, `sudo -iu root rm a`, `builtin rm a`, `function f { rm a; }; f` | refused | ran | - |
| `command -pv rm`, `coproc rm a` | ran | did not run | - |
| `R=rm; (R=ls); $R a`, `R=rm \| true; $R a`, `true && R=rm; $R a`, `R=ls; R=rm; $R a`, `{ R=rm; }; $R a`, `if true; then R=rm; else R=ls; fi; $R a` | ran | ran | - |
| `R=rm & $R a`, `for R in rm; do :; done; $R a`, `f() { R=rm; }; f; $R a` | ran | ran | ran |
| `R=rm; unset R; $R a`, `R=rm; read R; $R a`, `R=rm; R+=x; $R a`, `R=rm; ${R} a`, `x=$(echo rm); $x a`, `$RMV a` with `RMV=rm` in the settings | ran | - | - |
| `R=rm; R=rm; $R a`, `declare R=rm; $R a`, `readonly R=rm; $R a`, `export A=1 R=rm; $R a`, `R=rm; export R; $R a` | refused | ran | did not run |
| `local R=rm; $R a` | refused | ran | ran |
| `cat <<EOF\n${x:-$(rm a)}\nEOF`, `{ rm a; }`, `exec rm a`, `rm a #'`, `echo a \<NL>; rm b`, `for f in a; do rm "$f"; done`, `echo $(rm a)`, `echo "$(rm a)"`, `x=$(rm a)` | refused | - | - |
| `[[ $x =~ ^(a\|b)$ ]] && rm a` | refused | ran | ran |
| `for f in *.log; do rm "$f"; done` | - | - | ran |
| `S='rm a'; sh -c "$S"` | refused | - | did not run |
| `echo $x`, `echo $1`, `echo $?`, `echo $$`, `echo $PWD`, `echo $USER`, `ls $x` | - | did not run | ran |
| `echo $HOME`, `echo $((1+2))` | ran | did not run | did not run |
| `x=1; echo $x`, `x=1; echo "$x"`, `echo "$HOME/x"`, `[[ $HOME == a ]]` | - | did not run | did not run |
| `echo "$x"`, `echo "$PWD"`, `echo "a $x b"`, `echo $x/y`, `[[ $x == a ]]`, `[[ "$x" == a ]]`, `test -n "$x"`, `cd "$TMPDIR" && ls` | - | ran | ran |
| `echo $(( x + 1 ))`, `echo $(( HOME + 1 ))`, `for x in a b; do echo $x; done`, `for f in a; do echo "$f"; done` | - | ran | ran |
| `{ ls; }`, `f() { ls; }`, `f() ( ls )`, `function f { ls; }`, `case a in a) ls;; esac` | - | ran | ran |
| `(ls)`, `if true; then ls; fi`, `while false; do ls; done`, `for x in a; do ls; done` | - | did not run | did not run |
| `ls $(pwd)`, `echo "$(date)"` | ran | did not run | ran |
| `echo ${HOME}`, `echo "${HOME}"`, `cat <<<"$(pwd)"` | ran | ran | ran |
| `diff <(ls) <(ls)`, `files=($(ls *.txt)); echo ${#files[@]}`, `args=("$1" "$2"); echo ok` | ran | ran | - |
| `echo '${HOME}'`, `echo '$(pwd)'` | ran | did not run | did not run |
| `(( 1 + 1 )) && rm a`, `rm !(keep)`, `cat <(rm a)` | refused | ran | - |

Claude Code's hooks read only a few kinds of text. A word that is only an unquoted variable that the call does not set reads like a command substitution: the hook runs when its rule is more specific than a command name. `$HOME` and a variable set to a known value read as text. Any other variable that is not known, a `{ }` group, a function, `case`, and the other constructs in the rows that ran under both hooks make the hook run whatever its `if`. A limit reads every command of these and judges each one as written. It reads a quoted heredoc's body, a comment, and single-quoted text as text, a heredoc's backquoted command as text, and the body of the second heredoc on one line as commands. The one row the extension does not follow is `cat <<'A' <<'B'\nx\nA\nit's\nB\nrm a`: the second body is read as commands, and its quote does not close, so the extension cannot read the call and refuses it, because a limit must not fail open (D-RG5-04). The rows that no run probed follow the shell.

Run c57 typed a skill with the limit `Bash(rm *)` and called a shell with options before its script `[probe c57]`. Claude Code refused each call with the text of a shell `-c` script:

| Command | Limit `Bash(rm *)` |
| --- | --- |
| `bash -eo pipefail -c 'rm a'`, `bash -euo pipefail -c 'rm b'`, `bash -O extglob -c 'rm x.txt'`, `bash -c -- 'rm y.txt'`, `bash -e -o pipefail -c 'rm nofile1'`, `sh -ec 'rm nofile2'` | refused |

So an `o` or an `O` in an option word takes the next word as its value, and a `--` ends the options. The extension reads the script the same way.

Runs c55, c56, c58, and c59 had a `PreToolUse` hook on `Bash` with `if: Bash(rm *)` (c55, c58) or `if: Bash(git push *)` (c56, c59), and probed a variable in a redirection's target, in a here-string, and in an assignment's value `[probe c55, c56, c58, c59]`. The two hooks gave the same verdict on each row:

| Command | Hook `Bash(rm *)` and `Bash(git push *)` |
| --- | --- |
| `echo a > "$LOG"`, `echo a >> $LOG`, `echo a 2> $LOG`, `echo a > "$x/y"`, `echo a > $x.log`, `echo a > "$TMPDIR/x"`, `cat < "$f"`, `while read l; do echo ok; done < "$f"` | ran |
| `grep -q x <<< "$out"`, `cat <<< $out`, `cat <<< "a $out"`, `echo a > "$(pwd)/z.log"` | ran |
| `NODE_ENV=$ENV echo a`, `NODE_ENV="$ENV" echo a`, `NODE_ENV="$ENV/a" echo a`, `OUT=$x; ls`, `OUT="$x"; ls`, `OUT=$x/a; ls`, `OUT="a$x"; ls`, `OUT="$x/a"; ls`, `OUT="$TMPDIR"; ls`, `export OUT=$x; ls`, `export OUT="$x"; ls` | ran |
| `echo a > "$HOME/x.log"`, `cat <<< "$HOME"`, `OUT=$HOME; ls`, `OUT=$(pwd); ls`, `OUT="$(pwd)/a"; ls` | did not run |
| `OUT=$TMPDIR; ls`, `OUT="$TMPDIR/a"; ls`, `export OUT="$TMPDIR/a"; ls` | did not run |

So a variable that is not known makes the call unreadable in a redirection's target, in a here-string, and in an assignment's value, as in an argument, and a `$(...)` in an assignment's value is no expansion. The extension gives each verdict except those of the last row: Claude Code read `$TMPDIR` in these three spellings of an assignment's value but not in `OUT="$TMPDIR"`, and no rule follows from four rows, so the hook runs for all four.

Runs c55 to c62 also probed a commit message in a heredoc inside `$(...)`. Runs c57 and c60 typed a skill with the limit `Bash(rm *)`. Runs c55, c56, c61, and c62 had a hook with `if: Bash(rm *)` (c55, c62) or `if: Bash(git push *)` (c56, c61) `[probe c55, c56, c57, c60, c61, c62]`. The sandbox's shell was zsh, which cannot run the `EOF)` form; bash ends the body at `EOF` and the substitution at its `)`.

| Command | Limit `Bash(rm *)` | Hook `Bash(rm *)` | Hook `Bash(git push *)` |
| --- | --- | --- | --- |
| `git commit -m "$(cat <<'EOF'\nfix: rename the helper\nEOF\n)"` | ran | did not run | did not run |
| `git commit -m "$(cat <<'EOF'\nx $HOME y\nEOF\n)"`, `echo "$(cat <<'EOF'\nx\nEOF\n)"`, `echo "$(cat <<"EOF"\nx\nEOF\n)"`, `echo "$(cat <<\EOF\nx\nEOF\n)"`, `echo "$(cat<<'EOF'\nx\nEOF\n)"`, `echo "$(cat <<'EOF'\nx\nEOF\n)$(cat <<'EOF'\ny\nEOF\n)"`, `x="$(cat <<'EOF'\nx\nEOF\n)"; echo ok` | - | did not run | did not run |
| `git commit -m "$(cat <<'EOF'\nfix: rename the helper\nEOF)"`, `git commit -m "$(cat <<EOF\nrm a\nEOF)"` | ran | ran | ran |
| `git commit -m "$(cat <<EOF\nx\nEOF\n)"`, `echo $(cat <<'EOF'\nx\nEOF\n)`, `echo "$(cat <<-'EOF'\n\tx\n\tEOF\n)"`, `echo "$(cat <<'EOF' \| tr a b\nx\nEOF\n)"`, `echo "$(cat <<'EOF'\nx\nEOF\n)" && echo $(date)`, `echo "$(cat <<'EOF'\nx\nEOF\n)" "$x"` | - | ran | ran |
| `echo "$(cat <<'EOF'\nx\nEOF\n) $(date)"` | - | did not run | did not run |
| `echo "$(printf x)"` | - | ran | ran |
| `echo "$(cat a)"` | - | did not run | ran |
| `rm b "$(cat <<'EOF'\nx\nEOF)"`, `rm nofile4 "`, `ls $((` | refused | - | - |
| `echo "$(cat <<'EOF'\nx\nEOF)"; rm a`, `git commit -m "$(cat <<'EOF'\nx\nEOF)" && rm x.txt`, `ls 'nofile3` | ran | - | - |

So Claude Code's hooks read a `$(cat <<'EOF' ... EOF\n)` that only prints a quoted heredoc, in a string or an assignment's value, as text, and a substitution after it in the same string too. Any other heredoc in a substitution, and a substitution beside it outside its string, make the hook run. A limit lets text that Claude Code cannot read run unless the text starts with the rule's command. The extension reads the `EOF)` form as bash does, so the commit runs, and refuses the other text that it cannot read, as D-RG5-04 requires: it refuses the two calls of the last row that run `rm` and `ls 'nofile3`. Its hooks do not run for `echo "$(printf x)"` under `Bash(rm *)`, because no rule follows from that one row.
