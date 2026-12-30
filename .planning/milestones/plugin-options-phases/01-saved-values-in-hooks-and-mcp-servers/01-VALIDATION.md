---
phase: "1"
slug: "saved-values-in-hooks-and-mcp-servers"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 1 — Validation Strategy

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

Each plan wrote its scenario first and saw it fail. Status of each row at `77b4119`: covered, green in the complete check.

| Requirement | Behavior | Test Type | Automated Command |
|-------------|----------|-----------|-------------------|
| OPTST-01 | a value survives `/reload` and a restart | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature` |
| OPTST-03 | values in project files change nothing | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/options.feature` |
| OPTST-05 | the parts that name a refused option do not run, and the file is unchanged | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/options.feature features/mcp-server/saved-options.feature` |
| OPTUSE-01 | a hook reads the saved value, over the default | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/options.feature` |
| OPTUSE-04 | a server gets the saved value | cucumber, both profiles | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/saved-options.feature`, and the same with `--profile builtin` |
| OPTCMD-03 | `configure` saves valid pairs, and a refusal saves nothing | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/configure.feature` |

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

**Approval:** validated 2026-12-26

## Validation Audit 2026-12-26

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
