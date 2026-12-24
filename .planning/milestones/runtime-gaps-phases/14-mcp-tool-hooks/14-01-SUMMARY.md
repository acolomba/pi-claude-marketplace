---
phase: 14-mcp-tool-hooks
plan: "01"
subsystem: hooks
tags: [mcp_tool, pi-mcp-adapter, network-policy, compatibility]
requires:
  - phase: "11"
    provides: The network rule and the failure rules of HTTP hooks (D-RG11-01, D-RG11-04)
  - phase: "13"
    provides: The rule for a hook whose companion is missing (D-RG13-04)
provides:
  - Decision rows D-RG14-01 to D-RG14-05, pending the maintainer's review
  - The NFR-5 sentence that permits an MCP tool hook call
  - The route report of HTYP-07 with every cited run
  - Three drafted requests to pi-mcp-adapter and the entries MCPTOOLHOOK-01 to MCPTOOLHOOK-04
affects: [14-mcp-tool-hooks, HTYP-07, "15"]
tech-stack:
  added: []
  patterns: [One evidence label for each paragraph of a research page]
key-files:
  created:
    - docs/research/claude-mcp-tool-hooks.md
    - .planning/upstream/pi-mcp-adapter-call-cancel.md
    - .planning/upstream/pi-mcp-adapter-tool-error-text.md
    - .planning/upstream/pi-mcp-adapter-calls-during-startup.md
  modified: [.planning/PROJECT.md, AGENTS.md, .planning/BACKLOG.md]
key-decisions:
  - "D-RG14-01 permits one MCP tool call per matching hook through pi-mcp-adapter's event. Pi's built-in MCP has no route for it, a named Pi gap."
  - "D-RG14-02 and D-RG14-03 set the rules for the call and for the answer."
  - "D-RG14-04 derives the verdict from the active MCP implementation. D-RG14-05 sets the events, the names and the limits."
  - "D-RG11-04 is amended: a skill's HTTP hook honors `once`. All of these await the maintainer's review."
requirements-completed: []
actuals:
  tokens: 27951
  tasks: 3
  commits: 3
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: 9dc4c46c7b02dfe0c3622827fb606a2d1b1e0ac0
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 01: MCP tool hook policy and evidence Summary

NFR-5 now permits a matching installed MCP tool hook to call a tool through pi-mcp-adapter, under D-RG14-01 and D-RG14-05. The [evidence page](../../../docs/research/claude-mcp-tool-hooks.md) names that route, says why Pi's built-in MCP has none, and holds every run that a decision cites. No code changed, so HTYP-07 stays open until the last plan.

## Task commits

1. `859bbc25` added the five decision rows, amended D-RG11-04, and put the same NFR-5 line in `.planning/PROJECT.md` and `AGENTS.md`. It landed alone and first.
2. `fa0d6895` added the evidence page.
3. `9dc4c46c` added the three drafts and the four backlog entries. It also corrected one line reference on the evidence page (`index.ts:1332-1335`).

## Decisions that wait for the maintainer's review

D-RG14-01 to D-RG14-05 and the amendment of D-RG11-04 were settled autonomously on 2026-12-23. None is approved.

## Verification

Node v26.15.1. Each command is the plan's own `<automated>` line.

| Check | Exit code |
| --- | --- |
| Task 1: rows, NFR-5 lines, D-RG11-04 | 0, and 0 again after the commit, as the check of the first slice |
| Task 2: run names, decisions, no home folder | 0 |
| Task 3: drafts and backlog entries | 0 |
| `git diff --check`, part of each command above | 0 |
| `SKIP=npm-check pre-commit run --files …` before each commit | 0 |
| Links and anchors of the evidence page, with a small script | all resolve |

No file of this plan is a build input, so `npm run check` did not run here. The coordinator runs it on the combined tree.

I compared each value of the 2.1.357 runs and of the Pi runs of 2026-12-23 with the run's own output.

## Deviations from the plan

No rule 1 to 4 fix was needed, because the plan has no code. The evidence differs from the plan's text in these points, and the page follows the evidence:

1. The hanging server was not in the Pi run `slow`. It was in `ours-first` and `adapter-first`. In `slow` one server needed 4 seconds to start. The page, the draft and MCPTOOLHOOK-03 name the right runs.
2. The runs that the plan calls `fgchild` and `fgchild-first` are the folders `fg3` and `fg4`. Two more runs in the first order took 27 and 43 ms from the update, so "20 to 27 ms" holds for the two named runs only.
3. The run `queue` shows that Claude Code starts 20 hooks within 7 ms. The stub answered them one after another, so the run says nothing about how a server handles them.
4. The run `of-SubagentStop` measured nothing, because no subagent ran in it. That `SubagentStop` ignores `onFailure` rests on the documentation. The page lists it under "Not verified", and the row D-RG14-03 says so too.
5. `PostToolUse` had every row of the strict table, but not every answer in each row. The page names the answers that were not tried.
6. "Whatever `onFailure` says" for a too deep `input`: `PreToolUse` ran without the option and with `"continue"`, and never with `"block"`.
7. In `ssblock`, the second line of a failed strict `SessionEnd` hook at exit differs from the one at `/clear`.
8. The run `slowstart` does not show what waited for the server.
9. The raw output of the 2.1.348 runs of 2026-12-16 is gone. Those values rest on `14-UPSTREAM-PROBE.md`, and the page has a label of its own for them.
10. The adapter's line numbers in the plan were a range for the whole handler. The drafts name the exact lines, such as `index.ts:1339`.

## A point for the later plans and the review

D-RG14-05 makes the hooks file malformed when an `input` is not an object. Claude Code did that for a hook on `PreToolUse`, the only event that was run. Its debug line gives a reason that names `PreToolUse` and `PermissionRequest` only: such a hook "may be what guards the permissions declared beside it". On another event Claude Code could keep the rest of the plugin, and then this extension would be stricter. The page lists this under "Not verified".

## Known stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The plan changes records only. T-14-01, T-14-02 and T-14-03 are covered by the row D-RG14-01, the evidence page, and texts with no home folder, account or user name. No package was installed.

## Self-Check: PASSED

The four created files exist, and the three commits are ancestors of HEAD.
