---
phase: 06-legacy-fence
plan: 13
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest, reconcile]
status: complete
requires:
  - "06-02 (pending stateBytes writes parsePluginSource)"
  - "06-08 (shared seed helpers hold a baseline)"
provides:
  - "every marketplace record the eleven reconcile test files build or write holds lastSuccessfulManifest"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a seed that writes its own catalog hoists the JSON.stringify into `const catalog`, writes it, and saves it as the baseline"
    - "a record with no catalog on disk, or a shared builder no refreshing case uses, holds JSON.stringify({ name, plugins: [] })"
key-files:
  created: []
  modified:
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/reconcile/pending.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/orchestrators/reconcile/autoapply-setting.test.ts
    - test/orchestrators/reconcile/convergence.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/orchestrators/reconcile/dependency-verdict.test.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/reconcile/plan.test.ts
decisions:
  - "No case in the eleven files refreshes a marketplace (apply's converge step runs convergePlugin, which runs no PUP-2 sync and never reaches refreshRecord), so every shared builder that writes no catalog itself holds the empty catalog of its record's name"
  - "Seeds that write the catalog themselves (load seedInstalled, pending stagePlannedInstall and stageDependencyScope, convergence stageMarketplace) reuse the string they write"
  - "The two existing lastSuccessfulManifest overrides in apply.test.ts's expected records (p-mp, u-mp) now equal the builder's default; they were left in place"
metrics:
  duration: "~75 min (most of it waiting on commit hooks and npm run check at load 15-75)"
  completed: 2026-12-07
actuals:
  tokens: 2000
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: b7900853d329199a11e9abd4f4f77a33d35febf9
---

# Phase 6 Plan 13: Reconcile test records hold a saved baseline Summary

Every marketplace record that the eleven reconcile test files build or write
now holds `lastSuccessfulManifest`, so the 06-18 flip that makes the field
required leaves no `tsc` error in them and fails none of their 793 cases
(RMV-06, decision 1). No case changed subject, outcome, or title, and no case
was left for the flip.

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`; `git merge-base HEAD 5017031b`
printed it; 0 dirty entries, so no checkout or merge was needed).

Flip check on the eleven files before any edit (whole tracked tree copied,
`grep -c` of the flipped line printed 1). The values equal the plan's probe at
`bb0b112d`; wave 1 changed none of them:

| File | `tsc` errors | failing cases |
|------|------|------|
| apply | 1 | 192 |
| pending | 0 | 48 |
| load | 1 | 36 |
| read-pass | 1 | 25 |
| option-withhold | 1 | 8 |
| autoapply-setting | 1 | 2 |
| convergence | 2 | 0 |
| delisted-plugins | 1 | 0 |
| dependency-verdict | 1 | 0 |
| notify | 1 | 0 |
| plan | 1 | 0 |

Total: 793 cases, 482 pass, 311 fail. Every failure was
`saveState refused: ... must have required properties lastSuccessfulManifest`
or the load's matching refusal, so no file failed for another reason.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The apply cases record a saved baseline | a8ba9491 | apply.test.ts |
| 2 | The load, read pass, pending, option hold-back, and autoapply setting cases record a saved baseline | bfd5ec28 | load, read-pass, pending, option-withhold, autoapply-setting |
| 3 | The convergence, delisted, dependency verdict, notify, and plan cases record a saved baseline | b7900853 | convergence, delisted-plugins, dependency-verdict, notify, plan |

Sites changed:
- apply: the shared `marketplaceRecord` builder (empty catalog of `options.marketplace`).
- load: `seedInstalled` hoists its catalog into `const catalog` and saves it.
- read-pass: `recordedState` (empty catalog of `mp`).
- pending: `stateBytes` (empty catalog of `marketplace`); `stagePlannedInstall`
  and `stageDependencyScope` hoist their catalog and save it. The config bytes
  are unchanged.
- option-withhold `stateWith`, autoapply-setting `seedProjectMarketplace`:
  empty catalog of `mp`.
- convergence: `stageMarketplace` hoists its catalog and saves it;
  `appAndCore` holds the empty catalog of `tools`.
- delisted-plugins, dependency-verdict, plan `marketplaceRecord`, notify's
  inline `marketplace` builder: empty catalog of the record's name.

## Flip check

Run on a copy of the whole tracked tree with the field flipped to
`Type.String()` (`grep -c` printed 1 each time), `node_modules` symlinked, the
copy removed afterwards. `tsc` exits 2 overall each time because files other
plans own still error.

- **Task 1:** `tsc` 0 errors in apply.test.ts; apply.test.ts 216/216 pass.
- **Task 2:** `tsc` 0 errors in each of the five files; 174/174 pass.
- **Task 3 (all eleven files):** `tsc` 0 errors in each of the eleven files
  (153 errors remain in 57 other files); 793/793 pass.

Real-tree runs: apply 216/216; the task 2 files 174/174; the task 3 files
403/403. Each commit hook's `npm run check:commit` passed.

## Left for the flip

None. No case in the eleven files pins the removed rule or seeds a record
without the baseline on purpose.

## Stragglers

None.

## Deviations from Plan

None - plan executed exactly as written. No observed tally, severity, or row
order differed from the plan's expectation.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## npm run check

One full run on `b7900853`, at load average 50 to 95 from the parallel
executors. It exited 1, only on cucumber timing failures in files this plan
does not touch:

- `check:static` passed (typecheck, lint, lint:workflows, fallow, format:check,
  test:corresponding, check:features); `test:unpaired` and `test:integration`
  passed.
- `test:cucumber` adapter profile: 2573/2576. The three failures:
  - `features/hook/async.feature:508` "the hook wake logged no start within
    19885 ms". It passed alone.
  - `features/plugin/state-generation.feature:155` and `:168`: Pi's own
    "Warning: No models available" block rendered before the reload line. Both
    failed again alone, twice, at load 64 to 73. 06-08 saw `:155` fail the same
    way at load ~100 and pass at load ~17.
- The remaining stages, run by hand: the builtin cucumber profile passed
  (249/249, 3450 steps); `test:coverage:direct:all` passed
  (`coverage/direct.lcov`, 402 records).

These commits change only the eleven reconcile test files.
`git diff --stat 5017031b..HEAD -- extensions features scripts package.json package-lock.json`
prints nothing, and no file under `features/` or `scripts/` imports
`test/orchestrators/`. So the extension, harness, and steps that cucumber runs
are the same as on `5017031b`, where the orchestrator's `npm run check`
passed. The `state-generation` failures depend on the machine's load, not on
this change. The post-merge gate of the wave should re-run them at normal load.

## Self-Check: PASSED

The three task commits (a8ba9491, bfd5ec28, b7900853) are ancestors of HEAD
(`git rev-list --count 5017031b..HEAD` printed 3 before this SUMMARY's
commit); each of the eleven files holds `lastSuccessfulManifest`;
`git show --name-only --format= a8ba9491 bfd5ec28 b7900853 -- extensions`
prints nothing.
