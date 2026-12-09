---
phase: 06-legacy-fence
plan: 16
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-02 string-source rows of state-io.test.ts"
  - "06-07 workflowProjectKey move used by sweep.test.ts"
  - "06-08 shared seed helpers that hold a baseline"
provides:
  - "the marketplace records of twelve state, orchestrator, and integration test files hold lastSuccessfulManifest"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a seed that writes its catalog hoists the JSON string and saves it as the record's baseline"
    - "a builder whose cases write no catalog, or refresh no marketplace, saves JSON.stringify({ name, plugins: [] })"
key-files:
  created: []
  modified:
    - test/persistence/state-io.test.ts
    - test/orchestrators/edge-deps.test.ts
    - test/orchestrators/scope-fanout.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts
    - test/orchestrators/mcp/recorded-servers.test.ts
    - test/orchestrators/import/execute.test.ts
    - test/orchestrators/reset/sweep.test.ts
    - test/integration/concurrent-install.test.ts
    - test/integration/hooks-dispatch-end-to-end.test.ts
    - test/integration/mcp-server-records.test.ts
    - test/integration/standalone-prune.test.ts
    - test/integration/workflow-kind-inversion.test.ts
decisions:
  - "state-io.test.ts: one module constant EMPTY_CATALOG_BASELINE serves all of its records, which are all named catalog and none of whose cases writes a catalog"
  - "state-io.test.ts: the deliberately incomplete record of 'rejects an invalid save before replacing existing bytes' gets the field too, so its pinned missing-property list stays the same under the flip"
  - "shared builders in the orchestrator files use the empty-catalog value because no case that uses them refreshes a marketplace"
  - "mcp-server-records.test.ts reads the catalog back from manifestPath, because writePlugin writes it in another function"
metrics:
  duration: "~75 min"
  completed: 2026-12-07
actuals:
  tokens: 2400
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: 882c3aea
---

# Phase 6 Plan 16: State, orchestrator, and integration records hold a saved baseline Summary

Every current-generation marketplace record that the twelve test files build
or write now holds `lastSuccessfulManifest`: the catalog text the seed wrote at
the record's manifest path, or `JSON.stringify({ name, plugins: [] })` where no
catalog is written or no case refreshes. Under the 06-18 flip only the one
case left for it fails (RMV-06, decision 1).

## Starting values

Worked on base `5017031b` (`git merge-base HEAD 5017031b` printed `5017031b`,
0 changed files; no merge needed). Flip check on that base, all twelve files
(failing tests counted from the spec reporter's failing list, so a loop row
counts once):

| File | Plan probe (`bb0b112d`) tests / tsc | This base tests / tsc |
|------|------|------|
| state-io | 41 / 9 | 38 / 9 |
| edge-deps | 35 / 1 | 35 / 1 |
| scope-fanout | 12 / 1 | 12 / 1 |
| mcp/builtin-registration-step | 35 / 0 | 35 / 0 |
| mcp/recorded-servers | 0 / 2 | 0 / 2 |
| import/execute | 0 / 1 | 0 / 1 |
| reset/sweep | 0 / 1 | 0 / 1 |
| integration/concurrent-install | 2 / 1 | 2 / 1 |
| integration/hooks-dispatch-end-to-end | 1 / 1 | 1 / 1 |
| integration/mcp-server-records | 4 / 1 | 4 / 1 |
| integration/standalone-prune | 2 / 1 | 2 / 1 |
| integration/workflow-kind-inversion | 3 / 1 | 3 / 1 |

Total under the flip: 387 tests, 132 failing. The one difference, state-io
38 against 41, follows 06-02's wave-1 conversion of the string-source rows,
which now fail on the source before the schema runs. Every failure was a
missing baseline (schema validation or `tsc` TS2741/TS2322 on the field).

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The state persistence cases record a saved baseline, the no-baseline round trip aside | 78b8fefa | test/persistence/state-io.test.ts |
| 2 | The edge dependency, fan-out, MCP session step, import, and sweep cases record a saved baseline | 90b632b6 | the six orchestrator test files |
| 3 | The integration cases record a saved baseline | 882c3aea | the five integration test files |

- **state-io.test.ts**: a module constant
  `EMPTY_CATALOG_BASELINE = JSON.stringify({ name: "catalog", plugins: [] })`;
  every record literal and builder (`storedStateWithPluginKeys`,
  `stateWithPlugin`, the source loops, the save and round-trip cases, both
  `storedState` and `expectedState` sides) holds it. The baseline loop's
  `undefined` row and the non-string `42` case are unchanged.
- **edge-deps.test.ts**: `marketplaceRecord` holds the empty catalog of
  `marketplaceName`.
- **scope-fanout.test.ts**: a local `emptyCatalogBaseline(marketplace)`; the
  builder and the nine expected records hold it.
- **builtin-registration-step.test.ts**: `writeState`'s `mp` record.
- **recorded-servers.test.ts**: a `MP_BASELINE` constant for `marketplaceFor`
  and `marketplaceRecord`. `projectMarketplaceSource` passes a partial record
  (no `addedFromCwd`) to `recordedServersSourceFor`; `tsc` needs nothing there.
