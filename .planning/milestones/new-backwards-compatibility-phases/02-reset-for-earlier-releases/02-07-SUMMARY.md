---
phase: 02-reset-for-earlier-releases
plan: 07
subsystem: reset
tags: [reset, cucumber, earlier-releases, rst-05, rst-06]
requires:
  - "the wired reset sweep (orchestrators/reset/sweep.ts) with the legacy mcp.json removal, the pre-0.10 agent removal, and the config write from earlier records"
provides:
  - "features/plugin/reset-earlier-releases.feature: five scenarios over files in each earlier release's own shape (RST-05, RST-06)"
affects: [phase verification of RST-05 and RST-06]
actuals:
  tokens: 2600
  tasks: 3
  commits: 3
plan_head_before: 98c28fad39e6a0fd9146e21ef4f18c663ba4f4fc
plan_head_after: 0e153b0057b59b373f6023572634aaa06fa6c095
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - features/plugin/reset-earlier-releases.feature
    - .planning/phases/02-reset-for-earlier-releases/02-07-SUMMARY.md
  modified: []
key-decisions:
  - "The mcp.json scenarios plant the marked entry of alpha, which the config does not declare, so only the sweep's legacy step can remove it; the rebuild's install removes only the entries of the plugin it installs (AMIG-02)"
  - "Row order pinned from the run: in the 0.19.2 scenario the fixtures block lists demo@fixtures before alpha@fixtures, and claude-plugins.json lists demo@fixtures before alpha@fixtures; the record table lists alpha before demo"
patterns-established: []
requirements-completed: [RST-05, RST-06]
duration: 25min
completed: 2026-12-06
status: complete
---

# Phase 2 Plan 07: Earlier-Release Reset Scenarios Summary

**Five cucumber scenarios prove, through the real extension, that `reset` removes the `mcp.json` entries and pre-0.10 agent files that only earlier releases wrote, and writes the missing `claude-plugins.json` from a 0.4.3 or 0.19.2 record before it rebuilds.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-06
- **Tasks:** 3
- **Files modified:** 1

## Accomplishments

- `features/plugin/reset-earlier-releases.feature` (`Feature: Plugin reset earlier releases`) with the Background of `reset.feature` (`fixtures` as a dir source offering `demo` and `alpha` 1.0.0).
- `@mcp` "Reset removes the marked mcp.json entries of a plugin the config does not declare and keeps the user's own server": a 0.19.2 `mcp.json` with the user's `mine` and `alpha`'s marked `srv`; the reset leaves only `mine`, in the two-space form (RST-05).
- `@mcp` "Reset deletes an mcp.json that holds only the marked entries an earlier release wrote": the file is gone after the reset (RST-05).
- "Reset removes a generated agent file that carries the pre-0.10 marker and keeps the user's own agent file": only `mine.md` with `My own agent.` remains (RST-05).
- "Reset writes claude-plugins.json from what release 0.4.3 left, without the record's autoupdate, then installs what it declares": the config declares `fixtures` with `name` and `source` only and `demo@fixtures` as `{}`, no local config, and `demo` installed (RST-06).
- "Reset writes claude-plugins.json from a record that release 0.19.2 wrote and keeps the disabled plugin disabled": `alpha@fixtures` is declared `enabled: false`, both plugins are installed, and `alpha` stays disabled (RST-06).
- Every step already existed; no step definition, world member, or support file changed.

## Task Commits

1. **Task 1: Prove that a reset removes the marked mcp.json entry of an undeclared plugin and keeps the user's server** - `630ad393` (test)
2. **Task 2: Prove the deletion of an emptied mcp.json and the removal of a pre-0.10 agent file** - `a1392a45` (test)
3. **Task 3: Prove that a reset writes claude-plugins.json from a record that release 0.4.3 or 0.19.2 wrote** - `0e153b00` (test)

## Verification

- `node scripts/cucumber.mjs --profile adapter features/plugin/reset-earlier-releases.feature`: 5 scenarios, 72 steps passed.
- `node scripts/cucumber.mjs --profile builtin features/plugin/reset-earlier-releases.feature`: the 2 `@mcp` scenarios, 26 steps passed.
- `npm run check:features` exits 0. Each commit's hook (`npm run check:commit`) passed.
- The plan's acceptance greps all hold (5 scenarios, 2 `@mcp` tags, `"plugin": "alpha"`, the user's server named twice, the 0.4.3 and 0.19.2 steps, five `reset --scope project` runs, no phase or plan reference).
- The wave gate, `npm run check` on the combined tree, is left to the orchestrator after both wave-3 plans commit.

## Failing without the change

The feature was run on an export of `eeb84e1e`, the tree before the sweep wiring, under the adapter profile: 4 scenarios failed, 1 passed.

- **mcp.json with the user's server (Task 1):** fails at `the result has these fields`, earlier than the plan predicted. The old sweep read only `mcp-adapter.json`, so `alpha`'s marked entry stayed, and the reset's rebuild then emitted a second result, an `mcp-migration` warning with an `unowned` row for `alpha`'s `srv` (AMIG-04), so the step's "exactly one result" check fails. Had it reached the text step, that would fail too: the rebuild's install removes only the entries of the plugin it installs (AMIG-02).
- **mcp.json with only marked entries (Task 2):** fails at `the result has these fields` the same way (the extra `unowned` warning). The file also stayed, so the `does not exist` step would fail next.
- **pre-0.10 agent file (Task 2):** passes before the wiring, because the agents bridge's ownership check still accepts the pre-0.10 marker `generated by pi-claude-marketplace`. It guards RST-05 for the phase that drops that arm from the bridge; no earlier behavior changed.
- **0.4.3 record (Task 3)** and **0.19.2 record (Task 3):** both fail at `the result has these fields`: severity `error`, needs reload `false`, tally failures `2`, because the old reset refused the scope with records and no base config and wrote no config.

## Decisions Made

- The mcp.json scenarios use `alpha`'s entry while the config declares only `demo`, as the plan chose, so the sweep's legacy step is the only thing that can remove it.
- Row order inside the 0.19.2 scenario's `fixtures` block and its `claude-plugins.json` plugin table was pinned from the run (`demo` first); the plan allowed that.

## Deviations from Plan

None in the scenarios' content. Two notes:

- The plan expected the Task 1 scenario to fail on the old tree at the `mcp.json` text step; it fails one step earlier, at the result fields, because the old rebuild also reports the leftover entry as unowned. The SUMMARY records the step that actually fails.
- The plan's protocol named `"$(git rev-parse --git-dir)/reset-02-07.msg"` for the commit message; the worktree sandbox refused writes to the git directory, so the messages were written to the session scratch directory instead. The commits themselves followed the protocol (pathspec commit, hook run, no `--no-verify`).

## Issues Encountered

None. No hook failed, and the known `ssh-git-host` load flake did not appear.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/plugin/reset-earlier-releases.feature
- FOUND: 630ad393, a1392a45, 0e153b00 (ancestors of HEAD)
