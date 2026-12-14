---
phase: "1"
slug: "hook-runtime-foundation"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: true) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-14"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --name '<title>'` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick: under 30 seconds; full: about 27 minutes (baseline of 2026-12-14) |

---

## Sampling Rate

- **After every task commit:** the owner test of each changed source file with the quick run command, then its direct coverage; for a cucumber task, the one scenario by `--name`
- **After every plan wave:** `npm run check` on the combined tree
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 30 seconds for a task commit

---

## Per-Task Verification Map

A task ID is the plan and the task number in it.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-02-T1 | 01-02 | 1 | HTYP-01 | T-01-07 | The (event, type) table is pinned whole; each cell and an unknown type classify as specified | unit | quick run of `test/domain/components/hooks/handler-types.test.ts` | ✅ | ✅ green |
| 01-02-T1 | 01-02 | 1 | HTYP-01 | T-01-05 | The partition gives the three lists (runs, not yet, mismatch); a mismatched hook is listed under any matcher | unit | quick run of `test/domain/components/hooks/partition.test.ts` | ✅ | ✅ green |
| 01-02-T2 | 01-02 | 1 | HTYP-01 | T-01-06 | A known type that lacks a required field makes the hooks file malformed | unit, cucumber | quick run of `test/domain/components/hooks/schema.test.ts`; scenario "Info on a plugin whose prompt hook has no prompt names it unavailable" | ✅ | ✅ green |
| 01-04-T1 | 01-04 | 2 | HTYP-01 | T-01-11 | A plugin with only mismatched hooks is installable without `--partial` | unit | quick run of `test/domain/hooks-resolution.test.ts` and `test/domain/plugin-resolver.test.ts` | ✅ | ✅ green |
| 01-05-T1 | 01-05 | 2 | HTYP-01 | T-01-13 | The router sends `command` to the command executor and runs nothing else | unit | quick run of `test/bridges/hooks/handler-router.test.ts` | ✅ | ✅ green |
| 01-11-T1, 01-11-T2 | 01-11 | 3 | HTYP-01 | T-01-16 | One payload builder; the payload of each event is unchanged in both lanes | unit | quick run of `test/bridges/hooks/hook-payload.test.ts` and `test/bridges/hooks/async-rewake/registry.test.ts` | ✅ | ✅ green |
| 01-03-T1, 01-03-T2 | 01-03 | 1 | HTYP-01 | T-01-08 | The reason closed set and the output catalog hold `{hook type mismatch}` | architecture | quick run of `test/architecture/notify-closed-set-locks.test.ts`, `compat-01-no-expansion.test.ts`, and `catalog-uat/catalog-contract.test.ts` | ✅ | ✅ green |
| 01-04-T1, 01-08-T1 | 01-04, 01-08 | 2, 3 | HTYP-01 | T-01-10 | Install row with `{hook type mismatch}` and the `info` note for a `prompt` hook on `SessionStart`, with no `--partial` | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature` | ✅ | ✅ green |
| 01-06-T1, 01-06-T2, 01-07-T1, 01-07-T2, 01-07-T3 | 01-06, 01-07 | 3, 4 | HTYP-01 | T-01-17, T-01-19 | The apply, cascade-member, enable, import-enable, update, and backfill rows name the reason at info | unit, cucumber | quick run of `test/orchestrators/reconcile/apply.test.ts`, `notify.test.ts`, `test/orchestrators/plugin/enable-disable.test.ts`, `update-row.test.ts`; scenarios in `features/hook/handler-types.feature`, `features/plugin/enable.feature`, `update.feature`, `apply.feature`, `import.feature` | ✅ | ✅ green |
| 01-05-T2 | 01-05 | 2 | HTYP-02 | T-01-15 | Declared timeout first, then the event default, then the type default | unit | quick run of `test/bridges/hooks/timeout.test.ts` | ✅ | ✅ green |
| 01-05-T2 | 01-05 | 2 | HTYP-02 | T-01-15 | A `command` hook ends at its timeout (regression guard) | cucumber | the timeout row of `features/hook/failures.feature` | ✅ | ✅ green |
| 01-01-T1 | 01-01 | 1 | HVAR-01 | T-01-03 | `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in both lanes, never on `process.env` | unit | quick run of `test/bridges/hooks/hook-env.test.ts`, `dispatch-exec.test.ts`, `async-rewake/registry.test.ts`, and `test/architecture/hook-run-tokens.test.ts` | ✅ | ✅ green |
| 01-01-T2 | 01-01 | 1 | HVAR-01 | T-01-01 | Both variables in a real hook process, in both lanes | cucumber | the whole-runs tables (22 feature files) and the rewake scenario of `features/hook/async.feature` | ✅ | ✅ green |
| 01-01-T1 | 01-01 | 1 | HVAR-02 | T-01-02 | `CLAUDE_EFFORT` equals the stdin level, is absent at `off` and `minimal`, and an inherited value is replaced or removed | unit | quick run of `test/bridges/hooks/hook-env.test.ts` | ✅ | ✅ green |
| 01-10-T1, 01-10-T2 | 01-10 | 2 | HVAR-02, HVAR-03 | T-01-27 | An inherited `CLAUDE_EFFORT` is replaced or removed; an inherited `CLAUDE_CODE_SESSION_ATTENDED` is kept and never set | cucumber | scenarios "A hook command gets the session effort level and keeps an inherited attended flag" and "A hook command under the thinking level minimal gets no effort variable" in `features/hook/process.feature` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `test/domain/components/hooks/handler-types.test.ts` — HTYP-01, HTYP-02
- [x] `test/bridges/hooks/handler-router.test.ts` — HTYP-01
- [x] `test/bridges/hooks/hook-payload.test.ts` — HTYP-01
- [x] Harness: a `{pi pid}` token for the runs step, with its architecture test (`test/architecture/hook-run-tokens.test.ts`)
- [x] Harness: a launch-environment `Given` step for hook scenarios (`features/step_definitions/model.steps.ts`), and a `type` column for a hook that is not a `command`

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-14 by an autonomous run

---

## Validation Audit

| Audit Date | Gaps found | Resolved | Escalated | Run By |
|------------|------------|----------|-----------|--------|
| 2026-12-14 | 0 | 0 | 0 | Orchestrator of an autonomous run; every row's test file exists, and `npm run check` passed on the tree after the review fixes |

One gap stays outside this map, as review finding IN-06 records: no scenario pins that a hook in a pi-subagents child gets the child's own pid in `CLAUDE_PID`. The unit test pins `process.pid`.
