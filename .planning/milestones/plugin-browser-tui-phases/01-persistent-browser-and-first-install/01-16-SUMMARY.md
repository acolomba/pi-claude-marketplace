---
phase: 01-persistent-browser-and-first-install
plan: "16"
subsystem: ui
tags: [pi, plugin-browser, uninstall, terminal, cucumber]
requires:
  - phase: "01-06"
    provides: M3 keyboard paths and scoped removal fixtures
  - phase: "01-07"
    provides: Locked removal previews and stale preview controls
  - phase: "01-15"
    provides: Current browser, scenario runner and production case inventory
provides:
  - A visible selection when inverse styling leaves the removal label unchanged
  - Separate evidence of the reference defect and the actual Pi terminal cells
  - Independent Cancel and Project uninstall checks against saved scope files
affects: [plugin-browser, uninstall, paired-replay, phase-verification]
actuals:
  tokens: 9585
  tasks: 3
  commits: 6
plan_head_before: 6c94359696c8e5fd06dc53031e3d9f9de6ac75d9
plan_head_after: 56b9a09491e4ace3416e2c3e5ab09ebef2afeb2e
tech-stack:
  added: []
  patterns:
    - Compare the selected padded label with the result of one inverse call.
    - Read the complete button row after replaying terminal output and resizes.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/uninstall.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-scenarios.mjs
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/plugin-browser.test.ts
key-decisions:
  - "D-PBT-06 permits a single ❯ in the spacing before the selected label only when inverse returns the input unchanged."
  - "D-PBT-02 and D-PBT-04 keep the original reference frames and simulated destinations separate from Pi's terminal and disk evidence."
patterns-established:
  - "Check a destructive choice before Enter, then verify the files independently."
requirements-completed: [PBO-01, PBO-07, PBV-01, PBV-02]
coverage:
  - id: D1
    description: Cancel and Uninstall remain visible as the cursor moves, resizes and reopens.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#marks only the current removal choice when inverse leaves it unchanged"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#keeps both padded removal choices in their original columns with inverse"
        status: pass
    human_judgment: false
  - id: D2
    description: Cancel preserves both scopes and explicit Uninstall removes only Project.
    requirement: PBO-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Without inverse styling Cancel stays visible before Enter"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Without inverse styling Uninstall becomes visible before removal"
        status: pass
      - kind: integration
        ref: "/private/tmp/plugin-browser-01-16.He00ZE/evidence/final-5.log"
        status: pass
    human_judgment: false
  - id: D3
    description: Independent reference replays retain the missing cue and validate both destinations.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-scenarios.mjs '^Without inverse styling'"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-scenarios.mjs"
        status: pass
    human_judgment: false
  - id: D4
    description: Settled terminal cells distinguish each choice and preserve normal styled frames.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: 'node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/plugin-picker.test.ts'
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case M3-left,M3-arrows,M3-tab,M3-reverse,M3-confirm,M3-orphan,M4-cancel,M4-retain,M4-delete"
        status: pass
      - kind: automated_ui
        ref: "/private/tmp/plugin-browser-01-16.He00ZE/evidence/inspect.log"
        status: pass
    human_judgment: false
duration: 25 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 16: Visible removal choices without inverse styling Summary

**The removal prompt marks Cancel or Uninstall with ❯ when inverse styling has no effect. Both labels stay in their original columns.**

## Performance

- **Duration:** 25 min
- **Started:** 2026-12-22T15:32:58Z
- **Completed:** 2026-12-22T15:58:27Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- The same cursor drives the visible selection and Enter. Default Cancel, both arrows, repeated directions, Tab, Shift Tab, resize and reopen have owner tests.
- Two isolated Pi sessions verified the effects on both scopes. Cancel left all files intact. Uninstall removed only the Project installation, declaration, skill and saved data.
- The independent pin retained its invisible selection under identity inverse. Its next action proved which choice it had selected.
- The terminal reader checked the final row and rejected misplaced or missing cues. All 165 requested and additional styled comparison frames matched.

## Task Commits

| Task | Test commit | Implementation and verification commit |
| --- | --- | --- |
| 1. Show the selected choice without inverse styling | `e21c994ad` | `208f90725` |
| 2. Read the selected label from the final screen | `a726a7c4b` | `4db9f6407` |
| 3. Verify each choice against the saved files | `e67a76cf3` | `56b9a0949` |

All six commits passed the repository hooks. The metadata commit is separate. The recorded range contains the six task commits and 38,338 diff characters.

## Files Created/Modified

