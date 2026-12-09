---
phase: 06-legacy-fence
plan: 11
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-02 (clone-cache saveMarketplace takes a parsed source)"
  - "06-08 (shared seed helpers hold the baseline)"
provides:
  - "complete marketplace records in the uninstall, reinstall, enable-disable, prune, clone cache, and clone collection test files"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a builder that writes its own catalog hoists the string into `const catalog` and saves it as the baseline"
    - "a record with no catalog at its manifest path, or a shared builder whose catalog comes from the case, saves JSON.stringify({ name, plugins: [] })"
key-files:
  created: []
  modified:
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/reinstall-record.test.ts
    - test/orchestrators/plugin/reinstall-targets.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/orchestrators/plugin/prune-rollback.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/plugin/clone-gc.test.ts
decisions:
  - "a builder that writes its own catalog saves that string, even when several cases share it; the empty-catalog value is kept for shared builders whose catalog text comes from the case (prune seedRecord, clone-cache saveMarketplace), because no case in these files refreshes a marketplace"
  - "reinstall-flow seedMarketplace reads the baseline back from manifestPath, because writeManifest merges entries and returns only the path"
  - "the reinstall GAP-14 case reads back the catalog its own seedMarketplace call wrote, through the call's returned manifestPath"
metrics:
  duration: "~110 min (load average 20 to 75 from the parallel executors)"
  completed: 2026-12-07
actuals:
  tokens: 3000
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: e4804f98455266af4f8ad091037eb4880affb996
---

# Phase 6 Plan 11: Uninstall, reinstall, enable-disable, prune, and clone records hold a saved baseline Summary

