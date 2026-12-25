# Phase 8: Typed Command Refusal - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning (no research needed)

<domain>
## Phase Boundary

A typed call of a plugin skill or command with `user-invocable: false` is refused with Claude Code's text. The model can still run it.

Out of this phase: hiding Pi's own `/skill:` and template rows, which Pi gives no way to do (D-CF1-09, a Pi limit); skills that no plugin owns.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review. It reverses D-CF1-09 and D-CF3-02 for the typed call. The maintainer had accepted D-CF1-09 as a deviation on 2026-11-02, before D-RG-01 and FMRUN-07.

### Upstream evidence

- `08-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### The refusal (D-RG8-01; FMRUN-07)

- The text: `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<typed name>" skill for you.` It says "skill" for a command too. `<typed name>` is the name as the user typed it, with no slash and no arguments.
- No model turn starts. The text is shown to the user and is in the conversation for the next model call, with the typed line, in the form that Phase 6 builds for a waiting fork. In print mode, Pi shows nothing (Phase 6, R7).
- The refusal comes before everything else: no `!` command runs, no body is filled, no model or effort changes, no fork starts, and no `UserPromptSubmit` or `UserPromptExpansion` hook runs. The hooks bridge registers its `input` handler first, so the planner decides how it learns of the refusal.
- A refused line that is typed while a run is open is refused at once. Claude Code waits for the turn and then refuses.

### Which starts (D-RG8-02)

- Every typed form that reaches the extension: `/<plugin>:<name>`, `/skill:<plugin>-<name>`, and the bare alias. Input from another extension is not a typed call and is not refused.
- The model's starts never refuse: `run_plugin_command` and the read of a `SKILL.md`.

### Which values (D-RG8-03)

- No field, or `true`, `yes`, `on`, or `1` in any case: the call runs. Every other value refuses, an empty one too. One reader, for skills and commands.

### The menu (D-RG8-04)

- The rows that this extension adds (the aliases) leave out a refused skill or command. Pi's own rows stay: a named Pi limit.
- With `disable-model-invocation: true` as well, neither the user nor the model can start it, as in Claude Code, as far as the existing code for the second field goes.

### Records (D-RG8-05)

- The rows of D-CF1-09, D-CF2-09, and D-CF3-02 get an amendment that names D-RG8-01. The scenarios and the docs that pin the old behavior change.

### The model's read of a skill it may not start (D-RG8-06)

- Settled autonomously 2026-12-19 after the code review, pending the maintainer's review: a model's read of the `SKILL.md` of a skill with `disable-model-invocation: true` gives the plain file and starts nothing. No value is filled, no run setting opens, and no fork starts.
- Reason: Claude Code parity. The model of Claude Code starts a skill only through its Skill tool, which refuses such a skill, and its Read tool gives the file's text. D-RG8-04 said that neither the user nor the model can start a skill with both fields, and the read path did not do it (code review WR-03).
- Undo: revert the one commit that adds the guard, `9233674e` (`fix(skills): give a model's read of a skill it may not start as written`).

</decisions>

<canonical_refs>
## Canonical References

- `08-UPSTREAM-PROBE.md`; `06-CONTEXT.md` (the message form)
- `features/skill/frontmatter.feature` and `features/slash-command/frontmatter.feature` (the pinned old behavior); `docs/skills-commands-compatibility.md`
- Source: `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `orchestrators/skill-invocation.ts`, `orchestrators/command-invocation.ts`, `orchestrators/typed-expansion.ts`, `bridges/hooks/event-router.ts`

</canonical_refs>
