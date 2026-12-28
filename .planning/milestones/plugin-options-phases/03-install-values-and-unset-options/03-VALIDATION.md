---
phase: "3"
slug: "install-values-and-unset-options"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 3 — Validation Strategy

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
| OPTREQ-01 | a plugin with an unset required option installs without `--partial`; an old record reads as fully installed | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/options.feature` |
| OPTREQ-02 | the line with the two counts, in text and in JSON | cucumber, unit | the same file |
| OPTREQ-03 | a refused hook, server, skill, and command, which work after `configure` and `/reload` | cucumber, both profiles | `npm run test:cucumber:profile -- --profile adapter features/plugin/options.feature features/hook/options.feature features/skill/options.feature features/slash-command/options.feature`, and the servers with `--profile builtin` too |
| OPTCMD-01, OPTCMD-02 | `--config` saves, refuses, and never repeats a value | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/plugin/install-options.feature` |
| OPTCMD-04 | the list | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature` |
| OPTCMD-05 | `info` and completion | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/options.feature features/plugin/command-completion.feature` |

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

**Approval:** validated 2026-12-27: `npm run check` passed on `72b2b70`

## Validation Audit 2026-12-27

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
