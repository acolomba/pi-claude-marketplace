---
phase: 17-close
plan: "08"
subsystem: docs
tags: [output-catalog, decisions, codebase-maps, competitive-analysis]
requires: ["17-01", "17-02", "17-03", "17-04", "17-05"]
provides:
  - Catalog entries for the frontmatter notes, the model notice, the fork notice, the hook failure texts, and the texts that are not notifications
  - The decision rows D-RG17-01 to D-RG17-08, pending the maintainer's review
  - Codebase maps that name the hook, fork, and network modules and every fallow rule
affects: [17-close, GAPS-03]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/output-catalog.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - docs/competitive-analysis/pi-code.md
    - .planning/codebase/STACK.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/STRUCTURE.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 51802
  tasks: 3
  commits: 3
plan_head_before: ccd0b3b306135404cd9d2d48f802099b951f352a
plan_head_after: 60049528267e93837f9fa6af6b19666a92ed50cb
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 08: Output catalog, decision rows and maps Summary

The output catalog now holds the texts that this milestone added, `PROJECT.md` has the eight decisions of this phase in one place, and the codebase maps name the new modules and rules. The decisions D-RG17-01 to D-RG17-08 were settled autonomously and wait for the maintainer's review.

GAPS-03 stays open here. The coordinator marks requirements.

`AGENTS.md` still says that an MCP tool hook can call a tool of "a connected MCP server". `PROJECT.md` now says that pi-mcp-adapter connects the server when needed. The words in `AGENTS.md` wait for the maintainer.

## What was built

- `docs/output-catalog.md` has three new out-of-band sections: the frontmatter notes, a model that cannot run, and a fork that runs in the session. The hook notice has tables of the failure texts of `http`, `prompt`, `agent` and `mcp_tool` hooks. A last section lists the texts that take no notification path, with the reader, the source and the test of each.
- The first paragraph of the out-of-band part no longer says that only older surfaces use this path. The `info` section names the `HTTP hook hosts` note.
- `.planning/PROJECT.md` has eight new rows after D-RG16-01. D-RG5-04, D-RG10-03 and D-PG7-12/13/14 name the row that amends them. NFR-5 and D-RG14-01 say that the adapter connects the server when needed. D-RG10-05 no longer says that a reinstall asks for `--partial`.
- `.planning/codebase/ARCHITECTURE.md` has the agent memory field, the `once` mark of prompt hooks, the two tool limits, `disallowedToolTokens` and the network rule without exemption. It grew by 906 bytes.
- `docs/competitive-analysis/pi-code.md` shows PC-11 and PC-13 as closed, says why two fields of PC-15 stay dropped, and gives item 05 its decisions.
- The five other maps have the missing modules and rules. `CONCERNS.md` says which hook failures still show no notice.

## Task commits

1. Task 1: `f46c7be8` `docs(output): catalog the texts of hooks, forks, and tool limits`
2. Task 2: `b045b76f` `docs: record the closing decisions of runtime-gaps`
3. Task 3: `60049528` `docs: bring the codebase maps in line with the hook modules`

## Texts that differ from the plan's interfaces block

Each entry follows the code.

- The plan puts `An MCP tool hook can't run because the input …` after `<label> hook error: `. The code never shows it that way. It blocks a prompt, or a tool call before it runs, with `Blocked, and retrying will not help. …`. On other events, only the line after `/compact` shows it.
- The plan puts `The MCP tool's answer is not a hook's JSON output, {} or empty.` in the same group. It stands only in the block of a hook that sets `onFailure`.
- `A hook of the "<plugin>" plugin gave no usable answer, …` is the second line of the notice and not a notice of its own. A skill's hook has a shorter form.
- The long block text of an `mcp_tool` hook comes from two modules. `on-failure.ts` writes the first part for every hook type, and `mcp-tool-failure.ts` adds the rest. The catalog has a row for each part.
- `Skill execution blocked by permission rules` is not spelled out in `start-limits.test.ts`. That test takes it from the helper `test/orchestrators/run-settings/tool-call-doubles.ts`. The row names the test and `features/skill/run-tool-limits.feature`.
- `<max>` in the text about the size of a fork's limits is always 16384.
- The staging header counts lines and not components, so one skill with four notes reads "4 declared components have notes."

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing] Texts that the plan does not list**
- **Found during:** Task 1, by a comparison of the milestone's source strings with the catalog.
- **Added:** `HTTP <status> from <url>`, `socket hang up`, the two refusals of an address, the `${CLAUDE_PLUGIN_DATA}` failure of a skill's hook, `The hook gave no reason.`, the impossible condition of a prompt hook, the tool results of a fork (launched, completed, already executing, interrupted, `Command completed`), the refusal of a hidden `-c` script, and the refusal of an input that a `PreToolUse` hook rewrote.
- **Commit:** `f46c7be8`

**2. [Rule 1 - Accuracy] More failures without a notice than the plan names**
- **Found during:** Task 3. `showsFailures` answers false for `SessionEnd` and `PostCompact`. The code also shows nothing for a background (`async`) hook and for `StopFailure` and `Notification`. `CONCERNS.md` names all of them, and says that the line after `/compact` reports a failed `PostCompact` hook.
- **Commit:** `60049528`

### For the coordinator

- D-RG17-03 describes the table `## Closing states` in `.planning/REQUIREMENTS.md`. That table does not exist at this commit. Plan 17-10 writes it. The row says that it comes when the milestone's work ends.
- STATE.md, ROADMAP.md and REQUIREMENTS.md did not change here, by the rules of the dispatch.

## Checks

| Command | Exit code |
| --- | --- |
| Task 1 verify (the node assertion and `npm run test:unpaired`) | 0 |
| Task 2 verify (the node assertion), after task 2 and again after task 3 | 0 |
| Task 3 verify (the node assertion), first run: `hook-guard` was missing in `STRUCTURE.md` | 1 |
| Task 3 verify, after that name was added | 0 |
| `npm run check:static`, started before the edit of `docs/output-catalog.md` and finished after it | 0 |
| The commit hook of task 1, with `npm run check:commit` | 0 |
| The commit hooks of tasks 2 and 3, whose files are no build inputs | 0 |
| `git status --porcelain -- AGENTS.md` | 0, no output |

`npm run check` did not run here. The wave gate runs it on the combined tree.

## Not verified

- No text of the catalog was printed by a new run of Pi. The frontmatter lines came from a call of the real function. Every other text was compared with its source and its test.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The nine changed files exist, and `git diff --name-only` against the base lists only them.
- The commits `f46c7be8`, `b045b76f` and `60049528` are ancestors of HEAD.
