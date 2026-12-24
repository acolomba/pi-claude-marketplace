---
phase: 10-skill-frontmatter-hooks
fixed_at: 2026-12-21T14:46:54Z
review_path: .planning/phases/10-skill-frontmatter-hooks/10-REVIEW.md
iteration: 1
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 10 code review fixes

The first pass covered both critical findings in [the review](10-REVIEW.md). The orchestrator handles the list performance warning separately.

## Fixed issues

### CR-01 Session tree navigation

Commit `b49e3b2d` is marked `fixed: requires human verification`.

Replay and boundary detection read session entries in append order. Changing branches cannot restore an expired hook or hide an active hook.

Files changed

- `extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts`
- `test/orchestrators/skill-hooks.test.ts`

### CR-02 Consent for forked skills

Commit `9e1af396` is marked `fixed: requires human verification`.

The resolver skips hooks from a skill with `context: fork`. Unsupported hooks from inline skills in the same plugin still require consent.

Files changed

- `extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts`
- `test/domain/skill-hooks-resolution.test.ts`
- `features/skill/hooks.feature`

## Verification

All focused tests and commit checks ran in the isolated review worktree with Node v26.15.1.

- Five new tests with Pi's in-memory session manager failed before CR-01. All 67 tests passed after the fix. They cover a branch change before a start, spend, refused restart or resume, and a resume after changing branches.
- The mixed-plugin test failed before CR-02. All 12 resolver tests passed after the fix. The new Cucumber scenario failed at the install result before the fix. Both the forked and inline cases passed afterwards under the adapter profile, including the `requires pi-subagents` warning.
- Both commits passed `npm run check:commit`. The combined `npm run check` passed at `9e1af396` with 3,171 scenarios and 462 direct coverage records.
