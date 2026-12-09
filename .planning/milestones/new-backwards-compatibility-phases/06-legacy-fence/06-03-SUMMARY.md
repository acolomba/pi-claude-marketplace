---
phase: 06-legacy-fence
plan: 03
subsystem: marketplace refresh
status: complete
tags: [legacy-removal, marketplace, clone-swap, cucumber]
requires: []
provides:
  - "marketplaceRefreshPlans(source, gitHubSsh): refresh plans built from the recorded source alone"
affects:
  - orchestrators/marketplace/update.ts
  - orchestrators/plugin/update-flow.ts
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - test/orchestrators/marketplace/clone-swap.test.ts
    - features/marketplace/url-source-update.feature
    - features/step_definitions/marketplace/publishing.steps.ts
    - features/lib/earlier-version-state.ts
decisions:
  - "A marketplace refresh picks its URL from the recorded source alone; the checkout's recorded origin picks none (RMV-06)."
requirements: [RMV-06, RMV-08]
metrics:
  duration: "~95 min (mostly the two npm run check runs)"
  completed: 2026-12-07
actuals:
  tokens: 4200
  tasks: 2
  commits: 3
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 1372bad046e40b2fc55f255ba4f422a74dacfbad
---

# Phase 6 Plan 03: Remove the legacy clone-URL lookup Summary

A marketplace refresh now plans its freshness check and re-clone from the
recorded source alone. `marketplaceRefreshPlans` takes the source and the
GitHub ssh port, and the lookup that read a checkout's `origin` for a url
record ending in `.json` is gone, together with its unit tests, scenario,
step, and harness helper.

## Starting values

Measured on base `e676c948` (which contains `bb0b112d`). Every value matched
the plan's HEAD value:

| Gate | HEAD value in plan | Measured |
|------|--------------------|----------|
| `recordEarlierVersionCloneUrl` / step text in `features` | 5 | 5 |
| `^  Scenario` in `url-source-update.feature` | 6 | 6 |
| legacy identifiers in `extensions test features` | 21 | 21 |
| `{ liveDir, gitOps })` in the two callers | 2 | 2 |
| `parsePluginSource` in `clone-swap.ts` | 2 | 2 |

## Tasks

| Task | Name | Commit |
|------|------|--------|
| 1 | The legacy clone-url scenario and its harness leave the suite | 133c7fde |
| 2 | A marketplace refresh plans its URL from the source alone | 5edc90ee |
| 2 (follow-up) | Drop the stale legacy-origin note from the `clone-swap.ts` header | 1372bad0 |

## Changes

- `clone-swap.ts`: deleted `RefreshCheckout`, `legacyCloneUrl` (its D-PL5-04
  doc included), `oneAttemptPlan`, and the `checkout` parameter of
  `marketplaceRefreshPlans`. The plan function is no longer `async`, because
  nothing in it awaits: it returns `planMarketplaceClone(...)` directly.
  The imports `addressTransport`, `noRetry`, and `parsePluginSource` went
  with the deletions. The function doc and the module header now say the
  source alone picks the URL (RMV-06).
- `marketplace/update.ts` and `plugin/update-flow.ts`: both now call
  `marketplaceRefreshPlans(source, args.gitHubSsh)`. `liveDir` and `gitOps`
  are still used there, by `refreshCloneBySwap`.
- `clone-swap.test.ts`: `remoteUrlRefreshPlans` takes no parameters now; its
  three callers were updated. The two remaining plan tests no longer pass a
  checkout.
- Features: the scenario, its Given step, and `recordEarlierVersionCloneUrl`
  were removed. The header of `earlier-version-state.ts` did not describe the
  removed writer, so it stays as it was. No import was orphaned there:
  `jsonObject` and `objectMember` still have other users.

## Deleted tests

- Unit: "D-PL5-04: a url record whose URL now reads as a hosted catalog refreshes once from its checkout's origin"
- Unit: "D-PL5-04: a legacy url record whose checkout records no origin refreshes from what it declares"
- Scenario: "Updating a url marketplace an earlier version recorded with a clone url ending in .json still fetches from its git host" (`features/marketplace/url-source-update.feature`)

No scenario was added or changed. This plan only removes code, so it has no
failing-before step.

## Verification

