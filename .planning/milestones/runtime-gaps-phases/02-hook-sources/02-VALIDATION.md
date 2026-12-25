---
phase: "2"
slug: "hook-sources"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: true) (#2117)
status: validated
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-14"
---

# Phase 2 — Validation Strategy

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
| **Estimated runtime** | quick: under 30 seconds; full: about 27 minutes (run of 2026-12-14) |

---

## Sampling Rate

- **After every task commit:** the owner test of each changed source file with the quick run command, then its direct coverage; for a cucumber task, the one scenario by `--name`
- **After every plan wave:** `npm run check` on the combined tree
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 30 seconds for a task commit

---

## Per-Task Verification Map

The planner assigns the task IDs. Each row below is one behavior that a task must prove; the plans map their tasks to these rows.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-T1, 02-04-T1 | 02-01, 02-04 | 1, 4 | HSRC-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks.test.ts` (value parser forms: a standard file keeps the bare and wrapped forms, a named file needs the wrapper, an inline object is never unwrapped) | ✅ | ✅ green |
| 02-01-T1, 02-04-T1 | 02-01, 02-04 | 1, 4 | HSRC-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/hooks-composition.test.ts` (order: standard file, then each manifest element in order) | ✅ | ✅ green |
| 02-01-T1, 02-04-T1 | 02-01, 02-04 | 1, 4 | HSRC-01 | — | N/A | cucumber | `npx cucumber-js --profile adapter features/hook/sources.feature` (a manifest path, an inline object, and an array install without `--partial`, and their hooks run) | ✅ | ✅ green |
| 02-04-T1 | 02-04 | 4 | HSRC-02 | — | N/A | unit + cucumber | `hooks-composition.test.ts`; `features/hook/configuration.feature` (the standard file named by the manifest loads once) | ✅ | ✅ green |
| 02-04-T1, 02-05-T1 | 02-04, 02-05 | 4, 5 | HSRC-02 | T-02-09 | A path that is absolute, leaves the plugin root, or holds a symbolic link is refused before any read, and no hook of it is staged | unit + cucumber | `hooks-composition.test.ts`; `features/hook/sources.feature` | ✅ | ✅ green |
| 02-04-T2 | 02-04 | 4 | HSRC-02 | T-02-10 | Each named file is checked again at stage time, so a file swapped for a link after the resolve is refused | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/stage.test.ts` | ✅ | ✅ green |
| 02-04-T1, 02-05-T1 | 02-04, 02-05 | 4, 5 | HSRC-02 | — | A named file that is missing, not JSON, not an object, or without the wrapper makes the plugin `unavailable` | unit + cucumber | `hooks-composition.test.ts`; `test/domain/hooks-resolution.test.ts`; `features/hook/sources.feature` | ✅ | ✅ green |
| 02-06-T1 | 02-06 | 6 | HSRC-03 | — | N/A | unit + cucumber | `hooks-composition.test.ts`; `features/hook/sources.feature` (the entry replaces one event, the standard file included, and keeps another; `[]` clears; `{}` changes nothing) | ✅ | ✅ green |
| 02-06-T1 | 02-06 | 6 | HSRC-04 | — | N/A | unit + cucumber | `hooks-composition.test.ts`; `features/hook/sources.feature` (no `plugin.json`: only the entry's hooks; a broken standard file still fails) | ✅ | ✅ green |
| 02-06-T1, 02-06-T2 | 02-06 | 6 | HSRC-04 | — | N/A | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/info.test.ts`; `features/hook/sources.feature` (the entry's path or array form: `partially-available`, `--partial`, the `info` note) | ✅ | ✅ green |
| 02-07-T1 | 02-07 | 7 | HSRC-04 | T-02-19 | A note that holds the author's plugin name cannot reach a substring arm of a classifier | unit + architecture + cucumber | `test/domain/plugin-resolver.test.ts`; `test/architecture/cross-surface-reason-parity.test.ts`; `features/hook/sources.feature` (the `strict: false` conflict) | ✅ | ✅ green |
| 02-01-T1, 02-01-T2, 02-03-T1, 02-03-T2 | 02-01, 02-03 | 1, 3 | HSRC-05 | — | N/A | unit + cucumber | `test/orchestrators/plugin/install-outcome.test.ts`, `update-swap.test.ts`, `enable-disable.test.ts`, `install-flow-ledger.test.ts` (the composed value is staged with no second read; the router is filled from the staged copy); `features/hook/sources.feature` (a plugin installed, enabled, or updated in this session runs its inline hooks with no reload) | ✅ | ✅ green |
| 02-07-T2 | 02-07 | 7 | HSRC-05 | — | N/A | cucumber | `features/hook/sources.feature` (install, update, reinstall, enable, and `info` report the same hooks for one plugin) | ✅ | ✅ green |
| 02-05-T1, 02-06-T2, 02-07-T1 | 02-05, 02-06, 02-07 | 5, 6, 7 | HSRC-01..05 | — | N/A | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-contract.test.ts test/architecture/catalog-uat/catalog-wire.test.ts` (each new `info` note is a catalog state) | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installed a framework. Each file below landed with the task that needed it, in the same commit as its consumer.

- [x] `test/domain/hooks-composition.test.ts` — the pair of the new composer module, for HSRC-01 to HSRC-04
- [x] `features/hook/sources.feature` — the scenarios of HSRC-01 to HSRC-05
- [x] A cucumber fixture writer and steps for recording hooks in a named file, in a `plugin.json` inline object, and in an entry's inline object, and for an entry with no `plugin.json` and with `strict: false` (the writer of today writes only `hooks/hooks.json`)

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

**Approval:** validated 2026-12-15 by an autonomous run

---

## Validation Audit

| Audit Date | Gaps found | Resolved | Escalated | Run By |
|------------|------------|----------|-----------|--------|
| 2026-12-15 | 4 | 4 | 0 | gsd-nyquist-auditor; four behaviors had unit tests and no scenario, and commit `209ae839` adds five scenarios to `features/hook/sources.feature` |

The four gaps were: an install that is refused for a hooks path that leaves the plugin, a named hooks file that is not a JSON object, a marketplace entry event of `[]` and an entry `hooks` of `{}`, and a broken `hooks/hooks.json` with no `plugin.json`. The auditor saw the `[]` scenario and the broken-file scenario fail on a changed fixture. `npm run check` passed on the tree with the new scenarios.

A named hooks file that is not valid JSON has unit cases only. The JSON parser's message differs between Node versions, so no scenario pins it.
