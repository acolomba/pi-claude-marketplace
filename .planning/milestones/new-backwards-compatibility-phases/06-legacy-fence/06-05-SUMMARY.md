---
phase: 06-legacy-fence
plan: 05
subsystem: mcp
tags: [mcp-adapter, marker, cucumber, legacy-removal]
status: complete

requires: []
provides:
  - the marker contract with current citations only (D-PG9-03, MC-5)
  - the MCP lifecycle scenarios without the release 0.23.0 entry
affects: [06-20 docs sweep]

actuals:
  tokens: 5600
  tasks: 2
  commits: 2
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 65a7a9f89a55e0af1b63aa0e989dc3b7c58df990

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
    - extensions/pi-claude-marketplace/domain/mcp-server-features.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - test/bridges/mcp/marker.test.ts
    - test/shared/notification-mcp.test.ts
    - features/mcp-server/lifecycle.feature
    - features/step_definitions/mcp-server/lifecycle.steps.ts
    - features/lib/mcp-server-files.ts
    - .agents/skills/cucumber/rules/world-and-stand-ins.md

key-decisions:
  - "The numbers-only marker defaults item of RMV-06 closes with comment rewrites only: reset's sweep reads a 0.23.0 marker through markerOwnerOf's full parse, which accepts it, so no owner-only reader was added."
  - "printable's doc and its other-notices test cite the notices it serves (AFILE-06, AVAR-04, AVAR-05, ANAME-07); its two direct cases cite D-PL3-14."

requirements-completed: [RMV-06, RMV-08]

duration: ~90min (mostly gate runs under parallel load)
completed: 2026-12-07
---

# Phase 6 Plan 05: Marker defaults comments and the 0.23.0 entry scenario Summary

The marker, feature-classification, and `printable` docs now cite current IDs (D-PG9-03, MC-5, ANAME-07, the notice IDs, D-PL3-14) with no code change, and the scenario, step, and fixture writer that seeded an `mcp-adapter.json` entry as release 0.23.0 wrote it are gone.

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | `c8cd052f` | test(mcp): drop the scenario of an entry an old release wrote |
| 2 | `65a7a9f8` | docs(mcp): cite current IDs in the marker and notice comments |

Base: worked on `e676c948` (HEAD contained it; no merge needed).

## Starting values

Measured at `e676c948` before the first task; every value matches the plan's `bb0b112d` baseline.

| Gate | Plan HEAD | Observed |
| ---- | --------- | -------- |
| `^  Scenario` in `lifecycle.feature` | 56 | 56 |
| `0.23.0` in the three feature files | 6 | 6 |
| `writeRelease0230McpAdapterEntry` in steps + lib | 3 | 3 |
| `D-PG9-04` in `lifecycle.feature` | 3 | 3 |
| `AMIG-0[1-4]` outside `reset/legacy/` | 10 | 10 |
| `numbers-only` in `marker.ts` | 1 | 1 |
| `D-PG9-03 widens` in `marker.ts` | 1 | 1 |

End values: 55, 0, 0, 2, 0, 0, 0.

## Decision 5

`reset`'s sweep reads a 0.23.0 `mcp-adapter.json` entry through the bridge's full marker parse (`checkOwnedMcpServers` -> `readCheckedOwners` -> `markedOwnersOf` -> `markerOwnerOf` -> `readMarker`). A 0.23.0 marker has no `defaultFields`, and `readMarker` accepts any number, string, or boolean as a default value, so that parse reads the old marker. There was no numbers-only code branch to remove, and no owner-only reader was added under `reset/legacy/`. `test/orchestrators/reset/legacy/mcp-json.test.ts` passes unchanged.

`git diff --stat e676c948 HEAD` over the three source files: `marker.ts` 17 lines, `mcp-server-features.ts` 12, `notification-mcp.ts` 8. I read the diff: every changed line is inside a `//` or `/** */` comment. No code line changed.

## Deleted tests

