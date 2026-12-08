---
phase: 07-documentation
plan: 03
subsystem: planning-records
status: complete
tags: [documentation, decisions, constraints, agents-md]
requires: []
provides:
  - "D-NBC-07 (NFR-2) and D-NBC-08 (NFR-10) rows and the amended constraint lines"
  - "D-NBC-09 and D-NBC-10, the GEN-01 and GEN-02 answers"
  - "AGENTS.md Recovery model, Network policy (NFR-5), and Containment lines identical to PROJECT.md's"
  - "superseded notes on GV-01 (GV-02 clause), D-MB-21, D-BG-701, D-BG-702, D-BG-801"
affects: [07-documentation]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - AGENTS.md
decisions:
  - "D-NBC-08 says no other command writes mcp.json, not that none reads it: the MCP collision check and info's built-in status still read it as Pi's and pi-mcp-adapter's server file"
  - "D-NBC-10 says the generation check reads both scopes whatever scope a command names, as edge/state-generation-gate.ts and edge/handlers/tools.ts do, instead of the plan's narrower 'a two-scope command refuses'"
metrics:
  duration: "about 25 min"
  completed: 2026-12-07
actuals:
  tokens: 36000
  tasks: 3
  commits: 1
plan_head_before: 7cd2e8caf269cd97961329770aacca79cc54f50a
plan_head_after: 57f60468
requirements: [DOC-03]
---

# Phase 7 Plan 03: Reset decisions and amended constraints Summary

PROJECT.md now records D-NBC-07 to D-NBC-10 (the amended NFR-2 and NFR-10, and the GEN-01 and GEN-02 answers), D-NBC-03 and D-NBC-05 match the shipped reset, five older rows name what supersedes them, and AGENTS.md carries the same NFR-2, NFR-5, and NFR-10 lines with no legacy console warning.

## Commits

| Task | Commit | Files |
| ---- | ------ | ----- |
| 1-3 (one commit, as the plan asks) | 57f60468 `docs: record the reset decisions and the amended constraints` | `.planning/PROJECT.md`, `AGENTS.md` |

## What changed

- Constraints, both files: the Recovery model line names `reset`, then `/reload`, for a scope of another generation (D-NBC-07). The Containment line gives `mcp.json` its new reason (only `reset` writes it) and names the former `projects/<key>/saved/` removal (RST-05, D-NBC-08). AGENTS.md's Network policy line is now PROJECT.md's, with the D-NBC-03 sentence and `reset` in the command lists. Both Output channel lines name the env-gated `console.error` of `shared/debug-log.ts` (OBS-01) instead of the removed IL-3 warning. Both lifecycle lists name `reset`.
- AGENTS.md's Containment line now also carries the D-SG-03 sentence and the D-LOC-01 workflow sentence, because the plan makes it a byte copy of PROJECT.md's line.
- Current Milestone gets a `**Status (2026-12-07):**` paragraph, Current State gets an in-progress paragraph, and the footer gets the D-NBC-07 to D-NBC-10 line.

## D-NBC-01 to D-NBC-06 drift check

| Row | Result |
| --- | ------ |
| D-NBC-01 | No drift. Checked: scope order project then user (`reset.ts`), the sweep's removal set, the `Reset` label (`reset.messaging.ts`), the `/reload` hint through `reportPasses`, the help line `reset [--scope user\|project] [--keep-data]` (`edge/router.ts`). |
| D-NBC-02 | No drift. `clearExtensionRoot` keeps the lock and `data/`, and without `keepData` removes every child of `data/` but `_shared`. |
| D-NBC-03 | Fixed: the last sentence is now "AGENTS.md carries the same NFR-5 wording." The `NETWORK_SEAMS` claim holds (no reset module names a git surface). |
| D-NBC-04 | No drift. `createRebuildScopePass` is in `orchestrators/reconcile/apply.ts`; `installAsDeclared` turns off `applyDefaultEnabled` and turns on `honorDeclaredDisabled` (`install-flow-ledger.ts`). |
| D-NBC-05 | Fixed, five changes. (1) "read without the MIG-01 first-run write" became "read directly, before any write". (2) The rootless sweep also removes marked `mcp.json` entries, and a layer gap (not only an invalid config) leaves the scope untouched (`sweepWithoutRoot`, `configStopsReadPass`). (3) The pre-write check reads the marked `mcp.json` entries as well as the `mcp-adapter.json` ones. (4) "an unreadable `mcp.json`" joins the refusal list (`readLegacyMcp`). (5) The config write also needs a local config that is not invalid (`projectedConfig`). The rationale sentence about `readPassForScope` and the removed migration became "The rebuild's read pass runs only after the sweep, so the pre-check reads the merged config itself." Changes 2, 3, and 5 go beyond the plan's list; each follows `sweep.ts`. |
| D-NBC-06 | No drift. The rationale's history mention of the MIG-01 write stays, as the plan says. |

## Superseded notes

All five notes are in the status cells only. A script confirmed that each row's decision and rationale cells are byte-identical to the base commit.

