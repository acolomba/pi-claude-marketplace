# Phase 17: Close - Research

**Researched:** 2026-12-23, at commit `7ad8e8ac`
**Domain:** milestone close: upstream measurement, evidence, documents, drafted requests
**Confidence:** HIGH for the measurements, the code facts and the document inventory; MEDIUM for the proposed closing states and the grouping of drafts

Each claim carries one of three marks:

- **[measured]**: a run of Claude Code 2.1.357, or a mechanical check of files, in this research.
- **[read in source]**: read in this repository or in an installed package in this research. Same standing as `[VERIFIED: path]`.
- **[inferred]**: a conclusion from the other two. Same standing as `[ASSUMED]`; see the Assumptions Log.

Line numbers hold at `7ad8e8ac`. Find a passage by its quote, not by its number.

<user_constraints>
## User Constraints (from CONTEXT.md)

CONTEXT.md has no separate "Claude's Discretion" or "Deferred Ideas" section. Its boundary says what is out of scope: "Out of this phase: new run-time behavior; the milestone audit, the archive, the version, and the pull request, which come after it; any request to Pi (D-RG-02)."

### Locked Decisions (verbatim)

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Decision index

- **D-RG17-01:** The command that repairs an earlier installation is `/claude:plugin reinstall` with no name, then `/reload`. The generation of `state.json` stays.
- **D-RG17-02:** Install names `paths` as dropped for a skill, and `hooks` and `paths` for a command, and no other field. What does not apply when the model reads a skill file itself is a named Pi gap.
- **D-RG17-03:** The closing states are a table of their own in `REQUIREMENTS.md`.
- **D-RG17-04:** The three files that ask for changes to Pi leave `.planning/upstream/` for the milestone archive. Every drafted companion request becomes a file there.
- **D-RG17-05:** No companion floor rises.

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
- `docs/prd/pi-claude-marketplace-prd.md`: the `background:` item says that other values write `async: false`, but D-CF4-05 as amended writes no `async` key.
- Lines that the verification of Phase 14 found: `docs/mcp-compatibility.md` and the NFR-5 constraint and D-RG14-01 row in `.planning/PROJECT.md` say that an MCP tool hook calls a tool of a connected server, but the call also connects the server when needed. The research page still says that `SessionStart` after a resume or a fork was not run under the adapter, and scenarios now cover both. `AGENTS.md` repeats the constraint: change it only with the maintainer's agreement.

### A prompt hook with `once` in a skill

- Found while Phase 14 fixed the same defect for HTTP hooks: a skill's `prompt` hook with `once: true` runs on every matching event, because its executor never reports a success. An `agent` hook and an `http` hook stop after the first success.
- Measure Claude Code first (offline stub, 2.1.357 or later). If its `prompt` hook stops after a success, fix ours with a scenario that fails without the fix. If not, write the measured rule into the guide.

### The check in a real Pi

- With the terminal harness of `docs/interactive-tui-harness.md`, a scripted model, and an isolated home: a typed skill with `effort` and `model` gives the session's level and model back after a normal end, after Escape, after a model error, and at the next start after a killed Pi. An `http` hook of a plugin reaches a local server and blocks a tool call.
- The cucumber suite already proves each path in a real Pi process. This check looks at the screen: the footer shows the level and the model that the session has. The result goes into the phase folder.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
| --- | --- | --- |
| HSRC-06 | A plugin that an earlier release installed without its declared hooks gets them through a documented command | "The repair command" below: the harness has every step; no new step is needed |
| FMRUN-08 | Install warns for the fields that the extension does not honor, and for no other | "Dropped fields": production already matches D-RG17-02; one unit table is missing |
| GAPS-01 | Every requirement ends in one of three closing states | "Requirement evidence": 45 rows, 12 with a doubt |
| GAPS-02 | Each drafted request is a file under `.planning/upstream/`, none names Pi | "Drafted requests": 4 new files, 1 extended, 3 moved |
| GAPS-03 | The compatibility documents describe what ships | "Document inventory" |
| GAPS-04 | The backlog entries say how they closed; `Interrupt` and `PreSkillShellCommand` have entries | "Backlog" |
| GAPS-05 | A raised floor is raised everywhere | "Floors": nothing rises; the places agree today |
</phase_requirements>

## Summary

Most of this phase is documents. Two small code questions came out of the measurements. The rest of the production code already does what the decisions ask.

**First measurement.** In Claude Code 2.1.357 a skill's `prompt` hook with `once: true` stops after its first success, as a `command` and an `agent` hook do. **[measured]** Ours never stops, because `decide()` in `dispatch-prompt.ts` returns no `succeeded` mark. The fix is one line, with a scenario and a unit test.

**Second measurement.** `disallowedTools: "*"` in a plugin agent file takes nothing away in Claude Code and prints nothing, with or without a `tools` list. **[measured]** Ours gives the same result, so nothing is to be fixed for `*` alone. Beside other names, `*` cancels the whole list there and not here, which is a one-line difference.

Three side results need a decision, not a guess. A skill's `disallowed-tools: "*"` refuses every tool in Claude Code and limits nothing here. A skill's `prompt` hook on `Stop` is removed there after its first `ok: true` even without `once`. On tool events, `once` works there only when the matcher is exactly the tool's name.

**Primary recommendation:** run the code fix, the repair scenario, the field table and the drafts in parallel first, then the documents, then the terminal check, and write the closing-states table last from what exists then.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| `once` of a skill's prompt hook | `bridges/hooks/dispatch-prompt.ts` (reports a success) | `bridges/hooks/dispatch.ts` and `skill-hook-overlay.ts` (spend it, unchanged) | The executor knows the verdict. The dispatcher already spends on `"succeeded" in result` |
| Repair of an earlier installation | `orchestrators/plugin/reinstall-flow.ts` (exists) | `features/plugin/reinstall.feature` (the proof) | No production change |
| Dropped-field lines | `domain/invocation-frontmatter.ts` (exists) | `test/domain/invocation-frontmatter.test.ts` | No production change |
| `*` beside names in `disallowedTools` | `bridges/agents/convert.ts` (`mapTools`) | - | One reader of the list |
| Every-tool limit of a skill, if accepted | `orchestrators/run-settings/limit-rules.ts` with `tool-limits.ts` and `mcp-limits.ts` | `orchestrators/fork/hook-guard.ts` | The compiler is where `*` becomes `undefined` today |
| Closing states | `.planning/REQUIREMENTS.md` | - | D-RG17-03 |

## Measurements in Claude Code 2.1.357

Rig: `/var/tmp/rg/p17-research/cc2/` (`mk.mjs`, `mk2.mjs`, `runall.sh`, `cases/`, `runs/`, results in `A.out` and `B.out`). A network namespace with no network, `env -i`, a temporary home, a stub model endpoint on localhost, no credentials. Binary: `claude` 2.1.357. Date: 2026-12-23. No real `~/.claude` or `~/.pi` was read or written. **[measured]**

### 1a. `once: true` in a skill's hooks

A plugin's skill `onc` was typed as `/p1:onc`. Then came turns with one Bash call each, 5 calls or stops in all. The table gives the number of runs. **[measured]**

| Event and matcher | `command`, exit 0, `once` | `prompt`, `ok: true`, `once` | `agent`, `ok: true`, `once` | without `once` |
| --- | --- | --- | --- | --- |
| `PreToolUse`, `PostToolUse`, matcher `Bash` | 1 | 1 | 1 | 5 for each type |
| `PreToolUse`, `PostToolUse`, no matcher | 5 | 5 | 5 | 5 |
| the same with `""`, `"*"`, `"Ba.*"`, `"Bash\|Read"` (list form on `PostToolUse` only) | 5 | not run | not run | 5 |
| `UserPromptSubmit` | 1 | 1 | not run | 4 |
| `Stop` | 1 | 1 | 1 | command 5, agent 5, **prompt 1** |

What counts as a success **[measured]**:

