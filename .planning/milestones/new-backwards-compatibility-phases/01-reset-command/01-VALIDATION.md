---
phase: "1"
slug: "reset-command"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-05"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration, and architecture tests, plus direct coverage per source-test pair) and `@cucumber/cucumber` (behavioral scenarios under `features/`, run under the `adapter` and `builtin` profiles) |
| **Config file** | `package.json` scripts, `cucumber.json`, `scripts/cucumber.mjs`, `scripts/check-features.mjs`, `scripts/test-coverage-direct.mjs`, `scripts/isolated-pi-home.mjs` (every `node --test` run imports it, so no test reaches the real `~/.pi/agent`) |
| **Quick run command** | The task's own `<verify>` command: `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <pair test>` plus `npm run test:coverage:direct -- <pair test>` for code tasks, or `npm run test:cucumber:profile -- --profile <adapter\|builtin> [--name '<scenario>'] <feature>` for scenario tasks. The commit hook then runs `npm run check:commit`. |
| **Full suite command** | `npm run check` (static checks, unpaired tests, integration tests, both cucumber profiles, all direct coverage) |
| **Estimated runtime** | Quick: under 60 seconds for one test pair, 1 to 3 minutes for one feature file under one profile, about 20 seconds to a few minutes for `npm run check:commit`. Full: several minutes; the gate's timeout is 2,400 seconds. |

---

## Sampling Rate

