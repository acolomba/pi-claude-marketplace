---
phase: 02-search-command
plan: 04
status: complete
subsystem: plugin
tags: [plugin-search, search-command, cucumber, behavioral-tests]

requires:
  - phase: 02-search-command
    provides: "02-02: the plugin-search notification kind; 02-03: the search command, its route, and the plugin-search arms of features/lib/result-rows.ts"
provides:
  - "features/lib/path-marketplace.ts: OfferedPlugin.description?, readOfferedPluginsWithDescriptions(table), and manifestText writes `description` into a catalog entry that has one"
  - "features/step_definitions/marketplace/publishing.steps.ts: the step `the marketplace {string} offers these plugins with descriptions:` (columns name | version | description)"
  - "features/plugin/search.feature: twelve new scenarios (17 in the file) for the match, the rank, both output forms, the merged view, installs, git sources, --scope, and a failed catalog"
affects: [search command, Phase 3 search filters]

actuals:
  tokens: 4400
  tasks: 3
  commits: 2
plan_head_before: 250df3b2ac2f62ee8bc92a3e5d25808b9bb256a0
plan_head_after: 908617d80567dd79eb3ebdc785e5198d1def2f00

tech-stack:
  added: []
  patterns:
    - "A fixture column that only some scenarios need is a step of its own with a strict table parser, not an optional column on a shared step"

key-files:
  created: []
  modified:
    - features/lib/path-marketplace.ts
    - features/step_definitions/marketplace/publishing.steps.ts
    - features/plugin/search.feature

key-decisions:
  - "The description goes into the catalog entry only, not into plugin.json, because list and search read the catalog entry's description"
  - "The git-source row's table has no `version` column: the row has no version field, and recordTable would add the column if one appeared, so the table proves the absence"
  - "The failed-catalog row states only `name | scope | status`, which is every field the row has; `/claude:plugin list broken` in the same tree gives the same three fields"

patterns-established:
  - "A scenario's mutation check: change one expected cell per new scenario, run the whole feature, see exactly the new scenarios fail, then restore the file from a saved copy"

requirements-completed: [SRCH-02, SRCH-03, SRCH-04, SRCH-06, SRCH-07, SRCH-08, RANK-01, RANK-02, RANK-03, RANK-04, SROW-01, SROW-02, SROW-03, SROW-04, SCMD-03]

duration: 30min
completed: 2026-12-14
---

# Phase 2 Plan 04: Search Behavioral Scenarios Summary

**Twelve cucumber scenarios prove the search in a real headless Pi: case-blind matching on name and description, AND of terms, quoted phrases, the four-class rank and its tie order, the terminal text form with a failed catalog, the JSON payload, one ranked list across marketplaces and scopes, `list`'s statuses, `(remote)` with no git request, `--scope`, and a failed catalog beside a good one. A new step publishes plugins with catalog descriptions.**

## Performance

- Duration: about 30 minutes
- Tasks: 3 (2 commits; task 3 found nothing to fix)
- Files modified: 3

## Accomplishments

- A descriptions fixture: `readOfferedPluginsWithDescriptions` reads a `| name | version | description |` table through `requireColumns`, and `manifestText` writes `description` with the same conditional spread `writePluginFiles` uses for `dependencies`. No other caller of `manifestText` or `OfferedPlugin` sets the field, so every other `offers these plugins` step writes the same bytes as before.
- All scenarios passed on their first run except the git-source scenario, whose table first stated an empty `version` column that the row does not have (see Deviations).
- The real output matched every expectation that came from 02-CONTEXT.md, including the hand-traced rank order api-review, code-review, reviewer, linter, docs. No product bug was found.

## Task Commits

1. **Task 1: matching, ranking, and both output forms, with the descriptions fixture** - `060aee82` (test)
2. **Task 2: scopes, installs, git sources, and failures** - `908617d8` (test)
3. **Task 3: both profiles and check:static** - no commit (all passed)

## Scenarios Added, and the Change That Made Each Fail

Each mutation was applied to a copy of the feature, the whole file was run (adapter profile), exactly the new scenarios failed and the earlier ones passed, and the file was restored from the saved copy. Task 1: `12 scenarios (5 passed, 7 failed)`. Task 2: `17 scenarios (12 passed, 5 failed)`.

