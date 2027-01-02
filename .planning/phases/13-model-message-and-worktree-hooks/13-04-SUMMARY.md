---
phase: 13-model-message-and-worktree-hooks
plan: "04"
subsystem: hooks
requirements-completed: [PHEV-06, PHEV-13]
status: verified_pending_review
---

# Active skill coverage and integration

Merge 60bb90b1 brought in Phase 12 at ac13e4816. Reconciled the registrations for Phases 9, 10, 12 and 13, keeping 23 admitted events and both tool preflights. Refreshed the installed dependencies and verified unpdf 3.1.1. ConfigChange and TaskCreated now serve as unsupported events in older fixtures.

All eight new events reach active skills. See 13-VALIDATION.md for the test map. Command deadlines for Interrupt and PreModelSwitch now have process-level assertions. A failed confirmation or invalid directory used to consume a skill guard even when the action failed. The scenarios exercise the next attempt. Background commands can observe a worktree request without providing a path, including commands that opt in on stdout.

## Verification

Marbles, features/gaps17, Node 24.15.0 with an 8192 MiB heap. Every Cucumber invocation, commit check and full check used the exclusive shared full-cucumber.lock.

- Merge commit hooks and combined check passed, including 668 direct records. All 137 focused adapter scenarios passed with 1,918 steps, seed 401299.
- A model retry failed before the fix. Both retry scenarios passed after correction. The seven focused feature files passed with 83 scenarios and 1,221 steps, seed 112480.
- Fallow flagged a private options type on the first commit attempt. Inlining the signature fixed it. The audit against origin/main and the commit hook passed.
- On clean commit `a236bf97da37f14a37e755394409160da794d961`, `npm run check` exited 0. The combined check includes static, unpaired, integration and direct coverage gates (668 records). Adapter seed 271669 passed 5,544 scenarios with five Windows-only skips. Builtin seed 622683 passed 402 scenarios. See tmp/phase13-full.log on Marbles.

## Threat Flags

Review found stale machine placement, ignored base revisions and dynamic background commands treated as failed creators. Regression tests reproduced each problem. The follow-up review found CR-01 through CR-03 addressed. See 13-SECURITY.md. No new host settings writer, write root or network permission.

## Review boundary

Group retry and handling explicit base revisions are pending maintainer review. The earlier D-CPL13-01 through D-CPL13-05 decisions still apply. MessageDisplay remains skipped and workflow worktrees remain deferred to WFWORKTREE-01. Neither implementation is claimed.
