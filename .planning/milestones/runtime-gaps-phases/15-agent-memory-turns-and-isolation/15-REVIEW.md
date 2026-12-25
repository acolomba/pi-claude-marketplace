---
phase: 15-agent-memory-turns-and-isolation
reviewed: 2026-12-23T23:09:56Z
depth: standard
files_reviewed: 17
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/domain/fork-agent.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/step_definitions/agent/runs.steps.ts
  - features/workflow/agent-restrictions.feature
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/frontmatter.test.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/domain/fork-agent.test.ts
  - test/domain/name.test.ts
  - test/domain/tool-list.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
findings:
  critical: 0
  warning: 1
  info: 2
  total: 3
  necessity: 0
status: issues_found
---

# Phase 15: Code Review Report

**Reviewed:** 2026-12-23T23:09:56Z
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

The review covers the 17 changed files under `extensions/`, `features/` and `test/` in the range `e01e7fe9..ef12a1ec`. I also read `docs/agents-compatibility.md`, the phase's context and research, and the parts of the installed pi-subagents 0.89.2 and `@quintinshaw/pi-dynamic-workflows` 3.15.0 that read an agent file. There is no critical finding. One warning concerns the workflow restriction note, which stays silent for an agent with memory and an empty `tools` list. Two info findings concern sentences of the user guide.

What I traced and found sound:

- **The folder name.** `agentMemoryPath` gives only `[A-Za-z0-9_-]`, so no name leaves the memory folder, and pi-subagents' own checks on `path` accept every result. The name before the replacement is the generated agent name without its fixed prefix. So two agents of one scope share a folder only when they also share a generated name, which AG-9 refuses across plugins and AG-12 skips inside one plugin. The hash adds 9 characters, and the agent's file name has a longer prefix, so a name that fits as a file fits as a folder.
- **The file.** pi-subagents' line reader ends the `memory` block at `provenance:`. A path that starts with `-` reads as text.
- **Tools.** The three names join an explicit list as Claude names, before the deny applies. `Write`, `Write(...)`, a deny of all three, `tools: *`, an absent list, `Agent` or `Task` entries and MCP grants each give the expected field. An agent that a deny leaves without a tool is still refused.
- **Grant forms.** Both forms carry the memory field and the three tools. The session-start swap replaces one stored block with the other, so it keeps them. A row of an earlier release has neither until a reinstall or an update to a new version.
- **Readers.** The fork copy names its fields one by one, so `memory` never reaches a runtime definition. The agents index stores the block as text. `list` does not read an agent's tools, and `info` reads them only for the note of WR-01.
- **Dropped fields.** `memory` is dropped exactly when no field is written. The field and the added tools use the same two values.

Four unit test files ran and passed: `discover-names` (52 cases), `convert` (255), `name` (297) and `grant-forms` (17). Two throwaway scripts ran the project's converter and note code for WR-01, and pi-subagents' memory code in a temporary linked worktree for IN-01. I ran no full check, no cucumber scenario, no network request and no model call.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: No restriction note for an agent with memory whose `tools` list is empty

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts:101-115` (`unkeptBuiltinTools`)

**Issue:** The note code and the converter read an empty `tools` value in opposite ways. `unkeptBuiltinTools` sets `allowsAll` when the list has no entry, so it treats `tools:` and `tools: []` as every tool. `mapTools` (`bridges/agents/convert.ts:388-393`) treats only an absent value or a `*` as every tool. Before this phase the difference had no effect on an installed plugin, because AG-11 refused an agent with an empty list. Now `memory` gives such an agent three tools, so it installs.

Failure scenario:

1. A plugin has the agent `keeper` with `tools: []` and `memory: user`, and a workflow that calls `agent("...", {agentType: "demo:keeper"})`.
2. The install writes `tools: write,edit,read`. The author gave the agent no `bash`.
3. The workflow engine does not keep that restriction without `builtin:codemode`, so the step may use `bash`.
4. Neither the install nor `info` says so.

I reproduced it with the project's code. For `tools:` and `tools: []` the converter writes `tools: write,edit,read`, and `workflowAgentNotes` returns no note. For `tools: WebFetch` the converter writes the same line, and the note says that the agent may use `bash`.

The comment on the function says that a blank `tools` allows every tool, as in Claude Code. The phase's own runs show the opposite: a blank list or `[]` with memory gives `Write`, `Edit` and `Read`, and without memory it gives no tool (`docs/research/claude-agent-memory.md`, "The tools").

**Fix:** Use the converter's rule, and correct the comment:

```ts
const allowsAll = agent.raw.tools === undefined || allowed.includes("*");
```

Add a row to `discover-names.test.ts` for `{ tools: "", memory: "user" }` that expects the note with `bash`. The existing row "an agent whose tools value is blank" (line 440) then expects a note with all four tools. Such an agent has no memory, so AG-11 refuses its install, and only `info` could show that note. If you want no note there, also keep `allowsAll` true when both the list and `added` are empty.

## Info

### IN-01: The guide does not say that a linked git worktree uses the notes of the main checkout

**Severity:** INFO

**File:** `docs/agents-compatibility.md:22`, `docs/agents-compatibility.md:29`, `docs/agents-compatibility.md:51`

**Issue:** The guide says that project notes are in `.pi/agent-memory/<plugin>-<agent>/MEMORY.md` "in the project", and that you delete the agent's folder to remove them. In a linked git worktree, pi-subagents uses the main checkout instead (`resolveProjectMemoryRoot` in its `agent-memory.js`). I ran that code in a temporary linked worktree with a different note on each side. The prompt named the main checkout's file and held its note, and the worktree's own note was ignored. A user who works in a worktree finds no new note there, cannot commit it on that branch, and gets an uncommitted change in the main checkout. Deleting the worktree's folder removes nothing that the agent reads. The research page records the rule, and the guide leaves it out.

**Fix:** Add one sentence after the table of files: "In a linked git worktree, the notes are in the main checkout, so all worktrees of a repository share them."

### IN-02: The guide says that a workflow step gets the agent's tools

**Severity:** INFO

**File:** `docs/agents-compatibility.md:52`

**Issue:** The row says that a step of a plugin workflow gets "the agent's tools and not its notes". By default the workflow engine does not keep an agent's tool list. `docs/workflows-compatibility.md:125` marks that restriction as not supported (D-PG4-14), and the install note says the same. A reader of this row can believe that an agent with `tools: Grep` and memory has no `bash` in a workflow, when it may have it.

**Fix:** Keep "gets the agent's tools" for the fork. For the workflow step, say only that it gets no notes, and link to the row about tool restrictions in `docs/workflows-compatibility.md`.

---

_Reviewed: 2026-12-23T23:09:56Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_

## Resolution

- WR-01: fixed in `3900e34d`. The note now reads a blank `tools` value as an empty list, with and without memory, and two test rows cover it.
- IN-01 and IN-02: fixed in `1c7d898d`, in `docs/agents-compatibility.md`.