- `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts` renders the selected padded button once and replaces one space when the returned bytes match.
- `test/edge/browser/plugin-browser.test.ts` checks the styled and plain rows throughout navigation.
- `features/plugin/tui/uninstall.feature` describes both Project removal paths.
- `features/step_definitions/plugin/picker.steps.ts` sets the child capability before launch, checks the preview and reads the current choice.
- `features/lib/plugin-picker.ts` validates label positions, visible text and attributes after terminal events.
- `test/architecture/plugin-picker.test.ts` exercises valid rows and damaged cells, including resize and stale output.
- `scripts/tui-scenarios.mjs` replays the shared steps with the archived renderer and records raw frames and destinations.
- `scripts/tui-browser-cases.mjs` binds the two titles to their adapter profiles and exact outcome steps.
- `scripts/tui-case-proof.mjs` changes one disposable observation per opt-in fault.

## Decisions Made

D-PBT-06 applies only when the selected label comes back unchanged from inverse. A theme or terminal name cannot enable the fallback. The renderer preserves the existing padded words, gap, width and inverse output. Navigation, submission, expected removal, typed defaults, scope validation, file operations and output transport are unchanged. D-PBT-01 keeps unfinished controls hidden. No new decision was required.

## CR-17 evidence

The archive is `/private/tmp/plugin-browser-01-16.He00ZE` outside the worktree. Paths below are relative to it. Node v26.15.1 and Pi 1.9.1 ran the final checks on `56b9a09491e4ace3416e2c3e5ab09ebef2afeb2e`. Each `evidence/final-N.cmd` records the command, input revision, runtime, UTC time and exit status. The matching logs and empty diffs cover N = 0 through 13. The six hook logs are in `evidence/` under `red1-retry`, `green1-retry`, `red2`, `green2-retry`, `red3` and `green3`.

### Fixture and reference

Both paths used fresh homes, a local tools marketplace in User/Base, enabled app@tools 1.0.0 and app-skill in User/Base and Project/Base, no Local declaration, and distinct notes.txt files containing “User notes” and “Project notes”. Each path saved both scope maps. Only the two test children received TERM=xterm-256color and FORCE_COLOR=0. At 120×40, `/claude:plugin browse` followed by Right Enter End Up Enter Enter selected Project, opened the Base form and previewed deletion of saved data while leaving unused dependencies in place.

