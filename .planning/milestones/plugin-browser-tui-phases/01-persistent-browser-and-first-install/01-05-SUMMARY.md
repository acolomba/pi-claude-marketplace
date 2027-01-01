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
  - A pinned replay of 67 visual examples across 1067 terminal runs
  - A production proof for each of 79 examples in adapter and both applicable examples in builtin
  - Correct scoped actions, marketplace details and install presentation
  - An unchecked Uninstall preview that predicts which dependency and skill remain
  - Reproduction commands and matching English and Spanish browser instructions
affects: [plugin-browser, installation, verification]
actuals:
  tokens: 70779
  tasks: 2
  commits: 28
plan_head_before: cbf0984cd7a5423d6ab4f93f6f4c2d5855bde5ce
plan_head_after: 1c31e1eda4991737367720ac976fcd8ddc1ede28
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
    - features/plugin/tui/uninstall.feature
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
  - Use identical Home and End paths for shared targets.
  - Leave unused dependencies installed until the browser offers Prune with an opt-out. Retire the extra reference inputs by Phase 5.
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
        ref: node scripts/tui-browser-cases.mjs --audit-cases .gsd/tdd-evidence/01-05/no-prune/proofs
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
  - id: D5
    description: Cancel preserves both scopes. Confirming removal keeps the Project dependency and skill and leaves User unchanged.
    requirement: PBV-02
    verification:
      - kind: automated_ui
        ref: node scripts/tui-scenarios.mjs '^Removing a plugin leaves'
        status: pass
      - kind: integration
        ref: features/plugin/tui/uninstall.feature#Removing a plugin leaves its unused dependency installed as promised
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --case M3,M3-confirm,M3-orphan,M3-orphan-60x20-light-color
        status: pass
    human_judgment: false
duration: 4h 17m
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 05: Persistent browser and first install verification Summary

**The Uninstall preview now says “Leave unused dependency installations in place.” Removing app left lib and its skill installed, as promised. Pi matched the unchanged prototype across 9,030 transitions. All 81 production examples across both profiles detected their assigned fault and passed on a clean rerun.**

## Performance

- Started at 2026-12-21T05:37:29Z. The initial executor stopped at 06:09:30Z for a decision.
- Resumed at 2026-12-21T15:09:50Z. The first production audit finished at 2026-12-21T18:12:50Z.
- Reopened at 2026-12-21T18:13:53Z to verify Uninstall. Completed at 2026-12-21T18:55:55Z.
- Active time 4h 17m across the three executions. Both tasks passed.
- The executor changed 26 paths before this summary. Node v26.15.1 ran Pi 1.9.1.
- The ledger spans 28 commits, including both prior summaries, the continuation merge and its three incoming commits. The token estimate uses 283,116 diff characters over the task ranges ending at `2582e4e0a`, `9b65ea27f` and `1c31e1eda`. The second and third ranges start at `d6506a389` and `09ea9da4a`. The first two ranges account for 226,100 characters. The full ledger diff including the handoff and previous summary is 506,104 characters.

## Accomplishments

- V1 and V2 verified 67 visual examples at the required sizes and appearances. Both raw frames, inputs, scoped fixtures and approved differences are available for each transition.
- M3-orphan exercised the actual unchecked preview, Cancel, retry and explicit confirmation on both sides. Pi preserved the other scope and the exact Project skill for the retained dependency.
- V3 matched the actual Cucumber messages to the case IDs, titles, example values, observations and profiles. Removing an example, a declaration, a staged skill or a result fails its own proof.
- The browser now acts directly on fixed targets, identifies the affected scope, explains removal, restores catalog details and presents Skills first. Both production themes also worked without planning files.
- Both README languages describe entry, trust, scope, configuration, installation, Back, exit, reload and typed alternatives. The harness guide includes the working terminal inputs and independent checks.

## Task Commits

All commits used normal hooks.

