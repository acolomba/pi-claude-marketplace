---
phase: 02
review: 02-REVIEW.md
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | Review pass 1. Commit 775d65c7: every plugin installed in the project clone stays out of the user block's available rows, with or without a selection. Pass 2 confirmed it with a probe. Commit 4cd44f8e adds a scenario that fails without the fix. |
| WR-02 | warning | fixed | Review pass 1. Commit cd012a82: the search ranks and shows each composed row by its own name and description. Commit f8f28aa6 puts the matching entry between two others in the unit case and the scenario. |
| WR-03 | warning | skipped | Review pass 1. The shared command line splitter reads an apostrophe as a quote for every command and reports no open quote. A fix belongs to all commands. Backlog candidate. |
| WR-04 | warning | fixed | Review pass 1. Commit 7140616d counts a combining mark as part of a word. Commits 39fa5dd9 and 06be6977 refine the rule (see IN-05 and WR-08). |
| WR-05 | warning | fixed | Review pass 1. Commit 52b898aa removes the network trap that could not fail. The lint rule and the git host scenario carry the proof. |
| WR-06 | warning | fixed | Review pass 2. Commit 288364a6: the unit test asserts the names the selection lets through. A mutant without the selection's match check fails it. |
| WR-07 | warning | fixed | Review pass 2. Commit 4cd44f8e adds four scenarios. Each fails when its fix is reverted. |
| WR-08 | warning | fixed | Review pass 3 and the security audit (T-02-01). Commit 06be6977: the whole-word check reads only the characters next to an occurrence. Four cost tests fail on the earlier code. The security auditor measured linear cost up to 4 MB. |
| WR-09 | warning | fixed | Review pass 3. Commit f8f28aa6: three entries of one name with the match in the middle. Keep-first and keep-last mutants fail the unit case and the scenario. |
| IN-01 | info | fixed | Review pass 1. Commit eb92436a corrects the meaning of a search row's `scope` in `docs/json-output.md`. |
| IN-02 | info | skipped | Review pass 1. A Greek final sigma follows the recorded rule: lowercase, then compare. The index agrees with it. |
| IN-03 | info | skipped | Review pass 1. No caller sends a `plugin-search` message through the plain `notify()` path. |
| IN-04 | info | fixed | Review pass 2. Commit d946dac2: the comment and the decision text say that rows with every key equal keep the catalog order. |
| IN-05 | info | fixed | Review pass 2. Commit 39fa5dd9: a mark joins a word only after a letter or a number. |
| IN-06 | info | fixed | Review pass 3. Commit 3f966dd8: two cases assert what the selection picks for installed plugins that the catalog does not declare. |
| IN-07 | info | fixed | Review pass 3. Commit 06be6977 rewords the comment for a term before a variation selector. |

Three review passes ran, the limit for this run. The fixes of pass 3 had no fourth review pass. They were checked in three other ways: each new test fails on a mutant, the security auditor audited commit 06be6977 again, and the full `npm run check` ran on the final tree.
