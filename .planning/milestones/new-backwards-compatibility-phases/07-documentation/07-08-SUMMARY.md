---
phase: 07-documentation
plan: 08
subsystem: docs
tags: [prd, documentation, reset, generation]
status: complete
requires: []
provides:
  - "PRD rules that state no removed migration (PU-6, ST-1, ST-4, ST-5, MC-10, SC-2, IL-3 retired, NFR-2, NFR-5, NFR-10)"
affects:
  - docs/prd/pi-claude-marketplace-prd.md
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/prd/pi-claude-marketplace-prd.md
decisions:
  - "IL-3 keeps its ID and is marked retired by RMV-01; the OBS-01 debug log is named as the one console call left"
  - "ST-1 names no schemaVersion number, because the next change to a derived format raises it (GEN-01)"
requirements:
  - DOC-03
metrics:
  duration: "about 20 minutes"
  completed: 2026-12-07
actuals:
  tokens: 4000
  tasks: 3
  commits: 1
plan_head_before: 355edad590ebc0449a03e425c31a6dcae0b9ab58
plan_head_after: 65e6f4b7
---

# Phase 7 Plan 08: PRD rules without the removed migrations Summary

The PRD no longer requires the load-time `state.json` conversions, the console warning for them, or the `/reload` move of `mcp.json` entries. Each changed row keeps its ID and cites the requirement or decision that changed it.

## Rows changed

| Row | Now states | Cites |
|-----|------------|-------|
| Section 4 bridge-file list, `<scope>/mcp.json` | holds only entries of releases before 0.20.0; only `reset` writes it | RST-05 |
| PU-6 | uninstall reads `resources.agents` and `resources.mcpServers` as written; no code fills one; uninstall refuses another generation's scope until `reset` | GEN-05, RMV-01, GEN-03 |
| MC-10 | `reset` removes every marked `mcp.json` entry, keeps the rest, deletes an empty file; no other command writes it, and install, update, uninstall do not read it | RST-05, RMV-03 |
| SC-2 | only `reset` writes `<scopeRoot>/mcp.json` | RST-05, D-NBC-08 |
| ST-1 | `schemaVersion` names the generation; this build reads and writes only its own; another value is skipped at load and refused by every command except `reset` and `help` | GEN-01, GEN-02, GEN-03 |
| ST-4 | marketplace records MUST carry `manifestPath`, `marketplaceRoot`, `lastSuccessfulManifest`; no load derives one | RMV-01 |
| ST-5 | plugin records MUST carry `resources.agents` and `resources.mcpServers`; no load fills one | GEN-05, RMV-01 |
| IL-3 | retired; the one console call left is the env-gated `console.error` of `shared/debug-log.ts` | RMV-01, OBS-01 |
| Section 9.1 diagram, `mcp/` subgraph | `legacy.ts` node deleted (it had no edges) | -- |
| Section 9.2 tree, `mcp.json` line | `# entries of releases before 0.20.0; only reset writes it (RST-05)` | RST-05 |
| NFR-2 | `apply`, then `/reload` (APL-D2); another generation's scope needs `reset`, then `/reload` | APL-D2, D-NBC-07 |
| NFR-5 | `reset` added to the callers that reuse the network operations | D-NBC-03 |
| NFR-10 | `mcp.json` parenthetical: only `reset` writes it, to remove the entries an earlier release marked | D-NBC-08 |

## Stale rows left as they are

- **AG-5**: already current (only `reset` removes the pre-0.10 agent files, RST-05, RMV-05). Kept as the plan says.
- **Section 12 representative test list** (rows "Plugin uninstall" and "State & migration"): still names the deleted "legacy state" uninstall tests. The plan leaves the test list for a later change.
- **Section 6.9 heading** "State Persistence, Migration & Concurrency": left, because renaming it changes the table-of-contents anchor and the section still covers state persistence; a later edit can rename both together.
- **ST-2 and ST-3 field lists**: they omit fields that drifted for reasons outside this milestone (for example `lastSuccessfulManifest` in ST-2, which ST-4 now names).
- **NFR-11**: names peer range `>=1.0.0`, while the project pins `>=1.5.1` (D-PG1-15). Outside this milestone.
- **Agent rename paragraph after AG-12** ("Update and reinstall MUST migrate previous indexed agent names..."): a rename on update and reinstall, not a load-time migration and not in the RMV list. Left.

## Gate results

All gates measured on the worktree tree (HEAD 355edad5) before the edit and after it.

| Gate | Start | End | Expect |
|------|-------|-----|--------|
| `AMIG-0` | 3 | 0 | ==0 |
| `moves them` (-w) | 2 | 0 | ==0 |
| `migration window` | 2 | 0 | ==0 |
| `mc_leg` | 1 | 0 | ==0 |
| `D-NBC-08` | 0 | 2 | >=1 |
| `RST-05` | 1 | 5 | >=3 |
| `^| **MC-10**` | 1 | 1 | >=1 |
| `migrateLegacyMarketplaceRecords` | 1 | 0 | ==0 |
| `console.warn` (regex) | 1 | 0 | ==0 |
| `load-time-migrated` | 2 | 0 | ==0 |
| `load-time-normalized` | 1 | 0 | ==0 |
| `schemaVersion: 1` | 1 | 0 | ==0 |
| `GEN-01` | 0 | 1 | >=1 |
| `RMV-01` | 0 | 4 | >=1 |
| `OBS-01` | 0 | 1 | >=1 |
| `^| **IL-3**`, `^| **PU-6**`, `^| **AG-5**` | 1 each | 1 each | >=1 |
| `D-NBC-07` / `D-NBC-03` / `APL-D2` | 0 / 0 / 0 | 1 / 1 / 1 | >=1 |
| `Their apply, reset, install, and autoupdate callers` | 0 | 1 | >=1 |
| Task 3 fence-name gate (outside AG-5 and IL-3 rows) | 3 | 0 | ==0 |
| `SKIP=npm-check pre-commit run --files docs/prd/...` | -- | exit 0 | exit 0 |
| `git status --porcelain -- docs/prd/...` | -- | empty | empty |

## Deviations from Plan

**1. [Rule 1 - Bug] `console.warn` gate matched the new IL-3 wording**
- **Found during:** Task 2
- **Issue:** the gate's `.` is a regex wildcard, so "its console warning" matched `console.warn`.
- **Fix:** reworded IL-3 to "the warning it wrote to the console".
- **Files modified:** docs/prd/pi-claude-marketplace-prd.md
- **Commit:** 65e6f4b7

Otherwise the plan ran as written. The three tasks edit one file and the plan asks for a single commit, so there is one commit, not one per task.

## Judgement calls

- PU-6: the plan's "refused until `reset`" became active voice, "Uninstall refuses a scope that another generation of the extension wrote, until `reset` runs (GEN-03)", for the simple-english pass.
- NFR-2: kept the PRD's MUST wording ("MUST suffice") while matching the PROJECT.md text.
- The release boundary "before 0.20.0" follows `orchestrators/reset/legacy/mcp-json.ts` (releases 0.1.0 to 0.19.x wrote plugin servers into `mcp.json`).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
