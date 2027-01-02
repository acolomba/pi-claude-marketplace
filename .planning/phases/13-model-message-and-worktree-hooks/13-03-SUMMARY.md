---
phase: 13-model-message-and-worktree-hooks
plan: "03"
subsystem: hooks
requirements-completed: []
status: complete
---

# Session model decisions

Commit `0d1e3880f6861cf4c95750d9baf89b1d298644ce` registers PreModelSwitch on Pi's existing selection event. Matching hooks can refuse a change or ask for confirmation. The extension reports a refusal, calls Pi to restore the session model and suppresses the nested selection. The run settings listener ignores a reversed choice. See D-CPL13-01 for the approved saved-default exception.

## Verification

Marbles, features/gaps17, Node 24.15.0, 8192 MiB Node heap. Every Cucumber run and the commit and combined checks used the exclusive full-cucumber.lock.

- The matching scenario before enrollment failed at install with unsupported hooks (seed 629721). After enrollment, the adapter profile passed all 82 model-switch and configuration scenarios (seed 863786).
- The real Pi SDK with the bridge handler passed seven offline actions. See 13-MODEL-TRIAL.md. The terminal and RPC scenarios verified confirmation, refusal, the previous model on the next request, the payload, and no extra hook invocation.
- The real timeout regression first failed in ended-result. Direct coverage then passed. Review found two other problems with superseded selections. The second review found no outstanding blocker. An extra local run held the first and second executor answers behind separate promises and released them in both orders. All six cases passed, including a newer acceptance and a session change.
- The commit hooks passed. On the clean commit, `npm run check:merge` exited 0 with 647 direct coverage records. The subsequent adapter profile ran model-switch, configuration, run-model, run-effort and worktree-create under the same lock. All 135 scenarios and 1,787 steps passed, exit 0, seed 25124.

## Threat Flags

A refused selection could have survived a skill's return or been restored after another refusal. The listener checks the active model, and the decision handler retains the last settled selection for overlapping requests in one session. An executor timeout now refuses the switch. Pi checks credentials asynchronously and exposes no atomic conditional switch. The extension writes no Pi settings.

## Remaining work

PHEV-06 stays open for the shared Interrupt timeout row and the explicit-save exception. A successful reversal does not remove history. Review of MessageDisplay and workflow launches remains pending. Final skill-event coverage needs Phases 9, 10 and 12 together, including the Phase 12 skill implementation. The full end-of-phase check and final verification have not run.
