---
phase: 02-reset-for-earlier-releases
plan: 04
subsystem: reset
status: complete
tags: [reset, workflows, legacy, RST-05, D-LOC-01, D-NBC-05]
requires: []
provides:
  - "removeFormerWorkflows(locations, names): Promise<RemovalFailure | undefined> (orchestrators/reset/legacy/former-workflows.ts)"
affects:
  - "the reset sweep, which runs the step after the recorded workflows of the current directory"
tech-stack:
  added: []
  patterns:
    - "reset-owned removal by recorded name in a directory the user shares, with no listing"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
    - test/orchestrators/reset/legacy/former-workflows.test.ts
  modified: []
decisions:
  - "Each name runs the path call and the `rm` inside one try, so the first error returns `{ basename: name, error }` with the original error and ends the loop."
  - "One `rm(target, { force: true })` per name, with no private unlink helper, so fallow finds no clone group with the bridge's unstage loop."
  - "The user scope needs no early return: `formerWorkflowArtifactPath` returns `undefined` there, and the loop skips the name."
metrics:
  duration: 35min
  completed: 2026-12-05
actuals:
  tokens: 2500
  tasks: 2
  commits: 2
plan_head_before: 0c2d47848632ed5d2730c2a707f34cc5c69ffd29
plan_head_after: f6729cf9d7174321d1fba30702e5f96a28a1663d
---

# Phase 2 Plan 4: Former Saved Workflows Summary

Reset now has its own removal of the workflow envelopes that releases 0.20.0 to 0.21.x saved in the former saved directory, `<engine home>/projects/<key>/saved/`. `removeFormerWorkflows(locations, names)` removes `<name>.json` for each recorded name, in order, at the path `locations.formerWorkflowArtifactPath(name)` composes, and stops at the first name it cannot remove (RST-05, D-LOC-01, D-NBC-05).

## What was built

- `orchestrators/reset/legacy/former-workflows.ts`: `removeFormerWorkflows`.
  - It never lists, creates, or keys the former directory. It imports nothing from `bridges/workflows/` and computes no project key.
  - A name with no file is skipped, because `rm` with `force` ignores a missing file. A second run removes nothing and fails nothing.
  - In the user scope the path call returns `undefined`, so nothing is touched and the function returns `undefined`.
  - The first failure returns `{ basename: name, error }` with the original error: `SymlinkRefusedError` for a link, the `assertSafeName` error for an unsafe name, and `ERR_FS_EISDIR` from `rm` for a directory. The names after it are not reached.
- `test/orchestrators/reset/legacy/former-workflows.test.ts`: 9 tests under `createHermeticEnvironment`, at 100% direct coverage.
  - Removal: the two named envelopes leave and the user's `mine.json` keeps its bytes; a missing name is skipped twice; no names leave a missing directory missing and an existing one unchanged; a user-scope call keeps the project's former envelope of the same name.
  - Refusal: a link to a file outside the former directory (the link and its target stay); the name `..` (the former directory's `...json` and the parent's `..json` stay, and the error equals the `assertSafeName` error); a directory at the name (it stays); and the sequence case, where the envelope after a failed name keeps its bytes.

Nothing calls the module yet. The sweep wires it in a later plan.

## Verification

- `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/reset/legacy/former-workflows.test.ts`: 5/5 after Task 1, 9/9 after Task 2.
- `npm run test:coverage:direct -- test/orchestrators/reset/legacy/former-workflows.test.ts` exits 0 after each task.
- `npx fallow dead-code` reports no issue once the one marker below is in place. `npx fallow dupes` exits 0 and names no clone group with `former-workflows.ts`.
- Both task commits passed the hook, including `npm run check:commit`.
- Acceptance greps: `removeFormerWorkflows` export 1, `formerWorkflowArtifactPath` 2, `RemovalFailure` 2 in the source, `SymlinkRefusedError` 2 in the test, and no `bridges/workflows`, `workflowProjectKey`, `createHash`, or `readdir` outside comments in the source.

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | 2171e394 | feat(reset): remove recorded workflows from the former directory |
| 2 | f6729cf9 | feat(reset): stop at the first refused former workflow |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed an unused `no-await-in-loop` directive from the test**

- **Found during:** Task 1 commit
- **Issue:** The test's seed helper carried an `eslint-disable-next-line no-await-in-loop` directive, but that rule is enabled only for `extensions/pi-claude-marketplace/**`. ESLint reported the unused directive as a warning, and the hook failed.
- **Fix:** Removed the directive from the test. The source keeps its two directives.
- **Files modified:** `test/orchestrators/reset/legacy/former-workflows.test.ts`
- **Commit:** 2171e394 (the first hook run failed, so nothing was committed before the fix)

## Fallow markers

- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts:1`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)`. The sweep's plan deletes it.

No `unused-export` or `code-duplication` marker was needed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-02-09 and T-02-10 are mitigated as planned: every path comes from `formerWorkflowArtifactPath`, `rm` runs without `recursive`, and the tests plant a link, the name `..`, a directory, and a user file.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
- FOUND: test/orchestrators/reset/legacy/former-workflows.test.ts
- FOUND: 2171e394
- FOUND: f6729cf9
