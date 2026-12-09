---
phase: 02-reset-for-earlier-releases
plan: 05
subsystem: reconcile-notifications
tags: [reset, notifications, outcome-kind, rst-06]

requires: []
provides:
  - "ConfigWrittenOutcome { kind: \"config-written\"; scope; basename }, a member of PerEntryOutcome (orchestrators/reconcile/apply-outcomes.ts)"
  - "the applied cascade renders it as an `added` header named by the file's basename, counted once in the tally, with no MCP config notice"
affects: [the reset sweep that writes the base config from an earlier release's state and pushes this outcome]

actuals:
  tokens: 2450
  tasks: 2
  commits: 2
plan_head_before: 0c2d47848632ed5d2730c2a707f34cc5c69ffd29
plan_head_after: 0207647f8171b809ad7ed575204423fe641e3396

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/apply-outcomes.test.ts

key-decisions:
  - "RST-06: the config-written arm sets only `block.status = \"added\"`; unlike `mp-added` it calls no `setBlockClone`, because a written config file has no GitHub clone note"

patterns-established: []

requirements-completed: [RST-06]

duration: 10min
completed: 2026-12-06
status: complete
---

# Phase 2 Plan 05: Written Config Outcome Summary

**A new `config-written` outcome kind renders the reset's written `claude-plugins.json` as `● claude-plugins.json [project] (added)`, counted as one success in the `Reset` tally, sorted by name among the marketplace blocks, and carrying no MCP config notice.**

## Performance

- **Duration:** about 10 min
- **Completed:** 2026-12-06T04:54:24Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `ConfigWrittenOutcome` (exported from `apply-outcomes.ts`, after `LayerMarketplaceGapOutcome`) joins `PerEntryOutcome`. It holds the file's basename only, never a path (T-55-02-01).
- `notify.ts` routes the kind as a marketplace-subject outcome (`MarketplaceSubjectOutcome`, `MARKETPLACE_SUBJECT`), keys its block by `outcome.basename` in `outcomeSubject`, and gives it an `added` header in `applyMarketplaceOutcomeToBlock` (the WR-03 exhaustive switch).
- `apply.ts`'s `carriedOutcomeNotices` leaves the kind out, since no orchestrated operation produces it.
- Tests: the `config-written` cell of `appliedOutcomeRows()` and a sort-order case in `notify.test.ts`; a `reportApplyPasses` case under the reset label in `apply.test.ts`; `satisfies` and `@ts-expect-error` proofs in `apply-outcomes.test.ts`.

## Task Commits

1. **Task 1: Report a written config file as an added header through the reset cascade** - `c197d7da` (feat)
2. **Task 2: Prove the outcome's shape and its place among the marketplace blocks** - `0207647f` (test)

## Verification

- `node --import scripts/isolated-pi-home.mjs --test` over the three owner tests: all pass (369 in notify + apply, 225 in apply-outcomes + notify).
- `npm run test:coverage:direct` over the three pairs: exit 0 (100% direct coverage).
- `npx tsc --noEmit`: clean, so every `@ts-expect-error` is used.
- `npx fallow dead-code` and `npx fallow dupes`: exit 0, no finding.
- Both commit hooks ran `npm run check:commit` and passed.
- Every existing expectation in the notify, apply, and apply-outcomes tests is unchanged.

## Deviations from Plan

None - plan executed exactly as written. The plan's shared-worktree protocol (message file under the git dir) did not apply, because this plan ran in its own worktree; commit messages were written to the plan's scratch folder instead.

## Fallow markers

None. `npx fallow dead-code` did not report the new interface, and `npx fallow dupes` reported no clone group, so no marker was added.

## Known Stubs

None. The kind has no producer yet by design; the reset sweep pushes it after it writes the config.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All six modified files exist and are committed.
- Commits `c197d7da` and `0207647f` are ancestors of HEAD.
