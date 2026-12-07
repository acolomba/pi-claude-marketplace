---
phase: 06-legacy-fence
plan: 14
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-08 shared seed helpers (merged)"
provides:
  - "complete marketplace records in the twelve edge handler test files"
  - "a faithful catalog baseline for the five edge update cases that read as unchanged only through the catalog-on-disk comparison"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required; the catalog-on-disk comparison is removed)"
tech-stack:
  added: []
  patterns:
    - "a seed writes its catalog from one local string and saves that string as the record's baseline"
key-files:
  created: []
  modified:
    - test/edge/handlers/marketplace/update.test.ts
    - test/edge/handlers/marketplace/autoupdate.test.ts
    - test/edge/handlers/marketplace/info.test.ts
    - test/edge/handlers/marketplace/list.test.ts
    - test/edge/handlers/marketplace/remove.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/handlers/plugin/enable-disable.test.ts
    - test/edge/handlers/plugin/fetch.test.ts
    - test/edge/handlers/plugin/info.test.ts
    - test/edge/handlers/plugin/install.test.ts
    - test/edge/handlers/plugin/list.test.ts
    - test/edge/handlers/plugin/reinstall.test.ts
decisions:
  - "The autoupdate and list seeds write no catalog, so they save JSON.stringify({ name, plugins: [] })"
  - "The plugin list seed reads its catalog back from manifestPath (as 06-08 did for seedCatalogScope) instead of changing its manifest writer's return shape"
  - "browse's marketplaceRecordIn takes the catalog string as a parameter, so seedMarketplace builds the catalog before the record"
metrics:
  duration: "~75 min"
  completed: 2026-12-07
actuals:
  tokens: 3800
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: 827fa9d840773e41d919335e304af0b45c97872e
---

# Phase 6 Plan 14: Edge handler tests seed a saved baseline Summary

