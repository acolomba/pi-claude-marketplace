---
phase: "6"
slug: "shared-status-cache"
status: draft
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 6 — Validation Strategy

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, and integration tests); cucumber-js (`features/`, profiles `adapter` and `builtin`); one operator-run timing script (`test/live-uat/search-timing.mjs`) |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Pair coverage command** | `npm run test:coverage:direct -- <source-path>` |
| **Full suite command** | `npm run check` (about 15 minutes) |

## Sampling Rate

- **After each task commit:** the pre-commit hook (`npm run check:commit`).
- **After each plan:** the commands in the `<verify>` blocks of the plan.
- **After each wave:** `npm run check`, run by the orchestrator.
- **At the end of the phase:** `npm run check` on the final tree, and the recorded timing run with each budgeted row met.

## Per-Task Verification Map

The command is the first one of each task. The plan holds the rest and says what each failure looks like. Threats are those of the plan.

| Task | Wave | Requirements | Threats | Behavior | First command | Status |
|------|------|--------------|---------|----------|---------------|--------|
| 06-01 T1 | 1 | SPD-02, SCACHE-01, SCACHE-02, SCACHE-04 | T-06-01, T-06-02 | Measure 5,000 rows composed from facts, and stop if they are too slow | `SPIKE="${SPIKE:?set SPIKE to the path of the script of step 1 or 2 in the same command line}" && node "$SPIKE" "$PWD" "$(mktemp -d)"` | pending |
| 06-01 T2 | 1 | SPD-02, SCACHE-01, SCACHE-02, SCACHE-04 | T-06-01, T-06-02 | Rows of plugins that are not installed come from one fact per catalog entry | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/candidate-facts.test.ts test/orchestrators/plugin/list-candidate-row.test.ts test/orchestrators/plugin/list-flow.test.ts test/orchestrators/plugin/plugin-state-classifier.test.ts test/orchestrators/plugin/search.test.ts` | pending |
| 06-01 T3 | 1 | SPD-02, SCACHE-01, SCACHE-02, SCACHE-04 | T-06-01, T-06-02 | A catalog that changes while it is read is not kept | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/manifest-cache.test.ts test/domain/manifest.test.ts` | pending |
| 06-02 T1 | 2 | SCACHE-06, SCACHE-05 | T-06-03, T-06-04, T-06-05 | The commands drop only the plugin cache, and a failed drop never stops a reset | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/add.test.ts test/orchestrators/marketplace/remove.test.ts test/orchestrators/reset/reset.test.ts` | pending |
| 06-02 T2 | 2 | SCACHE-06, SCACHE-05 | T-06-03, T-06-04, T-06-05 | A linked cache folder is refused, so nothing behind it changes | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/locations.test.ts test/shared/completion-cache.test.ts test/orchestrators/plugin/shared.test.ts test/orchestrators/marketplace/add.test.ts test/orchestrators/marketplace/remove.test.ts test/orchestrators/reset/reset.test.ts` | pending |
| 06-03 T1 | 3 | SCACHE-01, SCACHE-02, SCACHE-04, SCACHE-05, SCMD-05 | T-06-06, T-06-07, T-06-08, T-06-09, T-06-10 | The registered list reads a plugin's facts from a cache that checks itself, on disk and in memory | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/completion-cache.test.ts test/orchestrators/plugin/candidate-facts.test.ts test/orchestrators/plugin/list-flow.test.ts test/edge/handlers/plugin/list.test.ts test/edge/register.test.ts test/orchestrators/plugin/search.test.ts` | pending |
| 06-03 T2 | 3 | SCACHE-01, SCACHE-02, SCACHE-04, SCACHE-05, SCMD-05 | T-06-06, T-06-07, T-06-08, T-06-09, T-06-10 | A scenario lists a plugin right after its fetch, and fails without the check | `npm run test:cucumber:profile -- --profile adapter features/plugin/status-freshness.feature` | pending |
| 06-04 T1 | 3 | SCACHE-05, SCACHE-06 | T-06-11, T-06-12 | A failed cache drop after an install stays in the debug log | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/install-flow-results.test.ts test/orchestrators/plugin/install-flow-ledger.test.ts test/orchestrators/plugin/install-flow-dependency-ledger.test.ts test/orchestrators/reconcile/apply.test.ts test/orchestrators/import/execute.test.ts` | pending |
| 06-05 T1 | 4 | SCACHE-03 | T-06-13 | The command tests look at the cache file before and after the command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/update.test.ts test/orchestrators/plugin/update-flow.test.ts test/orchestrators/reconcile/apply.test.ts test/orchestrators/plugin/uninstall.test.ts test/orchestrators/plugin/install-flow-ledger.test.ts test/orchestrators/plugin/bootstrap.test.ts` | pending |
| 06-05 T2 | 4 | SCACHE-03 | T-06-13 | The registered commands drop through the cache that their registration was given | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/register.test.ts` | pending |
| 06-06 T1 | 4 | SCACHE-01, SCACHE-02 | T-06-14, T-06-15 | Installed rows and folded rows take their upgrade state from facts | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/list-installed-row.test.ts test/orchestrators/plugin/plugin-state-classifier.test.ts test/orchestrators/plugin/list-flow.test.ts test/orchestrators/edge-deps.test.ts test/orchestrators/plugin/search.test.ts test/edge/handlers/tools.test.ts` | pending |
| 06-06 T2 | 4 | SCACHE-01, SCACHE-02 | T-06-14, T-06-15 | Completions classify catalog entries through the same reader, and the old probe is gone | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/edge-deps.test.ts test/orchestrators/plugin/git-source-probe.test.ts test/orchestrators/plugin/candidate-facts.test.ts test/edge/completions/data.test.ts test/edge/completions/provider.test.ts test/edge/register.test.ts` | pending |
| 06-07 T1 | 5 | SCACHE-01, SPD-01, SCMD-05 | T-06-16, T-06-17, T-06-18 | The registered search takes its rows from the cached facts | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts test/orchestrators/plugin/operations.test.ts test/edge/handlers/plugin/search.test.ts test/edge/register.test.ts` | pending |
| 06-07 T2 | 5 | SCACHE-01, SPD-01, SCMD-05 | T-06-16, T-06-17, T-06-18 | The browser and the plugin list tool take their rows from the same cache | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/browse.test.ts test/edge/handlers/tools.test.ts test/edge/register.test.ts test/index.test.ts` | pending |
| 06-07 T3 | 5 | SCACHE-01, SPD-01, SCMD-05 | T-06-16, T-06-17, T-06-18 | Two scenarios search right after another command changed a row, and fail without the check | `npm run test:cucumber:profile -- --profile adapter features/plugin/status-freshness.feature` | pending |
| 06-08 T1 | 6 | SCACHE-01, SCACHE-03, SCACHE-05, SCACHE-06, SCMD-05 | T-06-19, T-06-20, T-06-21, T-06-22 | Completion composes its rows from the facts, and the old index is gone | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/edge-deps.test.ts test/edge/completions/data.test.ts test/edge/completions/provider.test.ts test/architecture/flag-catalog-drift.test.ts test/shared/completion-cache.test.ts test/edge/register.test.ts` | pending |
| 06-08 T2 | 6 | SCACHE-01, SCACHE-03, SCACHE-05, SCACHE-06, SCMD-05 | T-06-19, T-06-20, T-06-21, T-06-22 | Scenarios ask for a completion right after a change, and fail on the old code | `npm run test:cucumber:profile -- --profile adapter features/plugin/status-freshness.feature features/plugin/linked-cache.feature` | pending |
| 06-09 T1 | 7 | SCACHE-03, SCACHE-04 | T-06-23, T-06-24 | After each command, two Pi processes list the new rows | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/integration/plugin-status-freshness.test.ts` | pending |
| 06-09 T2 | 7 | SCACHE-03, SCACHE-04 | T-06-23, T-06-24 | A change by hand shows at once, and two comments say what the drops are for | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/integration/plugin-status-freshness.test.ts` | pending |
| 06-10 T1 | 8 | SPD-02, SDOC-04 | T-06-25, T-06-26, T-06-27 | The timing script measures a cloned marketplace with the cache, and the run is recorded | `node --check test/live-uat/search-timing.mjs` | pending |
| 06-10 T2 | 8 | SPD-02, SDOC-04 | T-06-25, T-06-26, T-06-27 | The decision rows and the codebase map describe the status cache | `npm run test:cucumber:profile -- --profile adapter features/plugin/linked-cache.feature` | pending |
| 06-10 T3 | 8 | SPD-02, SDOC-04 | T-06-25, T-06-26, T-06-27 | The READMEs, the CHANGELOG entry, and the last look over the tree | `grep -c -F 'for a few minutes' README.md # [HEAD=0 EXPECT>=1 @9f114ec6]` | pending |

## Wave 0 Requirements

Each new source file lands with its test file in the same commit, so there is no separate stub wave. 06-01 runs the speed spike before any other work.

## Manual-Only Verifications

| Behavior | Requirement | Why manual | Instructions |
|----------|-------------|------------|--------------|
| A search meets its time budgets on 5,000 plugins | SPD-02 | The result depends on the machine, so CI does not gate it | Run the timing script as `06-10-PLAN.md` says and record the table |
