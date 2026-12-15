---
phase: 05-plain-scan-and-match-fields
plan: 05
subsystem: search
tags: [search, marketplace-name, rank, help, docs]

requires:
  - phase: 05-plain-scan-and-match-fields
    provides: "05-04 left SearchFields { name; displayName; description } and a two-number rank"
provides:
  - "SearchFields.marketplace: a term also matches the recorded marketplace name, with no credit (SMF-02)"
  - "SearchRank.pluginFieldMatches: the third rank number, compared after the two earlier ones (D-PS-11)"
  - "Both passes of the search pass the marketplace name to rankMatch"
  - "The SMF-02 scenario, the edge tests, and the help line and guides that name the four match fields"
affects: [05-06 (README and CHANGELOG still name two fields)]

actuals:
  tokens: 10794
  tasks: 3
  commits: 3
plan_head_before: 57a3783b888b03558cf09ac07fe8fb1dbc8d3844
plan_head_after: 53697acbd742315192029b693512edb2196bc6ed

tech-stack:
  added: []
  patterns:
    - "rankMatch sums what a private termRank gives for each term; a marketplace-only term gives a zero rank"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/search-match.ts
    - test/domain/search-match.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - test/orchestrators/plugin/search.test.ts
    - features/plugin/search.feature
    - extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts
    - test/edge/handlers/plugin/help.test.ts
    - features/plugin/help.feature
    - docs/output-catalog.md
    - docs/json-output.md
    - test/architecture/catalog-uat/catalog-contract.test.ts

key-decisions:
  - "The marketplace name is tested with a plain substring check (includes), since it earns no class"
  - "The rank field is named pluginFieldMatches, as the plan proposed"

patterns-established: []

requirements-completed: [SMF-02]

coverage:
  - id: D1
    description: "A term matches the marketplace name with no credit and ranks below a description match"
    requirement: SMF-02
    verification:
      - kind: unit
        ref: "node --test search-match.test.ts plugin/search.test.ts edge/handlers/plugin/search.test.ts: 152 tests, 0 fail; direct coverage of both sources exit 0 (100%)"
        status: pass
      - kind: e2e
        ref: "scenario 'A term matches the marketplace name, which ranks below a description match (SMF-02)': passes; fails on the pre-change sources (deploy missing, 1 matched) and without the third comparison (deploy sorts first)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Edges: description and marketplace both hold the term; one plugin name in two marketplaces; a dropped installed plugin"
    requirement: SMF-02
    verification:
      - kind: unit
        ref: "node --test search-match.test.ts plugin/search.test.ts: 113 tests, 0 fail"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every earlier search result is unchanged"
    requirement: SCAN-02
    verification:
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature: 53 scenarios passed; every earlier unit expectation kept its rows and order"
        status: pass
    human_judgment: false
  - id: D4
    description: "The help text and the two guides name the four match fields"
    requirement: SMF-02
    verification:
      - kind: unit
        ref: "help, catalog-uat, and json-output-docs tests: 224 tests, 0 fail"
        status: pass
      - kind: e2e
        ref: "help.feature and search.feature, adapter profile: 59 scenarios passed"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 05: The marketplace name matches, below the plugin's own text Summary

A search term now also matches the plugin's recorded marketplace name with no name or whole-word credit, and a third rank number, `pluginFieldMatches`, puts such a plugin below every plugin whose name, display name, or description holds the same term; the help line, the output catalog, and the JSON guide name the four fields.

## Performance

- Duration: about 50 minutes (2026-12-15, ending 16:40Z)
- Tasks: 3
- Files: 11 modified, 0 created

## Accomplishments

