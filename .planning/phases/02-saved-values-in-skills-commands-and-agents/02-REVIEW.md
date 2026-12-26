---
phase: 02-saved-values-in-skills-commands-and-agents
reviewed: 2026-12-26T22:40:35Z
depth: standard
files_reviewed: 36
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
  - extensions/pi-claude-marketplace/bridges/agents/index.ts
  - extensions/pi-claude-marketplace/bridges/agents/option-body.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/commands/stage.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/commands/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/start-error.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/types.ts
  - extensions/pi-claude-marketplace/domain/argument-substitution.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
  - extensions/pi-claude-marketplace/domain/context-injection.ts
  - extensions/pi-claude-marketplace/domain/file-mentions.ts
  - extensions/pi-claude-marketplace/domain/option-fill.ts
  - extensions/pi-claude-marketplace/edge/command-invocation.ts
  - extensions/pi-claude-marketplace/edge/command-tool.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
  - extensions/pi-claude-marketplace/orchestrators/content-options.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/vars.ts
findings:
  critical: 0
  warning: 1
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-26T22:40:35Z
**Depth:** standard
**Files Reviewed:** 36
**Status:** issues_found

## Summary

The review covers the 36 production files of the diff `9f2f8139..24285c99`. It traced how a saved
value reaches each lane, the option marks, the refusal and sensitive-value texts, the scope and
trust rules, the rewrite of agent files, and the namespace proxy pattern.

One defect was found, in the recovery of an agent file after an interrupted rewrite.

No defect was found in these areas:

- **Marks.** The mark token is made new for each start, after the values are saved. A value,
  argument, file, or command output was not able to forge a mark or leave one in the output on any
  traced path.
- **Fork task.** The `{previous}` escape was checked against the installed pi-subagents 0.91.0.
  `{outputs.*}` is not resolved for a single background run, and the child gets the task behind a
  `Task: ` prefix.
- **Reinstall.** It goes through the update swap, which gives the record a new `updatedAt`, so the
  held values are read again.
- **Namespace proxy pattern.** It agrees with `formatServerNamespace` of pi-mcp-adapter 7.0.1.

Limits of this review:

- Of the other 61 files in the list, the diffs of the cucumber harness (`features/lib/`,
  `features/support/`, `features/step_definitions/`) were read. The unit tests and feature files were
  not read line by line. A pattern scan of their added lines found no focused or skipped case.
- No test suite was run. The finding below was confirmed with a throwaway script and dummy values.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: An interrupted agent rewrite followed by a new value leaves the file stale for good

**File:** `extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts:418-429`,
`extensions/pi-claude-marketplace/bridges/agents/option-body.ts:54-72`

**Issue:** `rewriteRows` renames each agent file first and saves the index once, after all rows. If
the save does not happen, the index keeps the old `writtenHash` while the file holds the new text.
This can happen when the state lock is lost before the save, when `saveAgentsIndex` fails, or when Pi
stops between the two. `nextOptionBody` recovers only if the file equals the fill of the values at the
next load. If the saved value changes again before that load, the file matches neither hash. The
extension then treats its own text as a user edit. It keeps the old value at each later load until an
update or a reinstall, shows no notice, and writes a debug line that blames the user.

Reproduced with `rewriteAgents` and the values `one`, `two`, `three`, `four`:

1. The file holds `Hello one`.
2. The value is `two`. The lock check before the save throws `StateLockCompromisedError`. The file
   holds `Hello two`, and the index holds the hash of `Hello one`.
3. The value is `three`. A normal pass leaves `Hello two`.
4. The value is `four`. A normal pass leaves `Hello two`.

The grant-form swap does not have this gap, because `heldBlock` accepts both the recorded block and
the active block.

**Fix:** Record the text that is about to be written before the rename, and accept either hash. For
example, add an optional `nextHash` to `optionBody`:

```typescript
// option-body.ts, in nextOptionBody
const ours = heldHash === stored.writtenHash || heldHash === stored.nextHash;
return ours ? { body: filled, stored: { template: stored.template, writtenHash: filledHash } } : undefined;

// grant-rewrite.ts, in rewriteRows
// 1. judge all rows without writing
// 2. save the index with the old writtenHash and the new nextHash for each body that will change
// 3. rename the files
// 4. save the final index, without nextHash
```

Add a case that loses the lock between the rename and the save, then changes the value and runs the
pass again.

---

_Reviewed: 2026-12-26T22:40:35Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
