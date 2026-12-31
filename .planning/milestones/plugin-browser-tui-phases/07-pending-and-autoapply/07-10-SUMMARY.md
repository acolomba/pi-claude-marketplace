---
phase: 07-pending-and-autoapply
plan: "10"
status: complete
subsystem: testing
tags: [pi-tui, pending, keyboard, pointer, replay]
requires:
  - phase: 07-09
    provides: Six tabs and scoped Pending review
provides:
  - Keyboard and pointer journeys through all six tabs
  - Paired terminal routes and proof steps for the current tab order
affects: [07-11, 07-12]
tech-stack:
  added: []
  patterns: [isolated terminals, fixture-derived expectations]
key-files:
  created: []
  modified:
    - features/plugin/tui/navigation.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/pointer.feature
    - features/plugin/tui/search.feature
    - features/plugin/tui/terminal.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
key-decisions:
  - Preserve raw pin replay and derive the D-PBT-11 Disable layer only in paired reference terminals.
  - Preserve the effect of every earlier journey by changing its physical inputs and proof step.
requirements-completed: [PBN-03, PBS-01, PBS-03]
actuals:
  tokens: 218126
  tasks: 3
  commits: 3
  plan_head_before: 6ecb89857b4346236cbe402184ffed28e8496085
  plan_head_after: d37fc068c90f6004ba9d70abb13d3ec16449de6d
coverage:
  - id: D1
    description: Keyboard traversal reaches each tab and nested Back returns to Settings.
    requirement: PBN-03
    verification:
      - kind: integration
        ref: features/plugin/tui/navigation.feature, PN5 and PN6
        status: pass
    human_judgment: false
  - id: D2
    description: Wide and compact hit targets survive resize and reject stale releases.
    requirement: PBN-03
    verification:
      - kind: unit
        ref: test/edge/browser/tab-strip.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/pointer.feature and terminal.feature, PN7 and PN8
        status: pass
    human_judgment: false
  - id: D3
    description: Pending review and scope changes have paired routes and observable proof steps.
    requirement: PBS-01
    verification:
      - kind: integration
        ref: features/plugin/tui/pending.feature, PN1 through PN4
        status: pass
    human_judgment: false
  - id: D4
    description: Autoapply navigation stays in the matrix and survives a resize.
    requirement: PBS-03
    verification:
      - kind: integration
        ref: features/plugin/tui/terminal.feature, PN8-autoapply
        status: pass
    human_judgment: false
duration: 21min
completed: 2026-12-30
---

# Phase 7 Plan 10: Six-tab navigation summary

Keyboard, pointer and terminal comparisons now follow the six visible tabs through Pending, Messages and Settings.

## Accomplishments

- Exercised forward and reverse traversal, search, busy actions, Back, Escape and Ctrl+C.
- Clicked wide labels and compact arrows, including wraparound, a mismatched release and a resize during a press. Checked recovery through 59 columns on Pending and Autoapply.
- Migrated older actions and their proof steps. Removed obsolete Pending allowances and checked that missing controls, stale text, incorrect layers and dropped transitions fail comparison.

## Task commits

1. `1d5b25e8a` covers keyboard traversal and busy actions.
2. `783dac40d` covers pointer input and resizing.
3. `d37fc068c` updates the case registry and comparison checks.

## Cases for 07-12

Paths are relative to `features/plugin/tui/`. Each title names the expected behavior. The proof column gives the production step and the injected wrong result. Shared journeys start on Browse. The case registry records each event and the compact target coordinates.

