---
quick_id: 261207-tjd
phase: quick-261207-tjd
plan: 01
subsystem: docs
tags: [decisions, prd, backwards-compatibility]
status: complete
completed: 2026-12-08
key-files:
  modified:
    - .planning/PROJECT.md
    - docs/prd/pi-claude-marketplace-prd.md
decisions:
  - "D-NBC-11: a reset with no --scope resets only the scopes of another generation, or both scopes when neither is (user decision 2026-12-07)"
  - "D-NBC-12: CLAUDE_PROJECT_DIR is exported whatever the project directory ends in; AVAR-05 whole-marker check stays (user decision 2026-12-07)"
actuals:
  tasks: 3
  commits: 3
plan_head_before: fdd995780c6c34596404c756f83f37768b7c6134
plan_head_after: f971b0c8
worktree_path: .claude/worktrees/agent-af0e37e963a1371de
branch: worktree-agent-af0e37e963a1371de
base_commit: fdd995780c6c34596404c756f83f37768b7c6134
---

# Quick 261207-tjd: Decision record and PRD TC-9 brought in line with the backwards compatibility rework

Two new Key Decisions rows (D-NBC-11, D-NBC-12), a D-NBC-11 note on D-NBC-01, 30 older rows marked as superseded (11) or amended (19) by the D-NBC decision that replaced them, a note on the "v1.3 user-contract" Context bullet, and PRD TC-9 rewritten to the NFR-2 rule (completion offers nothing for a scope whose `state.json` does not load).

Worktree: `.claude/worktrees/agent-af0e37e963a1371de` (inside the main checkout), branch `worktree-agent-af0e37e963a1371de`, base commit `fdd995780c6c34596404c756f83f37768b7c6134`.

## Starting values

HEAD `fdd995780c6c34596404c756f83f37768b7c6134`. Precondition (`git diff --quiet fdd99578 HEAD -- .planning/PROJECT.md docs/prd/pi-claude-marketplace-prd.md AGENTS.md`) exited 0.

| Gate | Start | After T1 | After T2 | After T3 (final) | Expected final |
|---|---|---|---|---|---|
| G1 | 0 | 1 | 1 | 1 | 1 |
| G2 | 0 | 1 | 1 | 1 | 1 |
| G3 | 0 | 1 | 1 | 1 | 1 |
| G4 | 0 | 1 | 1 | 1 | 1 |
| G5 | 0 | 1 | 1 | 1 | 1 |
| G6 | 0 | 1 | 1 | 1 | 1 |
| G7 | 41 | 43 | 43 | 43 | 43 |
| G8 | 8 | 8 | 8 | 8 | 8 |
| G9 | 687 | 689 | 689 | 689 | 689 |
| G10 | 3081 | 3083 | 3083 | 3083 | 3083 |
| G11 | 0 | 0 | 11 | 11 | 11 |
| G12 | 0 | 0 | 19 | 19 | 19 |
| G13a | 0 | 1 | 31 | 31 | 31 |
| G13b | 0 | 3 | 33 | 33 | 33 |
| G13c | 0 | 0 | 0 | 0 | 0 |
| G14 | 1 | 1 | 1 | 0 | 0 |
| G15 | 2 | 2 | 2 | 1 | 1 |
| G16 | 0 | 0 | 0 | 1 | 1 |
| G17 | 11 | 11 | 11 | 11 | 11 |
| G18a | 0 | 0 | 0 | 2 | 2 |
| G18b | 0 | 0 | 0 | 0 | 0 |
| G19 | 0 | 0 | 0 | 0 | 0 |
| G20 | present | present | present | present | present |
| G21 | 0 | 0 | 1 | 1 | 1 |
| G22 | 0 | 0 | 2 | 2 | 2 |
| G23 | 0 | 0 | 0 | 0 | 0 |

Every starting value matched the plan's HEAD value, and every final value matches its EXPECT value.

## Commits

| Task | Commit | Title |
|---|---|---|
| 1 | `7d94dc5c` | docs: record the reset scope choice and the project dir export |
| 2 | `e97d13b6` | docs: mark the older decisions that later decisions replaced |
| 3 | `f971b0c8` | docs(prd): say completion offers nothing when state does not load |

Each commit passed its hooks (no `--no-verify`). No build input was staged, so `npm run check:commit` was skipped by the hook, as the plan expected. In Task 3, mdformat padded the TC-9 row to the table width of 289 on the first pre-commit run and changed no other line (G17 11, G18b 0); the second run passed clean.

