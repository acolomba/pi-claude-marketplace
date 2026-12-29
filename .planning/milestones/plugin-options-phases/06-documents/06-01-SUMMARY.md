---
phase: 06-documents
plan: 01
subsystem: plugin-options
tags: [documentation, README, options, secrets, MCP, hooks]
requires:
  - "The code, the scenarios, and the research pages on plugin options as of the base commit"
provides:
  - "README.md and README.es.md: one section on plugin options, the entry `plugin configure`, and `--config` in the entry `plugin install`"
  - "docs/env-vars.md: one list of the differences from Claude Code, each item with its reason"
  - "docs/hooks-compatibility.md: the calls that a hook can miss, for servers with an entry and for servers without one"
affects: [closing checks of the milestone, 05-SECURITY.md AR-05-13 and AR-05-21]
actuals:
  tokens: 22754
  tasks: 3
  commits: 3
plan_head_before: 2036c017bff9a5093e433d636d70d6ac6750b2b9
plan_head_after: ac0d8792a3f20be04bf851f8889892c591f10638
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - README.md
    - README.es.md
    - docs/env-vars.md
    - docs/output-catalog.md
    - docs/json-output.md
    - docs/hooks-compatibility.md
    - docs/mcp-compatibility.md
    - docs/agents-compatibility.md
    - docs/skills-commands-compatibility.md
key-decisions: []
requirements-completed: []
duration: over 10min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 01: User Documents for Plugin Options Summary

**Both READMEs say how to save, change, and list the options of a plugin and which file holds a secret. `docs/env-vars.md` holds one list of the differences from Claude Code with a reason for each, and `docs/hooks-compatibility.md` says for each kind of MCP server which calls a hook can miss.**

`requirements-completed` stays empty, because the coordinator updates the requirements. The plan serves OPTDOC-01. The start time was written at the first commit, so the duration is a lower limit. `actuals.tokens` is the size of the diff in bytes divided by 4.

## Commits

| Task | Commit | Files |
|------|--------|-------|
| 1 | `d87687f6` docs: explain plugin options in the README | `README.md`, `README.es.md` |
| 2 | `265f1758` docs: complete the list of option differences from Claude Code | `docs/env-vars.md`, `docs/output-catalog.md`, `docs/json-output.md` |
| 3 | `ac0d8792` docs: say which MCP calls a hook can miss | the hooks, MCP, agents, and skills pages |

## Faults

A24 is not in this table, because it was corrected before the plan.

| Faults | Page | Result |
|--------|------|--------|
| A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13 | both READMEs | corrected, each one |
| A14, A15, A16, A17, A18, A19, A20 | `docs/env-vars.md` | corrected, each one |
| A21 | `docs/output-catalog.md`, `docs/json-output.md` | corrected |
| A22, A23 | `docs/output-catalog.md` | corrected, each one |
| A25, A26, A27, A34, A36, A37 | `docs/hooks-compatibility.md` | corrected, each one |
| A28, A29, A30, A31 | `docs/mcp-compatibility.md` | corrected, each one |
| A32 | `docs/agents-compatibility.md` | corrected |
| A33 | `docs/skills-commands-compatibility.md` | corrected |
| A35 | the hooks page and the MCP page | corrected |

## Checks

- Every automated check of the three tasks ended with exit code 0 on the final tree. The link check found 656 links and none broken. The check of the cited files and scenarios found 1021 and none stale.
- The architecture tests that the plan names: 1163 passed, 0 failed.
- `pre-commit` passed on the files of each task, and each commit hook was green. The hook of the second commit also ran `npm run check:commit`. The hooks of the other two commits skipped it, because they change no build input.
- `README.md` and `README.es.md` changed in the same commit. The commits change only the nine files of the plan.
- `npm run check`, `npm run check:merge`, and the cucumber suite did not run here, as the task asked. The scenarios that the pages cite were read, not run.

## Differences between the plan and the code