- `domain/search-match.ts`: `SearchFields.marketplace` (the recorded name after `@`, SMF-02) and `SearchRank.pluginFieldMatches` (D-PS-11). The per-term work moved into a private `termRank(fields, term)`: a name-class match gives 1/x/1, a description match 0/x/1, a marketplace-only match 0/0/0 (`NO_CREDIT`), and no match `undefined`. `rankMatch` folds the four fields once and sums. `compareSearchHits` compares `pluginFieldMatches` after `wholeWordMatches`. The module header and both docs name the four fields.
- `orchestrators/plugin/search.ts`: `candidateHits` passes `marketplace: input.mpName`, and `rankedRows` passes `marketplace: block.name`. The module header and both docs say that a candidate or row with no catalog entry matches by its name and its marketplace name.
- `test/domain/search-match.test.ts`: `fieldsOf` and the SMF-01 records carry the marketplace `mp`, which holds no term of any case. Every expected rank gained `pluginFieldMatches` equal to its count of matched terms (0 for the empty term list, 2 for the two-term order cases and for the term listed twice). A five-row SMF-02 table, and two `compareSearchHits` rows: 0/0/1 before 0/0/0, and 0/1/1 before 0/0/2, each with the winner's name sorting last.
- `test/orchestrators/plugin/search.test.ts`: the tracer test (lint with `Reviewer tool` above `deploy@reviewers`), and a two-row SMF-02 table: one plugin name in two marketplaces, and an installed plugin that its catalog dropped. Each asserts the notification and the picks of both calls.
- `features/plugin/search.feature`: the description names the marketplace name, and the scenario `A term matches the marketplace name, which ranks below a description match (SMF-02)`.
- `SEARCH_HELP`, its test, the help scenario (table padded again), the `search-help` catalog state, the catalog's search intro, and the JSON guide's `plugin-search` kind.

## Task Commits

1. Task 1 (tracer), a marketplace name matches and ranks below a description match: `c8ef1d3c` feat(search): match the marketplace name below the plugin's own text
2. Task 2, edge cases: `c08c5d77` test(search): cover the marketplace-name match edges
3. Task 3, help and guides: `53697acb` docs(search): say which fields a search term matches

## Files Created/Modified

- `extensions/pi-claude-marketplace/domain/search-match.ts`: the fourth field, the third number, `termRank`.
- `test/domain/search-match.test.ts`: the third number in every rank, the SMF-02 rows.
- `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`: the marketplace name in both field records.
- `test/orchestrators/plugin/search.test.ts`: three SMF-02 tests.
- `features/plugin/search.feature`: the description and the SMF-02 scenario.
- `extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts`, `test/edge/handlers/plugin/help.test.ts`, `features/plugin/help.feature`: the help line.
- `docs/output-catalog.md`, `docs/json-output.md`: the four fields.
- `test/architecture/catalog-uat/catalog-contract.test.ts`: `EXPECTED_UTF8_BYTES` 68,513 to 68,542.

## Decisions Made

- The marketplace name is tested with `includes`, not `fieldMatch`, because it earns no class; an empty term never reaches it, since it already matches the name.
- `termRank` returns a whole `SearchRank` per term, so `rankMatch` has no branch per class and both complexity gates stay green (fallow exit 0).
- In the comparator tests, each hit pair has one term count: the RANK-02 pair is 1/0/2 against 0/2/2, and the permutation test's `zeta` hit is 2/0/2. The `hit` helper's default rank is 1/1/1.
- The SMF-02 unit test lists `reviewers` before `tools`, so the picks of the second call read `deploy`, then `lint`.

## Fixture marketplace names

No fixture was renamed. The unit tests use `tools`, `acme`, `zeta`, and now `reviewers`, `mp`; their terms are `review`, `reviews`, `view`, `reviews code`, `code`, `ships`. The scenarios use `tools`, `broken`, `kits`, `extras`, `official`, and now `reviewers`; their terms are `view`, `review`, `REVIEW`, `review pull`, `pull requests`, `re`, `reviews`, `zzz`, `alpha`, `ghp`, `kit`, `deploy`, and the 257-character term. Only `kits` holds a term (`kit`), and every plugin of `kits` is named `kit-...`, so it adds no row. No earlier unit test or scenario changed its rows, count, or order: the 52 earlier scenarios of `search.feature` pass unchanged, and no earlier expectation in `search.test.ts` changed.

## Deviations from Plan

