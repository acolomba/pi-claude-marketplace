---
phase: "4"
slug: "secrets-file-and-lifecycle"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-27"
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration), cucumber-js (behavior) |
| **Config file** | `package.json` scripts; the cucumber profiles `adapter` and `builtin` |
| **Quick run command** | `node --test test/<path>.test.ts`; `npx cucumber-js --profile adapter --name '<title>'` |
| **Full suite command** | `npm run check:merge` after a merge; `npm run check` at the end of the phase |
| **Estimated runtime** | 15 to 30 seconds for one feature file |

## Sampling Rate

- **After every task commit:** the paired unit tests and the focused scenarios. The commit hook runs `npm run check:commit`.
- **After every plan wave:** `npm run check:merge`
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 60 seconds for a focused run

## Per-Requirement Verification Map

The task IDs follow from the plans. Each plan writes its scenario first and sees it fail.

| Requirement | Behavior | Test Type | Automated Command |
|-------------|----------|-----------|-------------------|
| OPTST-02 | a saved secret is in the secrets file only, mode 0600, and a hook of the plugin reads it | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature features/hook/options.feature` |
| OPTST-04 | no output, debug line, or written file shows a secret, also when a command fails | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/secrets.feature` |
| OPTCMD-06 | `configure` and `--config` save a sensitive option | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature features/plugin/install-options.feature` |
| OPTLIFE-01 | the last uninstall deletes values and secrets; another installation or an unreadable record keeps them | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/uninstall.feature` |
| OPTLIFE-02 | every other command keeps them | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/secrets.feature` |

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

## Manual-Only Verifications

All phase behaviors have automated verification.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] Feedback latency < 60s for focused runs
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-27. All parts of `npm run check` passed. The unit tests, the integration tests, and the direct coverage ran on `6483f14`. The static checks and the behavioral suite ran on `0b772be`, which adds one feature file and documents only.

## Validation Audit 2026-12-27

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
