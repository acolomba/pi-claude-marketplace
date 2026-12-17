# Claude Code skill run settings -- evidence

This file records what Claude Code does with the `effort` and `disallowed-tools` fields of a skill or command: which values and rules it reads, which texts the model reads for a refused call, which hooks run, and when the settings end. It also records what Pi 1.9.1 gives an extension for the same work. The extension follows it in `extensions/pi-claude-marketplace/orchestrators/run-settings/` and `extensions/pi-claude-marketplace/edge/run-settings.ts` (FMRUN-01, FMRUN-02, FMRUN-03, D-RG5-01 to D-RG5-07). The compatibility rules are in [`docs/skills-commands-compatibility.md`](../skills-commands-compatibility.md#effort-and-tool-limits).

## Source

- Claude Code versions:
  - 2.1.347 for the first probe, runs c1 to c20 (c10b, c11b, c11c, and c13b are variants of a run), on 2026-12-16.
  - 2.1.348 for the runs of the research, r1, r2plain, and r2allow, on 2026-12-16. The installed command-line tool moved to 2.1.348 between the two probes.
  - 2.1.348 for the two runs of the addendum, r3 and r4, on 2026-12-16.
  - 2.1.348 for run c21, on 2026-12-17: a `disallowed-tools` value whose parenthesis is not closed.
  - 2.1.348 for runs c22 to c29, on 2026-12-17: the forms of a shell command under a command rule, the spellings of a path under a path rule, and the `Workflow` tool.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1, `@earendil-works/pi-agent-core` 1.9.1, and `@earendil-works/pi-ai` 1.9.1, the installed packages. Two runs of Pi, p1 and p2, ran on 2026-12-16.
- pi-mcp-adapter version: 7.0.1, the floor of this extension, as the integration tests install it.
- pi-subagents version: 0.89.2, the floor of this extension (D-CPR-01), as the integration tests install it.
- The method of `.agents/skills/claude-code-compat-research`. The binary holds its code as bytecode, so only its strings can be read.
- Each fact carries a tag:
  - `[docs]` is a public page under `code.claude.com/docs/en/`: `skills.md`, `commands.md`, `model-config.md`, `hooks.md`, `env-vars.md`, `sub-agents.md`, `permissions.md`, `glossary.md`, and `changelog.md`, read on 2026-12-16.
  - `[binary-read]` is a string constant in the 2.1.347 binary.
  - `[probe cN]` is a run of the 2.1.347 binary in a sandbox. The sandbox had only a loopback network, a throwaway home directory and `CLAUDE_CONFIG_DIR`, and a local stub server in place of the model API. The stub logged each request whole and answered from a script of the run: a tool call, a text, an HTTP 400 for the first uses of a step, a delay, or a large `input_tokens` usage. The binary ran in its print mode with stream-json input and output. A driver sent the user messages. When a run asked for it, the driver also sent an `interrupt` request, changed a setting, or killed the process. Command hooks on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `StopFailure`, `SubagentStop`, `SessionStart`, and `PreCompact` logged their input and `$CLAUDE_EFFORT`. The fixture plugin `probeplug` held skills whose bodies print `Effort is ${CLAUDE_EFFORT}`, one command file `commands/cmdeff.md`, and a stdio MCP server `probesrv` with the tools `ping` and `pong`. The session effort was the model's default, `medium`. No request left the machine.
  - `[probe rN]` is a run of the 2.1.348 binary in the same sandbox. Each run typed a skill that sets the named `disallowed-tools`, then the model called the tools of the row.
  - `[pi-probe pN]` is a run of Pi 1.9.1 in a sandbox, in print mode, with a small probe extension and Pi's faux model provider. The extension logged the reasoning option of each model call and the tools that each call declared.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi packages.
  - `[pi-mcp-adapter 7.0.1 <file>:<lines>]` is a read of the installed package, with the file inside the package.
  - `[pi-subagents 0.89.2 <file>:<lines>]` is a read of the installed package, with the file inside the package.
- Where Claude Code printed a path or an id of the probe machine, this file shows a placeholder: `<project>` for the probe project.

## 1. `effort`

### Values

| Frontmatter value    | Effort of the model requests                          | `${CLAUDE_EFFORT}` in the body, `$CLAUDE_EFFORT` in Bash and in hooks | Evidence             |
| -------------------- | ----------------------------------------------------- | --------------------------------------------------------------------- | -------------------- |
| `high`, `low`, `max` | the value                                             | the value                                                             | `[probe c1, c2, c3]` |
| `XHigh`              | `xhigh`: the letter case does not count               | `xhigh`                                                               | `[probe c2]`         |
| `banana`, `auto`     | the session's level, `medium`                         | `medium`                                                              | `[probe c2]`         |
| `42`, an integer     | no effort at all                                      | `high`                                                                | `[probe c2]`         |
| `med`                | `medium`, also in a session whose own level was `low` | `medium`                                                              | `[probe c19, c20]`   |
| `minimal`            | the session's level                                   | the session's level                                                   | `[probe c19]`        |

Claude Code ignores a value that it cannot read. It writes one line in its debug log and nothing in the session: `Plugin command probeplug:effbad has invalid effort 'banana'. Valid options: low, medium, high, xhigh, max or an integer` `[probe c2]` `[binary-read]`. The documents list `low`, `medium`, `high`, `xhigh`, and `max` `[docs]` skills.md:431.

### How long it lasts

The effort lasts "for the rest of the current turn" and overrides the session's level `[docs]` skills.md:431, model-config.md:805-807. A turn is "one response from Claude, from your message until Claude finishes" `[docs]` glossary.md:439-441.

| Start                                    | First request at the skill's level   | Last request at the skill's level | Evidence         |
| ---------------------------------------- | ------------------------------------ | --------------------------------- | ---------------- |
| A typed skill                            | the first request of the turn        | the last request of the turn      | `[probe c1]`     |
| The model's `Skill` call                 | the request after the `Skill` result | the last request of the turn      | `[probe c3, c8]` |
| A typed command file                     | the first request of the turn        | the last request of the turn      | `[probe c4]`     |
| The model's `Skill` call of that command | the request after the tool result    | the last request of the turn      | `[probe c4]`     |

1. The next user message runs at the session's level again in every case `[probe c1, c3, c4, c8]`.
2. During the turn, every request, `$CLAUDE_EFFORT` in Bash, `${CLAUDE_EFFORT}` in the body, and the `effort` of the `PreToolUse`, `PostToolUse`, `Stop`, and `StopFailure` hooks follow the skill's level `[probe c1, c11c]`. The input of `UserPromptSubmit` and `SessionStart` has no `effort` key `[probe c1, c2]`.
3. Nested skills: a typed skill at `high`, then the model's `Skill` call of a skill at `low` in the same turn. The requests after the second `Skill` result ran at `low` to the end of the turn. The last skill wins, and nothing gives `high` back inside the turn, because a skill has no end of its own inside a turn `[probe c8]`.
4. An `Agent` child that starts in the turn of a skill at `low`, in the foreground or in the background, ran at `low`. A background child that outlived the turn kept `low`, and the next turn of the main session ran at `medium` `[probe c7]`. The documents say that a subagent with no effort of its own inherits "a level set only for the current turn, such as a skill's effort" `[docs]` sub-agents.md:433-441.
5. A `context: fork` skill at `high` ran its child at `high`, and the main session stayed at `medium` `[probe c9]`.
6. The user changed the session's level to `low` while the turn of a skill at `high` ran a tool. The rest of the turn stayed at `high`, and the next turn ran at `low` `[probe c14]`.
7. `CLAUDE_CODE_EFFORT_LEVEL=low` overrides a skill at `high` on every surface, the body included `[probe c16]` `[docs]` skills.md:431.
8. A model that lacks the level gets "the highest supported level at or below the one you set" `[docs]` model-config.md:692-700. On `claude-opus-4-6`, `xhigh` became `high` on every surface, and `max` stayed `max` `[probe c17]`.
9. A model with no effort support got no effort. `$CLAUDE_EFFORT` was unset in Bash and in hooks, and the body's `${CLAUDE_EFFORT}` still read `high` `[probe c18]`.

## 2. `disallowed-tools`

The documents: "Tools whose calls Claude Code denies while this skill is active ... Accepts a space- or comma-separated string, or a YAML list." Without `context: fork`, the limit applies "for the rest of that turn" `[docs]` skills.md:429.

### Names and rules

| `disallowed-tools`                                                       | Call                                  | Result                                                                             | Evidence      |
| ------------------------------------------------------------------------ | ------------------------------------- | ---------------------------------------------------------------------------------- | ------------- |
| `Bash`                                                                   | `Bash`                                | refused                                                                            | `[probe c5]`  |
| a YAML list of `Read` and `Bash(echo *)`                                 | `echo hi`, `pwd`, `Read`              | refused, ran, refused                                                              | `[probe c6]`  |
| `Bash(rm *), Write`                                                      | `echo`, `rm -f nofile`, `Write`       | ran, refused, refused                                                              | `[probe c6]`  |
| `NoSuchTool,Bash`                                                        | `Bash`                                | refused. The unknown name does nothing                                             | `[probe c6]`  |
| `bash`, in lower case                                                    | `Bash`                                | ran. Names are case-sensitive                                                      | `[probe c6]`  |
| `Agent Task`                                                             | `Agent`                               | refused                                                                            | `[probe c6]`  |
| `mcp__probesrv__*`, `mcp__probesrv`, `mcp__probesrv__ping`               | `mcp__probesrv__ping`                 | no such tool                                                                       | `[probe c6]`  |
| `mcp__probesrv__ping`                                                    | `mcp__probesrv__pong`                 | ran                                                                                | `[probe c6]`  |
| `Bash`, with `allowed-tools: Bash` in the same skill                     | `Bash`                                | refused                                                                            | `[probe c19]` |
| `Agent(Explore)`                                                         | `Agent` with `subagent_type: Explore` | refused                                                                            | `[probe r1]`  |
| `Agent(Explore)`                                                         | `Agent`, general-purpose              | ran                                                                                | `[probe r1]`  |
| `Skill`                                                                  | `Skill` of `probeplug:effhigh`        | refused, and the effort did not change                                             | `[probe r1]`  |
| `Skill(probeplug:efflow)`                                                | `Skill` of `probeplug:efflow`         | refused                                                                            | `[probe r1]`  |
| `Skill(probeplug:efflow)`                                                | `Skill` of `probeplug:effhigh`        | ran, and its effort applied                                                        | `[probe r1]`  |
| `Read(//etc/**)`                                                         | `Read` of `/etc/hostname`             | refused                                                                            | `[probe r1]`  |
| `Read(./a.txt)`                                                          | `Read` of `<project>/a.txt`           | refused. A read of `b.txt` ran                                                     | `[probe r1]`  |
| `WebFetch(domain:example.com)`                                           | `WebFetch` of `https://example.com/`  | refused                                                                            | `[probe r1]`  |
| `"Bash(git push, Write"`, a string with a parenthesis that is not closed | `Write`, `echo hi`, `git push`        | ran, ran, ran. The value is one entry, and it limits nothing                       | `[probe c21]` |
| a YAML list of `Bash(git push` and `Write`                               | `Write`, `echo hi`, `git push`        | refused, ran, ran. Each item is its own entry, and the unclosed one limits nothing | `[probe c21]` |

The forms of `Skill(...)`, from run r3: each skill was typed, and the model then called `probeplug:efflow` and `probeplug:effhigh` `[probe r3]`.

| `disallowed-tools`                       | `efflow`                           | `effhigh` |
| ---------------------------------------- | ---------------------------------- | --------- |
| `Skill(probeplug:*)`                     | refused                            | refused   |
| `Skill(probeplug:eff:*)`                 | refused                            | refused   |
| `Skill(probeplug:eff*)`                  | ran                                | ran       |
| `Skill(probeplug:efflow *)`              | refused                            | ran       |
| `Skill(probeplug:efflow:*)`              | refused                            | ran       |
| `Skill(efflow)`, the name with no plugin | refused                            | ran       |
| `Skill(*)` and `Skill()`                 | refused with the bare `Skill` text | the same  |

So a trailing `:*` is a prefix of the name, a trailing space and `*` fall away, as in `Skill(probeplug:efflow *)`, and any other `*` inside the name matches nothing.

The spellings of a path, from runs c24 and c25. The home folder held `keys/a` and `other/b`. In c24, a typed skill set `disallowed-tools: Read(~/keys/**)`. In c25, no skill ran, and a `PreToolUse` hook on `Read` had `if: Read(~/keys/**)` `[probe c24, c25]`.

| `file_path` of the `Read` call            | c24, the limit          | c25, the `if` hook |
| ----------------------------------------- | ----------------------- | ------------------ |
| `~/keys/a`                                | refused                 | ran                |
| `<home>/keys/a`                           | refused                 | ran                |
| `../home/keys/a`, from the project folder | refused                 | ran                |
| `@~/keys/a`                               | the file does not exist | did not run        |
| `file://<home>/keys/a`                    | the file does not exist | did not run        |
| `~/other/b` and `<home>/other/b`          | read                    | did not run        |

So Claude Code reads `~`, `~/`, and a relative path both for a limit and for a hook's `if`, and the hook's `tool_input` holds the absolute path. Claude Code's `Read` does not read a leading `@` or a `file://` URL. Pi's tools read both, so this extension judges the path that Pi's tool opens.

The forms of a shell command, from runs c22, c23, c30, and c31. Run c22 and c30 typed a skill with `disallowed-tools: Bash(rm *)`. Run c23 and c31 had no skill and a `PreToolUse` hook on `Bash` with `if: Bash(rm *)`. A refusal read `Permission to use Bash with command <command> has been denied.`, with the command's blanks read as one space `[probe c22, c23, c30, c31]`.

| Command                                                                                                                                       | Limit `Bash(rm *)` (c22, c30)                                                                                                                | Hook with `if: Bash(rm *)` (c23, c31) | This extension                |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------- |
| `rm a`, `rm`, `rm  a`, `rm<TAB>a`, `true && rm a`                                                                                             | refused                                                                                                                                      | ran                                   | the same                      |
| `(rm a)`, `{ rm a; }`, `f() { rm a; }`, `! rm a`                                                                                              | refused                                                                                                                                      | ran                                   | the same                      |
| `if true; then rm a; fi`, `for f in a; do rm $f; done`, `while false; do rm a; done`, `until true; do rm a; done`, `case x in x) rm a;; esac` | refused                                                                                                                                      | ran                                   | the same                      |
| `FOO=1 rm a`, `FOO="a b" rm a`                                                                                                                | refused                                                                                                                                      | ran                                   | the same                      |
| `env rm a`, `env -i rm a`, `env -u X rm a`, `env FOO=1 rm a`, `/usr/bin/env rm a`                                                             | refused                                                                                                                                      | ran                                   | the same                      |
| `sudo rm a`, `sudo -u root rm a`, `sudo -n rm a`, `sudo env FOO=1 rm a`                                                                       | refused                                                                                                                                      | ran                                   | the same                      |
| `command rm a`, `command -p rm a`, `exec rm a`, `exec -a x rm a`                                                                              | refused                                                                                                                                      | ran                                   | the same                      |
| `time rm a`, `nice -n 5 rm a`, `nohup rm a`, `timeout 5 rm a`                                                                                 | refused                                                                                                                                      | ran                                   | the same                      |
| `command -v rm`                                                                                                                               | ran                                                                                                                                          | did not run                           | the same                      |
| `/bin/rm a`, `./rm a`                                                                                                                         | refused                                                                                                                                      | did not run                           | the same                      |
| `eval rm a`                                                                                                                                   | ran                                                                                                                                          | did not run                           | the same                      |
| `sh -c 'rm a'`                                                                                                                                | refused with `A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. ...` | did not run                           | ran                           |
| `r''m a`, `"rm" a`, `R=rm; $R a`                                                                                                              | refused                                                                                                                                      | ran                                   | ran, and the hook did not run |
| `echo ok`                                                                                                                                     | ran                                                                                                                                          | did not run                           | the same                      |

In run c32, hooks whose `if` names the form as written also ran: `Bash(sudo *)` for `sudo rm a`, `Bash(env *)` for `env rm a`, `Bash(timeout *)` for `timeout 5 rm a`, `Bash(nohup *)` for `nohup rm a`, `Bash(command *)` for `command rm a`, `Bash(/bin/rm *)` for `/bin/rm a`, and `Bash(FOO=1 *)` for `FOO=1 rm a` `[probe c32]`. So Claude Code judges a command as written and again behind each assignment and wrapper. A tool limit also judges a command by its name without its path. A hook's `if` does not.

The `Workflow` tool, from runs c26 to c29. Each run typed a skill, and the model then called `Workflow` with a script that starts one agent `[probe c26, c27, c28, c29]`.

| `disallowed-tools` | Result                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| none (c28)         | the workflow ran its agent                                                                                                                                                                                                                                          |
| `Workflow` (c27)   | refused with `Permission to use Workflow has been denied.`                                                                                                                                                                                                          |
| `Agent Task` (c26) | the workflow ran, and its agent ran `Bash`                                                                                                                                                                                                                          |
| `Bash` (c29)       | the workflow ran. Its agent's request had no `Bash` tool, and a `Bash` call got `<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session, in subagents as well as here.</tool_use_error>`. So a workflow's agents inherit the limits |

### What the model reads

| Refused call                                   | Text of the tool result                                                                                                                  | Hooks                                                       | Evidence         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------- |
| A whole built-in tool                          | `Permission to use Bash has been denied.`                                                                                                | `PreToolUse`, then no `PostToolUse` or `PostToolUseFailure` | `[probe c5, c6]` |
| A command rule                                 | `Permission to use Bash with command rm -f nofile has been denied.`                                                                      | the same                                                    | `[probe c6]`     |
| An MCP tool, deferred in that session          | `<tool_use_error>Error: No such tool available: mcp__probesrv__ping</tool_use_error>`                                                    | none                                                        | `[probe c6]`     |
| A path rule                                    | `<tool_use_error>File is in a directory that is denied by your permission settings.</tool_use_error>`                                    | none                                                        | `[probe r1]`     |
| `Agent(<type>)`                                | `Agent type 'Explore' has been denied by permission rule 'Agent(Explore)' from command.`                                                 | `PreToolUse`, then `PostToolUseFailure`                     | `[probe r1]`     |
| `Skill`                                        | `Permission to use Skill has been denied.`                                                                                               | `PreToolUse`, then no `PostToolUse`                         | `[probe r1]`     |
| `Skill(<name>)`                                | `Skill execution blocked by permission rules`                                                                                            | `PreToolUse`, then no `PostToolUse`                         | `[probe r1]`     |
| `WebFetch(domain:<host>)`                      | `WebFetch denied access to domain:example.com.`                                                                                          | `PreToolUse`, then no `PostToolUse`                         | `[probe r1]`     |
| A tool in an `Agent` child that a skill limits | `<tool_use_error>Error: No such tool available: Bash. Bash is disabled for this session, in subagents as well as here.</tool_use_error>` | none                                                        | `[probe c7]`     |

1. A limited built-in tool stays in the tool list of the request, and its call fails `[probe c5, c6]`.
2. An `Agent` child that starts during the turn of a skill, in the foreground or in the background, does not have the limited tool in its tool list `[probe c7]`. A `context: fork` child keeps the tool in its list, and its call gets `Permission to use Bash has been denied.` `[probe c9]`.
3. A `PreToolUse` hook rewrote `echo rewrite-me` into `rm -f nofile` under `Bash(rm *), Write`. The call was refused with `Permission to use Bash with command rm -f nofile has been denied.` A rewrite of `rm -f nofile2` into `echo safe2` ran. A hook that also returned `permissionDecision: "allow"` changed neither result `[probe r2plain, r2allow]`. The documents agree: deny rules "are still evaluated regardless of what the hook returns", against "the input your hook returns" `[docs]` hooks.md:2133-2135.
4. Under `Read(a.txt)`, a `PreToolUse` hook rewrote a read of `b.txt` into a read of `a.txt`. The read was refused with `PreToolUse hook for Read returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.` and a second line that says that the model's own input was valid. A read of `a.txt` itself was refused before the hook ran `[probe r4]`.

### How long it lasts

1. Like `effort`: from the first request of a typed skill's turn, or from the request after a `Skill` result, to the end of the turn. The next user message can call the tool again `[probe c3, c5, c8]`.
2. Nested skills: a typed skill that limits `Bash`, then the model's `Skill` call of a skill that limits `Write`. After the second skill, both tools were refused. The limits add up, and the next turn ran both `[probe c8]`.
3. A command file's `disallowed-tools: Read` refused `Read`, typed and through the `Skill` tool `[probe c4]`.

## 3. How a turn ends

| End                                      | The skill's effort and limits after it                                                                                     | Evidence             |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| The turn finishes                        | gone at the next user message                                                                                              | `[probe c1, c3, c5]` |
| A user message sent during the turn      | the message joins the running turn, and the settings stay. The next message after the turn runs at `medium`                | `[probe c10b]`       |
| Escape, an `interrupt` during a tool run | the next message runs at `medium`, and the limited tool runs. No `Stop` or `StopFailure` hook ran                          | `[probe c10]`        |
| A `Stop` hook blocks                     | the continuation is the same turn: the settings stay. The next message runs at `medium`                                    | `[probe c12]`        |
| An HTTP 400 once or twice                | the request is sent again, and the turn goes on at the skill's level                                                       | `[probe c11, c11b]`  |
| A failed turn, HTTP 400 four times       | `StopFailure` ran with the skill's level. The next message ran at `medium`                                                 | `[probe c11c]`       |
| An automatic compaction during the turn  | `PreCompact` and the compaction request ran at the skill's level, and after it the same turn kept the level and the limits | `[probe c15]`        |
| The process is killed, then `--resume`   | the next message of the resumed session ran at `medium`, and the limited tool ran                                          | `[probe c13, c13b]`  |

## 4. Pi 1.9.1

1. `setThinkingLevel(level)` sets the level at once, and the next model call uses it, also in the middle of a run `[pi-probe p1, p2]` `[Pi 1.9.1 dist/core/agent-session.js:607-640]`.
2. When a model lacks a level, Pi goes to the nearest supported level above it first, then below. A model with no reasoning gets `off` `[Pi 1.9.1 pi-ai/dist/models.js:717-747]`. Claude Code goes down (section 1, fact 8).
3. Pi records each change of the level as a `thinking_level_change` session entry, and a resumed session takes the level of the last one. A process that set `high` and ended with no restore resumed at `high` `[pi-probe p2]` `[Pi 1.9.1 dist/core/session-manager.js:146-160]`.
4. `setActiveTools(names)` changes the tools of the next model call. Pi records each change as a message in the transcript, and a resumed session replays it `[pi-probe p1, p2]` `[Pi 1.9.1 dist/core/agent-session.js:1204-1222, 1485-1510]`. A deferred tool stays callable when it is not active `[Pi 1.9.1 dist/core/agent-session.js:1244-1256]`. pi-mcp-adapter runs a proxy call of a tool that is not active inside its proxy, with no nested `tool_call` event `[pi-mcp-adapter 7.0.1 index.ts:965-1010]`.
5. A `tool_call` handler that returns `{ block: true, reason }` gives the model an error tool result whose text is the reason. The first handler that blocks wins `[pi-probe p2]` `[Pi 1.9.1 dist/core/extensions/runner.js:973-987]`. Pi gives no tool result event for a blocked call.
6. `tool_call` also fires for a nested call that a tool makes through `ctx.executeTool`, with `parentToolCallId` `[Pi 1.9.1 dist/core/agent-session.js:398-418]`.
7. One run holds its retries, compactions, `agent_before_settle` continuations, and queued messages, and `agent_settled` fires once at its end, for a finished, stopped, or failed run. A run whose `before_agent_start` throws gives no `agent_settled` `[Pi 1.9.1 dist/core/agent-session.js:1521-1570, 1629-1663]`.
8. Pi reads only a skill's `name`, `description`, and `disable-model-invocation`. It reads neither `effort` nor `disallowed-tools` `[Pi 1.9.1 dist/core/skills.js:231-262]`.
9. A pi-subagents child takes its own thinking level, and the `subagent` call has no thinking level and no tool list for one child `[pi-subagents 0.89.2 docs/models.md:110]` `[pi-subagents 0.89.2 src/extension/schemas.js:178, 251]`. A background runner copies Pi's environment into its child sessions, and this extension loads in each of them `[pi-subagents 0.89.2 src/runs/background/async-execution.js:542-562]`.

## What this extension does

- A typed skill or command whose `effort` is an effort word sets Pi's thinking level for the run that it starts. The setting starts at the user message of the skill, and every later model call of the run uses it. The words are `low`, `medium`, `high`, `xhigh`, and `max`, trimmed and in any letter case, and `med` for `medium`. They map to Pi's levels of the same name (D-RG5-02).
- A level that the model lacks goes down to the nearest level that the model supports above `off`. When none is left, Pi's own choice applies. `platform/pi-api.ts` holds a copy of pi-ai's rule, and an integration test compares the two.
- `${CLAUDE_EFFORT}` in the body shows the skill's own effort when it names an effort word. The hook `effort` field reads Pi's level, so it follows the skill's level.
- The session's level comes back at `agent_settled`, at the next run's `before_agent_start` when the record is still open, and at `session_start`. It comes back only while the level that the extension set is current, so a level that the user picks during the run stays. A model switch during the run takes the level that Pi sets for the new model as the extension's own, so the session's level still comes back (D-RG5-01, D-RG5-02).
- Before the extension changes the level, it writes a `claude-run-settings` entry to Pi's session file with the level to restore. A session that starts after a crash reads the last entry and gives the level back (FMRUN-03).
- A skill's `disallowed-tools` limits the tools of the run. A limited tool stays offered to the model, and its call is refused (D-RG5-03). The names are Claude Code's names, case-sensitive, and an unknown name does nothing. A rule that the extension cannot read limits its whole tool (D-RG5-04).
- Two `tool_call` handlers judge each call. The early one runs before the hooks bridge, on the model's own input: MCP rules, proxy calls of pi-mcp-adapter, and the path rules `Read(...)`, `Edit(...)`, and `Write(...)`. The late one runs after the hooks bridge, on the input that the `PreToolUse` hooks leave: whole built-in tools, path, MCP, and proxy rules again, command rules, `Agent`, and `Skill`. A judge that throws refuses the call while a limit is open.
- The model starts a skill when it reads the staged `SKILL.md` of a plugin skill, and a command when it runs `run_plugin_command`. Both start the settings at the tool result, so the next model call uses them (D-RG5-05).
- Nested skills: the last effort wins, the limits add up, and all of it ends with the run (D-RG5-01).
- While a run has limits, the main Pi sets `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` to the JSON list of the run's rules. A pi-subagents background child reads it once, at load, and refuses those tools for its whole life (D-RG5-07).
- Install no longer names `effort` and `disallowed-tools` as dropped. It names an `effort` value that is not an effort word: `[<source>] unknown effort value <value> -- the session's thinking level applies` (D-RG5-06).

## Where this extension departs

| Case                                                                                   | Claude Code                                                                                    | This extension                                                                                                                                                                                                                                                         | Reason                                                                    |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| The start of a typed skill                                                             | the first request of the turn                                                                  | the `message_start` of the skill's own user message. A skill typed while a run goes on starts at its own message in that run. With no matching message, the start opens at `before_agent_start`                                                                        | Pi gap: Pi has no turn, and one run holds queued messages. D-RG5-01       |
| The start of a skill that the model starts                                             | the request after the `Skill` result                                                           | the result of the model's read of the staged `SKILL.md`, for any read of that file, also one for another reason                                                                                                                                                        | Pi gap: Pi has no Skill tool. D-RG5-05                                    |
| A level that the model lacks                                                           | the highest level at or below it                                                               | the nearest level below it that the model supports, but never `off`. With none, Pi's own choice, which goes up                                                                                                                                                         | D-RG5-02: a skill that asks for effort must not turn thinking off         |
| An effort that is an integer                                                           | no effort, and `${CLAUDE_EFFORT}` reads `high`                                                 | the session's level, and the install line                                                                                                                                                                                                                              | Pi gap: Pi has no "send no effort" level. D-RG5-02, D-RG5-06              |
| A level that the user picks during the run                                             | applies from the next turn                                                                     | applies from the next model call. A level equal to the skill's own level cannot be told apart, so the session's level comes back at the end of the run                                                                                                                 | Pi gap: Pi's level applies at once. D-RG5-02                              |
| A skill read and a limited tool called in one message                                  | not probed                                                                                     | the second call is not limited, because Pi judges both calls before the read returns                                                                                                                                                                                   | Pi gap. D-RG5-05                                                          |
| The text of a refused call                                                             | most texts are wrapped in `<tool_use_error>`                                                   | the same texts without the tag                                                                                                                                                                                                                                         | Pi marks a refused call as an error itself. D-RG5-03                      |
| `Agent(<type>)`                                                                        | `PostToolUseFailure` runs after the refusal                                                    | no hook runs after the refusal                                                                                                                                                                                                                                         | Pi gap: a blocked call has no result event. D-RG5-04                      |
| A limited MCP tool                                                                     | absent from the request when the tool is deferred                                              | stays offered, and its call is refused                                                                                                                                                                                                                                 | D-RG5-03: `setActiveTools` writes to the transcript and hides proxy calls |
| An inherited limit in a child                                                          | the tool is removed from the child's list, and a call gets the child text with the Claude name | the tool stays offered. A whole tool gets the child text, `Error: No such tool available: <tool>. <tool> is disabled for this session, in subagents as well as here.`, with the name that the model called. A rule with a specifier gets the texts of the main session | D-RG5-07. The probe did not cover a rule with a specifier in a child      |
| How the limits reach a child                                                           | inside the process                                                                             | the variable `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, read by a background child at load. When the rules are over 65,536 bytes, the main Pi removes the variable and refuses every `Agent` call that starts a child while the run lasts                                   | D-RG5-07                                                                  |
| A rule whose parenthesis is not closed, such as `Bash(git push`                        | limits nothing                                                                                 | limits its whole tool                                                                                                                                                                                                                                                  | D-RG5-04: a limit must not fail open                                      |
| A child that cannot read the variable                                                  | not applicable                                                                                 | refuses every tool call with `The inherited tool limits cannot be read, so every tool call is refused.` No hook runs for these calls                                                                                                                                   | D-RG5-04: a limit must not fail open                                      |
| A child that pi-subagents runs in pi's own process                                     | gets the limits                                                                                | gets none of them: a foreground child or an in-process workflow child loads none of this extension's code. An `Agent` or `Task` limit still refuses the call that starts it                                                                                            | SAGAP-01, D-RG5-07                                                        |
| A background child whose agent has an `extensions` list                                | not applicable                                                                                 | gets none of them, unless the list names this extension: pi-subagents loads only the listed extensions in the child                                                                                                                                                    |                                                                           |
| A child on another machine, or behind a launcher that does not pass the environment on | not applicable                                                                                 | gets none of them, because the limits reach the child in an environment variable                                                                                                                                                                                       |                                                                           |
| The agents of a workflow                                                               | get the limits `[probe c29]`                                                                   | the agents of a pi-dynamic-workflows workflow get none of them; a `Workflow` limit refuses the workflow call                                                                                                                                                           |                                                                           |
| The effort in a child                                                                  | a child with no effort of its own runs at the skill's level                                    | no child gets the skill's effort                                                                                                                                                                                                                                       | own open item SKEFFCHILD-01, D-RG5-07                                     |
| An effort value that does not apply                                                    | one line in the debug log                                                                      | one install line                                                                                                                                                                                                                                                       | D-RG5-06: install is this extension's own surface                         |
| `$CLAUDE_EFFORT` in the Bash tool                                                      | the skill's level                                                                              | not set                                                                                                                                                                                                                                                                | Pi gap, D-RG1-03                                                          |

## Not verified

No scenario of this extension pins an item of these lists.

### From the first probe

- Interactive mode: the `/effort` command, the status bar, Escape typed at the keyboard, and a message typed during a turn. The probe used print mode with stream-json and the `interrupt` request.
- `/clear` and a session switch inside a running Claude Code session, `CLAUDE_CODE_SUBAGENT_EFFORT`, the `maxEffortLevel` cap, and an `Agent` child that sets its own `effort` under a skill's level.
- What the API does with no effort, the integer case. The stub cannot show a model's default.
- `disallowed-tools` with `Read(<path>)`, `WebFetch(domain:<host>)`, `PowerShell`, `EndConversation` (the documents only), or an MCP tool that is not deferred, and whether a limited deferred tool still shows in the results of `ToolSearch`. The runs of the research later probed `Read(<path>)` and `WebFetch(domain:<host>)` (section 2).
- The hook `effort` on `PostToolUseFailure` and `SubagentStop`.
- In this sandbox, Claude Code declared `Glob` and `Grep` in some runs and not in others, apart from any skill, so no run relies on them.
- Pi: a session switch, `/reload`, a compaction, and a failing `before_agent_start` during a run were read in the source, not run. pi-mcp-adapter's proxy hand-off and the `codemode` path of Pi's built-in MCP were read, not run. The `startup` reason of `--continue` was seen in print mode only.

### From the runs of the research

- When Claude Code starts the settings for a call that runs in parallel in the same message as the start of a skill.
- The anchor of a path rule that starts with one `/` in a skill's own `disallowed-tools`.
- The `PowerShell` refusal text.
