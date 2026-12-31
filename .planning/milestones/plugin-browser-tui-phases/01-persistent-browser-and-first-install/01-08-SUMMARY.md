---
phase: 01-persistent-browser-and-first-install
plan: "08"
subsystem: ui
tags: [pi, browser, credentials, terminal, cucumber]
requires:
  - phase: "01-07"
    provides: Scoped confirmation checks, the removal document scroller and the paired browser harness
provides:
  - Redacted marketplace labels and private source identity checks at confirmation
  - Quoted marker lines and room for the component summary in a short terminal
  - Six independent catalog proofs with paired terminal recordings
affects: [plugin-browser, marketplace, install, browser-replay]
actuals:
  tokens: 14967
  tasks: 3
  commits: 6
plan_head_before: 796e15895c07ee6a6cdb863335541d8e6167b279
plan_head_after: b14debb6af0ada7d4d675a31d161ab07e324d84e
tech-stack:
  added: []
  patterns:
    - Rebuild private source identities with the entries returned by each refresh.
    - Check the leading marker of each wrapped row and measure the quote in terminal cells.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/catalog-text.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Compare the exact entry's private source on confirmation even when two redacted labels match.
  - Use a vertical bar to quote a leading marker in all themes.
  - Reserve the component line before clipping prose and keep the full text in Info.
patterns-established:
  - Give the pin explicit public fixture text and exercise the original stored values only in Pi.
requirements-completed: [PBC-01, PBC-06, PBV-01, PBV-02]
coverage:
  - id: D1
    description: The list, marketplace detail and Source Info keep credentials out of terminal output.
    requirement: PBC-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#Marketplace source credentials stay private in the list and detail"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#Source Info keeps credentials private on every wrapped line"
        status: pass
    human_judgment: false
  - id: D2
    description: A private source change cancels confirmation. Clipped names still select the original target.
    requirement: PBC-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#refuses an install when only the private source token changes"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#Clipped names install the intended plugin"
        status: pass
    human_judgment: false
  - id: D3
    description: Quoted action and result markers remain distinct on the detail, form and Info screens.
    requirement: PBC-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#Catalog descriptions stay outside action and result rows"
        status: pass
    human_judgment: false
  - id: D4
    description: The 60 by 20 detail retains a cut, Skills and controls. Info shows the full text.
    requirement: PBV-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/catalog-text.feature#Long descriptions leave room for the component summary"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C8-short,C8-long-60x20-dark-color,C9-start-60x20-light-color,C9-wrap-60x20-dark-no-color,C9-feedback-60x20-dark-color,C10-60x20-dark-color,C5,C6,C7-empty,C7-controls,C7-wide"
        status: pass
    human_judgment: false
  - id: D5
    description: Each catalog assertion rejects its own deliberate fault and passes on a fresh clean run.
    requirement: PBV-02
    verification:
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --record-selected .gsd/tdd-evidence/01-08/proofs-final C8-short,C8-long,C9-start,C9-wrap,C9-feedback,C10"
        status: pass
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
    human_judgment: false
duration: 48 min
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 08: Private marketplace sources and readable catalog text Summary

**The browser redacts stored URLs before rendering, refuses a changed private source and keeps catalog prose clear of actions and component summaries.**

## Performance

- Started at 2026-12-21T22:32:42Z and finished verification at 2026-12-21T23:21:06Z (48 min).
- Three tasks changed 12 files in six commits. The measured diff has 59,868 characters.

## Accomplishments

| Finding | Case | Observed result |
| --- | --- | --- |
| CR-03, T-01-19, T-01-24 | C8-short, C8-long | List, detail and the complete scrolled document show the public URL. No secret appeared in raw or joined output. Inspection left both scopes unchanged and sent no Git request. |
| CR-03 | Private identity test, C6, C7 | Changing only the token refused the install before dispatch. Clipped and canonically equivalent identifiers remained distinct. Empty, control-only and wide descriptions passed. |
| CR-04, T-01-07, T-01-25 | C9-start, C9-wrap, C9-feedback | A visible │ quotes a leading ❯ or ✓, including the continuation after 51 digits and seven spaces. Detail and form have one true Install focus. Read-only Info has none. |
| WR-01 | C10 | At 60×20 the cut and Skills line remain above Install and Info. The full wide and combining text is readable in Info. The long-form tests keep the trust warning and controls visible. |
| Replay sensitivity | C8 through C10 | All six injected faults failed at the nominated assertions. All six clean reruns passed. The comparator rejected a changed cell beside the quote at row 5, column 6. |

## Task Commits

1. **Task 1** - `58215b59c` (test) reproduced both source leaks. `fb64764a8` (fix) separated source identity from display and corrected document scrolling.
2. **Task 2** - `953b79120` (test) exposed forged markers and lost components. `76be8feb6` (fix) quoted wrapped rows and reserved the summary line.
3. **Task 3** - `e3e344fdc` (test) required C8 through C10. `b14debb6a` (fix) matched compact list spacing and added the paired routes, controls and proofs.

All six commits passed the repository hooks. Each failing behavioral test preceded the corresponding implementation. The direct unit tests shipped with their fixes as the hooks require passing source and test pairs.

## Files Created or Modified

The two browser modules own private identity, safe rendering and layout. Their direct tests cover refusal, scrolling, marker placement, spacing and clipping. The catalog feature and picker steps exercise Pi. The scripts listed above provide shared fixtures, pinned replay, paired cell checks, fault injection and six additional ledger entries.

## Verification

