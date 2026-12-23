---
quick_id: 261207-tj7
phase: quick-261207-tj7
plan: 01
status: complete
subsystem: reset
tags: [reset, generation, D-NBC-01, GEN-02]
requires: [orchestrators/state-generation.ts otherGenerationScopes]
provides: [scope choice of a reset with no --scope]
affects: [/claude:plugin reset]
key-files:
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
    - extensions/pi-claude-marketplace/shared/state-generation-remedy.ts
    - test/orchestrators/reset/reset.test.ts
    - features/plugin/reset-upgrade.feature
    - README.md
    - README.es.md
    - CHANGELOG.md
    - .planning/codebase/ARCHITECTURE.md
decisions:
  - "A reset with no --scope resets only the scopes of another generation, or both when neither is (user decision of 2026-12-07, P7-8; recorded as a D-NBC row by sibling 261207-tjd)"
  - "Newer-generation project + old user scope remedy case: no change (user decision)"
worktree: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-ac0d83bb180c2dcec
branch: worktree-agent-ac0d83bb180c2dcec
plan_head_before: fdd995780c6c34596404c756f83f37768b7c6134
plan_head_after: 3b9bf0d7
completed: 2026-12-08
actuals:
  tasks: 2
  commits: 2
---

# Quick 261207-tj7: A reset with no scope resets only the scopes of another generation

A `/claude:plugin reset` with no `--scope` now asks the generation probe (`otherGenerationScopes`, through the injected `loadState` port) which scopes hold a `state.json` of another generation, and sweeps and rebuilds only those, project first. When no scope is of another generation, it resets both, as before. `--scope <scope>` resets exactly that scope and reads no generation. The D-NBC-01 order (sweeps project first, rebuilds user first) holds whenever both scopes reset.

## Worktree

- Path: `/home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-ac0d83bb180c2dcec`
- Branch: `worktree-agent-ac0d83bb180c2dcec`
- Base commit: `fdd995780c6c34596404c756f83f37768b7c6134` (fdd99578)

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | 60f3c220 | feat(reset): with no scope, reset only the scopes of another generation |
| 2 | 3b9bf0d7 | docs: say which scopes a reset with no scope runs on |

Both commits went through the pre-commit hook without `--no-verify`. The Task 1 hook ran `npm run check:commit` and passed. The Task 2 commit stages no build input, so the hook skipped `check:commit`.

## RED evidence

**Scenario (before the code change).** `npm run test:cucumber:profile -- --profile adapter --name 'rebuilds only the project scope that release 0.23.0 wrote' features/plugin/reset-upgrade.feature` exited 1. The failing step was `Then the result has these fields:` at the row `tally success count`: it saw `4`, expected `2`, because the user scope reset too. The 13 steps before it passed, and the 3 after it were skipped.

**Unit tests (before the code change).** 6 failed, 17 passed:

- failed: the retitled no-scope test ("with no scope and neither scope of another generation ... (RST-01, D-NBC-01)"), the refused project sweep test (D-NBC-05), and the throwing rebuild with the closing resync (APPLYTHROW-01, D-MB-10): each lacked the two probe reads at the front.
- failed: tests (a) project-only, (b) user-only newer generation `5`, and (c) both scopes (`3` and `unknown`).
- passed: test (d), the given `--scope user` guard, as the plan expected.

**After the change.** Owner test 23/23 pass. Direct coverage of `orchestrators/reset/reset.ts`, `edge/handlers/plugin/reset.ts`, and `shared/state-generation-remedy.ts` exits 0 (100%). `features/plugin/reset-upgrade.feature`, `reset.feature`, and `reset-recovery.feature` under the adapter profile: 36 scenarios, 552 steps, all pass. `npm run check:features` exits 0.

## Scenario fallback

Not needed. The new scenario passed after the change with the `the files of the user scope are remembered` / `are unchanged` steps: no entry of the user scope changed.

## Remedy-text check (Task 1 Step 4)

1. **Earlier generation, no scope.** `stateGenerationRemedy(found)` with no scope is used by `findingRemedy` in `shared/notification-grammar.ts` for a project finding with `bothScopes`, and by the message of `StateGenerationError` in `shared/errors.ts`. For `none`, `1`, `2`, `3` the text "Run /claude:plugin reset to rebuild it." stays right: a reset with no scope now runs on exactly the scopes of another generation, and the scope the text is about is one of them. Confirmed.
2. **Newer or unknown generation, both scopes (open question, user decided: no change).** The text first asks the user to move `state.json` aside. After that, the moved scope reads as the current generation. In the `bothScopes` case the user scope is still of another generation, so the next reset with no scope runs on the user scope alone, and the moved-aside project scope needs its own `reset --scope project`. Before this change the reset also ran on the project scope. Only a release newer than this one can write such a project scope, so no published release leads here today. The user decided to make no change; recorded here as requested.
3. **Reset's own refusal** (`orchestrators/reset/legacy/earlier-state.ts`, `REMEDY = "move state.json aside, then run /claude:plugin reset again"`). After the move, a reset with no scope runs on the moved scope only when no scope is of another generation, and then it runs on both, as before this change. So the text gives no worse result than before. **Option:** naming `--scope <scope>` in that text would also spare the other scope. Not edited: the legacy fence keeps that file out of this task.
4. **`docs/json-output.md`** `state-generation-skipped` and `state-generation-refused` describe which reset the text names, not which scopes a reset runs on. They stay right. Confirmed.

## Note for sibling 261207-tjd

Its new D-NBC row records this rule. The no-scope sentence of D-NBC-01 in `.planning/PROJECT.md` (a reset with no `--scope` covers both scopes) is the text that row supersedes.

## Deviations from Plan

- The JSDoc of `createResetScopes` was rewrapped after its opening sentences changed; the content after them is unchanged.
- The SUMMARY could not be written at the main-checkout path: the worktree isolation refuses writes outside the worktree. It sits at the same relative path inside the worktree, uncommitted, for the orchestrator to copy.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: 60f3c220 and 3b9bf0d7 on `worktree-agent-ac0d83bb180c2dcec` (`git log fdd99578..HEAD`)
- All Task 1 and Task 2 acceptance greps hold (import present, old ternary and comment sentences gone, `StateGenerationError` in the test, scenario title present, README/CHANGELOG/ARCHITECTURE gates as specified).
