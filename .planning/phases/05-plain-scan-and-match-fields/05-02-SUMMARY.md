---
phase: 05-plain-scan-and-match-fields
plan: 02
subsystem: search
tags: [search, usage-error, term-cap, output-catalog]

requires: []
provides:
  - "termError(terms) and MAX_TERM_CODE_POINTS = 256 in edge/handlers/plugin/search.ts: the no-term, blank-term, and too-long checks in that order"
  - "The usage error `Search term too long: at most 256 characters.` with SEARCH_USAGE, before any file is read"
  - "The output catalog state search-term-too-long and its fixture"
affects: [05-05 (help text)]

actuals:
  tokens: 3713
  tasks: 2
  commits: 2
plan_head_before: 40b79b23d773eb32845f2f813f35ef93e2aea1fe
plan_head_after: 672a39c973f61b83dabf361980873f7119e45836

tech-stack:
  added: []
  patterns:
    - "The term checks are one pure function beside limitValueError, so the handler keeps one refusal block for the terms"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - test/edge/handlers/plugin/search.test.ts
    - features/plugin/search.feature
    - docs/output-catalog.md
    - test/architecture/catalog-uat/fixtures/plugin-search.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts

key-decisions:
  - "The handler counts code points with Array.from(term).length, because ESLint's @typescript-eslint/no-misused-spread refuses [...term] and the plan allows no suppression (SCAN-03, D-PS-12)"

patterns-established: []

requirements-completed: [SCAN-03]

coverage:
  - id: D1
    description: "A term of more than 256 code points is refused with the fixed message and the usage line before any file is read; 256 code points still search"
    requirement: SCAN-03
    verification:
      - kind: unit
        ref: "node --test test/edge/handlers/plugin/search.test.ts (refusal and delegating rows labelled 257/256 letters, 257/256 astral characters, a quoted phrase, and the order rows)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A scenario shows the refusal of a 257-letter term, and it fails without the handler change"
    requirement: SCAN-03
    verification:
      - kind: e2e
        ref: "features/plugin/search.feature: A search term longer than 256 characters is a usage error (SCAN-03); red at d2b49fa2's handler, green after"
        status: pass
    human_judgment: false
  - id: D3
    description: "The output catalog documents search-term-too-long, its fixture renders the same text, and the order note lists the check last"
    requirement: SCAN-03
    verification:
      - kind: unit
        ref: "node --test catalog-contract, catalog-wire, catalog-parser (80 tests)"
        status: pass
    human_judgment: false

duration: 24min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 02: A search term of more than 256 code points is a usage error Summary

`/claude:plugin search` now refuses a term longer than 256 Unicode code points with `Search term too long: at most 256 characters.` and the usage line, after the blank-term check and before any file read; a scenario and the output catalog show it.

## Performance

- Duration: about 24 minutes (2026-12-15T14:25:48Z to 2026-12-15T14:49:37Z)
- Tasks: 2
- Files modified: 8

## Accomplishments

- `termError(terms)` replaces the no-term and blank-term blocks of `makeSearchHandler` with one pure function and adds the 256-code-point cap (SCAN-03, D-PS-12). The message is fixed text, so the refused term is never printed back.
- The handler tests gained eight refusal rows and two delegating rows. The 256-astral-character row (512 code units) searches, which a count of code units would refuse, so the row tells code points from code units.
- A new scenario in `features/plugin/search.feature` shows the refusal of a 257-letter term.
- `docs/output-catalog.md` has the state `search-term-too-long`, and the `search-no-term` order note names all five checks.

## Task Commits

1. Task 1, a term of more than 256 code points is a usage error: `249549d3` feat(search): refuse a search term longer than 256 characters
2. Task 2, the output catalog documents the too-long term: `672a39c9` docs(catalog): document the search term length error

## Files Created/Modified

- `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts`: `MAX_TERM_CODE_POINTS`, `termError`, one term refusal block, and the header's list of refusals.
- `test/edge/handlers/plugin/search.test.ts`: the new rows, an optional `label` for long arguments, SCAN-03 in the header and both title templates, and a `DelegatingCase` interface for the delegating table.
- `features/plugin/search.feature`: the scenario after the usage Outline.
- `docs/output-catalog.md`: the new state and the order note.
- `test/architecture/catalog-uat/fixtures/plugin-search.ts`: the fixture `search-term-too-long`.
- `test/architecture/catalog-uat/catalog-{contract,parser,wire}.test.ts`: the state counts 361 to 362, the presented count 375 to 376, and the catalog bytes 68,324 to 68,513.

## Decisions Made

