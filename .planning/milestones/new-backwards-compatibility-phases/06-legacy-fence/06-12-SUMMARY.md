---
phase: 06-legacy-fence
plan: 12
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-08 shared seed helpers that hold lastSuccessfulManifest"
provides:
  - "marketplace orchestrator test records and the earlier-version harness record that hold lastSuccessfulManifest"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a record whose case writes a catalog saves that catalog's string; any other record saves JSON.stringify({ name, plugins: [] })"
key-files:
  created: []
  modified:
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - test/orchestrators/marketplace/autoupdate.test.ts
    - test/orchestrators/marketplace/background-pass.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/orchestrators/marketplace/info.test.ts
    - test/orchestrators/marketplace/list.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - features/lib/earlier-version-state.ts
decisions:
  - "update.test.ts gains one legacy case, because the URL seed's records were the only ones that covered the success branch of manifestContentKey, and direct coverage of update.ts needs that branch until 06-18 deletes the fallback"
  - "seedUrlMarketplace defaults its baseline to VALID_MANIFEST_JSON, the catalog it copies, as seedGithubMarketplace already does"
  - "the background pass's real-cascade and GitHub seeds reuse the catalog string they write; the shared path seed, which writes no catalog, holds the empty-catalog value"
  - "list.test.ts records are literals that each case writes itself, so each literal gets the empty-catalog value under its own name"
metrics:
  duration: "~115 min (about half of it waiting on a machine at load 55 to 95)"
  completed: 2026-12-07
actuals:
  tokens: 3000
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: e314efcc12d4d5d9be598df85197d6c8774ff45c
---

# Phase 6 Plan 12: Marketplace orchestrator records hold a saved baseline Summary

Every marketplace record that the eight marketplace orchestrator test files
build or write now holds `lastSuccessfulManifest`. So does the record that the
harness writes for "an earlier version recorded the marketplace ...". Under
the 06-18 flip, only the five legacy cases of `update.test.ts` fail, and only
the two `legacy` spreads of its seed builders fail `tsc` (RMV-06, decision 1).

## Starting values

Worked on base `5017031b`, the dispatch base. `git merge-base HEAD 5017031b`
printed `5017031b`, so no merge was needed. The tree was clean.

Flip check of the whole tracked tree at `5017031b`. The plan's probe was at
`bb0b112d`, before 06-08. The eight files ran in one `node --test` call, and
its TAP output does not mark file boundaries, so each parametrized title went
to the file of its nearest neighbour. A count can be off by one at a
boundary. In all, 238 top-level cases failed (245 with subtests).

| File | `tsc` errors | Failing cases | Plan probe @bb0b112d (cases / `tsc`) |
|------|------|------|------|
| update.test.ts | 6 | 24 | 24 / 6 |
| add.test.ts | 4 | 12 | 11 / 4 |
| autoupdate.test.ts | 1 | 60 | 61 / 1 |
| background-pass.test.ts | 0 | 41 | 41 / 0 |
| shared.test.ts | 3 | 14 | 14 / 3 |
| info.test.ts | 1 | 23 | 23 / 1 |
| list.test.ts | 13 | 9 top-level (one of them a suite of 8 failing subtests) | 16 / 13 |
| remove.test.ts | 1 | 55 | 55 / 1 |

Every failure was the missing baseline: either `saveState refused: in-memory
state failed schema validation: ... must have required properties
lastSuccessfulManifest`, or a `TS2741`, `TS2322`, `TS2375`, or `TS1360` that
names the property. The values match the plan's probe within the boundary
error. 06-08 changed none of these counts, because none of these files seeds
through its helpers. No file failed for another reason.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The marketplace update cases record a saved baseline, the legacy cases aside | 6e7f407d | test/orchestrators/marketplace/update.test.ts |
| 2 | The add, autoupdate, background pass, and shared cases record a saved baseline | 1cb34486 | test/orchestrators/marketplace/{add,autoupdate,background-pass,shared}.test.ts |
| 3 | The info, list, and remove cases and the earlier-version record hold a saved baseline | e314efcc | test/orchestrators/marketplace/{info,list,remove}.test.ts, features/lib/earlier-version-state.ts |