| Answer of a `once` prompt hook | Hook afterwards |
| --- | --- |
| `ok: true` | removed |
| `ok: false` | kept; a later `ok: true` removes it |
| a failed call (HTTP 400) or a reply that cannot be read | kept |
| `ok: false` with `impossible: true` on `Stop` | removed |

A `command` hook that exits 1 or 2 is kept. The debug log says `Removing one-shot hook for event PostToolUse in skill 'p1:onc'`.

**Ours [read in source].** `bridges/hooks/dispatch-prompt.ts:64-71`:

```ts
function decide(entry: HookInvocation, verdict: HookVerdict): HookExecResult {
  if (verdict.kind === "no-verdict") {
    return failure(entry, verdict.cause);
  }

  if (verdict.ok) {
    return { kind: "noop" };
  }
```

`bridges/hooks/dispatch-agent.ts:35` has `return { kind: "noop", succeeded: true };`. `bridges/hooks/dispatch.ts:499` spends with `if ("succeeded" in result) {`. `spendOnceHooks` acts only on the skill copies that hold `once: true`, so the mark does nothing for a plugin's own hook.

**Smallest fix.** `return { kind: "noop", succeeded: true };` in that branch. Then:

- a scenario "A skill's once prompt hook that allows a call checks the first tool call only", **appended** to `features/skill/hooks.feature` (model it on the last scenario there, "A skill's once HTTP hook sends one request over two tool calls", and on the prompt-model steps of `features/hook/prompt-hooks.feature`), with matcher `Bash`;
- in `test/bridges/hooks/dispatch-prompt.test.ts`: the success cases that compare the whole result with `{ kind: "noop" }` change to the marked form; the no-verdict and denial cases must stay without the mark.

**Differences to record (do not change them in this phase):**

1. On tool events, Claude Code removes a `once` hook only when its matcher is exactly the tool's name. Ours removes it in every case, for every type. This looks like a quirk there, but the project rule does not let us call it one: it needs a recorded decision or a note in the guide.
2. Without `once`, Claude Code removes a skill's `prompt` hook on `Stop` after the first `ok: true` (or `impossible: true`). A plugin's own `Stop` prompt hook runs 5 of 5 times. Ours keeps the skill's hook.
3. `impossible: true` on `Stop` with `once` removes it there. Ours returns kind `stop`, which has no `succeeded` field.

### 1b. `disallowedTools: "*"` in a plugin agent file

Tools offered to the agent **[measured]**:

| Agent file | Claude Code 2.1.357 | Ours **[read in source]** |
| --- | --- | --- |
| `tools: Grep` with `disallowedTools: "*"` | `Grep` | same |
| no `tools`, `"*"` as a string or a list | the full list | same, with the warning `disallowedTools entries with no Pi tool mapping (*) cannot narrow the default tool set -- ignored` |
| `memory: user` with or without `tools`, and `"*"` | unchanged | same |
| `"*, Read"` or `[Read, "*"]` | `Read` **stays**: `*` cancels the whole list | `Read` is removed |
| `"G*"`, `"*(*)"` | no effect | same |
| `mcp__*` beside a `tools` list | every MCP tool is removed | no effect |
| `tools: Grep` with `disallowedTools: Grep` | no tools | same |

Claude Code prints nothing in any of these rows. So the Phase 15 finding is **no defect** for `*` alone: `explicitDisallow` finds no name for `*`, and that is also the measured rule.

**If the plan follows the measured rule for `*` beside names**, one line in `mapTools` (`bridges/agents/convert.ts:388`) does it:

```ts
const listed = splitToolList(rawDisallowed);
const disallowedTokens = listed.includes("*") ? ["*"] : listed;
```

`orchestrators/plugin/discover-names.ts:110` reads the same field through `listedToolNames`; check that it stays right. The change loosens an agent: the tool that the author named comes back. CONTEXT.md allows either way ("follow the measured rule with a scenario, or record it as a difference"). Recommendation: **record both differences** (`*, Read` and `mcp__*`) in `docs/agents-compatibility.md` with a decision ID, because a file that says `*, Read` gets a stricter agent here and no user was seen to rely on it. A strict reading of the parity rule would follow Claude Code, so the decision row must name the reason. See Open Question 3.

### 1c. `*` in a skill's `disallowed-tools`

**[measured]** `"*"`, `["*"]` and `"*, Bash"` refuse every tool for that turn: `Permission to use Read has been denied.` (also `Agent`, `Skill`, `Write`, `Bash`), and `Error: No such tool available: mcp__srv__echo` for an MCP tool. The next turn is normal. `"mcp__*"` removes every MCP tool and nothing else.

**Ours [read in source].** In `orchestrators/run-settings/limit-rules.ts`, `compileLimit` looks `*` up in `PI_TOOL_NAMES`, finds nothing and returns `undefined`, so the rule limits **nothing**. `mcpLimit("mcp__*")` gives `{ server: "*", tool: undefined }`, which no tool's name matches. The same file says "a limit must not fail open" (D-RG5-04).

This is not new behavior but a hole in FMRUN-02. Smallest fix **[inferred]**: a new limit kind for "every tool" in `compileLimit`, refused in the early and the late judge with Claude Code's texts, and an MCP limit of every server for `mcp__*`. The same compiled limits serve background children, forks and agent-hook guards, so each needs a look: more than one line, less than one plan. See Open Question 1.

## Requirement evidence

States: 1 shipped with a scenario, 2 recorded decision, 3 named Pi or companion gap. Every file below exists. The titles were read; the scenarios were not run here. **[read in source]** for the evidence, **[inferred]** for the state. "D" marks a doubt, explained below the table.

