---
phase: 05-complete-records
plan: 08
subsystem: testing
tags: [state, records, gen-05, reconcile, fixtures]
status: complete

requires:
  - phase: 05-complete-records
    provides: complete record writers and shared seeds (05-01)
provides:
  - complete plugin records in the ten reconcile test files
  - a per-file `earlierRecordOmits` opt-out for the seven reader-fallback cases left for the flip
affects: [05-11, 05-12]

actuals:
  tokens: 5500
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: 09890fa1755e2c28ff897adc1bce9f4e72c4f7c6

tech-stack:
  added: []
  patterns:
    - "A record builder writes the six fields; a legacy record is the complete one minus the fields `earlierRecordOmits` names"

key-files:
  created: []
  modified:
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/convergence.test.ts
    - test/orchestrators/reconcile/plan.test.ts
    - test/orchestrators/reconcile/pending.test.ts
    - test/orchestrators/reconcile/dependency-verdict.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/orchestrators/reconcile/notify.test.ts

key-decisions:
  - "The left cases keep their legacy records through a local `earlierRecordOmits` option, named like the 05-01 seed option so 05-12's zero-count grep gate finds every remnant"
  - "Key-presence checks of `dependencyDisabled` became value checks against `false`, and record-state tuples that pinned `undefined` for a seeded record now pin `false`"

requirements-completed: []

duration: 75min
completed: 2026-12-06
---

# Phase 5 Plan 08: Complete reconcile records Summary

