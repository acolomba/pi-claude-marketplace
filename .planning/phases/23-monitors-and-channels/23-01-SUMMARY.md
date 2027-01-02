---
phase: 23-monitors-and-channels
plan: "01"
subsystem: plugins
requirements-completed: [PKND-03]
---

# Session and skill monitors

Commit 60c94c3e8 reads monitor declarations inline, from explicit files and from the conventional location. A persistent parent session starts enabled monitors once. A skill monitor waits for its staged skill. Pi receives bounded, labeled output on the next turn. Removal, reload and shutdown stop the process tree and discard pending data.

## Verification

The adapter profile of features/monitor/lifecycle.feature failed all six scenarios on ee9513fdc. All six passed with 85 steps on the new implementation. The offline Pi trial also checked that no model request preceded a prompt. The commit hook passed. See 23-VERIFICATION.md for the phase gate.

## Threat Flags

Monitor commands execute with the user's shell privileges. Only enable trusted plugins. Session discovery checks project trust and installation boundaries. Monitor commands receive no plugin option environment variables. Output can influence a model response even though it cannot initiate a turn. The supervised process and bounded queue are covered by the plan.
