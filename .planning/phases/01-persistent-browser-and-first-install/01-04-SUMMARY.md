---
phase: 01-persistent-browser-and-first-install
plan: "04"
subsystem: ui
tags: [pi, tui, pty, cucumber, mcp, plugin-browser]
requires:
  - phase: "01-01"
    provides: Registered command capture and ownership of pending operations
  - phase: "01-02"
    provides: Independent terminal recordings and immutable reference checks
  - phase: "01-03"
    provides: Persistent overlay, scoped catalog and keyboard navigation
provides:
  - Revalidated installation offers and physical target layers in the browser
  - Independent typed and interactive installs with effective skill and MCP checks
  - Accurate action feedback and safe disposal during reads and writes
affects: ["01-05", plugin-browser, installation, mcp]
actuals:
  tokens: 29150
  tasks: 3
  commits: 4
plan_head_before: aab93f858a5bdecca6a9903cf9c5cc16dfc0bef2
plan_head_after: 6e53778c967f321093926c7f2849965d52865e4a
tech-stack:
  added: []
  patterns:
    - Read the offer in a separate command capture and check it again before dispatch
    - Compare independent Pi homes before and after reload
    - Synchronize competing commands at filesystem reads and observe the scope lock
key-files:
  created:
    - features/lib/browser-install.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/lib/pi-registry-probe/extension.ts
    - features/lib/plugin-picker.ts
    - features/plugin/browse.feature
    - features/step_definitions/plugin/picker.steps.ts
    - features/support/world.ts
    - scripts/tui-compare.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/plugin/info.test.ts
key-decisions:
  - "Read the catalog offer even if the source scope already has a copy installed. Keep typed Info defaults unchanged."
  - "Observe the loaded MCP implementation and exercise its tool after reload. Both profiles use the same saved companion file."
  - "A dismissed view relinquishes input immediately. Its command still waits for a started write."
patterns-established:
  - "Separate the source marketplace from the destination scope and configuration."
  - "Use a real competing command and a bounded named pipe to test races without runtime test hooks."
requirements-completed: [PBC-01, PBC-06, PBL-02, PBO-01, PBO-07, PBV-02]
coverage:
  - id: D1
    description: "A second installation retains the original scoped page and focuses Info."
    requirement: PBC-01
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#A second install keeps the original scoped page"
        status: pass
    human_judgment: false
  - id: D2
    description: "A clipped label preserves the full identity. Ambiguous tokens never reach an action."
    requirement: PBC-06
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#Clipped names install the intended plugin"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#rejects an ambiguous plugin reference"
        status: pass
    human_judgment: false
  - id: D3
    description: "All four targets preserve existing declarations and match a separate typed installation."
    requirement: PBL-02
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#The browser installs a plugin in the chosen scope and configuration"
        status: pass
      - kind: integration
        ref: "features/plugin/browse.feature#A pending declaration survives installation in another configuration"
        status: pass
      - kind: integration
        ref: "features/plugin/browse.feature#An installed server is available through the active MCP implementation"
        status: pass
    human_judgment: false
  - id: D4
    description: "One result identifies warnings, skips, refusal, failure, declaration changes and actual writes."
    requirement: PBO-01
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#Repeated confirmation installs the plugin once"
        status: pass
      - kind: integration
        ref: "features/plugin/browse.feature#A failed refresh cannot erase the installation result"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#keeps skipped dependencies, changed dependencies and diagnostics beside one success"
        status: pass
    human_judgment: false
  - id: D5
    description: "Interruption releases the editor and late results cannot revive a closed page."
    requirement: PBO-07
    verification:
      - kind: integration
        ref: "features/plugin/browse.feature#Closing during installation lets the real command finish once"
        status: pass
      - kind: integration
        ref: "features/plugin/browse.feature#Returning before inspection finishes cannot replace a newer selection"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#dismisses a pending write on Escape and drains a late rejection without another notification"
        status: pass
    human_judgment: false
  - id: D6
    description: "Production scenarios check durable effects, absence of writes and activation in real Pi terminals."
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature"
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile builtin features/plugin/browse.feature"
        status: pass
      - kind: automated_ui
        ref: "npm run test:tui"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all"
        status: pass
    human_judgment: false
duration: 47 min
completed: 2026-12-21
status: complete
---

# Phase 1 Plan 4: Scoped installation and recovery Summary

**The browser checks the selected offer again before installation, preserves existing scope and layer choices, and waits for an interrupted write without reopening the view.**

## Performance