- GV-01: "✓ Good. GV-02 superseded 2026-12-05 by RMV-06 ..." Worded "no code keeps the GV-02 readings of the three record forms" instead of "no code reads the three record forms", because a reader still loads such a record; what 06-01 removed is the special reading of each form.
- D-MB-21: as planned. Checked: `bridges/mcp/collision-slots.ts` lists `<scopeRoot>/mcp.json` as a pi-mcp-adapter source, and `load.ts` moves nothing out of `mcp.json`.
- D-BG-701: as planned. Checked: `earlier-state.ts` reads schema version 1, 2, 3, or none and projects a config only when the base config is absent.
- D-BG-702: as planned.
- D-BG-801: as planned. Checked: `declaredEntry` in `earlier-state.ts` writes `{ enabled: false }` for a user-disabled record and `{}` for a dependency-held one, and leaves out a dependency-only plugin (D-BG-801 to D-BG-803). It reads the flags itself, not through the ENBL-05 predicate the old row names; the note says "by the same rule", which holds for the output.

Older Key Decisions rows that still name removed behavior and were left as they are (outside this task): D-21-04, D-77-01, D-BG-802, D-BG-808, D-BG-901, D-BG-904, D-BG-906, D-BG-907, D-CF6-02, D-MB-04, D-MB-12, D-P3-01, D-PG10-25, D-PG1-12, D-PG9-01, D-SG-11, D-UTR-07. They match a grep for `AMIG-0`, `MIG-01`, `persistence/migrate`, `IL-3`, `buildConfigFromState`, `MREC-02`, `legacy-grant-form`, or `sha-<12`; some may only mention the removed item as history. The `## Context` section (the v1.3 user-contract bullet) still names the `persistence/migrate.ts` `console.warn`.

## Deviations from Plan

### Wording changed to match the code

**1. [Rule 1 - Accuracy] D-NBC-08 says "no other command writes" `mcp.json`**
- **Found during:** Task 2
- **Issue:** The plan's text says no other command reads or writes the file. `bridges/mcp/collision-slots.ts` (the install collision check) and `orchestrators/plugin/info-mcp-status.ts` (`info`'s built-in status) still read `<scopeRoot>/mcp.json` as the user's server file.
- **Fix:** The row says no other command writes it and names those two reads.

**2. [Rule 1 - Accuracy] D-NBC-10 states the gate's real reach**
- **Found during:** Task 3
- **Issue:** The plan says a two-scope command refuses when either scope is of another generation. `edge/state-generation-gate.ts` and `edge/handlers/tools.ts` read both scopes for every non-exempt command, whatever scope it names.
- **Fix:** The row says the check reads both scopes whatever scope the command names, and names each such scope.

**3. D-NBC-05 extra drift fixes** (changes 2, 3, and 5 in the table above), each traced to `sweep.ts`.

### Beyond 07-CONTEXT.md

- The former-directory clause of D-NBC-08 and of the Containment line is a planner addition beyond 07-CONTEXT.md (RST-05, `orchestrators/reset/legacy/former-workflows.ts`).
- D-NBC-09 and D-NBC-10 go beyond 07-CONTEXT.md: they record the Phase 3 answers (03-CONTEXT.md) that the ROADMAP rule requires.

### Other

- D-NBC-08's decision text does not quote the old phrase for `mcp.json`, because the plan's gate requires zero matches of it in PROJECT.md.
- GV-01's status cell lost its trailing padding spaces; the markdown is unchanged.

## Gate results

End values were measured on the committed tree. Start values are the plan's, measured at 489ba827; the base 7cd2e8ca adds only the phase's plans on top of it, so they were not measured again.

| Gate | Start | End |
| ---- | ----- | --- |
| `^\| \*\*D-NBC-` rows | 6 | 10 |
| D-NBC-07, D-NBC-08, D-NBC-09, D-NBC-10 rows | 0 each | 1 each |
| Recovery model, Containment, NFR-5 diffs (AGENTS.md vs PROJECT.md) | 0 / 2 / 2 lines | 0 / 0 / 0 |
| `kept for legacy entries` in AGENTS.md / PROJECT.md | 1 / 1 | 0 / 0 |
| Output channel `IL-3` in AGENTS.md / PROJECT.md | 1 / 1 | 0 / 0 |
| Output channel `OBS-01` in AGENTS.md / PROJECT.md | 0 / 0 | 1 / 1 |
| `reinstall, reset, marketplace add` in each file | 0 | 1 |
| Containment roots in AGENTS.md | 4 | 5 (the four roots plus `<scopeRoot>/workflows/` from the copied D-LOC-01 sentence) |
| D-NBC-05 `MIG-01\|migrateFirstRunConfig` | 1 | 0 |
| D-NBC-05 ``unreadable `mcp.json` `` | 0 | 1 |
| D-NBC-03 `documentation phase` | 1 | 0 |
| D-NBC removed-name pattern | 2 | 1 (D-NBC-06's history mention) |
| Five superseded-note gates | 0 each | 1 each |
| Three history guards (GV-02 clause, D-MB-21 title, D-BG-702 text) | 1 each | 1 each |
| Current Milestone `**Status (` / Current State names milestone / footer | 0 / 0 / 0 | 1 / 2 / 1 |
| Fence pattern in AGENTS.md | 1 | 0 |
| `SKIP=npm-check pre-commit run --files AGENTS.md .planning/PROJECT.md` | - | exit 0 |

Neither file is a build input, so the commit hook ran no npm check; the phase gate `npm run check` after the wave merge covers the rest.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: .planning/PROJECT.md, AGENTS.md
- FOUND: 57f60468 is an ancestor of HEAD
