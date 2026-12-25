---
phase: 13-agent-hooks
plan: "01"
subsystem: hooks
tags: [agent, pi-subagents, network-policy, compatibility]
requires:
  - phase: "06"
    provides: Foreground delegation and child identity
  - phase: "12"
    provides: Hook model selection and verdict mapping
provides:
  - Pending agent permissions and verdict rules D-RG13-01 through D-RG13-04
  - Versioned probes and parent accounting evidence
  - Local companion requests for limits and lifecycle support
affects: [13-agent-hooks, HTYP-06, "15"]
tech-stack:
  added: []
  patterns: [Foreground delegation, terminal usage accounting]
key-files:
  created:
    - docs/research/claude-agent-hooks.md
    - .planning/upstream/pi-subagents-delegation-limits.md
    - .planning/upstream/pi-subagents-hook-lifecycle.md
  modified: [.planning/PROJECT.md, AGENTS.md]
key-decisions:
  - "D-RG13-01 permits a trusted foreground check, narrows tools before launch and assigns reported usage to the parent."
  - "D-RG13-02 sets a deadline and tool budget. Neither guarantees hard termination."
  - "D-RG13-03 and D-RG13-04 cover verdicts, failed checks, missing peers and child skips. All decisions await maintainer review."
requirements-completed: [HTYP-06]
actuals:
  tokens: 10595
  tasks: 3
  commits: 4
plan_head_before: b9d7b86a0e4cc71587e0f0aa61b30a4d291bf920
plan_head_after: c7d08d5a736303630eda8493ecc9257d2ba36cd0
duration: 9min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 01: Agent hook policy and evidence Summary

Both copies of NFR-5 now link a matched foreground check to D-RG13-01. The [evidence page](../../../docs/research/claude-agent-hooks.md) covers Claude Code 2.1.348 and 2.1.353, Pi 1.9.1 and pi-subagents 0.89.2. HTYP-06 still needs runtime implementation and verification.

## Task commits

1. `2a56d04b` recorded all four decisions and updated the two network constraints before any executable work.
2. `14cd3579` published the dated observations, installed accounting path and remaining uncertainties.
3. `11752855` linked local requests for [limits](../../upstream/pi-subagents-delegation-limits.md) and [lifecycle support](../../upstream/pi-subagents-hook-lifecycle.md).

## Pending decisions and evidence

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. Keep the protected offline commands and loads offline. Only eligible, trusted live events may use the 12 shared prompt and agent slots. The rule, bounded event data, available transcript path and files the child reads can reach a provider, including files outside the project. The companion can retain artifacts. The child has four read tools and a structured result tool at most. Disable nesting and supervisor contact. Narrow permissions before launch and reject an unconfirmed guard.

C1 measured model aliases with configured defaults. Explicit and virtual routes can change providers. Repeated calls, retries and watchdog decisions can incur charges. The event API returns one aggregate and supplies no automatic parent usage entry. Record a valid terminal report once in the originating live session, even for failures. Plans 13-09 and 13-15 cover the mapping and independent saved-session check.

P1 blocked the result at call 51. P2 observed work after cancellation. In P3 the companion accepted the fourth attempt under a hard budget of two. A 60-second default and a 50-tool budget cannot guarantee 50 assistant turns, immediate termination or a spending limit. Missing usage or invalid completion gives no verdict. An unchecked action can proceed. A valid denial keeps the continuation behavior.

## Verification

Node v26.15.1 ran all three `node --input-type=module -e` plan assertions with exit 0. The policy assertion passed again after the first commit. All assertions and `git diff b9d7b86a..HEAD --check` passed at `c7d08d5a`. All local research and draft links resolved. Marked and Pandoc rendered four three-cell decision rows, each linking to the evidence. The generated constraint matched the project text.

Scoped `SKIP=npm-check pre-commit run --files` checks passed after the fixer normalized dash characters in the research page. The four task commit hooks passed. No staged file triggered `npm run check:commit`. The coordinator owns the combined-tree `npm run check` gate. No new model probes, network calls, package changes or upstream submissions ran.

## Deviations from Plan

[Rule 1 - Bug] The full document rendered the new decisions as a paragraph because a blank line interrupted the older table. `c7d08d5a` added a header only for the new rows. The existing entries stayed unchanged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All five policy and evidence files and this summary exist. All four task commits are ancestors of HEAD. The summary links resolve.
