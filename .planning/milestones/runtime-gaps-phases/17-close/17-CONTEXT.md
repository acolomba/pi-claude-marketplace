# Phase 17: Close - Context

**Gathered:** 2026-12-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Every requirement of the milestone ends in one of the three closing states, and the documents, the backlog, the drafted requests, and the companion floors say what the milestone delivered. A plugin that an earlier release installed without its hooks gets them through one documented command.

Out of this phase: new run-time behavior; the milestone audit, the archive, the version, and the pull request, which come after it; any request to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Decision index

- **D-RG17-01:** The command that repairs an earlier installation is `/claude:plugin reinstall` with no name, then `/reload`. The generation of `state.json` stays.
- **D-RG17-02:** Install names `paths` as dropped for a skill, and `hooks` and `paths` for a command, and no other field. What does not apply when the model reads a skill file itself is a named Pi gap.
- **D-RG17-03:** The closing states are a table of their own in `REQUIREMENTS.md`.
- **D-RG17-04:** The three files that ask for changes to Pi leave `.planning/upstream/` for the milestone archive. Every drafted companion request becomes a file there.
- **D-RG17-05:** No companion floor rises.
- **D-RG17-06:** A skill's or command's `disallowed-tools` with `*` refuses every tool, and `mcp__*` refuses every MCP tool, as in Claude Code.
- **D-RG17-07:** A skill's `prompt` hook with `once: true` stops after its first success. Two measured differences stay and are recorded: `once` stops here whatever the matcher is, and a skill's `Stop` prompt hook without `once` stays here after a success.
- **D-RG17-08:** In an agent's `disallowedTools`, `*` beside other names cancels the whole list, and `mcp__*` removes every MCP tool, as in Claude Code.
- **D-RG17-09:** The frontmatter of a skill and of a command gets the same second reading as an agent's when YAML refuses it, so a limit such as `disallowed-tools: *` holds. A value that is filled into the frontmatter never changes its top-level keys, the keys of its hooks, or a tool limit.

### The repair command (D-RG17-01; HSRC-06)

- `/claude:plugin reinstall` with no name reinstalls every enabled plugin of both scopes. It stages the hooks, skills, and agents again from the plugin's source, whatever its version. One decision covers every admission change of the milestone: the hook sources, `PostModelSwitch`, `SubagentStart`, `SubagentStop`, `Agent` and `Task` matchers, `Notification`, the `http`, `prompt`, `agent`, and `mcp_tool` types, a skill's own hooks, an agent's memory, and the `model` of a command map.
- `update` restores them only with a new version. `apply` restores a component kind that was wholly left out, and not a single hook beside others.
- A disabled plugin is skipped. It gets its hooks when the user enables it, because enable stages the plugin again.
- Rejected: a new generation (GEN-01). It makes every user run `reset`, those with no hooks too, right after the last release already asked for one, and `reset` deletes the plugins' data unless the user adds `--keep-data`.
- Rejected: a repair at load. A load changes no installation state (APL-D1).
- `docs/hooks-compatibility.md` gets one section for an earlier installation. The paragraphs that repeat the advice for one event or type link to it and keep only what is special to them. The README names the command. HOOKHEAL-01 in the backlog gets a note.
- One scenario proves it: two plugins, one in each scope, whose staged copies lack their hooks as an earlier release left them. One bare `reinstall` and a reload, and the hooks of both run. It fails without the reinstall.

### The dropped fields (D-RG17-02; FMRUN-08)

- The Claude Code page of 2026-12-23 lists 20 fields of a `SKILL.md`. `metadata`, `license`, and `compatibility` do nothing there, so Pi drops nothing and install stays silent.
- `hooks` in a command file has no effect in Claude Code either. The line stays, because an author who writes it expects one.
- `paths` has no effect on a plugin's skill or command in Claude Code either: the skill is listed and starts from the first turn. The line stays for the same reason. So there is no gap to close for `paths`, and the page says that Claude Code ignores it too.
- One unit table holds all 20 fields and what install says for each, for a skill and for a command. It replaces scattered cases and fails when a field changes sides.
- **The model's own read.** Pi gives the model the skill file through its `read` tool, and an extension has no event for a skill start there. The variables, `effort`, `disallowed-tools`, `hooks`, and `context: fork` apply to such a read today. Arguments and `!` commands do not: that is the named Pi gap, in SKILLMODEL-01 and in `docs/skills-commands-compatibility.md`. `model` is no gap, because Claude Code keeps the session's model too (D-RG7-01).

### The closing states (D-RG17-03; GAPS-01)

- A section `## Closing states` in `.planning/REQUIREMENTS.md` with one row for each of the 45 requirements: the state, and the scenario file, the decision ID, or the gap with its drafted request. The traceability table keeps its form, because the GSD tools parse it.
- The plan reads each requirement's evidence again and does not copy a status. A row that names a scenario names a file that exists.
- The rows in state 2 and 3 go into the milestone summary when the milestone closes.

