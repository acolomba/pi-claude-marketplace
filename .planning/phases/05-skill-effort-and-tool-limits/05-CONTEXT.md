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

### Decisions with an ID

All six are settled autonomously and wait for the maintainer's review.

- **D-RG5-01:** A setting lasts to the end of the run. Nested skills: the last effort wins, and the limits add up.
- **D-RG5-02:** Claude Code's effort words apply. Any other value keeps the session's level. A level that the user sets during the run stays.
- **D-RG5-03:** A limited tool is refused at the call and stays in the tool list.
- **D-RG5-04:** Limits use Claude Code's names. A rule that cannot be read refuses the tool.
- **D-RG5-05:** A skill that the model reads starts both settings.
- **D-RG5-06:** Install stops naming the two fields as dropped, and names an effort value that does not apply.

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
