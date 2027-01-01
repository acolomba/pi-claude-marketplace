---
phase: 05-plugin-names-manifest-and-catalog
plan: "04"
subsystem: validation
tags: [manifest, catalog, hooks, mcp]
requires:
  - phase: 05-03
    provides: Shared manifest field checks and refusal notes
provides:
  - Component path rules shared by catalog entries and plugin.json
  - Catalog hook event validation
  - Evidence for mcp.behavior.path-without-a-dot
affects: [plugin-resolver, catalog, plugin-info, mcp-servers]
actuals:
  tokens: 51385
  tasks: 3
  commits: 3
  plan_head_before: 27f68f03cbc2d9420ad2d793d2be477502353146
  plan_head_after: a0673625ca14a8be8e9a6e540b378ab6f5f2b315
tech-stack:
  added: []
  patterns: [Shared field rules before containment checks]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/plugin.ts
    - extensions/pi-claude-marketplace/domain/components/mcp.ts
    - extensions/pi-claude-marketplace/domain/mcp-resolution.ts
    - extensions/pi-claude-marketplace/domain/component-paths.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/plugin/list.feature
    - parity/mcp-servers.json
key-decisions:
  - "D-CPL5-08 requires exact path spelling and checks event names only in catalog entries."
patterns-established:
  - "Check types, then paths, then catalog event names. Report a fixed rule without the input."
requirements-completed: []
coverage:
  - id: D1
    description: Catalog path faults show the field and rule while other entries still install.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/list.feature#An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install"
        status: pass
      - kind: integration
        ref: features/skill/root-source-entries.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Both readers check path prefixes and suffixes with skills and MCP exceptions.
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/domain/components/plugin.test.ts
        status: pass
      - kind: integration
        ref: "features/mcp-server/sources.feature#A server reference without ./ makes the plugin unavailable"
        status: pass
    human_judgment: false
  - id: D3
    description: Catalog entries reject unknown events and wrappers. The MCP ledger cites the refusal scenario.
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/domain/components/plugin.test.ts
        status: pass
      - kind: integration
        ref: features/hook/sources.feature
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
    human_judgment: false
duration: 36 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 04: Component paths and catalog hook events Summary

**Invalid component paths and unknown catalog hook events now give `{invalid manifest}` with a field and a fixed rule.**

## Performance

- Started 2026-12-28T04:14:17Z
- Completed 2026-12-28T04:51:00Z
- Duration 36 min
- Tasks 3
- Files modified 35

The token estimate uses the Git diff alone at four characters per token. It excludes reads and verification logs.

## Accomplishments

- A bad catalog path leaves the other plugins available. The refused stub carries no component path.
- Catalog entries and `plugin.json` share the prefix and suffix checks, including `.` for skills and bundle addresses for MCP.
- Catalog hooks reject unknown events and wrappers. The MCP ledger, compatibility guides, PRD, output catalog, changelog and project records describe the rules.

## Task Commits

1. `295395406` feat: refuse a catalog entry whose path does not start with ./
2. `149146e2e` feat: validate component paths and file extensions in plugin manifests
3. `a0673625c` feat: refuse a catalog entry with an unknown hook event

## Files Created/Modified

`domain/components/plugin.ts` holds PATH_RULES and EXPERIMENTAL_PATH_RULES. `domain/components/mcp.ts` exports isMcpBundle. The resolver and info changes preserve containment. Six feature files and thirteen unit test files exercise the changes. The documentation and ledger changes include both generated pages.

## Decisions Made

D-CPL5-08 awaits maintainer review. It amends D-PG4-01, D-CF6-01 and D-RG2-02. Only a bundle address permits surrounding whitespace. Local paths retain every character. A path such as `./../b` passes the spelling check. The resolver still refuses escapes except for a listed skill of a root-source entry, which it drops with a warning. PATHCLIMB-01 tracks the difference from Claude Code. MCPREF-01 is closed. AGTINFO-01 still covers agent file discovery in info.

