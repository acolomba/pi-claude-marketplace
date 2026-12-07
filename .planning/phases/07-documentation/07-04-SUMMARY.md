---
phase: 07-documentation
plan: 04
subsystem: docs
tags: [codebase-map, reset, state-generation, legacy-fence]
status: complete
requires: []
provides:
  - "ARCHITECTURE.md and STRUCTURE.md that describe the reset module, the generation stamp, and the legacy fence, with no removed migration module"
affects:
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/STRUCTURE.md
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
decisions:
  - "The Reset Request Path sits after the Apply Request Path, before the bold State Management block, as the plan placed it"
  - "The agents-index row rule is restated from agents-index-io.ts: a row without the grant pair, or with a pair that does not match, is an AG-4 corruption and is dropped"
metrics:
  duration: "about 20 minutes"
  completed: 2026-12-07
requirements: [DOC-03]
actuals:
  tokens: 21000
  tasks: 3
  commits: 2
plan_head_before: 0a4f42d301af23fb76eb33a74285d952a1ae5bd5
plan_head_after: 6ad62737
---

# Phase 7 Plan 04: Codebase map after reset Summary

The architecture and structure maps now describe `/claude:plugin reset` (its module, its legacy readers, and its five-step request path), the `state.json` generation stamp with its load warning and command gate, the load order of `load.ts`, and the `local/no-legacy-name` fence. They name no removed migration module, MCP move, first-run config migration, or legacy console warning.

## What changed

- ARCHITECTURE.md: a `Orchestrators (reset)` component row; a Key Characteristics bullet for the generation stamp (GEN-01..03, RST-06); edge, orchestrators, bridges, and persistence layer text updated (`state-generation-gate.ts`, the reset and reload handlers, `reset/`, `reset/legacy/`, `state-generation.ts`, `recorded-servers.ts` as the one reader of stored servers with its UF-1 check, the agents-index row rule, the hooks `mcp_server` table through `recordedMcpServerNames`); the load flow rewritten in the order of `load.ts`; the apply flow names the MCP load step; a new `### Reset Request Path`; State Management names the config files as the source of truth; `reset` and `reload` in the subcommand list; the console exemption is `shared/debug-log.ts` only; a reset note in Network boundary; a new Legacy fence (RMV-07) constraint; the logging paragraph names only the `console.error` of `debug-log.ts`. Two diagram rows changed with their widths kept (82 and 74 characters with the newline).
- STRUCTURE.md: the orchestrators tree comment names reset; the edge, orchestrators, bridges, domain, persistence, and shared file lists match the directory listings (added `state-generation-gate.ts`, `reload`, `reset`, `option-withhold`, `reset/*.ts`, `reset/legacy/*.ts`, `state-generation.ts`, `state-generation-remedy.ts`; removed `mcp-migration`, `legacy-grant-form`, the domain `workflow-project-key.ts`, `migrate.ts`, `migrate-config.ts`, and the legacy reader wording).
- Both files: Analysis Date and footer set to 2026-12-07.

## Gate results (start -> end, start measured at 0a4f42d3, same values as the plan's 489ba827 baselines)

| Gate | Start | End |
| ---- | ----- | --- |
| ARCHITECTURE fence-name grep | 7 | 0 |
| ARCHITECTURE `legacy reader` | 2 | 0 |
| ARCHITECTURE `MREC-01/02` | 1 | 0 |
| ARCHITECTURE `orchestrators/reset` | 0 | 7 |
| ARCHITECTURE `^| Orchestrators (reset) ` | 0 | 1 |
| ARCHITECTURE `no-legacy-name` | 0 | 1 |
| ARCHITECTURE `state-generation` | 0 | 4 |
| ARCHITECTURE `^### Reset Request Path` | 0 | 1 |
| ARCHITECTURE `config-merge.ts   │` | 0 | 1 |
| Persistence diagram row width | 82 | 82 |
| Disk diagram row width (`mcp-adapter.json`) | 0 | 74 |
| STRUCTURE fence-name grep | 3 | 0 |
| STRUCTURE `legacy reader` | 1 | 0 |
| STRUCTURE domain bullet `workflow-project-key` | 1 | 0 |
| STRUCTURE `reset/legacy` | 0 | 1 |
| STRUCTURE `state-generation-gate` / `-remedy` / `option-withhold` | 0/0/0 | 1/1/1 |
| `2026-11-30` in each file | 2/2 | 0/0 |
| `2026-12-07` in each file | 0/0 | 2/2 |

`SKIP=npm-check pre-commit run --files` on both files exited 0; neither file is a build input, so the commit hook skipped `check:commit`.

## Deviations from Plan

None - plan executed exactly as written. The edits were applied by a script of exact, count-checked string replacements, so each replacement matched one place.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: .planning/codebase/ARCHITECTURE.md, .planning/codebase/STRUCTURE.md
- FOUND: commit 6ad62737 (docs: map the reset module and the removed migrations)
