---
phase: 01-persistent-browser-and-first-install
plan: "17"
subsystem: testing
tags: [tui, pty, cucumber, replay, browser]
requires:
  - phase: 01-persistent-browser-and-first-install
    provides: "01-13 comparison inventory and the production fixtures and assertions from 01-14 through 01-16"
provides:
  - Exact restored-folder replay with duplicate suppression
  - Paired source, description, result and unstyled confirmation journeys
  - Full terminal matrix and fresh adapter and builtin proof ledger
affects: [plugin-browser-tui, phase-verification, browser-replay]
actuals:
  tokens: 19163
  tasks: 3
  commits: 5
  plan_head_before: d9cb357e61cc6bd0a4547b349a0d5d5e695cbc61
  plan_head_after: 7d6391d7c46edd0c5500119463d7d5be8a8f41e6
tech-stack:
  added: []
  patterns:
    - Look up exact names in the expanded matrix and schedule each tuple once.
    - Keep reference-only keys and Pi-only effects separate from matched transitions.
key-files:
  created: []
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-browser-evidence.json
    - docs/interactive-tui-harness.md
key-decisions:
  - "Use the same registered tuple for a restored selector and its parent continuation."
  - "Apply D-PBT-06 only after checking the raw unstyled prompt, input and selected spacing cell."
patterns-established:
  - "Record selected proofs first, then reproduce the full ledger on one frozen revision."
