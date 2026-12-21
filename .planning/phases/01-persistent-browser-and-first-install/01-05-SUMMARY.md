---
phase: 01-persistent-browser-and-first-install
plan: "05"
subsystem: testing
tags: [pi, tui, pty, cucumber, plugin-browser, mcp]
requires:
  - phase: "01-01"
    provides: Public command admission and operation capture
  - phase: "01-02"
    provides: Terminal recordings and the immutable browser reference
  - phase: "01-03"
    provides: Persistent browser, catalog and installed actions
  - phase: "01-04"
    provides: Scoped installation, recovery and typed installation checks
provides:
  - A pinned replay of 66 visual examples across 1051 terminal runs
  - A production proof for each of 78 examples in adapter and both applicable examples in builtin
  - Correct scoped actions, marketplace details and install presentation
  - Reproduction commands and matching English and Spanish browser instructions
affects: [plugin-browser, installation, verification]
actuals:
  tokens: 56525
  tasks: 2
  commits: 22
plan_head_before: cbf0984cd7a5423d6ab4f93f6f4c2d5855bde5ce
plan_head_after: 9b65ea27fefc47c15bf7a379829498a485ca6143
tech-stack:
  added: []
  patterns:
    - Compile the same Gherkin examples for the pinned renderer and real Pi
    - Verify an isolated fault at the exact outcome step before accepting the clean run
key-files:
  created:
    - scripts/tui-gherkin.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-case-audit.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/installed.feature
    - features/plugin/tui/install.feature
    - features/plugin/tui/browse.feature
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - docs/interactive-tui-harness.md
    - README.md
    - README.es.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
key-decisions:
  - Preserve the original pin and the first divergent traces under D-PBT-04.
  - Use identical Home and End paths except for the two verified removal stops until Phase 5.
  - Follow the pinned support fixtures for Skills before Commands and MCP servers.
patterns-established:
  - Record paired cells separately from typed results, saved files and post-reload checks.
  - Match each Cucumber profile to full example values and a named assertion failure.
requirements-completed: [PBV-01, PBV-02, PBN-01, PBN-02, PBC-01, PBC-06, PBO-01, PBO-07, PBL-02]
coverage:
  - id: D1
    description: The independent terminal matrix covers the delivered routes and detects altered cells and missing transitions.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --all
        status: pass
    human_judgment: false
  - id: D2
    description: Each production example detects its own wrong outcome and passes with that fault removed.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --audit-cases .gsd/tdd-evidence/01-05/proofs
        status: pass
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --test-audit
        status: pass
    human_judgment: false
  - id: D3
    description: Both entry forms, scoped actions, installation targets and recovery work in real Pi.
    verification:
      - kind: automated_ui
        ref: npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 2
        status: pass
      - kind: automated_ui
        ref: npm run test:cucumber:profile -- --profile builtin features/plugin/tui --parallel 2
        status: pass
      - kind: automated_ui
        ref: npm run test:tui
        status: pass
    human_judgment: false
  - id: D4
    description: Both README languages and the harness guide explain how to install and return to Pi.
    verification:
      - kind: automated_ui
        ref: All 13 JSON requests in docs/interactive-tui-harness.md through scripts/tui-harness.mjs
        status: pass
    human_judgment: true
    rationale: The commands ran successfully. A reader can judge the clarity of the instructions and the translation.
duration: 3h 35m
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 05: Persistent browser and first install verification Summary

**Pi completed 8,820 paired browser transitions against the unchanged prototype. All 80 production examples across the two profiles caught their assigned defect and passed on a clean rerun.**

## Performance

- Started at 2026-12-21T05:37:29Z. The initial executor stopped at 06:09:30Z for a decision.
- Resumed at 2026-12-21T15:09:50Z. Completed at 2026-12-21T18:12:50Z.
- Active time 3h 35m across the two executions. Both tasks passed.
- The executor changed 26 paths before this summary. Node v26.15.1 ran Pi 1.9.1.
- The ledger spans 22 commits, including the previous summary, the continuation merge and its three incoming commits. The estimate uses 226,100 diff characters across the two task ranges, excluding the intervening handoff. The full ledger diff including that handoff is 480,981 characters.

## Accomplishments

