---
phase: 01-persistent-browser-and-first-install
plan: "13"
subsystem: testing
tags: [pi, plugin-browser, cucumber, terminal, configuration]
requires:
  - phase: "01-12"
    provides: Scoped marketplace return paths and the settled K10 registry
provides:
  - Whole-document checks for declaration-only installs into Local and Base
  - Retained-key corruption controls and a fresh two-profile proof ledger
  - Complete paired replay and focused reproduction instructions
affects: [plugin-browser, production-evidence, phase-verification]
actuals:
  tokens: 14150
  tasks: 3
  commits: 6
plan_head_before: e62007e064450ca040dde5d1ce0bd1573cac497d
plan_head_after: 832c9ef3918a326831154faac495990c86913790
tech-stack:
  added: []
  patterns:
    - Capture the competing installation before releasing the pending browser read.
    - Check the parsed target separately before admitting its bytes to a copy of the expected file map.
key-files:
  created: []
  modified:
    - features/plugin/tui/install-configuration.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - docs/interactive-tui-harness.md
key-decisions:
  - Keep the Local target absent for creation. Seed a disabled sibling in Base before the race.
  - Stop the reference at the selected form. Only the real Pi commands prove the write and its scope.
  - Keep D-PBT-05 limited to overflow until Phase 3 restores Messages.
patterns-established:
  - Recheck the full ledger against four new streams after any focused proof updates.