- `update.test.ts`: `seedUrlMarketplace` writes
  `lastSuccessfulManifest: opts.lastSuccessfulManifest ?? VALID_MANIFEST_JSON`,
  because it copies the `valid-marketplace` fixture. The NFR-5 path case and
  the SC-6 user-scope case copy the same fixture and hold
  `VALID_MANIFEST_JSON`. The unsupported-kind case writes no catalog and holds
  `{"name":"unsupported-mp","plugins":[]}`. The `legacy` option of both seed
  builders is unchanged. One case was added (see Deviations).
- `add.test.ts`: the constructor case, the LAYER-01 case, and `seedPathRecord`
  hold the `{ name, plugins: [] }` catalog that `writeNamedPathMarketplace` or
  `writePathMarketplaceAt` wrote for them. `seedGithubRecord` writes no
  catalog and holds `{"name":"valid-marketplace","plugins":[]}`.
- `autoupdate.test.ts` `marketplaceRecord` and `shared.test.ts`
  `marketplaceRecord`: the empty catalog under the record's name. In
  `shared.test.ts`, the two expected records of "loadVisibleMarketplaces
  preserves input record order in one selected scope" and the
  `recordedManifestPath` literal get the same value. No autoupdate case runs
  a real refresh.
- `background-pass.test.ts`: `seedMarketplace` writes no catalog and holds
  the empty catalog. `seedRealCascade` and `seedGitHubMarketplace` are the two
  seeds whose cases run a real `updateMarketplace`. Each now keeps its catalog
  in `const catalog`, writes it, and saves it as the baseline. No case changed
  outcome.
- `info.test.ts` `marketplaceRecord` puts the empty catalog under
  `values.name` before `...values`, so the one case that passes its own
  baseline keeps it. `list.test.ts`: `pathRecord` and the twelve literal
  records each hold the empty catalog under their own name.
  `remove.test.ts`: `marketplaceState` and the expected state of the partial
  case hold the empty catalog under their name.
- `features/lib/earlier-version-state.ts` `recordEarlierVersionMarketplace`
  sets `lastSuccessfulManifest` to
  `JSON.stringify(JSON.parse(await readFile(published.manifestPath, "utf8")))`.
  The release-shaped states are unchanged, and
  `grep -c lastSuccessfulManifest features/lib/earlier-version-state.ts`
  prints 2.

## Flip check

Each run copied the whole tracked tree (the working-tree contents), linked
`node_modules`, and flipped the field (`grep -c` printed 1). It then ran `tsc`
once and each test file alone, and removed the copy.

**Task 1** (update.test.ts edited, before the new legacy case was added; the
Task 2 and 3 edits were already in the working tree):
- `tsc`: 2 errors in `update.test.ts`. Both are the `legacy` conditional
  spread of a seed builder (≈292 `seedGithubMarketplace`, ≈2652
  `seedPathMarketplace`), which 06-18 removes. 0 errors in the other seven
  files.
- Tests: update.test.ts 167, 163 pass, 4 fail (the four `legacy: true`
  cases). The other seven files: 0 failures.

**Final** (all three commits, clean tree, HEAD `e314efcc`):
- `tsc`: exit 2 overall, with 137 errors in files that other plans own. 2
  errors in `update.test.ts` (the same two `legacy` spreads). 0 in add,
  autoupdate, background-pass, shared, info, list, remove, and
  `features/lib/earlier-version-state.ts`.
