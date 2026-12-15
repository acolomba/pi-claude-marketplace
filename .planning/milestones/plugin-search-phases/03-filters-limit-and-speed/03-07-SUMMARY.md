---
phase: 03-filters-limit-and-speed
plan: 07
subsystem: edge
tags: [completions, search, cucumber]
status: complete

requires:
  - phase: 03-filters-limit-and-speed
    provides: "LIMIT_FLAG in edge/flag-catalog.ts and search's parse set with --limit (03-04)"
provides:
  - "No completion right after --limit for a verb that parses it"
  - "Cucumber step `the plugin completion set for {string} has no suggestions`"
affects: [completions, search]

actuals:
  tokens: 1530
  tasks: 1
  commits: 1
plan_head_before: 9b74f013a4e14cbfa470f6721df497f483fb5378
plan_head_after: 55522c0b5d4c46fe100ed06cf7722e5c84010af6

tech-stack:
  added: []
  patterns:
    - "Flag-value completion branches (--scope, --limit) live in one private helper that returns the suggestions or undefined"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - test/edge/completions/provider.test.ts
    - features/step_definitions/completion.steps.ts
    - features/plugin/search.feature

key-decisions:
  - "The --scope and --limit value branches moved into the private flagValueCompletions helper, because the inline branch raised getArgumentCompletions to fallow cognitive 16"

requirements-completed: [SCMD-02]

coverage:
  - id: D1
    description: "After --limit, the completions offer nothing for search; list and the other verbs are unchanged"
    requirement: SCMD-02
    verification:
      - kind: unit
        ref: "test/edge/completions/provider.test.ts#SCMD-02 offers an empty list after the limit flag / SCMD-02 still offers the verb's flags"
        status: pass
      - kind: e2e
        ref: "features/plugin/search.feature#After --limit the completions offer nothing (SCMD-02)"
        status: pass

duration: 13min
completed: 2026-12-14
---

# Phase 3 Plan 07: No completion after --limit Summary

**The completions return an empty list right after `--limit` for a verb that parses it, so a completed `search` line never passes a flag as the limit's value.**

## Performance

- Duration: about 13 minutes
- Completed: 2026-12-14
- Tasks: 1 of 1
- Files modified: 4

## Accomplishments

- `getArgumentCompletions` returns `[]` (not `null`) when the previous token is `LIMIT_FLAG` and the verb's parse set holds it. The `--scope` and `--limit` value branches now share the private helper `flagValueCompletions`.
- Four provider cases: `search review --limit ` and `search review --limit -` give `[]`; `search review --limit 5 -` gives the labels `--scope`, the five filters, and `--limit`; `list --limit -` gives `--scope` and list's five filters.
- New step `Then the plugin completion set for {string} has no suggestions`, which asserts an empty set and marks it compared.
- New scenario "After --limit the completions offer nothing (SCMD-02)" in `features/plugin/search.feature`.

## Task Commits

1. **Task 1: The completions offer nothing after `--limit`** - `55522c0b` (feat(search): offer no completion after --limit)

## Failed before the change (RED)

- Scenario "After --limit the completions offer nothing (SCMD-02)": failed at the new `Then` step. The set held search's seven flags (`search review --limit --scope ` and so on) where `[]` was expected.
- Unit `SCMD-02 offers an empty list after the limit flag for "search review --limit "`: failed, actual `null`.
- Unit `SCMD-02 offers an empty list after the limit flag for "search review --limit -"`: failed, actual the seven flag entries.
- The two `SCMD-02 still offers the verb's flags` cases passed before and after, as intended: they pin that the branch leaves those positions alone.

