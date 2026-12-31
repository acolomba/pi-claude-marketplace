---
phase: 01-persistent-browser-and-first-install
plan: "02"
subsystem: testing
tags: [pi, tui, pty, xterm, differential-testing]
requires: []
provides:
  - Independent Pi sessions for the pinned browser and the production extension
  - E1 and I1 fixture data, input sequences and a styled cell comparator
  - Private replay records and sensitivity checks for changed and missing frames
affects: [01-03, 01-04, 01-05]
actuals:
  tokens: 12194
  tasks: 2
  commits: 4
plan_head_before: 0d658d5f414eb07c27e8fc6856267b05f82e6cc5
plan_head_after: fdffa28c59a2b08ba06f72b4b6d174ecf3ea1a97
tech-stack:
  added: []
  patterns:
    - Materialize the pinned tree privately and share only neutral fixture facts.
    - Replay PTY output and resize events into styled terminal cells.
key-files:
  created:
    - scripts/tui-reference.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
  modified:
    - features/lib/pi-rpc.ts
    - features/lib/pi-tui.ts
    - .fallowrc.json
key-decisions:
  - Only the isolated reference TUI can replace the production entry with the known wrapper.
  - Stop each live journey at its first unexplained difference and retain both sides.
  - Record the color-free projection separately from a real NO_COLOR run.
patterns-established:
  - Verify the comparator with captured pinned frames and individually altered copies.
  - Record each approved temporary change by case, transition, cells, decision and expiry.
requirements-completed: [PBV-01, PBV-02]
coverage:
  - id: D1
    description: E1 and I1 open in distinct reference and production Pi terminals.
    requirement: PBV-01
    verification:
      - kind: integration
        ref: "node scripts/tui-reference.mjs --probe"
        status: pass
      - kind: integration
        ref: 'node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-tui-pty.test.ts test/architecture/pi-tui-screen.test.ts test/architecture/pi-tui-resize.test.ts'
        status: pass
    human_judgment: false
  - id: D2
    description: The comparator accepts clean controls and rejects altered cells, order and missing evidence.
    requirement: PBV-01
    verification:
      - kind: integration
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
    human_judgment: false
  - id: D3
    description: Replay records preserve the two frames and inputs needed to diagnose production drift.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
      - kind: manual_procedural
        ref: "I1-120x40-dark-color/{run,hosts,0-expected,0-actual}.json and the control mutation reports"
        status: pass
    human_judgment: true
    rationale: The diagnostic pair shows the pre-cutover picker. Product parity still needs the replacement browser and public scenario evidence.
duration: 26min
completed: 2026-12-21
status: complete
---

# Phase 1 Plan 2: Independent Pi Browser Comparison Summary

**Two isolated Pi terminals replay the same fixture against the pinned browser and production. The comparator saves the first differing styled cell and the inputs that produced it.**

## Performance

- **Duration:** 26 min
- **Started:** 2026-12-21T02:52:02Z
- **Completed:** 2026-12-21T03:18:48Z
- **Tasks:** 2
- **Files modified:** 6, including 3 new scripts
- **Runtime:** Node v26.15.1
- **Production revision:** `fdffa28c59a2b08ba06f72b4b6d174ecf3ea1a97`
- **Reference pin:** `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`

## Accomplishments

- E1 and I1 open in distinct reference and production Pi terminals. The reference reads the verified Git archive. Production builds its local fixture through Pi commands in a separate home.
- The comparator accepts clean controls and rejects altered cells, order and missing evidence. It checks wide continuations, combining marks and row boundaries at 79 and 80 columns.
- Replay records preserve both frames and inputs, terminal events, revisions, dimensions, appearance and the first difference. The evidence directories are private and temporary.

## Task Commits

1. **Task 1 RED: Require an isolated browser reference entry** - `509df71f2` (test)
2. **Task 1 GREEN: Launch the pinned browser beside a real Pi session** - `3e2166f04` (feat)
3. **Task 2 RED: Expose missed focus changes on identical text** - `a537ba384` (test)
4. **Task 2 GREEN: Compare styled terminal cells and retain paired evidence** - `fdffa28c5` (feat)

## Files Created/Modified

- `scripts/tui-reference.mjs` verifies the pin and imports, wraps BrowserPrototype, runs the isolation probe and cleans up the pair.
- `scripts/tui-browser-cases.mjs` describes the empty E1 and local I1 fixtures, input sequences, sizes and appearances.
- `scripts/tui-compare.mjs` replays output and resize events, compares cells, limits approved changes and records failures.
- `features/lib/pi-rpc.ts` limits the alternative extension entry to the reference wrapper for a TUI.
- `features/lib/pi-tui.ts` passes the reference option through isolated PTY startup.
- `.fallowrc.json` identifies the three standalone test tools as support entries.

## TDD Gate Compliance

Both RED reports passed `gsd_run check tdd-red-evidence` with `RED_EVIDENCE_OK`. Each target executed and failed on its intended assertion. Git ancestry confirms that each GREEN follows its RED. The project requires descriptive commit scopes, so a numeric scope search alone misses these commits. No separate refactor was needed.