Every marketplace record that the twelve edge handler test files seed now holds
`lastSuccessfulManifest`, the exact catalog string the seed or case writes at
the record's `manifestPath` (or an empty catalog with the record's name where
nothing is written). The five edge update cases that read an unchanged catalog
as up to date only through the catalog-on-disk comparison now pass without it,
and the 06-18 flip leaves no `tsc` error and no failing case in these files
(RMV-06, decision 1).

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`, so no merge was needed). Flip
check on the twelve files before any edit; the per-file values match the
plan's probe at `bb0b112d` exactly. Every failure was
`saveState refused: ... must have required properties lastSuccessfulManifest`.

| File | `tsc` errors | Failing cases / total |
|------|------|------|
| marketplace/update | 0 | 15 / 23 |
| marketplace/autoupdate | 0 | 14 / 30 |
| marketplace/info | 0 | 13 / 23 |
| marketplace/list | 0 | 11 / 17 |
| marketplace/remove | 0 | 11 / 21 |
| plugin/browse | 1 (TS2741 at `marketplaceRecordIn`) | 14 / 24 |
| plugin/enable-disable | 0 | 20 / 40 |
| plugin/fetch | 0 | 17 / 25 |
| plugin/info | 0 | 22 / 30 |
| plugin/install | 0 | 26 / 34 |
| plugin/list | 0 | 28 / 36 |
| plugin/reinstall | 0 | 33 / 41 |

Whole-tree `tsc` under the flip: 67 files with errors (other plans own the rest).

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The edge marketplace update cases seed their clone's catalog as the baseline | 75695553 | test/edge/handlers/marketplace/update.test.ts |
| 2 | The other marketplace handler cases and the plugin browse and enable-disable cases seed a saved baseline | 597043ca | marketplace/{autoupdate,info,list,remove}.test.ts, plugin/{browse,enable-disable}.test.ts |
| 3 | The plugin fetch, info, install, list, and reinstall handler cases seed a saved baseline | 827fa9d8 | plugin/{fetch,info,install,list,reinstall}.test.ts |

Values per seed site:

- marketplace/update: `JSON.stringify(JSON.parse(MARKETPLACE_MANIFEST))`.
- marketplace/info, marketplace/remove: the seed's `JSON.stringify({ name, plugins: [] })`, hoisted into `const catalog` and reused.
- marketplace/autoupdate, marketplace/list: no catalog written, so `JSON.stringify({ name, plugins: [] })`.
- plugin/browse: `JSON.stringify(manifest)`, built before the record and passed to `marketplaceRecordIn`.
- plugin/enable-disable: a module constant `MP_CATALOG` that `materializeSource` writes and `seedScope` saves (`seedBothScopes` runs both before any case uses the record).
- plugin/fetch, plugin/info, plugin/install, plugin/reinstall (both sites): the seed's or case's `JSON.stringify({...})`, hoisted into `const catalog`.
- plugin/list: `await readFile(manifestPath, "utf8")` in `recordMarketplace`; both callers write the manifest with `writeMarketplaceManifest` first.

## Flip check

Each run copies the whole tracked tree (working-tree contents) to a temporary
directory, flips the field to `Type.String()` (`grep -c` printed 1), symlinks
`node_modules`, runs `tsc` and each test file alone, and removes the copy.

**Task 1**
- `tsc`: exit 2 overall (67 files, other plans'); 0 errors in `marketplace/update.test.ts`.
- Tests: 23 / 23 pass.
- Fallback probe (the catalog-on-disk comparison removed; `grep -c 'await manifestContentKey(record)'` printed 0): 23 / 23 pass.
- Fallback probe at HEAD, for contrast (file reverted temporarily, then restored): 5 / 23 fail, exactly the five the plan names ("updates every recorded marketplace in both scopes when no name is supplied", "updates the named marketplace alone and leaves its siblings untouched", "D-10-18: begins one cascade run per command and none when the handler is built", "updates the user scope alone when --scope user narrows the command", "updates the project scope alone when --scope project narrows the command").

**Task 2**
- `tsc`: exit 2 overall (66 files, other plans'); 0 errors in each of the six files.
- Tests: autoupdate 30/30, info 23/23, list 17/17, remove 21/21, browse 24/24, enable-disable 40/40.

**Task 3**
- `tsc`: exit 2 overall (66 files, other plans'); 0 errors in each of the five files.
- Tests: fetch 25/25, info 30/30, install 34/34, list 36/36, reinstall 41/41.

## Real-tree runs

- Task 1: `marketplace/update.test.ts` 23/23; `npm run typecheck` 0; `npm run lint` 0; `npx fallow dupes` 0.
- Task 2: the six files 155/155; `npm run typecheck` 0; `npm run lint` 0; `npx fallow dupes` 0.
- Task 3: the five files 166/166; `npx fallow dupes` 0.
- Commit hooks: the Task 2 and Task 3 hooks each failed once only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs"; the file passed alone (44/44) and each retry passed.
- `npm run check` (one full run at load average 60 to 80, with the other wave-2
  executors running): `check:static` passed (typecheck, lint, lint:workflows,
  fallow, format:check, test:corresponding, check:features), and
  `test:unpaired` passed. `test:integration` failed 226/227: the one failure was
  `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
  waiting hook of a child whose Pi died and keeps a live sibling's"
  (`set_model did not finish within 30000 ms`). The remaining stages were then
  run by hand:
  - `test:cucumber` adapter profile: 2568/2576. All eight failures were load
    timeouts or races (seven 90 s step timeouts: `agent/invocation.feature:246`,
    `hook/async.feature:578`, `hook/lifecycle.feature:42`,
    `hook/messages.feature:163`, `mcp-server/companion-missing.feature:13`,
    `plugin/github-transport-update.feature:450`, `workflow/lifecycle.feature:51`;
    and `marketplace/credentials.feature:280`, one 401 request fewer than
    expected, the same race 06-08 saw). The re-run of the eight passed (8/8,
    112/112 steps).
  - `test:cucumber` builtin profile (skipped by the adapter failure): 249/249.
  - `test:coverage:direct:all`: passed, `coverage/direct.lcov` 402 records.
  - The ownership test failed again alone, twice (load about 70, then about 45),
    on the same `set_model` timeout. It runs real Pi processes through
    `features/lib` and imports none of this plan's files; 06-08 saw it pass
    alone only once the load fell to about 17. It is NOT confirmed green on
    this tree: the merge gate's `npm run check` must re-run it at low load.

## Left for the flip

None. No case in these files depends on a record without the baseline.

## Deviations from Plan

None in behavior: no case changed outcome, subject, or title.

Judgement calls:

1. The plan says the autoupdate handler cases "refresh, so their value is the catalog the seed writes". They only flip the autoupdate setting, and the seed writes no catalog, so by the interfaces' rule the value is the empty catalog with the record's name. Both readings give the same value.
2. The plugin list seed reads its catalog back from disk rather than threading the string through `writeMarketplaceManifest`'s return value, following 06-08's `seedCatalogScope` precedent and keeping the change to one line plus the `readFile` import.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three task commits (75695553, 597043ca, 827fa9d8) are ancestors of HEAD;
`git rev-list --count 5017031b..HEAD` printed 3 before this SUMMARY commit;
`git show --name-only --format= 75695553 597043ca 827fa9d8 -- extensions test/edge/handlers/marketplace-seed.ts`
prints nothing; each of the twelve files holds the field.