### The drafted requests (D-RG17-04; GAPS-02)

- SAGAP-01 to SAGAP-09 in the backlog hold drafted texts. Each becomes a file, or part of a file for the same seam. The backlog keeps the gap and a link.
- Every file names the companion, the missing API, and the capability that it unblocks, and says that nothing was sent.
- `pi-extension-trust-paths.md`, `pi-input-transform-expand.md`, and `pi-input-transform-expand.patch` move to `.planning/milestones/withdrawn-pi-requests/` with `git mv`. Their references in the backlog, `PROJECT.md`, and `docs/` follow.

### The floors (D-RG17-05; GAPS-05)

- Every capability of the milestone runs on the declared floors: Pi 1.9.1, pi-subagents 0.89.2, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.15.0. The plan checks this once against the places that name them and changes nothing. GAPS-05 closes in state 2.

### Documents and backlog (GAPS-03, GAPS-04)

- One reading of each document against the code, not against the summaries: `docs/hooks-compatibility.md`, `docs/env-vars.md`, `docs/skills-commands-compatibility.md`, `docs/agents-compatibility.md`, `docs/mcp-compatibility.md`, `docs/research/claude-hooks-vs-pi-events.md`, `docs/output-catalog.md`, both READMEs, `CHANGELOG.md`, and the maps in `.planning/codebase/`.
- `docs/output-catalog.md` gets each new notice, install line, and refusal of the milestone, and loses the ones that are gone.
- The README says in one sentence that a plugin's hooks can call a URL or a model.
- The hook page lists what Phase 1 left for it: `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` do not reach Bash tool commands (a named Pi gap, D-RG1-03).
- SAEVT-01, HKMS-01, and HOOKMERGE-01 are closed already. HOOKENV-01, AGTMEM-01, and SKILLMODEL-01 get their final note.
- `Interrupt` and `PreSkillShellCommand` each get an entry with the contract from the probe and what Pi could give. `PreSkillShellCommand` can block a `!` command of a skill, and this extension runs those commands itself, so the entry says that no Pi gap stands in the way.
- The event table and the status groups of `docs/hooks-compatibility.md` list neither `PreSkillShellCommand` nor `Interrupt`, although "Typed shell lines" links there. Both need a row as unsupported.
- HOOKSRCLENIENT-01 gets the measured rule for a bad entry: the whole plugin on three events, the one entry on the others. It also gets the unknown `onFailure` word: Claude Code refuses such a command or HTTP hook, and this extension runs it without the block.
- Stale lines that plan 14-16 found: `docs/research/claude-hook-handler-types.md` says that the extension admits 11 events (it admits 15) and calls the handling of an unknown hook `type` "medium evidence" (`docs/research/claude-mcp-tool-hooks.md` has the measured result). Rows PC-11 and PC-13 of `pi-code.md`, and rows HOOK-19 and SKILL-12 of the PRD, still read as open, although this milestone built both features.
- Found by the Phase 15 audit: `disallowedTools: "*"` in an agent file takes nothing away beside a `tools` list and prints nothing (`explicitDisallow` in `bridges/agents/convert.ts`). Measure Claude Code first (offline stub). Then follow the measured rule with a scenario, or record it as a difference.
- `docs/prd/pi-claude-marketplace-prd.md`: the `background:` item says that other values write `async: false`, but D-CF4-05 as amended writes no `async` key. The `memory:` item there omits that a name which already ends like a code also gets a code.
- Lines that the verification of Phase 14 found: `docs/mcp-compatibility.md` and the NFR-5 constraint and D-RG14-01 row in `.planning/PROJECT.md` say that an MCP tool hook calls a tool of a connected server, but the call also connects the server when needed. The research page still says that `SessionStart` after a resume or a fork was not run under the adapter, and scenarios now cover both. `AGENTS.md` repeats the constraint: change it only with the maintainer's agreement.

### A prompt hook with `once` in a skill

- Found while Phase 14 fixed the same defect for HTTP hooks: a skill's `prompt` hook with `once: true` runs on every matching event, because its executor never reports a success. An `agent` hook and an `http` hook stop after the first success.
- Measure Claude Code first (offline stub, 2.1.357 or later). If its `prompt` hook stops after a success, fix ours with a scenario that fails without the fix. If not, write the measured rule into the guide.

### The check in a real Pi

- With the terminal harness of `docs/interactive-tui-harness.md`, a scripted model, and an isolated home: a typed skill with `effort` and `model` gives the session's level and model back after a normal end, after Escape, after a model error, and at the next start after a killed Pi. An `http` hook of a plugin reaches a local server and blocks a tool call.
- The cucumber suite already proves each path in a real Pi process. This check looks at the screen: the footer shows the level and the model that the session has. The result goes into the phase folder.

