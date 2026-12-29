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
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-26T22:40:35Z
**Depth:** standard
**Files Reviewed:** 36
**Status:** clean. WR-01 is resolved by `5fe24ef`, IN-01 by `6f25667`.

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

**Status:** Resolved by 5fe24ef. See [Second review](#second-review).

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

## Second review

**Reviewed:** 2026-12-26T23:03:22Z
**Scope:** 5fe24ef (merged at d50013b) with its tests, and the documents, scenario, and comment of
5a3fe64 and ef2cbaa
**Result:** WR-01 is resolved. No new fault was found in the code. One statement in the documents is
wrong (IN-01).

### WR-01 is resolved

A throwaway script called `rewriteAgents` and `needsAgentRewrite` in temporary folders with dummy
values. A thrown error at a chosen lock check stood in for a lost lock or a failed rename.

| Case | Result |
| --- | --- |
| The original sequence: last save lost, then two new values | The file follows each value |
| The last save lost twice, then a new value | The file follows the value |
| First save lost | No file changes, and the next start writes both |
| Lock lost before the first or the second rename, then the old value again | The rows settle |
| One rename of three fails | The other two files change, and the next start writes the third |
| A user edit between the judgment and the rename | The edit stays, in this start and the next |
| A grant swap with a value change, with a lost save or a failed rename | A later start gives the new block and value |
| A grant swap alone | One save |
| A user edit of a row that holds `nextHash` | The edit stays, and no start writes |
| A row without `optionBody` | No write |

In each case that settled, `needsAgentRewrite` then returned `false`, and one more pass did not
rewrite the index. No case showed `needsAgentRewrite` and the locked pass judging differently. The
known and accepted items were left out.

## Info

### IN-01: A command with an unset option does not always stop

**File:** `docs/skills-commands-compatibility.md:111`

**Issue:** The line that 5a3fe64 added says: "An option with no value stays as written. Bash refuses
such a text, so the skill or command does not start." This holds for a reference that is unquoted or
in double quotes, which the new scenario pins. It does not hold in these cases:

- Inside single quotes, Bash does not expand the text. `printf %s '${user_config.word}'` prints
  `${user_config.word}` and exits 0, so the command runs and the skill starts.
- In a branch that Bash does not reach, such as `false && echo ${user_config.word}`, or in a
  comment, Bash reports nothing.
- With `shell: powershell` where PowerShell runs, `${user_config.word}` is the syntax of a variable
  with a braced name, so an unset one gives an empty text with no error. This case was not run,
  because PowerShell is not installed here.

**Fix:** Limit the statement, for example: "An option with no value stays as written. When Bash
expands such a text, it reports `bad substitution`, and the skill or command does not start. In
single quotes, the command runs and gets the reference as text. PowerShell reads the text as a
variable with no value."

---

_Reviewed: 2026-12-26T22:40:35Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