- V1 and V2 verified 66 visual examples at the required sizes and appearances. Both raw frames, inputs, scoped fixtures and approved differences are available for each transition.
- V3 matched the actual Cucumber messages to the case IDs, titles, example values, observations and profiles. Removing an example, a declaration, a staged skill or a result fails its own proof.
- The browser now acts directly on fixed targets, identifies the affected scope, explains removal, restores catalog details and presents Skills first. Both production themes also worked without planning files.
- Both README languages describe entry, trust, scope, configuration, installation, Back, exit, reload and typed alternatives. The harness guide includes the working terminal inputs and independent checks.

## Task Commits

All commits used normal hooks. The following list preserves the earlier execution and the continuation.

| Task | Commit | Result |
| --- | --- | --- |
| 1 | `2f8e2e111` | Required a replay for each visual route |
| 1 | `925a081a3` | Added scoped fixtures and paired terminal evidence |
| 1 | `18e515e58` | Kept clean controls separate from failures |
| 1 | `2582e4e0a` | Recorded first differences |
| Checkpoint | `38831e18a` | Recorded the initial halt after 448 differences |
| Handoff | `d6506a389` | Incorporated the approved feature split, readiness and revised plan from `4b51f9eac`, `453b4c2e5` and `ba1679c7d` |
| 1 | `69f63b0f4` | Ran installed actions on the pinned renderer first |
| 1 | `af2cd4339` | Corrected fixed actions, scoped feedback and removal |
| 1 | `3040969e7` | Restored marketplace fields, counts and wrapping |
| 1 | `41e740038` | Corrected component order and checked scoped installs |
| 1 | `a0ba48caa` | Reproduced premature acceptance of Working… |
| 1 | `548bf73e2` | Waited for a complete browser frame |
| 1 | `ed47554c8` | Separated the Pi launch deadline |
| 1 | `50ec3f071` | Verified fixture results by scope and status |
| 1 | `e40e9dbdd` | Allowed real operations to complete before comparing |
| 1 | `e3b42b65c` | Recorded the passing matrix and negative controls |
| 2 | `1f6d4bb8e` | Exposed the missing twelve admission examples |
| 2 | `89b2d9bfe` | Added the production inventory, fault checks, evidence, guides and translations |
| 2 | `9b65ea27f` | Linked every profile and example to its regression evidence |

## Files Created/Modified

- `scripts/tui-gherkin.mjs` and `scripts/tui-scenarios.mjs` parse shared scenarios and exercise only the archived browser for the reference check.
- `scripts/tui-browser-cases.mjs`, `scripts/tui-compare.mjs` and `scripts/tui-reference.mjs` drive V1 and V2. The two case proof scripts and `scripts/tui-browser-evidence.json` connect V3 to the Cucumber messages. `.fallowrc.json` identifies the test entry points.
- The browser, browse handler, paired unit tests, picker driver and eight features cover the corrected actions and installation choices.
- [01-CASES.md](./01-CASES.md) contains the full inventory, dispositions, comparison results and per-example failure table. The harness guide and both README files cover the delivered controls.

## Verification

### Task 1

The shared steps ran on the pin before each product correction. Each area then ran in real Pi. The initial failures identified a redundant confirmation and missing scope in M2 and M2-space, catalog field and description order in C3 and C6, and component order in I10. After correction, the installed, catalog and install selections passed 8, 11 and 19 scenarios respectively.

The ignored `.gsd/tdd-evidence/01-05/` records include `matrix.json`, `record.json`, `redm.json`, `redc.json`, `redi.json`, `busy.json`, `fixture.json`, `scope-frame.json` and `inventory.json`. Each classified RED reached the named assertion. The matrix lacked E3, a mutation overwrote the clean recording, a pending frame settled too early, and setup either accepted old output or rejected a scope-only repaint. The product failures above concerned visible outcomes. The inventory counted 66 IDs for 78 examples. These failures passed the RED evidence gate. The area and driver fixes now pass.

