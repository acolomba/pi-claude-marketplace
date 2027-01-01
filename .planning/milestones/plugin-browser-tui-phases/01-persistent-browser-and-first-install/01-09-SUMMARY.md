---
phase: 01-persistent-browser-and-first-install
plan: "09"
subsystem: ui
tags: [pi, browser, configuration, uninstall, cucumber, terminal]
requires:
  - phase: "01-08"
    provides: Scoped browser refresh, guarded confirmation and paired terminal fixtures
provides:
  - A scoped toggle default shared by Space and the configuration form
  - A retained installation warning that names the surviving declaration
  - Eight paired journeys with individual Cucumber failure proofs
affects: [plugin-browser, enable-disable, uninstall, browser-replay]
actuals:
  tokens: 15501
  tasks: 3
  commits: 5
plan_head_before: 6c47aa670aa0481f9e49b91848e20cfcce531363
plan_head_after: 6cf57f123b03b933aa81e38c597969db9140a7da
tech-stack:
  added: []
  patterns:
    - Read enabled from the physical declaration in each scope before choosing a toggle target.
    - Match the skipped action and the surviving layer against the confirmed selection.
key-files:
  created: []
  modified:
    - features/plugin/tui/installed.feature
    - features/plugin/tui/uninstall.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - test/edge/handlers/plugin/browse.test.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
key-decisions:
  - Keep toggleLocal separate from the displayed layer and preserve explicit radio overrides.
  - Identify the removed declaration in the preview and the remaining one in the pinned warning.
patterns-established:
  - Check configuration bytes and active state separately from form focus and feedback.
requirements-completed: [PBC-01, PBO-01, PBV-01, PBV-02]
coverage:
  - id: D1
    description: The scoped detail and form distinguish the Local override from an absent Local enabled field.
    requirement: PBC-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#selects the controlling project declaration"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/installed.feature#The toggle form starts on the controlling configuration"
        status: pass
    human_judgment: false
  - id: D2
    description: Both toggle paths write once and removing one declaration keeps the plugin active with the correct warning.
    requirement: PBO-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/installed.feature#Space changes the configuration that controls the plugin"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Removing Base keeps the Local installation"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Removing Local keeps the Base installation"
        status: pass
    human_judgment: false
  - id: D3
    description: Both terminals match throughout all eight journeys including Back and resize recovery.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case M5-space-true,M5-space-false,M5-space-absent,M5-form-true,M5-form-false,M5-form-absent,M6-base,M6-local"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case M2-60x20-dark-color,M2-space-60x20-dark-color,M5-space-true-60x20-dark-color,M5-space-false-60x20-dark-color,M5-space-absent-60x20-dark-color,M5-form-true-60x20-dark-color,M5-form-false-60x20-dark-color,M5-form-absent-60x20-dark-color,M6-base-60x20-dark-color,M6-local-60x20-dark-color"
        status: pass
    human_judgment: false
  - id: D4
    description: Each added example catches its designated fault and passes in a clean home.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
      - kind: e2e
        ref: ".gsd/tdd-evidence/01-09/proofs-final/green-adapter.ndjson"
        status: pass
    human_judgment: false
duration: 25 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 09: Layered toggles and retained removals Summary

**Space and the form now change the configuration that controls the plugin. Removing one declaration keeps the scoped installation open and names the configuration that still declares it.**

## Performance

- Duration of 25 min
- Started at 2026-12-21T23:38:43Z
- Completed at 2026-12-22T00:03:49Z
- 3 tasks, 13 modified files and 5 task commits

## Accomplishments

| Finding | Cases | Verified behavior |
| --- | --- | --- |
| CR-05, T-01-26 | M5-space-true, M5-form-true | With Base and Local true, Disable writes false to Local. |
| CR-05, T-01-26 | M5-space-false, M5-form-false | Local false controls the disabled installation. Enable writes true to Local. |
| CR-05, T-01-26 | M5-space-absent, M5-form-absent | A Local declaration without enabled leaves Base in control. Disable writes false to Base. |
| CR-09, T-01-12, T-01-27 | M6-base | Removing Base retains Local, shows project (Local) and warns that Local still declares the plugin. |
| CR-09, T-01-12, T-01-27 | M6-local | Removing Local retains Base, shows project and names Base in the warning. |

The tests check the active Project record before input, the selected configuration, one lock during the operation, the opposite configuration, unrelated entries and User files. Cancellation leaves both scopes unchanged. Both retained removals preserve the staged skill and saved notes, keep Uninstall selected, return through Installed to the editor and leave any earlier reload request intact.

## Task Commits

