# Phase 5: Skill Effort and Tool Limits - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A skill or command whose frontmatter sets `effort` or `disallowed-tools` runs with that setting, as in Claude Code 2.1.347. The session has its own setting again when the run ends, however it ends.

The phase builds the run record that Phases 6, 7, 8, and 10 extend. It holds only what this phase uses. A name or a field for a later phase does not go in.

Out of this phase:

- Any change or request to Pi (D-RG-02).
- `context: fork` (Phase 6), `model` (Phase 7), `user-invocable: false` (Phase 8), and `hooks` (Phase 10). Their install warnings stay.
- `allowed-tools`. Pi has no permission prompt that it could skip.
- `$CLAUDE_EFFORT` in Pi's own Bash tool (D-RG1-03).
- Claude Code's `CLAUDE_CODE_EFFORT_LEVEL` and `maxEffortLevel`. They are Claude Code's own settings for the user, and Pi has its own thinking level.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `05-UPSTREAM-PROBE.md` holds 24 sandboxed runs of Claude Code 2.1.347 and two runs of Pi 1.9.1. One plan task copies it to `docs/research/claude-skill-run-settings.md`, with the version and the date.
- No scenario pins an item of its "Not verified" list.

### How long a setting lasts (D-RG5-01; FMRUN-03)

- A setting starts with the run of a typed skill or command. For a skill or command that the model starts, it starts at the next model call.
- It ends when the run ends: finished, stopped with Escape, failed, or left by a session switch. `agent_settled` is that point. Retries, compaction, a Stop hook's block, and a queued message continue the run, so the settings stay, as in Claude Code.
- Two more points close a record that is still open: the start of the next run, because a failing `before_agent_start` gives no `agent_settled`, and `session_start`, after a crash.
- Nested skills follow Claude Code: the effort of the last skill wins, the tool limits add up, and all of it ends with the run. A skill has no end of its own inside a run, so nothing comes back in between. FMRUN-03 and the roadmap say "nested skills restore in order"; that text changes to this rule.

### Effort (D-RG5-02; FMRUN-01)

- Values: `low`, `medium`, `high`, `xhigh`, and `max`, trimmed and in any letter case, and `med` for `medium`. Every other value leaves the session's level alone: a word, `off`, `minimal`, or an integer. Claude Code takes an integer and then sends no effort; Pi has no such level.
- The level goes to Pi through `setThinkingLevel`. Pi goes up to the nearest level when the model lacks one, and Claude Code goes down. The extension goes down first if it can read the levels of the model through `platform/pi-api.ts`.
- `${CLAUDE_EFFORT}` in the body shows the skill's own value when the frontmatter sets a valid one. Hooks read Pi's level, so they follow with no change.
- At the end of the run, the session's level comes back only if the current level is still the one that the extension set. A level that the user chose during the run stays. In Claude Code the user's choice starts with the next turn; in Pi it starts at the next model call.
- The session file keeps the level to restore, so that a resumed session after a crash does not keep the skill's level.

### Tool limits (D-RG5-03; FMRUN-02)

- A limited tool is refused when the model calls it. The extension does not take it out of the active tools. Claude Code does the same for built-in tools. In Pi, `setActiveTools` also writes to the transcript, stays after a resume, misses the tools that Pi calls in code, and hides calls that go through pi-mcp-adapter's proxy.
- The roadmap note "tools are restored as a delta" falls away, because there is no tool state to restore.
- The refusal covers the model's own call, a call that another tool makes, and a call through pi-mcp-adapter's proxy tool.
- The model reads Claude Code's texts: `Permission to use <tool> has been denied.` for a built-in tool, with the command when the rule names one, and `Error: No such tool available: <name>` for an MCP tool.
- `PreToolUse` hooks run first on a refused built-in call, as in Claude Code, and the rule reads the input that they leave, so a hook cannot rewrite a call into a forbidden one. No `PreToolUse` hook runs for a refused MCP tool. No `PostToolUse` or `PostToolUseFailure` hook runs for a refused call.

