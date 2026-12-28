---
phase: 02-saved-values-in-skills-commands-and-agents
fixed_at: 2026-12-26T23:04:02Z
review_path: .planning/phases/02-saved-values-in-skills-commands-and-agents/02-REVIEW.md
iteration: 2
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 2: Code Review Fix Report

**Fixed at:** 2026-12-26T23:04:02Z
**Source review:** `.planning/phases/02-saved-values-in-skills-commands-and-agents/02-REVIEW.md`
**Iteration:** 2

**Summary:**

- Findings in scope: 2
- Fixed: 2. The second review confirmed WR-01.
- Skipped: 0

## Fixed Issues

### WR-01: An interrupted agent rewrite followed by a new value leaves the file stale for good

**Status:** fixed
**Files modified:** `persistence/agents-index-schema.ts`, `bridges/agents/option-body.ts`, `bridges/agents/grant-rewrite.ts`, and their tests
**Commit:** `5fe24ef`
**Applied fix:** The index gets the hash of the coming text before the first rename, and the last save drops it. A start accepts either hash. Each file is read again right before its rename, so an edit made in between stays. Twenty unit rows fail on the old code. No scenario can stop Pi between a rename and a save.
**Known rest:** Two narrower cases stay open (AR-02-15 in `02-SECURITY.md`).

### IN-01: A command with an unset option does not always stop

**Status:** fixed
**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** `6f25667`
**Applied fix:** The document names the case of a reference inside single quotes, where Bash keeps the text and the start goes on.