1. **Task 1 RED: Specify layered toggles and retained removals** - `6659e7ed9` (test)
2. **Task 1 GREEN: Supply explicit enabled values to both hosts** - `761d71783` (test)
3. **Task 2 GREEN: Target the controlling layer and report kept installs** - `2d9fe9aa9` (fix)
4. **Task 3 RED: Require all eight journeys in the matrix** - `173e55980` (test)
5. **Task 3 GREEN: Verify layered journeys and their negative controls** - `6cf57f123` (test)

## Files Created or Modified

The installed and uninstall features share the picker steps. The scenario and reference loaders supply the same Base and Local facts. The browse handler reads them and interprets typed results. PluginBrowser applies the default, renders the result and restores focus. Their two direct tests cover selection and result handling. The case registry, comparator, fault injector and evidence ledger bind each example to its visual route and outcome.

## Decisions Made

- Local alone always controls the toggle. When both configurations declare the plugin, an own Local enabled value selects Local, including false. Display labels have no write authority. Explicit choices and typed command defaults stay intact.
- The pinned preview identifies the removed layer. The warning names the survivor and the refreshed scope adds (Local) only for Local. A successful dual-layer toggle names the written configuration. The scoped form and record identify Project. The decision is recorded in `tmp/plugin-browser-tui-decisions.md` in this worktree.
- A skipped uninstall must match the plugin, action and opposite surviving layer. Only a matching retained removal preserves the Uninstall cursor. A true no-op keeps its own feedback.

## Verification

