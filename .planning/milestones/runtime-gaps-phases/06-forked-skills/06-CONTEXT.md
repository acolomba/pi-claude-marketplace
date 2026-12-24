# Phase 6: Forked Skills - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

With pi-subagents loaded, a skill or command whose frontmatter says `context: fork` runs its body in a child, as in Claude Code 2.1.348, and the main conversation gets the result. A chain of children that skills start comes to an end.

Out of this phase:

- Any change or request to Pi (D-RG-02). A gap in pi-subagents may be named with a drafted request (backlog entries SAGAP-08 and up); nothing is sent.
- `model` in the frontmatter of a fork. Phase 7 owns the rule from Claude Code's model names to Pi models and adds it for a fork too. Its install warning stays until then.
- `hooks` in the frontmatter (Phase 10), and children that a hook starts (Phase 13, which reuses the delegation client and the depth marker).
- Agents in a project's `.claude/agents/`. The extension does not read Claude Code's files in place.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `06-UPSTREAM-PROBE.md` holds ten sandboxed runs of Claude Code 2.1.348 and three of Pi 1.9.1 with pi-subagents 0.89.2. One plan task copies it to `docs/research/claude-forked-skills.md`, with the versions and the date.
- No scenario pins an item of its "Not verified" list.

### What forks (D-RG6-01; FMRUN-04)

- Only the exact value `context: fork`. It counts for a typed skill, a typed command, and a skill or command that the model starts.
- The child gets the body as its task, with the arguments and variables filled in as for an inline run. For a skill, `Base directory for this skill: <dir>` and a blank line come first. A command's body has no such line. `${CLAUDE_SESSION_ID}` is the main session's id.
- The child sees nothing of the conversation: pi-subagents' `context: "fresh"`, not its `"fork"`.

### Background and foreground (D-RG6-02; FMRUN-04)

- In the terminal and in RPC mode, a fork runs in the background by default, and `background: false` makes it wait. The values that count as false are `false`, `"false"`, and `no`.
- In print and JSON mode, a fork always waits, as in Claude Code's `-p`. `ctx.mode` tells the modes apart; the probe file says that nothing does, and it is wrong there.
- A second start of a skill whose fork still runs waits, as in Claude Code.
- A waiting typed fork starts no model turn. Its result is shown to the user and is in the conversation for the next model call, together with the typed line. In print and JSON mode, the result must reach the output through the sanctioned channel (IL-2).
- A background fork shows that it runs, and its end wakes the model through pi-subagents' own completion notice. The wording is pi-subagents', not Claude Code's: a named difference.

### The agent (D-RG6-03; FMRUN-04)

- `agent: <plugin>:<agent>` is an installed plugin agent, by the name that pi-subagents knows it by.
- No `agent`, `general-purpose`, an unknown name, and a plugin's agent without its prefix all run as `general-purpose`, with one debug line, as in Claude Code. `general-purpose` is pi-subagents' `delegate`.
- `Explore` and `Plan` are read-only agents with the tools `read, grep, find, ls, bash`, which this extension registers with pi-subagents at run time, with short prompts of its own. Claude Code's prompts are not copied. If the research finds that a runtime agent does not work in one of the lanes, the fallback is `scout`, with its `write` tool named as a difference.
- The two subagent hook events name the agent by Claude Code's name: `general-purpose`, `Explore`, `Plan`, or `<plugin>:<agent>`.

### The settings that a fork passes on (D-RG6-04; FMRUN-04, FMRUN-01, FMRUN-02)

- The skill's `effort` wins over the agent's. The words are those of D-RG5-02.
- The skill's `disallowed-tools` hold in the child where this extension runs in it. The main session gets neither setting from a fork.
- `allowed-tools` does nothing, as in Claude Code, where it does not narrow the agent's tools.

### Without pi-subagents (D-RG6-05; FMRUN-04)

- The body runs in the main session, like a skill with no `context`, with its Phase 5 settings, and one notice says so.
- "Loaded" means that pi-subagents answers on its event bus, not that a tool named `subagent` exists.

### Depth (D-RG6-06; HTYP-08)

