---
phase: 01-reset-command
plan: 01
subsystem: planning-docs
tags: [project-decisions, nfr-5, reset]

requires: []
provides:
  - "D-NBC-01..05 Key Decisions rows in .planning/PROJECT.md"
  - "NFR-5 constraint text that names reset beside apply"
affects: [reset-command code plans that cite D-NBC IDs, the milestone documentation phase that carries NFR-5 to AGENTS.md]

actuals:
  tokens: 3750
  tasks: 2
  commits: 2
plan_head_before: 6b865f1cdd0f1cbe2a1f3b3a2f31af04907a2ff3
plan_head_after: 29a3aea9e9a5a74786ffc551e76f5e4d6abcb5f6

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/PROJECT.md

key-decisions:
  - "D-NBC-01: /claude:plugin reset is a recorded divergence from Claude Code (2.1.337 has no reset subcommand)"
  - "D-NBC-02: --keep-data keeps the whole data/ tree; data/_shared/ is always kept; USRCFG-01 should keep typed values in the config"
  - "D-NBC-03: reset may use the network as apply does (amends NFR-5)"
  - "D-NBC-04: the rebuild installs as declared and never writes a config"
  - "D-NBC-05: reset validates a scope before its first deletion and removes state.json last"

patterns-established: []

requirements-completed: [RST-01, RST-04]

duration: 3min
completed: 2026-12-05
status: complete
---

# Phase 1 Plan 01: Reset Command Decisions Summary

**PROJECT.md now records the five D-NBC decisions behind `/claude:plugin reset` (upstream divergence with Claude Code 2.1.337 evidence, the RST-04 `--keep-data` answer, the NFR-5 amendment, rebuild-as-declared, and fail-closed removal order), and the NFR-5 constraint names `reset` beside `apply`.**

## Performance

- **Duration:** about 3 min
- **Started:** 2026-12-05T23:06:37Z
- **Completed:** 2026-12-05T23:08:39Z
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments

- D-NBC-01 row: the reset command surface, what it removes per scope, the `Reset` cascade, no confirmation prompt, and the upstream evidence (the `claude plugin --help` subcommand list of 2.1.337, the binary grep, the CLI reference table).
- D-NBC-02 row: answers RST-04. `--keep-data` keeps `<extensionRoot>/data/`; `data/_shared/` is always kept; no typed option value exists (D-PG10-04, D-PG10-23); USRCFG-01 should keep typed values in the config.
- D-NBC-03 row plus the NFR-5 amendment: one new sentence, and `reset` added to the package-manager list, the per-commit-copy submodule list, and the marketplace-clone list. The MUST NOT lists are unchanged.
- D-NBC-04 row: `createRebuildScopePass`, no DFEN-04 stamp, `honorDeclaredDisabled` for a declared `enabled: false` plugin with no record, and the divergence from `apply` for a bare entry.
- D-NBC-05 row: validation before the first deletion, the four refusal cases, the removal order with `state.json` last, convergence after a partial sweep or rebuild, and when `Reset: nothing to change.` prints.

## Task Commits

1. **Task 1 (tracer): D-NBC-01..03 and the NFR-5 amendment** - `1d7de10a` (docs)
2. **Task 2: D-NBC-04 and D-NBC-05** - `29a3aea9` (docs)

## Files Created/Modified

- `.planning/PROJECT.md` - five Key Decisions rows after D-MSN-01, and the amended NFR-5 constraint line.

## Verification

- `grep -c '^| \*\*D-NBC-0[1-5] ' .planning/PROJECT.md` = 5.
- Each D-NBC row splits into exactly 3 cells with `awk -F' [|] '`.
- `grep 'Network policy (NFR-5)' .planning/PROJECT.md | grep -o 'reset' | wc -l` = 4.
- `honorDeclaredDisabled` and `Reset: nothing to change.` each appear once.
- The rows sit between the D-MSN-01 row and `## Evolution`.
- `SKIP=npm-check pre-commit run --files .planning/PROJECT.md` passed. The file is not a build input, so the commit hook skipped `npm run check:commit`.

## Decisions Made

- Row context tag: `new-backwards-compatibility, 2026-12-05` (the milestone name and date), following the existing rows' first-cell format.
- Pipe characters inside table cells (`user\|project`, `init\|new`, and so on) are escaped as `\|`, as other rows in the table do, so each row keeps three cells.
- D-NBC-03 lists RST-03 as its requirement, because the network use comes from the rebuild.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: .planning/PROJECT.md (5 D-NBC rows, amended NFR-5)
- FOUND: 1d7de10a
- FOUND: 29a3aea9
