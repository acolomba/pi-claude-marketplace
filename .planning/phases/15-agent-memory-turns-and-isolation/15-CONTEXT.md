# Phase 15: Agent Memory, Turns, and Isolation - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning

<domain>
## Phase Boundary

A plugin agent's `memory: user` and `memory: project` work through the memory field of pi-subagents. `memory: local`, `maxTurns`, and `isolation` stay dropped fields, each with a recorded reason.

Out of this phase: any change to Pi (D-RG-02); Claude Code's own memory folders.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Decision index

- **D-RG15-01:** `memory: user` and `memory: project` become the memory field of pi-subagents, with a path for each agent of a scope, in Pi's folders. `read`, `write`, and `edit` join the agent's own tool list. Uninstall leaves the memory.
- **D-RG15-02:** `memory: local` is dropped with a warning, because pi-subagents has no such scope. A drafted request asks for it.
- **D-RG15-03:** `maxTurns` is dropped with a warning, because pi-subagents has no turn limit. A tool budget does not stand in for it.
- **D-RG15-04:** `isolation: worktree` is dropped with a warning, because pi-subagents refuses a project with uncommitted changes. A drafted request asks for a default for one agent.

### Upstream evidence

- `15-UPSTREAM-PROBE.md`, Claude Code 2.1.348 and pi-subagents 0.89.2. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### Memory (D-RG15-01; AGFD-01)

- The generated agent file gets `memory: {scope, path}`. The path is `<plugin>-<agent>`, the form of Claude Code's folder name. Each character outside `[A-Za-z0-9_-]` becomes `-`, and such a name gets a short code at its end (`acme-v1-2-5e6ff6bf` for `v1.2`), so two agents of one scope never share one path. Across the user scope and the project scope two agents can share one, as in Claude Code.
- The folders are Pi's: `.pi/agent-memory/` and the user's `agent-memory/`. pi-subagents cannot point at Claude Code's folders, so an agent starts with no memory from Claude Code.
- `read`, `write`, and `edit` join an agent's own tool list, as in Claude Code, because the memory needs them.
- The size limits and the text in the prompt are pi-subagents': named differences.
- `CLAUDE_CODE_DISABLE_AUTO_MEMORY` is not read. A generated file is made at install, and the variable belongs to a session.
- Uninstall leaves the memory, as it leaves every file that an agent wrote.
- A runtime agent cannot hold `memory`, so a fork (Phase 6, R2) of an agent with memory runs without it: a named difference.

### `memory: local` (D-RG15-02)

- Dropped with the existing warning. pi-subagents has two scopes. A drafted request covers the third (AGTMEM-01). Putting it into the project's folder would make private notes part of the repository.

### `maxTurns` (D-RG15-03; AGFD-02)

- Dropped with the existing warning: a gap of pi-subagents, with the drafted request that Phase 13 shares.
- A budget of N tool calls is not the same: an agent often makes several calls in one turn, so it would stop too early, and the parent would see a normal result.

### `isolation: worktree` (D-RG15-04; AGFD-02)

- Dropped with the existing warning, by decision and not because there is no way. A rewrite of the model's `subagent` call to `worktree: true` works, but pi-subagents refuses to start with uncommitted changes, where Claude Code starts. It returns a patch and not a branch, and it does not reach workflow children. A drafted request asks for a default for one agent that allows uncommitted changes.

### Install

- `memory` leaves the dropped list for the two scopes that work. The warning for the rest keeps its form.

### Settled after the research

`15-RESEARCH.md` answers the two questions this file left open: `Write`, `Edit`, and `Read` join an explicit tool list only, before the deny list applies, and neither the agents index nor the generation of `state.json` changes. These choices are visible to a user:

- An agent with memory whose own tools all lack a Pi form, or whose tool list is blank, installs with the three tools. Today it is refused. Claude Code gives it the same three tools.
- `memory: local` and every value that is not exactly `user` or `project` keep the line `dropped fields: memory`, with no reason in it. The document page gives the reason.
- A fork of an agent with memory keeps the three tools and has no notes.
- pi-subagents reads a project's notes in a project that the user does not trust, too. Pi does the same with `AGENTS.md`. The extension documents this and does not block it: the maintainer keeps Pi's security model as it is.
- An agent that was installed earlier gets its memory after `reinstall`, or after an update to a new version. No marker says so.
- A short page, `docs/agents-compatibility.md`, tells a user where the notes are, how to remove them, and what differs. Both READMEs link to it.
- `memory: [project]` works here. Claude Code ignores it.

</decisions>

<canonical_refs>
## Canonical References

- `15-UPSTREAM-PROBE.md`; `13-CONTEXT.md` (the shared request); `.planning/BACKLOG.md` AGTMEM-01
- Source: `bridges/agents/convert.ts`, `bridges/agents/frontmatter.ts`, `bridges/agents/grant-forms.ts`, `persistence/agents-index-schema.ts`

</canonical_refs>
