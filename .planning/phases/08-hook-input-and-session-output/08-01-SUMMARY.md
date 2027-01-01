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
requirements-completed: [PHIO-01, PHIO-03, PHIO-10]
status: awaiting_review
---

# Hook input and session output

## Implementation and checks

- 6abf95307 adds prompt and session state, translated snapshots, event payloads and session effects. It includes direct tests, behavioral scenarios and fixes for the review findings. See 08-REVIEW.md.
- a040192e6 checks the translated snapshot and background launch IDs in the real Pi fixtures. The 26 failures in the first adapter run passed on rerun. Eleven applicable cases also passed under built-in MCP.
- e83f8f81a shares a pending snapshot between parallel declarations. The two ordering cases passed three seeds.
- 89101a31e queues a scripted test launch behind a late child completion. The D-CPL-08 integration case passed twice on its own.
- e3c3b1c3e shares the pending snapshot across edits from one Pi call without changing their individual hook IDs. The three ordering cases each passed with seeds 169889, 103517 and 382144.

The full check passed at e3c3b1c3e036c8b8b8fd8ab9b04df1f511876dab. See 08-VALIDATION.md. All commits used the normal hooks.

## Decisions still open

PHIO-06 supports a single window title through Pi. The wider sequence writer awaits the roadmap decision. PHIO-02 keeps D-PG6-07 for non-plugin MCP servers. The Bash report limits, the private transcript and the extra model turn remain proposals under D-CPL8-01 through D-CPL8-03. The ledger keeps those limits under PHIO-02, PHIO-11 and PHIO-04 pending review. No approval is inferred from passing tests.

## Threat Flags

The startup message can run tools and incur charges on a headless prompt. Session scratch files can outlive a crash. Bash previews can expose file contents to matching hooks in a trusted project. See 08-SECURITY.md.
