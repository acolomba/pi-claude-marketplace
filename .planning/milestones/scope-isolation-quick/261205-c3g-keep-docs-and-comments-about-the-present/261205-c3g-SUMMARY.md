---
quick_id: 261205-c3g
phase: quick-261205-c3g
plan: 01
subsystem: documentation and source comments
tags: [docs, comments, skills]
status: complete
requires: []
provides:
  - "A comment rule and a README rule that keep history and copied details out"
  - "Comments, reference pages, and codebase maps that describe the present"
affects:
  - comments and prose only
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .agents/skills/typescript-style/rules/comments.md
    - .agents/skills/readme/SKILL.md
    - AGENTS.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/codebase/*.md
    - docs/*.md
    - docs/research/claude-hook-config-syntax.md
    - docs/research/parity-gaps/hooks.md
    - docs/research/parity-gaps/workflows.md
    - docs/prd/*.md
    - docs/competitive-analysis/*.md
    - features/marketplace/ssh-source.feature
    - test/live-uat/README.md
    - eslint.config.js
    - scripts/pi.sh
    - extensions/pi-claude-marketplace/**/*.ts
    - test/**/*.ts
    - features/**/*.ts
decisions: []
metrics:
  completed: 2026-12-05
actuals:
  tasks: 3
  commits: 3
plan_head_before: ba42ec462
plan_head_after: b363062f7
---

# Quick Task 261205-c3g: Keep docs and comments about the present Summary

Comments and documentation now say what the code does. The dates, measurements, probe notes, checked-against versions, and copied counts that they held are gone. The decision record, the changelog, and git history still hold that information.

## Decisions

The user decided these points on 2026-12-05.

1. A comment is not a historical record. It states the rule and its decision ID.
2. All four groups from the survey get cleaned: the codebase maps, the reference pages under `docs/`, the records that only grow, and the source comments.
3. The TypeScript comment rule and the README skill each say so.
4. The stale facts that the cleanup found are corrected on the same branch.

## What changed

- The rule. `.agents/skills/typescript-style/rules/comments.md` has the new section "Details that the code or its history already holds". `.agents/skills/readme/SKILL.md` has the new section "What stays out". Commit `cb12a293d`.
- Source comments in the extension, the tests, the cucumber harness, `eslint.config.js`, and `scripts/pi.sh`. Version pins that only record what was checked, dates, and probe notes are removed. Decision IDs, finding IDs, and issue and pull request numbers stay.
- The codebase maps under `.planning/codebase/`. Dependency versions, line counts, per-job timeouts, the marker inventory, and dated measurement notes are removed. The install ledger is described by its phase names, with no count.
- The reference pages under `docs/`. The MCP and workflows pages state the versions they describe once, and their statements carry no dates. `docs/open-closed-proof.md` lost its baseline section and its line spans. `docs/hooks-compatibility.md` has the heading "Current tool contract", and the four links to it are updated.
- `AGENTS.md` and `.planning/PROJECT.md`. The NFR-5 heading names the requirement alone, and the Pi API bullet is in the present tense.

All of these are in commit `71c835e89`.

## Stale facts corrected

These statements were wrong, not only old. Commit `b363062f7` corrects them.

- `docs/messaging-style-guide.md`, `docs/output-catalog.md`, and `docs/open-closed-proof.md`. Severity is the highest stamp that the producers put on their rows. The closed sets are type unions. The `notify()` signatures, the reload trailer rule, and the summary line wording match the code. The catalog has no account of the v1 and v2 grammars, and its severity table lists the usual stamp of each kind of row.
- `docs/mcp-compatibility.md`. The page cites Pi 1.5.1, and its citations name the files of `@earendil-works/pi-mcp` that hold the code.
- `docs/workflows-compatibility.md`. The page cites the engine by file and symbol at the declared floor. `docs/research/parity-gaps/workflows.md` and `docs/prd/parity-gaps-prd.md` name its sections in place of line numbers.
- `.planning/codebase/`. The maps state the documentation build inputs, the Node that the local hooks run on, and where default exports exist.
- `docs/competitive-analysis/`. The pages name the phase ledger without a count.
- Comments and test titles. The labels of research lists and phase documents are removed, because they resolve only under `.planning/milestones/`.

## Verification

- Each changed source file compares equal to its old version once its comments are removed. The comparison uses the TypeScript printer.
- `npm run check` exits 0 on the tree of `71c835e89` and on the tree of `b363062f7`, measured on macOS.
- In `b363062f7`, the test files differ from their old versions only in title strings, and each change removes text.
- No tool directive line changed.
- No link points at a removed or renamed heading, outside `.planning/milestones/`.

## Deviations

- Test titles changed in `b363062f7`. The plan first kept titles out of scope, and the labels in them had no other fix.
- The plan was written inline, with no planner or executor subagent. Subagents did the edits by file group, and the lead reviewed each diff.
- The D-CF1-16 row is not in this change. The branch that raises the timeout trims it.
- `CHANGELOG.md` has no entry. No pull request exists for this branch yet, and an entry needs its number.
- The table format of `.planning/PROJECT.md` is unchanged. Its size comes from table padding, and a new format is a separate decision.

## Left unverified

These statements were not checked against the code or a run, so they are unchanged.

- `docs/workflows-compatibility.md`: the table rows that say "runtime-measured against an earlier release", and the citations that name a file with no symbol.
- `docs/mcp-compatibility.md`: the statements that the page marks as resting on an older release.
- `docs/research/parity-gaps/workflows.md` and `docs/prd/parity-gaps-prd.md`: a few rows cite a claim that the workflows page no longer holds.
- `test/live-uat/README.md` and the canaries under `test/live-uat/`: the engine versions that the canaries name.
- `test/fixtures/hooks-notification-only.json`: a research label inside a JSON string, which is test data.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
