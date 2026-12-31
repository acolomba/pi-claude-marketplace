---
phase: 01-persistent-browser-and-first-install
plan: "15"
subsystem: ui
tags: [pi, plugin-browser, marketplace, cucumber, inspection, terminal]
requires:
  - phase: "01-11"
    provides: Inspection timing and stale callback checks
  - phase: "01-12"
    provides: Scoped marketplace return paths and K10 fixtures
  - phase: "01-13"
    provides: Selected Cucumber reports and the replay guide
  - phase: "01-14"
    provides: Catalog safety checks and the current production registry
provides:
  - A bounded post-install inspection in a disposable Pi terminal
  - Inline and paged feedback that survives input through the first presentation
  - Three independent R14 warning checks and the scoped return route
affects: [plugin-browser, installation, paired-replay, phase-verification]
actuals:
  tokens: 16507
  tasks: 3
  commits: 6
plan_head_before: 743e34c06c2685c66cb19adfd58bfa618cd4035e
plan_head_after: 48282ab6ee5be48cdaf7e5ad37b36b836c2d5c8e
tech-stack:
  added: []
  patterns:
    - Hold the third inspection on a real catalog read after the Project write lock clears.
    - Keep a notice pending until a full render can display it or present its document.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/lib/picker-inspection.ts
    - features/plugin/tui/install-results.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-scenarios.mjs
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/plugin-browser.test.ts
key-decisions:
  - Ignore navigation during the read and the gap before its first result frame. Keep Escape and interrupt available.
  - Retain the installed names in the active marketplace in their previous order and append additions on Back.
  - Keep the pinned simulation separate from the real Pi timing, staged resources and warnings.
patterns-established:
  - Verify a waiting reader, fresh Working frame, input acknowledgement and actual settlement before asserting the result.
