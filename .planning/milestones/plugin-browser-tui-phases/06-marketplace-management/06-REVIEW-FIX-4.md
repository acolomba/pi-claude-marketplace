---
phase: 06-marketplace-management
fixed_at: 2026-12-28T21:19:15Z
review_path: .planning/phases/06-marketplace-management/06-REVIEW-4.md
iteration: 4
findings_in_scope: 1
fixed: 1
skipped: 0
status: all_fixed
---

# Phase 6 code review fixes

The fourth [review](06-REVIEW-4.md) found one blocker. This pass fixed it and skipped no findings.

## Fixed Issues

### CR-21: Messages offers a command that writes User Base after browser Bootstrap skipped it

**Commit:** c641b94f8

**Status:** fixed: requires human verification

**Files modified:** `features/plugin/tui/bootstrap.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-compare.mjs`, `scripts/tui-case-proof.mjs`, `scripts/tui-browser-evidence.json`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `test/edge/browser/market-outcome.test.ts`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts`, `test/edge/browser/shown-command.test.ts`, `.planning/phases/06-marketplace-management/06-CASES.md`

Bootstrap now records when it skipped the official marketplace. The Messages list and detail both say `Bootstrap skipped it. Typed Bootstrap targets User Base.` in place of the slash command. A new installation still shows the command. The stored selection, Retry checks and typed Bootstrap behavior stay the same.

## Verification

I ran the checks in the isolated review worktree on Node v26.15.1 with `TMPDIR=/var/tmp/pbt`.

- Before the fix, both live confirmations showed `/claude:plugin bootstrap` in Messages. Both failed at step 19. The three browser test files had four failing assertions.
- The two live scenarios passed after the fix. Injecting the old command made each fail at step 19 again. All 23 steps in each clean proof passed. The two ledger entries match the reports under `/var/tmp/pbt/cr21/proof/`.
- The adapter run covered the Bootstrap, Retry, Browse and Messages browser features and typed Bootstrap. All 90 scenarios and 1,780 steps passed.
- All 2,300 focused unit tests passed, including the typed User Local and Project controls and the late Project write under the User lock. Type checking passed. `npm run test:modules` passed across 545 test files. One test process warned that it had disabled TLS certificate verification. I restored the isolated checkout's temporary GSD commit timeout after the commit. The commit hook passed static checks and direct coverage of all three changed pairs.
- The prototype passed 277 checks. Four comparison runs matched all 48 steps at 120×40 and 60×20 under `/var/tmp/pbt/pi-tui-compare-7qzutb/`. Only the live Pi scenarios exercise the second writer. Both terminal smoke tests, 39 comparison self-tests and six audit tests passed. The ledger audit matched 490 adapter and 23 builtin proofs.
- The orchestrator runs the full matrix, both full fault and clean streams, and the phase check in the feature checkout.

## Decisions to revisit

I used the same explanation for every skipped Bootstrap, including an existing User Base record. Distinguishing an existing Base record from a Project or Local record would require carrying the matched scope and configuration through the locked result. The current message describes the typed target without promising a write.