| Path | Example | Title and effect | Proof | Pin sequence or Pi reason |
| --- | --- | --- | --- | --- |
| search.feature | N3 | An empty search field passes the tab keys to the tabs | 9 lost focus | / →, / ←, / Tab, / Shift+Tab, li ← Tab → Esc ← Tab Shift+Tab ×4 |
| pointer.feature | P7 | Titles, menus, choices and buttons take clicks | 38 lost focus | Installed ↔ Browse twice, Filters, lint, Info, Local, Cancel |
| pending.feature | PN1 | Pending ignores Browse marks and remembers its scope | 15 lost row | Ctrl+S Space → → → Ctrl+S ← ← ← → → → Editor |
| pending.feature | PN2 | Pending is empty without an Apply action | 3 lost row | → → → Ignore Enter Editor |
| pending.feature | PN3-project | Apply runs only the displayed scopes and refreshes the plan in sequence | 17 disabled | → → → Ctrl+S Enter Ctrl+S → → ← ← Enter Editor |
| pending.feature | PN3-both | Apply runs only the displayed scopes and refreshes the plan for both scopes | 16 unchanged enabled | → → → Enter Editor |
| pending.feature | PN3-user | Apply runs only the displayed scopes and refreshes the plan for one scope | 16 disabled | → → → Enter Editor |
| pending.feature | PN4 | Pending rows never select changes | 12 write on cancel | → ×3, click Install lint@tools, Space |
| navigation.feature | PN5 | Pending is the fourth tab and Back leaves Autoapply on Settings | 16 lost focus | → → → → → Enter Down → Back → ← ← ← ← ← ← Editor |
| navigation.feature | PN6 | Tab and Shift Tab reach every root in order | 20 lost row | Tab ×6 Shift+Tab ×6 Interrupt |
| pointer.feature | PN7-wide | Pointer reaches each tab and cancels a stale press on the wide strip | 22 lost row | Pending, Settings, Installed, Messages, Marketplaces, Browse, release elsewhere, resize during press |
| pointer.feature | PN7-compact | Pointer reaches each tab and cancels a stale press on the compact strip | 19 lost focus | › ×6, ‹, press › and release ‹ |
| terminal.feature | PN8-pending | The active tab survives a shrink and restore on Pending | 8 lost row | → → → 59x20 Ignore Enter Ignore Up Recover Pending Editor |
| terminal.feature | PN8-autoapply | The active tab survives a shrink and restore on Autoapply | 8 lost row | ← Enter Down → 59x20 Ignore Enter Ignore Up Recover Autoapply Back Editor |
| reload-now.feature | Z3-settings | Settings offers Reload now when nothing has changed | 10 lost row | ← Ignore Ctrl+R Type app → Shift+Tab Down Editor |
| operations.feature | W2-busy | A second action during an installation only says what still runs | 18 lost progress | Only Pi can hold an install open, then refuse a duplicate from Pending and Settings. |

