---
phase: 16-hooks-for-a-typed-shell-line
reviewed: 2026-12-23T23:30:47Z
depth: standard
files_reviewed: 13
files_reviewed_list:
  - docs/agents-compatibility.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/hooks-compatibility.md
  - docs/research/claude-agent-memory.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-typed-shell-lines.md
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - features/hook/shell-line.feature
  - features/step_definitions/session.steps.ts
  - test/domain/name.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
findings:
  critical: 0
  warning: 2
  info: 2
  total: 4
  necessity: 0
status: issues_found
---

# Phase 16: Code Review Report

**Reviewed:** 2026-12-23T23:30:47Z
**Depth:** standard
**Files Reviewed:** 13
**Status:** issues_found

## Summary

The review covers the 13 changed files under `extensions/`, `features/`, `test/` and `docs/` in the range `ef12a1ec..5909396c`. That is the guard scenario of Phase 16 with its documents, and the three fixes after the Phase 15 review and audit (`3900e34d`, `1c7d898d`, `bb65c4d3`). I also read the terminal harness, the installed Pi 1.9.1 code for a `!` line, and the memory code of the cached pi-subagents 0.89.2. There is no critical finding. One warning concerns the guard scenario, which watches two hook events and no other. The other concerns the new folder rule, which a capital letter gets around on a file system that ignores case.

What I traced and found sound:

- **The recorded turn.** The step reads the log lengths before it types the line, so each hook run of the line lands in the compared turn. A `UserPromptSubmit` or `PreToolUse` run for the line adds a row, and the first table then fails. The second table fails when the line did not run, or ran as a prompt.
- **Timing.** The step waits until the output is on the screen and `Running...` is gone. Pi records the output before it removes that text, so the prompt cannot overtake the record. The limits are 20 seconds for the line and 30 for the turn, inside a step limit of 60. The turn limit is the one that the reload step uses. I found no fixed delay.
- **The reload step.** The shared helper keeps its order: the last reply, the log lengths, the action, then the prompt. The terminal Pi can now start after the last reply was read. That changes nothing, because the script file does not change.
- **The blank `tools` rule.** The note code now uses the converter's test, `tools === undefined` or a `*` entry (`bridges/agents/convert.ts:392`). The frontmatter reader turns `tools:`, `[]` and a mapping into an empty text and leaves an absent key undefined, so both sides see the same value. The comment is true: the recorded runs show no tool for a blank list without memory.
- **The documents.** Each statement about Claude Code in the new section and on the evidence page has a run or a quoted page in `16-UPSTREAM-PROBE.md`. The statements about Pi's terminal, its print mode and a handler that fails match the installed source. The new sentences about linked worktrees and a linked `.pi` match pi-subagents' code. The new links reach existing headings.

One throwaway script called `agentMemoryPath` and `generatedAgentName` for WR-02 and IN-01. I ran no test file, no cucumber scenario, no full check, no network request and no model call.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The guard passes when a `PostToolUse` or `UserPromptExpansion` hook runs for the line

**Severity:** WARNING

**File:** `features/hook/shell-line.feature:7`, `features/hook/shell-line.feature:13-16`

**Issue:** The title says that the line runs no hook. The plugin declares a hook on `UserPromptSubmit` and one on `PreToolUse`, so the harness can record only these two events. HEVT-10 names `PostToolUse` beside `PreToolUse`, and D-RG16-01 covers every hook.

Failure scenario:

1. Somebody adds a `user_bash` handler that returns `operations`, a wrapper around the shell, and runs the `PostToolUse` hooks on `Bash` after the command.
2. A plugin's `PostToolUse` hook on `Bash` now runs for `!echo ...`, which Claude Code does not do.
3. The demo plugin has no such hook, so nothing is recorded. The table still holds its two rows, and the scenario passes.

The same holds for `PostToolUseFailure` and `UserPromptExpansion`. `docs/hooks-compatibility.md:578` states the limit correctly. `docs/research/claude-typed-shell-lines.md` ("What this extension does") says that the scenario proves that no hook runs, and the summary says that it fails "if somebody adds a handler for such a line". Both are too wide.

**Fix:** Declare the missing events in the same plugin, for example:

```gherkin
      | after  | PostToolUse         | Bash | script | | |
      | failed | PostToolUseFailure  | Bash | script | | |
      | expand | UserPromptExpansion |      | script | | |
```

The expected table keeps its two rows. The guard blocks the model's call, and Pi raises no `tool_result` event for a blocked call (`agent-loop.js`, the `immediate` result). The prompt `run the echo` expands nothing. So each of the three can run only for the shell line. Then name the five events in `docs/hooks-compatibility.md:578` and on the evidence page.

