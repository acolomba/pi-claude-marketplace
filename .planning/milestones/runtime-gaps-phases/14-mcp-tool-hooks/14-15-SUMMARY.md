---
phase: 14-mcp-tool-hooks
plan: "15"
subsystem: docs
tags: [mcp_tool, hooks, pi-mcp-adapter, guides, maps, changelog]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The behavior of MCP tool hooks (14-03 to 14-14) and their research page (14-01)
provides:
  - The section "MCP tool hooks" of the hook guide
  - The mcp_tool hook as a cause of the adapter marker in the MCP guide and the output catalog
  - The dispatch route of an MCP tool hook in the maps
  - The backlog item MCPTOOLHOOK-05
  - One changelog line
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - docs/mcp-compatibility.md
    - docs/env-vars.md
    - docs/output-catalog.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/BACKLOG.md
    - CHANGELOG.md
key-decisions:
  - "D-RG14-01 to D-RG14-05 are described as built. They are settled autonomously and await maintainer review."
requirements-completed: []
actuals:
  tokens: 15785
  tasks: 3
  commits: 3
plan_head_before: 61e5bca10d151f781db21e2abe4a9bc5a705cf87
plan_head_after: bbce3dbd3768e810f964ed5bfc15412e3e23bb29
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 15: Guides, maps and changelog for MCP tool hooks Summary

The hook guide now says how to write an `mcp_tool` hook, what it sends, when it does not guard, and how it differs from Claude Code. The other guides, the maps, the backlog and the changelog follow. HTYP-07 stays open.

`tokens` counts the added lines of the diff. The whole diff is 37,822 on the same scale, because mdformat repeats wide table rows. The start time was not recorded, so there is no duration.

## Task commits

1. `ca07d265` describes MCP tool hooks in the hook guide.
2. `17c6faff` names the hook as a cause of the adapter marker.
3. `bbce3dbd` adds the route to the maps, the backlog items and the changelog line.

## What was built

- `docs/hooks-compatibility.md` has the section "MCP tool hooks" before "Handler fields". The warnings stand before the example. Every older line that called the type unsupported now names its condition.
- Two citations of `features/hook/agent-install.feature` now point at lines 314 and 429.
- `docs/mcp-compatibility.md`, `docs/env-vars.md` and `docs/output-catalog.md` name the hook and D-RG14-04 or D-RG14-02. The catalog has no new state.
- `ARCHITECTURE.md` has the section "MCP tool hook dispatch". `STACK.md` and `INTEGRATIONS.md` name the event, the integration test and the data that leaves Pi.
- `BACKLOG.md` has one sentence in HOOKSCHEMAFAIL-01 and the new item MCPTOOLHOOK-05. The items MCPTOOLHOOK-01 to 04 still match the code, so they did not change.
- `CHANGELOG.md` has one new line.

This plan has no new scenario or test, so there is no red output.

## Commands

| Command | Exit |
| --- | --- |
| Verify command of Task 1 | 0, and 0 again after Task 3 |
| Verify command of Task 2 (65 tests) | 0 |
| Verify command of Task 3 | 0 |
| `npm run check:static`, started on the base before the edits | all 7 checks passed |
| The commit hook of Task 2, with `check:commit` | 0 |

The hook skipped `check:commit` for the commits of Tasks 1 and 3, because they hold no build input. `docs/output-catalog.md` is one, so Task 2 ran it.

`check:static` ran while I edited Markdown files. It is evidence for the code, which this plan did not change.

## What earlier plans made the guides say

- With `onFailure: "block"`, more fields count as wrong than the plan listed, for example a `reason` that is not a string. The guide says "a hook output field with a wrong value".
- A too deep `input` is found before the server name is looked up, so it refuses even for an unknown server.
- Each `onFailure` value other than `"continue"` blocks on this type. Command and HTTP hooks block on `"block"` only.
- A malformed hook makes the plugin unavailable on every event, by D-RG2-02. The guide lists that as a project decision.
- pi-mcp-adapter turns Pi's built-in MCP off. The guide tells the user to turn it on again after a removal.
- A `prompt` hook of a skill ignores `once`. The `once` row now says so.

## Deviations from Plan

**1. The heading "Session events" has another name.** The guide already has a heading "Session events", and a second one changes the anchor. The new one is "When a session starts or ends".

**2. The `SessionEnd` order applies to every end, not only to the exit.** When Pi loads the adapter first, a call at `/new` also reads as not connected. The guide says this for each `SessionEnd`.

**3. MCPTOOLHOOK-05 is a new backlog item.** The dispatch asked for the gap that plan 14-04 found. No test or scenario shows it, and the item says so.

**4. Four sentences go beyond the plan's list.** The guide's introduction, its paragraph on background children, its row on equal hooks and the `domain/platform` bullets of the map also name the type.

## Not verified

- No scenario covers a `SessionEnd` call as Pi exits, the load order with the adapter first, or `SessionStart` after a compaction. The guide says so.
- The lines about `approveTools`, `autoAuth`, the 60 seconds after a failed connection and the hanging server come from the research page. I ran none of them again.
- Not run: the full `npm run check`, the cucumber suite and the integration tests. The coordinator runs the first two after the merge.

## Threat Flags

None -- this plan changes documents only, so no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three commits are ancestors of HEAD. The nine changed files exist and are exactly the files of the plan. The verify commands of the three tasks exited 0.
