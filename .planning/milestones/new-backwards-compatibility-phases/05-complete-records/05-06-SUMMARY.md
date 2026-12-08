---
phase: 05-complete-records
plan: 06
subsystem: tests
tags: [state, records, gen-05, fixtures, update, enable, reinstall]
status: blocked

requires:
  - 05-01 (complete record writers and shared seeds)
provides:
  - complete plugin records in the update, preflight, materialize, dependency-move, operations, binding, enable-disable, reinstall, and constraint test files
  - a typed legacy builder in update-preflight.test.ts that places the flip's type errors inside the two cases left for it
affects: [05-11, 05-12]

actuals:
  tokens: 2600
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: 2ba16b2f0aaae6792039f530c572e4c9852098c5

tech-stack:
  added: []
  patterns:
    - "A legacy fixture builder returns Omit<PluginRecord, the six fields>, so the flip reports its type error at the case that seeds it, not at the builder"

key-files:
  created: []
  modified:
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/plugin/update-preflight.test.ts
    - test/orchestrators/plugin/materialize-latest.test.ts
    - test/orchestrators/plugin/dependency-move.test.ts
    - test/orchestrators/plugin/operations.test.ts
    - test/orchestrators/plugin/dependency-bindings.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/reinstall-targets.test.ts
    - test/orchestrators/plugin/reinstall-record.test.ts
    - test/orchestrators/plugin/update-constraint-gate.test.ts
    - test/orchestrators/plugin/constraint-fold.test.ts

key-decisions:
  - "update-preflight.test.ts keeps pluginRecord as the legacy builder (typed LegacyPluginRecord) because the two cases left for the flip call it and may not change; the other 91 call sites use the new installedRecord, which spreads pluginRecord and adds the six fields"
  - "edepCascadeRecord in enable-disable.test.ts types dependencyDisabled as boolean, and its pluginRecords map drops the & { dependencyDisabled?: true } intersection, which would have narrowed the field to true"

requirements-completed: [GEN-05]

duration: 40min
completed: 2026-12-07
---

# Phase 5 Plan 06: Complete update-family test records Summary

The eleven update, reinstall, enable-disable, and dependency-move test files now build plugin records with all six GEN-05 fields, and under a simulated flip only the two legacy-pin cases of `update-preflight.test.ts` fail.

**Blocked at the final gate.** `npm run check` fails on two cases of `test/orchestrators/plugin/update-swap.test.ts`, a file that 05-04 owns in this wave. That file seeds through `seedPathMarketplace` from `update-flow.test.ts`, which now writes complete records, and two of its cases rely on that seed lacking `compatibilityBasis`. Per the executor protocol, a straggler that another plan of the wave owns stops the task, so this plan does not change it. See `## Stragglers` for the one-line fix, which was tried and reverted.

## Performance

- Tasks: 3 of 3
- Commits: 3 (`8c51a075`, `1eb60dce`, `2ba16b2f`)

## Task Commits

1. Task 1, update flow cases: `8c51a075` (`test(update): build complete records in the update flow cases`)
2. Task 2, preflight, materialize, dependency-move, operations, and binding cases: `1eb60dce` (`test(update): build complete records in the preflight cases`)
3. Task 3, enable-disable, reinstall, and constraint cases: `2ba16b2f` (`test(enable): build complete records in the enable and reinstall cases`)

## What changed

Each builder or literal gains `hookEntries: []`, `mcpServerConfigs: []`, `mcpBundle: false`, `dependencyDisabled: false`, `userConfig: null`, `compatibilityBasis: "neutral"`. Where a builder takes `...overrides`, the fields come before the spread, so a case that sets one of them keeps its value.

- `update-flow.test.ts`: the git-source `saveState` literal in the seed helper and `makePluginRecord`. All the derived builders (`makeDisabledPluginRecord`, `makeDisabledPartialPluginRecord`) go through `makePluginRecord`.
- `update-preflight.test.ts`: see Judgement calls. `pluginRecord` stays the legacy builder and returns `LegacyPluginRecord`. The new `installedRecord` completes it, and the 91 other call sites use it. Prettier reflowed a few of the renamed lines.
- `materialize-latest.test.ts`, `dependency-move.test.ts`: `recordedPlugin`.
- `operations.test.ts`: the orphan record literal in `seedOrphanForPrune`. The other record literals in the file are expected values that 05-01 already completed.
- `dependency-bindings.test.ts`, `reinstall-targets.test.ts`, `update-constraint-gate.test.ts`, `constraint-fold.test.ts`: `pluginRecord`.
- `reinstall-record.test.ts`: `oldRecord`.
- `enable-disable.test.ts`: the two raw `state.json` literals in the seed helpers, and `edepCascadeRecord` with its structural return type.

