---
phase: 05-plain-scan-and-match-fields
plan: 04
subsystem: search
tags: [search, display-name, catalog-schema, rank]

requires:
  - phase: 05-plain-scan-and-match-fields
    provides: "05-01 to 05-03 left a scan of the catalog entries, with rankMatch deciding every match and rank"
provides:
  - "The catalog entry schema declares an optional text displayName; plugin.json does not"
  - "list's select candidates carry displayName when their catalog entry has one"
  - "SearchFields and rankMatch(terms, fields): the name class is the better of the name and the display name"
  - "Both passes of the search rank with the display name; the second pass finds it in a map keyed by scope, marketplace, name, and description"
  - "Two scenarios: a display-name match that ranks with the name matches, and a catalog with a non-text display name that fails"
affects: [05-05 (the marketplace name joins SearchFields), 05-06 (documents name the four fields)]

actuals:
  tokens: 9073
  tasks: 2
  commits: 2
plan_head_before: 7fd6c83d1a17fc58f74037b8096eb3af7c0d81a1
plan_head_after: e5054b06d758babdfe3606b892b0bf41bc46a6ee

tech-stack:
  added: []
  patterns:
    - "A field that a composed row does not carry reaches the second pass through a map that the second pass's select fills from its candidates"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/plugin.ts
    - test/domain/components/plugin.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - extensions/pi-claude-marketplace/domain/search-match.ts
    - test/domain/search-match.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - test/orchestrators/plugin/search.test.ts
    - features/plugin/search.feature

key-decisions:
  - "The display-name map of the second pass is keyed by scope, marketplace, plugin name, and description; the first candidate of a key wins"
  - "nameFieldMatch scans the display name only when the name is not already a whole-word match and the display name is present, so a missing display name never changes a rank"

patterns-established: []

requirements-completed: [SMF-01]

coverage:
  - id: D1
    description: "A term matches a catalog entry's display name and ranks as a name match; the row shows the plugin name"
    requirement: SMF-01
    verification:
      - kind: unit
        ref: "node --test plugin.test.ts search-match.test.ts plugin/search.test.ts list-flow.test.ts: 285 tests, 0 fail; direct coverage of the four sources exit 0 (100%)"
        status: pass
      - kind: e2e
        ref: "scenario 'A term matches the display name of a plugin, which ranks with the name matches (SMF-01)': passes; fails on the pre-change sources (deploy missing, 2 matched)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A display name that is not text fails its catalog; the other catalogs still match"
    requirement: SMF-01
    verification:
      - kind: unit
        ref: "reject row {displayName: 1} and a @ts-expect-error check in plugin.test.ts (51 tests, 0 fail)"
        status: pass
      - kind: e2e
        ref: "scenario 'A catalog whose display name is not text fails, and the other catalogs still match (SMF-01)': passes; fails on the pre-change sources (the catalog loads, no failure shown)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every earlier search result is unchanged"
    requirement: SCAN-02
    verification:
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature: 52 scenarios, 480 steps passed"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 04: A display name matches as a name Summary

A search term now also matches the `displayName` of a catalog entry, ranked as a name match, from the catalog schema through `list`'s select candidates and both passes of the search, while every row still shows the plugin name; a catalog entry whose display name is not text fails its whole catalog.

## Performance

- Duration: about 45 minutes (2026-12-15T15:15Z to 2026-12-15T16:00Z)
- Tasks: 2
- Files: 9 modified, 0 created

## Accomplishments

