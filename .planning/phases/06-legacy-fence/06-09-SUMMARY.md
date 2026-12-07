---
phase: 06-legacy-fence
plan: 09
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-08 shared seed helpers that hold lastSuccessfulManifest"
provides:
  - "complete marketplace records in the install, carried-add, list, info, fetch, and bootstrap test files"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a builder that writes a catalog hoists its JSON string and saves the same string as the record's baseline"
    - "a record that no case writes a catalog for holds JSON.stringify({ name, plugins: [] })"
key-files:
  created: []
  modified:
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/install-disable-cascade.test.ts
    - test/orchestrators/plugin/install-flow-cascade-context.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/carried-marketplace-adds.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/list-installed-row.test.ts
    - test/orchestrators/plugin/list-orphan-fold.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/fetch.test.ts
    - test/orchestrators/plugin/bootstrap.test.ts
decisions:
  - "a record that clones another scope's marketplace root (the stand-in add seam, the list fold clones) reads its baseline back from the shared manifestPath, as 06-08 did for seedCatalogScope"
  - "list-flow's seedMarketplace keeps the empty-catalog value when manifestPathOverride points the record away from the catalog it wrote"
  - "install-flow-cascade-context's seedCatalogRecord overwrites the helper's catalog, so it returns the record with the catalog it wrote as the baseline"
metrics:
  duration: "~110 min (most of it the commit hooks and npm run check at load 40 to 80)"
  completed: 2026-12-07
actuals:
  tokens: 5000
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: 78c720aae7cab057e8556f66865ff506020898d0
---

# Phase 6 Plan 09: Install, list, info, fetch, and bootstrap records hold a saved baseline Summary