Every plugin record the ten reconcile test files build or write now holds the six GEN-05 fields (`hookEntries: []`, `mcpServerConfigs: []`, `mcpBundle: false`, `dependencyDisabled: false` or the seeded marker, `userConfig: null` or the case's options, `compatibilityBasis: "neutral"`). Under the schema flip, `tsc` reports no error in these files and only the two `apply.test.ts` cases left for the flip fail.

## Task Commits

1. Task 1, the apply cases: `f98b9a91` (`test(reconcile): build complete records in the apply cases`)
2. Task 2, the convergence, plan, pending, dependency verdict, and delisted plugin cases: `b5444b38` (`test(reconcile): build complete records in the convergence cases`)
3. Task 3, the load, read pass, option hold-back, and notify cases: `09890fa1` (`test(reconcile): build complete records in the load and read pass cases`)

## What changed

- `apply.test.ts`: `pluginRecord` writes the six fields and keeps a seeded `dependencyDisabled`. `RecordSeed` gains `earlierRecordOmits` (`"mcpServerConfigs" | "userConfig"`). The eight `Object.hasOwn(..., "dependencyDisabled") === false` checks now read `?.dependencyDisabled === false`, in "CR-01: a throwing marker stamp ...", "D-06-02 / D-PL2-18: a record disabled before the pass ...", "LOAD-01: a held-down plugin whose unstage is refused ...", "MISS-01 / D-02: a plain apply installs ...", "D-09-07: a dependent whose missing dependency ...", "D-09-06: a key the same pass installs ...", "D-PL2-01: a read that fails after the missing-dependency install ...", and "D-09-07: a read pass that fails after a config install ...". Twelve record-state tuples that pinned `undefined` for a seeded, not re-materialized record now pin `false`: in "D-PL2-01 / GHB-03 ...", "D-PL2-14 ...", "D-26 / D-PL2-18 ...", "WR-08 ..." (two), "D-PL2-18: a held-down plugin whose missing dependency's install is refused ...", and the six rows of the D-P3-13 split-dependency table. A tuple for a missing record (`[undefined, undefined, undefined]`) is unchanged.
- `convergence.test.ts`: `pluginRecord` writes the six fields under the overrides. A new `RecordOverrides` type adds `earlierRecordOmits` (`"compatibilityBasis" | "mcpServerConfigs"`); `stageDemo` takes it, and `legacyMcpRecord` returns it with both fields omitted, so the legacy record stays without a basis and without server configs, as its doc says.
- `plan.test.ts`, `dependency-verdict.test.ts`, `delisted-plugins.test.ts`, `load.test.ts`: the builder or literal writes the six fields (`dependency-verdict` keeps a seeded marker with `?? false`).
- `pending.test.ts`: both `state.json` writers write the six fields (the second keeps a seeded marker).
- `read-pass.test.ts`: the held-down literal, the three `record` closures, and `withEnabledPlugin` write the six fields; a held-down record keeps `dependencyDisabled: true` (`!enabled` in the closures).
- `option-withhold.test.ts`: `pluginRecord` writes the five other fields and keeps the `userConfig` each case stores, the unreadable `"token=secret"` included (D-PG10-25).
- No case changed its title or subject. No production file changed.

## Flip check

The recipe of the plan's interfaces, run on a copy of the tracked tree with the six schema members made required (the six-line `state-io.ts` diff was confirmed each run).

- Baseline at `dded4cfb` (after 05-01), before this plan: `tsc` errors in every file of this plan (read-pass 8, each other file 1), the same set the plan's probe recorded. A combined run of the ten files failed 218 of 776 tests.
- Task 1: `tsc` reports no error in `apply.test.ts`. The file passes 215 and fails 2: the two left cases, both at `saveState` (`must have required properties mcpServerConfigs` and `userConfig`).
- Task 2: `tsc` reports no error in the five files. All pass under the flip: convergence 106, plan 77, pending 69, dependency-verdict 42, delisted-plugins 24.
- Task 3: `tsc` reports no error in any of the ten files (its remaining errors are in production code and other test files, which 05-11, 05-12, and the other wave-2 plans own). load 38, read-pass 39, option-withhold 9, notify 155 pass with no failure; the ten files together fail only the two left `apply.test.ts` cases.

## Left for the flip

- `apply.test.ts`: "MREC-01: a legacy held-down record whose enable fails after its pin refresh stays without recorded MCP servers" (passes `earlierRecordOmits: ["mcpServerConfigs"]`).
- `apply.test.ts`: the table row "D-PG10-15: a legacy held-down record whose enable fails after its pin refresh stays without recorded options" (the row with `recorded: undefined` passes `earlierRecordOmits: ["userConfig"]`).
- `convergence.test.ts`, through `legacyMcpRecord` (`earlierRecordOmits: ["compatibilityBasis", "mcpServerConfigs"]`):
  - "D-MB-06 / D-P3-13: an unreadable legacy sse record moves partial without consent under Pi's built-in MCP"
  - "D-MB-06 / D-P3-13: an unreadable legacy record still needs consent for a server no implementation runs"
  - "D-MB-06 / D-P3-13: under pi-mcp-adapter, an unreadable legacy record needs consent for a server only the adapter blocks"
  - the table row "D-MB-06 / D-P3-13: with no MCP implementation, an unreadable legacy record moves without consent for a server only pi-mcp-adapter blocks"
  - the table row "D-MB-06 / D-P3-13: with no MCP implementation, an unreadable legacy record still needs consent for a server neither implementation runs"

The five convergence cases plan in memory and never load or save `state.json`, so the schema-only flip check does not fail them. They fail only once 05-11 removes the legacy reader. With the opt-out removed, the first of them fails on the real tree today, which shows the opt-out keeps their subject.

When the flip deletes or converts these cases, it also removes `RecordSeed.earlierRecordOmits` and the omit branch of `pluginRecord` in `apply.test.ts`, and `RecordOverrides`, its omit branch, and the `legacyMcpRecord` line in `convergence.test.ts`. 05-12's gate `grep -rn 'earlierRecordOmits' test | wc -l` -eq 0 finds all of them.

## Stragglers

None. Every touched file is in `files_modified`.

## Deviations from Plan

### Judgement calls

**1. The left cases needed a one-line opt-out each.**
- **Found during:** Task 1 and Task 2.
- **Issue:** The left cases share the record builders this plan completes (`apply.test.ts` through `seedConvergenceScope` and `coShippedSeed`, `convergence.test.ts` through `stageDemo` and `pluginRecord`). Completing the builder alone would have given their "legacy" records the very fields whose absence is their subject.
- **Fix:** A local `earlierRecordOmits` option on the builder, the same name and shape as 05-01's `SeededRecordInput.earlierRecordOmits`. The builder builds the complete record and drops the named fields through `Object.fromEntries` with one `as PluginRecord`, so the builder itself type-checks under the flip. The MREC-01 case and the D-PG10-15 row each gained the option in their seed call; `legacyMcpRecord` gained it in its return value. The cases' titles, subjects, and expectations are unchanged.

**2. Expectations of an absent marker became `false`.**
- **Issue:** With complete seeds, every record holds `dependencyDisabled`. 05-01 noted that the flip would turn this file's `undefined` pins into `false`.
- **Fix:** Value checks instead of key-presence checks; `undefined` became `false` only for records that exist. Each case still asserts that the record carries no marker.

**3. Convergence legacy cases pass the schema-only flip check.**
- The plan expected the flip to fail "only those cases"; they do not fail at all under the schema-only check, because they never write state. This is the code's intended behavior; recorded above.

## Verification

- Each task's file set passed on the real tree: apply 217, the task 2 files 318, the task 3 files 241.
- `npx fallow dupes` exited 0 before each commit: no new clone group, so no shared builder was due.
- Each commit's hook (`npm run check:commit`) passed.
- `git diff --name-only dded4cfb..HEAD -- extensions` prints nothing.
- `npm run check` on `09890fa1` exited 0 on the third run: static checks, unit, integration, cucumber 2570 (adapter) and 249 (builtin) scenarios, and direct coverage (403 records). The two earlier runs on the same tree each failed on one timeout while the machine's load average was 40 to 70 with the other wave-2 worktrees running: run 1 on `test/integration/subagent-hook-ownership.test.ts` ("set_model did not finish within 30000 ms"; it failed the same way on a copy of the base `dded4cfb` at that time, and passed alone later), run 2 on the cucumber scenario `features/mcp-server/configuration.feature:333` (a 90-second Pi start; it passed alone). Neither touches a file of this plan.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