requirements-completed: [PBN-01, PBN-02, PBC-01, PBC-06, PBO-01, PBO-07, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: "Bare and explicit entry keep empty and populated browsers usable."
    requirement: PBN-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all (E1-E5)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Admission and guidance use the selected transport in all 12 command examples."
    requirement: PBN-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports (A1-A6)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Catalog and restored marketplace details preserve the intended scope."
    requirement: PBC-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all (C, I7, K10)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Source credentials stay hidden and joined marks remain quoted description text."
    requirement: PBC-06
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports (C5-C10)"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all (C8, C9)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Confirmation, final diagnostics and restored selection survive refresh and style loss."
    requirement: PBO-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all (R, M, K10)"
        status: pass
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports (R14, M3)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Escape, interruption, reload and late input preserve the editor and scoped return path."
    requirement: PBO-07
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports (K, R14)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Real installs preserve scope, declarations, resource files and activation."
    requirement: PBL-02
    verification:
      - kind: automated_ui
        ref: "npm run test:tui"
        status: pass
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports (I, R5, R14)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Every archived folder resolves and every paired transition matches."
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case K10-refuse-restored-60x20-dark-color"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --all"
        status: pass
      - kind: unit
        ref: "node scripts/tui-compare.mjs --self-test"
        status: pass
    human_judgment: false
  - id: D9
    description: "All 123 profile assignments fail at their assigned assertion and pass cleanly."
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases $reports"
        status: pass
      - kind: unit
        ref: "node scripts/tui-browser-cases.mjs --test-audit"
        status: pass
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
    human_judgment: false
duration: 1h 36m
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 17: Restored browser replay and complete production proofs Summary

**Exact restored names now replay once. The pin and Pi matched 16,586 transitions across 1,755 folders, and 123 production proofs reproduced on the same inputs.**

## Performance

- Duration was 1h 36m.
- Started at 2026-12-22T16:53:45Z and completed at 2026-12-22T18:30:42Z.
- Three tasks changed five tracked inputs and outputs. The five task commits span 76,650 diff characters. This summary follows separately.

## Accomplishments

- WR-02 now has a working documented command for a single restored folder. Selecting the parent still runs both independent pairs. Mixed selections cannot repeat the continuation.
- Fourteen new visual routes cover CR-14 through CR-17. They retain the independent pin, production-only checks and original controls.
- The complete matrix, four fresh profile streams and reviewed ledger agree. The coverage entries above map the nine requirements to the checks. No product, typed command, dependency or shared planning file changed.

## Task Commits

| Task | Commit | Change |
| --- | --- | --- |
| 1 RED | `d68189d25` | Reproduce missing restored folder selection |
| 1 GREEN | `1c2f0dce8` | Replay exact restored folders once |
| 2 RED | `065b24104` | Require private source and joined description replays |
| 2 GREEN | `52b5a0697` | Compare source privacy, delayed results and plain choices |
| 3 | `7d6391d7c` | Refresh verified browser assertion locations |

## Files Created/Modified

- `scripts/tui-compare.mjs` indexes validated primary and restored tuples in memory. It checks routes, counts, raw styling, neighbors, result prompts and the selected input sequence.
- `scripts/tui-browser-cases.mjs` supplies nine catalog, three refresh and two plain removal journeys.
- `scripts/tui-reference.mjs` launches both hosts with explicit disabled styling only when requested.
- `scripts/tui-browser-evidence.json` records the reviewed failure and clean proof for each profile assignment.
- `docs/interactive-tui-harness.md` documents exact restored replay, parent behavior and the plain confirmation check.

## Decisions Made

D-PBT-01 keeps unfinished controls hidden. D-PBT-02 and D-PBT-04 require the independent reference and separate Pi effects. The preflight ran shared scenarios on the pin before ordinary Pi, in catalog, refresh and removal order. D-PBT-05 and D-PBT-06 apply only at the boundaries below. There was no new product decision.

## Evidence locations and frozen inputs

`T` is `/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T`. `E` is `T/p17.9EKGew`. Raw evidence is local and temporary. Preserve it before temporary-directory cleanup. `E/log` records commands, revision, Node and exit status. The hook logs are `selector-red-retry.log`, `selector-green.log`, `catalog-red.log`, `green2retry.log` and `green3.log` under `E`. All five commits ran normal hooks. The npm hook selected the first four and skipped the ledger-only commit by file type.

- Clean revision `52b5a06975f50ae8684f865c60081e89a8714f97`, pin `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`, Node v26.15.1, Pi 1.9.1. `E/inputs.txt` hashes 8,936 tracked files excluding the ledger and skill aliases. Its SHA-256 is `8508f7e1a2616ac5ab776d1f76b56670a14c4ff83664be659f5d16c746c19832`. All hashes passed after the ledger commit.
- `T/pi-tui-compare-6blBfP/matrix.json` has SHA-256 `faf14c78dc6cd2dd03c5228f85df370e72e9e2cbc0228c7e1a08e5ec709fb83b`. Each folder has host baselines, run metadata and raw expected and actual frames. `E/expected.json` and `E/lengths.json` hold the independent expansion from 01-13 plus the new lengths. `E/verify-frames.mjs` ran with `node --input-type=module -e "$(cat "$E/verify-frames.mjs")" "$E"`. `E/verified.json` gives every count by control and expiry.
- `T/browser-selected.A6scvv` holds the 19 selected reports and `T/browser-complete.DlawPT` holds the four new complete streams, `inventory.json`, `location-review.txt`, revision, empty revision diff, hashes and both candidate generations. `E/check18.log` through `E/check25.log` record final verification.
- The five ignored TAP records under `.gsd/tdd-evidence/01-17/` returned `RED_EVIDENCE_OK`. Their durable observations follow. No syntax, fixture, startup or unrelated failure counted.

## Reproduction and finding map

### WR-02 and T-01-48

The original `--case K10-refuse-restored-60x20-dark-color` exited 1 with `unknown case` in `E/old.log`. The selector test failed on that lookup before expansion. The scenario uses Project/Base tools with app and lib, User extras with lint and no Local override. Both hosts reach the scoped install form. Only Pi performs the competing install, checks the refusal and unchanged maps, and verifies no new reload. A separate pair starts with app installed and returns through three Back keys and Exit. The production refusal remains one scenario.

All seven tracer checks passed again in `E/tracer0.log` through `E/tracer6.log`. The ordinary Pi scenario passed 42 steps. Exact replay in `T/pi-tui-compare-ssOOix` matched 11 of 11. Bare parent matched 8 plus 11. The mixed minimum selection matched 14 plus 11 once each. Light 60×20, monochrome 80×24 and dark 100×32 restored runs matched 11 each. Round-trip tests reject unknown, malformed and duplicate inventory entries. User text never becomes a path.

### New visual and production cases

The catalog, result and plain TAP targets failed on nine, three and two absent paired journeys respectively. `E/old0.log`, `old1serial.log` and `old2serial.log` preserve the first unknown selectors. The shared and ordinary Pi preflights supplied 14, three and two passing examples with 330, 178 and 83 Pi steps respectively. `E/finalC.log`, `finalR.log`, `finalM.log` and `finalControls.log` record successful focused comparisons. `E/R14-escaped.log` and `afterSplitPlain.log` cover the final hook-related edits.

| Finding | Routes and added matched transitions | Risks |
| --- | --- | --- |
| CR-14 | C8-apostrophe and C8-question, 114 each. Both -info variants, 178 each. C8-stale, 66. Total 650. | T-01-19, T-01-24, T-01-39, T-01-40 |
| CR-15 | C9-join-start, C9-join-wrap, C9-join-ok and C9-join-stop, 162 each. Total 648. | T-01-07, T-01-25, T-01-41 |
| CR-16 | R14-control and R14-short, 226 each. R14-long, 258. Total 710. | T-01-12, T-01-42, T-01-43, T-01-44 |
| CR-17 | M3-plain-cancel, 226. M3-plain-confirm, 178. Total 404. | T-01-38, T-01-45, T-01-46, T-01-47 |

- **C8.** Pi stores the synthetic apostrophe and second-question-mark sources. The pin receives public display strings. The wrapped 23-part source checks every line and the masked query and fragment. End preserves the full Info frame from 79 columns. C8-stale stops at the shared form. Pi alone changes the hidden source and proves refusal, no dispatch and unchanged files. Faults exposed a token or suffix, or accepted the stale target.
- **C9.** U+034F before the action, success or failure glyph remains in a quoted description at the start or wrap. The pin uses independent display text. The controls reject forged action and feedback rows, changed adjacent cells and dropped inputs. C6, C10 and earlier quote and source cases still pass.
- **R14.** The common route enters tools from Marketplaces, opens app, confirms, checks the final warning and restored Info, then returns through the scoped ancestors to the editor. Only Pi holds a real read, acknowledges Down and checks the write. The pin cannot pause that read. All three lost-warning faults failed at the intended assertion. The long route checks the last agent-source diagnostic. End is unchanged at 80 columns and above. R13 and short-result rejection checks remain active.
- **M3.** Both plain hosts use `FORCE_COLOR=0` and `TERM=xterm-256color`. Ordinary `NO_COLOR` retains inverse. The original unstyled choices read `    Cancel    Uninstall` and may not redraw after an arrow. Ordered input and the destination after Enter distinguish Cancel from Uninstall. The pin simulates the result. Pi checks both scopes, the retained sibling and the staged files. The write-on-cancel and lost-sibling faults both failed.

### First differences and limits

`E/check9.log` first found the pin scrollbar at row 5 column 53 in R14-long at 60×20. Search occupies a row on the pin. Hiding it fits library 12. The check validates the exact 11-row range, scrollbar, adjacent row and reload suffix before extending the range. `E/rSizes.log` and `rCheck.log` caught the unused gutter at row 8 column 5 on wide screens and the reload suffix on return. `E/rRecheck.log` records the corrected size checks. Search expires in Phase 2 and the gutter in Phase 4.

`E/rawPlain.log` records the initial empty catalog. Both copies are installed, so the empty message and tab keys establish the entry and recovered screens. `E/rawChoice.log` and `check10.log` show the pin space and Pi marker at column 3, row 16 at the minimum and row 15 on wider screens. D-PBT-06 replaces one space only after checking the exact Project/Base prompt and ineffective inverse. Default Cancel uses column 3, Right uses 13 and Left restores 3. All 80 adjustments matched the remaining cells and styles. Effective inverse ends the allowance. No styling or timing waiver applies to other frames.

## Frozen replay and inventory reconciliation

The pin probe passed 3 tests, the shared suite passed 86 (72 plus 14), the comparator passed 14 tests with 26 control frames and the evidence checker passed 5. `npm run test:tui` and `T/p17-archive.xME8mv/scripts/tui-verify.mjs` each passed both themes with 48 successful artifacts. The archive uses local dependencies without Git or planning files. `E/tui-verification` retains the worktree captures.

The negative focus, control and missing-transition commands each exited 1 with both sides saved. `T/pi-tui-compare-w2n549` caught row 7 column 3, `T/pi-tui-compare-36lFI7` caught row 39 column 33 and `T/pi-tui-compare-8hxHjJ` caught 11 of 12 frames. Disposable copies rejected a missing folder, swapped inputs, stale fingerprint, wrong target, omitted example, wrong R6 fault and missing green builtin stream. See `E/disposable.log` and the named negative logs.

`node scripts/tui-compare.mjs --all` ran once on the clean freeze and exited 0. The 95 earlier visual IDs plus 14 new IDs produced 1,515 + 224 = 1,739 primary folders and 16 restored folders. All 1,755 folder names, planned counts, ordered steps, metadata and raw events agreed. The 14,174 earlier transitions plus 2,412 new ones gave 16,586 matches. Of these, 3,040 needed no adjustment and 13,546 used recorded controls. There were 3,510 distinct homes and 33,780 frames including 608 reference-only frames. The independent scan checked 66,334,266 cells, including glyph widths, attributes and colors. It counted 5,179 Enter inputs, 2,538 Back steps and 1,627 editor exits.

Each of 60×20, 61×21, 79×24, 80×24 and 100×32 had 330 runs. The wide dark 120×40 case added 105. Totals were 655 dark, 550 light and 550 monochrome, including 32 explicitly unstyled runs. Width and height guards each ran 342 times at 59×20 and 60×19. K4 also reached 59×19 15 times. Recovery, ignored input, interruption and editor baselines stayed checked.

E1-E5 cover both entry forms. I1-I10 and R5 cover real installs, typed equivalents, layers, resources and activation. K1-K10 cover boundaries, cancel, interruption, reload, late results and the three scoped outcomes. R1-R13 retain locks, refusals, no-ops, stale Info, warnings and results. C1-C10 and M1-M6 retain identity, quote, scope and action checks, including CR-01 through CR-13 and WR-01 from 01-13.

### Adjustments by expiry

Counts are individual control changes and can overlap on a frame. `E/verified.json` names every label. The original frames and coordinates remain in each run.

| Expiry | Exact counts |
| --- | --- |
| Phase 2 | Compact tab count 7,905. Pending, Messages and Settings without a count 4,864, with one 756 and with two 21. Scope with Filters 3,310, Scope alone 1,920. Plugin, installed and marketplace Search 3,566, 1,312 and 608. Type to search 4,494. Ctrl+F filters 992. Last library and catalog paging 6 each. |
| Phase 3 | Reload now 1,648. Messages with one 972 and with two 27. D-PBT-05 retains the two-row prompt and separate pin document open for 16 R13 and 16 R14-long runs until Messages returns. |
| Phase 4 | Selection 3,108, clipped label 168, description 434, unused gutter 512, Space select 2,430. Partial and Map model 1,752 each. Their Info spacing 471, range 144 and long offer 9. Info paging 153. |
| Phase 5 | Update now 2,080, Reinstall 1,904, Actions 1,312, Update plugins and Reinstall plugins 224 each. Reinstall spacing 81. Keep data and Prune 304 each. In 192 forms the pin starts with Prune checked. Down, Space, Down produce 576 separate frames to uncheck it and select Uninstall. Restore the checked default when Prune ships. |
| Phase 6 | Bootstrap 3,766, Add or update marketplaces 38, Actions 380, Add marketplace 380. Update marketplace, Enable autoupdate and Remove marketplace 496 each. Combined Add, Actions and Bootstrap 228. |
| Phase 8 | Help 13,546. |
| Effective inverse | D-PBT-06 selected spacing cell 80. This is independent of the Phase 5 form adjustment. |

## Production proof ledger

The selected adapter pair passed all eight suite hooks per run. All 19 injected failures hit their assigned assertion and all 610 clean steps passed. `--record-selected` changed five extended rows and added 14 rows, with no deletions. The selected candidate SHA-256 was `30ba8f6f5f557109c57a947ce517bce135fb92c9c94de21a3aae61db38b0a6a0`.

Task 3's failing TAP assertion found the E1 location still at `plugin/picker.steps.ts:249` while the row assertion now executes at line 353. The fresh streams moved 72 source locations across 15 assertions. The review matched every changed row to its source and found no other changes to the selected candidate. The identical E1 test passed afterward.

All four unfiltered `features/plugin/tui` runs used `--parallel 2 --import scripts/tui-case-proof.mjs` in one new directory. Both fault runs exited 1 and both clean runs exited 0. Each run passed eight suite hooks. All 484 adapter and eight builtin scenario hooks passed per run. Every fault was the sole failure at the assigned step with the matching observation. Each clean example completed all its steps and cleanup. The 12 command-only cases include A1-A5 and all seven A6 examples. I10 and R6 ran in both profiles.

| Profile | Assigned failures | Clean examples | Clean body steps | Including scenario hooks |
| --- | ---: | ---: | ---: | ---: |
| adapter | 121 | 121 | 2,628 | 3,112 |
| builtin | 2 | 2 | 31 | 39 |

01-13 had 107 adapter examples and two builtin examples with 2,219 body steps. The new examples added 434 steps. C8-short added one, C8-long two and C9-start, C9-wrap and C9-feedback one each. Total 2,659. `--record-cases` reproduced the ledger byte for byte twice. Both `--audit-cases "$reports"` and `--audit-cases` exited 0.

| Complete report | SHA-256 |
| --- | --- |
| red-adapter.ndjson | `97f34afbdac91c225158ac94fd2f768dade8730b4e6fe49f057de6c7e27c6a58` |
| green-adapter.ndjson | `62eba7b5fdec74751ba3741c9bb6d1400a05f76791e1c0d916b0ed5038c86b2d` |
| red-builtin.ndjson | `b7810807e23c3e23e3a82b3fa0a7256896b9e321c5f87abe6b2ccba967833cff` |
| green-builtin.ndjson | `312345ee5b508aae5dd205e1f63d550b42cee56327a09c2a9f97675424563c0c` |
| Candidate and committed ledger | `9b423f3b3f0d7049bf8670ee1a7f91ff21180f6abfabb4667a466fc2493b9678` |

## Deviations from Plan

**1. [Rule 2 - Repository commit policy]** All tasks followed AGENTS.md and the committing skill. Descriptive `tui` scopes replace numeric scopes. The numeric subject query therefore found no matches. The persisted worktree ledger, five hashes above and ancestry checks supply the commit range. Task 3 kept its failing assertion probe in ignored evidence and committed only the reviewed machine ledger, as required by its file scope. No shared records were updated.

One repository policy adjustment was necessary. Verification scope and production behavior remain unchanged.

## Issues Encountered

The sandbox blocked the loopback fixture and Chromium registration. The successful runs used the approved local permissions. The optional peer cache came from the existing matching locked installation. No packages were installed. Readiness timeouts in preliminary parallel runs supplied no evidence. The ordinary groups passed serially and both selected and full proof runs passed with two workers. The first hook required whitespace fixes. The dash fixer required escaped range glyphs. The complexity gate required a separate plain route check. The affected comparisons, Fallow audit and normal hooks passed after the corrections. No unresolved issue remains.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-48 requires validated selector names and unique scheduling. T-01-49 binds frozen inputs, complete streams and assertion locations. T-01-50 covers ordered inputs, style capability, exact neighbors, underlying raw cells and destinations. The finding table carries the product threats forward. T-01-SC used only locked local dependencies.

## User Setup Required

None.

## Next Phase Readiness

All 17 plans now have summaries. The gap-closure query returned no ready IDs. The orchestrator owns shared records, combined-tree `npm run check`, direct coverage, review and final phase adjudication. No structural map update was needed.

## Self-Check: PASSED

All five changed files and this summary exist. All five task commits are ancestors of the recorded head. Requirements match the plan and the committed ledger matches the reproduced candidate.