- Task 1 verify: `check:features`, `typecheck`, and `lint` passed. Under the
  adapter profile, `url-source-update.feature` and `refused-name.feature` ran
  14 scenarios, and all passed. The builtin profile selects 0 scenarios from
  these two files, so it ran nothing and passed.
- Task 2: the clone-swap, marketplace update, and update-flow tests ran 540
  cases, and all passed. Direct coverage of the three changed sources passed
  (100%). `fallow dead-code` and `fallow dupes` both passed.
- Acceptance greps after the work: 0, 5, 3 (see the deviations), 0, and 0.
- `npm run check`, first run: every static stage passed. In the adapter
  cucumber profile, 2569 of 2570 scenarios passed. The one failure was "Pi's
  terminal shows the warning for a project scope that release 0.23.0 left,
  which names the reset (GEN-02)" (`features/plugin/state-generation.feature:155`).
  There, Pi's own "Warning: No models available" line appeared in the
  terminal where the scenario expects the reload line. This plan does not
  touch that file, and the scenario passed when run alone. Seven executors
  were running at the same time, so this reads as a load flake.
- `npm run check`, second run (on `1372bad0`, after the follow-up commit):
  every static stage passed. `test:unpaired` failed only on the known flake
  "fails a reset, naming the pid, while a held probe still runs"
  (`test/architecture/ssh-git-host.test.ts`). That file passed 44 of 44 when
  run alone. As the shared instructions direct, I then ran the remaining
  stages by hand instead of a third full run:
  - `test:integration`: 226 of 227 passed. The one failure was "a main load
    stops the waiting hook of a child whose Pi died and keeps a live
    sibling's" (`test/integration/subagent-hook-ownership.test.ts`):
    `set_model did not finish within 30000 ms`. Run alone, it failed twice
    more while the load average was about 65. It passed once the load average
    fell to about 18. It imports none of this plan's files.
  - Adapter cucumber profile: 2569 of 2570 scenarios passed. The one failure
    was "A plugin option reaches the url and a header of a remote server
    (PG-CORE-03)" (`features/mcp-server/options.feature:335`), where
    pi-mcp-adapter's OAuth probe failed to connect. It passed in the first
    full run and passed alone. Across the two adapter runs, every scenario
    passed at least once.
  - Builtin cucumber profile: 249 of 249 scenarios passed.
  - `test:coverage:direct:all`: passed, and it merged 402 records.

## Deviations from Plan

1. **[Acceptance criterion miscount] The legacy-identifier grep counts 3, not 0.**
   The criterion's unanchored pattern `oneAttemptPlan` also matches
   `oneAttemptPlans`, a test helper in `clone-swap.test.ts` that existed
   before this plan. It builds one-attempt refresh plans for unrelated swap
   tests (lines 148, 192, 1759), not for the legacy lookup. Its 3 lines were
   already in the plan's HEAD=21 count. If you anchor the pattern on a word
   boundary, the count is 0. I left the helper as it is, because renaming it
   would be an unrelated change.
2. **[Rule 1 - stale doc] A third commit corrected the module header of `clone-swap.ts`.**
   After Task 2, the header still said that the checkout's origin picks a
   URL "except for a url record an earlier version wrote ... (D-PL5-04)".
   The header lies outside the line ranges that the plan said to read. Commit
   `1372bad0` rewrote it to say the recorded origin picks no URL (RMV-06).
   So the plan has 3 code commits instead of 2, and the SUMMARY commit comes after them.

## Judgement calls

- Commit messages went into the session scratchpad, not the git dir. The
  worktree's git dir is outside the worktree, and the sandbox refused writes
  there.
- I kept the tightened plan function as a non-async arrow that returns the
  Promise from `planMarketplaceClone`. The plan allows this ("Drop `async`
  ... only if nothing in it awaits").

## Orphans

None. The imports `addressTransport`, `noRetry`, and `parsePluginSource` that
the deletions left unused were removed in the same commit. `addressTransport`
and `noRetry` stay exported from `domain/github-transport.ts`, which has other
users. `listRemotes` stays, because `marketplace/add.ts` uses it. The fake's
`listRemotesResult` option stays, because `add.test.ts` uses it.
`fallow dead-code` passes.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-03 is mitigated: the refresh URL now comes from the recorded source only.

## Self-Check: PASSED

The commits 133c7fde, 5edc90ee, and 1372bad0 are on HEAD, and the changed source and this SUMMARY exist.