## Converted expectations

- `update-flow.test.ts`, "PROV-02/PROV-03: update never promotes a dependency record's provenance": the expected record gains `dependencyDisabled: false`. The update swap carries the field from the seeded record, and the seed now writes `false`. The case's subject (provenance) and title are unchanged. Under the flip the field is required, so the expectation needs it either way.

No other case changed its expectation, subject, or title.

## Flip check

The flip check from the plan's interfaces made the six fields required in a scratch copy of `state-io.ts`, ran `npx tsc --noEmit -p .`, and ran the files with `--test-timeout=120000`. Each scratch copy was removed afterwards.

Baseline at `dded4cfb`, before this plan (ten files; `enable-disable.test.ts` left out because of the earlier hang report):

| File | `tsc` errors | Failing cases |
| --- | --- | --- |
| update-flow | 2 | 259 |
| update-preflight | 1 | 96 |
| materialize-latest | 1 | 29 |
| dependency-move | 1 | 30 |
| operations | 1 | 2 |
| dependency-bindings | 1 | 2 |
| reinstall-targets | 1 | 16 |
| reinstall-record | 1 | 0 |
| update-constraint-gate | 1 | 0 |
| constraint-fold | 1 | 0 |

The plan's probe counts differ on three files. update-flow showed 518 in the probe, and 259 here, where the file runs alone (294 tests). operations went from 5 to 2, because 05-01 completed the expectations of three of its cases. update-preflight went from 95 to 96, because 05-01 added one GEN-05 case.

- Task 1 (update-flow): no `tsc` error in the file; 294 of 294 pass.
- Task 2 (five files): `tsc` reports two errors in these files, both in `update-preflight.test.ts`, at the `seedUpdate` calls inside the two cases left for the flip (lines 993 and 1027 after Prettier). 196 of 198 pass, and the two failures are exactly those cases.
- Task 3 (five files, `enable-disable.test.ts` included): no `tsc` error, no hang; 315 of 315 pass in 18 s.
- Whole project under the flip, after the three commits: 95 `tsc` errors (104 at the baseline). The only ones in this plan's eleven files are the two above.

## Left for the flip

Both in `test/orchestrators/plugin/update-preflight.test.ts`, unchanged by this plan:

- "D-P3-02: a disabled update rewrites a legacy pin whose only change is the neutral basis" (05-12 deletes it)
- "MREC-01: a disabled legacy record without recorded MCP servers gains them on its next update" (05-11 deletes it)

Once both are gone, `pluginRecord` has one caller, `installedRecord`, and `LegacyPluginRecord` has one user. The plan that deletes the second case should fold `pluginRecord` into `installedRecord` (or rename it back) and delete `LegacyPluginRecord`.

## Stragglers

No file outside `files_modified` was changed. One file outside the list breaks, and this plan stopped there instead of fixing it:

- `test/orchestrators/plugin/update-swap.test.ts` (owned by 05-04 in this wave). It imports `seedPathMarketplace` from `update-flow.test.ts`. Its private `seedMcpRecordUpdate` takes `previous: {}` to mean a legacy record without a basis, and it only ever sets `compatibilityBasis`, never removes it. Since task 1 (`8c51a075`), the seed writes `compatibilityBasis: "neutral"`, so two cases fail on the real tree:
  - "D-MB-06 / SEV-03: a --partial update of an unreadable legacy stdio record that adds a server only the adapter blocks reports a new degrade under pi-mcp-adapter" (`newlyDegraded` reads `false`, expected `true`)
  - "D-P3-02: a failed swap keeps no basis on a legacy record beside the intent mark" (the basis reads `"neutral"`, expected absent)

  Both are in 05-04's list of cases left for 05-11 and 05-12. The fix belongs in `seedMcpRecordUpdate`, replacing the `if (previous.compatibilityBasis !== undefined) { record.compatibilityBasis = previous.compatibilityBasis; }` block with:

  ```ts
  if (previous.compatibilityBasis === undefined) {
    delete record.compatibilityBasis;
  }
  ```

  With that edit applied (uncommitted), `update-swap.test.ts` passed 370 of 370 and `npm run test:coverage:direct:all` exited 0 (403 records). The edit was then reverted with `git checkout -- test/orchestrators/plugin/update-swap.test.ts`. The diff is saved at `/tmp/claude-1000/-home-acolomba-src-pi-claude-marketplace-new-backwards-compatibility/1bd265a5-876f-5659-92b2-f75a833b46ce/scratchpad/plan-05-06/update-swap-straggler.diff`. It restores the seed's pre-plan behavior for that file. 05-04 completes the records of `update-swap.test.ts`, so its non-legacy callers that pass `{}` may then need `{ compatibilityBasis: "neutral" }` to pass under the flip; that is 05-04's call.

