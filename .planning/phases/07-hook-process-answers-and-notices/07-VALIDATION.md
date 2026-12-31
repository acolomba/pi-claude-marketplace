---
phase: 07
slug: hook-process-answers-and-notices
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-30
---

# Validation strategy

Run the paired tests with `npm run test:coverage:direct -- <source>`. The commit gate repeats direct coverage of all staged pairs. Exercise hook scenarios with `npm run test:cucumber:profile -- --profile adapter features/hook/` and the builtin profile for MCP. The final gates are `npm run check:merge` and `npm run test:cucumber`.

| Requirement | Paired boundary | Scenario files under features/hook |
| --- | --- | --- |
| PHRN-08, PENF-03 | hook-shell, hook-credentials, spawn-helpers | shells.feature |
| PHIO-07 | hook-output, wire-protocol, dispatch-exec, registry | answers.feature, async.feature, http-answers.feature |
| PHRN-07 | timeout, runtime, exec-timer, dispatch-exec | session-end.feature, process.feature, prompt-and-stop.feature |
| PHIO-09 | dispatch, settle, hook-labels, notification-grammar, notification-json | messages.feature, process.feature, session-end.feature, prompt-and-stop.feature |

Windows ledger item 156 tracks the native Windows runs with and without Git Bash.

## Sign-off

All four tasks and all five requirements have passing automated coverage at 1dfe09986. The full adapter and builtin profiles passed. The five native Windows cases are manual follow-up under item 156, as the roadmap directs. The paired launch tests and the Unix PowerShell stand-in ran on Linux.

## Validation Audit 2026-12-31

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

PowerShell 7.7.1 passed 18 live checks and four temporary Pi scenarios on Linux. On Windows also compare the default process bypass with the opt-out under a restrictive local policy.