### Names in `disallowed-tools` (D-RG5-04; FMRUN-02)

- Forms: a string with spaces or commas, or a YAML list. Names are Claude Code's names and are case-sensitive. An unknown name does nothing.
- The existing tables give the Pi tool. MCP names are in Claude Code's form under both implementations, and `mcp__<server>` and `mcp__<server>__*` name a whole server.
- `Agent` and `Task` limit what D-RG4-02 counts as an `Agent` call: a single child, and each child of a workflow. The proof of the tool is D-RG4-01.
- `Bash(<rule>)` refuses only the commands that match. A rule that cannot be read refuses the tool, because a limit must not fail open.
- A limit wins over `allowed-tools`.

### A skill that the model reads (D-RG5-05; FMRUN-01, FMRUN-02)

- Pi has no Skill tool. The model starts a skill when it reads the staged `SKILL.md`, the signal that D-CF1-03 uses already. Both settings start at that read result, where Claude Code starts them after the `Skill` result. A read for another reason starts them too.

### Install (D-RG5-06; FMRUN-08 in part, amends D-CF1-05)

- `effort` and `disallowed-tools` leave the list of dropped fields.
- Install names an `effort` value that does not apply. Claude Code writes only a debug line for it. FMRUN-08 asks for a warning for each field that the extension does not honor, and install is this project's own surface.

### Questions for the research

