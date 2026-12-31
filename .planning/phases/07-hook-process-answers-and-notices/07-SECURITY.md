---
phase: "07"
slug: hook-process-answers-and-notices
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-31"
---

# Phase 7 security review

## Trust boundaries

A plugin supplies executable code, command arguments and untrusted output. Pi supplies inherited variables, plugin options and session data. The dispatcher translates answers into tool decisions, model input and notices. A background child can outlive a turn.

## Threat register

| ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T7-1 | Information disclosure | Child environment | High | Mitigate | hook-credentials.ts filters inherited variables before plugin options. hook-credentials.test.ts and shells.feature check removal and registry URLs. | Closed |
| T7-2 | Tampering | Launch | High | Mitigate | hook-shell.ts wraps shell input as one argument and keeps exec separate. hook-shell.test.ts checks path substitution and the Windows guard. | Closed |
| T7-3 | Denial of service | Child lifetime | High | Mitigate | exec-timer.ts, dispatch-exec.ts and async-rewake/registry.ts enforce foreground and rewake deadlines and bound the post-exit drain. Plain async hooks, including first-line handoffs, can run indefinitely under D-CPL7-06. process.feature and async.feature exercise both paths. | Closed |
| T7-4 | Tampering | Hook decisions | High | Mitigate | hook-output.ts and wire-protocol.ts validate the event and fields before applying answers. on-failure.ts handles failures and the Windows guard. answers.feature covers invalid replies. | Closed |
| T7-5 | Information disclosure | Notices | Medium | Mitigate | hook-labels.ts uses fixed output diagnostics. The wire protocol does not echo malformed payloads. HTTP and MCP retain their own diagnostics. | Closed |

## Accepted risks log

No new risk acceptance. The scrub is optional and does not isolate a plugin from the OS. A plugin still receives its explicitly configured options. Native Windows verification is queued under item 156. Under D-CPL7-05 the maintainer approved matching Claude Code. PowerShell hooks request Bypass only for their own process unless CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY is true. This can allow scripts that a local Windows policy ordinarily restricts. It does not change the stored policy.

## Security audit

The plan identified these boundaries before implementation. The review found two Windows guard defects and two lifetime defects. The corrections and regression tests are recorded in 07-REVIEW.md. All five mitigations are present at level 1.
