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
- **D-CPL4-09:** What the research settled.

### The model of an agent (D-CPL4-01, amends AG-7 and D-PG7-11)

- Claude Code runs an agent on its `model` with no question. So does a typed skill here (D-RG7-01). The flag `--map-model` has no counterpart upstream, and no recorded gap needs it any more.
- The flag stays accepted, so that a script or a habit does not break, and it changes nothing. Help and documentation say so. Its removal is a question for the maintainer.
- It costs money and quality when an author names a larger or a smaller model than the session's. That is what Claude Code does, and it stands in the CHANGELOG as a changed behavior.

### Aliases (D-CPL4-02)

- `opus`, `best` select Opus 5.6, `sonnet`, `opusplan` select Sonnet 5.6, each when Pi has the model and a key. The research pins the table against the documentation and the binary of 2.1.358.
- When Pi has a key for no provider that offers the newest version, the research says what Claude Code does (its providers differ in the default version). Take that, and else an older version of the same family before the session's model.
- **The order of the providers (amended 2026-12-27):** the session's provider first with every version of the family, newest first, and only then the other providers with a key. For a full id, the newer versions of the session's provider come after the older ones, nearest first. So an older version on the session's provider wins over a newer one elsewhere, and a prompt goes to another provider only when the session's has no model of the family.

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
- **Agent files without this extension (amended 2026-12-27):** a file that names one of our models (`claude-plugins/…`) starts only while this extension runs. When a user removes the extension, switches it off, or goes back to an earlier release, the files stay, and each of these agents fails to start with `Unknown subagent model …`. The decision row, `docs/agents-compatibility.md`, and the CHANGELOG name this and the ways out: uninstall or disable the plugins before you remove the extension, which takes their agent files away; run `/claude:plugin reinstall --keep-data` and `/reload` after a downgrade, which writes the files of that release; or give one agent a model of its own with `subagents.agentOverrides` in Pi's settings.

### Early fixes (D-CPL4-08)

- **BAREPLUGINSRC-01:** a text source of a plugin entry that is no relative path starting with `./` is refused as Claude Code refuses it. An object source and `marketplace add owner/repo` stay.
- **PATHRULE-01:** path rules of a hook's `if` and of `disallowed-tools` follow the gitignore patterns of Claude Code for all points of the backlog entry that the research confirms.
- **The token part of PENF-03:** a hook process does not get `CLAUDE_CODE_OAUTH_TOKEN` and the other variables that Claude Code removes for hooks. The shell prefix stays in Phase 7.

### After the research (D-CPL4-09)

- **Route:** virtual models of Pi under a provider id of our own, registered at `session_start` in the main session, in the factory of a background child, and through `child-hooks.ts` in Pi's own process. A conformance test with real children lands before any agent file changes, and it covers the four points that the research marks as assumed.
- **Same family:** the rule holds for a family word in the agent's field or in the call only. It stays out of `resolveClaudeModel`.
- **Step down:** newest version, then older versions of the family, then the session's model with one warning (D-RG7-03). Claude Code ends an agent whose model does not exist. Here a user can have no provider for Claude models at all, and then each agent with `model: sonnet` would fail, so the session's model stays, also for an unknown id. A step inside the family gives one debug line and no notice.
- **The variable** reaches a single call, each entry of `tasks`, each step of `options.chain`, and forks. A workflow child, `/run`, RPC, and a step of the workflow engine are a limit of the row (PLDG-09), because the other way writes a model into each agent file that names none: it would switch off the user's `subagents.defaultModel`, and such an agent would not start without this extension. Success criterion 4 holds with this limit.
- **The variable, second limit (amended 2026-12-27):** it does not reach an agent that no plugin installed, which means the user's own agents and those that pi-subagents brings. This extension serves plugins and leaves the user's own agents alone. The row, the documents, and the proof of criterion 4 name the limit.
- **The user's `subagents.modelScope` (amended 2026-12-27):** pi-subagents compares the name of our model with the list and not the real one. While a scope is enforced, our models pick only a real model that it allows, and the main session writes the real model into a call that starts a plugin agent, so that pi-subagents checks that. A child of a workflow, `/run`, and a request of another extension still show the name of our model to the scope. That is a limit in the row, the documents, and the CHANGELOG.
- **An agent on one of our models that starts another agent (amended 2026-12-27):** pi-subagents prefers the provider of the starting session, and there it is ours. So a bare model id that two providers offer is refused, and `subagents.agentOverridesByProvider` does not count. That is a limit too. `provider/id` in the agent file and `subagents.agentOverrides` work.
- **A colon in a model id (amended 2026-12-27)** is written as `%3A` in the name of our model, because pi-subagents reads a colon as the start of a thinking level.
- **Installed agents** change with `/claude:plugin reinstall` or an update, and never at a load.
- **`if` rules** fire only on the tools that Claude Code lets them name (`Edit(...)` not on Write), with a line of its own in the CHANGELOG.
- **`Write(<path>)` in `disallowed-tools`** keeps working, although Claude Code ignores it, because it refuses more and an author who wrote it wants the refusal.
- **Pi's Bash tool** keeps its environment. The row names that as a limit, and Phase 7 decides about it and about `ANTHROPIC_OAUTH_TOKEN`.
- **`ANTHROPIC_DEFAULT_OPUS_MODEL` and its siblings** are out of scope. Each needs a ledger row, and the plan adds the ones that are missing.

### Proof

- A cucumber scenario for each change that a user can see, and each fails without the change. The rows of the ledger that name PMDL-01 to 04 and the limits of the three fixes change state in the same plan as the code.
- The files touched here are hot: `domain/claude-model.ts`, `bridges/agents/`, `bridges/hooks/if-field/`. Trace the callers first.

### Claude's Discretion

- The split into plans, the module layout, and the wording of notices in the style of the existing ones.

</decisions>