## Deviations from Plan

### Auto-fixed Issues

None.

### Stopped

- The final gate fails on a straggler that 05-04 owns (`update-swap.test.ts`). The plan stopped there and left the file unchanged, as the executor protocol requires. See Stragglers.

### Judgement calls

1. **Legacy builder in `update-preflight.test.ts`.** The two cases left for the flip seed `pluginRecord("2.0.0", false)` and also spread it into their expected values. Completing `pluginRecord` would have completed their records and dropped their subject (both test a record without the fields), so they would pass under the flip. Renaming their calls would change the cases. So `pluginRecord` keeps its legacy body, now typed `LegacyPluginRecord` (`Omit<PluginRecord, the six fields>`), and the other 91 call sites moved to a new `installedRecord` that spreads it and adds the six fields. The `Omit` type puts the flip's `tsc` errors at the two cases' `seedUpdate` calls, not at the builder, which meets the "no error outside the cases left for the flip" truth. Building `installedRecord` from `pluginRecord` avoids a second copy of the literal, so `fallow dupes` stays clean.
2. **`edepCascadeRecord` type.** Its structural return type gained the six fields, with `dependencyDisabled: boolean` and literal types for the others (`[]`, `false`, `null`, `"neutral"`). The `pluginRecords` map in its seed helper was `ReturnType<typeof edepCascadeRecord> & { dependencyDisabled?: true }`. With a `boolean` field, that intersection narrows the field to `true` and rejects the seeded `false`, so the map now uses the plain return type. A held-down member still overrides the field with `true`.
3. **PROV-02/PROV-03 expectation.** See Converted expectations.
4. **Commit scopes.** `test(update)` for tasks 1 and 2, and `test(enable)` for task 3.

## Verification

- Task 1: `update-flow.test.ts` on the real tree passed; the commit hook (`check:commit`, with direct coverage of the `update-flow` pair) passed.
- Task 2: the five files on the real tree passed (198 of 198); the commit hook passed.
- Task 3: the five files on the real tree passed (315 of 315, 14.6 s); the commit hook passed.
- `npx fallow dupes` exited 0 before each commit.
- `npm run check` on `2ba16b2f`: exit 1. `check:static`, `test:unpaired`, `test:integration`, and both cucumber profiles passed (2570 and 249 scenarios). `test:coverage:direct:all` stopped at the first failing pair, `update-swap.test.ts` (see Stragglers). The plan's commit hooks ran only the staged pairs, and `update-swap.test.ts` is no pair of a staged file, so no hook caught it.
- `npm run test:coverage:direct:all` with the straggler fix applied (uncommitted): the first run hung for 30 minutes in `test/edge/register.test.ts`, "settles overlapping silent imports independently of lifecycle output" (0.4% CPU, killed). That file passed alone (343 of 343), and a second full run exited 0 (403 records). The file imports nothing this plan changed, so the hang reads as a flake under load; it is worth watching.
- `git show --name-only --format= <commit> -- extensions` prints nothing for the three commits: no production file changed.
- No cucumber scenario was added or changed: the plan changes test fixtures only, with no user-visible behavior.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits `8c51a075`, `1eb60dce`, and `2ba16b2f` are on the branch.
- The eleven modified files exist; no file under `extensions/` changed (`git diff --name-only dded4cfb HEAD -- extensions` prints nothing).