1. **[Rule 3 - Blocking] The catalog byte pin.** `test/architecture/catalog-uat/catalog-contract.test.ts` pins the UTF-8 bytes of the catalog's examples. The longer help line in the `search-help` state adds 29 bytes, so the contract test failed with `68542 !== 68513`. I set `EXPECTED_UTF8_BYTES` to `68_542` in the Task 3 commit. The plan did not list this file.
2. **The tracer gate.** Auto mode: the verify commands ran on the tree that was committed, and the commit hook's `check:commit` passed.

No other deviation. The plan's line numbers came from `d2b49fa2`; I found the code by its text.

## Red evidence

- Task 1 scenario on the pre-change `search-match.ts` and `search.ts` (from `HEAD` before the commit): failed; the screen showed only `lint@tools` and `Plugin search: 1 matched`.
- Task 1 scenario with only the line `b.rank.pluginFieldMatches - a.rank.pluginFieldMatches ||` removed: failed; `deploy@reviewers` printed above `lint@tools`, so the result read from the anchor line `lint@tools` down lacked it.
- `search-match.test.ts` with `pluginFieldMatches` compared before `wholeWordMatches`: 1 failure, `SMF-02 / D-PS-11: whole-word matches compare before plugin-field matches`.
- After each run I copied the sources back and checked them with `cmp`.

## Check Results

Task 1:
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-match.test.ts test/orchestrators/plugin/search.test.ts test/edge/handlers/plugin/search.test.ts`: exit 0, 152 tests, 0 fail.
- `npm run test:coverage:direct -- <search-match.ts>` exit 0; `-- <search.ts>` exit 0 (prints nothing at 100%).
- `npx tsc --noEmit` exit 0; `npx eslint --max-warnings 0 <4 files>` exit 0; `npm run fallow` exit 0; `npm run check:features` exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 53 scenarios (53 passed), 491 steps.
- Greps: `pluginFieldMatches` in code 7; `readonly marketplace: string` 3; `SMF-02` lines per file 3/1/1 (after Task 2: 3/2/1, because the new rows sit in the existing tables); `whose name or description holds` 0.
- `SKIP=npm-check pre-commit run --files <5 files>`: exit 0 twice. Commit hook with `check:commit`: passed.

Task 2:
- `node --test test/domain/search-match.test.ts test/orchestrators/plugin/search.test.ts`: exit 0, 113 tests, 0 fail.
- `npx tsc --noEmit` exit 0; `npx eslint --max-warnings 0 <2 files>` exit 0; `npm run fallow` exit 0; `npx fallow dupes` exit 0, no duplication.
- Greps: `@reviewers [user] v1.0.0 (installed) {not in manifest}` 1; `reviewers` 9.
- `SKIP=npm-check pre-commit run --files <2 files>`: exit 0 twice. Commit hook: passed.

Task 3:
- `node --test help.test.ts catalog-contract catalog-wire catalog-parser json-output-docs`: first exit 1 (the byte pin), then exit 0, 224 tests, 0 fail.
- `npm run test:coverage:direct -- <help.ts>` exit 0; `npx tsc --noEmit` exit 0; `npm run fallow` exit 0; `npm run check:features` exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature features/plugin/search.feature`: exit 0, 59 scenarios (59 passed), 521 steps.
- Greps: the four-field phrase 1/1/1/2/1; the two-field phrases 0 in all five files.
- `SKIP=npm-check pre-commit run --files <6 files>`: exit 0 twice. Commit hook: passed.

Not run: `npm run check` (the orchestrator runs it after the wave), the cucumber `builtin` profile, the integration suite, and any scenario outside `search.feature` and `help.feature`.

## Left for later

`README.md` line 445 still says "by name or description" and "in its name or in its description"; the localized READMEs and the CHANGELOG entry likely do too. The context gives them to the documents work, which `05-06-PLAN.md` covers (it names the README), and this plan's files do not include them.

## Issues Encountered

None besides the byte pin.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: every modified file listed above.
- FOUND: c8ef1d3c, c08c5d77, 53697acb (ancestors of HEAD).
