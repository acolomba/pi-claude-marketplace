---
phase: 07-documentation
plan: 07
subsystem: docs
status: complete
tags: [documentation, output-catalog, mcp, removed-migrations]
requires: []
provides:
  - "docs/output-catalog.md documents no notice of the removed AMIG-01 leftover cleanup or the load-time mcp.json move"
  - "the AFILE-04 and AFILE-02 sections say that only reset writes the scope's mcp.json (RST-05, RMV-03, D-NBC-05)"
affects: []
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/output-catalog.md
decisions:
  - "The rest of each AFILE paragraph stays as written; the AFILE-02 replacement is two sentences: the notice names only mcp-adapter.json (RMV-03), and reset refuses an unreadable mcp.json with one failed row for the scope (D-NBC-05)"
  - "The step-5 sweep found no further passage to correct: the remaining mcp.json mentions are the built-in MCP rows about the user's own mcp.json servers, the .mcp.json plugin-file reference, and the new AFILE-04/AFILE-02 sentences"
metrics:
  duration: "about 35 min"
  completed: 2026-12-07
actuals:
  tokens: 8400
  tasks: 3
  commits: 1
plan_head_before: 96eb6bb1c1fa30c06732e20b1ba477b353021c25
plan_head_after: 0c0fc9e2
---

# Phase 7 Plan 07: Output catalog without the removed migration notices Summary

The output catalog no longer documents the six notices that no code sends (the AMIG-01 old-settings notice and the five blocks of the load-time `mcp.json` move), and its MCP config sections now say that only `reset` writes `mcp.json`.

## What changed in docs/output-catalog.md

Deleted (all under `## Out-of-band notifications`):

- `### Old MCP server settings removed (AMIG-01)` with the `mcp-leftover-removed` block.
- `### Plugin MCP servers moved out of mcp.json (AMIG-01, AMIG-03)` (`mcp-migration-moved`).
- `### Plugin MCP server move stopped (AMIG-03)` (`mcp-migration-stopped`).
- `### Plugin MCP servers left in mcp.json (AMIG-01, AMIG-04)` (`mcp-migration-left-in-place`).
- `### Plugin MCP servers removed from mcp.json (AMIG-01, AMIG-03)` (`mcp-migration-removed`, `mcp-migration-unfinished`).

Prose changed (no fenced block changed):

- `### MCP config comments removed (AFILE-04)`: `reset` joins the command list, and the sentence about staging commands rewriting `mcp.json` now says only `reset` writes the scope's `mcp.json` when it removes the entries an earlier release marked there (RST-05).
- `### MCP config left unchanged (AFILE-02)`: the staging-command `mcp.json` sentence now says the notice names only `mcp-adapter.json` (RMV-03), and that `reset` shows one failed row and changes nothing in a scope whose `mcp.json` it cannot read (D-NBC-05).
- `### MCP server tool rules not enforced (ANAME-07)`: dropped the sentence about the reload migration notice.
- `<reload>` paragraph: the background update notice alone follows the one-shot rule (the MCP move rows are gone).
- Prune rollback paragraph: the list of shared files outside the state lock is now `mcp-adapter.json` and the agents index.
- `info` MCP status paragraph: dropped the two sentences about servers the reload move wrote or left in place (D-05-15).
- `### A layer declares a plugin without its marketplace (LAYER-06)`: dropped the last sentence about the first-run config write (MIG-01).

Before deleting, a search of `extensions/`, `test/`, and `features/` found no `mcp-leftover-removed` or `mcp-migration-` state. The AFILE text was checked against `bridges/mcp/stage.ts`, `bridges/mcp/unstage.ts`, `bridges/mcp/option-withhold.ts`, `orchestrators/reset/legacy/mcp-json.ts`, `orchestrators/reset/sweep.ts`, and `orchestrators/plugin/prune-rollback.ts`.

## Gate results (start on 96eb6bb1, end on 0c0fc9e2)

| Gate | Start | End |
| --- | --- | --- |
| `catalog-state: mcp-leftover-removed` | 1 | 0 |
| `reload migration` | 2 | 0 |
| `catalog-state: mcp-migration` | 5 | 0 |
| `^### Plugin MCP server` | 4 | 0 |
| `^<!-- catalog-state: ` | 362 | 356 |
| fence-name / removed-ID regex | 16 | 0 |
| `MCP move rows` | 1 | 0 |
| `reload move` | 1 | 0 |
| `first-run migration` | 1 | 0 |
| `` `mcp-adapter.json`, `mcp.json` or the agents index `` | 1 | 0 |
| AFILE-04 section `reset` | 0 | 1 |
| AFILE-02 section `RMV-03` | 0 | 1 |
| guards: caFile heading, `mcp-tool-rules-unenforced`, Background update heading, `overridden by mcp.json`, `## Out-of-band notifications` | 1 each | 1 each |

The start values match the plan's baselines measured at 489ba827.

- `npm run test:architecture`: exit 0 after Task 1 and after Task 3.
- `SKIP=npm-check pre-commit run --files docs/output-catalog.md`: exit 0.
- Commit hook `npm run check:commit`: the first attempt failed only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". That file passed alone (44/44), and the retried commit passed `check:commit` in full.

## Deviations from Plan

None. The plan was executed as written. The three tasks went into one commit, as Task 3 directs.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- docs/output-catalog.md exists, and commit 0c0fc9e2 is an ancestor of HEAD.