1. **Task 1: Required a replay for each visual route** - `2f8e2e111` (test)
2. **Task 1: Added scoped fixtures and paired terminal evidence** - `925a081a3` (feat)
3. **Task 1: Kept clean controls separate from failures** - `18e515e58` (fix)
4. **Task 1: Recorded first differences** - `2582e4e0a` (docs)
5. **Task 1: Ran installed actions on the pinned renderer first** - `69f63b0f4` (test)
6. **Task 1: Corrected fixed actions, scoped feedback and removal** - `af2cd4339` (fix)
7. **Task 1: Restored marketplace fields, counts and wrapping** - `3040969e7` (fix)
8. **Task 1: Corrected component order and checked scoped installs** - `41e740038` (fix)
9. **Task 1: Reproduced premature acceptance of Working…** - `a0ba48caa` (test)
10. **Task 1: Waited for a complete browser frame** - `548bf73e2` (fix)
11. **Task 1: Separated the Pi launch deadline** - `ed47554c8` (test)
12. **Task 1: Verified fixture results by scope and status** - `50ec3f071` (test)
13. **Task 1: Allowed real operations to complete before comparing** - `e40e9dbdd` (test)
14. **Task 1: Recorded the passing matrix and negative controls** - `e3b42b65c` (docs)
15. **Task 2: Exposed the missing twelve admission examples** - `1f6d4bb8e` (test)
16. **Task 2: Added the production inventory, fault checks, evidence, guides and translations** - `89b2d9bfe` (test)
17. **Task 2: Linked every profile and example to its regression evidence** - `9b65ea27f` (docs)
18. **Task 1: Reproduced the false prune preview with a transitively installed lib** - `4a7e662c0` (test)
19. **Task 1: Matched the preview to the existing removal action and covered it directly** - `7546dd10b` (fix)
20. **Task 1: Recorded the focused removal control at both form heights** - `ac13d34a8` (fix)
21. **Task 2: Published the updated proof inventory, replay steps and both README changes** - `cf8f4557d` (docs)
22. **Task 2: Recorded the full comparison and the negative and passing uninstall proofs** - `1c31e1eda` (docs)

### Execution history

The initial executor recorded the halt after 448 differences in `38831e18a`. The handoff merge `d6506a389` brought in the feature split, readiness and revised plan from `4b51f9eac`, `453b4c2e5` and `ba1679c7d`. The preceding summary `09ea9da4a` recorded the first production audit.

## Files Created/Modified

- `scripts/tui-gherkin.mjs` and `scripts/tui-scenarios.mjs` parse shared scenarios and exercise only the archived browser for the reference check.
- `scripts/tui-browser-cases.mjs`, `scripts/tui-compare.mjs` and `scripts/tui-reference.mjs` drive V1 and V2. The two case proof scripts and `scripts/tui-browser-evidence.json` connect V3 to the Cucumber messages. `.fallowrc.json` identifies the test entry points.
- The browser, browse handler, paired unit tests, picker driver and eight features cover the corrected actions and installation choices.
- [01-CASES.md](./01-CASES.md) contains the full inventory, dispositions, comparison results and per-example failure table. The harness guide and both README files cover the delivered controls.

## Verification

### Task 1 before the orphan check

The shared steps ran on the pin before each product correction. Each area then ran in real Pi. The initial failures identified a redundant confirmation and missing scope in M2 and M2-space, catalog field and description order in C3 and C6, and component order in I10. After correction, the installed, catalog and install selections passed 8, 11 and 19 scenarios respectively.

The ignored `.gsd/tdd-evidence/01-05/` records include `matrix.json`, `record.json`, `redm.json`, `redc.json`, `redi.json`, `busy.json`, `fixture.json`, `scope-frame.json` and `inventory.json`. Each classified RED reached the named assertion. The matrix lacked E3, a mutation overwrote the clean recording, a pending frame settled too early, and setup either accepted old output or rejected a scope-only repaint. The product failures above concerned visible outcomes. The inventory counted 66 IDs for 78 examples. These failures passed the RED evidence gate. The area and driver fixes now pass.

