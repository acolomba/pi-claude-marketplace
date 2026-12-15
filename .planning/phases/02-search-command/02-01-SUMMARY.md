---
phase: 02-search-command
plan: 01
status: complete
subsystem: search
tags: [plugin-search, list-flow, match, rank, spd-01]

requires:
  - phase: 01-search-index
    provides: "the `toLowerCase()` folding contract of the search index (no Unicode normalization)"
provides:
  - "PluginListPayloadOptions.select?: (input: { pluginScope; mpName; mpRecord; manifest: MarketplaceManifest | undefined }) => Promise<ReadonlySet<string>>, asked once per enumerated marketplace record before any row of it is composed"
  - "ListPluginsOptions extends Omit<PluginListPayloadOptions, \"mcpImplementation\" | \"select\">"
  - "domain/search-match.ts: SearchRank, rankMatch(terms, name, description), SearchHit, compareSearchHits(a, b)"
  - "shared/compare-name-scope.ts: compareNames(a, b), the name step of compareByNameThenScope"
  - ".fallowrc.json: a second `entry` and one `ignoreExports` item for domain/search-match.ts, to be removed by 02-03 Task 1"
affects: [02-02, 02-03, 02-04, search command]

actuals:
  tokens: 8945
  tasks: 2
  commits: 2
plan_head_before: 29b6b9d20f03864ad7c750f6c51705cad94f8790
plan_head_after: 521d7da772c642aa0846b73aae4325909754ffe6

tech-stack:
  added: []
  patterns:
    - "An optional selection callback on a shared row source, turned into a name predicate by a module-level helper so the enumerator gains no branch"
    - "Whole-word test by two fixed anchored patterns over the slices before and after an occurrence, never by indexing one UTF-16 unit"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/search-match.ts
    - test/domain/search-match.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - extensions/pi-claude-marketplace/shared/compare-name-scope.ts
    - test/shared/compare-name-scope.test.ts
    - .fallowrc.json

key-decisions:
  - "The word-character patterns are written as alternations, `/(?:\\p{L}|\\p{N})$/u` and `/^(?:\\p{L}|\\p{N})/u`: on Node v26.15.0 V8 returns false for `/[\\p{L}\\p{N}]$/u` on an astral letter at the end of the text, so the class form the plan suggested called `𝐀review` a whole word"
  - "The occurrence scan stops when a find does not move forward (`at >= from`), so an empty term cannot loop forever on `indexOf`'s clamp to the end of the text; `rankMatch([\"\"], \"x\", undefined)` is `{ nameMatches: 1, wholeWordMatches: 0 }`"
  - "The scan advances by one code unit, not by the term length, so an overlapping occurrence is still tested as a whole word (`a-a` in `xa-a-a`)"

patterns-established:
  - "Pin a precomposed or combining character in a test with `String.fromCodePoint`, not a literal or a `\\u` escape, so no editor or tool can normalize the fixture"

requirements-completed: [SRCH-02, SRCH-03, SRCH-04, SRCH-05, RANK-01, RANK-02, RANK-03, RANK-04]

coverage:
  - id: D1
    description: "The list row source composes rows only for the names a caller selects, asks once per record before it composes, keeps an unselected installed plugin out of the available rows, and is never asked for a failed catalog"
    requirement: SRCH-04
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/list-flow.test.ts#SRCH-04 / SPD-01: a selection composes rows only for the selected names, and an unselected installed plugin is not offered as available"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/list-flow.test.ts#BOUND-01: a marketplace whose catalog cannot be read keeps its failed block and is never asked for a selection"
        status: pass
    human_judgment: false
  - id: D2
    description: "The fold asks for the project clone's record with pluginScope project, with manifest undefined when the clone catalog cannot be read, and a selected installed record of the clone still shows"
    requirement: SRCH-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/list-flow.test.ts#SRCH-05: the fold asks for an unreadable clone catalog with no manifest and still shows a selected installed record of the clone"
        status: pass
    human_judgment: false
  - id: D3
    description: "rankMatch implements the AND match, the four classes, case folding without normalization, code-point word boundaries, and phrases as one term"
    requirement: SRCH-02
    verification:
      - kind: unit
        ref: "test/domain/search-match.test.ts#rankMatch"
        status: pass
    human_judgment: false
  - id: D4
    description: "compareSearchHits orders by rank, then names without letter case, then scope, then code units, and is total over permutations"
    requirement: RANK-04
    verification:
      - kind: unit
        ref: "test/domain/search-match.test.ts#compareSearchHits"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-14
---

# Phase 2 Plan 01: Selection on the list row source, and the pure match and rank Summary

**`loadPluginListPayload` takes an optional per-record `select` callback that filters rows before composition, and `domain/search-match.ts` adds `rankMatch` and `compareSearchHits` with a code-point-aware whole-word test and a total tie order.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 2 of 2
- **Files:** 7 (2 created, 5 modified)

## Accomplishments

- `PluginListPayloadOptions.select` (inline type, no new named export). `selectionOf` in `list-flow.ts` returns a name predicate: every name when `select` is absent, otherwise membership in the resolved set. `enumerateMarketplacePlugins` calls it once at the top and filters both iterated lists. `installedNames` stays the full set, so an unselected installed plugin is not offered as `(available)`.
- `ListPluginsOptions` omits `select`; a `@ts-expect-error` compile-time proof in the test file pins it.
- `domain/search-match.ts` with `SearchRank`, `rankMatch`, `SearchHit`, `compareSearchHits`, exactly the artifact-table signatures.
- `compareNames` exported from `shared/compare-name-scope.ts`; `compareByNameThenScope` calls it.

## Task Commits