- A fork starts only from a session that is not itself a pi-subagents child. Inside a child, pi-subagents has no listener, so no fork can start there: the body runs inline in that child, with a notice. A chain of forks therefore ends at one level.
- Claude Code has no limit here: two skills that start each other ran to 643 levels. The requirement asks for a limit, so this difference is wanted.
- The marker is `PI_SUBAGENT_CHILD`, which the code reads already (D-MB-12).
- A skill that is started again inside its own fork gets Claude Code's refusal text when the code can tell.

### Install (D-RG6-07; FMRUN-08 in part, amends D-CF1-05)

- `context`, `agent`, and `background` leave the list of dropped fields. `context: fork` on a plugin marks the row `{requires pi-subagents}` when the companion is missing, as the hooks of D-RG4 do, because the skill then runs in another way.
- A `context` value other than `fork` is named at install, like the effort value of D-RG5-06, if that fits the existing function.

### Questions for the research

- **R-Q1, a better foreground lane.** A child of a delegation runs in pi's process and loads no extension, so it has no plugin MCP tools, no plugin hooks, and no tool limits. Can a waiting fork instead be a background run (RPC `spawn`) whose end this extension awaits (`subagent:async-complete`, the run's `status.json`), so that the child has all of them? Can pi-subagents' completion notice be kept from waking the model for such a run (an option of the spawn, a field of the notice, a `consume` or `ack` on the bus, Pi's `message` or `context` events)? Compare both lanes: what the child has, the delay, cancellation, the two subagent events, the limits, print mode. Recommend one.
- **R-Q2, a fork that the model starts.** Can `run_plugin_command` await a fork from its `execute`, with the abort signal as cancellation? Can the read of a staged `SKILL.md` do it in `tool_result`, and what does the model then see in place of the file? In the background, the tool result says that the fork was launched.
- **R-Q3, stopping.** How can the user stop a waiting typed fork in the terminal (a terminal input listener, a status line, a shortcut)? What does Pi show while an `input` handler waits, and what can the extension show (a status, a working message)?
- **R-Q4, the result in the conversation.** `pi.sendMessage` with no turn in each mode; a renderer; the typed line, which Pi does not record for a handled input; print and JSON output; a session that holds nothing else yet.
- **R-Q5, hooks.** Does the child's own lane (HEVT-05, HEVT-06) run in an RPC child? If the foreground lane stays a delegation: how does the observer of Phase 4 follow it? In Claude Code, the main `Stop` hooks run after a waiting typed fork, with the fork's result as `last_assistant_message`. What would it take here, and what does a block do?
- **R-Q6, runtime agents.** Names, case, collisions with a user's own agents, each lane, `/reload`, and the second load of the extension in a child.
- **R-Q7, the limits of a background child.** Phase 5 carries them in `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, which a runner copies at its start. When exactly does an RPC `spawn` read the environment, so that the variable can be set for one launch only, also while another run with limits is open?
- **R-Q8, failures.** A child that fails, has no text, or times out, and a `spawn` that pi-subagents refuses (its depth limit, its spawn budget): the texts for the user and the model, from Claude Code where they were probed.

### Rulings after the research (R1 to R12)

`06-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, two lanes.** A waiting fork is a structured delegation. A background fork is an RPC `spawn`. pi-subagents always wakes the model at the end of a `spawn`, so a waiting fork cannot use it (SAGAP-08, drafted). The `pi.idle-wake.v1` reservation is not used.
- **R2, one agent per fork.** Each fork runs a runtime agent that this extension registers for that fork and removes when it ends, also when it fails. `general-purpose` is a copy of the fields of `delegate` with a short prompt of this extension, `Explore` and `Plan` are the read-only definitions of D-RG6-03, and `<plugin>:<agent>` is a copy of the generated agent file, with the same prompt and tools. This replaces the one registration per session. Names are unique, at most 128 characters, and start with Claude Code's agent name, so a person can read them. The child's prompt names the copy, and a user's pi-subagents override of the original name does not apply: two named differences.
- **R3, the limits hold in both lanes.** A waiting child loads a small child-only entry of this extension through `subagentOnlyExtensions`. The entry does one thing: it judges each tool call with the judge of Phase 5, against the skill's `disallowed-tools` and the rules of an open main record. It is never listed in `pi.extensions`. Its launch data goes through one registry on `globalThis`, under a key of this extension, found by the child's agent name. With no data for its name, it refuses every tool call (R11 of Phase 5).
- **R4, a background fork gets its data in `extensionBindings`** at the top level of the `spawn` parameters: Claude Code's agent name, the skill's name, and the limits. No variable of the main process changes, and launches need no queue. Data over 16 KiB fails the launch with a message. The child adds the rules that it inherits through `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`. Its agent has no `subagentOnlyExtensions`, because the whole extension loads there.
- **R5, effort** travels in both lanes as the `thinking` of the agent's definition, through the words and the levels of D-RG5-02. It never lands on `off`.
- **R6, plugin hooks and plugin MCP tools in a waiting child are not in this phase.** The main session runs `SubagentStart` and `SubagentStop` or `StopFailure` for it as an observer. The docs call this work that is not built, not a gap of pi-subagents. The same correction goes to `docs/hooks-compatibility.md` and SAGAP-01: the recorded reason ("no signal of its own") is wrong, because a child-only entry needs none. A backlog entry holds the work: FGCHILDHOOK-01.
- **R7, print mode.** Pi gives an extension no way to print a result in `-p`: `ctx.ui.notify` does nothing there. The result goes out on the same notify path as every notice, and into the session. JSON mode shows it as a message event. The docs name the Pi limit. No model turn starts for it, and nothing writes to stdout (IL-2).
- **R8, the main `Stop` after a waiting typed fork** is built, with the fork's result as `last_assistant_message`, if the settle code gives an entry without a rewrite. A block starts one turn, as in D-PG5-01. If the planner finds a rewrite, it says so, and the difference is named.
- **R9, stopping.** In the terminal, Escape stops a waiting typed fork, and the footer says so. In RPC mode nothing can stop it: a named difference. The wait also ends at `session_shutdown`, because pi-subagents then drops the request with no answer. No time limit of this extension's own.
- **R10, "still runs" lives in memory.** After `/reload`, a second start does not wait. The docs say so.
- **R11, failures.** When the agent cannot be registered or pi-subagents refuses the launch, the fork fails with the reason. It never runs without its limits or under another agent. When pi-subagents does not answer at all, D-RG6-05 applies (inline, with a notice). A child without text gives `Command completed`. A failure shows the first paragraph of pi-subagents' error.
- **R12, size.** Nine small plans at most (amended after the plan check, which found two plans too large for one context): the tracer; the agents and effort; the limits in a waiting child; the model's start points and typed commands; the child side and the launch side of the background lane; the print notice and Escape; install; docs and records. R8 is left out, because the settle code gives no entry without a rewrite, and the docs name the difference. Planning waits until plans 05-03 to 05-06 are built, because this phase calls their code.
- **R13, a child entry that does not load** (added after the plan check). pi-subagents skips a `subagentOnlyExtensions` file that fails to load, with no error. So the entry leaves a mark when it has read its launch, and the runner looks for the mark at the first update that shows work of the child, and again at the end. With no mark, a fork that carries a rule is cancelled and fails with its reason.