- The plan says that hooks see the call of the proxy tool when pi-mcp-adapter runs a tool of a server with an entry inside the proxy. In the code, no hook runs for such a call, also not one with `*` (`isSkippedProxyCall` in `bridges/hooks/dispatch.ts`). The page says so.
- The plan says that equal calls that ask for different tools can be missed after the call. A direct call decides for itself which tool it reached (`certainlyReaching` in `bridges/hooks/open-calls.ts`). So the page limits the case to calls through a proxy tool.
- When `MCP_DIRECT_TOOLS` names other servers, a server prefix that holds a `-` misses the tool too, not only a full name. A call of the two matching functions with such a name showed it. The page says so.
- A server prefix helps for a name that pi-mcp-adapter cut only when the prefix has at most 55 characters. The page says so.

## Cases of the accepted risks

The headings "The check just before a server gets a call" and "Calls that a hook can miss", which AR-05-13 and AR-05-21 of `05-SECURITY.md` name, still stand. Each of their cases still stands in the page. `05-SECURITY.md` was not changed.

The page now holds two facts more than the plan, as the task asked:

- After the hooks ran, another extension can change the arguments of a call so that they equal those of an open call of a different tool. A pattern can then miss the call afterwards. A direct run of `keepReached` showed that the reached tool is not kept in this case. No test in the repository shows it, and the page says that it was read in the source. AR-05-13 does not name this case.
- A call that another extension sends from inside a running call of an `mcp_tool` hook runs no hook and gives no message. AR-05-21 names it.

## Cases that no scenario shows

- `MCP_DIRECT_TOOLS` with the names of other servers or tools gives a plugin's tool another name in Pi, so a full name misses it on a server with an entry. This comes from reading both packages, not from a run in Pi. The page says that and names no backlog ID.
- BACKLOG HOOKDASHKEY-01: a hook misses the tools of the user's own MCP server when its name holds a `-`. No document names this case, and this plan did not add it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The draft gave a wrong rule for the two messages about an unchecked call**

- **Found during:** Task 3
- **Issue:** One sentence said that a message shows at most once for each server in both cases. For a request of an unknown form, it shows once in total, and only when a hook can be for a tool of such a server.
- **Fix:** The page describes the two messages apart, and it says that a pattern which also matches a built-in tool can miss the second one (`canNameTool` in `bridges/hooks/unchecked-calls.ts`).
- **Files modified:** `docs/hooks-compatibility.md`
- **Commit:** `ac0d8792`

**2. [Rule 3 - Blocking] The companion packages for the checks were missing**

- **Found during:** Task 2
- **Issue:** `node_modules/.cache/optional-peers` did not exist in the worktree.
- **Fix:** `node scripts/install-test-peers.mjs`, the script of the project, installed the declared versions. No tracked file changed.

### Changes of wording

- README: `/reload` stands in a sentence after both commands and not inside the code block of `configure`. Some sentences of the draft were joined or made shorter. The Spanish text has the same changes.
- `docs/env-vars.md`: the note on the upgrade moved to "What each part of a plugin gets", because it is no difference from Claude Code.
- All pages: the link reads "For what works differently in Claude Code, see".

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The hooks page names HOOKNOTICEMIX-01's effect (no second message for a pattern such as `Write|.*delete.*`) without its ID. Reason: without it, the sentence on the message promises too much. Alternative: leave it out, because no known release of pi-mcp-adapter sends such a request. Cost of a change: one sentence.
- The hooks page names functions and source files as the evidence for cases that no test shows. Reason: each claim must name its evidence. Alternative: write a test for each case first. Cost of a change: one test for `keepReached` in `test/bridges/hooks/open-calls.test.ts`, and one citation.
- AR-05-13 lacks the case of arguments that equal those of a different open tool. This plan must not edit `05-SECURITY.md`, so it stays open there. Cost of a change: one clause in that row.
- The Spanish text follows the English one sentence by sentence, but no native speaker read it. Alternative: a review before the release. Cost of a change: text only.

## Self-Check: PASSED

The nine files exist, and the three commits are ancestors of `HEAD`.
