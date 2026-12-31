---
phase: 01-persistent-browser-and-first-install
plan: "03"
subsystem: ui
tags: [pi, tui, pty, cucumber, plugin-browser]
requires:
  - phase: "01-01"
    provides: Registered command capture and the pending action lifecycle
  - phase: "01-02"
    provides: Independent paired terminal comparison against the pinned prototype
provides:
  - An offline browser with scoped catalogs and live plugin actions
  - Regressions for keyboard navigation, terminal safety and exact installation identity
  - Paired terminal traces and separate dark and light production replays
affects: ["01-04", "01-05"]
actuals:
  tokens: 63161
  tasks: 3
  commits: 2
plan_head_before: c2f3b12db8741b93e8a37a7f0925eea443c1f012
plan_head_after: 60e29c43ff6a9cf745e86fe5051c8d57cccb7f1e
tech-stack:
  added: []
  patterns:
    - A single Pi custom overlay runs typed commands and rereads the affected state
    - Scoped records are independent of styled or shortened labels
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - features/lib/plugin-picker.ts
    - features/plugin/browse.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-verify.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/register.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/platform/pi-api.test.ts
key-decisions:
  - "Keep the command alive through pending writes. Invalidate reads on Back and disposal."
  - "Drop callbacks from the previous form before Pi repaints a newly inspected scope."
patterns-established:
  - "Render by cell width, with trusted action columns and separately retained raw identifiers."