- Tests: update.test.ts 168, 163 pass, 5 fail (the five cases under "Left
  for the flip"). add 254/254, autoupdate 65/65, background-pass 41/41,
  shared 91/91, info 31/31, list 18/18, remove 58/58.

## Left for the flip

All five are in `test/orchestrators/marketplace/update.test.ts`. Each seeds
`legacy: true`, so its record has no baseline.

1. "WR-02: corrupt pre-existing manifest routes to (failed), never a silent
   no-op (UAT Test-3 robustness fold-in)": a GitHub record with a corrupt
   on-disk catalog, whose re-clone is also corrupt, reports `(failed)`, never
   `(updated)` or up to date.
2. "a legacy git record whose manifest cannot be read fails the update
   instead of recovering": a GitHub record whose catalog path is a directory
   fails before any `ls-remote` or clone.
3. "a legacy git record with a corrupt on-disk manifest recovers once the
   re-clone repairs it": the corrupt catalog before the refresh gives no
   comparison, the repaired re-clone reports `(updated)`, and the record saves
   `VALID_MANIFEST_JSON` as its baseline.
4. "a legacy local baseline is established once and survives a fresh state
   load": a path record without a baseline reports `(updated)` once, then
   up to date, and the saved baseline survives a reload.
5. "a legacy git record compares the re-clone against the catalog its
   checkout holds" (added by this plan): a GitHub record without a baseline,
   whose re-clone holds the same catalog as its checkout, reports
   `(skipped) {up-to-date}`. Only the read of the on-disk catalog in
   `manifestContentKey` gives that outcome. 06-18 deletes the case with
   `manifestContentKey`.

No autoupdate or background pass case changed outcome with the value, so
none was left there.

## Real-tree runs

- Task 1: `update.test.ts` 168/168; direct coverage of `update.ts` 100%;
  typecheck and lint exit 0. The commit hook's `check:commit` first failed
  at branches 179/180, before the case was added (see Deviations).
- Task 2: the four files, 451/451; the commit hook passed.
- Task 3: the three files, 107/107. Cucumber `refused-name.feature` and
  `apply.feature`: adapter profile 67/67 scenarios, builtin profile 5/5. The
  commit hook passed.
- `npm run check` (one full run, at load average 55 to 95 from the parallel
  executors): `check:static` passed (typecheck, lint, lint:workflows, fallow,
  format:check, test:corresponding, check:features). `test:unpaired` failed
  only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a
  reset, naming the pid, while a held probe still runs" (`Missing expected
  rejection`). That file passed alone, 44/44. The remaining stages were then
  run by hand:
  - `test:unpaired`: passed.
  - `test:integration`: 226/227. The one failure was
    `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
    waiting hook of a child whose Pi died and keeps a live sibling's"
    (`set_model did not finish within 30000 ms`). It failed alone again at
    load about 50, and passed alone (1/1) at load about 30. The file runs real
    Pi processes and reads none of the files this plan changes.
  - `test:cucumber` adapter profile: 2575/2576. The failure was
    `features/marketplace/credentials.feature:280`, where the git host got
    one 401 request fewer than expected, the load race 06-08 also saw. It
    passed alone.
  - `test:cucumber` builtin profile (skipped by the adapter failure, run by
    hand): 249/249.
  - `test:coverage:direct:all`: passed, `coverage/direct.lcov` 402 records.

## Deviations from Plan

**1. [Rule 3 - Blocking] Added one legacy case to keep `update.ts` at 100% direct coverage**
- **Found during:** Task 1, at the first commit attempt. The hook's
  `check:commit` reported branches 179/180 for
  `orchestrators/marketplace/update.ts`.
- **Issue:** the uncovered branch was the success return of
  `manifestContentKey`: a git record without a baseline whose on-disk catalog
  loads. Only the URL seed's records reached it. Each of the four legacy cases
  has a catalog that is missing, unreadable, or corrupt.
- **Fix:** added "a legacy git record compares the re-clone against the
  catalog its checkout holds" beside the other legacy git cases. It uses the
  existing `legacy: true` option. The case names the dependency directly,
  instead of leaving an unrelated URL case without a baseline. It is listed
  under "Left for the flip". 06-18 deletes it with the fallback, and its
  `legacy: true` counts toward that plan's `grep -c` target of zero.
- **Files modified:** test/orchestrators/marketplace/update.test.ts
- **Commit:** 6e7f407d

No case changed subject, title, or expected outcome. No production file
changed: `git show --name-only --format= 6e7f407d 1cb34486 e314efcc -- extensions`
prints nothing.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three task commits (6e7f407d, 1cb34486, e314efcc) are ancestors of HEAD.
The nine modified files exist, and
`grep -c lastSuccessfulManifest features/lib/earlier-version-state.ts`
prints 2.