### WR-02: A capital letter gets around the new memory folder rule on a file system that ignores case

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/domain/name.ts:632`

**Issue:** `bb65c4d3` gives a code to each name that already ends like one, so that a crafted agent name cannot take the folder of another agent. The test is `/-[0-9a-f]{8}$/`, which matches small letters only. The memory folder keeps the letter case of the name, and macOS and Windows ignore case by default.

Failure scenario, on macOS:

1. The agent `v1.2` of the plugin `acme` keeps its notes in `acme-v1-2-5e6ff6bf`.
2. A plugin `acme-v1` has an agent `2-5E6FF6BF` with memory in the same scope.
3. `agentMemoryPath` returns `acme-v1-2-5E6FF6BF` for it, with no code. That is the same folder.
4. The generated names are `pi-claude-marketplace-acme-v1.2` and `pi-claude-marketplace-acme-v1-2-5E6FF6BF`. They differ in more than case, so neither AG-9 nor the file system refuses the second agent. It reads and changes the notes of the first.

I ran the two functions on these names under Linux and got the values above. I did not run the case on macOS. The harm is limited, as in residual risk 1 of `15-SECURITY.md`: only an agent with an unusual character in its name can be the target, and its code must hold a letter. But this is the attack that `bb65c4d3` and the security record call closed.

**Fix:** Ignore the case in the test:

```ts
if (safe === joined && !/-[0-9a-f]{8}$/i.test(joined)) {
```

Add a row to `name.test.ts` for the agent `v1-2-5E6FF6BF` of `acme`, which then gives `acme-v1-2-5E6FF6BF-d1b7a930`.

## Info

### IN-01: Two different names can still share a memory folder, although the comment and the evidence page rule it out

**Severity:** INFO

**File:** `extensions/pi-claude-marketplace/domain/name.ts:621-623`, `docs/research/claude-agent-memory.md:195`

**Issue:** The comment says that "no name can copy the folder of a changed one", and the page says that two agents of one scope never share a folder. The code has 8 hex digits, which is 32 bits. Two changed names with the same replaced form share a folder when these 32 bits agree. A name can hold any Unicode character, so such pairs are easy to find. My script tried 129,930 names and found one: the agents `v1下2乏` and `v1傉2亁` of the plugin `acme` both get `acme-v1-2--99546e43`, and their generated names differ. To hit one given agent takes about 4 billion tries, and enough replaced characters in the name. That is work for a determined author and not an accident.

`15-SECURITY.md` already said that the sentence on the page is too strong. The fix changed the rule and left the sentence. The same sentence is in `.planning/PROJECT.md:3094`.

**Fix:** Say what the rule does. For the comment: "so a name that only copies the text of a hash does not get the folder of a changed one." For the page: "Two agents of one scope get different folders, unless somebody searches for two names with the same code." A longer code is the alternative. It costs nothing now, because no release has written such a folder yet.

### IN-02: The event lists of the hooks page leave out `PreSkillShellCommand`

**Severity:** INFO

**File:** `docs/hooks-compatibility.md:576`, `docs/hooks-compatibility.md:95-126`, `docs/hooks-compatibility.md:580-611`

**Issue:** The new section says that the bridge does not support `PreSkillShellCommand` and links to "Events". The table there marks each unsupported event with `✗` and has no row for this one. "Event status classification" says that the unsupported events fall into three groups, and it names the event in none. A reader who follows the link finds the general rule for an unsupported event but not the event. `Interrupt` is missing from both lists too, and `domain/components/hooks/claude-hook-events.ts` knows both names. Phase 17 plans backlog entries for the two events, and its context names no change of this page.

**Fix:** Add a row for `PreSkillShellCommand` and one for `Interrupt` to the table, and put each in a group. `PreSkillShellCommand` belongs under "Deferred for engineering reasons", because this extension runs these commands itself. Phase 17 can do it together with the backlog entries.

---

_Reviewed: 2026-12-23T23:30:47Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_

## Resolution

- WR-01: fixed. The scenario's plugin now also has `UserPromptExpansion`, `PostToolUse` and `PostToolUseFailure` hooks, and the pages name what it checks.
- WR-02: fixed. The rule reads the code in either letter case, with a test row. Two plain names that differ only in letter case still share a folder on a file system that ignores case, as in Claude Code.
- IN-01: the comment, the research page and the decision row now say that equal codes stay possible.
- IN-02: moved to the closing phase, which edits the event table.
