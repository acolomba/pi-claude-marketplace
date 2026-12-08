---
phase: 07-documentation
plan: 02
subsystem: docs
tags: [changelog, reset, breaking-change]
status: complete
requires: []
provides:
  - "CHANGELOG.md Unreleased entry for /claude:plugin reset and the breaking change"
affects: []
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - CHANGELOG.md
decisions:
  - "No open PR exists for features/new-backwards-compatibility, so the top line ends at its period; the PR step appends the number."
metrics:
  duration: "about 10 minutes"
  completed: 2026-12-07
actuals:
  tokens: 1200
  tasks: 2
  commits: 1
plan_head_before: 7cd2e8caf269cd97961329770aacca79cc54f50a
plan_head_after: 0000c6d5
---

# Phase 7 Plan 02: CHANGELOG entry for reset Summary

CHANGELOG.md's Unreleased section now opens with one entry for `/claude:plugin reset [--scope user|project] [--keep-data]`: the upgrade step (run it in the first session, then `/reload`), the load warning quoted verbatim, the refusals, what reset removes and keeps, the data and config rules, the removed load behavior, the fail-safe, and one `Internal:` sub-bullet.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Top line and the breaking-change sub-bullet | 0000c6d5 (with Task 2; the plan commits once) | CHANGELOG.md |
| 2 | Remaining sub-bullets, writing pass, commit | 0000c6d5 | CHANGELOG.md |

## Gate results (start -> end)

- First entry names `/claude:plugin reset`: 0 -> 2
- First entry quotes `scope skipped: this release does not read its state.json`: 0 -> 1
- Unreleased top-level bullets: 14 -> 15
- Top-line word count: 22 -> 35 (limit 45; no PR number)
- `--keep-data` in the first entry: 0 -> 2
- `^  - Internal:`: 0 -> 1
- Sub-bullets: 0 -> 12 (at least 7)
- `mcp.json`: 0 -> 2; `claude-plugins.local.json`: 0 -> 1
- should/would/could/may: 0 -> 0; semicolons: 0 -> 0; source paths outside `Internal:`: 0 -> 0
- `SKIP=npm-check pre-commit run --files CHANGELOG.md`: exit 0

## Judgement calls

- The warning sub-bullet quotes the user-scope warning for schema version 3, assembled from `notification-grammar.ts` and `stateGenerationRemedy`.
- "Skills and commands already staged" became "Plugin skills and commands that you already installed", because "staged" is internal vocabulary.
- The plan's item 2 (what reset removes) became three sub-bullets, to keep each sentence at 25 words or fewer. The plan's item 6 sentence "reset removes those old entries" is covered by the `mcp.json` removal sub-bullet.
- The fail-safe wording avoids "would" (a banned modal): "that plans to uninstall a plugin or remove a marketplace changes nothing in that scope. Its failed row names the fix."
- PR number: `gh pr list --head features/new-backwards-compatibility --state open` returned `[]`, so the top line ends at its period. The PR step appends ` (#N)`.

## Deviations from Plan

None - plan executed exactly as written. Tasks 1 and 2 land in one commit, as the plan directs.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: CHANGELOG.md entry (first Unreleased bullet)
- FOUND: commit 0000c6d5 is an ancestor of HEAD