Every marketplace record that the thirteen install, carried-add, list, info,
fetch, and bootstrap test files build or write now holds
`lastSuccessfulManifest`: the catalog string its builder or case writes at the
record's `manifestPath`, the shared catalog a clone record points at, or
`JSON.stringify({ name, plugins: [] })` where nothing is written there. Under
the 06-18 flip the thirteen files have no `tsc` error and all 1163 cases pass
(RMV-06, decision 1).

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`; `git merge-base HEAD 5017031b`
printed it, 0 dirty entries, so no merge or checkout was needed). Flip check on
the thirteen files before any edit (`tsc` exit 2 overall):

| File | Probe at `bb0b112d` (fail / tsc) | This tree (fail / tsc) |
|------|------|------|
| install-flow-ledger | 307 / 3 | 299 of 313 / 3 |
| install-cascade | 123 / 2 | 123 of 124 / 2 |
| install-disable-cascade | 0 / 1 | 0 of 10 / 1 |
| install-flow-cascade-context | 1 / 1 | 0 of 36 / 1 |
| install-flow-results | 0 / 1 | 0 of 45 / 1 |
| install-outcome | 112 / 2 | 112 of 117 / 2 |
| carried-marketplace-adds | 1 / 1 | 1 of 9 / 1 |
| list-flow | 107 / 4 | 107 of 111 / 4 |
| list-installed-row | 0 / 1 | 0 of 32 / 1 |
| list-orphan-fold | 0 / 1 | 0 of 8 / 1 |
| info | 293 / 3 | 293 of 297 / 3 |
| fetch | 48 / 1 | 48 of 50 / 1 |
| bootstrap | 4 / 1 | 4 of 11 / 1 |

Differences from the probe: install-flow-ledger fails 299, not 307, and
install-flow-cascade-context fails 0, not 1, because those files also seed
through the 06-08 helpers. Every failure was
`saveState refused: ... must have required properties lastSuccessfulManifest`,
apart from three `ENOENT ... chmod` cleanups in cases that had already failed on
that error. No file failed for another reason.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The install ledger cases record a saved baseline | d3cbd199 | install-flow-ledger.test.ts |
| 2 | The install cascade, outcome, and carried-add cases record a saved baseline | 3bc20927 | install-cascade, install-disable-cascade, install-flow-cascade-context, install-flow-results, install-outcome, carried-marketplace-adds |
| 3 | The list, info, fetch, and bootstrap cases record a saved baseline | 78c720aa | list-flow, list-installed-row, list-orphan-fold, info, fetch, bootstrap |

Record sites and the value each holds:

- Catalog string the builder writes, hoisted into a local and saved as the
  baseline: `seedPlugin` and the dependency-tag builder in install-flow-ledger;
  both builders in install-cascade; `seedPlugin` in install-outcome;
  `seedPathMarketplace` and the NFR-5 github case in info; `marketplaceRecord`
  in fetch; `seedMarketplace` in list-flow when it writes a manifest and
  `manifestPathOverride` is unset.
- Catalog read back from `manifestPath`: `stubMarketplaceAdd` in
  install-flow-ledger (copied tree, or the empty manifest it writes); the two
  shared-root clone cases and `seedFoldedInstallations` in list-flow, which
  point at the user record's catalog.
- The case's own catalog over the helper's: `seedCatalogRecord` in
  install-flow-cascade-context returns `{ ...record, lastSuccessfulManifest }`
  with the catalog it writes.
- Empty catalog with the record's name: install-disable-cascade
  `installedState`, install-flow-cascade-context "collects each installed
  plugin key", install-flow-results `stateWith` (`mp`), carried-marketplace-adds
  `marketplaceRecord`, the CMP-3 "renamed" add in install-outcome, the ambient
  record and `seedFoldedProjectClone` in list-flow, list-installed-row
  `marketplaceFor`, list-orphan-fold `marketplaceRecord`, the two
  missing-manifest cases (WR-03, BOUND-01) in info, `seedMarketplace` without a
  manifest or with an override, and bootstrap `addedMarketplaceRecord`.

No case in these files refreshes a marketplace (no `marketplace update`,
autoupdate pass, background pass, or PUP-2 sync), so no shared builder takes a
per-case value. `bootstrap.ts` no longer runs the autoupdate pass; its seeded
cases end at `{already added}`. In bootstrap's D-PL8-19 and MPA-01 / D-SG-22
cases, the spread of `addedMarketplaceRecord` is followed by the case's own
fields, so the D-PL8-19 expectation still reads `BOOTSTRAP_MANIFEST_JSON`.

## Flip check

Run on a copy of the whole tracked tree (working-tree contents), with the field
flipped to `Type.String()` (`grep -c` printed 1) and `node_modules` symlinked.
The copy was removed afterwards.

- **Task 1:** install-flow-ledger has 0 `tsc` errors. 313 tests, 313 pass.
  `tsc` overall: exit 2, 161 errors in files other plans own.
- **Task 2:** the six files have 0 `tsc` errors. 341 tests, 341 pass.
  `tsc` overall: exit 2, 153 errors elsewhere.
- **Task 3:** the six files have 0 `tsc` errors. 509 tests, 509 pass. All
  thirteen files together: 1163 tests, 1163 pass. `tsc` overall: exit 2, 142
  errors elsewhere.

## Real-tree runs

- Task 1: install-flow-ledger 313/313. `npm run typecheck` and ESLint on the
  file exit 0. `npx fallow dupes` exits 0.
- Task 2: the six files 341/341. Typecheck, ESLint, and `fallow dupes` exit 0.
- Task 3: the six files 509/509. Typecheck, ESLint, `fallow dupes`, and
  `fallow health` exit 0.
- Each commit hook (`npm run check:commit`) passed on its first run.
- `npm run check` (one full run, load average 60 to 80 from the parallel
  executors): `check:static` and `test:unpaired` passed. `test:integration`
  was 226/227. The one failure was `test/integration/subagent-hook-ownership.test.ts`
  "a main load stops the waiting hook of a child whose Pi died and keeps a live
  sibling's" (`set_model did not finish within 30000 ms`). It failed alone too,
  at load averages 61 and 41, and then passed alone (1/1) at load 39. 06-08
  saw the same failure under load. That file imports only `features/lib` and
  none of the files this plan changes. The remaining stages were then run by
  hand:
  - `test:cucumber` adapter profile: 2574/2576. The two failures,
    `credentials.feature:280` (one 401 request fewer than expected, as 06-08
    saw) and `usage-errors.feature:25` (a Before hook saw an earlier scenario's
    ssh probe launch), passed when run alone together (2/2, 19/19 steps).
  - `test:cucumber` builtin profile: 245/249. The four failures were 90 s step
    timeouts while Pi started (`configuration.feature:622` and `:374`,
    `agent-grants.feature:278` and `:443`). They passed alone together (4/4,
    61/61 steps).
  - `test:coverage:direct:all`: passed. `coverage/direct.lcov` has 402 records.

## Left for the flip

None. No case in the thirteen files asserts the missing-baseline rule or seeds
a record without the baseline on purpose. All 1163 cases pass under the flip.

## Deviations from Plan

None. The plan ran as written. No case changed its outcome, subject, or title.
No production file changed: `git show --name-only --format= d3cbd199 3bc20927 78c720aa -- extensions`
prints nothing.

Judgement calls (within the interfaces' rule):

- Where a record shares another scope's catalog (the stand-in add seam, the
  list fold clones), the case does not hold the string, so the baseline is
  `await readFile(manifestPath, "utf8")`. That file was written by
  `JSON.stringify`, so it is already compact.
- `seedCatalogRecord` in install-flow-cascade-context is not a `tsc` site,
  because the 06-08 helper sets the field. It overwrites the helper's catalog,
  so it now returns that catalog as the baseline.
- Records that the 06-08 helpers seed, where a case writes a different catalog
  afterwards, keep the helper's value. No case here refreshes a marketplace, so
  the value has no effect, and those records are 06-08's.
- In fetch.test.ts the field sits in alphabetical order, after `addedFromCwd`,
  to match that literal's sorted keys.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three task commits (d3cbd199, 3bc20927, 78c720aa) are ancestors of HEAD.
Each of the thirteen files exists and holds at least one
`lastSuccessfulManifest` line. The plan changes no file under `extensions/`.
