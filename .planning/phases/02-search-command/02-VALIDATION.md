---
phase: "2"
slug: "search-command"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-14"
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit and architecture tests); `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | none for `node:test` (scripts in `package.json`; `scripts/isolated-pi-home.mjs` isolates the Pi home); `cucumber.json` |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Pair coverage command** | `npm run test:coverage:direct -- <source-path>` (100% for the pair alone) |
| **Behavioral subset** | `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick run: seconds; `check:commit`: about 20 s for staged pairs; `npm run check`: about 15 minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook runs `npm run check:commit` (static checks, architecture tests, direct coverage of the staged pairs)
- **After every plan:** the owner tests of the plan, and `npm run check:static`
- **After every plan wave:** `npm run check`, run by the orchestrator, not by an executor
- **Before `/gsd-verify-work`:** `npm run check` green on the final tree
- **Max feedback latency:** the hook's run, about 20 seconds for staged pairs

---

## Per-Task Verification Map

The planner fills the Task ID, Plan, and Wave columns. Each row comes from the research's requirement-to-test map.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01 T2 | 02-01 | 1 | SRCH-02, SRCH-03 | T-02-01 | A term matches as a lowercase substring of the name or the description; every term must match; a quoted phrase is one term; no regular expression is built from a term | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-match.test.ts` | ✅ | ✅ green |
| 02-01 T2 | 02-01 | 1 | RANK-01, RANK-02, RANK-03, RANK-04 | — | The rank key counts the terms found in the name, then the whole-word terms; equal keys follow name, marketplace, scope, then code units | unit | same | ✅ | ✅ green |
| 02-01 T1 | 02-01 | 1 | SRCH-04, SRCH-05 | — | With a selection, the shared row source composes rows only for the selected names, keeps the fold and the installed-before-catalog rule, and with no selection gives `list`'s rows unchanged | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/list-flow.test.ts` | ✅ | ✅ green |
| 02-03 T1, 02-03 T2 | 02-03 | 2 | SRCH-04, SRCH-05, SRCH-07, SRCH-08, RANK-01 | T-02-08, T-02-09, T-02-10, T-02-11, T-02-12 | The search flattens the rows, ranks them, lists the failed marketplaces, skips the scope that `--scope` leaves out, and falls back to the catalog entries when the index does not open | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts` | ✅ | ✅ green |
| 02-02 T2, 02-03 T1 | 02-02, 02-03 | 1, 2 | SROW-01, SROW-02, SROW-03, SROW-04, SRCH-06 | T-02-04, T-02-05, T-02-06 | The text row, the description line, the tally, the line of an empty search, and the JSON row with `marketplace` and `scope` | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/notification-grammar.test.ts test/shared/notification-json.test.ts test/shared/notification-summary.test.ts test/shared/notification-resolve.test.ts test/shared/notification-present.test.ts test/shared/notification-dispatch.test.ts test/shared/notify-context.test.ts test/shared/notification-wire.test.ts` | ✅ | ✅ green |
| 02-02 T2, 02-03 T1 | 02-02, 02-03 | 1, 2 | SROW-04 | — | The kind is in the wire schema, the generated schema file, the docs inventory, and the closed-set locks | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/wire-schema.test.ts test/architecture/json-output-docs.test.ts test/architecture/notify-closed-set-locks.test.ts test/architecture/soft-dep-marker-policy.test.ts test/architecture/flag-catalog-drift.test.ts` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | SCMD-03 | — | `plugin search` is a gated command id | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/state-generation-gate.test.ts`; one Examples row in `features/plugin/state-generation-refusal.feature` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | SRCH-02 (usage errors) | T-02-13 | An unknown flag, no term, and a blank term each give a usage error and start no search | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/search.test.ts test/edge/register.test.ts test/edge/router.test.ts` | ✅ | ✅ green |
| 02-03 T1, 02-03 T2, 02-04 T1, 02-04 T2, 02-04 T3 | 02-03, 02-04 | 2, 3 | all 16 requirements | T-02-08, T-02-14, T-02-15 | Each behavior of the phase from the user's side, in text and JSON, with no request to the git host | behavioral | `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | SROW-02 | — | A search row's status, version, and reasons come from `list`'s composers under `list`'s row policies | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.messaging.test.ts test/orchestrators/plugin/search.test.ts` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | SRCH-08 | T-02-12 | A `state.json` that does not parse reaches the user as the command error, never as an empty result | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts test/edge/handlers/plugin/search.test.ts` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | SRCH-07 | T-02-11 | The bound command opens the file store, which writes the index under the scope's extension root, and sends no request | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/operations.test.ts` | ✅ | ✅ green |
| 02-03 T1 | 02-03 | 2 | — (command surface) | — | `/claude:plugin help` lists `search` with its usage line; `search` completes at the top level, and `search -` offers `--scope` | unit and behavioral | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/router.test.ts test/edge/completions/provider.test.ts test/edge/flag-catalog.test.ts`; `features/plugin/help.feature` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `test/domain/search-match.test.ts`: the match and the rank
- [x] `test/orchestrators/plugin/search.test.ts`: the search flow, with a fake index store passed in and hermetic scopes
- [x] `test/orchestrators/plugin/search.messaging.test.ts`: only if the messaging module holds more than the context constant
- [x] `test/edge/handlers/plugin/search.test.ts`: the handler
- [x] `features/plugin/search.feature`, with the `plugin-search` arms in `features/lib/result-rows.ts` and plugin descriptions in the marketplace fixture

Each new source file lands with its test file in the same commit (`test:corresponding`, 100% direct coverage), so there is no separate stub wave.

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency under the hook's run time
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-14. Every row has a passing automated test. The full `npm run check` passed on the final tree at commit `3440058a`.

## Validation Audit 2026-12-14

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

The audit read each row of the map against the files at `3440058a`. Every test file and feature file that the map names exists. The code review added tests after the map was written: the selection's picks, the cost of the whole-word check, same-name catalog entries, combining marks, and the fold beside a clone whose catalog does not load. `features/plugin/search.feature` holds 22 scenarios, and all pass under the adapter profile. The builtin profile selects only MCP scenarios, so it runs none of them.
