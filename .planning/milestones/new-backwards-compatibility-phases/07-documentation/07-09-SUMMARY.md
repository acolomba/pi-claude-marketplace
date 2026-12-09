---
phase: 07-documentation
plan: 09
subsystem: docs
tags: [docs, style-guide, workflows, cucumber]
requires: []
provides:
  - style guide without the retired IL-3 console rule
  - workflow storage citation limited to workflowProjectPaths, with the RST-05 reset note
  - cucumber reset rule with the real reason for the removal retries
  - removal note for the MCP built-in phase table
affects: [docs/messaging-style-guide.md, docs/workflows-compatibility.md, .agents/skills/cucumber/rules/world-and-stand-ins.md, .agents/skills/cucumber/rules/layout.md]
tech-stack:
  added: []
  patterns: [milestone-record removal note]
key-files:
  created: []
  modified:
    - docs/messaging-style-guide.md
    - docs/workflows-compatibility.md
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - .agents/skills/cucumber/rules/layout.md
decisions:
  - The storage bullet says that the extension writes a project's envelopes to the in-project directory and derives `<key>` only in reset; the paragraph on reset further down stays as it was.
requirements: [DOC-03]
status: complete
completed: 2026-12-07
actuals:
  tokens: 3000
  tasks: 3
  commits: 2
plan_head_before: 0d8e261c2e67e79bd01941163a29c9794bc3fc16
---

# Phase 7 Plan 09: Removed migrations in the guides and test rules Summary

Four smaller pages no longer describe removed behavior as current: the style guide drops the IL-3 console rule, the workflow storage page cites only `workflowProjectPaths` and says only `reset` derives the key (RST-05), the cucumber reset rule gives the `RESET_REMOVAL` reason, and the MCP built-in phase table notes the RMV-03 removal.

## Passages changed

- `docs/messaging-style-guide.md` line 3: the Audience sentence ends after the `notify()` / `notifyUsageError()` call sites.
- `docs/messaging-style-guide.md` the IL-2 paragraph before "ES-5 Supersession Table": IL-3 clause dropped, verb is "applies".
- `docs/messaging-style-guide.md` the IL-2 paragraph after the supersession table: IL-3 clause dropped, verb is "applies", and the sentence ends after "govern every emission via `ctx.ui.notify`".
- `docs/workflows-compatibility.md`, first bullet of "This bridge depends on these details": the citation is `src/workflow-paths.ts::workflowProjectPaths`, which returns the key and the directory, plus the unchanged `createWorkflowStorage` part. Two sentences added: the extension writes a project's envelopes to the second directory, and derives `<key>` only in `reset`, to find the envelopes that earlier versions recorded in the first (RST-05).
- `.agents/skills/cucumber/rules/world-and-stand-ins.md`, first bullet of "Reset and CI": the middle sentence now gives the `RESET_REMOVAL` comment's reason (a write the last scenario's Pi started without waiting, ENOTEMPTY, 10 retries 50 ms apart); the macOS sentence says "such a write".
- `.agents/skills/cucumber/rules/layout.md`, `## MCP built-in`: a paragraph after the "What each phase owns" table says the Phase 3 row stays as that milestone's record, and RMV-03 later removed `orchestrators/reconcile/mcp-migration.ts`. A sweep of the rest of the file found no other removed file without a note (the behavioral-gaps rows, entries, and seeds are covered by the existing note).

## Gate results (start -> end)

Baselines on this tree (HEAD 0d8e261c) matched the plan's values at 489ba827.

| Gate | Start | End |
| --- | --- | --- |
| style guide `persistence/migrate\|migrate-console-warn-only\|IL-3` | 3 | 0 |
| style guide `console.warn` | 3 | 0 |
| style guide `retains sentence form` | 1 | 0 |
| style guide `IL-2` (guard, >= 2) | 2 | 2 |
| workflows `workflowProjectKey` | 1 | 0 |
| workflows `workflowProjectPaths` (guard, >= 2) | 2 | 2 |
| workflows `RST-05` | 1 | 2 |
| world rule `migrated state` | 1 | 0 |
| world rule `ENOTEMPTY` | 0 | 1 |
| world rule `RESET_REMOVAL` (guard) | 1 | 1 |
| layout `RMV-03 later removed` | 1 | 2 |
| layout MCP built-in section `RMV-03` | 0 | 1 |
| fence grep, style guide | 3 | 0 |
| fence grep, workflows page | 1 | 0 |
| layout `mcp-migration\|persistence/migrate\|migrate-config` (<= 6) | 5 | 6 |

`SKIP=npm-check pre-commit run --files` on the four files exited 0, and the commit hooks passed (no build input staged, so `check:commit` was skipped).

## Deviations from Plan

None - plan executed exactly as written.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: the four modified files
- FOUND: b4fca9ab (docs: drop the removed migrations from the guides and test rules)
