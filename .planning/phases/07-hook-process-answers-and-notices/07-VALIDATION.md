---
phase: 07
slug: hook-process-answers-and-notices
status: draft
nyquist_compliant: false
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