Every marketplace record that the nine uninstall, reinstall, enable-disable,
prune, clone cache, and clone collection test files build or write now holds
`lastSuccessfulManifest`, so the 06-18 flip that makes the field required
leaves no `tsc` error in them and fails none of their 857 cases (RMV-06,
decision 1). No production file changed.

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`; `git merge-base HEAD 5017031b`
printed it, and the worktree was clean, so no merge or checkout was needed).
The plan's probe was measured at `bb0b112d`; this tree has wave 1 merged.

Flip check at `5017031b` (field flipped to `Type.String()`, `grep -c` printed 1):

| File | `tsc` errors (plan probe) | `tsc` errors here | Failing cases (plan probe) | Failing cases here |
|------|------|------|------|------|
| uninstall.test.ts | 23 | 23 | 143 | 143 of 146 |
| reinstall-flow.test.ts | 5 | 5 | 170 | 170 of 178 |
| reinstall-record.test.ts | 1 | 1 | 0 | 0 of 29 |
| reinstall-targets.test.ts | 1 | 1 | 20 | 20 of 24 |
| enable-disable.test.ts | 0 | 0 | hang | 192 of 206 failed, 2 cancelled (the 120 s per-case timeout ends the hang) |
| prune.test.ts | 2 | 2 | 32 | 32 of 39 |
| prune-rollback.test.ts | 1 | 1 | 55 | 55 of 55 |
| clone-cache.test.ts | 1 | 1 | 21 | 20 of 162 |
| clone-gc.test.ts | 1 | 1 | 11 | 11 of 18 |

The only difference from the probe is clone-cache: 20 failing cases instead of
21, because 06-08 completed `stateFor` in `scope-state-seeds.ts`. Every failure
was the missing baseline (state.json schema validation); none stopped a task.

Record sites (`grep -c addedFromCwd`): uninstall 25, reinstall-flow 5,
reinstall-record 1, reinstall-targets 1, enable-disable 5, prune 2,
prune-rollback 1, clone-cache 1, clone-gc 1.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The uninstall cases record a saved baseline | a615b942 | test/orchestrators/plugin/uninstall.test.ts |
| 2 | The reinstall and enable-disable cases record a saved baseline | 761500c0 | reinstall-flow, reinstall-record, reinstall-targets, enable-disable test files |
| 3 | The prune and clone cases record a saved baseline | e4804f98 | prune, prune-rollback, clone-cache, clone-gc test files |

Values chosen, by site:

- **uninstall**: `seedGitPlugin` and `seedDeclaringScope` write their own
  catalog, so each hoists it into `const catalog` and saves it. The two-plugin
  shared-clone retry case writes its own catalog, so it does the same.
  `seedFullPlugin` writes none at the record's path and saves
  `JSON.stringify({ name: marketplace, plugins: [] })`. The 19 inline records
  (18 named `mp`, one named `m`) write none and save the empty catalog with
  their name. Two `loadState` assertions expect the field: the keepData case
  (seeded by `seedFullPlugin`) expects the empty `mp` catalog, and the
  preservation case (seeded by `seedGitPlugin` with `solo`) expects
  `JSON.stringify({ name: "mp", plugins: [{ name: "solo", source: "./plugins/solo" }] })`.
- **reinstall-flow**: `seedMarketplace` reads back the catalog `writeManifest`
  wrote (`await readFile(manifestPath, "utf8")`). The GAP-14 case keeps the
  returned `manifestPath` of its own `seedMarketplace` call and reads the same
  file. `seedInstalledGitSourcePlugin` and `seedUnpinnedGitRecord` hoist their
  catalog. The concurrent-removal FIFO case saves the empty `mp` catalog. The
  `sha-` versions are unchanged.
- **reinstall-record** (`stateWith`) saves the empty `market` catalog;
  **reinstall-targets** (`seedScope`) saves the empty catalog of each
  marketplace name.
- **enable-disable**: all four builders write their own catalogs; each hoists
  it (`catalog`, or `officialCatalog` and `toolsCatalog` in the two-marketplace
  dependency seed) and saves it.
- **prune**: the scope seed hoists its catalog. `seedRecord` takes its catalog
  text from the case (some cases pass `"{"`), and no prune case refreshes a
  marketplace, so it saves the empty `mp` catalog.
- **prune-rollback** and **clone-gc** write no catalog at the record's path and
  save the empty catalog with the record's name; **clone-cache**
  `saveMarketplace` serves cases with different catalogs, none of which
  refreshes, so it saves the empty `marketplace` catalog.

`npx fallow dupes --fail-on-issues` exited 0 before each commit; no new clone
group, so no shared builder was added.

## Flip check

Each run copies the whole tracked tree (working-tree contents), symlinks
`node_modules`, flips the field (`grep -c` printed 1), runs `npx tsc --noEmit -p .`
and each file under `node --import scripts/isolated-pi-home.mjs --test
--test-timeout=120000`, then removes the copy. `tsc` exits 2 overall in every
run because files that other wave-2 plans own still error.

**Task 1** (uninstall.test.ts): 0 `tsc` errors in the file; 146 of 146 pass.

**Task 2** (four files): 0 `tsc` errors in each; reinstall-flow 178/178,
reinstall-record 29/29, reinstall-targets 24/24, enable-disable 206/206 with
no hang and none cancelled.

**Task 3** (all nine files, after the last commit's edits): 0 `tsc` errors in
each; prune 39/39, prune-rollback 55/55, clone-cache 162/162, clone-gc 18/18,
uninstall 146/146, reinstall-flow 178/178, reinstall-record 29/29,
reinstall-targets 24/24, enable-disable 206/206 (857 of 857).

## Real-tree runs

- Task 1: uninstall.test.ts 146/146.
- Task 2: the four files, 437/437.
- Task 3: the four files, 274/274.
- Each commit hook (`check:commit`) passed. The first Task 1 commit attempt
  failed only on the known flake `test/architecture/ssh-git-host.test.ts`
  "fails a reset, naming the pid, while a held probe still runs"; the file
  passed alone (44/44) and the retried commit passed.
- `npm run check`: one full run at load average 45 to 75. `check:static`
  and `test:unpaired` passed. `test:integration` was 226/227: the one failure
  was `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
  waiting hook of a child whose Pi died and keeps a live sibling's"
  (`set_model did not finish within 30000 ms`). It also failed alone at load
  ~62. The file runs real Pi processes through `features/lib`, imports none of
  the nine files, and is the same load timeout 06-08 recorded. The remaining
  stages were run by hand and passed: `test:cucumber` adapter profile
  2576/2576 scenarios, builtin profile 249/249, and `test:coverage:direct:all`
  (`coverage/direct.lcov`, 402 records).

## Left for the flip

None. No case in the nine files pins the removed rule or seeds a record without
the baseline on purpose; the flip check passes every case.

## Deviations from Plan

None - plan executed exactly as written. No case changed its subject, expected
outcome, or title; no production file changed
(`git show --name-only --format= a615b942 761500c0 e4804f98 -- extensions`
prints nothing).

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three task commits (a615b942, 761500c0, e4804f98) are ancestors of HEAD;
the nine modified files exist and hold the field; `git diff --name-only
5017031b HEAD -- extensions` prints nothing.
