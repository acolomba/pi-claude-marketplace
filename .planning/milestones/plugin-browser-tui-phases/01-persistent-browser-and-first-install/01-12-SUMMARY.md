---
phase: 01-persistent-browser-and-first-install
plan: "12"
subsystem: ui
tags: [pi, plugin-browser, navigation, scope, cucumber, terminal]
requires:
  - phase: "01-11"
    provides: Fresh detail inspection and protection against superseded completions
provides:
  - Scoped marketplace history after installation, removal and refusal
  - Public browser tests for changed, missing and reordered records
  - Three K10 terminal journeys with independent focus and filesystem checks
affects: [plugin-browser, browser-replay, marketplace-navigation]
actuals:
  tokens: 13478
  tasks: 3
  commits: 6
plan_head_before: 5aa8488168ab388601615f605e64392c71ff9ce7
plan_head_after: 12b27caf540b9733e614cee4b9129371ce218b75
tech-stack:
  added: []
  patterns:
    - Restore each list from its own refreshed rows and scoped identity.
    - Pair the states before and after a competing action in independent terminal sessions.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - features/plugin/tui/navigation.feature
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-evidence.json
key-decisions:
  - Match a marketplace by raw name and scope. A missing parent invalidates its descendants.
  - Keep the original offer on refusal and the original installation when adding a second scope.
  - Compare the refusal prefix and seeded return path separately. Only Pi runs the competing installation.
patterns-established:
  - Use the old row index, bounded by the last surviving row, when a selected key disappears.