- The length counts code points with `Array.from(term).length`, not `[...term].length`. See deviation 1.
- `termError` carries no doc comment; the code shows the order of its checks.
- The catalog note adds one sentence that the plan did not list: "The message does not show the term." It states the privacy prohibition of SCAN-03 for a reader.
- The test labels read as phrases (for example `a term of 257 letters`), so the titles read `refuses a term of 257 letters with "..."`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Code points counted with Array.from, not spread**
- **Found during:** Task 1
- **Issue:** ESLint's `@typescript-eslint/no-misused-spread` fails `[...term].length`, and the run constraints forbid a suppression marker.
- **Fix:** `Array.from(term).length`, which also iterates by code point. The plan's grep for `[...term].length` therefore prints 0; the 256-astral-character delegating row proves the count is in code points.
- **Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts`
- **Commit:** `249549d3`

**2. [Rule 3 - Blocking] The delegating table got a typed constant**
- **Found during:** Task 1
- **Issue:** The delegating table spreads a `.map(...)` result, so TypeScript does not normalize the optional `label` across its rows (TS2339).
- **Fix:** an interface `DelegatingCase` with `label?` and a `const delegatingCases: readonly DelegatingCase[]`. The test body is unchanged. The refusal table needed no change of this kind.
- **Files modified:** `test/edge/handlers/plugin/search.test.ts`
- **Commit:** `249549d3`

**3. [Rule 3 - Blocking] The catalog tests pin the count and bytes of the catalog**
- **Found during:** Task 2
- **Issue:** `catalog-contract.test.ts` (`EXPECTED_STATE_COUNT`, `EXPECTED_UTF8_BYTES`), `catalog-parser.test.ts` (examples length), and `catalog-wire.test.ts` (`PRESENTED.length` and the emitted key count) pin the catalog's size, and the plan's file list left them out.
- **Fix:** 361 to 362, 375 to 376, and 68,324 to 68,513 bytes (the new block's 189 bytes), as commit `4b06a1a5` did for the earlier search states.
- **Files modified:** the three catalog tests
- **Commit:** `672a39c9`

## Check Results

Task 1:
- `node --import scripts/isolated-pi-home.mjs --test test/edge/handlers/plugin/search.test.ts test/edge/handlers/plugin/help.test.ts`: exit 0, 66 tests, 66 pass.
- `CI=1 npm run test:coverage:direct -- extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts`: exit 0, 100% lines, branches, and functions (branches 40/40, functions 9/9, lines 130/130).
- `npx tsc --noEmit && npx eslint --max-warnings 0 <handler> <test> && npm run fallow && npm run check:features`: exit 0 (the first run exited 2 on TS2339 and the second on `no-misused-spread`; both are fixed above).
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 50 scenarios and 459 steps passed. An earlier run under a load average near 28 on 28 cores exited 1: the two json-mode scenarios (`search.feature:356` and `:708`) timed out at 25 s. They timed out the same way with the handler of HEAD, so the change did not cause it, and they passed on the rerun.
- Red proof: with the handler of `40b79b23` restored and the new scenario in place, `--name "longer than 256"` exited 1 (kind `plugin-search`/`info` against the expected `usage-error`/`error`). The changed handler was then restored.
- Greps: `MAX_TERM_CODE_POINTS = 256` count 1; `[...term].length` count 0 (deviation 1); the message in the test and the feature, 1 each; `search x{257}"` count 1; scenario headings 39; `SCAN-03` in the test 3.
- `SKIP=npm-check pre-commit run --files <3 files>`: exit 0 twice. The commit hook, `npm run check:commit` included, passed.

Task 2:
- `node --import scripts/isolated-pi-home.mjs --test` over catalog-contract, catalog-wire, and catalog-parser: exit 0, 80 tests, 80 pass (the first run failed five tests on the pinned counts; deviation 3).
- `npx tsc --noEmit && npx eslint --max-warnings 0 test/architecture/catalog-uat && npm run fallow`: exit 0.
- Greps: `catalog-state: search-` count 16; `search-term-too-long` 1 in each file; the `search-no-term` order note names the too-long term (awk prints 1).
- `SKIP=npm-check pre-commit run --files <5 files>`: exit 0 twice. The commit hook, `npm run check:commit` included, passed.

Not run: `npm run check` (the orchestrator runs it after the wave), the cucumber `builtin` profile (the new scenario has no MCP tag, so only the adapter profile runs it), and the integration suite.

## Issues Encountered

- The machine ran other worktrees' cucumber suites at the same time, which made the json-mode search scenarios time out once. A rerun passed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts, features/plugin/search.feature, docs/output-catalog.md, test/architecture/catalog-uat/fixtures/plugin-search.ts
- FOUND: 249549d3, 672a39c9 (ancestors of HEAD)