- Duration was 47 min.
- Started at 2026-12-21T04:35:23Z and finished at 2026-12-21T05:23:14Z.
- All 3 tasks changed 14 files across 4 task commits. The task diff contains 116,598 characters before this report.

## Accomplishments

- I7 retains the original installed record, identifies the new scope in the result and returns focus to Info. Both records appear independently in Installed.
- C5–C7 cover hostile text, clipped identities and the 79/80-column boundary. The handler rejects a reference that fails the argument and plugin parsers' round trip.
- I1–I10 exercise the real install handler. Project can use a User offer only if Project has no matching marketplace. Changing scope replaces the offer. A forced Local selection preserves the previous preference. Existing overrides and unrelated declarations survive.
- R1–R10 distinguish a warning on a successful install, skipped dependency, competing write, new declaration, failure, generation refusal, failed refresh, unavailable offer and no-op. A second Enter cannot submit twice.
- K1–K9 cover cancellation, small terminals, ignored keys, Ctrl+C, a write in progress, host reload and a delayed read. A fresh command can use Pi after dismissal.
- Separate terminals compare typed and browser installs on disk and in Pi's registry. A local MCP server returns `echo:ping` through the selected implementation after reload.

## Task Commits

1. **Task 1 RED: Require the second install to name its scope** - `084e4bcde` (test)
2. **Task 1 GREEN: Recheck the scoped offer before installation** - `c023a9bf8` (feat)
3. **Task 2: Compare typed and interactive installs in separate homes** - `15f9b2f96` (test)
4. **Task 3: Retain installation outcomes across dismissal and refresh** - `6e53778c9` (fix)

## Files Created/Modified

- `edge/handlers/plugin/browse.ts` and `edge/browser/plugin-browser.ts` under `extensions/pi-claude-marketplace/` own reinspection, guarded dispatch, feedback, refresh and dismissal. Their mirrored tests cover stale responses, ambiguous identifiers, silent handlers and late resolution or rejection.
- The two plugin `info.ts` modules and the orchestrator test cover the browser's offer lookup without changing the existing typed invocation.
- The new `features/lib/browser-install.ts` creates a second home. The scenario world sets up the test peers and cleanup. The registry probe reports active skills and the actual MCP implementation.
- The browser feature, picker steps and picker helper drive Pi, compare files and coordinate competing commands. `scripts/tui-compare.mjs` accounts for the space released by hidden controls and checks a neighboring cell. No files were deleted.

## Decisions Made

- Match the exact offer before dispatch. Catalog Info can differ from the installed copy when Project falls back to User. Only the browser requests the separate offer view. The existing install handler retains its locking, trust checks, defaults and writes.
- A warning does not erase an installed row. An added declaration does not imply a new installation. Keep reload advice tied to the captured command's evidence. When a refresh fails, retain the result, remove stale actions and use a fresh read on reopening.
- Both profiles persist `mcp-adapter.json` under D-P3-16, MSEL-04 and D-BG-903. The test checks the registered implementation, skill activation and actual tool result in each home. It does not infer the implementation from the filename.
- Compare known sandbox paths and the three state timestamps `installedAt`, `updatedAt` and `lastUpdatedAt` across homes. Compare the other scope and the untargeted configuration directly against their original bytes, including absence. Session data and the offline completion cache are outside the durable plugin footprint.

## Verification

The final checks ran on Node v26.15.1 at `6e53778c967f321093926c7f2849965d52865e4a` in the agent worktree. Each command below exited 0.