## Verification

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/completions/provider.test.ts test/architecture/flag-catalog-drift.test.ts`: tests 201, pass 201, fail 0.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/edge/completions/provider.ts`: 100% lines, branches, functions (branches 98/98, functions 24/24, lines 433/433).
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature features/plugin/list.feature features/plugin/reset.feature`: 72 scenarios passed, 768 steps passed (29 + 10 outline rows + 18 + 15 = 72).
- `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`: exit 0. `npx fallow dupes`: no code duplication.
- `grep -c 'has no suggestions' features/step_definitions/completion.steps.ts`: 1. `LIMIT_FLAG` in non-comment lines of provider.ts: 2. `search review --limit -` in search.feature: 2.
- `git diff --quiet 38fb7c3c -- .fallowrc.json eslint.config.js rule-packs/architecture.json`: exit 0.
- The commit passed the pre-commit hook (`npm run check:commit ... Passed`).

## Decisions Made

- The plan allowed the helper only if the branch broke the complexity limit; it did (fallow health: `getArgumentCompletions` cognitive 16), so both value branches moved into `flagValueCompletions(prevToken, verb, verbFlags, current, headPrefix)`. The parameter is named `verbFlags`, since it is the verb's parse set and holds `--limit`, a flag with a value.
- The header comment of `provider.ts` gained one line for branch 2a (SCMD-02), so its branch list stays true.
- The `search review --limit 5 -` and `list --limit -` cases compare labels only, as the plan suggested, so no clone group forms.

## Deviations from Plan

None - plan executed exactly as written.

## Scenario set

The items of the ROADMAP's Phase 2 and Phase 3 success criteria and of the CONTEXT's scenario list ("Behavioral tests (SCMD-04)"), each with the scenario that covers it. Scenarios are in `features/plugin/search.feature` unless named otherwise.

### Phase 2 success criteria

| Item | Scenario |
|------|----------|
| A term matches the name or the description, case ignored | "A term matches the name or the description, with case ignored" |
| A term matches as a substring | "A term inside a word matches the plugins that hold it" |
| Every term must match | "Every term must match" |
| A quoted term matches only that phrase | "A quoted phrase is one term" |
| Every catalog of the consulted scopes, one row per marketplace, scope, and name | "Matches from two marketplaces in both scopes form one ranked list"; "Of three catalog entries with one name, only the entry whose own description matches shows (SRCH-02)" |
| Installed plugins are searched; a dropped one shows `{not in manifest}` | "An installed plugin that its catalog dropped shows with not in manifest"; "A plugin the project installed from a user marketplace shows once, with the project scope (SROW-02, D-13-17)"; "A plugin the project installed is not offered as available when only the project's catalog of a shared marketplace folder is unreadable (SRCH-04, D-13-17)" |
| One flat list, name above description, whole word above substring, equal matches in a fixed order | "Matches rank by field and by whole word, and equal matches follow the plugin name (RANK-02, RANK-03, RANK-04)"; the two RANK-03 word-boundary scenarios |
| Row names `plugin@marketplace`, with the glyph, scope, status, version, reasons, and description | "Pi's terminal shows each match with its scope and description, then the failed catalog and the tally" |
| Status, version, and reasons as `list` gives them | "An installed plugin shows the status that list gives it" |
| JSON strategy carries the same rows in rank order | "Pi's JSON mode gives the plugin-search payload" |
| No match prints one info line | "A search with no match says so" |
| An unreadable catalog is reported, the others still show | "An unreadable catalog shows as failed after the matches of a good one"; the terminal scenario above |
| No network request; an uncloned git-source plugin shows as `(remote)` | "A git-source plugin with no clone shows as remote, and the git host receives no request (SRCH-07, NFR-5)" |
| A scope of another generation refuses `search` with the `reset` remedy | `features/plugin/state-generation-refusal.feature`, the outline "The command "<command>" refuses while the project scope is of another generation and changes nothing (GEN-03)", row `search demo` (outside the two files this section reads) |

### Phase 3 success criteria

| Item | Scenario |
|------|----------|
| The full command line runs; no `--scope` searches both scopes | "Matches from two marketplaces in both scopes form one ranked list" (both scopes); "The scope flag keeps the rows of that scope" |
| A search with no term is a usage error | Outline "A search with no usable term or limit reports a usage error", row `search` |
| Each status filter keeps its status | Outline "A status filter keeps only the matches that list shows with that status (SRCH-10)" (installed, available, unavailable, partial); "The remote filter keeps the git-source plugin not yet cloned, and the git host receives no request (SRCH-10, NFR-5)" |
| Two filters keep the matches of either | "Two status filters keep the matches of either one (SRCH-10)" |
| Default limit, `--limit <n>`, and the `not shown` count | "A search shows the first 20 matches and says how many it did not show"; "The limit flag sets how many matches show, and the tally counts the rest (SRCH-09)" |
| `help` lists `search`; `help search` shows its usage | `help.feature`: "Help shows the plugin usage"; "Help for the search topic shows the search usage" |
| The completions offer `search`'s flags, and nothing after `--limit` | "Search completes its flags (SCMD-02)"; "After --limit the completions offer nothing (SCMD-02)" |
| Matching, ranking, merge with installed plugins, filters, limit, no match, no network | The rows above |

### CONTEXT scenario list

| Item | Scenario |
|------|----------|
| Each of the five filters | Outline "A status filter keeps only ... (SRCH-10)" (four rows) and "The remote filter keeps ... (SRCH-10, NFR-5)" |
| Two filters together | "Two status filters keep the matches of either one (SRCH-10)" |
| A filter that no match passes | "A status filter that no match passes says nothing matched (SRCH-10)" |
| `--limit` with a cut, in text | "The limit flag sets how many matches show, and the tally counts the rest (SRCH-09)" |
| `--limit` with a cut, in JSON | "Pi's JSON mode gives the number of matches the limit leaves out (SRCH-09)" |
| The default limit with 21 matches | "A search shows the first 20 matches and says how many it did not show" |
| A limit above the number of matches | "A limit above the number of matches leaves nothing out (SRCH-09)" |
| The limit with a filter | "The limit applies to the matches that the status filter keeps (SRCH-09, SRCH-10)" |
| The three `--limit` usage errors | Outline "A search with no usable term or limit reports a usage error", rows `search review --limit`, `search review --limit 0`, `search review --limit ten` |
| `help search` | `help.feature`: "Help for the search topic shows the search usage" |
| The new last line of the top-level usage | `help.feature`: "Help shows the plugin usage" (and the three other top-level usage scenarios), last line `help [marketplace\|search]`; also "Help for an unknown topic is rejected with the help usage" for the help usage line |

### Items with no scenario

- **The completions offer `search` itself as a subcommand (Phase 3 criterion 4).** No scenario requests completions at the top level; only the unit case "TC-1 offers the whole top-level vocabulary at an empty prefix, in declaration order" in `test/edge/completions/provider.test.ts` pins it.
- **The `rpc` mode (Phase 2 criterion 3).** The search scenarios run the JSON mode only; no scenario runs `search` in rpc mode.
- **The flag catalog is the one source of the completions (Phase 3 criterion 4).** A structural claim, pinned by `test/architecture/flag-catalog-drift.test.ts`, not by a scenario.
- **The search composes rows only for the rows it shows (Phase 3 criterion 3).** Not visible to a user; the unit cases of the row limit (03-03) cover it. Under a file-status filter the search composes every matching row by design (P3-DC-03).
- **The recorded time measurement (Phase 3 criterion 5, SPD-02).** A record from the operator-run timing script (03-06), not a scenario, by decision P3-DC-07.
- **"Each one fails without the change."** This plan confirmed it only for its own scenario. The earlier scenarios' RED runs are recorded, where at all, in their own plans' SUMMARYs; this plan did not re-check them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

SCMD-02 is complete. SCMD-04 closes with the phase, once the orchestrator weighs the gaps listed under "Items with no scenario".

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/edge/completions/provider.ts, test/edge/completions/provider.test.ts, features/step_definitions/completion.steps.ts, features/plugin/search.feature
- FOUND: commit 55522c0b in HEAD's history
