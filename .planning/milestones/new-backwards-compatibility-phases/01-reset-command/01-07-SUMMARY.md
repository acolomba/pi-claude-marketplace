---
phase: 01-reset-command
plan: 07
subsystem: features
status: complete
tags: [reset, cucumber, agents, mcp-adapter, builtin-mcp, workflows, plugin-data]
requires:
  - sweepScope and unstageAllOwnedMcpServers (plan 01-03)
  - the /claude:plugin reset command and --keep-data (plan 01-05)
provides:
  - "features/plugin/reset-removal.feature (Feature: Plugin reset removal, 8 scenarios)"
  - "features/step_definitions/plugin/reset.steps.ts (the reset verb steps)"
affects:
  - phase verification of RST-02 and RST-04
tech-stack:
  added: []
  patterns:
    - "reset verb steps whose text names the reset (D-08)"
key-files:
  created:
    - features/plugin/reset-removal.feature
    - features/step_definitions/plugin/reset.steps.ts
  modified: []
decisions:
  - "The shared data file's text is checked by its own Then step, so the extension folder listing stays a one-column table."
  - "The leftover file holds the fixed text `Left over.`; its step takes only the name."
metrics:
  duration: ~35 min
  completed: 2026-12-05
actuals:
  tokens: 4900
  tasks: 3
  commits: 3
plan_head_before: bbb6228d74bcd026f1dabcc5b744f6d82a6299ef
plan_head_after: bfbb49243dfa317dfc3647533c156c135e9fe4d1
---

# Phase 01 Plan 07: Reset Removal Scenarios Summary

Eight cucumber scenarios show what `/claude:plugin reset` deletes and what it keeps. It deletes generated agents, marked `mcp-adapter.json` entries, built-in MCP registrations, saved workflows, leftovers, and plugin data. It keeps the user's own agents, MCP server entry, disabled choice, workflow file, the `data/_shared` files, and, with `--keep-data`, all plugin data (RST-02, RST-04).

## Scenarios

`features/plugin/reset-removal.feature`. The Background publishes the dir marketplace `fixtures`, which offers `demo` and `alpha` at 1.0.0.

| # | Title | Tag | Fails when this is lost |
|---|-------|-----|-------------------------|
| 1 | Reset removes the agent files it generated and keeps the user's own agent files | none | RST-02, and the rule that an agent file is removed only when it has both the generated prefix and the marker (AG-5) |
| 2 | Reset removes the server entries it wrote in mcp-adapter.json and keeps the user's own server | `@mcp` | RST-02, and the rule that only entries with the `_piClaudeMarketplace` marker are removed |
| 3 | Reset keeps the user's choice to disable the server of a plugin it installs again | `@mcp` | D-08-02 / AFILE-06: the unstage keeps the user's choices and the restage writes them back |
| 4 | Reset unregisters from pi's built-in mcp the servers of a plugin the config no longer declares (RST-02) | `@builtin-only` | RST-02, and the built-in resync that the reset runs after the sweep and again after the rebuild |
| 5 | Reset removes the saved workflow files it wrote and keeps the user's own | none | RST-02, and the rule that a workflow file is removed only when `state.json` records its name (WLIF-01) |
| 6 | Reset deletes the plugin data and keeps the shared data | none | RST-02, RST-04, D-NBC-02: clear the extension folder except `data/_shared` |
| 7 | Reset with --keep-data keeps the data of a plugin the config no longer declares | none | RST-04: `--keep-data` keeps the whole `data/` tree |
| 8 | Reset with --keep-data keeps the data of a plugin it installs again | none | RST-04 |

Each `When` is followed by the full field table (`reconcile-applied-cascade`, info, needs reload, tally label `Reset`, 0 failures, 0 warnings) and the full row table. Under both profiles, scenarios 2 and 3 give the same fields and rows, so they use `When the user runs`.

Rows found:
- Config `{}` in the project scope: `fixtures` is `removed` and `demo@fixtures` is `uninstalled`, with a tally success count of 2.
- Config left as the install wrote it: `fixtures` is `added` and `demo@fixtures` is `installed`, with a count of 2.
- Built-in scenario in the user scope: the count is 3. `alpha@fixtures` is `installed`, then `demo@fixtures` is `uninstalled`. Both rows show marketplace status `added`.

After the reset in scenario 4, the probe shows only `plugin_alpha_keep` registered with Pi's built-in MCP.

After the reset in scenario 3, `mcp-adapter.json` holds the restaged `plugin_demo_srv_` entry with the user's `"disabled": true` and the extension's marker.

## New steps (`features/step_definitions/plugin/reset.steps.ts`)

- `Given the shared data of the {word} scope holds the file {string} with the text {string} before the reset`
- `Given the extension folder of the {word} scope holds the leftover file {string} before the reset`
- `Given the user has saved the workflow file {string} with the text {string} in the project before the reset`
- `Then the reset has kept the user's workflow file {string} with the text {string} in the project`
- `Then the reset has kept the file {string} with the text {string} in the shared data of the {word} scope`
- `Then the reset has left these entries in the extension folder of the {word} scope:`

The Givens write through `writeScenarioFile` (`features/lib/scenario-file.ts`). It uses the `wx` flag and removes the file on release. The steps reach the scope roots only through `this.scopeRoot(scope)` and `this.tokens.projectDir`. The module imports only `@cucumber/cucumber`, `node:` modules, `../../lib/scenario-file.ts`, and `../../support/world.ts`.

## Extension folder after a default reset

After a reset of the project scope with config `{}`, `<project>/.pi/pi-claude-marketplace/` holds only these entries:

```
data/
data/_shared/
data/_shared/session.env   (text "Kept by the reset.")
```

The leftover file, `state.json`, the `data/fixtures/` tree, and the released `.state-lock` are all gone. The project scope has no `git-neutral`.

## Task Commits

1. Task 1, the agents tracer: `6d2780b5`
2. Task 2, the MCP entries, built-in registrations, and saved workflows: `edee7e77`
3. Task 3, the extension folder and the plugin data: `bfbb4924`

## Verification

- `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-removal.feature`: 7 scenarios passed. This profile does not run scenario 4.
- `npm run test:cucumber:profile -- --profile builtin features/plugin/reset-removal.feature`: 3 scenarios passed (2, 3, and 4).
- `npm run check:features` exits 0. `npx fallow dupes` exits 0 and reports no clone group.
- `npm run check:commit` passed in the hook of all three commits.
- `npm run check` on the combined tree is left to the post-merge gate of wave 3, as the plan says.

No scenario timed out, so none needed a rerun on its own.

## Deviations from Plan

### Auto-fixed Issues

None.

### Minor adjustments

- Scenario 4: the plan expected the rows to list `demo` uninstalled and `alpha` installed. The real run lists both under marketplace status `added`, with `alpha` first and a tally success count of 3. That fits the behavior: the sweep removes the marketplace record, and the rebuild adds it again. It does not contradict the plan, so the table records it.
- Task 3 adds a fourth step, `the reset has kept the file ... in the shared data ...`. It checks the text of the shared data file, as the plan allows ("by the step or by its own row"). With it, the listing table keeps one column.
- Commit messages were written to `plan-01-07/` under the session scratchpad, not the git directory. The worktree guard refuses compound git commands.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/plugin/reset-removal.feature
- FOUND: features/step_definitions/plugin/reset.steps.ts
- FOUND: 6d2780b5, edee7e77, bfbb4924 (ancestors of HEAD)
