---
phase: 14-mcp-tool-hooks
plan: "16"
subsystem: docs
tags: [mcp_tool, research, parity, competitive-analysis]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The conformance run (14-11), the 23 strict answers (14-13), the switch away from the adapter (14-14)
provides:
  - Four dated corrections of the research page on MCP tool hooks
  - HOOK-20 closed in the parity research and in both PRD rows
  - PC-01 to PC-04 closed in the comparison with pi-code
affects: [14-mcp-tool-hooks, HTYP-07, 17-close]
tech-stack:
  added: []
  patterns: [A correction stands beside the finding with its own date]
key-files:
  created: []
  modified:
    - docs/research/claude-mcp-tool-hooks.md
    - docs/research/claude-hook-handler-types.md
    - docs/research/claude-hook-config-syntax.md
    - docs/research/parity-gaps/hooks.md
    - docs/prd/parity-gaps-prd.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - docs/competitive-analysis/one-code-extension.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 9022
  tasks: 2
  commits: 2
plan_head_before: 61e5bca10d151f781db21e2abe4a9bc5a705cf87
plan_head_after: 42e11512d6d7c03c3e8517d00371c0c2d7f7faaf
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 16: Research pages and comparisons for MCP tool hooks Summary

The research pages, the PRD and the comparisons now say that `http`, `prompt`, `agent` and `mcp_tool` hooks run here, and through what. The research page on MCP tool hooks has four corrections, and it holds the results of the temporary runs.

## Task commits

1. `1c7909cf` docs(hooks): correct the research on MCP tool hooks
2. `42e11512` docs: count every hook handler type as supported in the comparisons

## The conformance comparison

The conformance run of 14-11 changed `docs/research/claude-mcp-tool-hooks.md` in one point: the notice for 60,000 characters is now "a short notice", with no count. No other answer differed from the page.

## Changed lines

`docs/research/claude-mcp-tool-hooks.md`:

- The row `bad-onfail`, and a new section on an unknown `onFailure` word with the table of values.
- The text about the reason in the debug log, and a new section on a wrong entry by event, with the two outcomes, the 32 other events and the table of faults.
- The row for 60,000 characters, with the date and the reason of the correction.
- A new section with the 23 strict answers on `PreToolUse` and `PostToolUse`.
- A paragraph under the decisions: after a user removes pi-mcp-adapter, no MCP implementation runs until the user turns Pi's built-in MCP on again.
- One item of "Not verified", which the new runs answered. The open part of the `onFailure` runs took its place.

`docs/research/claude-hook-handler-types.md`: the first two of the three results, the paragraph on `SessionStart`, the field `onFailure`, and the dedupe key of `mcp_tool`.

`docs/research/claude-hook-config-syntax.md`: a dated paragraph below the table of handler types.

`docs/research/parity-gaps/hooks.md`: the row U47 of the current behavior, and the status of HOOK-20.

`docs/prd/parity-gaps-prd.md`: both rows of HOOK-20, and the sentence on handler types in "State of parity".

`docs/competitive-analysis/README.md`: the sentences on pi-code and on the recurring gaps, the two list items on handler types, and the two items on Claude Code's features.

`docs/competitive-analysis/pi-code.md`: the areas where pi-code covers more, item 01, the rows and notes PC-01 to PC-04, and the sentence on when to use pi-code.

`docs/competitive-analysis/pi-code-areas.md`: four rows of the handler types, the sentence on PC-04, and two rows on `http` hooks in the area on safety.

`docs/competitive-analysis/anthara-pi-claude.md`: the summary sentence and the row on handlers.

`docs/competitive-analysis/one-code-extension.md`: the row "Hook handler types".

The formatter aligned the tables again, so their other rows differ in spaces only.

## Verification

Node v26.15.1.

| Check | Exit code |
| --- | --- |
| Task 1: the plan's command | 0, and 0 again after the commit |
| Task 2: the plan's command | 0 |
| `git diff --check`, part of both | 0 |
| `SKIP=npm-check pre-commit run --files …`, second pass for each task | 0 |
| A search for local paths in the pages of Task 1 | no match |

The dedupe key in the page was compared with `hookDedupeKey` and `mcpToolInputKey`. It has the same parts: the source, the type, the server, the tool, the JSON text of `input` or one text for a too deep one, and `if`.

Each value from the runs was compared with their output: the debug logs of the runs `A-*` and `A2-*`, the runs on `onFailure`, and the 46 strict answers. They agree with the probe page and with the summary of 14-13.

No file of this plan is a build input, so the hook skipped `npm run check:commit`, and `npm run check` was not run here.

## Deviations from Plan

1. **More lines about this project were stale.** The row U47 and the sentence in "State of parity" said that only `command` runs. Two rows of the safety area in `pi-code-areas.md` said that this project has no `http` hooks. They are in files of the plan, so they were corrected too.
2. **The second result has a new name.** `claude-hook-handler-types.md` called it "Not yet". It is "Unsupported" now, because no work on the two cases that are left is planned.
3. **`SessionStart` after a compaction.** The plan names `/new`, a resume and a fork. The code also runs the hook after a compaction, and the page says so.

No file outside the plan's list changed.

## Noticed, and not changed

- `claude-hook-handler-types.md` says that the extension admits 11 events. It admits 15.
- The same page calls the handling of an unknown `type` in a plugin "medium evidence". The run with the type `nosuch` now settles it, and `claude-mcp-tool-hooks.md` has the result.
- In `pi-code.md`, the rows PC-11 (`context: fork`) and PC-13 (hooks of a skill) are still open, although this milestone built both. The PRD rows HOOK-19 and SKILL-12 are in the same state.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The plan changes documents only. T-14-41: a search for home folders and temporary paths found none, and TruffleHog passed. T-14-SC: no dependency changed.

## Self-Check: PASSED

The ten files exist, and both commits are ancestors of `HEAD`.