| Scenario | Changed cell (failed once) | What fails if the behavior were absent |
|----------|----------------------------|----------------------------------------|
| A term matches the name or the description, with case ignored | swapped the code-review and linter rows | Without case folding `REVIEW` matches nothing: the tally count 2 and both rows fail. Without the description match, linter is missing. |
| Every term must match | tally success count 1 -> 3 | With OR instead of AND, reviewer and lint also match: count and rows fail. |
| A quoted phrase is one term | swapped the code-review and lint rows (tie order) | If the phrase split into two words, merger ("Requests a pull") matches too. |
| Matches rank by field and by whole word, and equal matches follow the plugin name (RANK-02, RANK-03, RANK-04) | swapped the reviewer and linter rows | Any other order fails the table; the catalog order (docs, linter, reviewer, deploy, code-review, api-review) differs from the expected order at every position but none, so only the rank rule produces it. |
| A search with no match says so | `Plugin search: nothing matched.` -> `Plugin search: 0 matched` | Any other no-match text, or an extra line, fails the whole-text comparison. |
| Pi's terminal shows each match with its scope and description, then the failed catalog and the tally | `1 failure, 2 matched` -> `1 failure, 3 matched` | The whole notice is compared: a missing scope bracket, an uncut description, a missing failed header, or a reordered row fails. |
| Pi's JSON mode gives the plugin-search payload | long description cell replaced by the cut text | A cut description on the wire, or a missing `marketplace` or `scope` field, fails. |
| Matches from two marketplaces in both scopes form one ranked list | swapped code-review@extras and code-review@tools | Grouping by marketplace would put both extras rows together; the expected order interleaves extras, tools, extras. |
| An installed plugin shows the status that list gives it | alpha status `upgradable` -> `installed` | Without `list`'s row composition the installed row shows as `available` at 2.0.0. |
| A git-source plugin with no clone shows as remote, and the git host receives no request (SRCH-07, NFR-5) | status `remote` -> `available` | A clone would log a request at the git host and fail the last step; a version on the row would add a `version` column. |
| The scope flag keeps the rows of that scope | tally success count 1 -> 2 | Without the scope filter the user scope's code-review also matches. |
| An unreadable catalog shows as failed after the matches of a good one | severity `error` -> `warning` | Without the failed block the marketplaces step has no row and the tally has no failure; if the failure hid the good catalog, the plugin row is missing. |

## Pinned Terminal Text

```
Error: A marketplace operation has failed.

○ code-review@tools [user] v1.0.0 (available)
    Reviews every pull request for style, tests, and documentation ...
○ reviewer@tools [user] v1.0.0 (available)
    Checks style

⊘ broken [user] (failed)

Plugin search: 1 failure, 2 matched
```

The description (79 characters) is cut to 63 characters plus `...`, which ends at column 66.

## The `broken` Row

The search gives the failed catalog as `name: broken`, `scope: user`, `status: failed`, and no other field. A temporary scenario (not committed) ran `/claude:plugin list broken` on the same tree. It gave kind `cascade`, severity `error`, summary `A marketplace operation has failed.`, tally `Plugin list` with 1 failure, and the marketplace row `broken | user | failed`, the same three fields as the search.

## Gate Results at the Final Commit (`908617d8`)

| Gate | Exit | Result |
|------|------|--------|
| `npm run test:cucumber:profile -- --profile adapter` on search, help, state-generation-refusal | 0 | 58 scenarios (58 passed), 690 steps (690 passed) |
| `npm run test:cucumber:profile -- --profile builtin` on the same three files | 0 | 0 scenarios (see Deviations) |
| `npm run check:static` | 0 | passed |
| `npx tsc --noEmit` (task 1) | 0 | |
| `npx eslint` on the two changed .ts files (task 1) | 0 | |
| `npm run check:features` (tasks 1 and 2) | 0 | |
| `npm run fallow` (task 1) | 0 | |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` (task 2) | 0 | 17 scenarios (17 passed), 162 steps |
| pre-commit hook, both commits (`npm run check:commit`, gitlint) | 0 | passed |

`git status --porcelain -- features extensions test` prints nothing.

## Decisions Made

- The descriptions step is a new step with a required `description` column, as the plan chose, so the existing `offers these plugins:` parser keeps throwing on an unknown column.
- The plan's title "An installed plugin shows the status list gives it" became "An installed plugin shows the status that list gives it" for plain English.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan's expectation] The git-source row has no `version` field**
- **Found during:** Task 2
- **Issue:** The plan's column set `marketplace | id | name | status | reasons | scope | version` failed for the `remote` row: the row has no `version` field at all, so `recordTable` has no `version` column. In `list.feature` the column appears only because other rows have a version.
- **Fix:** The table states `marketplace | id | name | status | reasons | scope`. A version on the row would add the column and fail the step, so the table still proves "no version".
- **Files modified:** features/plugin/search.feature
- **Commit:** 908617d8

### Notes a reviewer may want to see

- **The builtin profile runs none of these scenarios.** The builtin profile's tag expression is `(@mcp or @builtin-only) and not @adapter-only`. The search, help, and generation-refusal scenarios are not MCP scenarios, and the cucumber rules forbid an implementation tag on a scenario that is not an MCP scenario. So the builtin run of the three files exits 0 with `0 scenarios`. The plan's truth "pass under both profiles" holds only in that sense. Making the builtin run execute them would need an `@mcp` tag that the rules forbid, so nothing was changed.
- The rank scenario's title cites RANK-02, RANK-03, and RANK-04, and the git-source title cites SRCH-07 and NFR-5; these are durable IDs that the cucumber rules allow in titles.
- The commit messages use the scope `search` (`test(search): ...`) as the run rules asked, not the plan's example `test(plugin): ...`, and end with this session's `Co-Authored-By` line, not the plan's.

## Issues Encountered

None besides the deviation above.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The search is proven in a real Pi under the adapter profile. Phase 3 can add the filter and `--limit` scenarios to the same feature file and reuse the descriptions step.

## Self-Check: PASSED

- FOUND: features/lib/path-marketplace.ts (`readOfferedPluginsWithDescriptions`, count 1)
- FOUND: features/step_definitions/marketplace/publishing.steps.ts (`offers these plugins with descriptions:`, count 1)
- FOUND: features/plugin/search.feature (17 scenarios)
- FOUND: 060aee82 and 908617d8 are ancestors of HEAD
