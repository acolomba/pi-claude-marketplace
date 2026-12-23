---
quick_id: 261207-tj9
phase: quick-261207-tj9
plan: 01
subsystem: reset
tags: [reset, keep-data, notifications, reconcile]
status: complete
requires: ["261207-tj7"]
provides:
  - "PluginOutcomeBase.dataKept (reset-only report flag)"
  - "applied-cascade projection appends `data kept` to a flagged plugin row"
  - "reset's own `(uninstalled)` row policy with content reasons"
affects:
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/reset.messaging.test.ts
    - test/architecture/soft-dep-marker-policy.test.ts
    - features/plugin/reset-removal.feature
    - CHANGELOG.md
decisions:
  - "Failed plugin rows also carry `data kept` under reset --keep-data (user accepted the planner's reading). Reversal: change the `isPluginRow` predicate used by `reportedAccumulators` in reset.ts to exclude the `-failed` kinds."
  - "The flag is set at report time in reset.ts (`reportedAccumulators`), not where rows are pushed, so apply's step code never learns it and apply output cannot change."
worktree_path: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a87161f2b36f1b602
branch: worktree-agent-a87161f2b36f1b602
base_commit: 2827c477a3d97ad5f7d9f35c7e647515c9992820
plan_head_before: 2827c477a3d97ad5f7d9f35c7e647515c9992820
plan_head_after: 67cfeb0e
commits: 2
actuals:
  tasks: 2
  commits: 2
completed: 2026-12-08
---

# Quick 261207-tj9: Reset rows say data kept under --keep-data Summary

Under `/claude:plugin reset --keep-data`, every plugin row of the Reset cascade now ends its reasons with `data kept` (installed, dependency installed, disabled, uninstalled, failed, and every other plugin kind), in text and JSON/RPC output, via a report-time `dataKept` flag that reset stamps and the applied-cascade projection renders, plus a reset-owned `(uninstalled)` row policy that shows content reasons.

- Worktree: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a87161f2b36f1b602
- Branch: worktree-agent-a87161f2b36f1b602
- Base commit: 2827c477a3d97ad5f7d9f35c7e647515c9992820 (261207-tj7 already an ancestor; no fast-forward needed)

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | eda92af2 | feat(reset): say data kept on rebuilt plugin rows |
| 2 | 67cfeb0e | feat(reset): say data kept on removed plugin rows |

Both commits went through the pre-commit hook (`npm run check:commit`), no `--no-verify`.

## What changed

- `apply-outcomes.ts`: `PluginOutcomeBase` gains `readonly dataKept?: true` (NREG-01), documented as reset-only.
- `notify.ts`: the 12-kind extract is named `PluginSubjectOutcome`; the switch moved into `pluginRowFromOutcome(outcome): ReconcileAppliedMsg` (WR-03 exhaustiveness note moved with it); `applyPluginOutcomeToBlock` pushes `withDataKept(row)` when `outcome.dataKept === true`; `withDataKept` appends `data kept` after the row's own reasons (or `["data kept"]`). `applyOutcomeToBlock`'s WR-03 comment names the new function. `dependencyInstallRows` unchanged.
- `reset.ts`: `PluginRow` / `isPluginRow` beside the marketplace pair; `reportedAccumulators(run)` returns `run.accumulators` itself without the flag, and with it a new object whose plugin rows are copies with `dataKept: true`, other rows the same objects, and the run's own `mcpLoadStepNotices` array. `reportRun` (both the normal report and the APPLYTHROW-01 report) uses it. The run's own outcomes are never mutated.
- `reset.messaging.ts`: `rowPolicies` spreads apply's policies and overrides `uninstalled` with `{ markers: false, contentReasons: true }`.
- `CHANGELOG.md`: one sub-bullet under the reset entry: "With `--keep-data`, each plugin in the result of `reset` shows `{data kept}`, as with `uninstall --keep-data`."

## Local RED runs

Task 1 (before steps 4-6):
- `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature --name keep-data`: 3 scenarios, 2 failed, each on the reasons cell (`installed` row: actual `''`, expected `data kept`; failed row: actual `permission denied`, expected `permission denied, data kept`).
- `notify.test.ts --test-name-pattern DATA-01`: 13 tests, 13 failed (12 generated `plugin-*` cells + the dependency-installed literal).
- `reset.test.ts`: 25 tests, 2 failed (`--keep-data marks every plugin row...` and `keepData true: a throwing rebuild reports...`); the keepData false variants passed.

Task 2 (before step 4):
- Scenarios "...config no longer declares and says the data was kept" and "...every plugin it installs, keeps disabled, or removes": 2 failed, each only on the demo `(uninstalled)` row (actual `''`, expected `data kept`). The other rows of the new scenario already showed `data kept` from Task 1.
- `reset.messaging.test.ts` + `soft-dep-marker-policy.test.ts`: 26 tests, 3 failed (the policy-identity test, the `{data kept}` rendering case, and the SC-5 RESET_APPLIED_CONTEXT marker-policy row).

## GREEN verification

- `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/reconcile/notify.test.ts test/orchestrators/reset/reset.test.ts`: 193/193 pass.
- `npm run test:coverage:direct` for `notify.ts`, `reset.ts`, `reset.messaging.ts`: all exit 0 (100% direct coverage).
- `reset.messaging.test.ts` + `soft-dep-marker-policy.test.ts`: 26/26 pass.
- `npm run check:features`: exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature features/plugin/reset.feature features/plugin/reset-recovery.feature`: 41 scenarios, 41 passed (runs without `--keep-data` keep their rows).
- The failed-rebuild scenario confirms demo's `notes.txt` survives.

## Row order and tally taken from the real cascade

The new Task 2 scenario's planned order and tally matched the real cascade exactly: success count 6 (two marketplace rows plus four plugin rows); rows alpha disabled, demo uninstalled, app installed, lib installed (`dependency installed, data kept`). No adjustment needed.

## Deviations from Plan

None in behavior. Two notes:

- The first Task 1 commit attempt failed the hook on `test/architecture/ssh-git-host.test.ts` ("fails a reset, naming the pid, while a held probe still runs"), a timing-sensitive test unrelated to this change (the machine was heavily loaded: lint took 470 s). It passed 3/3 when run alone, and the retried commit passed the full hook. No code changed between attempts.
- In `notify.test.ts`, the generated DATA-01 tests and the dependency-installed literal share one helper, `withRowReasons(expected, reasons)`, which rewrites the hand-authored cell expectation's plugin-row reasons (no production projector is called). The literal test reuses the `plugin-installed` cell rather than copying the D-09-09 body, so no clone group is added.

## Gate still owed

This item commits build inputs. After the worktree merges, `npm run check` must run once on the combined tree in the main checkout (quick-task gate). It was not run here; the orchestrator owns it.

## Note for 261207-tjc

The `(uninstalled)` status line of `docs/output-catalog.md` says only `uninstall --keep-data` stamps `{data kept}`. 261207-tjc must add reset there, together with reset's `data kept` state and its catalog-uat fixture.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Files modified exist and are committed (10 files, `git diff --stat 2827c477 HEAD`).
- Commits eda92af2 and 67cfeb0e are ancestors of HEAD.
- Acceptance greps: `data kept` appears 7 times in `features/plugin/reset-removal.feature`; `contentReasons: true` appears in `reset.messaging.ts`; `readonly dataKept?: true` in `apply-outcomes.ts`; `"data kept"` in `notify.ts`; `dataKept` in `reset.ts`.