requirements-completed: [PBC-01, PBO-01, PBO-07, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: A real Project install holds the post-write read through a fresh progress frame.
    requirement: PBL-02
    verification:
      - kind: unit
        ref: "test/architecture/plugin-picker.test.ts#post-install inspection"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#A delayed marketplace refresh shows the installation result"
        status: pass
    human_judgment: false
  - id: D2
    description: Down cannot dismiss an unseen short result or move the refreshed Info selection.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#Down during a marketplace refresh preserves the short result"
        status: pass
    human_judgment: false
  - id: D3
    description: End reaches the final warning and Escape restores the installed app and its parents.
    requirement: PBO-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#Down during a marketplace refresh preserves the last warning"
        status: pass
    human_judgment: false
  - id: D4
    description: The shared route, scoped offer and return path match the pinned simulation.
    requirement: PBC-01
    verification:
      - kind: integration
        ref: "node scripts/tui-scenarios.mjs"
        status: pass
    human_judgment: false
  - id: D5
    description: Removing just the last warning fails each selected assertion and all clean reports pass.
    requirement: PBV-01
    verification:
      - kind: e2e
        ref: "/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.CJZH9j/executor/confirmed.log"
        status: pass
    human_judgment: false
  - id: D6
    description: The existing R13, R11, K9 and K10 routes match all 47 transitions.
    requirement: PBV-02
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case R13-overflow-60x20-dark-color,R11-agent,K9,K10-install"
        status: pass
    human_judgment: false
duration: 34 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 15: Installation results during marketplace refresh Summary

**Down during the refreshed Info read leaves the installation result intact. Pi shows the short warning inline or opens the complete result through its last diagnostic.**

## Performance

- **Duration:** 34 min
- **Started:** 2026-12-22T14:24:43Z
- **Completed:** 2026-12-22T14:59:15Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- R14-control establishes the real post-write inspection with no input.
- R14-short keeps the success, helper warning, reload reminder and Info focus through Down.
- R14-long preserves all 17 rows and returns to the installed app and its scoped parents.
- All 84 shared examples run on the immutable reference, including these three routes.
- Three independent warning faults fail at their nominated assertions and pass with the original observations.
- R13-overflow, R11-agent, K9 and K10-install match the reference through all 47 paired transitions.

## Task Commits

| Task | RED | GREEN |
| --- | --- | --- |
| 1. Hold the real post-install inspection | `9081b429e` (test) | `bbe1ee0ae` (feat) |
| 2. Keep feedback until the first presentation | `9beb95336` (test) | `92b44a6b6` (fix) |
| 3. Check the last warning in each registered case | `f0b9fb9c9` (test) | `48282ab6e` (test) |

All six commits passed the normal hooks, including `npm run check:commit` and gitlint. The last pair changes test infrastructure only. No separate refactor was needed.

## Files Created or Modified

- `features/lib/picker-inspection.ts` holds a real read and records only event kinds and inspection numbers. `picker.steps.ts` combines the observer with file tracing, releases resources and attaches the order and settled frame.
- `install-results.feature` exercises Project/Base from Marketplaces. `test/architecture/plugin-picker.test.ts` rejects missing, premature, locked, reversed and stale evidence.
- `plugin-browser.ts` keeps pending feedback and restores the current marketplace. Its direct test pair covers the read, the repaint gap, both result lengths and cancellation.
- `scripts/tui-scenarios.mjs` replays the shared steps on the pin. `scripts/tui-browser-cases.mjs` maps the three adapter cases. `scripts/tui-case-proof.mjs` removes a single warning from a captured row only during the target assertion.

## Decisions Made

Navigation while reading or awaiting the first result frame does nothing. A render request, Working and a resize prompt cannot consume the notice. Escape still goes Back and invalidates the old inspection. Ctrl+C still closes the overlay. After an inline presentation the next recognized navigation key dismisses the notice normally. Overflow transfers all lines to the read-only document. Reload remains independent. There is no input replay, persistent history, new binding, command change or second output channel.

The pin cannot pause a filesystem read or stage a real companion. Its ordinary Enter goes straight to installed Info with `✓ Installed app.` and the reload reminder. The shared test checks that response and the same ancestors. Only Pi receives Down during the hold. D-PBT-05 still expires in Phase 3, when Messages and the two-row prompt return. The R13 pair retains that pinned prompt. At 60×20 the pin form reserves space for Partial and Map model and shows `Info 1–4 of 5`. Pi shows the full offer while those controls remain hidden until Phase 4. The replay checks both layouts explicitly. The first difference is in `pi-red.log` and the reference probes in `longprobe.log` and `longparents.log`.

## Verification and Evidence

The independent pin was `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The final clean Pi input was `48282ab6ee5be48cdaf7e5ad37b36b836c2d5c8e`, with Node v26.15.1 and Pi 1.9.1. Fresh adapter reports, input revision, clean diff, task diff, decisions and a verified copy of the ignored evidence are in `/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-selected.CJZH9j`. Under `executor/`, each run has a command, version, revision, start time, exit status, diff and log. Classifier records, verdicts, XML and NDJSON are alongside them. The original selected run is in sibling `browser-selected.HJh9wH`. Its diff from `f0b9fb9c9` matches the last task commit byte for byte.

### Fixtures and observations

Each fresh home starts with Project/Base `tools`, User/Base `spare`, no Local override and no installed `app@tools`. The app offers version 1.0.0, a skill and an agent. Both implementations start with `/claude:plugin browse`, Right twice, Down from spare to tools, then Enter on tools, Browse plugins, app, Install and the checked Project/Base form. The form shows the trust warning. Only the last Enter confirms. A second home runs the typed installation independently.

The actual event order was `start 1 → settle 1 → start 2 → settle 2 → commit 3 → unlock 3 → start 3 → down 3 → release 3 → settle 3`. R14-control omits only `down 3`. The disposable child checks the committed Project record and absent lock. A nonblocking writer proves a reader has opened the FIFO. The original manifest path is restored before input. The driver checks a fresh Working frame with reload and waits for Pi to process Down before releasing the original bytes. It requires settlement and a new non-Working frame. Deadlines, writer closure, listener removal and World cleanup bound the hold.

| Case | Clean Pi result | Isolated fault |
| --- | --- | --- |
| R14-control | At 240×40, installed app, Project, `❯ Info`, `✓ Installed app. Running agents requires pi-subagents. Install pi-subagents to use them.` and `Run /reload after closing.` | Remove only the companion warning at step 28. The summary remains. |
| R14-short | Same rows and focus after Down during inspection | Same loss at step 28, independently observed |
| R14-long | Resize the form to 60×20. Result shows 1–12 of 17, then 6–17 after End. The success and companion warning precede eleven ordered skipped libraries, the Project note and the final duplicate helper source warning. | Remove only `agent source "helper" at "[redacted path]` at step 45. The scrollbar and earlier rows remain. |

Escape from Result restores app Info. Back reaches the selected installed app, tools with Browse plugins selected, Marketplaces with Project tools selected, then the editor without another notice. The same terminal runs `/claude:plugin list`. All three scenarios check the Project declaration, enabled record, agent file, typed twin, staged resources and activation across reload, unchanged User bytes, absent Local file and one Project lock attempt. The long case also checks every existing library skill and the first helper agent.

### TDD and focused checks

1. `red1.json` reached the rejection assertion. An ordinary ready frame could pass without settlement. `control-proof.log` rejected the old trace. `drop.log` rejected a missing companion warning. `tracer-check` and `tracer-rerun` passed the pin, 47 Pi steps, eight hooks, 32 architecture tests and the feature check before expansion. The architecture tests reject early release, premature settlement, locked or missing starts, missing acknowledgement and stale frames.
2. `product-red.ndjson`, `short.json` and `last.json` show the correct Down interval on unchanged Pi. Both settled frames retained Info and reload but lacked the outcome. The no-key control passed. `gap.json` shows Down selecting Disable before the first paint. `order.json` exposes the installed-name order on Back. Removing only the notice guard in `revert.ndjson` reproduced both missing results. Restoring it passed. `verify2-final` passed all three pin examples, 178 Pi steps, eight hooks, direct coverage, 32 architecture tests and `npm run check:features`. The direct report covers 109 tests, 1,438/1,438 lines, 577/577 branches and 148/148 functions. It includes 60×20, repeats, release, resize recovery, ordinary dismissal, Escape, interrupt, disposal and superseded success and error.
3. `index-red.json` failed at the missing R14-control mapping. The complete index now maps 119 production examples. All six recorded RED assertions received `RED_EVIDENCE_OK`. `confirmed.log` records three selected and 84 default shared pin passes before Pi. The fault run exited 1 with three nominated failures, 110 passes and 68 subsequent skips. The clean run exited 0 with 181 passes. Eight hooks passed in each run. The report reader checked every case ID, step, hook, order, original frame and changed observation. Each fault changed exactly one row after the action, at `picker.steps.ts` line 330 or 676. Clean frames matched the original attachments.

`extras.log` and `assert3.log` show the independent wrong scope, lost focus, missing End (12 of 17) and second lock (2 instead of 1) controls failing at lines 330, 330, 669 and 316. Seven related Pi scenarios passed all 203 steps and eight hooks, including failed refresh, interrupted navigation, closing during installation and K9 settlement.

`final-checks.log` verifies the clean inputs, report freshness, commit hooks and every pair of raw frames. The 10 comparator tests matched 26 control frames and rejected the altered observations in sibling `pi-tui-compare-wR9pIk`. The dark color matrix in sibling `pi-tui-compare-VAZYQ9` matched 16/16 transitions for R13-overflow at 60×20, and 8/8 for R11-agent, 10/10 for K9 and 13/13 for K10-install at 120×40.

## Deviations from Plan

1. **[Rule 1 - Back order]** During Task 2 the first restored long result exposed a second difference in `firstgreen.ndjson`. Pi listed app before the eleven existing libraries on the tools page. The pin appends app. In `92b44a6b6` the browser and its owner tests retain surviving names in the current marketplace and append additions without moving catalog rows. The owner regression, long return path and K10 pair passed.
2. **[Rule 2 - Repository commit policy]** All tasks used descriptive scopes as required by AGENTS.md and the committing skill. The GSD subject-only query found no numeric subjects before the summary. The persisted base, six ancestor checks, Git range and hook logs verify the task commits above. No shared planning file changed.

**Total deviations:** 2, one bug and one repository rule. The only additional product change affects the Installed field on the active marketplace route.

## Issues Encountered

The restricted sandbox blocked loopback for the initial terminal fixture. That attempt supplied no behavioral evidence. The reruns used local stand-ins and disposable homes with loopback access. The locked test peers came from the existing cache. Hook findings on replay complexity, an unused export, Cucumber expressions and void callbacks were corrected before the affected commits. No dependency changed.

## Finding and Threat Map

| Finding | Threats | Evidence for the parent |
| --- | --- | --- |
| CR-16, unseen outcome | T-01-12, T-01-42 | Real held input, missing results on the original and reverted code, deferred render tests and last-warning faults |
| CR-16, scoped effects | T-01-43 | One lock, saved footprint, typed twin, stale completion, exact ancestors and negative scope and focus checks |
| Test child | T-01-44 | Disposable FIFO, bounded waits, original bytes, restored path and cleanup |
| Dependencies | T-01-SC | Unchanged locked packages and cached peers |

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

CR-16 passes the focused checks. Plan 01-17 owns paired R14 routes, selected recording and both inventory audits. The visual case array and ledger are unchanged. The orchestrator owns the combined `npm run check`, phase records and requirement status. No blocker remains for the next plan.

## Self-Check: PASSED

All nine changed paths exist. The six task commits are ancestors of the recorded head and the ledger count matches. The archived evidence matches the local copy. GSD classified all six deliverables as covered. The diff passes the whitespace check and contains no skipped test or unfinished stub.