requirements-completed: [PBN-01, PBN-02, PBC-01, PBC-06, PBO-01, PBO-07, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: Both declaration races preserve the installation and every unrelated managed file.
    requirement: PBL-02
    verification:
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^A declaration-only install'"
        status: pass
      - kind: other
        ref: npm run check:features
        status: pass
    human_judgment: false
  - id: D2
    description: The retained-key controls fail at the target document check and the full ledger matches all fresh proofs.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --test-audit
        status: pass
      - kind: e2e
        ref: node scripts/tui-browser-cases.mjs --audit-cases /private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T/browser-cases.MWc1ZG
        status: pass
      - kind: other
        ref: node scripts/tui-browser-cases.mjs --audit-cases
        status: pass
    human_judgment: false
  - id: D3
    description: All shared scenarios and paired terminal states pass on the frozen inputs. The guide covers R5, K9 and full replay.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: node scripts/tui-reference.mjs --probe
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-scenarios.mjs
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --all
        status: pass
      - kind: automated_ui
        ref: npm run test:tui
        status: pass
    human_judgment: false
duration: 58 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 13: Declaration integrity and full browser replay Summary

**Both Project installs now check the entire configuration and the unchanged installation. The complete replay matched 14,174 transitions and verified 109 production outcomes.**

## Performance

- Duration 58 min, from 2026-12-22T03:31:28Z to 2026-12-22T04:30:19Z.
- Three tasks, seven changed files and six task commits. The realized diff contained 56,599 characters before this summary.

## Accomplishments

- R5-local creates a declaration with the source from the fixture. R5-base preserves the existing source and the disabled `later@tools` declaration. Both keep the single existing installation and return to the editor without another reload instruction or duplicate notice.
- The two retained-key faults expose CR-13. The full proof ledger agrees with the fresh adapter and builtin reports.
- All 72 shared examples and 1,531 paired runs passed. The guide explains how to reproduce R5 and K9 and when to replace selected proofs with a full replay.

## Task Commits

1. **Task 1 RED: Require the selected form and preserved installation** - `ac573da7c` (test)
2. **Task 1 GREEN: Compare complete declarations and both saved scopes** - `5da1d21c3` (fix)
3. **Task 2 RED: Target retained-key faults in both install layers** - `5586927a6` (test)
4. **Task 2 GREEN: Prove declaration changes with the app key retained** - `2943249a8` (fix)
5. **Task 3: Explain focused proofs and full replay checks** - `e70f04e65` (docs)
6. **Task 3: Refresh assertion locations from both Pi profiles** - `832c9ef39` (test)

All commits ran the normal hooks. The first four passed `npm run check:commit`. The hook classified the guide and the JSON-only refresh as outside its build inputs. The preflight fixers and commit message checks passed. No files were deleted.

## Files Created or Modified

- `features/plugin/tui/install-configuration.feature` checks the empty record, complete Project form and competing installation for each direction.
- `features/step_definitions/plugin/picker.steps.ts` snapshots both scopes, checks the fixture and builds the expected document before releasing the read. It compares parsed JSON, then compares the entire pair of file maps.
- `scripts/tui-scenarios.mjs` adds both checked forms to the default reference run.
- `scripts/tui-browser-cases.mjs` binds each R5 fault to its outcome. `scripts/tui-case-proof.mjs` makes one atomic change in the disposable home and reads it back.
- `scripts/tui-browser-evidence.json` records the fresh failures and passing counterparts. `docs/interactive-tui-harness.md` describes selected recording and full verification.

## Decisions Made

The public competitor installs app 1.0.0 in the opposite layer. Both runs check the source against the published tools directory. The expected file retains all original members and adds `app@tools` as an empty object without an enabled field. Only after the parsed comparison passes can the target bytes enter a copy of the expected map. The saved maps and actual maps stay intact. This preserves the competing configuration, state, staged skill and file membership in both scopes. The existing writer, typed defaults, `savedFiles`, comparator and ordinary Cucumber profiles did not change.

The pending sibling has no catalog offer or installation, so the shared forms still show only app. The independent sibling fixture also starts Local with a tools source, autoupdate off and the disabled sibling. All setup precedes the held read. The reference stops before confirmation. The real browser alone handles contention, reports the added layer and identifies the other layer.

## Verification and evidence

The evidence directory `E` is `.gsd/tdd-evidence/01-13/` in this worktree. Preserve it before worktree cleanup. The temporary root `T` is `/private/var/folders/kn/q855q2pd3_j4lp47x4fv41_40000gn/T`. Command records include the revision, Node version, scope and exit status. Node v26.15.1 and Pi 1.9.1 ran against pin `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The three TAP records `E/red1.json` through `E/red3.json` returned `RED_EVIDENCE_OK`.

| Task | Failing observation and semantic assessment | Passing evidence |
| --- | --- | --- |
| 1 | `E/old-real.ndjson` shows both corrupted files passed the old substring check. The named test expected two failed outcomes and saw two passes with both verified mutations and passing hooks. | `E/primary.ndjson` caught the same missing tools entry and added enabled value at line 710. `source.ndjson` rejected the wrong directory there. `staging.ndjson` rejected a one-byte skill change at line 714. The focused pin and adapter runs passed both examples. The post-commit tracer repeated both and `npm run check:features`, all with exit 0. |
| 2 | The compiled examples showed the old key-deletion control at step 11, before either target assertion. The named test failed on those exact positions, faults and outcomes. | `E/selected/red-adapter.ndjson` failed only at Local step 14 and Base step 15, both at `plugin/picker.steps.ts:710`. The green stream passed 16 and 17 scenario steps. The registry test passed. Selected recording changed only these two rows. `T/pi-tui-compare-beeWR6/matrix.json` matched 6 and 3 transitions. |
| 3 | The row-comparison assertions in the ledger cited lines 184, 210, 226 and 242. The live comparison was at 249. The named assertion failed on those obsolete locations. | The full candidate refreshed 75 assertion locations. Every other field matched the reviewed selected ledger. The row test and both audits passed. |

All eight disposable fault runs exited 1 at the two intended assertions, with passing hooks. In addition to primary, source and staging, see `E/{key,enabled,market,extra,sibling}.ndjson`. They cover a discarded key, wrong enabled value, lost marketplace, extra User file and missing disabled sibling in both directions. The two clean sibling examples passed in `E/sibling-clean.ndjson`. The focused checker rejected empty and partial ledgers, the old fingerprint, a short step count, timeout, setup failure, cleanup failure, wrong step, missing case and wrong fault. See `E/controls.log` and `E/controls/`.

### Frozen replay

The full runs used clean revision `e70f04e65611b2399226e900651d17119f197a69`. SHA-256 of the input index in `E/inputs.txt` was `ddec691395ec50122f35b75c03a786932868c8bfb742310b1fbe1365cc018d2b`. Only the output ledger changed afterward. The fresh candidate and committed ledger matched byte for byte. `E/message-digests.txt` records all four report hashes and the candidate hash.

- `node scripts/tui-reference.mjs --probe`, `node scripts/tui-scenarios.mjs`, `node scripts/tui-compare.mjs --self-test` and `node scripts/tui-browser-cases.mjs --test-audit` exited 0 with 3, 72, 10 and 5 tests. The comparator matched 26 control frames.
- `npm run test:tui` and the archived `scripts/tui-verify.mjs` exited 0 in dark and light. The clean archive at `T/r5-archive.6WvDWO` has no Git or planning directory. Its captures and the worktree's `tmp/tui-verification/` cover add, install, resize, projected screenshots and scope isolation.
- Each `node scripts/tui-compare.mjs --negative` run exited 1 with both frames. Focus changed row 7 column 3 in `T/pi-tui-compare-Kirz8t`. Control changed row 39 column 33 in `T/pi-tui-compare-2yzMlE`. Missing-transition found 11 of 12 in `T/pi-tui-compare-7TobNs`.
- `node scripts/tui-compare.mjs --all` exited 0. `T/pi-tui-compare-SJ6bvJ/matrix.json` and the adjacent case directories contain ordered inputs, host baselines, raw cells, styles, widths, first differences and per-control adjustments. The independent `E/expected.json` and `E/verified.json` check every tuple and event, 3,062 distinct homes and 28,844 frames. Of 14,174 matched transitions, 2,664 needed no staged change and 11,510 used approved changes. No missing or duplicate tuples or unexplained differences remained.
- `T/browser-cases.MWc1ZG` contains only the fresh complete run and its review artifacts. The unfiltered `features/plugin/tui` runs used `--parallel 2 --import scripts/tui-case-proof.mjs` for each profile. Both red streams exited 1 and both green streams exited 0. `--record-cases`, `--audit-cases "$reports"` and `--audit-cases` all exited 0. See `E/full-command.txt`, `E/full.cmd` and `E/full-review.log`. Each adapter run passed 428 scenario hooks and each builtin run passed eight. All suite hooks passed. Each negative failed at its assigned assertion.

### Inventory reconciliation

The baseline at `cf8f4557d` had 67 visual cases, 1,067 runs, 9,030 transitions and 40 shared examples. The 28 new IDs below each add 16 runs. The separate K10-refuse-restored journey adds 16 more. R9 and K9 extend existing runs. The 95 visual cases give 1,515 primary runs plus the 16 restored runs. The 5,144 additional transitions include all 176 restored transitions. The shared suite adds the 28 new IDs plus R9, K9 and both R5 forms. See `E/totals.log` and `E/inventory.json` for individual lengths, feature paths, titles, examples, profiles, fault names, observations and Pi-only boundaries.

Every visual ID covers 60×20, 61×21, 79×24, 80×24 and 100×32 in dark, light and monochrome. All except the five K4 variants add 120×40 dark. The raw runs include 300 shrinks each to 59×20 and 60×19, plus 15 to 59×19. K4 includes restoration, Escape and Ctrl+C.

The adapter inventory grew from 79 examples and 1,357 steps to 107 and 2,188. The 12 command cases A1–A5 and all seven A6 variants cover arguments, guidance and the selected terminal, print, JSON and RPC channels. I10 and R6 also ran under builtin, which retained two examples and 31 steps. E1–E5 cover empty and populated entry, both aliases and repeated entry. I1–I10 retain the typed equivalents, scope and layer choices, repairs and companion activation. K1–K8 cover cancel, editor return, boundary sizes, release, interruption, pending work and reload. R1–R8 and R10 retain single confirmation, warnings, competing commands, failures, refresh and no-op checks. C1–C7 and M1–M3 retain identity, visible rows and scoped actions.

### Finding and threat map

| Finding | Cases and checked behavior | Added transitions | Reopened risk |
| --- | --- | ---: | --- |
| CR-01 | M3-left, M3-arrows, M3-tab, M3-reverse keep the intended focus and protect files on Cancel | 920 | T-01-17 |
| CR-02 | M4-cancel, M4-retain, M4-delete reject stale retention promises before writes | 502 | T-01-18 |
| CR-03 | C8-short, C8-long redact the stored source through wrapped Info | 292 | T-01-19 |
| CR-04 | C9-start, C9-wrap, C9-feedback keep catalog text out of trusted rows | 486 | T-01-07 |
| CR-05 | M5-space-true, M5-space-false, M5-space-absent, M5-form-true, M5-form-false, M5-form-absent target the controlling layer | 780 | PBO-01 |
| CR-06 | R11-agent and R11-dependent retain companion and dependency diagnostics | 324 | T-01-12 |
| CR-07 | R13-overflow preserves the last warning, paging and return selection | 178 | T-01-12 |
| CR-08 | R12-disabled reports success and keeps one disabled installation | 146 | T-01-12 |
| CR-09 | M6-base and M6-local report the removed declaration and retained installation | 436 | T-01-12 |
| CR-10 | R9 replaces the stale available action with fresh unavailable Info | 80 | T-01-12 |
| CR-11 | K10-install, K10-remove, K10-refuse and its separate restored route verify each scoped parent | 822 | PBO-01 |
| CR-12 | K9 waits for both inspections and checks lib after app finishes late | 48 | T-01-16 |
| CR-13 | R5-local and R5-base protect the full target and both scopes. Their 180 transitions already belonged to the baseline. | 0 | T-01-16 |
| WR-01 | C10 preserves the component summary at the minimum size | 130 | PBV-01 |

### Temporary differences and expiry

The control table in `01-CASES.md` governs each recorded change. The actual counts by exact label and expiry are in `E/verified.json`. Each frame keeps its original cells and the changed rows and columns.

- Phase 2 restores the full tab strip and compact count, Scope, Filters, Search and typing hints. Preserve Browse, Installed and Marketplaces. Empty lists direct users to the available next step.
- Phase 3 restores Fetch, message counts and Reload now. Pi currently directs users to reload after closing. The user's 2026-12-21 D-PBT-05 decision permits only long results to open the complete read-only document automatically. The pin keeps “See Messages.” first and at most two inline rows. A separate reference input opens that document in all 16 R13 runs. Paging and Escape preserve the result and selection. Retire this exception when Messages returns in Phase 3.
- Phase 4 restores selection and its gutter, Space select, install shortcuts, Selected plugins, Partial and Map model, including affected description space, Info ranges and paging hints.
- Phase 5 restores installed actions, updates, reinstall and its spacing, Keep data and Prune. The 160 checked removal forms across M3 variants, M4-delete, K10-remove and R11-dependent account for 480 separate pin frames. Down, Space and Down uncheck Prune and select Uninstall. The pin starts checked. Restore that default and test both choices when the control ships.
- Phase 6 restores Bootstrap and marketplace add, update, autoupdate, removal and action hints. Phase 8 restores help. Omitted controls and their empty rows account only for their recorded spacing changes. The 496 additional reference frames have no production transition credit.

## Deviations from Plan

**1. [Rule 2 - Repository commit policy]** AGENTS.md and the committing skill require descriptive scopes and passing hooks. The three tasks use `browser` scopes. The proof checks use real TAP assertions over the disposable reports, compiled registry and source locations. Task 3 committed the reproduction guide before generating the complete ledger. The temporary TAP tests and raw evidence stay under `E`. The numeric plan-subject query finds no commits. The persisted worktree ledger and Git ancestry identify all six hashes above.

**Total deviations:** One repository policy adjustment. No change to production behavior or verification scope.

## Issues Encountered

The sandbox initially blocked the local Cucumber listener. The permitted rerun used isolated loopback fixtures. The first temporary staged-byte mutation returned before attaching its label. The corrected probe repeated the failure with the label and all hooks passing. Neither preliminary run counted toward the final evidence. No product defect surfaced on the clean paths.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-36 has independent target, sibling and footprint checks. T-01-37 has a single frozen matrix and complete fresh streams. T-01-SC used the existing matching optional-peer cache without installing or changing dependencies. The six reopened risks are mapped above. Their recorded dispositions remain with the parent.

## User Setup Required

None.

## Next Phase Readiness

Ready for the parent to merge the worktree, run the combined-tree `npm run check` gate and re-verify the phase. The gap-closure query returned no ready IDs. The parent owns requirements, roadmap, state, review, security and validation. No structural map change was necessary.

## Self-Check: PASSED

All seven changed files and this summary exist. Git ancestry and the phase directory evaluation both resolved all six task commits. GSD classified all three deliverables as covered with no errors.