| Command | Result |
| --- | --- |
| `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | Both source and test pairs reached 100% line, branch and function coverage. |
| `npm run check:features` | Feature structure, steps and tags passed. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --name 'The browser installs\|A second install\|A scope change\|A pending declaration\|A missing offer'` | 15 examples and 305 steps passed, seed 85630. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --name 'The browser installs\|A second install\|A pending declaration\|An installed server'` | 13 examples and 258 steps passed, seed 879910. |
| `npm run test:cucumber:profile -- --profile builtin features/plugin/browse.feature` | I10 and R6 passed with 31 steps, seed 500303. |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | All 77 examples and 1,528 steps passed, seed 717099. |
| `npm run test:tui` | Both themes passed the real marketplace add, install, resize, screenshot replay and scope isolation checks. |
| `node scripts/tui-compare.mjs --self-test` | 25 control frames matched. Adjacent cell changes, altered focus, displaced sequences, expired allowances and missing evidence failed as intended. Evidence in `$TMPDIR/pi-tui-compare-KRHTLX`. |
| `node scripts/tui-compare.mjs --all` | 80 journeys matched all 620 frame pairs. 172 matched directly and 448 needed approved transformations. |
| `git diff --check aab93f858..6e53778c9` | No whitespace errors. |

**Task 1 passed.** I2 and I7 each cover four target combinations. I3 and I5 distinguish a missing Project marketplace from an existing marketplace with no matching offer. I4 changes the offered version. I6 and the User Local-only example fix the only valid choice without losing the preference. I8 preserves the other declaration in both directions and both scopes. I9 refuses each unreadable layer. C6 exercises a common clipped prefix. The handler tests reject ambiguous references and stale confirmations.

**Task 2 passed.** The typed terminal has its own home, project, agent directory, git configuration and cleanup. A flag-free User/Base install exercises the default. The tests check the target declaration, exact staged skill text, record and companion bytes, untouched layers and the effective registry before and after Pi's own `/reload`. I10 calls the local server once from each terminal. The adapter and built-in runs exercise different dispatch paths.

**Task 3 passed.** The R1 and K7 traces show one Project lock attempt each. R4 and R10 use competing Pi commands. R5 exercises both declaration directions. R6 uses a real failing companion write. R7 replaces the schema after entry. R8 introduces a read fault while the write is in flight and verifies the committed record and repaired view. K6–K9 check editor reuse, reload and reopening. Owner tests force otherwise unreachable throws, zero events and late rejection. The closest public failures are R6, R8 and R9.

## RED, GREEN and refactoring

All 54 named failures below reached their target assertions. The GSD evidence check returned `RED_EVIDENCE_OK` for the preserved JUnit or TAP records. Each record includes the expected result, actual failure and an assessment of the assertion. No setup failure, timeout or missing step counted. The evidence directory `.gsd/tdd-evidence/01-04/` is ignored and temporary.

For each XML report, the command was `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --name '<filter>' --format junit:.gsd/tdd-evidence/01-04/<report>`. Each RED command exited 1. The filters and reports below identify the exact reruns.

- `second.xml` with `A second install` — I7, four examples. Before the fix the page said only “Installed app.” and omitted the destination scope. Passed at `c023a9bf8`.
- `red2s.xml` with `The browser installs|A second install|A pending declaration` — I2, I7 and I8, twelve examples. Removing the staged skill produced a missing value at the expected byte comparison in every row. Passed at `15f9b2f96`.
- `red2m.xml` with `An installed server` — I10. Deleting the companion file after the real install made the server assertion fail. Passed at `15f9b2f96`.
- `r-red.xml` with `An install warning|A dependency already|A concurrent install|A changed generation|A failed install|An unavailable inspection|A no-op|Interrupting the browser|Reloading Pi` — R2, R3 and R6. A warning obscured success, the skipped dependency was absent and a clipped generic failure hid the affected install.
- `barrier3.xml` with `Repeated confirmation|A declaration-only|A failed refresh|Closing during|Returning before` — R5 twice and R8. The two real races reported only a skip. The failed refresh lost the concise result and duplicated reload guidance.
- `extra2.xml` with `A scope change|A project installation|A user marketplace|Add a local|Repeated confirmation|An install warning|A dependency already` — I1, I3, I4, I6, User Local-only and R1–R3. Removing the staged skill failed the independent check in all eight examples.
- `exit.xml` with `Cancelling|Returning from Info|A small terminal|A released key|A missing offer|An unreadable configuration|A concurrent install|A no-op|A changed generation|An unavailable inspection|Interrupting the browser|Reloading Pi|Returning before` — I5, I9, R4, R7, R9, R10, K1–K6, K8 and K9. An unexpected User Local file failed the saved-state comparison in all 21 examples.
- `closing2.xml` with `Closing during` — K7. A real extra disable after the interrupted install left the plugin disabled and failed the enabled-record assertion.
- `late.tap` used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern='dismisses a pending write' test/edge/browser/plugin-browser.test.ts`. The named owner test observed a rejected settlement after Escape. The handler now drains the rejection without a late notice.

The remaining RED assertions passed at `6e53778c9` after correcting the outcomes and removing each deliberate fault. No separate refactor commit was needed.

## Terminal comparison

Reproduce with `node scripts/tui-compare.mjs --all`. The reference stayed at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The original failed pairs are in `$TMPDIR/pi-tui-compare-YhnzOf`. The passing pairs are in `$TMPDIR/pi-tui-compare-e2SU5c`. Each journey folder contains `run.json`, `hosts.json` and the expected and actual recordings for every input. The full verification checked all 1240 saved recordings for raw frames, normalized frames and input events. These temporary paths are local to the test machine.

