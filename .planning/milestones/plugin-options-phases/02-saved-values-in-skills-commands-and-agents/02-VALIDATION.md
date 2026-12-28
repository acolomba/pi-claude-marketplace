---
phase: "2"
slug: "saved-values-in-skills-commands-and-agents"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 2 — Validation Strategy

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
| OPTUSE-02 | a typed skill, a skill that the model reads, and a sensitive option | cucumber | `npm run test:cucumber:profile -- --profile adapter features/skill/options.feature features/skill/model-reads.feature` |
| OPTUSE-02 | a typed command and `run_plugin_command` | cucumber | `npm run test:cucumber:profile -- --profile adapter features/slash-command/options.feature features/slash-command/model-runs.feature` |
| OPTUSE-02 | an agent and a preloaded skill | cucumber | `npm run test:cucumber:profile -- --profile adapter features/agent/options.feature` |
| OPTUSE-03 | the example value on each start, and the marker file is absent | cucumber | the features above, and `features/skill/fork.feature features/slash-command/fork.feature features/slash-command/fork-background.feature` |
| OPTUSE-03 | a value in the author's own shell command, and the three refused forms | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/skill/options.feature` |
| OPTUSE-05 | a changed value and one `/reload`, for all five kinds | cucumber, both profiles | `npm run test:cucumber:profile -- --profile adapter features/plugin/options.feature`, and the same with `--profile builtin` |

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

**Approval:** validated 2026-12-26: `npm run check` passed on `d50013b`

## Validation Audit 2026-12-26

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
