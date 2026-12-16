---
phase: "3"
slug: "filters-limit-and-speed"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-14"
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit and architecture tests); `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`); one operator-run script for the timing (`test/live-uat/search-timing.mjs`) |
| **Config file** | none for `node:test` (scripts in `package.json`; `scripts/isolated-pi-home.mjs` isolates the Pi home); `cucumber.json` |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Pair coverage command** | `npm run test:coverage:direct -- <source-path>` (100% for the pair alone) |
| **Behavioral subset** | `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` (plus the feature files each plan names) |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick run: seconds; `check:commit`: about 20 s for staged pairs; `npm run check`: about 15 minutes; the timing script: a few minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook runs `npm run check:commit` (static checks, architecture tests, direct coverage of the staged pairs)
- **After every plan:** the owner tests and the behavioral subset of the plan, and `npx tsc --noEmit && npm run fallow`
- **After every plan wave:** `npm run check`, run by the orchestrator, not by an executor
- **Before `/gsd-verify-work`:** `npm run check` green on the final tree, and `03-MEASUREMENT.md` with every budgeted row met
- **Max feedback latency:** the hook's run, about 20 seconds for staged pairs

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-01 T1 | 03-01 | 1 | SRCH-09 | T-03-02 | Each selection call names its row candidates in compose order. With no selection, `list`, `browse`, and the LLM list tool are unchanged | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/list-flow.test.ts test/edge/handlers/plugin/list.test.ts test/edge/handlers/plugin/browse.test.ts test/edge/handlers/tools.test.ts` | ✅ | ✅ green |
| 03-01 T2 | 03-01 | 1 | SRCH-09, SRCH-10 | T-03-01 | With a selection, the fold shows what `list` shows under the same flags, and a failed user catalog asks no selection for its clone (BOUND-01) | unit and behavioral | same; `npm run test:cucumber:profile -- --profile adapter features/plugin/list.feature features/plugin/list-filters.feature features/plugin/browse.feature features/plugin/model-tools.feature features/plugin/search.feature` | ✅ | ✅ green |
| 03-02 T1 | 03-02 | 1 | SRCH-09 | T-03-04 | The tally line of a cut `plugin-search` result adds `<n> not shown` after `<m> matched`; no other kind changes | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/notification-resolve.test.ts test/shared/notification-grammar.test.ts` | ✅ | ✅ green |
| 03-02 T2 | 03-02 | 1 | SRCH-09 | T-03-03 | The payload's optional `omitted` is an integer of 1 or more, and the schema, the generated file, and the docs agree | unit and architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/notification-json.test.ts test/shared/notification-wire.test.ts test/architecture/wire-schema.test.ts test/architecture/json-output-docs.test.ts` | ✅ | ✅ green |
| 03-03 T1 | 03-03 | 2 | SRCH-09, SCMD-04 | T-03-05, T-03-06, T-03-07 | The search composes and shows at most `<n>` rows, counts every match exactly, lists the failed catalogs after the rows, and reaches no network | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts test/edge/handlers/plugin/search.test.ts test/orchestrators/plugin/operations.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` | ✅ | ✅ green |
| 03-03 T2 | 03-03 | 2 | SRCH-10 | T-03-06 | The filters reach the row source in both passes, the count follows what they keep, and `--installed` alone composes at most `<n>` rows | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts` | ✅ | ✅ green |
| 03-04 T1 | 03-04 | 3 | SRCH-10 | — | The list handler reads its five status filter options from one shared helper, with no change to `list` | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/shared.test.ts test/edge/handlers/plugin/list.test.ts` | ✅ | ✅ green |
| 03-04 T2 | 03-04 | 3 | SRCH-01, SRCH-10, SCMD-02, SCMD-04 | T-03-10 | The five status filters from the command line, read from the flag catalog; `list` unchanged | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/search.test.ts test/edge/handlers/plugin/list.test.ts test/architecture/flag-catalog-drift.test.ts test/edge/completions/provider.test.ts test/edge/register.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature features/plugin/list.feature features/plugin/list-filters.feature` | ✅ | ✅ green |
| 03-04 T3 | 03-04 | 3 | SRCH-01, SRCH-09, SCMD-02, SCMD-04 | T-03-08, T-03-09 | `--limit <n>` accepts only a whole number of 1 or more, reports its errors in the fixed order, and cuts the list in text and JSON; `search -` completes seven flags | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/search.test.ts test/edge/flag-catalog.test.ts test/architecture/flag-catalog-drift.test.ts test/edge/completions/provider.test.ts test/edge/register.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` | ✅ | ✅ green |
| 03-05 T1 | 03-05 | 4 | SCMD-01, SCMD-04 | T-03-11 | `help search` explains the search, with the default read from one constant | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/help.test.ts test/edge/handlers/plugin/search.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature` | ✅ | ✅ green |
| 03-05 T2 | 03-05 | 4 | SCMD-01, SCMD-04 | — | The help usage names the search topic | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/help.test.ts test/edge/register.test.ts test/shared/notification-grammar.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature features/plugin/usage-errors.feature` | ✅ | ✅ green |
| 03-05 T3 | 03-05 | 4 | SCMD-01, SCMD-04 | — | The last line of the top-level usage names the search topic; the search line is unchanged | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/router.test.ts test/edge/register.test.ts test/architecture/flag-catalog-drift.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature features/plugin/state-generation-refusal.feature features/plugin/usage-errors.feature` | ✅ | ✅ green |
| 03-07 T1 | 03-07 | 4 | SCMD-02, SCMD-04 | T-03-12 | The completions offer nothing after `--limit`, and every other completion is unchanged | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/completions/provider.test.ts`; `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` | ✅ | ✅ green |
| 03-06 T1 | 03-06 | 4 | SPD-02 | T-03-13 | The timing script refuses every environment outside its sandbox before it writes anything | script check | `node --check test/live-uat/search-timing.mjs`, and the two refusal gates of `03-06-PLAN.md` Task 1 | ✅ | ✅ green |
| 03-06 T2 | 03-06 | 4 | SPD-02 | T-03-14 | The medians of 20 runs on 5,000 plugins meet the budgets, and the record holds the numbers of that run | operator-run measurement | `rm -rf tmp/pi-uat/search-timing && mkdir -p tmp/pi-uat/search-timing/agent && PI_CODING_AGENT_DIR=$(pwd)/tmp/pi-uat/search-timing/agent node test/live-uat/search-timing.mjs` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] Every test file and feature file that the map names exists at `38fb7c3c`, except the timing script, which 03-06 Task 1 creates and checks in the same task.

Each new source file lands with its test file in the same commit (`test:corresponding`, 100% direct coverage), so there is no separate stub wave.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The search's medians meet the time budgets on a catalog of 5,000 plugins | SPD-02 | Times depend on the machine, so no check runs the measurement (P3-DC-07) | Run the 03-06 T2 command above and keep its output. `03-MEASUREMENT.md` records the date, the commit, the machine, the Node version, and the table of that run; every budgeted row must read `met`. |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency under the hook's run time (the timing script runs for minutes, outside the hook, and is manual-only)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-14. Every row has a passing automated check, and the timing row has a recorded run with every budget met. The full `npm run check` passed on the final tree at commit `391c8848`.

## Validation Audit 2026-12-14

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

The audit read each row of the map against the files at `391c8848`. Every test file and feature file that the map names exists, and the timing script exists. The review and the security audit added tests after the map was written: the order of the kept hits for limits below, at, and above the hit count, a catalog too large for one call, the completions offering `search`, `--limit` before the terms, and the last `--limit` of three. `features/plugin/search.feature` holds 42 scenarios, and all pass under the adapter profile. `03-MEASUREMENT.md` holds two runs; the second is on the reviewed code.
