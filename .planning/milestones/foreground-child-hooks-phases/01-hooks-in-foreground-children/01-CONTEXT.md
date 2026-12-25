# Phase 1: Hooks in Foreground Children - Context

**Gathered:** 2026-12-24
**Status:** Ready for research and planning
**Source:** the maintainer's decision of 2026-12-24 (D-RG17-16). The rest was settled without a discussion, because the maintainer asked for the work to run on to a pull request.

<domain>

## Phase Boundary

A plugin's hooks run inside a subagent that runs in Pi's own process while the main session waits for it. The requirements are FCH-01 to FCH-10 in `.planning/REQUIREMENTS.md`. A plugin's MCP tools in such a child, agent hooks inside a child, and any change to pi-subagents are out of scope.

</domain>

<decisions>

## Implementation Decisions

### Locked by the maintainer

- Item 10 of the review: plugin hooks run in the subagents that the main session waits for, before the branch ships (D-RG17-16).
- Nothing is sent to pi-subagents (D-RG-02).

### Locked by earlier decisions

- Claude Code's behavior is the default. `docs/research/claude-subagent-hooks.md` holds the evidence, and `docs/research/claude-forked-skills.md` holds the run of the child-only entry.
- Agent hooks run in the main session only (D-RG13-04), and an agent hook's child runs no plugin hook, as in Claude Code's guard against a hook that starts itself.
- A tool limit fails closed (T-06-12, D-RG5-04, D-RG6-04). The hooks code must not change that.
- Project trust and shared scope roots decide the hooks (D-LOC-01, D-SI-01).
- A background child already runs its hooks. Its behavior must not change.

### Direction to prove first

- pi-subagents loads a file named in an agent's `subagentOnlyExtensions` in that agent's children only. `fork-child.ts` is such a file for a waiting fork. The preferred design reuses the hooks bridge of a background child in that entry and adds no second dispatcher.
- The generated file of a plugin agent names the entry. An agent file that an earlier version wrote must get the entry without a reinstall, or its limit must be documented.
- The main session stops observing a child only after proof that the child's entry runs its hooks. Otherwise it observes as today, so no event is lost and none runs twice.
- An agent that no plugin installed, such as `delegate` or a user's own agent, is the open question. Look for a way that changes no file of the user and imports nothing of pi-subagents. With no way, document the limit with evidence.

### Settled after the research (2026-12-24)

These replace the parts of "Direction to prove first" that they contradict. `01-RESEARCH.md` has the evidence. The orchestrator chose them under the research recommendations, and the maintainer has not confirmed them yet. PROJECT.md records them.

- **D-FCH-01, reach:** the main session adds a small `child-hooks.ts` to pi-subagents' registry of required child extensions, which lives on `globalThis`. So the hooks run in every in-process child, those of `delegate` and of the user's own agents included, and no agent file changes. The adapter follows all six rules in the research. A conformance test guards the undocumented registry shape. No code imports pi-subagents.
- **D-FCH-02, dispatch:** the entry calls a factory that the main session puts on `globalThis`. The factory registers the existing hooks bridge on the child's `pi` with its own `HooksRuntime` of the kind "foreground child". It receives the main session's id, session file and event bus.
- **D-FCH-03, order in a fork:** `fork-child.ts` registers the early judge, then the bridge, then the late judge. `child-hooks.ts` stands aside there. If the factory fails, both judges still stand.
- **D-FCH-04, handshake:** the child leaves `ready`, `started` and `ended` marks. Without a mark the main session observes as today. Only a mark is proof.
- **D-FCH-05, agent hooks:** the launch of an agent hook's child gives no permission for hooks, so none run there.
- **Limits to document:** a foreground child inside a background child, children of pi-dynamic-workflows, a child under a ceiling with `denyExtensions`, async hooks that end with the child, a nested child that names its launcher as the session, and MCP tools of a plugin in a child.
- **Notices of a child:** show them through the main session if that is small. Otherwise document the limit.

### Discretion

- The shape of the handshake between the two sides, the names, the modules, and the split into plans.

</decisions>

<specifics>

## Known Hazards

- The child shares `process.env`, the working directory and `globalThis` with the main session, but gets its own copy of this extension's modules. `PI_SUBAGENT_CHILD` is not set there, and `isSubagentChild(process.env)` guards many paths of the hooks code.
- `CLAUDE_ENV_FILE`, the tables of async hook processes, the orphan reap, saved hook output and the idle clock belong to the main session.
- `SessionStart`, `SessionEnd`, `UserPromptSubmit` and the other session events must not run for the child.
- `session_shutdown` of the child must not stop the main session's hooks.

</specifics>

<deferred>

## Deferred Ideas

- MCP tools of a plugin in a foreground child.
- `isolation: worktree` (AGTWORKTREE-01).

</deferred>