- Scenario: "An entry that release 0.23.0 wrote gets the default timeout and lifecycle at the plugin's next reinstall (PG-MCP-01, PG-MCP-06, D-PG1-12, D-PG9-04)" (`features/mcp-server/lifecycle.feature`, `@adapter-only`).
- Step: `the mcp-adapter.json file of the {word} scope holds the entry {string} as release 0.23.0 wrote it` (`features/step_definitions/mcp-server/lifecycle.steps.ts`). The module header no longer names an entry an earlier release wrote, and the import names only `writeMcpAdapterOverride`.
- Helper: `writeRelease0230McpAdapterEntry` and its doc (`features/lib/mcp-server-files.ts`).
- Kept: the D-PG9-04 text at `lifecycle.feature:19` and the scenario "A disable and an enable write the default timeout and lifecycle again as the extension's own".

Retitled cases (no assertion changed):

| File | Before | After |
| ---- | ------ | ----- |
| `test/bridges/mcp/marker.test.ts` | `AMIG-01: returns the plugin and marketplace of a well-formed marker` | `MC-5: ...` |
| `test/bridges/mcp/marker.test.ts` | `AMIG-01: returns no owner for ${description}` | `MC-5: ...` |
| `test/shared/notification-mcp.test.ts` | `AMIG-03 / D-PL3-14 a format character and a line feed render as their escapes` | `D-PL3-14: ...` |
| `test/shared/notification-mcp.test.ts` | `AMIG-03 text with no control or format character is unchanged` | `D-PL3-14: ...` |
| `test/shared/notification-mcp.test.ts` | `AMIG-03: line separators and format characters ... in the other MCP config notices` | `AFILE-06, AVAR-04, AVAR-05, ANAME-07: ...` |

## Left for 06-20

`docs/mcp-compatibility.md:151` still ends "`features/mcp-server/lifecycle.feature` checks the reinstall of an entry that release 0.23.0 wrote." That scenario is now gone. 06-04 owns the file in this wave.

## Orphans

None. `npx fallow dead-code` reports no issues after the helper's removal: `readAdapterConfig` and `isRecord` in `mcp-server-files.ts` are still used by `writeMcpAdapterOverride`.

## Stragglers

- `.agents/skills/cucumber/rules/world-and-stand-ins.md` (committed with Task 1). Its list of earlier-release writers named `writeRelease0230McpAdapterEntry()` and its step. I removed that clause and changed "Four more writers each rebuild files, or an entry of one," to "Three more writers each rebuild files". No wave-1 plan owns this file.

## Verification

- Task 1 verify: typecheck, lint, `npx fallow dead-code`, and `check:features` passed. `lifecycle.feature` passed under adapter (48/48) and builtin (34/34).
- Task 2 verify: the marker, notification-mcp, and reset legacy mcp-json unit tests passed (128/128). The commit hook's `check:commit` passed on both commits.
- `npm run check`: check:static, test:unpaired, and test:integration passed. The adapter cucumber profile ran 2570 scenarios with 2 failures, both in files this plan does not touch (the load average was 70 to 80 with sibling executors):
  - `features/marketplace/failure-messages.feature:153`: the json-mode one-shot did not exit within 25000 ms. It passed when rerun alone.
  - `features/plugin/state-generation.feature:168`: a terminal redraw race left Pi's startup "No models available" warning in place of the reload line. It failed once alone under load, passed on a base-tree export of `e676c948`, then passed 3/3 alone in this worktree.
  - `npm run check` stops at the first failing stage, so I ran the rest by hand. `test:coverage:direct:all` passed (402 records). The builtin profile ran 249 scenarios with 1 failure: `features/mcp-server/agent-grants.feature:683` timed out after 90 s in its pi-subagents start step. It is the start-timeout class of flake, in a file this plan does not touch. It failed once more alone at a load average of 80, then passed alone (14/14 steps) once the load fell to 22.

## Deviations from Plan

None in scope. One straggler doc fix, listed above.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits `c8cd052f` and `65a7a9f8` are on HEAD.
- All modified files exist. The deleted helper, step, and scenario are absent.