requirements-completed: [PBN-01, PBC-01, PBC-06, PBO-07, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: "Both commands open an offline browser and stay usable with an empty or unreadable catalog."
    requirement: PBN-01
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#Both commands keep an empty browser open"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
  - id: D2
    description: "Browse lists eligible offers and Installed keeps each scope and version distinct."
    requirement: PBC-01
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#A shared marketplace keeps each scope's installation and availability"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
  - id: D3
    description: "A real install writes the chosen scope and configuration, then refreshes the browser."
    requirement: PBL-02
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#The browser installs a plugin in the chosen scope and configuration"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
  - id: D4
    description: "Cancel, repeated confirmation and interrupted reads keep the command and editor usable."
    requirement: PBO-07
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#cannot submit a previous scope while the next offer awaits repaint"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
  - id: D5
    description: "Untrusted text stays in the content area and clipped choices dispatch their original identifiers."
    requirement: PBC-06
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#Clipped names install the intended plugin"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
  - id: D6
    description: "The two terminals matched on 35 transitions with the approved control changes."
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case I1"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
    human_judgment: false
  - id: D7
    description: "Both MCP implementations passed 45 browser scenarios, and the standalone replay passed in both themes."
    requirement: PBV-02
    verification:
      - kind: automated_ui
        ref: "npm run test:tui"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
    human_judgment: false
duration: 37 min
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 03: Persistent browser and first install Summary

**Pi keeps Browse open through inspection, scoped installation and refresh. The user can check the installed record, return to the list and exit to the editor.**

## Performance

- Duration of 37 min
- Started 2026-12-21T03:44:05Z
- Completed 2026-12-21T04:21:12Z
- Completed 3 tasks across 15 files in 2 implementation commits
- Used Node v26.15.1. The realized Git diff contained 252,642 characters before this summary.

## Accomplishments

- Both commands open an offline browser and stay usable with an empty or unreadable catalog. (E1 to E5)
- Browse lists eligible offers and Installed keeps each scope and version distinct. (C1 to C4 and M1 to M3)
- A real install writes the chosen scope and configuration, then refreshes the browser. (I1 and I2)
- Cancel, repeated confirmation and interrupted reads keep the command and editor usable. (K1 to K5 and R1)
- Untrusted text stays in the content area and clipped choices dispatch their original identifiers. (C5 to C7)
- The two terminals matched on 35 transitions with the approved control changes. (E1, E2, E5, I1 and K3)
- Both MCP implementations passed 45 browser scenarios, and the standalone replay passed in both themes. (A1 to A6 and the migrated browser cases)

## Task Commits

1. Tasks 1 and 2 share `9ef07245e` (feat). The plan requires the overlay and all former picker consumers to land together. This preserves a green interface at every committed revision.
2. Task 3 is `60e29c43f` (fix). It covers hostile labels and hidden controls and prevents stale scope callbacks from dispatching before the next paint.

The summary is the separate documentation commit immediately following the two measured commits.

## Files Created/Modified

- `edge/handlers/plugin/browse.ts` and its test join two scoped offline loads, use the shared completion cache and MCP choice, reject ambiguous references and own in-flight work.
- `edge/browser/plugin-browser.ts` and its test implement and exercise page history, scoped operations, stale reads, focus, responsive rendering and terminal safety.
- `orchestrators/plugin/shared.ts` and its test expose physical layer reads to the browser through the existing orchestrator. `platform/pi-api.ts` and its test retire the old border binding.
- `test/edge/register.test.ts` drives the registered overlay before its close promise resolves.
- `features/plugin/browse.feature`, `features/lib/plugin-picker.ts` and the picker steps drive an actual Pi terminal and compare rows, raw output, state and files.
- The scripts `tui-browser-cases.mjs`, `tui-compare.mjs` and `tui-verify.mjs` supply neutral cases, compare recorded frames and replay the production install independently. No files were deleted.

## Decisions Made

- Applied D-PBT-01 and D-PBT-02. The same handlers and state-generation checks serve typed and interactive commands. The overlay never fetches a remote offer automatically.
- Resolve controls from the current render. Ignore releases and unrecognized reports, suppress hidden controls and preserve the selection through restoration. Escape returns one page from Info, where Enter has no action.
- Keep command results local to the overlay. The latest accepted read may update it. The command still awaits an outstanding write after disposal.
- The original 14 scenarios map by original line at `e5b3b49f1` to I1/E5 (8, 42), A1/A2/A3 (65, 74, 83), C1/E4/M1 (92), I2 (142, 170, 190), K1/K2 (210, 232), E1 (251) and both directions of C3 (258, 274). The I7 extension of the last pair belongs to 01-04.

## Verification

All commands below exited 0 on the delivered inputs. The implementation commits ran the repository hooks, including `npm run check:commit`. The combined-tree gate belongs to the orchestrator.

| Command or check | Evidence |
| --- | --- |
| `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/handlers/plugin/browse.test.ts test/edge/register.test.ts` | Each owner pair met 100% lines, branches and functions. The handler covers both physical layers, offline cache reuse, admission and late command failure. |
| `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | The component passed 38 owner tests with 100% lines, branches and functions. |
| `npm run check:features` | No orphaned or ambiguous picker steps. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | 45 scenarios and 909 steps passed. |
| `npm run test:cucumber:profile -- --profile builtin --config .gsd/tdd-evidence/01-03/profiles.json --format junit:.gsd/tdd-evidence/01-03/passbuiltin.xml features/plugin/browse.feature` | 45 scenarios and 909 steps passed. An ignored copy of the Cucumber profiles omits the builtin tag filter so the same browse cases execute with the builtin MCP implementation. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --name 'Catalog text|Clipped names|A small terminal|A released key'` | All 11 selected examples and 249 steps passed. |
| `npm run test:tui` | Two production runs passed. Inspected the dark and light installed screenshots in `tmp/tui-verification/`. Both show lint 2.0.0 in Project, Info focused and the reload reminder. |
| `node scripts/tui-compare.mjs --self-test` | 24 control frames matched. The comparator rejected altered focus, adjacent cells, expired allowances, wrong sequences and missing evidence. Control evidence in `$TMPDIR/pi-tui-compare-Xpa8k3`. |
| `git diff --check` and Git ancestry | Both commits are descendants of the recorded base, with no file deletions or untracked outputs. |

### Red and green evidence

The GSD classifier returned `RED_EVIDENCE_OK` on the named failures below. The raw TAP and JUnit reports, recorded commands and semantic assessments are temporary worktree evidence under `.gsd/tdd-evidence/01-03/`. The durable findings follow.

| Proof | Failure observed before correction |
| --- | --- |
| old | The production dark replay reached the obsolete marketplace picker at the first browser assertion. |
| redpty and rednames | The old route failed 22 of 34 cases. The empty-home assertion saw the editor. After distinguishing two fixture skill directories, the separate equal-name case reached the same obsolete picker. The fixture failure itself was excluded. |
| injectionRed | Reducing control filtering to tab and line breaks let the injected CSI color escape reach raw output. C5 caught the exact sequence before ALOG. |
| identityRed | Substituting the first clipped name at dispatch made the User record contain the suffix -a instead of the selected -b. C6 also checks the Base file, Local absence, staged skill contents and unaffected Project bytes. |
| widthRed | Moving the compact breakpoint to 79 broke the three C7 header checks at 79 columns. |
| hiddenRed | Removing the resize page exposed the installation form in all five K4 examples at 59×20, 60×19 or 59×19. |
| pressRed | Pi normally filters release events. Temporarily forwarding a release as a press at the overlay boundary caused K5 to see an installed record instead of the unchanged form. |
| mouseRed | An unrecognized secondary button report cleared the previous success notice in the component. |
| staleRed | A Project inspection finished before repaint. End and Enter dispatched an unintended fourth command using the previous User callback. The fixed sequence contains only the three Info reads. |

All injected changes were undone individually. Repeating the matching cases on the final code passed. The tests also check that stale fulfillment and rejection after Back or host disposal cannot redraw the browser. The final tree contains no test mutations.

### Paired replay

Ran `node scripts/tui-compare.mjs --case ID` separately for each ID below. The prototype pin was `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` and production was `60e29c43ff6a9cf745e86fe5051c8d57cccb7f1e`. Each folder under `$TMPDIR` has the run record, host frames and both raw records at every zero-based input index. All shared cells matched after the approved interim changes. Local evidence may expire with the temporary directories.

| ID | Matches | Input order | Evidence directory |
| --- | --- | --- | --- |
| E1 | 6 | Browse → Installed → Editor → Browse → Installed → Editor | `pi-tui-compare-GpxKmN/E1-120x40-dark-color` |
| E2 | 4 | Browse → Editor → Browse → Editor | `pi-tui-compare-azuTVl/E2-120x40-dark-color` |
| E5 | 5 | Browse → Reflow → Editor → Reopen → Editor | `pi-tui-compare-FBVt9X/E5-120x40-dark-color` |
| I1 | 12 | Browse → Compact browser → Focus lint → Focus formatter → Focus lint → Lint details → Install form → Install lint → Info → Back → Back → Installed | `pi-tui-compare-tpq9Y2/I1-120x40-dark-color` |
| K3 | 8 | Browse → Focus app → App details → Focus Info → Read Info → Back → Back → Editor | `pi-tui-compare-mnUnAw/K3-120x40-dark-color` |

### Temporary control differences

The following table groups identical recorded changes under the 2026-12-20 approval in 01-CASES.md. All runs used the dark theme with color. Each index names a case and its zero-based input position. Coordinates are one-based. Shifts are horizontal cell counts unless they name rows. Removing the late tabs leaves the logo fixed. The empty Bootstrap action and Enter hint give way to offline add guidance. The reload action becomes a reminder to run /reload after closing. Each allowance expires at the indicated phase or earlier when its control ships.

| Inputs | Viewport | Control | Change | Due |
| --- | --- | --- | --- | --- |
| I1.11 | 80x24 | `⌕ Search installed plugins…` | rows 4 to 21 up 1 | 2 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `⌕ Search plugins…` | rows 4 to 37 up 1 | 2 |
| E5.1, E5.3 | 240x24 | `⌕ Search plugins…` | rows 4 to 21 up 1 | 2 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `⌕ Search plugins…` | rows 4 to 21 up 1 | 2 |
| I1.7, I1.8, I1.9, I1.10, I1.11 | 80x24 | `Pending, Messages (1), Settings` | row 2, col 44, shift 0 | 2 |
| E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 | 120x40 | `Pending, Messages, Settings` | row 2, col 44, shift 0 | 2 |
| E5.1, E5.3 | 240x24 | `Pending, Messages, Settings` | row 2, col 44, shift 0 | 2 |
| I1.1, I1.2, I1.3, I1.4, I1.5, I1.6 | 80x24 | `Pending, Messages, Settings` | row 2, col 44, shift 0 | 2 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F` | rows 4 to 37 up 1 | 2 |
| E5.1, E5.3 | 240x24 | `Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F` | rows 4 to 21 up 1 | 2 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F` | rows 4 to 21 up 1 | 2 |
| I1.11 | 80x24 | `Scope ^S: (x) All  ( ) Project  ( ) User` | rows 4 to 21 up 1 | 2 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Type to search` | row 39, col 46, shift -17 | 2 |
| E5.1, E5.3 | 240x24 | `Type to search` | row 23, col 46, shift -17 | 2 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `Type to search` | row 23, col 46, shift -17 | 2 |
| I1.11 | 80x24 | `Type to search` | row 23, col 47, shift -17 | 2 |
| I1.10, I1.11 | 80x24 | `Reload now ^R` | row 22, col 14, shift -4 | 3 |
| I1.7, I1.8, I1.9 | 80x24 | `Reload now ^R` | row 22, col 3, shift -4 | 3 |
| I1.6 | 80x24 | `[ ] Map model (Claude to Pi)` | rows 16 to 21 up 1 | 4 |
| I1.6 | 80x24 | `[ ] Partial (omit unsupported components)` | rows 16 to 21 up 1 | 4 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Selection checkbox` | row 5, col 5, shift -4 | 4 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Selection checkbox` | row 6, col 5, shift -4 | 4 |
| E5.1, E5.3 | 240x24 | `Selection checkbox` | row 5, col 5, shift -4 | 4 |
| E5.1, E5.3 | 240x24 | `Selection checkbox` | row 6, col 5, shift -4 | 4 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `Selection checkbox` | row 5, col 5, shift -4 | 4 |
| I1.1, I1.2, I1.3, I1.4 | 80x24 | `Selection checkbox` | row 6, col 5, shift -4 | 4 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Space select` | row 39, col 15, shift -15 | 4 |
| E5.1, E5.3 | 240x24 | `Space select` | row 23, col 15, shift -15 | 4 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `Space select` | row 23, col 15, shift -15 | 4 |
| I1.11 | 80x24 | `Actions ^A` | row 4, col 45, shift -13 | 5 |
| I1.7 | 80x24 | `Reinstall` | rows 14 to 20 up 1 | 5 |
| I1.9 | 80x24 | `Reinstall` | rows 14 to 21 up 1 | 5 |
| I1.7 | 80x24 | `Update now` | rows 14 to 20 up 1 | 5 |
| I1.9 | 80x24 | `Update now` | rows 14 to 21 up 1 | 5 |
| E1.0, E1.3 | 120x40 | `Bootstrap ^B` | rows 4 to 6 and hint on row 39 replaced | 6 |
| E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `Bootstrap ^B` | row 4, col 58, shift -15 | 6 |
| E5.1, E5.3 | 240x24 | `Bootstrap ^B` | row 4, col 58, shift -15 | 6 |
| I1.1, I1.2, I1.3, I1.4, I1.10 | 80x24 | `Bootstrap ^B` | row 4, col 58, shift -15 | 6 |
| K3.2, K3.3, K3.4, K3.5 | 120x40 | `? help` | row 40, col 11, shift -9 | 8 |
| E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 | 120x40 | `? help` | row 40, col 23, shift -9 | 8 |
| E5.1, E5.3 | 240x24 | `? help` | row 24, col 23, shift -9 | 8 |
| I1.5, I1.6, I1.7, I1.8, I1.9 | 80x24 | `? help` | row 24, col 11, shift -9 | 8 |
| I1.1, I1.2, I1.3, I1.4, I1.10, I1.11 | 80x24 | `? help` | row 24, col 23, shift -9 | 8 |

## Deviations from Plan

### Auto-fixed Issues

1. **[Rule 2 - Project instructions] Commit subjects and test staging.** Across all tasks, the committing skill requires descriptive scopes without GSD numbers. The plan requires the new interface to land green. Kept the RED evidence outside Git and used the two green commits above. The subject-based GSD lookup finds no numeric scopes. The on-disk ledger, `git rev-list` and ancestry checks verify the two task commits directly.
2. **[Rule 2 - Physical layers]** Task 1 needed the existing layer reader without introducing an edge-to-persistence dependency. Broadened its input in `orchestrators/plugin/shared.ts` and tested it in the mirrored pair. The hook and Local/Base cases passed in `9ef07245e`.
3. **[Rule 3 - Obsolete binding]** The replaced picker left the Pi border re-export unused. Fallow traced the binding and identified no production caller. Removed only the re-export and its mirror assertion from the platform pair. Fallow and direct checks passed in `9ef07245e`.
4. **[Rule 3 - Comparison setup]** During task 2, E2 and K3 needed the existing local control rules and E5 lacked an idle host frame at 240×24. Extended `scripts/tui-compare.mjs` to include the named cases and capture all resized host baselines. The prototype and its pin stayed unchanged. The five journeys and comparator controls passed after this change in `9ef07245e`. All five journeys were repeated on the final revision.
5. **[Rule 1 - Stale input]** Task 3 exposed the stale scope and cleared notice described above. The component and its owner tests in `60e29c43f` discard old callbacks and ignore unrecognized input. Both regression tests passed.

Five adjustments kept the browser within its existing command, dependency and filesystem boundaries.

## Issues Encountered

The normal Cucumber stand-ins and Chromium replay needed host access for local processes. Verified the pinned optional test peers from an existing offline cache. No dependency files changed. The first hook run flagged an import order, which was corrected before retrying with hooks enabled. The dash fixer normalizes literal range separators, so the expected and rendered ranges use the explicit Unicode escape for the pinned en dash.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-04. The additional scope and recovery cases belong to that plan. Plan 01-05 owns the exhaustive paired matrix, independent typed-command effect comparisons and final case audit. This work verified the five named paired journeys and the production scenarios. It did not run the full `--all` matrix or the combined-tree `npm run check`. All seven IDs remain shared under the ready-IDs gate. The orchestrator owns shared progress, requirement and post-wave writes. No new directory, dependency, external API or source convention requires a codebase map change.

## Self-Check: PASSED

All 15 modified paths and this summary exist. Both task commits are ancestors of the measured production HEAD. The seven coverage entries have passing evidence. The worktree contains no changes to shared planning files.