### Settled after the research

The measurements are in `17-RESEARCH.md`, sections 1a to 1c.

- **Limits of `*` and `mcp__*` (D-RG17-06).** Today both limit nothing here. FMRUN-02 says that the model cannot call the named tools, and D-RG5-04 says that a limit must not fail open. So this is a defect of delivered behavior, and the boundary above does not exclude it. The same limits reach forks, background children and the guard of agent hooks, so the tests cover each.
- **`once` (D-RG17-07).** The Claude Code page says that a `once` hook runs once and is then removed. Here that holds for each matcher. In 2.1.357 it holds on tool events only when the matcher is exactly the tool's name. The page does not mention the removal of a `Stop` prompt hook without `once`. We keep the documented behavior, and the guide states both differences. An answer with `impossible: true` on `Stop` with `once` removes the hook there: follow it if the result type allows it in a few lines, otherwise record it as a third difference.
- **Agent files (D-RG17-08).** Without `mcp__*`, an agent here keeps MCP tools that its author took away. `*, Read` gives `Read` back there, so it does here too: the default rule is Claude Code's behavior, although the result is odd. The workflow restriction note reads the same field and must agree.
- **Closing states.** A row may hold `1 + 3` when a scenario proves the feature and a named gap stays for some kinds of run. HTYP-08 names in its row that the hook side prints no notice.
- **"Pending the maintainer's review"** leaves the user pages and stays in `PROJECT.md`.
- The fix of D-RG17-08 changes `bridges/agents/convert.ts`, and `docs/agents-compatibility.md` says what holds after it.

</decisions>

<canonical_refs>
### A frontmatter that YAML refuses (D-RG17-09; found in review)

- An unquoted `disallowed-tools: *` makes YAML refuse the whole block. The skill or the command then runs with no limit, while Claude Code repairs the value and refuses the tools. The same happens when another value breaks the block, such as `argument-hint: [a] [b]`.
- Skills and commands get the repair that agents have (D-PG7-02, D-PG7-19): a one-line value that YAML refuses is quoted, and the last copy of a repeated key wins. A value that starts with `[` or `{` is quoted only when YAML refuses that value alone, for all three kinds, so a valid list in the same block stays a list. A value that starts with a quoted word and goes on, such as `"file" [options]`, is quoted when YAML refuses it alone and it holds one of the characters for which Claude Code quotes a value. `"a" b` holds none, so its block stays unreadable, as in Claude Code. An indented comment line under a one-line value is not part of the value. This amends D-PG7-02, D-PG7-03 and D-PG7-19, which kept skills to the colon rule.
- The structure of a frontmatter comes from the author's source alone. The plugin's paths, the project folder, and the option values are filled in once, after the source is read and repaired. On a line that the repair put in quote marks, the value is escaped. On any other line it is filled as text. When the filled frontmatter does not parse, or has other top-level keys or other keys inside `hooks`, the install is refused, and no placeholder without a limit is staged. A value that changes only the inside of another field, such as `{"level": 2}` in `argument-hint`, does not refuse the plugin. This holds for skills and commands. An agent needs no such rule, because only its body is filled.
- The staged `disallowed-tools` of a skill or command limits exactly the author's entries. Each entry is filled once, and each name in it stays as the author wrote it, whatever YAML form the list has. A path into a sibling skill still follows the sibling to its staged folder. When filling would change an entry, the value that YAML read from the author's file is filled and written again as one line of JSON, so `Edit(${user_config.folder}/**)` keeps its folder `docs #1`. A value that itself changes the list, such as `a), Read` or `/a) b`, refuses the install, and so does a list in one option, such as `Read, Bash` for `${user_config.tools}`. An empty value names no tool and refuses nothing.
- A source that stays unreadable after the repair keeps the present result: the row says `malformed skill` or `malformed command`, and the body runs with no limit. Claude Code also sets no limit for `[*]` and `- *`, so a refusal would go further than it does.

## Canonical References

- `17-UPSTREAM-PROBE.md`; `.planning/REQUIREMENTS.md`; `.planning/ROADMAP.md` (Phase 17)
- `.planning/BACKLOG.md`: SKILLMODEL-01, AGTMEM-01, HOOKENV-01, HOOKHEAL-01, SAGAP-01 to SAGAP-09
- `.planning/PROJECT.md`: D-RG-01, D-RG-02, D-RG1-03, D-RG5-05, D-RG7-01, D-RG10-05, D-CPR-01, D-CPR-02, D-NBC-01, APL-D1
- Source: `domain/invocation-frontmatter.ts`, `orchestrators/plugin/reinstall-flow.ts`, `orchestrators/plugin/reinstall-targets.ts`

</canonical_refs>