The archived renderer at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` ran first. The pin alone used Down Space Down to clear its checked Prune option before the last Enter. Phase 5 owns the expiry of that adjustment. The original checked preview remains in `pin/checked.json`.

- `pin/cancel-styled.json` and `pin/confirm-styled.json` show the complete inverse span moving between the padded labels. The unselected label remains plain.
- `pin/cancel-plain.json` and `pin/confirm-plain.json` preserve the original defect. With identity inverse the row stayed `    Cancel    Uninstall ` through Right and Left. The recorded keys and next action prove selection even with identical frames. Right Left Enter returned to the form with both records. Right Enter left the User record. These destinations are simulated.

### Real terminal and files

Before the fix both scenarios failed at the first Cancel assertion in `evidence/before.ndjson`. No removal followed either failed assertion. A separate disposable probe captured Right input and synchronized output with unchanged cells in `right-confirm-23.json` and `right-confirm-right.json`. Enter then removed Project alone in `right-confirm-removed.json`. Restoring the old rendering reproduced both failures in `restored.ndjson`.

The saved Pi events, editor captures and file maps are in `evidence/final-{cancel,confirm}-*.json` and `evidence/final.ndjson`. Their capture diff matches the final task commit. `evidence/inspect.log` compares the full cell grids and attributes. Against the original plain frame, exactly one blank changed to ❯ at row 15, column 3 for Cancel or column 13 for Uninstall, counted from one. Left restored the entire initial grid. No other cell or attribute changed.

- **M3-plain-cancel** showed Cancel at step 23, Uninstall after Right at 25 and Cancel after Left at 27. Enter returned to the form. Three Escapes reached the editor and the installed list ran there. Both scopes, skills and notes survived with zero Project lock attempts during confirmation.
- **M3-plain-confirm** showed Cancel at 23 and Uninstall at 25 before Enter. Pi showed “✓ Uninstalled app from Project scope.” once, “Run /reload after closing.” and the surviving User row. Escape returned to a working editor. The public installed list showed only User. Project/Base lost the declaration, record, skill and data directory. User stayed unchanged. The full path made three Project lock attempts across the transaction and two cleanups. The typed `/claude:plugin uninstall app@tools --scope project` control passed all 17 steps with the same result in `evidence/typed.ndjson`.

### Failing controls and clean reruns

The four reports `evidence/{cue,owner,reader,index}-red.json` and their verdict logs record RED_EVIDENCE_OK and the semantic checks. Both terminal cases reached the unmarked prompt. The owner observed ten unmarked frames while the styled control passed. The old reader accepted a shifted inverse span and missed the valid marker. The case index failed on the missing registration. All failures reached the intended assertions. The complete registry now maps 121 examples and removing either new entry fails the check.

- `evidence/lost.ndjson` and `evidence/wrong.ndjson` each failed both cases at the last choice check before Enter. Thirty controls on five real captures passed after checking altered events and restoring the originals. The 48 picker tests reject stale, partial, hidden, shifted, duplicate and mixed cues, including changes in neighboring cells.
- `reports/input`, `reports/red-adapter.ndjson` and `reports/green-adapter.ndjson` preserve the fresh selected run. The optional import applied only to these fault and clean reports. The fault run exited 1 with exactly the two nominated failures, 73 passed steps, 10 following steps skipped after failure and all eight hooks passed. Each case had one changed observation after the real action. The clean run exited 0 with 85 steps and eight hooks passed. The report inspector checked freshness, IDs, target steps and attachments in both copies.
- **Write on Cancel** added unexpected@tools to the observed Project claude-plugins.json list. Step 35 at `picker.steps.ts:603` rejected the changed declarations and staged files.
- **Lost sibling** changed the observed User pi-claude-marketplace/state.json tools plugin keys from [app] to []. Step 32 at `picker.steps.ts:629` rejected the missing User installation.

## Verification

| Checks | Result | Archive |
| --- | --- | --- |
| Reference first, both new adapter cases, direct coverage, feature lint and picker tests | 83 clean steps, 1,443/1,443 lines, 577/577 branches, 149/149 functions, feature lint passed, 48/48 tests | `evidence/final-0.log` through `final-4.log`, `coverage-final.log` |
| Tracer rerun before expansion | All four checks passed | `evidence/tracer-*.log` |
| Fault isolation and clean recovery | Both expected failures and both clean results verified | `evidence/final-5.log`, `reports/` |
| M3 keyboard, confirmation, orphan and two plain cases | Eight cases and 233 steps passed, all 86 default shared examples passed | `evidence/final-6.log` through `final-8.log` |
| Layered cancellation, retention and stale previews | Five cases and 193 steps passed | `evidence/final-9.log`, `final-10.log` |
| Comparator self-test | Ten tests passed, 26 control frames matched, altered evidence rejected | `controls/`, `evidence/final-11.log` |
| M3-left, arrows, tab, reverse, confirm, orphan and M4-cancel, retain, delete | Nine dark routes matched 103/103 frames | `visual-12/`, `evidence/final-12.log` |
| Additional M3 arrows and confirmation controls at 60×20 and 80×24 | Four light and dark NO_COLOR routes matched 62/62 frames | `visual-13/`, `evidence/final-13.log` |

## Deviations from Plan

**1. [Rule 2 - Repository commit policy]** All three tasks used the required descriptive `browser` scope. AGENTS.md and the committing skill forbid numeric plan scopes and require passing hooks. The first commits carry the scenarios, styled controls and case registrations. The failing owner and reader assertions were recorded before implementation and committed with their fixes. The last two tasks change test infrastructure only, so their implementation commits use `test`. The numeric subject resolver returned `no-matching-commits`. The saved plan base, six ancestor checks and exact file list establish the range instead.

**Total deviations:** One repository policy adjustment across the six commits listed above. It affects commit grouping and lookup only.

## Issues Encountered

The reference driver required Enter and End Up Enter in separate steps. Splitting them preserved the key sequence. The initial lock expectation counted only the main transaction. Tracing showed the two existing cleanup attempts. The cell reader accounts for the terminal's emitted trailing space. The initial hook runs caught replay complexity, formatting and a private type reference. Each was corrected before committing. No unresolved issues remain.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

CR-17 supplies evidence for T-01-38. T-01-45 is covered by the visible choice and cell checks. T-01-46 is covered by the saved maps, lock counts, stale preview checks and two file faults. T-01-47 is covered by the independent pin and Pi captures plus missing and wrong cue failures. T-01-SC retains the locked dependencies. No dependency files changed.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-17. The focused CR-17 checks pass. The paired plain routes at all sizes, `--record-selected` and both audits belong to 01-17. The visual inventory and evidence ledger are unchanged. The parent owns the combined-tree `npm run check` and all shared phase, requirement, review and security records.

## Self-Check: PASSED

Verified all nine changed files, the six task commits on this branch, the external captures and both selected reports. The worktree contained no other pending changes.