requirements-completed: [PBC-01, PBO-01, PBO-07, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: Installing from the Project catalog selects Info and matches the typed install through reload.
    requirement: PBL-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/navigation.feature#Installing from a marketplace preserves every parent page"
        status: pass
    human_judgment: false
  - id: D2
    description: Full removal clears the Project installation and saved data and returns directly to the available offer.
    requirement: PBO-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/navigation.feature#Removing from a marketplace returns to that catalog"
        status: pass
    human_judgment: false
  - id: D3
    description: A competing installation leaves the refreshed detail, four Back destinations and a working editor.
    requirement: PBO-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/navigation.feature#A refused marketplace action keeps the scoped Back path"
        status: pass
    human_judgment: false
  - id: D4
    description: Reordering or losing scoped records preserves valid selections and discards invalid descendants.
    requirement: PBC-01
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#drops the catalog when only a like-named marketplace in another scope survives"
        status: pass
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: Each shared K10 key and Back frame matches the pin at the supported sizes and appearances.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case K10-install,K10-remove,K10-refuse"
        status: pass
      - kind: automated_ui
        ref: ".gsd/tdd-evidence/01-12/final11.cmd"
        status: pass
    human_judgment: false
  - id: D6
    description: The three production examples reject lost focus and reproduce their evidence from fresh homes.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --record-selected .gsd/tdd-evidence/01-12/final-reports K10-install,K10-remove,K10-refuse"
        status: pass
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
    human_judgment: false
duration: 1h 18m
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 12: Scoped marketplace navigation Summary

**After a plugin action, Escape walks back through the original scoped catalog, marketplace and root. A full uninstall returns directly to the catalog.**

## Performance

- Duration was 1h 18m, from 2026-12-22T01:56:14Z to 2026-12-22T03:14:55Z.
- Three tasks changed seven files in six commits before this summary.

## Accomplishments

- CR-11 maps to K10-install. One Project/Base install selects Info on the refreshed app. Four Escapes reach app in tools, Browse plugins, tools on Marketplaces and the editor. The declaration, installation and companion artifacts match an independent typed installation through reload.
- K10-remove confirms full removal, including saved data. The catalog selects the available app next to lib. Three Escapes reach the editor. User records stay intact.
- K10-refuse runs a competing Project install before submit. Pi shows the refusal and the fresh installed action without another write or reload. Four Escapes restore the same route and the editor accepts a list command.
- The browser follows the selected scoped identity through reorder, resize and successive refreshes. Tests cover an empty list, lost first and last rows, a missing marketplace, a retained declaration, a failed refresh and an inspection that completes after Back.
- The comparison checks each shared transition, including the return path after the separate seeded start for K10-refuse.
- Each K10 scenario fails with focus removed at its own first catalog assertion. Separate controls catch the original jump, a wrong scope and a missing marketplace page.

## Task Commits

1. **Task 1 RED: Require every marketplace parent after installation** - `2b1d3427b` (test)
2. **Task 1 GREEN: Restore scoped marketplace pages after installation** - `757b0de22` (fix)
3. **Task 2 RED: Check scoped removal and refusal through the editor** - `bde347823` (test)
4. **Task 2 GREEN: Keep the original scoped offer after refusal** - `d5c353972` (fix)
5. **Task 3 RED: Require scoped marketplace journeys in paired replay** - `714069da1` (test)
6. **Task 3 GREEN: Compare scoped return paths and record focus proofs** - `12b27caf5` (test)

All commits ran the normal hooks. No separate refactor was needed.

## Files Created or Modified

- `plugin-browser.ts` captures the incoming route, rebinds each surviving position and inspects the refreshed catalog subject under the existing generation guard. `plugin-browser.test.ts` drives public input and checks visible rows and actions.
- `navigation.feature` and `tui-scenarios.mjs` specify the three shared journeys and their production effects.
- `tui-browser-cases.mjs` and `tui-compare.mjs` specify the fixtures, inputs and transition counts. Only three adapter rows changed in `tui-browser-evidence.json`.

## Decisions Made

- Restore Marketplaces from the sorted marketplace collection using the raw name and scope. Restore a plugin from the originating list by name, marketplace and scope. Clamp the previous index and offset if a row disappears. Never keep a vanished marketplace's pages under its sibling.
- A successful first install follows the chosen scope. Refusal and second-scope installation preserve the original subject. A full uninstall drops the detail even when the offer survives. Submitted forms and confirmations leave the history.
- The pin cannot execute the competing submit. Compare through the Project/Base form, then start a separate pair with app installed. No transition joins the two sessions. Only Pi proves the refusal and unchanged files.
- At the scoped uninstall form, the reference alone takes Down, Space, Down after checks on the subject, scope and layer. The runner checks Keep off, Prune checked then unchecked and submit focus. The safe confirmation starts at Cancel. The Pi input and existing form validator are unchanged.

## Verification

The worktree holds raw evidence under `.gsd/tdd-evidence/01-12/`. Preserve this ignored directory before cleanup. The command files include the revision, Node version, invocation, time and exit status. All three RED records passed `gsd_run check tdd-red-evidence` with `RED_EVIDENCE_OK`.

| Task | RED observation and semantic assessment | GREEN evidence |
| --- | --- | --- |
| 1 | `pi1b-red.log` passed 31 steps before Escape landed on extras [user] at the root. `unit1-red.json` reached installed Info and then failed the catalog assertion on that same root. | `tracer0` through `tracer2` repeated the pin, real adapter and coverage checks after commit. The first Escape selects installed app in tools [project]. |
| 2 | Task 1 already preserved the common removal and competition routes. `unit2-red.json` exposed a separate refusal that discarded the surviving User detail when the Project target was absent. | `owner-final.log` passed all 79 browser tests. `t2green2.log` passed 16 adapter scenarios and 412 steps, including root, K3, I7, M3, R4, retained layers and concurrent changes. |
| 3 | `route-red.json` ran the named route assertion and found zero K10 entries where it required three. | The comparator now checks the fixture, exact input order, length and seeded route. All ten comparator tests passed, including 26 control frames. |

The isolated controls returned exit 1 at the intended observations. `root-jump.log` failed all three catalog assertions with the original browser. `wrong-scope.log` failed after refusal with a User title above the Project app. `missing-page.log` failed after removal when Back skipped Browse plugins and reached the correct root row too soon. Their setup and cleanup hooks passed.

Final results on Node v26.15.1 at `12b27caf5` against pin `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` follow. The numbered commands all exited 0.

- `final0` through `final5` passed all three selected pin cases, the install adapter scenario (43 steps), removal and refusal (92 steps), direct coverage (100% lines, branches and functions) and `npm run check:features`.
- `final6` matched 48 of 48 at 120×40 in `$TMPDIR/pi-tui-compare-QHTmZt`. Install matched 13, removal 16, refusal through the form 8 and its independently seeded return path 11.
- `final7` through `final10` passed the full proof audit (107 adapter cases with 2,181 steps and two builtin cases with 31 steps), all 70 pin examples, five audit tests and ten comparator tests.
- `final11` matched 774 of 774 transitions in 60 runs at 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and no-color modes. The matrix and frame logs are in `$TMPDIR/pi-tui-compare-upmAKb`. The two matrices together cover 822 transitions in 64 runs.
- `final-reports/red-adapter.ndjson` had three intended lost-focus failures at steps 29, 34 and 30 respectively with all eight hooks passing. The run exited 1. `final-reports/green-adapter.ndjson` passed all 138 steps and exited 0. Selected recording reproduced the committed ledger byte for byte. The three cases use the adapter profile only.

## Decisions on Verification

The Gherkin terminal uses 240 columns to show complete disposable home paths. The paired comparisons exercise the standard sizes separately. The seeded comparison uses the existing approved omissions for the catalog. It records the reference-only uninstall controls in the raw log. There were no unexplained differences.

## Deviations from Plan

1. **[Rule 2 - Repository commit policy]** All three tasks use descriptive `browser` scopes as AGENTS.md and the committing skill require. Numeric plan-subject lookup finds no commits. The persisted ledger, ancestry and phase evaluation identify the six task commits above. The public regressions preceded the fixes. The direct tests shipped with the passing owner changes to satisfy the hook.

**Total deviations:** One repository policy adjustment. It changed commit labeling and test grouping only.

## Issues Encountered

The optional test peers came from the existing version-matched cache. No package was installed. An early fixture expected one lock for full removal. The transaction, package cleanup and clone cleanup take three locks. The corrected trace checks all three. The first seeded comparison omitted the normal catalog presentation rules. Applying them to the registered route restored agreement without changing the pin.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-34 is covered by scoped rebinding, the same-name sibling test and unchanged User records. T-01-35 is covered by separate Back frames and the wrong-scope, lost-focus and missing-page controls. T-01-SC required no dependency changes.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-13. The gap-closure query returned no ready IDs. The parent owns shared planning records, review disposition and the combined-tree `npm run check` gate after merge.

## Self-Check: PASSED

All seven task files and this summary exist. Git ancestry, the worktree ledger and GSD phase evaluation confirmed the six task commits. The coverage classifier accepted all six deliverables without errors. Both matrices matched all planned transitions. No shared planning record changed.