1. **Task 1: selection on the list row source** - `ffe335d4` (feat(list): compose rows only for a selection of plugin names)
2. **Task 2: pure match and rank, exported name step** - `521d7da7` (feat(search): add the pure match and rank of plugin search)

## Cases that failed before each source change

- Task 1: the seven new `list-flow.test.ts` cases (selection, `{not in manifest}`, the two fold cases, the unreadable clone catalog, the failed catalog, the empty selection) did not type-check: `npx tsc --noEmit` reported `Property 'select' does not exist on type 'PluginListPayloadOptions'` (TS2339, TS2353).
- Task 2: `test/domain/search-match.test.ts` failed with `ERR_MODULE_NOT_FOUND` for `domain/search-match.ts`, and `test/shared/compare-name-scope.test.ts` failed with `does not provide an export named 'compareNames'`. After the first implementation one case still failed, `RANK-03: review is only a substring in 𝐀review`, which exposed the V8 class-pattern quirk (see Deviations).

## Existing expectations changed

None. The Task 1 diff of `list-flow.test.ts` removes one line, the single-name `import type { ListPluginsOptions }`, which became a two-name type import. `compare-name-scope.test.ts` changed only its import block and gained the `compareNames` cases.

## fallow `ignoreExports` names

fallow reported exactly `rankMatch`, `compareSearchHits` (unused exports) and `SearchRank`, `SearchHit` (unused type exports) once the module was an `entry`; before that it reported the file as unused. `.fallowrc.json` now holds the second `entry` item and one `ignoreExports` item listing those four names. 02-03 Task 1 removes both in the commit that adds the first importer.

## Pre-commit hook results

- `ffe335d4`: `SKIP=npm-check pre-commit run --files` needed two runs (Prettier reflowed the `ListPluginsOptions` heritage clause on the first). The commit hook passed, including `npm run check:commit`.
- `521d7da7`: `SKIP=npm-check pre-commit run --files` passed on the first run. The commit hook passed, including `npm run check:commit`.

## Decisions Made

See `key-decisions` in the frontmatter: the alternation patterns, the forward-only scan for an empty term, and the one-unit scan step for overlapping occurrences.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Word-character class pattern misses an astral letter at the end of the text**
- **Found during:** Task 2
- **Issue:** the plan and RESEARCH suggested `/[\p{L}\p{N}]$/u`. On Node v26.15.0 it returns false for `"𝐀"` (U+1D400), while `/\p{L}$/u`, `/(?:\p{L}|\p{N})$/u`, and the `v` flag return true. `𝐀review` was ranked as a whole word.
- **Fix:** both patterns are alternations, `/(?:\p{L}|\p{N})$/u` and `/^(?:\p{L}|\p{N})/u`, with a comment that says why. The `v` flag needs an ES2024 target, and `tsconfig.json` targets ES2022.
- **Files modified:** extensions/pi-claude-marketplace/domain/search-match.ts
- **Commit:** 521d7da7

**2. [Rule 1 - Bug] An empty term would loop forever in the occurrence scan**
- **Found during:** Task 2
- **Issue:** `text.indexOf("", n)` returns `text.length` for any `n` beyond it, so the RESEARCH loop `at = text.indexOf(term, at + 1)` never ends for an empty term. The handler refuses an empty term, but the domain function must not hang.
- **Fix:** the scan carries `from` and continues only while `at >= from`; a test pins `rankMatch([""], "x", undefined)`.
- **Files modified:** extensions/pi-claude-marketplace/domain/search-match.ts, test/domain/search-match.test.ts
- **Commit:** 521d7da7

**3. [Rule 3 - Blocking] A fixture's escapes were turned into literal characters**
- **Found during:** Task 2
- **Issue:** the precomposed-versus-combining fixture was written with `é` and `é`, and the file on disk held the literal characters, which look the same and break under any NFC normalization.
- **Fix:** the row uses `String.fromCodePoint(0xe9)` and `` `e${String.fromCodePoint(0x301)}-tool` ``.
- **Files modified:** test/domain/search-match.test.ts
- **Commit:** 521d7da7

## Notes for the next plans

- 02-03 must import `rankMatch`, `compareSearchHits`, `SearchHit`, and `SearchRank` from `domain/search-match.ts`, then remove the second `entry` item and the whole `ignoreExports` key from `.fallowrc.json` in the same commit.
- `select`'s callback receives `mpRecord` as the state record and `manifest` as the loaded catalog, or `undefined` when the catalog of that record (in practice only a folded project clone) did not load.
- In the fold, an installed name the project call does not select is no longer in `foldedNames`, so the user call may then offer it as `(available)` if the user call selects it. The search avoids this because both calls apply the same match to the same name and description.
- `compareSearchHits` sorts the scope step by `project` before `user`, and adds the marketplace code-unit step after the plugin code-unit step (RESEARCH open question 2).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Gates at the final commit

`npm run fallow` 0, `npx tsc --noEmit` 0, `npx eslint` on the six changed `.ts` files 0, `npm run test:modules` 0. Per task: the focused `node --test` runs, `npm run test:coverage:direct` for `list-flow.ts`, `search-match.ts`, and `compare-name-scope.ts` (100%), and the `grep` checks of each `<verify>` (`selectionOf(` 2, `search-match.ts` in `.fallowrc.json` 2, no `RegExp(`) all passed. `npm run check` was not run; the orchestrator runs it after the wave.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/domain/search-match.ts
- FOUND: test/domain/search-match.test.ts
- FOUND: extensions/pi-claude-marketplace/shared/compare-name-scope.ts
- FOUND: ffe335d4
- FOUND: 521d7da7
