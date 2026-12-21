---
phase: 01-persistent-browser-and-first-install
plan: "05"
subsystem: testing
tags: [pi, tui, pty, cucumber, plugin-browser]
requires:
  - phase: "01-01"
    provides: Public command behavior and operation capture
  - phase: "01-02"
    provides: Pinned terminal and independent Pi homes
  - phase: "01-03"
    provides: Catalog, installed actions and keyboard navigation
  - phase: "01-04"
    provides: Scoped install forms, actions and recovery
provides:
  - A repeatable comparison of 66 browser examples with retained input and frame pairs
  - Reproductions of unresolved differences that block acceptance
affects: [plugin-browser, installation, verification]
actuals:
  tokens: 11762
  tasks: 0
  commits: 4
plan_head_before: cbf0984cd7a5423d6ab4f93f6f4c2d5855bde5ce
plan_head_after: 2582e4e0a5a1aad8933253823bb1f3a6cda12f65
tech-stack:
  added: []
  patterns:
    - Stop a divergent pair before sending the next shortcut and continue independent pairs
key-files:
  created: []
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
key-decisions:
  - Keep the reference and key sequences unchanged when an omitted control changes focus.
  - Return browser differences to their owning plans before starting the production audit.
patterns-established:
  - Keep negative reports separate from their clean control recording.
requirements-completed: [PBV-01, PBV-02, PBN-01, PBN-02, PBC-01, PBC-06, PBO-01, PBO-07, PBL-02]
coverage:
  - id: D1
    description: V1 checks the pin, independent terminals, matrix completeness and sensitivity to changed inputs and cells.
    requirement: PBV-01
    verification:
      - kind: other
        ref: node scripts/tui-reference.mjs --probe
        status: pass
      - kind: other
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
    human_judgment: false
  - id: D2
    description: V2 records paired states for every example through its first unresolved difference.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --all
        status: fail
    human_judgment: true
    rationale: The pin retains focus stops that Phase 1 hides. Product actions and text also differ.
  - id: D3
    description: Public browser scenarios and an independent production install exercise effects beyond the reference.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --parallel 2
        status: pass
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile builtin features/plugin/browse.feature --parallel 2
        status: pass
      - kind: automated_ui
        ref: npm run test:tui -- .gsd/tdd-evidence/01-05/production
        status: pass
    human_judgment: true
    rationale: V3 still needs the example audit, negative proofs and the production run without planning files.
duration: 32 min
completed: 2026-12-21
status: halted
---

# Phase 1 Plan 5: Browser replay and production evidence

**The browser matched 603 of 1051 runs against the pinned prototype. The other 448 stopped on a difference, so Task 1 remains open and Task 2 cannot start.**

The requirements list above copies the plan for traceability. This halted run closes no requirement.

## Performance

- Started at 2026-12-21T05:37:29Z
- Stopped at 2026-12-21T06:09:30Z after 32 min
- Accepted tasks 0 of 2
- Files modified before this summary 4
- Runtime Node v26.15.1 and Pi 1.9.1

## Accomplishments

- V1 detects missing examples, frames, environments and wrong focus. Each negative control keeps a separate clean recording.
- V2 compared 6324 paired frames of 8868 planned. It matched 5876, including 1436 without staged control changes and 4440 with recorded changes. It stopped on 448 differences and withheld the remaining 2544 inputs.
- The public adapter and builtin cases passed. The independent I1 replay installed a real skill and returned to Pi input in both themes.

## Task Commits

These commits preserve Task 1 work through the failed gate. All commits used normal Git hooks. The build commits passed the incremental checks.

1. `2f8e2e111` tested for the missing replay matrix.
2. `925a081a3` added scoped fixtures, paired runs and control checks.
3. `18e515e58` kept negative reports separate from the original control.
4. `2582e4e0a` recorded the cases, commands, counts and unresolved differences.

## Files Created/Modified

