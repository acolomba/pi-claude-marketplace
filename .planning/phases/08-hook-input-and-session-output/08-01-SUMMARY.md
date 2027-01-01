---
phase: 08-hook-input-and-session-output
plan: "01"
subsystem: hooks
tags: [hooks, session, transcript, compaction]
requires: [07-hook-process-answers-and-notices]
provides:
  - Session facts and event fields for installed hooks
  - TUI status, title changes, headless input, resource discovery and compaction instructions
affects: [09, 10, 12, 13]
requirements-completed: [PHIO-01, PHIO-02, PHIO-03, PHIO-04, PHIO-06, PHIO-10, PHIO-11]
status: complete
---

# Hook input and session output

## Implementation and checks

- 6abf95307 adds prompt and session state, translated snapshots, event payloads and session effects. It includes direct tests, behavioral scenarios and fixes for the review findings. See 08-REVIEW.md.
- a040192e6 checks the translated snapshot and background launch IDs in the real Pi fixtures. The 26 failures in the first adapter run passed on rerun. Eleven applicable cases also passed under built-in MCP.
- e83f8f81a shares a pending snapshot between parallel declarations. The two ordering cases passed three seeds.
- 89101a31e queues a scripted test launch behind a late child completion. The D-CPL-08 integration case passed twice on its own.
- e3c3b1c3e shares the pending snapshot across edits from one Pi call without changing their individual hook IDs. The three ordering cases each passed with seeds 169889, 103517 and 382144.
- f64509223 adds terminal notifications and configured MCP origins. All 20 focused scenarios passed.
- c0c101c39 keeps unsaved sessions off disk and separates print startup from interactive input. All 102 focused scenarios passed.
- ea0707dac records the accepted Bash limits and startup behavior. The full run caught two stale child-session assertions. Commit db08b86e0 requires the absence of the scratchpad for in-memory children.
- cf948fe6b asserts user provenance in both hooks on a built-in server. The focused scenario passed with seed 628824.

The full check passed at cf948fe6b8614f9fe8cd658085e6673ed85cf2e9. See 08-VALIDATION.md. All commits used the normal hooks.

## Decisions

The maintainer approved the pi-tui writer for PHIO-06 under D-CPL8-04 and unique user and trusted project MCP attribution under D-CPL8-05. Unsaved sessions omit the workspace under D-CPL8-01. The maintainer chose Claude Code startup behavior under D-CPL8-02. The maintainer approved the local Bash limits under D-CPL8-03.

## Threat Flags

The startup message can run tools and incur charges on a headless prompt. Session scratch files can outlive a crash. Bash previews can expose file contents to matching hooks in a trusted project. See 08-SECURITY.md.