## Row verdicts

Applied exactly as the plan's `## Row verdicts` table, with no difference: 11 superseded (D-UTR-07, D-CF5-08, D-BG-704, D-BG-806, D-BG-808, D-BG-901, D-BG-902, D-BG-903, D-BG-904, D-BG-906, D-BG-907) and 19 amended (D-21-04, D-CF6-02, D-CF4-05, D-MB-04, D-MB-12, D-P3-01 with D-P3-02, D-BG-703, D-BG-705, D-BG-802, D-BG-803, D-BG-804, D-BG-805, D-BG-905, D-PG1-12, D-PG7-07, D-PG9-01, D-PG10-24, D-PG10-25, D-SG-11). The `## Context` bullet "v1.3 user-contract (D-30 binding)" got the X-CTX amended note.

D-BG-807 was checked and left unchanged byte for byte (G23 0): its rule still holds, and both of its coverage scenarios still exist in `features/plugin/configuration.feature` (lines 305 and 324). The row names no file, so it is still accurate.

## Design choices (from the plan)

1. No tracer task: docs-only, three independent edits with text gates.
2. Note format "Superseded/Amended <date> by D-NBC-xx (<IDs>): ...", with the date of the newest cited D-NBC row.
3. "Partly still true" counts only a part that still happens in a current scope.
4. TC-9 cites NFR-2 only.
5. The D-NBC-01 note goes at the end of its Decision cell.
6. The new rows cite the quick tasks that implement them (261207-tj7, 261207-tj8).

## Deviations

**1. [Rule 3 - Blocking] Two padded rows edited with a scoped Python replacement instead of the Edit tool**
- **Found during:** Task 2
- **Issue:** Rows D-21-04 and D-UTR-07 end with `| -- Locked` followed by exactly 346 spaces and `|`, and that suffix is identical in both rows. The nearest unique text sits about 1,330 to 1,385 spaces earlier (Rationale-cell padding), so an Edit old_string would have to carry well over 1,700 exact spaces.
- **Fix:** A short Python script (scratchpad, run with `python3 -I`) found each row by its unique `| **D-21-04 ` / `| **D-UTR-07 ` prefix, asserted exactly one match of `\| -- Locked {346}\|$`, and replaced only that Outcome cell with the plan's exact X-21-04 (amended: `| -- Locked. <note> |`) and X-UTR-07 (superseded: `| <note> |`) texts. The Rationale-cell padding is untouched. Every other change used the Edit tool. G7, G8, G11, G12, G13a-c confirm the result.
- **Commit:** `e97d13b6`

No other deviation. No text was reworded.

## Noticed, not changed

From the plan's `## For the orchestrator`:
- D-NBC-11 records the behavior that 261207-tj7 implements, and D-NBC-12 the change that 261207-tj8 makes. Merge this item with or after them; if either sibling fails or changes its rule, correct or drop the matching row before the batch PR.
- The `## Context` bullet "v1.3 user-contract" still names `test/architecture/no-legacy-markers.test.ts`, `test/lint-rules/lib/frontmatter.js`, and "the 34-rule MSG-* lint plugin". No D-NBC decision removed them, so the note leaves them out.
- D-BG-05 gives "the legacy `mcp.json` move seed (Phase 9)" as an example; that seed is deleted (D-NBC-08). Its rule still holds.
- `.planning/BACKLOG.md` MCPMIG-01 (the report of the AMIG-01 move) looks moot after the D-CF6-02 note.
- `.planning/BACKLOG.md` HOOKHEAL-01 (reconcile restores dropped hook groups) looks moot after the D-CF5-08 note: reset restores them.
- `.planning/codebase/ARCHITECTURE.md` says the plugin index has `schemaVersion` 7; the code says 8 (`shared/completion-cache.ts`). Item 261207-tj7 edits ARCHITECTURE.md in this batch.
- No CHANGELOG line: both edits are internal docs.

Also seen during this run: the `data.ts` section comment above `scopeMarketplaces` already reads "a state.json failure leaves its scope out (TC-9, amended)", so the code and the new TC-9 now agree.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `.planning/PROJECT.md` and `docs/prd/pi-claude-marketplace-prd.md` modified; no other file changed (G19 0, G20 present).
- Commits `7d94dc5c`, `e97d13b6`, `f971b0c8` exist on branch `worktree-agent-af0e37e963a1371de` (`git rev-list --count fdd99578..HEAD` = 3).