- **Task 1 RED.** `node --test-reporter=tap scripts/tui-reference.mjs --probe` exited 1. “the reference terminal loads only the browser wrapper” found the production `index.ts` where it expected the wrapper. Restricting entry substitution to the reference session made the probe pass.
- **Task 2 RED.** `node --test-reporter=tap scripts/tui-compare.mjs --self-test` exited 1. “focus styling on identical text changes the comparison” changed inverse styling on the selected formatter in a captured I1 frame. The glyph stayed the same and the plain line comparison missed the change. Styled cell comparison detected it.

## Verification

The following results are from the committed worktree at `fdffa28c5` on Node v26.15.1. The normal commit hooks passed for all four task commits.

| Scope | Command | Exit | Result |
| --- | --- | --- | --- |
| V1 isolation | `node scripts/tui-reference.mjs --probe` | 0 | E1 and I1 passed. Separate homes, extension paths and PTY identities. The probe rejected a missing renderer and invalid or mixed entries, checked normal launcher defaults and observed the typed production setup. |
| Shared terminal harness | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-tui-pty.test.ts test/architecture/pi-tui-screen.test.ts test/architecture/pi-tui-resize.test.ts` | 0 | 21 passed. |
| V1 sensitivity | `node scripts/tui-compare.mjs --self-test` | 0 | 24 clean control frames matched across E1 and I1. All deliberate changes failed comparison. |
| V2 live I1 | `node scripts/tui-compare.mjs --case I1` | 1 | Opening frame differed. Both sides were retained. |
| V2 live E1 and I1 | `node scripts/tui-compare.mjs --all` | 1 | 16 E1 and 16 I1 runs failed on the opening frame. No live journey advanced past the first difference. |

The E1 controls exercised both command aliases, the 60×20 boundary, ignored input at 59×20 and 60×19, and recovery. I1 exercised a resize from 120×40 to 80×24, focus, details, installation, Info, Back and Installed. Negative controls covered inverse focus on identical text, foreground, clipping, wrapping, row order, frame count and order, inputs, stale output, Back, dimensions, resize acknowledgement, timeout, missing side, absent pin and empty runs. Unknown and expired control omissions and a change next to an approved omission failed.

### Live differences and retained evidence

The I1 pair at 120×40 first differed at row 1, column 1, where the reference had a space and production had an empty cell. Inspecting the two screens showed the larger difference. The reference opened Plugins with formatter and lint under Browse. Production opened the existing marketplace picker with inspection-tools and two available plugins. The comparator recorded a failure and stopped before sending later keys.

The matrix used a 120×40 dark baseline and 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and dark with `NO_COLOR=1`. The color-free projection is an additional check. Live equality, recovery and installation remain unproven on the replacement browser.

- Controls and deliberate changes were saved in `$TMPDIR/pi-tui-compare-9PvkOy/`.
- The I1 diagnostic pair was saved in `$TMPDIR/pi-tui-compare-v43h0j/I1-120x40-dark-color/`. Reviewed `run.json`, both frame records and the recorded hosts. The expected command was `/browser-prototype` and the actual command was `/claude:plugin browse`.
- Matrix evidence was saved in `$TMPDIR/pi-tui-compare-0Ll69n/`. Rerunning creates fresh directories.

## Decisions Made

- The reference process loads only the pinned wrapper. Production output never supplies expected frames, including after a failed comparison.
- The I1 sequence uses Enter on the initially focused Install action. It needs no redundant End keystroke.
- The comparator records the approved control changes with their expiry and preserves both raw frames. It stops on unexplained differences.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Project instructions] Used descriptive commit scopes.** During tasks 1 and 2, the committing skill required omitting GSD identifiers. All four task commits use `tui`. This affected commit metadata only. Verified their messages and RED-to-GREEN ancestry in Git.

**2. [Rule 3 - Blocker] Registered the standalone scripts with Fallow.** During tasks 1 and 2 the hook treated independent test commands as unreferenced code. Added the three paths to `supportEntry` in `.fallowrc.json` in `3e2166f04` and `a537ba384`. The hooks passed with the existing rules and dependencies.

**Total deviations:** 2 auto-fixed, one project instruction and one blocker. Neither changes production behavior.

## Issues Encountered

The sandbox prevented the Python PTY bridge from becoming ready. The focused checks passed with host PTY access. Setting explicit terminal capabilities made the inverse-focus control reproducible. The live picker difference remains visible in the diagnostic results as planned.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None. The tools use the existing locked dependencies and local Git object.

## Next Phase Readiness

Ready for 01-03 to replace the marketplace picker and rerun the paired cases. Plan 01-05 owns the complete matrix and V3 case audit against both Cucumber profiles. PBV-01 and PBV-02 remain shared and open. The orchestrator owns the combined-tree `npm run check`, `npm run test:tui` and live comparison gates. No shared planning file was changed.

## Self-Check: PASSED

All six files exist. All four task commits are ancestors of the worktree HEAD. The coverage classifier accepted all three records and left the live diagnostic for review. The self-check covers the harness and leaves live browser parity open.