| ID | State | Evidence | D |
| --- | --- | --- | --- |
| HSRC-01 | 1 | `features/hook/sources.feature` ("A plugin whose plugin.json declares hooks inline installs without --partial and its hooks run", "… lists a hooks file and an inline object runs the hooks of both"); D-RG2-01 | |
| HSRC-02 | 1 | same file ("… names its hooks/hooks.json, a symbolic link inside the plugin, installs and runs its hooks once", "… has no hooks wrapper shows Claude Code's reason", "Installing a plugin whose manifest hooks path leaves the plugin is refused"); D-RG2-02 | |
| HSRC-03 | 1 | same file ("The marketplace entry's hooks replace the hooks of an event …") | |
| HSRC-04 | 1 | same file ("A plugin with no plugin.json runs the hooks its marketplace entry declares", "… sets strict false and declares hooks beside a plugin.json names it unavailable"); D-RG2-03 | |
| HSRC-05 | 1 | same file (install, reinstall, enable, update "runs the hooks of every source", "Info on a plugin with every hook source lists the composed hooks") | |
| HSRC-06 | 1 | the new scenario in `features/plugin/reinstall.feature`; D-RG17-01 | |
| HMAT-01 | 1 | `features/hook/agent-tool.feature` ("A single Agent call … reaches the tool hooks as Agent", "A failed Agent call reaches PostToolUseFailure as Agent"); D-RG4-03 | |
| HMAT-02 | 1 | same file ("A PreToolUse hook whose matcher names Task blocks an Agent call"); D-RG4-01 | |
| HMAT-03 | 1 | same file ("… stops a tasks child and a chain child before they start"); D-RG4-02; gap SAGAP-03, SAGAP-07 | D |
| HEVT-01 | 1 | `features/hook/model-switch.feature`; D-RG3-03, D-RG3-04 | |
| HEVT-02 | 1 | same file ("… compares the canonical model name …", the `hook matcher mismatch` scenarios); D-RG3-01, D-RG3-02 | |
| HEVT-03 | 1 | same file ("After two model switches only the last target sends its hook context"); D-RG3-05 | |
| HEVT-04 | 3 | Pi has no event before a model change that a handler can cancel; `docs/research/claude-model-switch-hooks.md`, `docs/hooks-compatibility.md` | |
| HEVT-05 | 1, with a gap | `features/plugin/subagent-child.feature` ("A real background child runs SubagentStart once, gets its context, …"), D-RG4-04; gap SAGAP-01, SAGAP-04 | D |
| HEVT-06 | 1, with a gap | same scenario and "… a SubagentStop exit 2 or bare block runs it once more"; gap SAGAP-01, SAGAP-02, SAGAP-06 | D |
| HEVT-07 | 1, with a gap | same file ("Each in-process child of a background workflow runs SubagentStart and then SubagentStop once", "Each runner child of a foreground workflow runs its own …"); gap SAGAP-02, SAGAP-04, SAGAP-06 | D |
| HEVT-08 | 1 | `features/hook/configuration.feature`, `features/skill/fork.feature` ("… runs the subagent start and stop hooks with Claude Code's agent name"); D-RG4-05 | |
| HEVT-09 | 1 | `features/hook/idle-notification.feature`; D-RG9-01 to D-RG9-04 | |
| HEVT-10 | 2 | D-RG16-01, `docs/research/claude-typed-shell-lines.md`; `features/hook/shell-line.feature` holds it | |
| HVAR-01 | 1 | `features/hook/tool-use.feature`, `features/hook/async.feature` (columns `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`) | |
| HVAR-02 | 1 | `features/hook/process.feature` ("A hook command gets the session effort level …", "… under the thinking level minimal gets no effort variable") | |
| HVAR-03 | 2 | D-RG1-01, `docs/env-vars.md` | |
| HTYP-01 | 1 | `features/hook/handler-types.feature`; D-RG1-02 | |
| HTYP-02 | 1 | `features/hook/http-answers.feature` ("An unanswered HTTP hook times out"), `features/hook/prompt-failures.feature`, `features/hook/agent-failures.feature` | |
| HTYP-03 | 1 | `features/hook/http.feature`, `http-answers.feature`, `http-settings.feature`; D-RG11-02, D-RG11-04 | |
| HTYP-04 | 1 | `features/hook/http-settings.feature`, `http-sessions.feature` ("The HTTP allowlist applies in an unattended child"); D-RG11-01 to D-RG11-05 | |
| HTYP-05 | 1 | `features/hook/prompt-hooks.feature`, `prompt-outcomes.feature`, `prompt-stops.feature`, `prompt-offline.feature`; D-RG12-01 to D-RG12-05 | |
| HTYP-06 | 1, with a gap | `features/hook/agent-hooks.feature`, `agent-isolation.feature`, `agent-install.feature`, `agent-limits.feature`; D-RG13-01 to D-RG13-04; gap `.planning/upstream/pi-subagents-delegation-limits.md` | D |
| HTYP-07 | 1, with a gap | `features/hook/mcp-tool-hooks.feature`, `mcp-tool-install.feature`; D-RG14-01 to D-RG14-05; named Pi gap MCPTOOLHOOK-04 (Pi's built-in MCP gives no call) | D |
| HTYP-08 | 1 | `features/hook/agent-isolation.feature` ("A hook child cannot run a command or delegate", "The inspection does not start a second check"), `features/skill/fork.feature` ("A typed skill that forks inside a pi-subagents child runs in the child's own session with a notice"); D-RG6-06 | D |
| FMRUN-01 | 1 | `features/skill/run-effort.feature`, `features/slash-command/run-effort.feature`; D-RG5-02 | |
| FMRUN-02 | 1 | `features/skill/run-tool-limits.feature`, `features/slash-command/run-tool-limits.feature`; D-RG5-03, D-RG5-04 | D |
| FMRUN-03 | 1 | `run-effort.feature` (Escape, failure, killed process, compaction), `run-model.feature`, `run-tool-limits.feature`; D-RG5-01, D-RG7-04 | |
| FMRUN-04 | 1 | `features/skill/fork.feature`, `features/slash-command/fork.feature`, `fork-background.feature`; D-RG6-01 to D-RG6-05 | |
| FMRUN-05 | 1 | `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, `features/hook/model-switch.feature` ("A typed skill with a model runs no PostModelSwitch hook …"); D-RG7-01 to D-RG7-06 | |
| FMRUN-06 | 1 | `features/skill/hooks.feature`; D-RG10-01 to D-RG10-04 | D |
| FMRUN-07 | 1 | `features/skill/typed-refusal.feature`, `features/slash-command/typed-refusal.feature`, `model-runs.feature`; D-RG8-01 to D-RG8-06 | |
| FMRUN-08 | 1, with a gap | `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`; D-RG17-02, D-RG10-05; named Pi gap SKILLMODEL-01 | D |
| AGFD-01 | 1, with a gap | `features/agent/invocation.feature` ("An agent with project memory saves a note and starts its next run with it"), `features/agent/frontmatter.feature`; D-RG15-01, D-RG15-02; gap `pi-subagents-local-agent-memory.md` | D |
| AGFD-02 | `maxTurns` 3, `isolation` 2 | D-RG15-03 with `pi-subagents-delegation-limits.md`; D-RG15-04 with `pi-subagents-agent-worktree-default.md`; report lines in `features/agent/frontmatter.feature` | D |
| GAPS-01 | 1 | the table itself; no scenario is possible, so name the file | |
| GAPS-02 | 1 | `.planning/upstream/` | |
| GAPS-03 | 1 | the documents | |
| GAPS-04 | 1 | `.planning/BACKLOG.md` | |
| GAPS-05 | 2 | D-RG17-05 | |

**The 12 doubts**

- **HMAT-03, HEVT-05, HEVT-06, HEVT-07:** the text says "in each run kind" or "in every form that counts", and some run kinds are gaps. State 1 alone overstates them. Give each two parts: state 1 with the scenario, and state 3 with the SAGAP file.
- **HTYP-06:** the turn limit is a gap; the row needs both parts. The extension counts to 50 tool calls instead (D-RG13-02).
- **HTYP-07:** the row says "each route". Pi's built-in MCP has none, so it needs both parts.
- **HTYP-08:** the text asks for a marker, a depth limit and "a notice". The fork side has a notice. The hook side stops by removing the tools, with no notice. Quote D-RG6-06 and D-RG13-01, or amend the wording.
- **FMRUN-02:** `disallowed-tools: "*"` and `"mcp__*"` limit nothing here (section 1c). The row is wrong until that is fixed or recorded.
- **FMRUN-06:** true only after the prompt `once` fix.
- **FMRUN-08:** needs the D-RG17-02 row in `PROJECT.md` and the new unit table before it can close.
- **AGFD-01, AGFD-02:** each holds two or three fields with different states. Phase 15 built them, but `REQUIREMENTS.md:86-87` still shows `[ ]`. Confirm the Phase 15 verification before ticking.

**A form for the table.** The traceability table stays as it is (D-RG17-03). In the new section use the columns `Requirement | State | Evidence | Gap or decision`, with `1`, `2`, `3` or `1 + 3` as the state. `GAPS-01` says "ends in one of the three closing states", so a `1 + 3` row must say which part of the text is which. If that form is refused, use state 1 and put the gap in the last column.

**Decision rows.** `PROJECT.md:3017-3098` holds D-RG-01 to D-RG16-01. No D-RG17 row exists; this phase must add D-RG17-01 to D-RG17-05. **[read in source]**

## The repair command

**[read in source]**

- `orchestrators/plugin/reinstall-targets.ts`: with no name and no `--scope`, the target kind `all` reads both scopes, project first, and takes every recorded plugin.
- `orchestrators/plugin/reinstall-flow.ts:409`: a disabled plugin gives a `skipped` row with `already disabled`.
- `orchestrators/plugin/update-preflight.ts:1306-1326`: under `update`'s policy (`skipSameRevision`), a candidate at the recorded revision returns `unchanged`. So `update` with no new version stages nothing, and the guide's "update or reinstall" is wrong.

**Everything the scenario needs exists.** No step is missing.

| Need | Existing step or model |
| --- | --- |
| A staged copy without its hooks, as an earlier release left it | The method of three existing scenarios: publish hooks that Pi cannot run, install with `--partial`, then publish the real hooks under the same version in the same `dir` source. See `features/hook/http-info.feature:132`, `features/hook/handler-types.feature:440`, `features/hook/agent-install.feature:845` |
| Hooks that Pi cannot run | `Given the published plugin {string} of the marketplace {string} has the file "hooks/hooks.json" with this text:` with `PermissionRequest` |
| The real hooks, recording | `… has these hooks, each recording its runs:`, `… declares these hooks inline in its plugin.json, each recording its runs:` |
| Both scopes | `Given the marketplace "fixtures" is added to the project scope` and `… to the user scope`; one marketplace in both works (`features/plugin/github-transport-update.feature:287-288`) |
| The bare command and its rows | `When the user runs "/claude:plugin reinstall"` with `Then the result lists these plugins:` (`github-transport-update.feature:293-307`) |
| The proof | `Then the hooks record no runs`, later `Then the hooks record these runs in any order:` |

Proposed scenario, appended to `features/plugin/reinstall.feature` (its Background installs `demo` in the project scope, which stays a third row; or put the scenario into a new file `features/plugin/reinstall-earlier-installation.feature`, which keeps the table to two rows and is the better choice):

1. Publish `alpha` and `beta` with only a `PermissionRequest` hook. Install `alpha` for the user, `beta` for the project, both with `--partial`.
2. Publish the real hooks at the same version: `alpha` a `PreToolUse` hook in `hooks/hooks.json`, `beta` a supported hook that stood beside an unsupported one before. The second case matters: `apply` does not see it, and the load prints nothing for it.
3. Reload, prompt with one Bash call: the hooks record no runs (or only the hook that was already staged).
4. `/claude:plugin reinstall`: two `reinstalled` rows, needs reload.
5. Reload: no results. Prompt again: both hooks record a run.

Two cautions **[inferred]**. The reload of step 3 prints a pending cascade for `alpha` with `components now supported` (`handler-types.feature:510`), so the scenario must state it. And an inline hook in `plugin.json` is added to an existing `hooks` field, not put in its place (`features/lib/hook-files.ts:843-847`), so an unsupported group would stay; use `hooks/hooks.json` or write `plugin.json` as text.

`rewriteStateAsRelease` in `features/lib/earlier-version-state.ts` is the wrong tool: it writes an older generation, and D-RG17-01 keeps the generation.

## Dropped fields

**[read in source]** `extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` composes the lines in `invocationFieldWarnings(sourceName, frontmatter, kind)`:

```ts
const UNHONORED_FIELDS: Readonly<Record<InvocationKind, readonly string[]>> = Object.freeze({
  skill: Object.freeze(["paths"]),
  command: Object.freeze(["hooks", "paths"]),
});
```

That is D-RG17-02 exactly. **No production change.** Callers: `bridges/skills/stage.ts:338`, `bridges/commands/staged-command.ts:313`. Order of the lines: `dropped fields:` in frontmatter order, then `unknown effort value`, then `unknown context value`, then for a skill the hooks line.

Tests today: `test/domain/invocation-frontmatter.test.ts` (`DROPPED_ROWS`, 12 rows, lines 17-141, then the prototype, effort, context and hooks cases), `test/bridges/skills/stage.test.ts`, `test/bridges/commands/stage.test.ts`, `test/bridges/commands/staged-command.test.ts`, and the scenarios at `features/skill/frontmatter.feature:12,34,76,104` and `features/slash-command/frontmatter.feature:6,31,55,86`.

**The one table.** In the domain test file, 20 rows, each run for both kinds:

```ts
interface FieldRow {
  readonly field: string;
  readonly value: unknown; // a valid value, so no "unknown value" line appears
  readonly skill: readonly string[]; // the whole expected list of lines
  readonly command: readonly string[];
}
```

Fields: `name`, `description`, `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`, `metadata`, `license`, `compatibility`.

- `paths`: `[<name>] dropped fields: paths` for both kinds. `hooks`: nothing for a skill with a valid hooks value, the dropped line for a command. The other 18: an empty list for both.
- One more case asserts that the table holds these 20 names, each once. Without it a removed row goes unseen.
- It replaces the single-field rows of `DROPPED_ROWS`. Keep the cases for the order of two fields and for the prototype name. Keep the bridge tests: they prove the call.
- To see it fail: move `paths` out of `UNHONORED_FIELDS.skill` for a moment.

The comment in that source file, "Some fields Pi ignores are not listed", names `allowed-tools`, `arguments`, `shell` and `user-invocable`. It could name `metadata`, `license` and `compatibility` too.

## Document inventory

Mechanical checks found no dead link or anchor, no wrong `features/…:<line>` reference, no unknown `D-RG` ID and no wrong scenario title in `docs/*.md`, the `claude-*.md` research pages, the READMEs, the changelog and the maps, except for the entries below. **[measured]** Everything else in this section is **[read in source]**.

| Document | Corrections |
| --- | --- |
| `docs/hooks-compatibility.md` | 13 |
| `docs/skills-commands-compatibility.md` | 8 |
| `docs/agents-compatibility.md` | 2 |
| `docs/mcp-compatibility.md` | 1 |
| `docs/env-vars.md` | 0 |
| `docs/output-catalog.md` | 12 missing, 0 to delete |
| `docs/research/claude-hooks-vs-pi-events.md` | 7 |
| `docs/research/claude-hook-handler-types.md` | 2 |
| `docs/research/claude-mcp-tool-hooks.md` | 1 |
| `docs/research/claude-skill-hooks.md` | 3 |
| `docs/research/claude-hook-config-syntax.md` | 1 |
| `docs/competitive-analysis/pi-code.md` | 2 |
| `docs/prd/parity-gaps-prd.md` | 4 |
| `docs/prd/pi-claude-marketplace-prd.md` | 1 |
| `README.md`, `README.es.md` | 2 each |
| `CHANGELOG.md` | 1 |
| `.planning/PROJECT.md` | 2 texts, 2 links, 5 new rows |
| `.planning/codebase/` | CONVENTIONS 2, STACK 2, CONCERNS 1, TESTING 3, STRUCTURE 4, ARCHITECTURE 2, INTEGRATIONS 0 |

### docs/hooks-compatibility.md

1. L43-57, the table of what runs in a child: rows for `PostModelSwitch` and `Notification` are missing (15 admitted events, 13 rows). Neither runs in a background child.
2. L95-126 (Events) and L580-607 (status groups): add `PreSkillShellCommand` and `Interrupt`, both unsupported. `PreSkillShellCommand` goes under "Deferred for engineering reasons": the extension runs these commands itself, so there is no Pi gap.
3. The advice for an earlier installation is repeated at L132, L340, L451, L722, L858-860, L954, L1056, L1232 and L1576. Make one section (bare `/claude:plugin reinstall`, then `/reload`; `update` only with a new version; a disabled plugin gets them when enabled; `apply` only for a whole kind) and link to it. L130, L154 and L625 are about `reset` for an older generation: a different matter, keep them.
4. Wrong in those: L860 "Run `/claude:plugin update demo@fixtures` or `/claude:plugin reinstall`", L954 the same, L722 "until you update or reinstall it". An update at the same version stages nothing.
5. L455 "Each gap below has a drafted request for pi-subagents in the backlog.": the files in `.planning/upstream/`, with links.
6. L1282 "A `prompt` hook ignores it" and L1548-1554 "even with `once: true`": false after the `once` fix.
7. L1580-1589 "Not verified": `prompt` and `agent` hooks in a skill, and "Whether a `once` hook that blocks with exit 2 stays", are now measured (it stays). Add the measured differences of section 1a to the list at L1568.
8. L1332, the `effort` row: `SubagentStop` gets the field too (`bridges/hooks/payloads/subagent-stop.ts:57`). "Do not get it" lacks `PostModelSwitch`, `Notification` and `SubagentStart`. The same at L1469 for `CLAUDE_EFFORT`.
9. L1369-1377, additional context: rows for `SubagentStart`, `SubagentStop` (`SubagentStop hook additional context: <text>`, `settle.ts:402`) and `Notification` (ignored) are missing.
10. L1421-1430, labels: `SubagentStop:<agent type>` and `SubagentStart:<agent type>` are missing. The events that drop `systemMessage` lack `Notification` and `SubagentStart`. L1344, the events that show a failure notice, lacks `SubagentStart` and `SubagentStop` (`showsFailures`, `dispatch.ts:959`).
11. L1641 `@mariozechner/pi-coding-agent`: `@earendil-works/pi-coding-agent`.
12. L730, L868, L964, L1066 say that a decision waits for the maintainer's review. A user page should not carry that. Remove once reviewed.
13. L1466, L1468, L1469 "Bash tool commands do not get it (D-RG1-03)": call it a Pi gap, as `docs/env-vars.md` does.

### docs/skills-commands-compatibility.md

1. L94 and L453, `paths`: say that Claude Code ignores it too on a plugin's skill or command.
2. L90-103, the field table: `metadata`, `license` and `compatibility` are missing (no effect in Claude Code either).
3. L125 and L156ff, `disallowed-tools`: `*` and `mcp__*` limit nothing here and everything there. Fix with the code, or state it.
4. L360 "only after reinstall or update": an update only with a new version.
5. L145, L281, L422, and L360 again: link to the one section.
6. L462, the `once` row: a `prompt` hook too, after the fix.
7. L307, L313, L324, L468, the SAGAP-08 and SAGAP-09 mentions: link the drafts.
8. The part on the model's own read: name the gap in one line, arguments and `!` commands (SKILLMODEL-01), and say that `model` is none (D-RG7-01). L408 and L496 already say half of it.

### docs/agents-compatibility.md

1. L16, the advice for an earlier release: link to the one section.
2. `disallowedTools`: state the two measured differences (`*` beside a name, `mcp__*` beside a `tools` list), or follow them in code.

### docs/mcp-compatibility.md

1. L403 "calls a tool of a connected server itself": the call also connects the server when it is not connected.

### docs/output-catalog.md

The structured surfaces are there: `{hook type mismatch}`, `{hook matcher mismatch}`, the info notes, `{requires pi-subagents}`, the hook notice block and the fork result. Nothing in it is gone from the code. Missing:

| # | Text | Source |
| --- | --- | --- |
| 1 | `[<name>] dropped fields: …` for skills and commands | `domain/invocation-frontmatter.ts` through `orchestrators/plugin/staging-diagnostics.ts:128` |
| 2 | `unknown effort value <v> -- the session's thinking level applies`; `unknown context value <v> -- the body runs in the main session` | same |
| 3 | `hooks: … hooks do not run from a skill`, and the parse failure of a skill's `hooks` | same |
| 4 | `note: HTTP hook hosts: <host>, …` | `orchestrators/plugin/info.ts:1214` |
| 5 | `The skill <x> runs on this session's model.` with `pi has no model named <v>.` or `No provider with a key offers the model <v>.` | `edge/run-model.ts:71` |
| 6 | `The skill <x> ran in this session, not in a child.` with its two causes | `edge/fork-output.ts:107` |
| 7 | the footer `<x> runs in a child. Press Escape to stop it.`, `Running in the background as <id>`, and the three fork failures about tool limits | `edge/fork-wait-ui.ts:63`, `orchestrators/fork/` |
| 8 | `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<name>" skill for you.` | `domain/user-invocable.ts` |
| 9 | in the hook notice paragraph (L6241): the HTTP failures, refusals and settings errors | `bridges/hooks/http-exec.ts` |
| 10 | there too: the prompt, agent and MCP tool failures, `Operation stopped by hook: <reason>`, and `gave no usable answer, so it didn't check this action.` | `domain/components/hooks/mcp-tool-failure.ts`, `dispatch.ts:1009` |
| 11 | there too: the labels `SubagentStart:<type>`, `SubagentStop:<type>`, `PostModelSwitch:<name>`, and `PreToolUse:Edit hook error: conflicting edit targets` | `bridges/hooks/subagent-start.ts`, `dispatch.ts:1561` |
| 12 | the tool-limit refusals that the model reads: `Permission to use <Tool> has been denied.`, the form with a command, `Error: No such tool available: …`, the agent-type form, `The inherited tool limits cannot be read, so every tool call is refused.` | `orchestrators/run-settings/` (`limit-rules.ts`, `tool-limits.ts`, `mcp-limits.ts`, `start-limits.ts`), `fork-child.ts:53,58` |

Where they go: "## Out-of-band notifications" (L6008ff). The section "Agent frontmatter not parsed" (L6221) is the model. Tests under `test/architecture/` read this file, so it is a build input: run `npm run test:unpaired` after the edit. Copy each text from the source, not from this table.

### Research pages

- `claude-hooks-vs-pi-events.md`: (1) L144, `SessionStart` "bridge re-emits via `before_agent_start`": it now goes out as a hidden message when the hooks finish. (2) L147, `UserPromptExpansion` "Bridge would need its own command-name detection": it runs. (3) L185, `Stop` "dispatched off `agent_settled`". (4) L262, the `Stop` row with `followUp` and "Timing shift only". (5) L329, L377 and L407, the same: `agent_before_settle`, and the same run goes on. (6) "Claude Code has 30 hook events": 35 (`domain/components/hooks/claude-hook-events.ts`). (7) The tables lack `PreModelSwitch`, `Interrupt`, `PreSkillShellCommand` and `DirectoryAdded`: one line in the amendment of 2026-12-23 is enough. Leave the dated June totals.
- `claude-hook-handler-types.md`: L14 "the 11 events that this extension admits": 15. L109 "This is medium evidence": measured, see `claude-mcp-tool-hooks.md`.
- `claude-mcp-tool-hooks.md`: L566 "`SessionStart` after a resume in the session or a fork. Only `/new` was run.": `features/hook/mcp-tool-sessions.feature` covers both. Check L551 at the same time.
- `claude-skill-hooks.md`: L108, L112, L114: the three open points about `once` are measured. Put the table of section 1a here; it is the durable home of the evidence.
- `claude-hook-config-syntax.md`: L1068 `test/bridges/hooks/async-rewake-registry.test.ts`: `test/bridges/hooks/async-rewake/registry.test.ts`.

### Competitive analysis and PRDs

- `pi-code.md`: L160 (PC-11) and L162 (PC-13) read as open; both are built.
- `parity-gaps-prd.md`: L266 (HOOK-19), L300 (SKILL-12) and L517 ("Today the field is dropped with no message") are built; L899 names a moved file.
- `pi-claude-marketplace-prd.md`: L473 "any other value or none writes `async: false`": it writes no `async` key (D-CF4-05 as amended).

### README, changelog

- `README.md` L32 "Hooks. Partial support." and `README.es.md`: add the one sentence that a hook can call a URL or a model. L522-536, the reinstall section, in both: with no name, the command also restores what an earlier release left out; then `/reload`.
- `CHANGELOG.md`, `[Unreleased]`, first bullet: "Run `/claude:plugin reinstall` for each plugin you installed earlier, then `/reload`." One run with no name covers them all. The rest of the entry is complete.

### PROJECT.md and AGENTS.md

- `PROJECT.md:2313` (NFR-5) and `:3089` (D-RG14-01) "a connected MCP server": the call connects it when needed.
- `PROJECT.md:2647` (D-CF2-10) and `:2943` (D-PG10-01) name the moved files.
- Add D-RG17-01 to D-RG17-05, and one row for each question below that is decided.
- `AGENTS.md:67` repeats the NFR-5 words. Change it **only with the maintainer's agreement**: leave it and say so in the summary.

### The maps in .planning/codebase/

- `CONVENTIONS.md`: the `rulePacks` bullet says `no-network-modules (IL-4 / NFR-5, no exemption)`, but `platform/http-hook-request.ts` is exempt (D-RG11-03). The bullet also leaves out `http-hook-net-types-only`, `no-other-network-modules` and `pi-ai-chokepoint`.
- `STACK.md`: its rule list lacks the first two of those. Its `npm test` line shares the `fork-child` gap below.
- `CONCERNS.md`: "Hook dispatch failures are silent by design" is stale: failures show notices (D-PG5-10, D-PG5-11), and `STDOUT_MAX_BYTES` and `STDERR_MAX_BYTES` are gone.
- `TESTING.md`: L155 names `test/fixtures/hooks-notification-only.json` (now `hooks-permission-request-only.json`) and `test/fixtures/bad-imports/` (gone); the tree lacks `test/fork-child.test.ts`; "nothing left over" is false, because the globs of `npm test` and `test:modules` (`package.json:106,120`) name no root test but `test/index.test.ts`. Direct coverage runs the file, so nothing goes untested. A fix in `package.json` is optional and is a build input.
- `STRUCTURE.md`: `platform/` lacks `http-hook-request.ts`, `mcp-tool-call.ts`, `prompt-shell.ts`, `package-manager.ts`; hooks lack `hook-payload`, `http-headers` (check `hook-model`, `prompt-request`, `observed-subagent`, `late-session-start`); `domain/` lacks `http-address.ts` and `http-allowlist.ts`; `shared/` lacks `hidden-characters.ts` and `ipv6.ts`.
- `ARCHITECTURE.md`: no word on agent memory (D-RG15-01, D-RG15-02); the part on prompt hooks needs the `once` mark after the fix.

### Backlog (GAPS-04)

| Entry | Line | Action |
| --- | --- | --- |
| HOOKENV-01 | 4878 | Final note: the three variables reach hook commands; Bash tool commands are a named Pi gap (D-RG1-03) |
| AGTMEM-01 | 4730 | Final note: only `memory: local` is open, with its draft; the entry already says so |
| SKILLMODEL-01 | 4638 | Final note: arguments and `!` commands are the named gap (D-RG17-02); its opening text still counts `${CLAUDE_*}` variables as open |
| HOOKHEAL-01 | 4870 | Note: `/claude:plugin reinstall` with no name restores such groups (D-RG17-01) |
| HOOKSRCLENIENT-01 | 5756 | The measured rule for a bad entry (probe section A) and the unknown `onFailure` word |
| `Interrupt`, `PreSkillShellCommand` | none | Two new entries. The backlog holds neither name today |
| SAGAP-01 to SAGAP-09 | 5812-5945 | "GAPS-02 files it under `.planning/upstream/`": a link to the file |
| HKMS-01, SAEVT-01, HOOKMERGE-01 | 2356, 2664, 4886 | Closed already; nothing to do |

For the two new entries the contracts are in `17-UPSTREAM-PROBE.md`, sections C and D. `Interrupt` is an observer: its output is ignored, its matcher tests `source`, it takes `command`, `http` and `mcp_tool`, and its default timeout is 30 seconds. **[measured in the probe]** Pi ends a stopped run with an aborted message, which the idle clock already reads, so the `user` source has a signal in Pi; `session` and `system` have none that was found. **[inferred]**

## Drafted requests

Form of the existing drafts **[read in source]**: title, "Local draft for pi-subagents 0.89.2 under [D-…]. Nothing sent.", what it would unblock, what the user sees, the proposed contract, an isolated reproduction.

| Gap | File | New |
| --- | --- | --- |
| SAGAP-01 | `pi-subagents-hook-lifecycle.md`: same seam (start context, block, tool hooks of a foreground child) | extend |
| SAGAP-02, 04, 05, 06 | `pi-subagents-child-lifecycle-events.md`: an end event with text and error, the session file of a delegation, the child id of a background launch, the end of a detached child | new |
| SAGAP-03, 07 | `pi-subagents-launch-approval.md`: approval in runners, and without `subagent_launch` | new |
| SAGAP-08 | `pi-subagents-background-wake.md`: an RPC `spawn` with no completion notice | new |
| SAGAP-09 | `pi-subagents-runtime-agent-collision.md`: a name collision stops every launch | new |

The grouping is **[inferred]** from the texts at `BACKLOG.md:5812-5945`. Read `pi-subagents-hook-lifecycle.md` first and do not repeat it. FGCHILDHOOK-01 and FORKPLACEHOLDER-01 say "our own open item, not a request": no file for them.

**The three moves.** `git mv` of `pi-extension-trust-paths.md`, `pi-input-transform-expand.md` and `pi-input-transform-expand.patch` to `.planning/milestones/withdrawn-pi-requests/` (the folder does not exist yet). References that follow **[measured with grep]**:

| Reference | Line |
| --- | --- |
| `.planning/BACKLOG.md` | 4990 (PIEXPAND-01), 5656 (PITRUSTPATHS-01) |
| `.planning/PROJECT.md` | 2647, 2943 |
| `docs/prd/parity-gaps-prd.md` | 899 |
| `docs/research/parity-gaps/skills-commands.md` | 177, 369 |
| the moved `pi-input-transform-expand.md` itself | 3, 114 |

Files under `.planning/milestones/` that name the old place are history: leave them. `.agents/skills/analyze-dependency-releases/SKILL.md:53` says "the reports we filed upstream in `.planning/upstream/`"; they are drafts, so the word is wrong, but the file is outside the CONTEXT list.

**Check for GAPS-02:** `ls .planning/upstream | grep -v '^pi-\(subagents\|mcp-adapter\|dynamic-workflows\)-'` prints nothing.

## Floors

**[measured]** All places agree: `package.json:65-69`, the root of `package-lock.json`, `test/integration/optional-peer-suite-versions.json` (pi-subagents only, by design), `README.md` and `README.es.md`, `AGENTS.md:64`, `docs/hooks-compatibility.md:999`, `docs/mcp-compatibility.md:9,15,495`, `docs/workflows-compatibility.md:251-252`, `.planning/codebase/STACK.md:33-39`. `test/architecture/peer-floor.test.ts` holds the manifest, the lock and the suite version. Change nothing; name that test as the evidence.

## The terminal check

**What exists [read in source]:**

- `features/lib/pi-tui.ts`, `PiTuiSession.start({ sandbox, git, variables, extensions, arguments, readyText, columns, rows })`: a real Pi in a pseudoterminal with an allowlisted environment. Then `sendLine`, `typeText` (Escape is `"\u001b"`), `waitForText`, `waitForTextAfter`, `screenLines`, `snapshot`, `reload`, `piPid`, `stop`. The caller names the extensions, so the driver can load `features/lib/scripted-model/extension.ts`.
- `features/lib/scripted-model/script.ts` (`writeModelScript`: replies, tool calls, errors) and `terminal-turn.ts` (`sendTerminalTurn`, `lastScriptReply`). `reasoningModelPath` and `extraModelsPath` in `extension.ts` name the files that turn on reasoning and a second model.
- `features/lib/http-hook-server.ts`: `startHttpHookServer()` with `arm(path, reply)` and `requests`.
- `features/lib/tui-capture.ts` (`captureTui`): the screen as PNG, JSON and ANSI. Chromium is installed.
- `features/lib/path-marketplace.ts` (`writeMarketplace`) and `features/lib/tui-fixture.ts` as the model for the sandbox.
- Pi's footer (`dist/modes/interactive/components/footer.js:190-216`) shows `<model> • <level>` at the right, `• thinking off` for `off`, and `(<provider>)` only when there are several.

**What `scripts/tui-harness.mjs` cannot do:** it starts the fixture with no model and takes no extensions, so its JSON commands are not enough. **[read in source]**

**What to write:** one disposable driver, `$TMPDIR/p17-terminal/check.mjs` (or in the phase folder), about 200 lines, that imports the modules above by absolute path. One sandbox, with a marketplace holding a plugin with a skill (`model`, `effort: high`) and a plugin with an `http` hook on `PreToolUse`. Steps:

| # | Case | Footer to see |
| --- | --- | --- |
| 1 | `/skill:demo-review` with a slow Bash call: capture during the run | the skill's model, `high` |
| 2 | normal end | the session's model and level |
| 3 | the same, Escape while the tool runs | back |
| 4 | the same, the script's step is an error | back |
| 5 | the same, SIGKILL of `piPid` while the tool runs, then a new session with `--continue` | back, and after one prompt still |
| 6 | a prompt with a Bash call; the server answers a deny | the refusal text on screen; the marker file absent; one request in `requests` |

Points to mind. The session must be saved for case 5: the scenarios use "a scripted model that reasons and saves its session"; read how that profile sets its arguments in `features/support/world.ts`. The slow command is the wait loop of `run-effort.feature:172`, which ends when its marker file is deleted. Wait for a **state**, not a time: the footer's old text can still stand, so wait for the reply first. The HTTP hook needs its URL in `allowedHttpHookUrls` if a list is set, and loopback is allowed by default (D-RG11-02, D-RG11-03). Signal only `piPid`. The result goes into `17-TERMINAL-CHECK.md` with the screen lines; the driver and pictures are not committed.

## Standard Stack

No new library. The phase uses what the repository has: Node (`v26.15.1` here, CI on 24), `node:test`, cucumber-js through `scripts/cucumber.mjs`, mdformat and markdownlint through pre-commit, Prettier for `.ts`.

## Package Legitimacy Audit

This phase installs no package. None checked, none removed, none flagged.

## Architecture Patterns

### System Architecture Diagram

```text
 typed /skill or model reads SKILL.md
            |
            v
 skill hook overlay (once copies) ---> router ---> dispatch.ts
                                                     |
                 +------------+-----------+----------+-----------+
                 v            v           v          v           v
              command        http       prompt     agent      mcp_tool
                 |            |           |          |           |
                 | succeeded  | succeeded | MISSING  | succeeded | succeeded
                 +------------+-----------+----------+-----------+
                                          |
                                          v
                    "succeeded" in result ? --yes--> spendOnceHooks --> hook gone
                                          |
                                          no --> hook stays

 plugin source (disk) --/claude:plugin reinstall--> per scope: resolve -> swap
                                                    -> <scope>/hooks/<plugin>/hooks.json
                                                    -> /reload -> routing table -> hook runs
```

### Pattern 1: append, do not insert, in feature files

The compatibility pages cite scenarios by line. A scenario inserted in the middle of `features/skill/hooks.feature` moves every later reference in `docs/hooks-compatibility.md`. Append at the end, or use a new file.

### Pattern 2: evidence at the place where it is read

Put a measured upstream rule into the `docs/research/claude-*.md` page with version and date, and only its effect into the compatibility page.

### Anti-Patterns to Avoid

- **Copying a status from a phase summary into the closing table.** CONTEXT forbids it, and FMRUN-02 shows why.
- **A step that writes a staged `hooks.json` by hand.** The install and republish method gives the same files through production code.
- **Calling an upstream oddity a bug** in a page or a decision. State what was measured.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
| --- | --- | --- | --- |
| Old staged copies | a file writer or a state rewriter | install with `--partial`, republish | Three scenarios prove it |
| Terminal control | tmux, `script`, a new driver class | `PiTuiSession` | Isolation, cleanup and screen parsing are done |
| Local HTTP hook target | a new server | `startHttpHookServer` | Keeps the requests |
| Link and line checks | reading by eye | a throwaway script that resolves every `](…)` and `feature:<n>` | It found the one dead name in seconds |

## Runtime State Inventory

| Category | Items found | Action |
| --- | --- | --- |
| Stored data | `<scope>/pi-claude-marketplace/hooks/<plugin>/hooks.json`, skill and agent files, and record fields that an earlier release wrote | None in code; the user runs the bare reinstall (D-RG17-01). No generation change |
| Live service config | None: the extension has no service | - |
| OS-registered state | None | - |
| Secrets and variables | None renamed | - |
| Build artifacts | None; the three moved files are Markdown and a patch that no script reads | follow the references above |

## Common Pitfalls

1. **`update` as the cure.** At the same version it stages nothing. Every page must name `reinstall`.
2. **The `once` scenario with no matcher.** Use `Bash`. Without a matcher Claude Code itself does not remove the hook, and the scenario would pin a difference.
3. **A scenario that passes without the fix.** Revert `succeeded: true` and see it fail with two model calls.
4. **Stale fragments in the merged install section.** Nine places change; search again for `reinstall` and `earlier` in the page afterwards.
5. **`docs/output-catalog.md` and `docs/json-output.md` are build inputs**; the other pages are not. The commit hook runs the checks for the first two.
6. **mdformat, not Prettier**, formats Markdown.
7. **Two plans in one file.** `BACKLOG.md`, `PROJECT.md` and `docs/hooks-compatibility.md` each attract several plans. Give each one owner.
8. **`docs/research/parity-gaps/skills-commands.md`** writes paths with a `REPO/` prefix: a search for a relative link misses it.
9. **REQUIREMENTS.md is parsed by GSD.** Add the section after `## Traceability` and run a requirements query afterwards.

## Code Examples

The prompt fix, in the style of `dispatch-agent.ts`:

```ts
// bridges/hooks/dispatch-prompt.ts, decide()
if (verdict.ok) {
  return { kind: "noop", succeeded: true };
}
```

`exec-result.ts` allows it: `/** D-RG10-03: the run is a success that removes a skill's `once` hook. */ readonly succeeded?: true;`.

## State of the Art

| Old statement | Now | Since |
| --- | --- | --- |
| "30 hook events" | 35 in the extension's table | Claude Code 2.1.332 added `PreSkillShellCommand`, 2.1.335 `Interrupt` |
| "11 admitted events" | 15 | Phases 3, 4 and 9 |
| "prompt `once` unmeasured" | removed after a success | measured 2026-12-23 on 2.1.357 |

## Suggested split into plans

Files are disjoint. A plan of wave 2 may read what wave 1 wrote.

| Plan | Wave | Content | Files |
| --- | --- | --- | --- |
| 17-01 | 1 | Prompt `once`: fix, unit test, scenario. With an answer to Open Question 1, also the every-tool limit with its scenario (then as 17-01b, its files are apart) | `bridges/hooks/dispatch-prompt.ts`, its test, `features/skill/hooks.feature`; 17-01b: `orchestrators/run-settings/{limit-rules,tool-limits,mcp-limits}.ts`, their tests, `features/skill/run-tool-limits.feature` |
| 17-02 | 1 | The repair scenario | new `features/plugin/reinstall-earlier-installation.feature` |
| 17-03 | 1 | The table of 20 fields, the comment | `test/domain/invocation-frontmatter.test.ts`, `domain/invocation-frontmatter.ts` (comment only) |
| 17-04 | 1 | Drafts, the three moves, the backlog, the references in research and the parity PRD | `.planning/upstream/`, `.planning/milestones/withdrawn-pi-requests/`, `.planning/BACKLOG.md`, `docs/prd/parity-gaps-prd.md`, `docs/research/parity-gaps/skills-commands.md` |
| 17-05 | 2 | The hook page and the research pages | `docs/hooks-compatibility.md`, `docs/research/claude-*.md` |
| 17-06 | 2 | The output catalog | `docs/output-catalog.md` |
| 17-07 | 2 | The other guides and front pages | `docs/{skills-commands,agents,mcp}-compatibility.md`, `README.md`, `README.es.md`, `CHANGELOG.md`, `docs/prd/pi-claude-marketplace-prd.md`, `docs/competitive-analysis/pi-code.md` |
| 17-08 | 2 | Decision rows and maps | `.planning/PROJECT.md`, `.planning/codebase/*.md` |
| 17-09 | 2 | The terminal check | `17-TERMINAL-CHECK.md` only |
| 17-10 | 3 | Closing states, the ticks, the last search over the documents | `.planning/REQUIREMENTS.md` |

Order: 17-05 and 17-07 link to the drafts of 17-04 and describe the fix of 17-01. 17-07 links to the new section of 17-05, so fix its heading in the plan (proposal: `## Plugins that an earlier release installed`). 17-10 reads everything. If 17-01b is declined, 17-07 states the difference and 17-04 adds a backlog entry.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | A row may hold two states (`1 + 3`) | Requirement evidence | The table must be written again |
| A2 | The grouping of SAGAP-02, 04, 05, 06 into one file | Drafted requests | A maintainer of pi-subagents wants smaller requests; only a split |
| A3 | Pi's aborted run is a sufficient signal for `Interrupt` with source `user` | Backlog | The new entry promises too much; word it as "could" |
| A4 | The every-tool limit fits in three files | 1c | 17-01b grows; the guards of forks and agent hooks need more |
| A5 | The repair scenario needs no new step | The repair command | One step more; the scenario was not run here |

## Open Questions

1. **`disallowed-tools: "*"` and `"mcp__*"` in a skill limit nothing here and everything in Claude Code.** CONTEXT rules out new run-time behavior, but FMRUN-02 says that the model cannot call the named tools, and D-RG5-04 says that a limit must not fail open. Recommendation: fix it now as 17-01b, because it is a restriction that silently does not hold. Otherwise: a backlog entry, a line in the guide and a decision row, and FMRUN-02 closes with that note.
2. **A skill's `Stop` prompt hook without `once` ends after its first `ok: true` in Claude Code, and `once` on tool events needs an exact matcher.** Recommendation: record both as measured differences with a decision ID, change nothing. In each case the user's guard runs at least as declared.
3. **`*` or `mcp__*` in an agent's `disallowedTools`.** Recommendation: record (section 1b). The strict parity rule would follow Claude Code for `*, Read`; that is one line and a scenario.
4. **"Pending the maintainer's review"** on four places of the hook page and in every D-RG row. The milestone closes with that text or after a review. Recommendation: remove it from the user page, keep it in `PROJECT.md`.

## Environment Availability

| Dependency | Needed by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | all | yes | 26.15.1 | - |
| Python 3 | the PTY bridge | yes | 3.15.3 | - |
| Chromium for Playwright | pictures of the terminal check | yes, in the browser cache | 1243, 1259 | `screenLines` as text is enough |
| Companions in `node_modules/.cache/optional-peers` | cucumber | yes | the floors | `scripts/install-test-peers.mjs` (network) |
| Claude Code 2.1.357 and the rig | a repeat of the measurement | yes | 2.1.357 | the results above |

Nothing is missing.

## Validation Architecture

### Test Framework

| Property | Value |
| --- | --- |
| Framework | `node:test`; cucumber-js |
| Config file | `cucumber.json`; no file for `node:test` |
| Quick run, unit | `npm run test:coverage:direct -- <source or test path>` |
| Quick run, behavior | `npm run test:cucumber:profile -- --profile adapter features/<file>.feature` |
| Documents under test | `npm run test:unpaired` |
| Full suite | `npm run check` |

Never run `node --test` with an empty list of files. Use a hermetic home: the npm scripts do.

### Phase Requirements to Test Map

| Req | Behavior | Type | Command | Exists |
| --- | --- | --- | --- | --- |
| HSRC-06 | one bare reinstall gives two plugins in two scopes their hooks | behavioral (adapter profile; the builtin profile runs only tagged scenarios) | `npm run test:cucumber:profile -- --profile adapter features/plugin/reinstall-earlier-installation.feature` | no, 17-02 |
| FMRUN-08 | the lines for all 20 fields, both kinds | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` | table no, 17-03 |
| FMRUN-06 | a skill's `once` prompt hook stops after a success | behavioral and unit | `… features/skill/hooks.feature`; `… bridges/hooks/dispatch-prompt.ts` | no, 17-01 |
| FMRUN-02 | `*` refuses every tool, if accepted | behavioral and unit | `… features/skill/run-tool-limits.feature` | no, 17-01b |
| GAPS-01 | 45 rows, each with a state, each named file exists | script, not committed | count the rows; `test -e` for each path | no, 17-10 |
| GAPS-02 | only companions in `.planning/upstream/`; every SAGAP entry links a file | script, not committed | the `ls … \| grep -v` line above; `grep -c` of the links | no, 17-04 |
| GAPS-03 | the catalog stays in line with the tests; links resolve; no stale line | unpaired tests, throwaway link script, reading | `npm run test:unpaired` | in part |
| GAPS-04 | the entries exist | `grep` in `BACKLOG.md` | - | no, 17-04 |
| GAPS-05 | floors agree | unit | `npm run test:unpaired` (`test/architecture/peer-floor.test.ts`) | yes |
| real Pi | the footer returns; the HTTP hook blocks | manual driver, not committed | `node $TMPDIR/p17-terminal/check.mjs` | no, 17-09 |

### Sampling Rate

- **Per task commit:** the quick command of the row; for a document, the pre-commit hooks.
- **Per wave merge:** `npm run check` when the wave changed a build input (wave 1 and 17-06), as `.agents/skills/local-verification/SKILL.md` says.
- **Phase gate:** `npm run check` green on the combined tree.

### Wave 0 Gaps

None for the framework. Each new test belongs to the plan that needs it. For each scenario, record the failing run without the change.

## Security Domain

| ASVS category | Applies | Control |
| --- | --- | --- |
| V2, V3, V6 | no | the phase changes no sign-in, session or cryptography |
| V4 Access control | yes | the tool limits of a skill (section 1c); refuse in the early and the late judge |
| V5 Input validation | yes, unchanged | the hook verdict reader and the frontmatter parser |

| Pattern | STRIDE | Mitigation |
| --- | --- | --- |
| A guard that is spent too early: a failed or denied prompt check counted as a success | Elevation of privilege | `succeeded` only in the `verdict.ok` branch; tests that a denial, a failure and an unreadable reply keep the hook |
| A limit that fails open (`*`) | Elevation of privilege | Open Question 1 |
| A document that names a cure that does nothing (`update`) for a missing guard hook | Repudiation, and a false sense of safety | the one section, with the scenario behind it |
| The terminal driver reaching the real home | Information disclosure | `PiTuiSession` with a sandbox under `$TMPDIR` |

## Project Constraints (from CLAUDE.md)

- Work on `features/runtime-gaps`, never on `main`. No `--no-verify`, no rebase, no rewrite of history.
- Commits follow `.agents/skills/committing/SKILL.md`.
- A user-visible change to `/claude:plugin` ships with a cucumber scenario that fails without it.
- `npm run check` at the phase gate. A passing commit hook does not satisfy a GSD gate.
- A divergence from Claude Code needs a decision with an ID or a named Pi gap. "Upstream looks wrong" goes to the user as a question.
- When a decision amends a constraint in `PROJECT.md`, its ID goes into the constraint and the detail into the row.
- Every plan summary has `## Threat Flags`, also when the answer is "None".
- `windows append` descriptions start with `[runtime-gaps]`; do not edit `WINDOWS.md` by hand.
- Comments and test titles cite durable IDs, no phase or plan numbers.
- Text: `simple-english` and `humanizer`; the `readme` skill for both READMEs together; the `changelog` skill for the changelog.
- No emojis, no `console`, no direct process output in the extension.

## Sources

### Primary (HIGH confidence)

- Claude Code 2.1.357, run offline: `/var/tmp/rg/p17-research/cc2/A.out`, `B.out`, `runs/`.
- This repository at `7ad8e8ac`: the files named above.
- `17-CONTEXT.md`, `17-UPSTREAM-PROBE.md`.
- `@earendil-works/pi-coding-agent` 1.9.1 in `node_modules` (footer).

### Secondary (MEDIUM confidence)

- `.planning/BACKLOG.md`, `.planning/PROJECT.md` for the grouping and the states.

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**

- Measurements: HIGH, each with a control. The cells of the table that were not run say so.
- Code facts: HIGH. The repair scenario and the terminal driver were designed from the code and not run, because a full check used the tree.
- Document inventory: HIGH for what is listed. A reader can still find more in `claude-hooks-vs-pi-events.md`, which is long and partly dated on purpose.
- Closing states: MEDIUM; the scenario titles were read, not the results.

**Research date:** 2026-12-23
**Valid until:** the next Claude Code release for the measured rules; the next commit to a named file for the line numbers.