Node v26.15.1 and Pi 1.9.1 ran against reference `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. All commands below exited 0 at `6cf57f123`. Paths to private reports are relative to `.gsd/tdd-evidence/01-09/` in this worktree. The first three commands also passed at the tracer gate in `tracer0.log` through `tracer2.log`.

| Command | Report | Result |
| --- | --- | --- |
| `node scripts/tui-scenarios.mjs '^(Space changes the configuration\|The toggle form starts\|Removing Base keeps\|Removing Local keeps)'` | `final0.log` | 8 shared examples passed on the pin |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Changing an installed\|Space changes only)'` | `final1.log` | M2 and M2-space passed all 45 steps |
| `npm run check:features` | `final2.log` | Feature checks passed |
| `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | `final3.log` | Both direct pairs reached 100% lines, functions and branches |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Space changes the configuration\|The toggle form starts\|Removing Base keeps\|Removing Local keeps\|A no-op never)'` | `final4.log` | All 9 Pi examples including the no-op passed 281 steps |
| `node scripts/tui-compare.mjs --case M5-space-true,M5-space-false,M5-space-absent,M5-form-true,M5-form-false,M5-form-absent,M6-base,M6-local` | `final5.log` | All 67 transitions matched across 8 journeys at 120x40 |
| `npm run check:features` | `final6.log` | Feature checks passed |
| `node scripts/tui-browser-cases.mjs --audit-cases` | `final7.log` | 100 adapter proofs with 1,919 steps and 2 builtin proofs with 31 steps |
| `node scripts/tui-compare.mjs --case M2-60x20-dark-color,M2-space-60x20-dark-color,M5-space-true-60x20-dark-color,M5-space-false-60x20-dark-color,M5-space-absent-60x20-dark-color,M5-form-true-60x20-dark-color,M5-form-false-60x20-dark-color,M5-form-absent-60x20-dark-color,M6-base-60x20-dark-color,M6-local-60x20-dark-color` | `final8.log` | All 139 transitions matched across 10 journeys including M2 and M2-space at 60x20 |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/enable.feature features/plugin/disable.feature features/plugin/tui --name '^(Disabling without --local\|Enabling without --local\|A declaration-only install\|Changing an installed\|Space changes only\|Uninstall stops when\|Cancelling a layered)'` | `final9.log` | All 10 controls passed 248 steps including typed Base refusals, R5 additions, cancellation and removal races |
| `node scripts/tui-scenarios.mjs` | `final10.log` | All 61 reference cases passed |
| `node scripts/tui-browser-cases.mjs --test-audit` | `final11.log` | All 5 audit controls passed |

The committed runs saved original frames, inputs and counts under `$TMPDIR/pi-tui-compare-aodG9a/` and `$TMPDIR/pi-tui-compare-xZkBDW/`. Each `matrix.json` has a passed result and equal planned and matched counts for every case. The expanded `node scripts/tui-compare.mjs --case` sweep ran all eight IDs at the standard size and five additional sizes in dark, light and no-color modes. All 128 runs and 1,216 transitions matched, including resize recovery. See `sweep.log` and `$TMPDIR/pi-tui-compare-jY38SS/matrix.json` (exit 0). The sweep used `173e55980` plus `verified.diff`, checked byte for byte against the committed change to `6cf57f123`. No new comparison exceptions were added.

### RED and GREEN observations

The GSD classifier returned `RED_EVIDENCE_OK` for the four named reports below. Their adjacent JSON records contain the command, exit status and semantic assessment. Each RED run exited 1 at the planned assertion.

- `pin-red.tap` reached the explicit true form and selected Base. The reference fixture had dropped Local provenance. Correcting the loader made the eight examples pass on the pin before any production edit.
- `pi-red.xml`, `pi-red.ndjson` and `pi-red.log` show 32 passing hooks and eight failing examples. Space left explicit Local values unchanged after the opposing Base refusal. Both explicit form rows selected Base. A separate run past that assertion in `form-effect.log` confirmed the unchanged Local files. Absent values reached the correct Base change but omitted the layer in feedback. Both M6 cases passed the deletion, state and skill checks before showing No change and moving focus to Disable. The two M2 controls stayed green in `controls-red.log`.
- `owner-selection.tap` reached the real Project form with Local false. It selected Base. The absent control passed. Both owner pairs now pass direct coverage, including Local-only, explicit radio changes, same-name records, prior reload, additions and genuine skips.
- `matrix-red.tap` caught missing M5 routes in the visual inventory. `audit-red.log` rejected unmapped examples. The completed matrix passes and `node scripts/tui-compare.mjs --self-test` passed seven controls in `self2.log`.

### Negative controls

Fresh adapter runs used the eight-example filter from the first command with `--import scripts/tui-case-proof.mjs` and `TUI_CASE_FAULTS=1`, then `0`. In `proofs-final/`, `red-adapter.ndjson` records eight designated failures with eight passing hooks (exit 1). `green-adapter.ndjson` records all 273 steps and eight hooks passing in fresh homes (exit 0). The Gherkin tags assign all eight to the adapter.

| Case | One-based step | Fault caught |
| --- | --- | --- |
| M5-space-true | 21 | Wrong plugin key |
| M5-space-false | 22 | Installation still disabled |
| M5-space-absent | 21 | Opposite file changed |
| M5-form-true, M5-form-absent | 18 | Wrong configuration selected |
| M5-form-false | 23 | Wrong plugin key |
| M6-base | 25 | False no-change message |
| M6-local | 25 | Missing retention warning |

`node scripts/tui-browser-cases.mjs --record-selected "$reports" M5-space-true,M5-space-false,M5-space-absent,M5-form-true,M5-form-false,M5-form-absent,M6-base,M6-local` exited 0. Only the eight new rows changed. The other 94 proofs were preserved and `proofs-final/candidate.json` matches the tracked ledger byte for byte. Additional disposable faults removed notes.txt, changed a sibling or removed the opposite key. Each failed both M6 assertions with all hooks passing (exit 1). See `data.ndjson`, `sibling.ndjson` and `opposite.ndjson`.

## Deviations from Plan

1. **Rule 2 - Repository commit policy.** All three tasks used the browser scope required by the committing skill. The failing shared tests preceded production. The two direct test files shipped with the fix in `2d9fe9aa9` to meet the passing-pair hook. All five commits ran the hooks. The ledger and ancestry checks identify these commits independently of numeric subjects.
2. **Rule 3 - Fixture measurements.** During Task 2 the harness counted startup locks and compared the original skill with staged content. The features, picker steps and scenario loader now start tracing at confirmation and compare the staged bytes captured before the action. All nine focused examples passed in `2d9fe9aa9`.
3. **Rule 1 - Warning row comparison.** During Task 3 the raw terminal rows agreed, but hiding unfinished actions moved the warning during comparison. `scripts/tui-compare.mjs` now stops at the warning as well as a success row. A dedicated regression test and both M6 replays passed in `6cf57f123`. The existing Prune exception remains limited to eligible single-declaration forms.

Three adjustments kept the planned behavior, files and dependency set intact.

## Issues Encountered

The worktree lacked the optional peer cache. The runner reused matching local copies for the locked versions without installing packages. The broad owner TAP report was unsuitable for classification. A focused rerun produced the accepted assertion report. No unresolved mismatch remains.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The exact file and scope checks cover T-01-26. The retained warning and data checks cover T-01-27 and contribute to T-01-12. No network path, package or storage format changed.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-10. The parent owns shared records, review dispositions and the combined-tree `npm run check` after merge. The gap-closure readiness query returned no IDs to mark here.

## Self-Check: PASSED

All 13 task files and the summary exist. The worktree ledger, Git ancestry checks and GSD phase evaluation found all five task commits. The subject-only query found no numeric scopes under the repository's commit policy. The coverage classifier accepted all four deliverables. The final matrices have no missing transitions or mismatches.
