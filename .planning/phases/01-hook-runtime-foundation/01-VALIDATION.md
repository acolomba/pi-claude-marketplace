---
phase: "1"
slug: "hook-runtime-foundation"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

The planner assigns the task IDs. Each row below is a behavior that some task must verify.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | HTYP-01 | — | The (event, type) table is pinned whole; each cell and an unknown type classify as specified | unit | quick run of `test/domain/components/hooks/handler-types.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | The partition gives the three lists (runs, not yet, mismatch) | unit | quick run of `test/domain/components/hooks/partition.test.ts` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | A known type that lacks a required field makes the hooks file malformed | unit | quick run of the hook schema tests | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | A plugin with only mismatched hooks is installable without `--partial` | unit | quick run of `test/domain/hooks-resolution.test.ts` and `test/domain/plugin-resolver.test.ts` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | The router sends `command` to the command executor and runs nothing else | unit | quick run of `test/bridges/hooks/handler-router.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | One payload builder; the payload of each event is unchanged in both lanes | unit | quick run of `test/bridges/hooks/hook-payload.test.ts` and `test/bridges/hooks/async-rewake/registry.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | The reason closed set and the output catalog hold `{hook type mismatch}` | architecture | quick run of `test/architecture/notify-closed-set-locks.test.ts`, `compat-01-no-expansion.test.ts`, and the catalog contract test | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-01 | — | Install row with `{hook type mismatch}` and the `info` line for a `prompt` hook on `SessionStart`, with no `--partial` | cucumber | one scenario by `--name` in `features/hook/configuration.feature` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-02 | — | Declared timeout first, then the event default, then the type default | unit | quick run of `test/bridges/hooks/timeout.test.ts` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HTYP-02 | — | A `command` hook ends at its timeout (regression guard) | cucumber | the timeout row of `features/hook/failures.feature` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HVAR-01 | T-1 | `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in both lanes, never on `process.env` | unit | quick run of `test/bridges/hooks/hook-env.test.ts`, `dispatch-exec.test.ts`, `async-rewake/registry.test.ts`, and `test/architecture/hooks-async-rewake.test.ts` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HVAR-01 | — | Both variables in a real hook process, in both lanes | cucumber | the whole-runs tables and the rewake scenario of `features/hook/async.feature` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HVAR-02 | T-1 | `CLAUDE_EFFORT` equals the stdin level, is absent at `off` and `minimal`, and an inherited value is replaced or removed | unit | quick run of `test/bridges/hooks/hook-env.test.ts` | ✅ | ⬜ pending |
| TBD | TBD | TBD | HVAR-02, HVAR-03 | T-1 | An inherited `CLAUDE_EFFORT` is removed; an inherited `CLAUDE_CODE_SESSION_ATTENDED` is kept and never set | cucumber | a new scenario with a launch-environment step | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `test/domain/components/hooks/handler-types.test.ts` — HTYP-01, HTYP-02
- [ ] `test/bridges/hooks/handler-router.test.ts` — HTYP-01
- [ ] `test/bridges/hooks/hook-payload.test.ts` — HTYP-01
- [ ] Harness: a `{pi pid}` token for the runs step, with its architecture test
- [ ] Harness: a launch-environment `Given` step for hook scenarios, and a hook file form for a handler that is not a `command`

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
