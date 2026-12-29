# Phase 2: Saved Values in Skills, Commands, and Agents - Context

**Gathered:** 2026-12-26
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A plugin's skills, commands, and agents show a saved value where the author wrote `${user_config.KEY}`. The value stays plain text on every way that starts them. After a change and one `/reload`, every component of the plugin uses the new value, with no reinstall.

Out of this phase: `install --config`, the option list, and the rule for a required option that is not set (Phase 3); a saved secret (Phase 4), of which content never shows more than the placeholder; the form (Phase 6).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/plugin-options-questionable-decisions.md`.

### Upstream evidence

- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`: Claude Code 2.1.358, run in a sandbox. "Probe D3" below names its section. No scenario pins an item of its "Not verified" list.
- Since 2.1.334, Claude Code fills content with a declared default. So a default in content is parity now, and the premise of D-PG10-19 is out of date for content.

### Decision index

- **D-PO2-01:** A skill and a command take the value when they start, not when they are installed.
- **D-PO2-02:** A value reaches the model letter for letter.
- **D-PO2-03:** A value inside the author's own shell command.
- **D-PO2-04:** A value that names a file with `@`.
- **D-PO2-05:** Agents: the generated file follows the values.
- **D-PO2-06:** Frontmatter takes no option value.
- **D-PO2-07:** An option with a refused value.
- **D-PO2-08:** Plugins that an earlier release installed.

### When a skill or a command takes the value (D-PO2-01; OPTUSE-02, OPTUSE-05)

- The staged file of a skill or a command keeps `${user_config.KEY}` in its body. Each start fills it: a typed skill, a typed command, a skill that the model reads, `run_plugin_command`, and a fork.
- A start uses the values that are in effect since the last load, not the file of that moment. So a change arrives at `/reload` for every component alike, as in Claude Code (probe D4). An install, an update, or an enable in the session uses the values at that moment, as Phase 1 does for hooks.
- No load rewrites a staged skill or command. APL-D1 holds for them.
- A sensitive option gives Claude Code's placeholder text, `[sensitive option 'KEY' not available in skill content]`. An option without a value and without a default keeps the reference, as in Claude Code (probe D3).
- One holder for each load of the extension keeps the values. It reads a plugin's values again when an install, an update, or an enable changed the plugin's record in the session. `configure` alone does not refresh it.
- A skill that the model reads in a child of Pi's own process is filled as in the main session, with the path variables too. Without that, such a child would show the reference where it shows the default today.
- A reader that takes the staged file as it is, such as `cat`, sees the reference, as it sees `${CLAUDE_SKILL_DIR}` today. The documents say so.

### Letter for letter (D-PO2-02; OPTUSE-03)

- `$ARGUMENTS`, `$1`, a variable reference, and `` !`cmd` `` inside a value reach the model unchanged. None expands, and no command runs. The rule holds on every way that starts a skill, a command, or an agent.
- Claude Code adds a backslash before the `!` (probe D3). The approved success criterion asks for the exact letters, so this is a licensed divergence.
- The value is therefore put in after the last step that reads the text for something to expand. A step that needs to know where a value goes uses a token that no author can have written.
- pi-subagents takes `{previous}` out of the task of a background fork, so this lane escapes it and the model reads the value unchanged (research, question 1).
- A reference that a user types in the arguments is filled too, as in Claude Code. The output of a command is never filled.

### Inside the author's own shell command (D-PO2-03; OPTUSE-03)

- A reference inside a command that the author wrote, as in `` !`tool ${user_config.dir}` ``, takes the value as it is, as in Claude Code (probe D3). So `~` works, and one value can hold several flags.
- A value that holds `$(`, a backtick, or a line end stops the start with a message, as in Claude Code. The message names the option and not the value.
- When such a command fails, its error text can repeat the value. So the message then shows the command as the author wrote it and none of its output (D-PO1-09).
- A value such as `x; echo y` runs both parts, as in Claude Code. The user wrote the value and the user installed the plugin. OPTUSE-03 speaks of a command that a value holds in the text for the model, and that one never runs. The documents warn about this case.

### File mentions (D-PO2-04; OPTUSE-03)

- A value with `@path` at the start of a line or after a blank attaches the file, as in Claude Code (probe D3) and as D-PG11-02 has it for a default today. The text itself stays as the user saved it. No debug line repeats a path that came from a value.

### Agents (D-PO2-05; OPTUSE-02, OPTUSE-05)