- **Children.** In Claude Code an `Agent` child that starts during the run gets the skill's effort and its tool limits. Without that, the model can pass a limit by starting a child. Which lanes can do it: an option of the `subagent` call (a thinking level, a tool list), this extension inside a background child (it knows the launching session), or nothing? A lane that can do it does it in this phase if the change is small. A lane that cannot is named: as a pi-subagents gap when its API is missing, and as our own open item when it is our choice.
- **`Agent(<name>)`** as a limit. In a hook's `if` such a rule selects nothing, but it is a documented permission rule. Probe what `disallowed-tools: Agent(x)` does.
- **`Skill` and `Skill(<name>)`** as a limit: does Claude Code stop the model from starting skills, and what is the nearest true meaning here?
- **Rules of other tools**, such as `Read(<path>)` and `WebFetch(domain:<host>)`: which can the existing `if` matcher judge?
- **A message typed during a run** that starts a skill: at which event does its setting start, when Pi queues the message?
- **Order.** Where in the `tool_call` handlers does the refusal sit, so that hooks run first and their rewrite is judged?
- **Calls in code** (Pi's codemode) under the built-in MCP: does a `tool_call` event reach the extension for each?

### Rulings after the research

These rulings answer the questions above. Where `05-RESEARCH.md` differs, the ruling wins.

- **R1, start of a typed skill.** The setting starts at the `message_start` of the user message whose text is the one that our `input` handler returned. If a run starts and no message matches, the record opens at `before_agent_start`. `agent_settled` and `session_start` drop what is left.
- **R2, end.** `agent_settled`, the next run's `before_agent_start` when the record is still open, and `session_start`. The session entry (`pi.appendEntry`) holds only the level to restore and the level that we set. It is written before the level changes. A session that the user resumes reads it, restores the level if the current one is still ours, and closes it.
- **R3, level.** Go down to the nearest level that the model supports. `platform/pi-api.ts` holds a copy of Pi's rule, and an integration test compares it with pi-ai's function. With no lower level, Pi's own choice applies.
- **R4, model switch during the run.** The record takes the level that Pi sets after the switch as its own, so the session's level comes back at the end.
- **R5, order of the refusals.** One handler before the hooks bridge, for MCP tools, proxy calls, and path rules. One handler after it, for whole built-in tools, command rules, `Agent`, and `Skill`. Neither sits inside the bridge's own handler, whose early returns would let a call pass. An error in either one refuses the call while a limit is open.
- **R6, path rules.** `Read(<path>)`, `Edit(<path>)`, and `Write(<path>)` are judged by the existing path compiler, with Claude Code's text `File is in a directory that is denied by your permission settings.` and before any `PreToolUse` hook. This refines D-RG5-03. No scenario pins a rule that starts with one `/`, because its anchor is not probed; the code follows the `if` field there.
- **R7, `Agent(<type>)`.** Refused after `PreToolUse`, with `Agent type '<type>' has been denied by permission rule 'Agent(<type>)' from command.` Claude Code then runs `PostToolUseFailure`. Pi gives no result event for a blocked call, so here none runs (Pi capability gap, D-RG-02).
- **R8, `Skill`.** It refuses the two ways in which the model starts a plugin skill or command: `run_plugin_command` and the read of a staged `SKILL.md`. The bare name gives `Permission to use Skill has been denied.`, and `Skill(<name>)` gives `Skill execution blocked by permission rules`. Pi's own skills and typed skills are untouched.
- **R9, MCP text.** The text names the tool as the model called it.
- **R10, proxy call.** pi-mcp-adapter accepts many spellings of a tool, so a proxy call is refused unless it is shown not to be the limited tool. It passes when `input.server` names another server, when `input.tool` carries the prefix of another server, or, for a limit on one tool, when no accepted spelling of `input.tool` ends in that tool's own name. A bare name under a limit on a whole server is refused. Plain calls of unrelated servers therefore still work.
- **R11, children.** The research found no lane for children. There is one. A background runner copies Pi's environment (`async-execution.js`, `runnerEnv`), and this extension loads in each of its child sessions. While a record with limits is open, the main Pi sets one environment variable with the limits, `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, and removes it when the record closes.
  - The extension reads it in its factory, and only under `PI_SUBAGENT_CHILD=1`, so a `pi` that a Bash command starts ignores it. The limits then hold for the whole life of the child, as in Claude Code, and they reach nested children and the children of a workflow with no change of any call.
  - pi-subagents' own option for this, `extensionBindings`, is not used: an agent with an external runner refuses a launch that carries it, and a workflow's launch call has no such field.
  - A runner holds several child sessions in one process. So a child never sets, changes, or removes the variable. A skill that runs inside a child limits that child, and not the children that it starts.
  - In a child, a limit on a whole tool gives Claude Code's child text, `Error: No such tool available: <tool>. <tool> is disabled for this session, in subagents as well as here.`, and no `PreToolUse` hook runs. A rule with a specifier uses the texts of the main session, because the probe did not cover it.
  - The variable holds only the list of rules. If the list is larger than 64 KiB, `Agent` calls are refused while the record is open, because the limit could not follow. A child that cannot parse the variable, or finds it over the limit, refuses every tool call, because it cannot know what is limited. The text says that the inherited tool limits cannot be read. Only this extension writes the variable, so this takes a fault or a tampered value (a limit must not fail open, D-RG5-04).
  - A foreground child loads no extension, so no limit reaches it: the known pi-subagents gap SAGAP-01.
  - The skill's effort does not reach a child. Claude Code passes it on only when the agent sets no effort of its own, and a child session does not show whether its level came from the agent or from a default. This is an own open item in BACKLOG (`SKEFFCHILD-01`).
- **R12, a user who picks the skill's own level during the run.** The end of the run cannot tell this from our level and restores the session's level. Accepted and documented.
- **R13, two calls in one message.** When the model reads a `SKILL.md` and calls a limited tool in the same message, the second call is not limited. Pi judges both calls before the read returns. Accepted.
- **R14, `MODEL_MAP`.** It stays in `convert.ts`. Phase 7 lifts it. The roadmap note says so now.
- **R15, evidence.** The research probed Claude Code 2.1.348, and the first probe 2.1.347. `docs/research/claude-skill-run-settings.md` names the version of each run.
- **R16, details from the code map.** `isMcpProxyCall` moves to `domain/` beside `looksLikeCutAdapterToolName`. The pending start is keyed on the text after `finishedTransform`, which can add a zero-width space. The close at `agent_settled` is registered after the bridge, so a `StopFailure` hook still reads the skill's level; the heal and the early refusal are registered before it. `compileIfPredicate` passes everything that it cannot read, so the limit compiler detects that answer and refuses the tool.

### Rulings after the plan check

- **R17, a limit is judged on what the hooks leave.** The late handler judges path rules, MCP rules, and proxy calls again, on the input after the `PreToolUse` hooks (run r4 in `05-UPSTREAM-PROBE.md`). The early handler stays as it is. For a call that only the rewrite made forbidden, the text of a path rule is `PreToolUse hook for <tool> returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.` and, on a second line, `The tool input from the model was valid; the hook's rewrite of it was not.` For an MCP or proxy call, the text is the early one.
- **R18, a child and its inherited rules.** Both handlers of a child judge the inherited rules: the early one the whole tools, MCP tools, proxy calls, and path rules, and the late one the rules with a specifier and everything in R17. A child has no open record, so neither handler may return early because of that. A test through each handler proves it.
- **R19, an unreadable variable.** The reader tells three cases apart: no variable (no limit), a list of rules, and an unreadable or oversized value. In the third case the early handler of the child refuses every tool call with a text that says that the inherited tool limits cannot be read (R11).
- **R20, the level search.** It goes down through the levels above `off` only. `off` is never a landing level, because a skill that asks for effort must not turn thinking off. When nothing lower is left, Pi's own choice applies (R3). `minimal` is a landing level when the model has it.
- **R21, an MCP name that cannot be read.** The call passes when Pi has no such tool, because Pi refuses it itself. It is refused when the read of Pi's tools failed.
- **R22, forms of `Skill(...)`** (run r3). `Skill(*)` and `Skill()` mean the whole tool. A trailing `:*` matches each name that starts with the text before it. A trailing ` *` is removed. A name with no plugin matches that skill or command of every plugin. Any other `*` matches nothing.
- **R23, the texts.** Claude Code wraps most refusal texts in `<tool_use_error>`. Pi marks a refused call as an error itself, so the texts go without the tag. The documents name this difference.
- **R24, the size of the plans.** The plans stay at eight. Phase 4 had plans of the same size, and each fitted one executor.

### Decisions with an ID

All seven are settled autonomously and wait for the maintainer's review.

- **D-RG5-01:** A setting lasts to the end of the run. Nested skills: the last effort wins, and the limits add up.
- **D-RG5-02:** Claude Code's effort words apply. Any other value keeps the session's level. A level that the user sets during the run stays.
- **D-RG5-03:** A limited tool is refused at the call and stays in the tool list.
- **D-RG5-04:** Limits use Claude Code's names. A rule that cannot be read refuses the tool.
- **D-RG5-05:** A skill that the model reads starts both settings.
- **D-RG5-06:** Install stops naming the two fields as dropped, and names an effort value that does not apply.
- **D-RG5-07:** A background child gets the tool limits of the run that started it. A foreground child gets none, and no child gets the effort.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/phases/05-skill-effort-and-tool-limits/05-UPSTREAM-PROBE.md`
- `.planning/ROADMAP.md` Phases 5 to 10 and 17; `.planning/REQUIREMENTS.md` FMRUN-01 to FMRUN-08
- `.planning/PROJECT.md`: D-RG-01, D-RG-02, D-CF1-03, D-CF1-05, D-CF1-09, D-CF3-01, D-CF3-02, D-CF5-12, D-PG7-13, D-RG1-03, D-RG4-01, D-RG4-02
- `docs/hooks-compatibility.md`, "Subagent hooks"
- Source: `edge/command-invocation.ts`, `edge/skill-aliases.ts`, `edge/command-tool.ts`, `edge/skill-read.ts`, `orchestrators/command-invocation.ts`, `domain/argument-substitution.ts`, `domain/invocation-frontmatter.ts`, `bridges/agents/convert.ts`, `domain/components/hook-tool-names.ts`, `bridges/hooks/if-field/`, `bridges/hooks/mcp-tool-view.ts`

</canonical_refs>

<deferred>
## Deferred Ideas

- Forked skills with these fields: Phase 6.
- The check of every field's warning: Phase 17 (FMRUN-08).

</deferred>