Each of the five cases ran 16 times. E1 matched 114 frames (44 directly), E2 matched 82 frames (44 directly), E5 matched 83 frames (44 directly), I1 matched 195 frames (12 directly), K3 matched 146 frames (28 directly). The following table accounts for all 2807 applications of the approved [temporary controls](01-CASES.md#controls-that-span-phases). The absence of a control expires when it ships or at its listed phase, whichever comes first. There were no unexplained or expired differences.

The tab total is three until the rest of the strip ships. For the empty state, the browser gives the typed marketplace-add instruction. The reload hint directs users to `/reload` after closing. At 60 and 61 columns, hiding the checkbox restores four characters before the ellipsis. At 79 columns the complete marketplace fits and the scope retains its muted color. At 60×20 the omitted Partial and Map model options leave room for the Info gap. The warning and confirmation remain in order.

Input indices start at zero. D means dark, L means light and N means dark with NO_COLOR. Sizes describe the frame after each input. Row and column numbers start at one. Δ gives the shift in cells for a column edit and in rows for a row edit. A zero keeps the original position. Edits are relative to earlier approved changes in that frame.

| Due phase | Control | Size | Movement | Themes | Case and input index |
| --- | --- | --- | --- | --- | --- |
| 2 | Compact tab count | 60x20 | r2 c22 Δ0 | DLN | E1.0, E1.3, E1.6, E1.9, E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.10, I1.11, I1.12, I1.13, I1.14, I1.15, K3.0, K3.3, K3.6, K3.7, K3.8, K3.9, K3.10, K3.11, K3.12 |
| 2 | Compact tab count | 60x20 | r2 c25 Δ0 | DLN | E1.7, E1.10, I1.16 |
| 2 | Compact tab count | 61x21 | r2 c22 Δ0 | DLN | E1.0, E1.3, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.4, I1.5, I1.6, I1.7, I1.8, I1.9, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 |
| 2 | Compact tab count | 61x21 | r2 c25 Δ0 | DLN | E1.1, E1.4, I1.10 |
| 2 | Compact tab count | 79x24 | r2 c22 Δ0 | DLN | E1.0, E1.3, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.4, I1.5, I1.6, I1.7, I1.8, I1.9, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 |
| 2 | Compact tab count | 79x24 | r2 c25 Δ0 | DLN | E1.1, E1.4, I1.10 |
| 2 | Pending, Messages (1), Settings | 100x32 | r2 c44 Δ0 | DLN | I1.6, I1.7, I1.8, I1.9, I1.10 |
| 2 | Pending, Messages (1), Settings | 80x24 | r2 c44 Δ0 | DLN | I1.6, I1.7, I1.8, I1.9, I1.10 |
| 2 | Pending, Messages (1), Settings | 80x24 | r2 c44 Δ0 | D | I1.11 |
| 2 | Pending, Messages, Settings | 100x32 | r2 c44 Δ0 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.4, I1.5, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 |
| 2 | Pending, Messages, Settings | 120x40 | r2 c44 Δ0 | D | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 |
| 2 | Pending, Messages, Settings | 240x24 | r2 c44 Δ0 | D | E5.1, E5.3 |
| 2 | Pending, Messages, Settings | 80x24 | r2 c44 Δ0 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.4, I1.5, K3.0, K3.1, K3.2, K3.3, K3.4, K3.5, K3.6 |
| 2 | Pending, Messages, Settings | 80x24 | r2 c44 Δ0 | D | I1.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 100x32 | r4–29 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 120x40 | r4–37 Δ-1 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 240x24 | r4–21 Δ-1 | D | E5.1, E5.3 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 60x20 | r4–17 Δ-1 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 61x21 | r4–18 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 79x24 | r4–21 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 80x24 | r4–21 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F | 80x24 | r4–21 Δ-1 | D | I1.4, I1.10 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 100x32 | r4–29 Δ-1 | DLN | I1.10 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 60x20 | r4–17 Δ-1 | DLN | I1.16 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 61x21 | r4–18 Δ-1 | DLN | I1.10 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 79x24 | r4–21 Δ-1 | DLN | I1.10 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 80x24 | r4–21 Δ-1 | D | I1.11 |
| 2 | Scope ^S: (x) All  ( ) Project  ( ) User | 80x24 | r4–21 Δ-1 | DLN | I1.10 |
| 2 | Type to search | 100x32 | r31 c46 Δ-17 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Type to search | 100x32 | r31 c47 Δ-17 | DLN | I1.10 |
| 2 | Type to search | 120x40 | r39 c46 Δ-17 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 2 | Type to search | 240x24 | r23 c46 Δ-17 | D | E5.1, E5.3 |
| 2 | Type to search | 60x20 | r19 c38 Δ-17 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 2 | Type to search | 60x20 | r19 c39 Δ-17 | DLN | I1.16 |
| 2 | Type to search | 61x21 | r20 c38 Δ-17 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Type to search | 61x21 | r20 c39 Δ-17 | DLN | I1.10 |
| 2 | Type to search | 79x24 | r23 c46 Δ-17 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Type to search | 79x24 | r23 c47 Δ-17 | DLN | I1.10 |
| 2 | Type to search | 80x24 | r23 c46 Δ-17 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | Type to search | 80x24 | r23 c46 Δ-17 | D | I1.4, I1.10 |
| 2 | Type to search | 80x24 | r23 c47 Δ-17 | D | I1.11 |
| 2 | Type to search | 80x24 | r23 c47 Δ-17 | DLN | I1.10 |
| 2 | ⌕ Search installed plugins… | 100x32 | r4–29 Δ-1 | DLN | I1.10 |
| 2 | ⌕ Search installed plugins… | 60x20 | r4–17 Δ-1 | DLN | I1.16 |
| 2 | ⌕ Search installed plugins… | 61x21 | r4–18 Δ-1 | DLN | I1.10 |
| 2 | ⌕ Search installed plugins… | 79x24 | r4–21 Δ-1 | DLN | I1.10 |
| 2 | ⌕ Search installed plugins… | 80x24 | r4–21 Δ-1 | D | I1.11 |
| 2 | ⌕ Search installed plugins… | 80x24 | r4–21 Δ-1 | DLN | I1.10 |
| 2 | ⌕ Search plugins… | 100x32 | r4–29 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | ⌕ Search plugins… | 120x40 | r4–37 Δ-1 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 2 | ⌕ Search plugins… | 240x24 | r4–21 Δ-1 | D | E5.1, E5.3 |
| 2 | ⌕ Search plugins… | 60x20 | r5–17 Δ-1 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 2 | ⌕ Search plugins… | 61x21 | r5–18 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | ⌕ Search plugins… | 79x24 | r4–21 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | ⌕ Search plugins… | 80x24 | r4–21 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 2 | ⌕ Search plugins… | 80x24 | r4–21 Δ-1 | D | I1.4, I1.10 |
| 3 | Messages (1) | 60x20 | r2 c26 Δ0 | DLN | I1.12, I1.13, I1.14, I1.15 |
| 3 | Messages (1) | 60x20 | r2 c29 Δ0 | DLN | I1.16 |
| 3 | Messages (1) | 61x21 | r2 c26 Δ0 | DLN | I1.6, I1.7, I1.8, I1.9 |
| 3 | Messages (1) | 61x21 | r2 c29 Δ0 | DLN | I1.10 |
| 3 | Messages (1) | 79x24 | r2 c26 Δ0 | DLN | I1.6, I1.7, I1.8, I1.9 |
| 3 | Messages (1) | 79x24 | r2 c29 Δ0 | DLN | I1.10 |
| 3 | Reload now ^R | 100x32 | r30 c14 Δ-4 | DLN | I1.9, I1.10 |
| 3 | Reload now ^R | 100x32 | r30 c3 Δ-4 | DLN | I1.6, I1.7, I1.8 |
| 3 | Reload now ^R | 60x20 | r18 c14 Δ-4 | DLN | I1.15, I1.16 |
| 3 | Reload now ^R | 60x20 | r18 c3 Δ-4 | DLN | I1.12, I1.13, I1.14 |
| 3 | Reload now ^R | 61x21 | r19 c14 Δ-4 | DLN | I1.9, I1.10 |
| 3 | Reload now ^R | 61x21 | r19 c3 Δ-4 | DLN | I1.6, I1.7, I1.8 |
| 3 | Reload now ^R | 79x24 | r22 c14 Δ-4 | DLN | I1.9, I1.10 |
| 3 | Reload now ^R | 79x24 | r22 c3 Δ-4 | DLN | I1.6, I1.7, I1.8 |
| 3 | Reload now ^R | 80x24 | r22 c14 Δ-4 | DLN | I1.9, I1.10 |
| 3 | Reload now ^R | 80x24 | r22 c14 Δ-4 | D | I1.11 |
| 3 | Reload now ^R | 80x24 | r22 c3 Δ-4 | DLN | I1.6, I1.7, I1.8 |
| 3 | Reload now ^R | 80x24 | r22 c3 Δ-4 | D | I1.9 |
| 4 | Partial and Map model (Info spacing) | 60x20 | r9–16 Δ1 | DLN | I1.11 |
| 4 | Selection checkbox (clipped label) | 60x20 | r4 c21 Δ4 | DLN | E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15 |
| 4 | Selection checkbox (clipped label) | 61x21 | r4 c22 Δ4 | DLN | E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9 |
| 4 | Selection checkbox (clipped label) | 79x24 | r5 c59 Δ1 | DLN | E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9 |
| 4 | Selection checkbox | 100x32 | r5 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 100x32 | r6 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 120x40 | r5 c5 Δ-4 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 120x40 | r6 c5 Δ-4 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 240x24 | r5 c5 Δ-4 | D | E5.1, E5.3 |
| 4 | Selection checkbox | 240x24 | r6 c5 Δ-4 | D | E5.1, E5.3 |
| 4 | Selection checkbox | 60x20 | r4 c5 Δ-4 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 4 | Selection checkbox | 60x20 | r5 c5 Δ-4 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 4 | Selection checkbox | 61x21 | r4 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 61x21 | r5 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 79x24 | r5 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 79x24 | r6 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 80x24 | r5 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 80x24 | r5 c5 Δ-4 | D | I1.4, I1.10 |
| 4 | Selection checkbox | 80x24 | r6 c5 Δ-4 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, K3.0, K3.1, K3.6 |
| 4 | Selection checkbox | 80x24 | r6 c5 Δ-4 | D | I1.4 |
| 4 | Space select | 100x32 | r31 c15 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Space select | 120x40 | r39 c15 Δ-15 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 4 | Space select | 240x24 | r23 c15 Δ-15 | D | E5.1, E5.3 |
| 4 | Space select | 60x20 | r19 c10 Δ-15 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 4 | Space select | 61x21 | r20 c10 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Space select | 79x24 | r23 c15 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Space select | 80x24 | r23 c15 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 4 | Space select | 80x24 | r23 c15 Δ-15 | D | I1.4, I1.10 |
| 4 | [ ] Map model (Claude to Pi) | 100x32 | r16–29 Δ-1 | DLN | I1.5 |
| 4 | [ ] Map model (Claude to Pi) | 60x20 | r14–17 Δ-1 | DLN | I1.11 |
| 4 | [ ] Map model (Claude to Pi) | 61x21 | r15–18 Δ-1 | DLN | I1.5 |
| 4 | [ ] Map model (Claude to Pi) | 79x24 | r16–21 Δ-1 | DLN | I1.5 |
| 4 | [ ] Map model (Claude to Pi) | 80x24 | r16–21 Δ-1 | D | I1.6 |
| 4 | [ ] Map model (Claude to Pi) | 80x24 | r16–21 Δ-1 | DLN | I1.5 |
| 4 | [ ] Partial (omit unsupported components) | 100x32 | r16–29 Δ-1 | DLN | I1.5 |
| 4 | [ ] Partial (omit unsupported components) | 60x20 | r14–17 Δ-1 | DLN | I1.11 |
| 4 | [ ] Partial (omit unsupported components) | 61x21 | r15–18 Δ-1 | DLN | I1.5 |
| 4 | [ ] Partial (omit unsupported components) | 79x24 | r16–21 Δ-1 | DLN | I1.5 |
| 4 | [ ] Partial (omit unsupported components) | 80x24 | r16–21 Δ-1 | D | I1.6 |
| 4 | [ ] Partial (omit unsupported components) | 80x24 | r16–21 Δ-1 | DLN | I1.5 |
| 5 | Actions ^A | 100x32 | r4 c45 Δ-13 | DLN | I1.10 |
| 5 | Actions ^A | 60x20 | r4 c45 Δ-13 | DLN | I1.16 |
| 5 | Actions ^A | 61x21 | r4 c45 Δ-13 | DLN | I1.10 |
| 5 | Actions ^A | 79x24 | r4 c45 Δ-13 | DLN | I1.10 |
| 5 | Actions ^A | 80x24 | r4 c45 Δ-13 | D | I1.11 |
| 5 | Actions ^A | 80x24 | r4 c45 Δ-13 | DLN | I1.10 |
| 5 | Reinstall | 100x32 | r14–28 Δ-1 | DLN | I1.6 |
| 5 | Reinstall | 100x32 | r14–29 Δ-1 | DLN | I1.8 |
| 5 | Reinstall | 60x20 | r13–16 Δ-1 | DLN | I1.12 |
| 5 | Reinstall | 60x20 | r13–17 Δ-1 | DLN | I1.14 |
| 5 | Reinstall | 61x21 | r13–17 Δ-1 | DLN | I1.6 |
| 5 | Reinstall | 61x21 | r13–18 Δ-1 | DLN | I1.8 |
| 5 | Reinstall | 79x24 | r14–20 Δ-1 | DLN | I1.6 |
| 5 | Reinstall | 79x24 | r14–21 Δ-1 | DLN | I1.8 |
| 5 | Reinstall | 80x24 | r14–20 Δ-1 | D | I1.7 |
| 5 | Reinstall | 80x24 | r14–20 Δ-1 | DLN | I1.6 |
| 5 | Reinstall | 80x24 | r14–21 Δ-1 | D | I1.9 |
| 5 | Reinstall | 80x24 | r14–21 Δ-1 | DLN | I1.8 |
| 5 | Update now | 100x32 | r14–28 Δ-1 | DLN | I1.6 |
| 5 | Update now | 100x32 | r14–29 Δ-1 | DLN | I1.8 |
| 5 | Update now | 60x20 | r13–16 Δ-1 | DLN | I1.12 |
| 5 | Update now | 60x20 | r13–17 Δ-1 | DLN | I1.14 |
| 5 | Update now | 61x21 | r13–17 Δ-1 | DLN | I1.6 |
| 5 | Update now | 61x21 | r13–18 Δ-1 | DLN | I1.8 |
| 5 | Update now | 79x24 | r14–20 Δ-1 | DLN | I1.6 |
| 5 | Update now | 79x24 | r14–21 Δ-1 | DLN | I1.8 |
| 5 | Update now | 80x24 | r14–20 Δ-1 | D | I1.7 |
| 5 | Update now | 80x24 | r14–20 Δ-1 | DLN | I1.6 |
| 5 | Update now | 80x24 | r14–21 Δ-1 | D | I1.9 |
| 5 | Update now | 80x24 | r14–21 Δ-1 | DLN | I1.8 |
| 6 | Bootstrap ^B | 100x32 | r4 c58 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 6 | Bootstrap ^B | 100x32 | r4–6 + hint r31 | DLN | E1.0, E1.3 |
| 6 | Bootstrap ^B | 120x40 | r4 c58 Δ-15 | D | E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 6 | Bootstrap ^B | 120x40 | r4–6 + hint r39 | D | E1.0, E1.3 |
| 6 | Bootstrap ^B | 240x24 | r4 c58 Δ-15 | D | E5.1, E5.3 |
| 6 | Bootstrap ^B | 60x20 | r4–17 Δ-1 | DLN | E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 6 | Bootstrap ^B | 60x20 | r4–6 + hint r19 | DLN | E1.0, E1.3, E1.6, E1.9 |
| 6 | Bootstrap ^B | 61x21 | r4–18 Δ-1 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 6 | Bootstrap ^B | 61x21 | r4–6 + hint r20 | DLN | E1.0, E1.3 |
| 6 | Bootstrap ^B | 79x24 | r4 c58 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 6 | Bootstrap ^B | 79x24 | r4–6 + hint r23 | DLN | E1.0, E1.3 |
| 6 | Bootstrap ^B | 80x24 | r4 c58 Δ-15 | DLN | E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, K3.0, K3.1, K3.6 |
| 6 | Bootstrap ^B | 80x24 | r4 c58 Δ-15 | D | I1.4, I1.10 |
| 6 | Bootstrap ^B | 80x24 | r4–6 + hint r23 | DLN | E1.0, E1.3 |
| 8 | ? help | 100x32 | r32 c11 Δ-9 | DLN | I1.4, I1.5, I1.6, I1.7, I1.8, K3.2, K3.3, K3.4, K3.5 |
| 8 | ? help | 100x32 | r32 c23 Δ-9 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, I1.10, K3.0, K3.1, K3.6 |
| 8 | ? help | 120x40 | r40 c11 Δ-9 | D | K3.2, K3.3, K3.4, K3.5 |
| 8 | ? help | 120x40 | r40 c23 Δ-9 | D | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, I1.0, K3.0, K3.1, K3.6 |
| 8 | ? help | 240x24 | r24 c23 Δ-9 | D | E5.1, E5.3 |
| 8 | ? help | 60x20 | r20 c11 Δ-9 | DLN | I1.10, I1.11, I1.12, I1.13, I1.14, K3.8, K3.9, K3.10, K3.11 |
| 8 | ? help | 60x20 | r20 c22 Δ-9 | DLN | E1.0, E1.3, E1.6, E1.7, E1.9, E1.10, E2.0, E2.3, E2.6, E2.8, E5.0, E5.3, E5.6, E5.8, I1.0, I1.3, I1.6, I1.7, I1.8, I1.9, I1.15, I1.16, K3.0, K3.3, K3.6, K3.7, K3.12 |
| 8 | ? help | 61x21 | r21 c11 Δ-9 | DLN | I1.4, I1.5, I1.6, I1.7, I1.8, K3.2, K3.3, K3.4, K3.5 |
| 8 | ? help | 61x21 | r21 c22 Δ-9 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, I1.10, K3.0, K3.1, K3.6 |
| 8 | ? help | 79x24 | r24 c11 Δ-9 | DLN | I1.4, I1.5, I1.6, I1.7, I1.8, K3.2, K3.3, K3.4, K3.5 |
| 8 | ? help | 79x24 | r24 c23 Δ-9 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, I1.10, K3.0, K3.1, K3.6 |
| 8 | ? help | 80x24 | r24 c11 Δ-9 | DLN | I1.4, I1.5, I1.6, I1.7, I1.8, K3.2, K3.3, K3.4, K3.5 |
| 8 | ? help | 80x24 | r24 c11 Δ-9 | D | I1.9 |
| 8 | ? help | 80x24 | r24 c23 Δ-9 | DLN | E1.0, E1.1, E1.3, E1.4, E2.0, E2.2, E5.0, E5.2, I1.0, I1.1, I1.2, I1.3, I1.9, I1.10, K3.0, K3.1, K3.6 |
| 8 | ? help | 80x24 | r24 c23 Δ-9 | D | I1.4, I1.11 |

## Deviations from Plan

### Auto-fixed Issues

1. **[Rule 2 - Offer identity]** Task 1 found that regular Info can describe the installed User copy when a Project install needs the User catalog. Added an internal offer-only option in the two plugin `info.ts` modules and a paired orchestrator test. The public flags and the typed resolver and writer are unchanged. I3, I4, I7, owner coverage and the commit checks passed in `c023a9bf8`. The matching picker steps shipped with the behavior.
2. **[Rule 2 - Activation evidence]** Task 2 needed to observe actual Pi registrations in terminal mode. Extended the existing test-only `features/lib/pi-registry-probe/extension.ts`. The two I10 profile runs and the local stub verified the result in `15f9b2f96`.
3. **[Rule 3 - Compact replay]** The additional Task 3 replay stopped on 18 E5 and I1 journeys. The existing checkbox allowance removed the marker but left the name clipped to its old width. It also missed the Info gap at 60×20. Extended `scripts/tui-compare.mjs` only for these fixture labels, sizes and omitted controls. The neighboring mutation, expiry, 25 control frames and full replay passed in `6e53778c9`.
4. **[Rule 2 - Repository commit rules]** All tasks followed the committing skill and `01-CASES.md`. Commit subjects use the browser scope. The initial I7 regression has its own test commit. The test-only task used deliberate faults. As requested in Task 2, the R and K scenarios, their support and the production corrections landed together in Task 3. The related revisions are `084e4bcde`, `c023a9bf8`, `15f9b2f96` and `6e53778c9`. The normal hooks passed on all four.

**Total deviations** — Four adjustments, three under Rule 2 and one under Rule 3. They keep the typed public interface, reference pin, dependencies and shared records intact.

## Issues Encountered

The comparison reports the first raw difference, which on compact screens was the tab count. The staged difference located the shortened label. The saved pairs let us check the remaining cells and the trust warning independently. The first Task 3 commit attempt failed two lint spacing checks in the comparator. ESLint fixed the blank lines and the full hook passed on retry.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-10 and T-01-11 use the current Pi context, exact reference, source and layer checks, generation gate and locked writer. T-01-12 and T-01-13 are covered by the scoped outcomes, competing commands and dismissal checks. T-01-14 uses separate temporary roots, validated peer locations, local stand-ins and registered cleanup. T-01-SC required no new package or lockfile.

## User Setup Required

None. The race tests use local POSIX named pipes and the existing test peers.

## Next Phase Readiness

Ready for 01-05. This run covers the five modeled paired journeys and the production scenarios above. Plan 01-05 owns the expanded comparison and case audit. The orchestrator owns the combined-tree `npm run check` and post-wave planning updates. All six requirement IDs remain shared. This worktree left STATE, ROADMAP and REQUIREMENTS unchanged.

## Self-Check: PASSED

The new helper and summary exist. All four task commits are ancestors of HEAD. The ledger and phase-directory evaluation both confirm the four changes. The plan subject search alone finds no numeric scope because the repository requires browser-scoped commit subjects. All six coverage entries passed classification. The checks found no deleted files, skipped tests, unresolved stubs or changes to shared planning files.