- **After every task commit:** Run the task's `<verify>` command. The commit hook runs `npm run check:commit` when a staged file is a build input; never `--no-verify`.
- **After every plan wave:** Run `npm run check` on the combined tree (the post-merge gate of wave 1, wave 2, and wave 3). Plan 01-05 Task 2 also runs it, because that task completes the command surface.
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** about 3 minutes for a task's own `<verify>` (one feature file under both profiles is the slowest)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 1 | RST-01, RST-04 | T-01-01 | each D-NBC row carries its license, its upstream evidence, and its reversibility; the NFR-5 text names `reset` beside `apply` | doc gate | `grep -c '^\| \*\*D-NBC-0[1-3] ' .planning/PROJECT.md` (>= 3); `grep 'Network policy (NFR-5)' .planning/PROJECT.md \| grep -o 'reset' \| wc -l` (>= 4) | ✅ (existing file edited) | ⬜ pending |
| 1-01-02 | 01 | 1 | RST-03, RST-07, RST-08 (decision rows) | T-01-01 | D-NBC-05 records validation before the first deletion and `state.json` removed last | doc gate | `grep -c '^\| \*\*D-NBC-0[4-5] ' .planning/PROJECT.md` (>= 2) | ✅ (existing file edited) | ⬜ pending |
| 1-02-01 | 02 | 1 | RST-03 | T-01-04 | the rebuild pass is apply's step code; failed-install row causes keep apply's path redaction | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reconcile/read-pass.test.ts test/orchestrators/reconcile/apply.test.ts`; `npm run test:coverage:direct -- test/orchestrators/reconcile/apply.test.ts && npm run test:coverage:direct -- test/orchestrators/reconcile/read-pass.test.ts` | ✅ | ⬜ pending |
| 1-02-02 | 02 | 1 | RST-03, RST-07 | T-01-02 | a plugin declared `enabled: false` installs disabled, and both config files keep their bytes | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/install-flow-ledger.test.ts && npm run test:coverage:direct -- test/orchestrators/plugin/install-flow-ledger.test.ts` | ✅ | ⬜ pending |
| 1-02-03 | 02 | 1 | RST-03, RST-07 | T-01-02, T-01-03 | the rebuild pass passes no default-enabled stamp and installs what `apply` installs for the same config | unit + direct coverage + architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reconcile/apply.test.ts && npm run test:coverage:direct -- test/orchestrators/reconcile/apply.test.ts`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/disabled-state-classification.test.ts` | ✅ | ⬜ pending |
| 1-03-01 | 03 | 1 | RST-02, RST-04, RST-08 | T-01-05, T-01-07, T-01-09, T-01-10 | the lock is taken first (`retries: 0`); every removal passes `assertPathInside` (NFR-10); `.state-lock`, `git-neutral`, and `data/_shared` keep their bytes; `state.json` goes last; no absolute path in a row cause | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/sweep.test.ts test/orchestrators/reset/sweep-removals.test.ts`; `npm run test:coverage:direct -- test/orchestrators/reset/sweep.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/sweep-removals.test.ts` | created by the task | ⬜ pending |
| 1-03-02 | 03 | 1 | RST-02, RST-08 | T-01-06, T-01-08 | the merged config is validated before the first deletion; only marked agents and recorded workflows go; the user's files keep their bytes | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/sweep.test.ts test/orchestrators/reset/sweep-removals.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/sweep.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/sweep-removals.test.ts` | created by 1-03-01 | ⬜ pending |
| 1-03-03 | 03 | 1 | RST-02, RST-08 | T-01-06, T-01-08 | only marked `mcp-adapter.json` entries go, after the whole document is read and checked; an unparsable document refuses the scope | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/mcp/unstage.test.ts test/orchestrators/reset/sweep.test.ts && npm run test:coverage:direct -- test/bridges/mcp/unstage.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/sweep.test.ts` | ✅ (`unstage.test.ts`); `sweep.test.ts` created by 1-03-01 | ⬜ pending |
| 1-04-01 | 04 | 1 | RST-01, RST-03 | — | one cascade labelled `Reset`, then the `/reload` hint | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/reset.test.ts test/orchestrators/reset/reset.messaging.test.ts`; `npm run test:coverage:direct -- test/orchestrators/reset/reset.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/reset.messaging.test.ts` | created by the task | ⬜ pending |
| 1-04-02 | 04 | 1 | RST-01, RST-07, RST-08 | T-01-11, T-01-12 | a refused project scope does not stop the user scope; every plugin or marketplace removed for good gets one row; the rows and the hint go out before a rebuild throw propagates | unit + direct coverage | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/reset.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/reset.test.ts` | created by 1-04-01 | ⬜ pending |
| 1-04-03 | 04 | 1 | RST-01 | — | a run with no row says `Reset: nothing to change.` once | unit + direct coverage + architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/notification-grammar.test.ts test/orchestrators/reset/reset.test.ts && npm run test:coverage:direct -- test/shared/notification-grammar.test.ts && npm run test:coverage:direct -- test/orchestrators/reset/reset.test.ts`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/wire-schema.test.ts` | ✅ (`notification-grammar.test.ts`); `reset.test.ts` created by 1-04-01 | ⬜ pending |
| 1-05-01 | 05 | 2 | RST-01, RST-03 | T-01-13, T-01-14, T-01-15 | `keepData` reads the catalog flag; `--local`, unknown flags, positionals, and bad scopes are refused before any orchestrator call | cucumber + unit + fallow | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset.feature`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/reset.test.ts test/edge/router.test.ts test/edge/register.test.ts test/edge/flag-catalog.test.ts test/edge/types.test.ts test/edge/completions/provider.test.ts test/index.test.ts test/architecture/flag-catalog-drift.test.ts`; `npx fallow dead-code && npx fallow dupes` | created by the task (`reset.feature`, `test/edge/handlers/plugin/reset.test.ts`) | ⬜ pending |
| 1-05-02 | 05 | 2 | RST-01, RST-03 | T-01-14 | the help names `reset` and `--keep-data`; a usage error changes nothing; both config files keep their bytes | cucumber + full gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature features/plugin/usage-errors.feature features/plugin/reset.feature && npm run check:features`; `npm run check` | ✅ | ⬜ pending |
| 1-06-01 | 06 | 3 | RST-03 | T-01-16 | both config files of the scope keep their bytes after the rebuild | cucumber | `npm run test:cucumber:profile -- --profile adapter --name 'Reset installs a plugin at the version its marketplace offers now' features/plugin/reset.feature` | ✅ (created by 1-05-01) | ⬜ pending |
| 1-06-02 | 06 | 3 | RST-03, RST-07 | T-01-16 | pins, newest commits, dependencies, and the declared enabled state come back with no config write | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset.feature` | ✅ (created by 1-05-01) | ⬜ pending |
| 1-06-03 | 06 | 3 | RST-01, RST-07 | T-01-16 | both scopes, one scope, removed rows, json mode, and the terminal report; an empty run creates no config | cucumber + features gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset.feature && npm run check:features` | ✅ (created by 1-05-01) | ⬜ pending |
| 1-07-01 | 07 | 3 | RST-02 | T-01-17 | the user's agent files, one with the generated prefix and no marker included, keep their bytes | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature` | created by the task | ⬜ pending |
| 1-07-02 | 07 | 3 | RST-02 | T-01-17 | the user's MCP server and saved workflow keep their bytes; only the `plugin_` registrations no record wants are unregistered | cucumber (both profiles) + fallow + features gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature && npm run test:cucumber:profile -- --profile builtin features/plugin/reset-removal.feature`; `npx fallow dupes && npm run check:features` | `reset-removal.feature` created by 1-07-01; `features/step_definitions/plugin/reset.steps.ts` created by the task | ⬜ pending |
| 1-07-03 | 07 | 3 | RST-02, RST-04 | T-01-18 | `data/_shared` is always kept; `--keep-data` keeps the data of undeclared and reinstalled plugins | cucumber (both profiles) + fallow + features gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature && npm run test:cucumber:profile -- --profile builtin features/plugin/reset-removal.feature`; `npx fallow dupes && npm run check:features` | created by 1-07-01 and 1-07-02 | ⬜ pending |
| 1-08-01 | 08 | 3 | RST-08 | T-01-19 | a held lock fails the scope, and every entry under its root keeps its name and bytes | cucumber | `npm run test:cucumber:profile -- --profile adapter --name 'Resetting the project scope while another process holds its state lock fails as lock held' features/plugin/state-lock.feature` | ✅ | ⬜ pending |
| 1-08-02 | 08 | 3 | RST-07, RST-08 | T-01-19 | the user scope's lock, an unreadable state, an unparsable `mcp-adapter.json`, and a missing base config each refuse the scope with nothing changed | cucumber (both profiles) + features gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/state-lock.feature features/plugin/reset-recovery.feature && npm run test:cucumber:profile -- --profile builtin features/plugin/reset-recovery.feature && npm run check:features` | ✅ (`state-lock.feature`); `reset-recovery.feature` created by the task | ⬜ pending |
| 1-08-03 | 08 | 3 | RST-07, RST-08 | T-01-20 | after a failure partway both config files keep their bytes; the next reset completes, and after a rebuild failure an apply also completes; a locked project scope does not stop the user scope | cucumber (both profiles) + features gate | `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-recovery.feature && npm run test:cucumber:profile -- --profile builtin features/plugin/reset-recovery.feature && npm run check:features` | created by 1-08-02 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements. `node:test`, the direct-coverage runner, `scripts/isolated-pi-home.mjs`, and the cucumber harness with both profiles already exist. Each new test file (`test/orchestrators/reset/*.test.ts`, `test/edge/handlers/plugin/reset.test.ts`, `features/plugin/reset.feature`, `features/plugin/reset-removal.feature`, `features/plugin/reset-recovery.feature`, `features/step_definitions/plugin/reset.steps.ts`) is created by the task that first needs it, test first, so no Wave 0 is needed.

Every test that touches the user scope (`locationsFor("user")`, `getAgentDir`, state-io) runs under `withHermeticHome` or a temporary `PI_CODING_AGENT_DIR`, and never reads or writes the real `~/.pi/agent`.

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references (none are missing; each new test file is created by its task)
- [x] No watch-mode flags
- [x] Feedback latency < 180s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
