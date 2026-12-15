---
phase: 261215-cez
plan: "01"
status: complete
subsystem: interactive-tui-harness
tags: [pty, cucumber, resize]
---

# Quick 261215-cez: Interactive TUI review fixes

Resize now reports PTY acknowledgement independently of redraw, picker width is honored on a reused session, and the EOF regression probes the child PID independently.

## Changes

- Added a controlled bridge regression and made the screenshot journey wait for changed focus after resize.
- Resized existing picker sessions to the requested width while preserving their height, and covered fresh and reused sessions with real Pi scenarios.
- Checked the real PTY child exists before EOF and is gone after bridge shutdown.
- Queued large PTY input for nonblocking partial writes while draining output, preserving request order and EOF handling.
- Kept monitoring bridge stdin while input is queued, so EOF terminates a child that does not consume the input.

## Verification

- Node v26.15.0. Both architecture tests passed with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-tui-resize.test.ts test/architecture/pi-tui-pty.test.ts`.
- The resize test failed before the fix with `resize did not acknowledge`. The reused-width scenario failed before its fix with 80 columns instead of 240.
- A temporary bridge copy with EOF termination disabled timed out in the PTY test; the actual bridge was not changed.
- A real PTY child echoed 280,000 bytes while reading. The bounded regression timed out with the original blocking bridge and passed with queued writes.
- A non-reading PTY child with 280,000 queued bytes independently existed before EOF and was gone afterward. The regression timed out before stdin monitoring was fixed and passed afterward.
- The reused-width scenario passed under adapter and builtin profiles. The builtin run used a temporary config with `not @adapter-only` because its normal profile excludes this non-MCP scenario.
- The existing fresh-width and resized-browser scenarios passed under adapter. The latter initially failed on a stale screen and then on incorrect expected descriptions; the scenario now waits for its action screen and compares the observed complete rows.
- `npm run test:tui` passed both themes on retry. Its first run timed out because the expected formatter label was truncated at 80 columns; the assertion now uses the displayed text.
- `npm run check:features` passed. An initial sandboxed Cucumber invocation could not bind the loopback server; the local runs succeeded with elevated sandbox permissions. A first builtin attempt used an absolute config path that Cucumber resolved incorrectly; retry with a temporary repository-local config passed.
- Focused ESLint found two style errors; both were fixed and the focused check passed. Both architecture tests passed again afterward.
- Final `npm run test:tui -- /tmp/pr373-tui-final` passed both themes after the relay fixes (exit 0). Inspected the dark resized browser and light installation screenshots.
- The first combined check was stopped with exit 143 after review found the relay defect; it is not passing evidence.
- The next combined check stopped at two lint findings introduced by the final resize-test cleanup. The callback body and statement spacing were corrected; the subsequent run passed all static checks.
- `NODE_OPTIONS=--max-old-space-size=6144 npm run check` passed on the combined tree with Node v26.15.0 (exit 0): adapter 2,592 scenarios / 32,955 steps; builtin 249 scenarios / 3,450 steps; 402 direct-coverage records. Log: `/tmp/pr373-check-final-2.log`. The exact build diff against `6a25b8bc` is retained at `/tmp/pr373-verified-build.patch` for comparison after commits.
- Pre-commit fixers, linters, `check:commit`, and commit-message hooks passed for both commits: `8ac339c3` (terminal synchronization) and `155c87b9` (PTY relay). Two ordinary commit attempts passed the checks but hit an index-lock conflict in the commit-message hook. Git's explicit-path commit mode succeeded with every hook enabled.
- The build diff at `155c87b9` matches `/tmp/pr373-verified-build.patch` byte for byte (`cmp`, exit 0). Only planning Markdown changes after that verified code commit.

## Review convergence

PR [#373](https://github.com/acolomba/pi-claude-marketplace/pull/373) received two fix rounds: resize/width/EOF assertions, then nonblocking relay and blocked-input EOF handling. The TypeScript style, unit-test, and Cucumber reviews are clean after re-review. Toolkit code, types, comments, tests, and error-handling reviews report no remaining Critical or Important findings.

The final test review also removed stream-chunk and partial-write assumptions from the echo child. An ordered output barrier was left out: resizing before pending application output is processed matches normal terminal behavior, and recording preserves the emulator event order. The reviewer closed the original resize finding under the documented acknowledgment-only contract.

This branch carries a quick task, not a milestone. The milestone query reports no live phase directories and zero phases; STATE remains awaiting the next milestone. Historical milestone records name their own merged PR #353 and are outside this PR's closeout scope. No root HANDOFF files need moving.

## Deviations from Plan

The resized-browser scenario sends Enter and waits for the action screen before reading picker rows: reading the picker immediately after resize can observe an incomplete frame.

Review also found that a large input request could deadlock a child that echoes while reading. The bridge now drains output while sending queued input in partial nonblocking writes.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The scoped files and focused regressions exist; the full combined-tree gate and both code commit hooks passed. CI and Sonar verification of the pushed PR head are the remaining babysit steps.