- **import/execute.test.ts**: `recordedMarketplace` uses `recorded.name`.
- **reset/sweep.test.ts**: `recordedState`'s `mp` record. The `schemaVersion: 1`
  documents written for the reset refusals are unchanged; the
  `schemaVersion: 99` case spreads `recordedState`, so it holds the field.
- **concurrent-install, standalone-prune, workflow-kind-inversion**: the seed
  hoists its catalog into `const catalog`, writes it, and saves it as the
  baseline.
- **mcp-server-records**: `seedProject` reads the catalog `writePlugin` wrote
  back from `manifestPath`.
- **hooks-dispatch-end-to-end**: writes no catalog, so the empty catalog of
  `claude-plugins-official`.

## Flip check

Each run copied the whole tracked tree with working-tree contents, linked
`node_modules`, flipped the field to `Type.String()` (`grep -c` printed 1),
ran `npx tsc --noEmit -p .` and the files with the hermetic Pi home, and
removed the copy. `tsc` exits 2 overall in every run because files other wave-2
plans own still error.

- **Task 1** (state-io.test.ts): 1 `tsc` error in the file, at the
  `undefined` row of the baseline loop (line 273, TS2322 on the optional
  spread). Tests: 102, 101 pass, 1 fail: "round-trips a marketplace with no
  comparison baseline" (`saveState refused: ... /marketplaces/catalog: must
  have required properties lastSuccessfulManifest`).
- **Task 2** (six orchestrator files): 0 `tsc` errors in each. Tests: 273,
  273 pass.
- **Task 3** (five integration files, after `install-test-peers`): 0 `tsc`
  errors in each. Tests: 12, 12 pass.

## Left for the flip

- `test/persistence/state-io.test.ts`, "round-trips a marketplace with no
  comparison baseline" (the `undefined` row of the loop at about 266-296): it
  saves and reloads a path record with no `lastSuccessfulManifest` and asserts
  that the loaded state and the stored JSON equal the record. It tests the
  optional field; 06-18 turns the loop into the single complete-baseline case.
  Its `tsc` error under the flip is the spread at line 273.

Not left for the flip, and unchanged: "rejects a non-string marketplace
comparison baseline without changing stored bytes" seeds `42` on purpose and
passes under the flip.

## Real-tree runs

- Task 1: state-io.test.ts 102/102; `npm run typecheck` exit 0; ESLint on the
  file exit 0; `npx fallow dupes` exit 0; the commit hook passed.
- Task 2: the six files 273/273; ESLint exit 0; `npx fallow dupes` exit 0; the
  commit hook passed.
- Task 3: `node scripts/install-test-peers.mjs`, then the five files 12/12;
  ESLint exit 0; `npx fallow dupes` exit 0; the commit hook passed.
- `npm run check` (one full run on `882c3aea`, load average 60 to 85 from the
  parallel executors): exit 1.
  - `check:static` passed (typecheck, lint, lint:workflows, fallow,
    format:check, test:corresponding, check:features); `test:unpaired` passed.
  - `test:integration`: 226/227. The one failure is
    `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
    waiting hook of a child whose Pi died and keeps a live sibling's"
    (`set_model did not finish within 30000 ms`). It failed alone twice more,
    at load 68 and 62. 06-08 saw the same failure at load 56 and a pass alone
    at load 17. The file runs real Pi processes through `features/lib` and
    imports none of this plan's files, so it is not caused by this plan, but
    it was not seen to pass on this tree.
  - The remaining stages, run by hand: `test:cucumber` adapter profile
    2572/2576. The four failures were load races or timeouts:
    `credentials.feature:280` (one 401 request fewer than expected),
    `usage-errors.feature:152` (an ssh probe launch from an earlier scenario
    seen in the Before hook), `hook/async.feature:508` (hook wake not logged in
    19.9 s), and `hook/failures.feature:31` (no hook run recorded). All four
    passed together on a rerun (4/4, 48/48 steps). Builtin profile 249/249.
    `test:coverage:direct:all` passed (`coverage/direct.lcov`, 402 records).

## Deviations from Plan

**1. [Judgement] The invalid-save case's record holds the field.** "rejects an
invalid save before replacing existing bytes" failed under the base flip check
and is not named in the interfaces. Its record `{ name: "catalog" }` is
incomplete on purpose, and the case pins the missing-property list
(`scope, source, addedFromCwd, manifestPath, marketplaceRoot, plugins`). Giving
the record `lastSuccessfulManifest` keeps the subject (a save of an incomplete
record is refused before replacing bytes), the expected message, and the title
on both trees. The other choice, leaving it for the flip, would have handed
06-18 a case that its plan's rules (refresh case or removed-rule case) do not
cover.

**2. Commit message files** live in the plan's scratchpad directory, not under
`git rev-parse --git-dir`: the worktree isolation refuses writes to the shared
`.git` directory.

No case changed its outcome, subject, or title.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three task commits (78b8fefa, 90b632b6, 882c3aea) are the only commits on
`5017031b..HEAD`; the twelve modified files exist; `git show --name-only
--format= 78b8fefa 90b632b6 882c3aea -- extensions` prints nothing.
