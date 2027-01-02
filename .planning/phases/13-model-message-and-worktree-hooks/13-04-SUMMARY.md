---
phase: 13-model-message-and-worktree-hooks
plan: "04"
subsystem: hooks
requirements-completed: [PHEV-06, PHEV-13]
status: complete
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

The maintainer approved independent retirement and native revision handling under D-CPL13-06 and D-CPL13-07. The new mixed-result scenario failed on the previous implementation (seed 763124). The first successful hook ran again and selected the project root. After the fix the child ran in the second hook's directory.

On clean commit `f79785c0d110f4a36ee28189b1cdf756f16e8c68`, the commit checks passed. All five focused worktree scenarios passed (84 steps, seed 86283). Under the same lock `npm run check` exited 0 with 668 direct records, 5,544 adapter scenarios passed and five Windows-only skips (seed 153349), and all 402 builtin scenarios passed (seed 499137). See tmp/retry7-finalfull.log.

MessageDisplay remains skipped and workflow worktrees remain deferred to WFWORKTREE-01. Neither implementation is claimed.