Final checks used code commit `89b2d9bfe` and reference `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

- PASS. `node scripts/tui-scenarios.mjs` ran 39 shared examples. `node scripts/tui-reference.mjs --probe` passed three checks. The reference never supplied evidence of a real installation.
- PASS. `node scripts/tui-compare.mjs --self-test` passed five checks including 25 control frames. The individual `--negative focus`, `--negative control` and `--negative missing-transition` checks each returned 1 for the expected fault and kept both sides.
- PASS. `node scripts/tui-compare.mjs --all` returned 0. The final report is `$TMPDIR/pi-tui-compare-nFqiIY/matrix.json`. An independent pass checked all 1,051 directories, dimensions, events, homes and saved pairs. Of 8,820 pairs, 1,868 matched without temporary changes and 6,952 matched with only recorded changes. All 64 extra frames belonged to M3 and M3-confirm. The totals by control and expiry match the earlier full pass at `e40e9dbdd`.

### Task 2

- PASS. `npm run check:features` and both ordinary profiles passed with canonical TMPDIR and two workers. Adapter ran 78 examples and 1,569 steps. Builtin ran I10 and R6 with 37 steps.
- PASS. `node scripts/tui-browser-cases.mjs --test-audit`, `--audit-cases` and `--audit-cases .gsd/tdd-evidence/01-05/proofs` passed. The last command checked the full red and green messages. Every negative failed exactly at the recorded step. The clean runs passed all 1,335 adapter and 31 builtin Gherkin steps, excluding hooks. The record covers A1–A6, E1–E5, C1–C7, I1–I10, R1–R10, K1–K9 and M1–M3 with every listed variant.
- PASS. `npm run test:tui` ran dark and light in the worktree and in `$TMPDIR/pi-tui-clean-38j8wB` without `.git/` or `.planning/` using the locked dependencies. Removing I2-project-local there caused the named audit failure. Restoring it returned the audit to green. The harness guide's 13 inputs all succeeded.
- PASS. `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` and the same command for `test/edge/handlers/plugin/browse.test.ts` both met the 100% direct coverage gate. Commits passed the applicable hooks. The combined-tree gate runs after integration.

## Decisions Made

D-PBT-04 authorizes the corrections and the staged controls. Home and End preserve identical inputs for the surviving choices. The two reference-only Down keys on removal must visit the named stops and finish on Uninstall before confirmation. This expires in Phase 5. The reference renders components in supplied order. Skills first follows the pinned support fixtures. The review notes in `tmp/plugin-browser-tui-decisions.md` flag that convention for future review. C7 uses neutral reference text for the control-only label. Pi proves the actual sanitization.

## Deviations from Plan

1. **[Rule 2 - Repository conventions]** Both tasks used descriptive scopes per AGENTS.md and the committing skill. The numeric plan-subject query returns no matches. The persisted ledger and ancestry checks identify the commits instead.
2. **[Rule 1 - Recording]** Task 1 exposed an overwritten clean control. `18e515e58` fixed the output names in `scripts/tui-compare.mjs`. The mutation tests preserve the clean recording.
3. **[Rule 3 - Terminal timing]** Slow launches and disk operations exposed incomplete frames and premature fixture reads in Task 1. The driver fixes from `548bf73e2` through `e40e9dbdd` wait for scoped acknowledgements and settled redraws. Two complete sweeps passed.
4. **[Rule 3 - Test infrastructure]** Task 2 needed a shared parser, opt-in proof import and audit helper to avoid an import cycle. `1f6d4bb8e` and `89b2d9bfe` isolated them under `scripts/` and registered them with Fallow. The ordinary profiles and clean replay passed independently.

Four adjustments affected verification and commit conventions. No dependency, release or shared planning changes were needed in the continuation.

## Issues Encountered

A hook hit unrelated timeouts during host load. It passed with `TEST_CONCURRENCY=2` and the original tests. The audit rejected early trial runs with an invalid fixture path, a later C3 assertion, cleanup errors or an ineffective I9 fault. Only the corrected runs count. All steps ran in the clean profiles.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Both tasks are ready for integration. The orchestrator owns the shared records and the post-merge `npm run check` gate. Revisit the expiring controls as each owner phase lands.

## Self-Check: PASSED

All key files exist. All 22 ledger commits are ancestors of the task head. The coverage classifier recognized all four deliverables. The tested build inputs match `89b2d9bfe`. STATE, ROADMAP, REQUIREMENTS, PROJECT and WINDOWS are unchanged from the supplied continuation head.