- `scripts/tui-browser-cases.mjs` enumerates fixtures, ordered inputs, resizes and simulation gaps.
- `scripts/tui-reference.mjs` seeds independent homes through local manifests and real commands.
- `scripts/tui-compare.mjs` runs the matrix, retains the frame pairs and fails on unapproved differences.
- [01-CASES.md](./01-CASES.md#replay-findings-for-01-05) records per-route outcomes and artifact locations.

## Verification

### RED and GREEN for the comparison checks

Both RED records used `node --test-reporter=tap scripts/tui-compare.mjs --self-test`. Each exited 1 and passed `gsd_run check tdd-red-evidence` with `RED_EVIDENCE_OK`. The records are in the ignored `.gsd/tdd-evidence/01-05/` directory.

- `matrix.json` captured the assertion for the absent E3 route in “every visual route has a complete replay matrix”. The reference control passed. The added inventory fixed the missing route.
- `record.json` captured the assertion for the lost clean control in “focus styling on identical text changes the comparison”. Both inventory tests passed and I1 ran. The mutation had overwritten the baseline file. A separate output name fixed it.
- `node scripts/tui-compare.mjs --self-test` exited 0 with three tests and 25 clean frames. `node scripts/tui-reference.mjs --probe` exited 0 with two tests. Each of `--negative focus`, `--negative control` and `--negative missing-transition` exited 1 on the intended difference. The clean sequence, inputs and both sides survived each run.

### Task 1 acceptance

| Check | Result |
| --- | --- |
| Inventory, dimensions and appearances | PASS. All 1051 runs have paired evidence through their stopping point. |
| Negative controls and recorded decisions | PASS. Every accepted displacement names its case, control and expiry. |
| Full sequences and zero unapproved differences | FAIL. `node scripts/tui-compare.mjs --all` exited 1. See `$TMPDIR/pi-tui-compare-b8ndHk/matrix.json` and the case record. |
| Independent effects | Adapter passed 77 scenarios and 1,528 steps. Builtin passed I10 and R6 with 31 steps. The production replay passed dark and light. Each command exited 0. V3 remains open. |

The comparison used production `2f8e2e111` and reference `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The saved driver diff and file hashes are `replayed.patch` and `replayed.sha256` in the evidence directory. Repeat the full matrix after repairs.

## Decisions Made

Keep both raw screens, the pin and identical post-entry input. Do not force the next action when focus diverges. The review notes in `tmp/plugin-browser-tui-decisions.md` cover the missing stops, component order and product fixes. The durable record is in 01-CASES.md.

## Deviations from Plan

1. **[Rule 2, repository constraints]** Task 1 used descriptive commit scopes as AGENTS.md and the committing skill require. The numeric plan lookup returned no matching subjects. The ledger and ancestry checks identify the commits above.
2. **[Rule 1, diagnostic overwrite]** Task 1 exposed an overwritten clean control in `scripts/tui-compare.mjs`. The red assertion identified the overwrite. The separate file in `18e515e58` passed the controls.

**Total deviations** 2. The changes preserve repository conventions and diagnostic evidence.

## Issues Encountered

- **[Node Repair - DECOMPOSE]** Task 1 split into control validation and product comparison. **[Node Repair - RETRY]** Focused retries corrected fixture and narrow-screen comparisons in `925a081a3`. The full sweep still failed. **[Node Repair - ESCALATE]** The repair budget is exhausted. No product behavior or pinned files changed.
- **Product behavior** needs the owners of 01-03 and 01-04. Run `node scripts/tui-compare.mjs --case M2`. At index 3 Enter disables the Project copy in the reference. Pi opens a second form despite fixed choices. The focused replay at `18e515e58` also exited 1 at row 4, column 5. C1, C3, C6, C7-wide, I2, I7 and M2-space also show layout, scope or wording differences. Verify the fixture order separately for I10.
- **Focus policy** needs a decision. In I3, Up selects Map model on the reference and Configuration in Pi. In C4, Down selects Update now on the reference and Uninstall in Pi. The approved omission of later controls removes these stops. Sending the same next byte can invoke different actions.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Blocked. Resolve the product differences through the owning plans and decide how to verify the omitted focus stops. Rerun V2 before Task 2. The V3 audit, negative proofs, clean production copy, harness guide and both README updates remain pending. The orchestrator owns shared planning records and the combined-tree `npm run check` gate.

## Self-Check: FAILED

All four changed files and this summary exist. All four recorded commits are ancestors of HEAD. Coverage metadata validated. V2 failed on 448 runs and V3 remains pending, so the plan fails acceptance.