- pi-subagents reads the generated agent file itself, so the file holds the values. The agents index stores what is needed to write the file again, for each agent whose body, or whose preloaded skill, names an option.
- The step at `session_start` that switches the MCP grants of an agent (D-MB-03) also writes the file again when a value in it has changed. This amends APL-D1 in the same way as D-MB-03 did. — **Reversibility:** costly — released index rows carry the stored text.
- The rules of D-MB-03 hold: the step runs under the scope's state lock, a file that the user edited stays as it is, a pi-subagents background child writes nothing, a project that Pi does not trust is left alone, and a failure never stops the load.
- The value is the last thing that goes into the text, after the names of skills and agents are rewritten. The option part of the step also runs when no MCP implementation is active.
- A value in an agent's prompt is unchanged text (probe D3). A value never changes the frontmatter of the generated file.

### Frontmatter (D-PO2-06; OPTUSE-02)

- No field of a skill, a command, or an agent takes an option value. Claude Code fills none (probe D3). Today a skill's and a command's fields take the declared default (D-PG10-13, D-RG17-09), and nothing upstream supports that.
- A field with a value would also have to be written again at each load, because Pi reads the frontmatter from the staged file. So parity is also the smaller design.
- The path variables of D-RG17-09 stay as they are. Its refusals stay for them.
- A `disallowed-tools` entry that names an option no longer limits a tool, as in Claude Code. The documents say so.
- The scenarios that pin a filled field change, and each changed expectation names this decision.

### A refused value (D-PO2-07; OPTST-05)

- A skill or a command that names an option with a refused value (D-PO1-03) does not start. The user or the model reads the reason, which names the option and not the value. This is the rule of the hooks in D-PO1-04. A skill that the model reads then gives an error result with the reason, and starts no run settings and no hooks. The same rule holds when the plugin's record or the store cannot be read.
- An agent cannot be stopped from here. Its text keeps the reference, and the load's row of D-PO1-08 tells the user.

### Earlier installs (D-PO2-08; OPTUSE-05)

- Content that release 0.24 staged holds the default as text, and nothing in it says where the reference was. One `reinstall --keep-data` or the next `update` brings it back. The documents and the CHANGELOG say so. No generation change is made for this, because a scope of another generation is refused as a whole until `reset`.

### Rules for the plans

- Each success criterion has a cucumber scenario that fails without the change. Criterion 2 has one for each way that starts a skill, a command, or an agent.
- The research lists each start path with the order of its steps, measured and not read from a document only, and answers: which step still reads the text after the value is in it; how the line numbers of a model's read behave when the staged text has a reference and the shown text a value; when pi-subagents reads an agent file, and whether `session_start` comes before that in each mode; and which limits of size apply to a value.
- D-PO1-09 holds: no message, debug line, or test title repeats a value.
- Each document that becomes false changes in this phase: `docs/env-vars.md`, the documents of skills, commands, and agents, and `docs/output-catalog.md` when a row changes.
- A decision that amends an older one gets a row in `.planning/PROJECT.md`: APL-D1, D-PG10-19, D-PG10-25, D-PG11-02, and D-RG17-09. D-PG10-13 has no row of its own; it stands in the parity-gaps `10-CONTEXT.md`, so the new row names it.

</decisions>

<code_context>
## Existing Code Insights

- `orchestrators/skill-invocation.ts` `fillSkill`: arguments, then the shell commands, then the file mentions, which scan the authored text (D-PG11-02). `fillSkillRead` and `stagedSkillFork` serve the read and the fork.
- `orchestrators/command-invocation.ts`: a typed command and `run_plugin_command`. `edge/skill-read.ts`: a skill that the model reads.
- `domain/skill-source-frontmatter.ts` `fillSkillSource`: today's fill at the stage, with the refusals of D-RG17-09.
- `bridges/agents/skill-preload.ts`: preloaded skills are written into the agent file. `bridges/agents/grant-rewrite.ts` and `orchestrators/mcp/agent-grants-step.ts`: the model for writing an agent file again.
- `persistence/saved-options.ts` and `domain/user-config.ts` `resolveOptions`: the one reader and the one resolver of Phase 1.

</code_context>

<specifics>
## Specific Ideas

- One example runs through the scenarios and the documents: a text option whose value holds `$ARGUMENTS`, `$1`, `${CLAUDE_PLUGIN_ROOT}`, and `` !`touch <marker>` ``. The model reads the letters, and the marker file does not exist.

</specifics>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md`, Phase 2 and the rules of the milestone; `.planning/REQUIREMENTS.md`, OPTUSE-02, OPTUSE-03, OPTUSE-05
- `../01-saved-values-in-hooks-and-mcp-servers/01-CONTEXT.md` and its probe
- `.planning/PROJECT.md`: APL-D1, D-MB-03, D-MB-12, D-PG10-13, D-PG10-19, D-PG11-02, D-RG17-09
- `.planning/milestones/parity-gaps-phases/10-plugin-options-variables-and-trust/10-CONTEXT.md`

</canonical_refs>

<deferred>
## Deferred Ideas

None.

</deferred>
