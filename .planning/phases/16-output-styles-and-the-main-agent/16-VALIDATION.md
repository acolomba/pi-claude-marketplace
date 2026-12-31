---
phase: 16
status: validated
nyquist_compliant: true
wave_0_complete: true
---

# Validation

Each plan has one task in wave 1. All three use the paired unit runner and the real Pi harness. No missing test infrastructure or manual-only check remains.

| Task | Requirement | Automated evidence | Result |
| --- | --- | --- | --- |
| 16-01-01 | PKND-01 | Style discovery, preference and prompt pairs. features/plugin/output-styles.feature checks list, choose, keep and clear | Pass |
| 16-01-01 | PKND-02 | Forced install notice, replacement and disable in the same feature | Pass |
| 16-02-01 | PAGT-07 | features/agent/main-session.feature checks both ignored settings sources. features/agent/invocation.feature exercises delegated agents. features/mcp-server/agent-grants.feature runs in both profiles | Pass |
| 16-03-01 | PSKL-07 | Listing pairs and features/skill/listing-budget.feature cover the cap, overrides, context, invocation order and retained paths | Pass |

The implementation and follow-up commits passed their hooks. The full check ran on the combined inputs. See [acceptance evidence](16-UAT.md) for command, revision and results. The first queued behavioral runs executed after implementation. Unit regressions for permission handling and typed model changes also ran against the failing code.
