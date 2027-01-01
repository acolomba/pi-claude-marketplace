---
phase: 09
slug: stop-batch-and-permission-hooks
status: passed
nyquist_compliant: true
wave_0_complete: true
---
# Validation

The serialized `npm run check` exited 0 at clean commit 8a813b35936a0ba8b34199be337bbe2c7b9ff9bc on Linux with Node v26.15.1. This includes the merge gate, integration tests, 647 direct coverage records and both Cucumber profiles. The local log is tmp/check9.log.

| Profile | Seed | Passed | Skipped | Failed | Steps passed |
| --- | --- | --- | --- | --- | --- |
| adapter | 397435 | 5487 | 5 | 0 | 81778 |
| builtin | 881945 | 401 | 0 | 0 | 5967 |

Both profiles passed all 32 hooks. The focused tests cover post-tool and batch verdicts, argument replacement, cancellation, terminal delays, headless defer, child settlement and both MCP backends. The MCP question scenario uses the built-in backend. The adapter retains its own approval policy.