### Decisions with an ID

All are settled autonomously and wait for the maintainer's review: D-RG6-01 to D-RG6-07, as named in the headings above.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/phases/06-forked-skills/06-UPSTREAM-PROBE.md`
- `.planning/phases/05-skill-effort-and-tool-limits/05-CONTEXT.md` (D-RG5-01 to D-RG5-07, R1 to R24) and the summaries of its plans
- `.planning/ROADMAP.md` Phases 6, 7, 10, and 13; `.planning/REQUIREMENTS.md` FMRUN-04, HTYP-08
- `.planning/PROJECT.md`: D-RG-01, D-RG-02, D-RG4-01 to D-RG4-05, D-CF1-03, D-CF1-05, D-PG3-04, D-PG6-01, D-MB-12
- Source: `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `edge/command-tool.ts`, `edge/skill-read.ts`, `orchestrators/skill-invocation.ts`, `orchestrators/command-invocation.ts`, `platform/subagent-bus.ts`, `platform/subagent-child.ts`, `bridges/hooks/subagent-lifecycle.ts`, `bridges/hooks/subagent-start.ts`, `domain/invocation-frontmatter.ts`, `domain/components/hooks/pi-subagents-need.ts`

</canonical_refs>

<deferred>
## Deferred Ideas

- A fork's `model`: Phase 7.
- A deeper chain, if a hook's child needs one: Phase 13.

</deferred>
