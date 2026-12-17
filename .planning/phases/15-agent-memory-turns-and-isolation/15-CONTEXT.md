# Phase 15: Agent Memory, Turns, and Isolation - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning (the probe is the research)

<domain>
## Phase Boundary

A plugin agent's `memory: user` and `memory: project` work through the memory field of pi-subagents. `memory: local`, `maxTurns`, and `isolation` stay dropped fields, each with a recorded reason.

Out of this phase: any change to Pi (D-RG-02); Claude Code's own memory folders.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `15-UPSTREAM-PROBE.md`, Claude Code 2.1.348 and pi-subagents 0.89.2. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### Memory (D-RG15-01; AGFD-01)

- The generated agent file gets `memory: {scope, path}`. The path is `<plugin>-<agent>`, the form of Claude Code's folder name, with each character that pi-subagents refuses replaced, and two agents never share one path.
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

### Questions for the planner

- Claude Code's rule for an agent whose tool list is absent, or that disallows `Write`.
- The nested block in the frontmatter writer, and the agents index: an old index row and an update of an installed plugin.

</decisions>

<canonical_refs>
## Canonical References

- `15-UPSTREAM-PROBE.md`; `13-CONTEXT.md` (the shared request); `.planning/BACKLOG.md` AGTMEM-01
- Source: `bridges/agents/convert.ts`, `bridges/agents/frontmatter.ts`, `bridges/agents/grant-forms.ts`, `persistence/agents-index-schema.ts`

</canonical_refs>