Node v26.15.1, Pi 1.9.1, reference `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The verified task head is `b14debb6a`. Private logs and the original RED reports are under `.gsd/tdd-evidence/01-08/` in the executor worktree. All nine planned commands exited 0.

| Command | Evidence and result |
| --- | --- |
| `node scripts/tui-scenarios.mjs '^(Marketplace source credentials\|Source Info keeps)'` | `final0.log`, 2 pin cases |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Marketplace source credentials\|Source Info keeps)'` | `final1.log`, 2 Pi scenarios and 49 steps |
| `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts` | `final2.log`, 100% lines, functions and branches |
| `node scripts/tui-scenarios.mjs '^(Catalog descriptions stay\|Long descriptions leave)'` | `final3.log`, 4 pin cases |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Catalog descriptions stay\|Long descriptions leave\|Catalog text\|Clipped names)'` | `final4.log`, 9 Pi scenarios and 195 steps |
| `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | `final5.log`, 100% lines, functions and branches |
| `npm run check:features` | `features.log`, feature checks passed |
| `node scripts/tui-compare.mjs --case C8-short,C8-long-60x20-dark-color,C9-start-60x20-light-color,C9-wrap-60x20-dark-no-color,C9-feedback-60x20-dark-color,C10-60x20-dark-color,C5,C6,C7-empty,C7-controls,C7-wide` | `committedmatrix.log`, 105 of 105 transitions matched in 11 runs |
| `node scripts/tui-browser-cases.mjs --audit-cases` | `committedaudit.log`, 92 adapter proofs and 2 builtin proofs |

### RED and GREEN observations

The pin passed each new shared example before the product edit. The GSD evidence classifier returned `RED_EVIDENCE_OK` for the named failing assertions. The reports and semantic assessments are in the corresponding numbered JSON files.

- `source-red.xml` caught raw userinfo after successful setup. `loader.log` showed that the opened document lacked the pin's scrollbar. A deliberate comparison of redacted labels in `identity-negative.log` allowed the changed token through. Restoring private comparison rejected it without dispatch.
- `catalog-red0.xml` through `catalog-red3.xml` caught the second action, wrapped action, false result and missing summary respectively. `renderer.log` confirmed that the checkmark lacked a quote and the long detail lost both the cut and components.
- `auditred.log` failed on missing route C8. `space.log` caught repeated spaces in the compact list. `spacegreen.log` verified that detail and Info retain them.
- `proofs-final/red-adapter.ndjson` contains the expected exit 1 with 32 passing hooks. The faults changed only the nominated outcome, at steps 11 and 18 for C8 and step 9 for C9 and C10. The long leak was split across output events. `proofs-final/green-adapter.ndjson` records exit 0 with 133 passing steps. The selected candidate matched the ledger byte for byte and retained all 88 earlier entries.

### Terminal evidence

- `$TMPDIR/pi-tui-compare-8SouiR/matrix.json` records the required selection at the committed head.
- `$TMPDIR/pi-tui-compare-E1z5wc/matrix.json` records 908 of 908 transitions across 96 runs. Each case ran at 120×40 in dark mode and at 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and monochrome. Each run retains ordered inputs, raw frames, differences and control expiry. The recorded head was `e3e344fdc` plus `verified.diff`, which matches the final task commit byte for byte.
- `$TMPDIR/pi-tui-compare-ESGnZu/catalog/adjacent.json` records the rejected cell. The comparator self-test passed 6 tests and 26 control frames. The audit self-test passed 5 tests. All 53 shared pin examples passed. Fallow reported no new issue in `audit3.json`.
- The first mismatches remain in `$TMPDIR/pi-tui-compare-VAERV8` and `$TMPDIR/pi-tui-compare-VAIsRp`. The comparator accounts only for the existing Phase 4 checkbox gutter, the space released by Partial and Map model and the previously approved controls. It checks the original cut and adds exactly the four freed cells from the fixture. No public source column or action row is masked.

## Decisions Made

Each refresh builds a new WeakMap keyed by scoped entry. Only the browser invocation holds the original source. A missing or different identity refuses confirmation. The paired C8 journey uses Down on both sides because the pin still lists Phase 6 actions below Info. The production scenario tests End. On taller screens End in a fully visible document must preserve every cell.

The pin receives the independently specified public URL and quotes. C10 uses identical literal text on both sides. At the floor the pin's two extra form toggles require paging to check the last line. The paired comparison takes that line from the preceding pinned detail. See `tmp/plugin-browser-tui-decisions.md` in this worktree.

## Deviations from Plan

1. **[Rule 1 - Bug] Source scrolling.** Task 1 exposed a different document width and a missing scroll track. The renderer and its test joined `fb64764a8` to reuse the existing document scroller. C8 and both direct pairs passed.
2. **[Rule 1 - Bug] Compact list spacing.** Task 3 exposed a seven-space run on the wide list. The renderer and its test joined `b14debb6a` to collapse repeated literal spaces only in compact plugin descriptions. The new unit test and all C9 runs passed.
3. **[Rule 2 - Project convention] Commit subjects.** The committing skill forbids plan numbers. All six subjects use the browser scope. The subject-only GSD lookup returned no matches before this summary. The worktree ledger, measured range and ancestry checks identify the commits instead.

Three adjustments kept the existing command defaults, dependencies and stored formats.

## Issues Encountered

The fresh worktree lacked the optional peer cache. The registry metadata lookup failed. The existing local cache matched the declared versions and allowed the tests to run without a package install.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-09. The orchestrator owns the combined-tree `npm run check`, shared records, finding dispositions and requirement status. The gap-closure query returned no ready IDs. No codebase map change is needed.

## Self-Check: PASSED

All 12 task files and this summary exist. All six task commits are ancestors of the verified head. The measured range, selected proofs and both terminal matrices match the counts above. The task commits changed no shared planning files.