The earlier inventories in [07-07](07-07-SUMMARY.md#inputs-for-07-10) and [07-08](07-08-SUMMARY.md#handoff-for-07-10) retain the paths, titles, examples, effects, proof and pin or Pi-only boundaries. From Browse, Installed and Marketplaces, two, three and four Left presses respectively reach Messages through Settings. Reverse the route to return. Dialog arrows, M3-tab, OC3 and OC9 keep their original meaning. Only production proves Configure privacy. AA1 through AA10 retain their registry mappings, including Pi's typed Inherit command in AA6.

Migrated earlier routes, in addition to P7 above, include MU1, AD5, AD6-retry, AD9, BS4-retry, BS4-local, BS4-project, BS4-retry-project, BS2-browse, BS2-failed, BS3, AU4-local, RM10, AU1, C11-forged, R13-overflow, R14-long, E32-base, H1-partial, H3-model, J1-remote, J2-omits, J3-unavailable, J4-fail, U13-message, V1-again, V3-other, V6-more, V7-hidden, V11-hooks, V13-version, V17-needs, V4-declared, H5-scope, B11-option, X33-half, U40-locked, R32-delete, R32-keep, R32-failed, X1-fetch, X5-fail, X13-mark, X6-market, X7-all, X8-none, X9-cancel, X12-lock, V30-journey, Y1-fetch, Y2-install, Y3-gone, Y33-again, Y30-update, Y30-reinstall, Y34-changed, Y31-rest, Y35-prune, Y4-remove, Y5-canceled, Y6-market, Y8-dependency, Y9-refused, G1-empty, G2-list, G3-scope, G4-page, X30-rows, X31-message, G5-gone, G6-dismiss, G7-many, G9-cancel, G10-clear, G13-market, W7-unread, B2-installed, B3-market, B4-local, B5-causes, B6-stopped, B8-installed, B8-market, B9-disabled, P31-dry, P32-prune, P32-none, Y36-confirm, AW2.

## Verification

Ran on the commits above with Node v26.15.1, `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. Logs and Cucumber messages are under `/var/tmp/pbt/07-10-navigation/`. The pin is spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Successful commands exited 0.

- Ran `node scripts/tui-scenarios.mjs` before Pi. Three shared keyboard cases passed twice, four pointer and resize examples passed, 12 Pending and navigation cases passed and 77 earlier shared cases passed. See `tracer.log`, `tracer-gate.log`, `pointer3.log`, `pending.log` and `prior-pin.log`.
- Ran `npm run test:cucumber:profile -- --profile adapter` on the plan titles and Settings Reload. Both tracer runs passed 5 scenarios and 179 steps. Pointer and resize passed 4 scenarios and 83 steps. `npm run test:coverage:direct -- test/edge/browser/tab-strip.test.ts` passed at 100%.
- Ran the adapter profile on `pending,navigation,pointer,terminal` with `--name '^Pending |^Apply runs only the displayed|^The active tab survives|^Pointer reaches each|^Tab and Shift' --parallel 2 --import scripts/tui-case-proof.mjs`. With `TUI_CASE_FAULTS=1`, all 12 failed on the intended assertion (expected exit 1). With faults off all 12 passed across 275 steps. See `red.log`, `green.log` and the corresponding `*-adapter.ndjson` files.
- Ran `node scripts/tui-compare.mjs --self-test` (40), `node scripts/tui-reference.mjs --probe` (3) and `node scripts/tui-browser-cases.mjs --test-audit` (6). Before integration the registry held 545 visual routes, 8,712 primary comparisons and 559 production examples.
- Ran `node scripts/tui-compare.mjs --case G1-empty,G2-list,Z3-settings,PN5,PN6,PN7-wide,PN7-compact,PN7-wide-60x20-dark-no-color,PN7-compact-79x24-dark-color,PN8-autoapply-80x24-light-color,PN8-pending-100x32-dark-no-color,BS3,R14-long,V1-again,X31-message,G9-cancel,R32-keep,RM10,Y1-fetch,G13-market,OC9`. All 21 matched across 343 transitions. Additional scoped and busy runs matched 7 cases across 79 transitions and 2 across 42. See `batch.log`, `scoped4.log`, `busy.log` and the terminal folders under `/var/tmp/pbt/pi-tui-compare-` with suffixes `qfBffm`, `ZiQPmh` and `N7EAFy`.
- The orchestrator runs both profiles on the combined tree, the complete pin and final comparison and negative matrices. Plan 07-12 owns the evidence ledger. Import, Reset and Help remain with Phase 8.

## Deviations from Plan

- **Rule 1.** W2 first failed at step 27. Pending still said `No pending changes.` with Reload now available. Messages needed the full marked Disabled kit row. Corrected the expectations and pressed Enter on Pending to prove duplicate refusal.
- **Rule 1.** The pin showed compact wrapping at 60 columns. Updated the inputs before Pi. The existing tab strip and direct tests already covered the exercised boundaries. Z3 already followed Settings, and the standalone production verification only moves from Browse to Installed.
- **Rule 1.** PN1 and PN3 first differed on Browse at index 0 in `com5uq`. Seeded the existing shared catalog for both scopes. PN3-project then differed at index 3, row 7 column 23 in `gSXukM`. The raw pin omits Local and Base on Disable. With the orchestrator's agreement, `scripts/tui-reference.mjs` now derives that D-PBT-11 disclosure only from the fixture edits for paired reference terminals. Standalone replay keeps the raw labels. Pi output is unchanged. Wrong scope and wrong layer fail the self-test.
- **Rule 1.** PN7-wide and PN8-pending first differed at index 3, row 4 column 3 in `NM5pIN` on a muted spacer. PN3-project differed after Apply at index 5, row 6 column 3 in `oqp7Lf` on plain Reload text. W2 exercised the same text. The passing focused comparisons used the coordinated rendering change from 07-11. That plan owns the production fixes. This worktree removed the temporary change before staging. Running the isolated branch again without those changes reproduced the styling differences in `GbS9h0`. No other unresolved divergence appeared in the focused comparisons.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified the summary, the three task commits and all four coverage entries.
