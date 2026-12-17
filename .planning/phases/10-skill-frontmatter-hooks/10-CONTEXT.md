# Phase 10: Skill Frontmatter Hooks - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

The `hooks` of a plugin skill's frontmatter become active when the skill starts, and stay active until the session ends or is replaced.

Out of this phase: skills that no plugin owns; `PreSkillShellCommand` (backlog); any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `10-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### What starts them (D-RG10-01; FMRUN-06, amended)

- A typed skill: after the `UserPromptSubmit` and `UserPromptExpansion` hooks of the starting line, which do not see them.
- The model's read of the skill's staged `SKILL.md`. It is Pi's form of Claude Code's `Skill` call, as in D-RG5-05.
- **A command never registers hooks**, typed or started by the model. Claude Code ignores `hooks` in a command file. FMRUN-06 and the roadmap name `run_plugin_command`: both get an amendment, and install keeps naming `hooks` as a dropped field for a command.
- A fork registers none, in the child and in the main session. Nor does a skill that an agent preloads, nor any start inside a child. The active hooks do not run for a child's events.

### How long (D-RG10-02)

- They stay for later prompts, over a compaction, and over `/reload`. A new session, a resume, a fork of the session, and the end of Pi remove them.
- `/reload` builds a new hooks runtime, so each start is written to the session file, and only a `session_start` with the reason `reload` reads it back. The skill's file is read again then. A plugin that is gone or disabled gives nothing back.
- A disable, an uninstall, or an update takes effect at `/reload`, as for the plugin's other hooks.

### Which hooks (D-RG10-03)

- Every event that the extension admits, except those that Claude Code registers from a skill and never runs: `SessionStart`, `SubagentStart`, `SubagentStop`, and `Notification`. The hook types are those that the plugin's own hooks support at that time.
- `once: true` removes a hook after its first run that succeeds (the research settles what counts as success). A second start of the skill arms it again. `once` in a plugin's `hooks.json` does nothing, as today.
- The same skill started twice gives one copy. A command that also stands in the plugin's `hooks.json` runs once, by the existing rule of D-CF5-10. The plugin's own hooks come first.
- A command of a skill's hook gets `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR`, and not `CLAUDE_PLUGIN_DATA`. One that names `${CLAUDE_PLUGIN_DATA}` is refused with Claude Code's text.
- Claude Code's limits: 1,024 hooks and 16,384 characters, as the research confirms them.
- The trust gate and the off switch of the plugin's other hooks apply unchanged.

### Bad values (D-RG10-04)

- A `hooks` value that is not a mapping gives no hooks, and the skill still runs. An unknown event drops that entry. Install names both, in the words of the existing hook reasons.

### Install (D-RG10-05; FMRUN-08 in part, amends D-CF1-05)

- `hooks` leaves the dropped list for a skill and stays for a command. A hook in a skill that this extension cannot run degrades the plugin as the same hook in `hooks.json` does (`--partial`, the `info` breakdown). The research checks that this fits the resolver.

### Questions for the research

- What counts as success for `once`, the limits, and `/clear` beside Pi's `/new` (from documents and one or two sandboxed runs).
- The overlay: where it joins the routing table, how it stays apart from the fills of a load, and how the epoch guard, the dedupe, and the environment of a command treat it.
- The session entry: its shape beside the Phase 5 entry, the boundary of a session, and what a forged entry could do. It names a skill of an installed plugin and never holds a command.
- The order in a run: a `PreToolUse` hook of a skill that the model reads in the same batch of tool calls.

</decisions>

<canonical_refs>
## Canonical References

- `10-UPSTREAM-PROBE.md`; `05-CONTEXT.md` and summaries; Phase 2 summaries (`composeHooks`, `parseHooksValue`)
- `.planning/PROJECT.md`: D-RG2-01, D-RG2-02, D-CF5-10, D-CF1-05; `docs/hooks-compatibility.md`
- Source: `edge/skill-aliases.ts`, `edge/skill-read.ts`, `orchestrators/skill-invocation.ts`, `bridges/hooks/routing-state.ts`, `bridges/hooks/runtime.ts`, `bridges/hooks/dispatch.ts`, `domain/hooks-resolution.ts`, `domain/invocation-frontmatter.ts`

</canonical_refs>