## Callers and safety review

- `refuseFaultyEntries` calls `entryFault`, which calls `manifestFault` before the catalog hook check. `readOpenedManifest` calls `refusedManifestNote`, which checks the name and calls `manifestFault`. Install receives the fixed refusal. No new path or event fault quotes author text.
- MCP array and single references reach `readReferencedMcp`. It still calls `locateReference` before the bundle check or a file read. The same bundle predicate serves the field rule.
- Info lists resolved or lenient component directories through `discoverComponentFiles`. `rootSourceLenientSkillPaths` checks each listed skill with `containedRelativePath` before directory reads. The spy case still proves an escaping agent file is never read. No resolver containment rule changed.
- `readPathOrArray` serves commands, strict components and root-source skills. Its direct callers retain their empty-value behavior.

## Verification

All eight new or changed expectations failed before implementation.

- The entry with `../b` showed unsupported source and version 1.0.0.
- The agents folder was available. The hook text file was partially available with unsupported hooks. The bare command in plugin.json was available. A bare MCP file installed with info severity and required reload. Enable exposed the final segment x.json in a malformed hooks.json cause.
- An unknown catalog event was partially available with unsupported hooks. A wrapper was unavailable with unsupported hooks.

On Node 26.15.1 all three commit hooks passed. The tracer passed 93 scenarios twice. Tasks 2 and 3 passed 78 and 79 scenarios respectively. All three automated commands exited 0 again at `a0673625c` with 98, 80 and 79 adapter scenarios. These runs overlap. The extra adapter run passed 167 scenarios in info, install, update, reserved names and hook configuration. Built-in MCP sources and invalid configs passed 19 scenarios. Other areas and the combined gate belong to the orchestrator.

All 16 numeric acceptance checks matched. The documentation search found no current claim that a bare component path loads. `npm run --silent check:static` passed including Fallow, parity and the feature check of 3,918 scenarios and 850 step definitions. Direct coverage reached 100% of lines, branches and functions for each changed source in key-files and every other pair in the three verification commands.

| Test module | Before | After |
| --- | ---: | ---: |
| domain/components/plugin | 175 | 538 |
| domain/components/mcp | 18 | 25 |
| domain/mcp-resolution | 61 | 62 |
| domain/plugin-resolver | 271 | 271 |
| orchestrators/plugin/info | 388 | 388 |
| orchestrators/plugin/install-flow-ledger | 332 | 332 |
| orchestrators/plugin/install-outcome | 153 | 153 |
| orchestrators/plugin/reinstall-flow | 179 | 179 |
| orchestrators/plugin/update-flow | 301 | 301 |
| orchestrators/plugin/update-swap | 433 | 433 |
| orchestrators/plugin/update-preflight | 103 | 103 |
| orchestrators/plugin/list-flow | 141 | 141 |
| orchestrators/plugin/enable-disable | 240 | 240 |

The ledger has 1,384 rows, 561 open and 343 shipped. Of 63 MCP rows, open fell from 33 to 32 and shipped rose from 15 to 16. Five rows still name PMCP-02.

## Deviations from Plan

**[Rule 3 - Generated index]** Task 3 also changed `docs/parity/README.md`. The renderer updated the MCP counts and the parity gate requires that page. Verified by `check:parity` in `a0673625c`. One additional generated file, no additional behavior.

The real tree uses `manifestFault` and `refusedManifestNote` instead of the draft's shared helper. The project requires conventional subjects without plan IDs. The subject-based evaluation query found no matches, so the worktree ledger and Git ancestry verify the commits.

## Issues Encountered

The first direct coverage run found an unreachable command-map branch. Filtering the already validated objects removed it. The first hook required a blank line between test loops. The retry passed. No package installation or lockfile change was needed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for subsequent plans. The full plan path in `requirements.ready-ids` leaves PMNF-04 blocked by sibling plans. The orchestrator owns shared state and the roadmap.

## Self-Check: PASSED
