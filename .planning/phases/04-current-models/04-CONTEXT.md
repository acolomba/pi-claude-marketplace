# Phase 4: Current Models - Context

**Gathered:** 2026-12-26
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A Claude model name in a skill, a command, an agent, a call that starts an agent, or a hook matcher means the same model as in Claude Code 2.1.358 (PMDL-01 to PMDL-04). `CLAUDE_CODE_SUBAGENT_MODEL` works. Three small safety fixes that Phase 2 found land here too, because the first pull request follows this phase.

Out of this phase: other fields of an agent (Phases 13 and 14), the rest of PENF-03 (Phase 7), the four ways past a guard of tool calls (question Q16), and new text for the install notes of question Q12.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

### Decision index

- **D-CPL4-01:** An agent runs on the model of its frontmatter with no flag.
- **D-CPL4-02:** The aliases select what Claude Code 2.1.358 selects.
- **D-CPL4-03:** A family is resolved when the run starts.
- **D-CPL4-04:** `CLAUDE_CODE_SUBAGENT_MODEL` takes the place that Claude Code gives it.
- **D-CPL4-05:** A model that cannot run falls back and says so once.
- **D-CPL4-06:** The matcher table holds each name of 2.1.358.
- **D-CPL4-07:** Agents that are installed today.
- **D-CPL4-08:** The three early fixes.

### The model of an agent (D-CPL4-01, amends AG-7 and D-PG7-11)

- Claude Code runs an agent on its `model` with no question. So does a typed skill here (D-RG7-01). The flag `--map-model` has no counterpart upstream, and no recorded gap needs it any more.
- The flag stays accepted, so that a script or a habit does not break, and it changes nothing. Help and documentation say so. Its removal is a question for the maintainer.
- It costs money and quality when an author names a larger or a smaller model than the session's. That is what Claude Code does, and it stands in the CHANGELOG as a changed behavior.

### Aliases (D-CPL4-02)

- `opus`, `best` select Opus 5.6, `sonnet`, `opusplan` select Sonnet 5.6, each when Pi has the model and a key. The research pins the table against the documentation and the binary of 2.1.358.
- When Pi has a key for no provider that offers the newest version, the research says what Claude Code does (its providers differ in the default version). Take that, and else an older version of the same family before the session's model.

### At the run (D-CPL4-03)

- No fixed id is written at install for a family word. The research tries the routes with the real pi-subagents 0.91.0: a virtual model of Pi that each kind of child also sees (`pi.registerVirtualModel`, `child-hooks.ts`), or a `tool_call` handler that fills `model` of the call. Choose the one that covers the most ways to start an agent (single call, `tasks`, chain, workflow, fork, `/run`), and name what is left as a limit.
- An alias in the call that starts an agent works too.
- An agent of the family of the session's model runs on the session's model, as in Claude Code.

### The variable (D-CPL4-04)

- The order of the variable, the call, the frontmatter (`inherit` included) follows Claude Code 2.1.358. D-PG7-11 says that `inherit` ranks above the variable; check it again.

### A model that cannot run (D-CPL4-05)

- As D-RG7-03 for a skill: the agent runs on the session's model, with one warning. When Claude Code does something else, its behavior wins if Pi allows it.

### The matcher table (D-CPL4-06)

- `claude-model-names.ts` is pinned to 2.1.358 and holds `claude-opus-5-6` and `claude-sonnet-5-6`. `resolveClaudeModel` uses the same table, so both land together.

### Agents installed today (D-CPL4-07)

- No change of `schemaVersion` (GEN-01) unless nothing else works. An agent file that an earlier release wrote gets the new behavior at the latest with `/claude:plugin reinstall` or an update. A way that needs no command is better when it breaks no rule about loads (APL-D1).

### Early fixes (D-CPL4-08)

- **BAREPLUGINSRC-01:** a text source of a plugin entry that is no relative path starting with `./` is refused as Claude Code refuses it. An object source and `marketplace add owner/repo` stay.
- **PATHRULE-01:** path rules of a hook's `if` and of `disallowed-tools` follow the gitignore patterns of Claude Code for all points of the backlog entry that the research confirms.
- **The token part of PENF-03:** a hook process does not get `CLAUDE_CODE_OAUTH_TOKEN` and the other variables that Claude Code removes for hooks. The shell prefix stays in Phase 7.

### Proof

- A cucumber scenario for each change that a user can see, and each fails without the change. The rows of the ledger that name PMDL-01 to 04 and the limits of the three fixes change state in the same plan as the code.
- The files touched here are hot: `domain/claude-model.ts`, `bridges/agents/`, `bridges/hooks/if-field/`. Trace the callers first.

### Claude's Discretion

- The split into plans, the module layout, and the wording of notices in the style of the existing ones.

</decisions>