The earlier sweep used code commit `89b2d9bfe` and reference `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

- PASS. `node scripts/tui-scenarios.mjs` ran 39 shared examples. `node scripts/tui-reference.mjs --probe` passed three checks. The reference never supplied evidence of a real installation.
- PASS. `node scripts/tui-compare.mjs --self-test` passed five checks including 25 control frames. The individual `--negative focus`, `--negative control` and `--negative missing-transition` checks each returned 1 for the expected fault and kept both sides.
- PASS. `node scripts/tui-compare.mjs --all` returned 0. The report for that run is `$TMPDIR/pi-tui-compare-nFqiIY/matrix.json`. An independent pass checked all 1,051 directories, dimensions, events, homes and saved pairs. Of 8,820 pairs, 1,868 matched without temporary changes and 6,952 matched with only recorded changes. All 64 extra frames belonged to M3 and M3-confirm. The totals by control and expiry match the earlier full pass at `e40e9dbdd`.

### Task 2 before the orphan check

- PASS. `npm run check:features` and both ordinary profiles passed with canonical TMPDIR and two workers. Adapter ran 78 examples and 1,569 steps. Builtin ran I10 and R6 with 37 steps.
- PASS. `node scripts/tui-browser-cases.mjs --test-audit`, `--audit-cases` and `--audit-cases .gsd/tdd-evidence/01-05/proofs` passed. The last command checked the full red and green messages. Every negative failed exactly at the recorded step. The clean runs passed all 1,335 adapter and 31 builtin Gherkin steps, excluding hooks. The record covers A1–A6, E1–E5, C1–C7, I1–I10, R1–R10, K1–K9 and M1–M3 with every listed variant.
- PASS. `npm run test:tui` ran dark and light in the worktree and in `$TMPDIR/pi-tui-clean-38j8wB` without `.git/` or `.planning/` using the locked dependencies. Removing I2-project-local there caused the named audit failure. Restoring it returned the audit to green. The harness guide's 13 inputs all succeeded.
- PASS. `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` and the same command for `test/edge/handlers/plugin/browse.test.ts` both met the 100% direct coverage gate. Commits passed the applicable hooks. The combined-tree gate runs after integration.

### Uninstall follow-up and final checks

The parent reproduced the mismatch introduced in `af2cd4339` with a marketplace where app depends on lib. The previous fixture contained only app. Its matching checked preview could not prove that the handler would prune. The original traces, including the default-on run, remain linked from [01-CASES.md](./01-CASES.md). The new local reports are under `.gsd/tdd-evidence/01-05/no-prune/` and the matrix directories under `$TMPDIR`.

- **Reference first.** The three uninstall examples passed on the pin before the product fix. The checked control in `pi-prune-default-Lstdgk/checked.json` retains the raw default preview, input bytes and simulated removal of app and lib from Project. With Prune unchecked, Cancel preserved both scopes and explicit confirmation retained Project lib and both User entries.
- **RED.** After a real two-scope install, the M3-orphan record assertion passed. Step 11 failed on the promised pruning. M3 also rejected that wording. M3-confirm passed. The raw pair in `pi-tui-compare-LH4FY3` showed the first orphan difference at row 12, column 5. `gsd_run check tdd-red-evidence` accepted `final-preview.json`. It also accepted `control.json` for the incorrect focus report. That test expected the checked Prune label and received no label from the guard.
- **GREEN.** The browser changed one preview line. The handler still omits `--prune`. All three adapter scenarios in `features/plugin/tui/uninstall.feature` passed 60 steps. Cancel left both scopes intact. Confirmation removed Project app and its skill. Only the enabled lib record and its exact skill remained in Project. User config and record bytes and both User skills survived.
- **Opposite effect.** In a disposable copy, `forced.patch` added `--prune` to the handler. With the same confirmation sequence M3-orphan failed at step 16 on the missing lib (`forced.xml`). Restoring the original file passed all 22 Gherkin steps (`restored.xml`). The repeatable V3 test separately removed the saved dependency and skill after the real action and failed at the same step.
- **Reference and comparison at `cf8f4557d`.** `node scripts/tui-scenarios.mjs` passed 40 examples. `node scripts/tui-reference.mjs --probe` passed three checks. `node scripts/tui-compare.mjs --self-test` passed five checks. Three separate negative runs rejected the changed focus, changed control and missing transition. The four focused comparisons passed 51 transitions. The complete `--all` run passed 1,067 runs for 67 examples. An independent check of `pi-tui-compare-6U8QZO/matrix.json` and every saved pair found 1,896 direct matches and 7,134 matches with only approved differences. The 48 removal runs preserved all 144 extra reference inputs and frames. Both terminals focused Cancel on 64 previews and Uninstall after Right on 32. All 16 M3-orphan runs agreed on the result.
- **Production.** `npm run check:features` passed. The two ordinary profiles above passed 79 adapter scenarios with 1,594 steps and two builtin scenarios with 37 steps. Both audit self-tests, `--audit-cases` and `--audit-cases .gsd/tdd-evidence/01-05/no-prune/proofs` passed. All 81 injected faults failed at their named assertions. The clean runs passed 1,357 adapter and 31 builtin Gherkin steps excluding hooks. The audit rejected a missing M3-orphan row.
- **Isolation and coverage.** Both direct coverage commands above passed at 100%. `npm run test:tui` passed dark and light in the worktree and again in a clean copy of `cf8f4557d` without Git or planning files. Both used the same lockfile and installed dependencies.

## Decisions Made

D-PBT-04 authorizes the corrections and the staged controls. Home and End preserve identical inputs for the surviving choices. TUI-S06 starts Prune checked and lets the user opt out. Until that choice ships, Pi keeps unused dependencies. On the pin only, Down, Space and Down visit checked Prune, clear it and select Uninstall. The driver checks the whole scoped form before each key. Both sides use the same preview, Cancel and confirmation inputs. Retire this difference when users can choose, by Phase 5. Then default Prune to on and test both choices. The reference renders components in supplied order. Skills first follows the pinned support fixtures. The review notes in `tmp/plugin-browser-tui-decisions.md` flag that convention for future review. C7 uses neutral reference text for the control-only label. Pi proves the actual sanitization.

## Deviations from Plan

1. **[Rule 2 - Repository conventions]** Both tasks used descriptive scopes per AGENTS.md and the committing skill. The numeric plan-subject query returns no matches. The persisted ledger and ancestry checks identify the commits instead.
2. **[Rule 1 - Recording]** Task 1 exposed an overwritten clean control. `18e515e58` fixed the output names in `scripts/tui-compare.mjs`. The mutation tests preserve the clean recording.
3. **[Rule 3 - Terminal timing]** Slow launches and disk operations exposed incomplete frames and premature fixture reads in Task 1. The driver fixes from `548bf73e2` through `e40e9dbdd` wait for scoped acknowledgements and settled redraws. Two complete sweeps passed before the orphan check. The expanded matrix also passed.
4. **[Rule 3 - Test infrastructure]** Task 2 needed a shared parser, opt-in proof import and audit helper to avoid an import cycle. `1f6d4bb8e` and `89b2d9bfe` isolated them under `scripts/` and registered them with Fallow. The ordinary profiles and clean replay passed independently.
5. **[Rule 1 - Recording]** In Task 1 the taller removal form placed a blank row after the title. The reporter used a fixed row offset and misnamed the verified control. `ac13d34a8` changed `scripts/tui-reference.mjs` and `scripts/tui-compare.mjs` to use the focused label. Tests accepted both form heights and rejected unexpected targets, an unchanged checkbox, the wrong scope and an expired exception.

Five adjustments affected verification and commit conventions. No dependency, release or shared planning changes were needed in the continuation.

## Issues Encountered

A hook hit unrelated timeouts during host load. It passed with `TEST_CONCURRENCY=2` and the original tests. The audit rejected early trial runs with an invalid fixture path, a later C3 assertion, cleanup errors or an ineffective I9 fault. Only the corrected runs count. All steps ran in the clean profiles.

The initial sandbox could not bind the loopback fixture or launch Chromium. Those setup attempts supplied no test evidence. The reruns with local access reached the intended assertions and exercised both production themes.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Both tasks are ready for integration. The orchestrator owns the shared records and the post-merge `npm run check` gate. Revisit the expiring controls as each owner phase lands.

## Self-Check: PASSED

All 21 key files exist. All 28 ledger commits belong to the ancestry of `1c31e1eda`. The phase resolver recognizes the 22 task commits listed above. The coverage classifier accepted all five deliverables, with the clarity of the documentation and translation left to human judgment. Build inputs still match `cf8f4557d`. The pinned spike and STATE, ROADMAP, REQUIREMENTS, PROJECT and WINDOWS match the supplied continuation head.