- `domain/components/plugin.ts`: the private `CATALOG_DISPLAY_NAME_FIELD` (optional text `displayName`, D-PS-11) is spread into `PLUGIN_ENTRY_SCHEMA` only. `PLUGIN_MANIFEST_SCHEMA` is unchanged (the awk guard prints 0).
- `orchestrators/plugin/list-flow.ts`: the `select` candidates have an optional `displayName` (documented as the catalog entry's display name, SMF-01). `rowCandidatesOf` sets it by a conditional spread through a private `displayNameOf(entry)`, for an installed candidate from the declared lookup's entry and for a not-installed candidate from its entry.
- `domain/search-match.ts`: exported `SearchFields { name; displayName; description }`; `rankMatch(terms, fields)`; a private `nameFieldMatch` returns the better class of the name and the display name. `SearchRank` is unchanged.
- `orchestrators/plugin/search.ts`: `candidateHits` passes the candidate's display name. The second pass's `select` calls `recordDisplayNames`, which records the display name of each selected candidate under `displayNameKey(scope, marketplace, name, description)`, first value wins. `searchBlocks` and `rankedRows` take that map; `rankedRows` computes the row's scope first and looks the display name up under it.
- Tests: the schema test and accept table include `displayName`; the list-flow candidate test gives `alpha` and the first `beta` display names and expects them on those two candidates only; every `rankMatch` call in `search-match.test.ts` goes through `fieldsOf(name, description)`, and a six-row SMF-01 table covers the display name; `search.test.ts` gained a two-row table (a catalog entry and an installed plugin selected by the display name alone), the rank test (`zeta-deploy` with `Review Deployer` above `alpha` with `Review helper`), and the first-entry test.
- Two scenarios in `features/plugin/search.feature`; the feature description now says "name, display name, or description".

## Task Commits

1. Task 1 (tracer), a display name matches as a name, from the catalog to the row: `353db61d` feat(search): match a plugin's display name
2. Task 2, a display name that is not text fails its catalog: `e5054b06` test(search): show that a non-text display name fails its catalog

## Files Created/Modified

- `extensions/pi-claude-marketplace/domain/components/plugin.ts`: the catalog-only display name field.
- `test/domain/components/plugin.test.ts`: the schema property, an accepted entry, a reject row, and a compile-time check.
- `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts`: the candidate field and `displayNameOf`.
- `test/orchestrators/plugin/list-flow.test.ts`: the candidate test with display names, titled with SMF-01.
- `extensions/pi-claude-marketplace/domain/search-match.ts`: `SearchFields`, `nameFieldMatch`, and the new `rankMatch` signature.
- `test/domain/search-match.test.ts`: `fieldsOf` and the SMF-01 table.
- `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`: the display name in both passes.
- `test/orchestrators/plugin/search.test.ts`: `catalog` takes a display name, `candidatesOf` mirrors the conditional field, and four SMF-01 tests.
- `features/plugin/search.feature`: two scenarios and the feature description.

## Decisions Made

- `displayNameOf` is a small private helper in `list-flow.ts`, shared by the installed and not-installed candidates; it needed a type-only import of `PluginEntry`.
- `nameFieldMatch` takes the folded display name as `string | undefined` and skips it when undefined. Folding `undefined` to `""` would have made an empty term a whole-word match of an empty display name and changed the rank of the existing empty-term case.
- The display-name key is `JSON.stringify([scope, marketplace, name, description])`; an undefined description becomes `null`, which no string description can collide with.
- In the first-entry test, the two rows differ by version (`1.0.0` and `2.0.0`) so that the notification shows that both rows are there.
- The tracer gate after Task 1: the verify commands ran on the committed tree, and the commit hook's `check:commit` passed; nothing changed between them.

## Deviations from Plan

1. **Feature description.** The description of `features/plugin/search.feature` said "whose name or description holds every search term". Task 1 made that wrong, so it now says "name, display name, or description". The plan did not list this line. 05-05 will have to add the marketplace name to it.
2. **Count of `rankMatch` calls.** The plan said that `search-match.test.ts` had 21 calls; at `7fd6c83d` it had 20, and all 20 now pass a field record. No expected rank changed.

No other deviation. The plan's line numbers came from `d2b49fa2`; I found the code by its text.

## The first-entry limit

A composed row carries no display name, and the second pass picks rows by name. So the second pass ranks every composed row with the display name it recorded under the row's scope, marketplace, name, and description, and the first candidate of a key wins. Two catalog entries with the same name and the same description therefore share the first entry's display name:

- If the first entry's display name matches, both rows show. The unit test `SMF-01: two entries with one name and one description share the first entry's display name, so both rows show` proves this.
- If only the second entry's display name matches, the first pass finds one hit, but the second pass ranks both rows with the first entry's display name and shows neither. Not tested. Carrying the display name on the row (backlog DISPLAYNAME-01) would remove the limit.

## Effect outside the search

`displayName` is part of `PLUGIN_ENTRY_SCHEMA`, and the marketplace schema has `plugins: Type.Array(PLUGIN_ENTRY_SCHEMA)`. A catalog with an entry whose `displayName` is not text now fails to load in every command that reads it: `list`, `info`, `install`, `update`, `browse`, and the others, as well as `search`. It shows as a failed catalog. During the Task 2 draft, a probe scenario that I did not commit showed `/claude:plugin list` with `⊘ broken [user] (failed)` and `Plugin list: 1 failure, 1 success`, which is the same failed row that the search shows. Claude Code declares the field as text and refuses such a catalog too (P5-DC-03, T-05-08 accepted).

## Red evidence

- Task 1 scenario on the pre-change sources (the four sources replaced by `HEAD` while the new tests stayed): it failed, and the output showed code-review and lint but no deploy row, with `Plugin search: 2 matched` in place of `3 matched`.
- Task 2 scenario on the sources of `7fd6c83d`: it failed after 20 s waiting for the notice. The screen showed `○ code-review@tools [user] v1.0.0 (available)` and `Plugin search: 1 matched` with no failed catalog, because the catalog loaded.
- After each run I put the sources back and checked them with `git status`.

## Check Results

Task 1:
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/plugin.test.ts test/domain/search-match.test.ts test/orchestrators/plugin/search.test.ts test/orchestrators/plugin/list-flow.test.ts`: exit 0, 285 tests, 285 pass, 0 `not ok`.
- `npm run test:coverage:direct -- <each of the four sources>`, chained with `&&`: exit 0. Locally the command prints nothing when coverage is 100%.
- `npx tsc --noEmit`: exit 0. `npx eslint --max-warnings 0 <the 8 .ts files>`: exit 0. `npm run fallow`: exit 0. `npm run check:features`: exit 0. `npx fallow dupes`: exit 0, no duplication.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 51 scenarios (51 passed), 468 steps.
- Greps: `CATALOG_DISPLAY_NAME_FIELD` in code 2; in the manifest schema 0; `export interface SearchFields` 1; `rankMatch(... .description)` 0; `displayName` in list-flow code 5; `SMF-01` per test file 3/1/1; `Review Deployer` 1.
- `SKIP=npm-check pre-commit run --files <9 files>`: exit 0 twice, with no `Failed` and no `files were modified`. Commit hook, including `npm run check:commit`: passed.

Task 2:
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/plugin.test.ts`: exit 0, 51 tests, 0 fail.
- `npx tsc --noEmit && npx eslint --max-warnings 0 test/domain/components/plugin.test.ts && npm run check:features`: exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 52 scenarios (52 passed), 480 steps.
- Greps: `"displayName": 1` 1; `displayName: 1` in the test 2; scenario headings 41.
- `SKIP=npm-check pre-commit run --files <2 files>`: exit 0 twice. Commit hook: passed (`check:commit` ran in the first pass).

Not run: `npm run check` (the orchestrator runs it after the wave), the cucumber `builtin` profile, the integration suite, and any search scenario outside `features/plugin/search.feature`.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: every modified file listed above.
- FOUND: 353db61d, e5054b06 (ancestors of HEAD).
