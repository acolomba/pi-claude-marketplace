---
phase: 03
review: 03-REVIEW.md
---

# Phase 03: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | Review pass 1. Commit 8ea22cb8: the search keeps the best hits with a binary search, and sorts the whole list when the limit covers every hit. Pass 2 ran 268,136 property cases with no mismatch and timed `--limit 5000` at about 1 s, down from 78 s. |
| WR-01 | warning | fixed | Review pass 1. Commit 5a55bbd4 adds a scenario that shows the completions offering `search`. It fails when `search` is removed from the subcommands. |
| IN-01 | info | fixed | Review pass 1. Commit 13cca276: `docs/json-output.md` says what the count means when a catalog changes during a search. |
| IN-02 | info | fixed | Review pass 1. Commit c68fa2e9 corrects the header comment of the search. |
| IN-03 | info | fixed | Review pass 1. Commit c68fa2e9 corrects the comment of the completions. |
| IN-04 | info | fixed | Review pass 1. Commit 07836dcd: the timing script needs an absolute sandbox path, and a child started by hand stays inside the sandbox. Pass 2 traced every start. |
| IN-05 | info | fixed | Review pass 1. Commit 5a55bbd4 adds two scenarios: `--limit` before the terms, and the last `--limit` wins. |
| IN-06 | info | fixed | Review pass 2. Commit 1d2c8417: `compareNames` builds its collator once. 300,000 random name pairs compare the same as before, and a sort of 5,000 names takes about 11 ms where it took about 790 ms. The search still sorts up to three times at a large limit; each sort is now cheap. |
| IN-07 | info | skipped | Review pass 2. `search --limit --scope user review` reports `Invalid --limit value: "review"`, because the shared parser takes the `--scope` pair out first. The command is refused either way, and only the named word is off. A fix would scan the line before the shared parser, for a line that no one types on purpose. |
| IN-08 | info | fixed | Review pass 2. Commit 497b6346: the last-limit scenario uses three values, so a rule that kept the smallest would fail it. The orchestrator ran three mutants of `limitOf` in the search handler (the smallest value, the largest value, the first value) against `features/plugin/search.feature` under the adapter profile: each run ended with 41 of 42 scenarios passed and 1 failed. |

Two review passes ran. Pass 2 found no critical and no warning. The two fixes after pass 2 (IN-06 and IN-08) had no third review pass. They were checked in other ways: the comparison probe above, the focused tests and scenarios, and the full `npm run check` on the final tree.

The security audit found one more defect in the reviewed code (F-03-01 in `03-SECURITY.md`): a catalog with about 130,000 matches overflowed the stack. Commit 391c8848 fixes it with a unit case that fails on the earlier code.
