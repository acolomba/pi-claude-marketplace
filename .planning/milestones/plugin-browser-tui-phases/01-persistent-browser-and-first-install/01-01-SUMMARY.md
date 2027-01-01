---
phase: 01-persistent-browser-and-first-install
plan: "01"
subsystem: ui
tags: [pi, terminal, browse, installation, cucumber]
requires: []
provides:
  - A mounted browser that waits for one registered action and displays its result
  - Isolated capture of TUI command presentations with shared reload state
  - Terminal and command coverage for A1-A6, I1 and R1
affects: ["01-03", "01-04", "01-05"]
actuals:
  tokens: 18919
  tasks: 2
  commits: 3
  plan_head_before: 0d658d5f414eb07c27e8fc6856267b05f82e6cc5
  plan_head_after: a5d88dcea5793eb105cac0c67af014a7069ac1dc
tech-stack:
  added: []
  patterns:
    - Per-action notification capture on a derived command run
    - A pending promise and generation check for the lifetime of the Pi component
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/shared/notification-dispatch.test.ts
    - scripts/tui-verify.mjs
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker.steps.ts
    - features/plugin/browse.feature
key-decisions:
  - Keep the registered handlers, state generation gate and live context for every action.
  - Count project lock attempts during the input burst because a repeat install can leave identical bytes.
patterns-established:
  - Read the current frame and use a fresh output mark for the next editor command.
  - Check installation effects separately from the displayed result.
requirements-completed: [PBN-02, PBO-01, PBO-07, PBL-02, PBV-02]
coverage:
  - id: D1
    description: The resized browser installs one project skill, offers Info and returns control to the editor.
    requirement: PBL-02
    verification:
      - kind: automated_ui
        ref: npm run test:tui
        status: pass
      - kind: e2e
        ref: "features/plugin/browse.feature#Add a local marketplace and install through a resized browser"
        status: pass
    human_judgment: false
  - id: D2
    description: Adjacent Enter keys produce one project lock attempt, one result and one set of installed files.
    requirement: PBO-01
    verification:
      - kind: e2e
        ref: "features/plugin/browse.feature#Repeated confirmation installs the plugin once"
        status: pass
    human_judgment: false
  - id: D3
    description: A selected action keeps its own ordered messages and reports missing outcomes without claiming success.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: npm run test:coverage:direct -- test/shared/notification-dispatch.test.ts test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
  - id: D4
    description: Closing a view suppresses late renders and the foreground command waits for the write.
    requirement: PBO-07
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#propagates a late failure once without exposing its cause or calling done twice"
        status: pass
    human_judgment: false
  - id: D5
    description: Both aliases and invalid arguments preserve mode-specific refusal and scope bytes.
    requirement: PBN-02
    verification:
      - kind: e2e
        ref: npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#refuses browse in print with only the error and remedy before state or picker access"
        status: pass
    human_judgment: false
  - id: D6
    description: Public installation scenarios and both theme replays verify durable skill bytes and continued interaction.
    requirement: PBV-02
    verification:
      - kind: e2e
        ref: npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature
        status: pass
      - kind: automated_ui
        ref: npm run test:tui
        status: pass
    human_judgment: false
duration: 35min
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 01: Persistent Browser and First Install Summary

**Pi keeps the picker open through a Project/Base install, shows the typed handler's result once and lets the user open Info before returning to the editor.**

## Performance

- **Duration:** 35 min
- **Started:** 2026-12-21T02:51:24Z
- **Completed:** 2026-12-21T03:26:47Z
- **Tasks:** 2
- **Files modified:** 8
- **Runtime:** Node v26.15.1

## Accomplishments

- I1 adds a directory marketplace through Pi, resizes from 120 by 40 to 80 by 24, moves focus between the formatter and lint, installs lint in Project/Base and opens Info.
- R1 sends both Enter bytes in one terminal write. The test counts one project lock attempt during confirmation, reads the entire result with Info selected and checks the installed list in that terminal after exit.
- The dispatcher keeps outcomes, diagnostics and reload information in order. A silent handler cannot claim success. Unrelated emissions retain their original delivery.
- The command rechecks state generation, ignores input that could dispatch a second action and awaits outstanding work after disposal.
- A1-A6 cover both entry forms, surplus text and flag precedence, original command identity, independent JSON invocations and the print host's silent output. Both cancellation paths still check each scope's saved bytes.
- Dark and light replays check the full staged skill, exact Base config, absent Local file, enabled version and unchanged User files.

## Task Commits

1. **Task 1: Install one local skill without dismissing Pi's browser** - `48bb95d21` (test), `c83a72499` (feat)
2. **Task 2: Prove repeated input, mode refusals and editor recovery through Pi** - `a5d88dcea` (test)

## Files Created/Modified

- `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts` owns dispatch, refresh, scoped feedback and teardown.
- `extensions/pi-claude-marketplace/shared/notification-dispatch.ts` captures only opted-in TUI presentations.
- `test/edge/handlers/plugin/browse.test.ts` covers registered action arguments, repeated input, generation changes, errors and late completion.
- `test/shared/notification-dispatch.test.ts` covers isolation, ordering, reload state and delivery modes.
- `scripts/tui-verify.mjs` checks real installation bytes and records both themes.
- `features/lib/plugin-picker.ts` drives focus and the key burst, reads the current frame and counts filesystem lock attempts.
- `features/step_definitions/plugin/picker.steps.ts` verifies the editor, invocation identity and scoped results.
- `features/plugin/browse.feature` preserves the picker scenarios and adds admission and repeat cases.

## Decisions Made

The derived run shares the original command state. Capture ends when the selected handler settles. The existing registered handlers still own every mutation. The picker never decides that a resolved promise means an installation succeeded.

R1 uses Node's asynchronous filesystem trace in the disposable terminal. It matches the project lock path at request start to the mkdir operation at request end. The monotonic interval starts before the burst and ends after the new frame settles. Counting final records alone missed an injected second install. The owner test also holds a handler pending while it delivers another Enter.

## Verification

All reported green commands exited 0 on `a5d88dcea`. Both tracer commands also passed on `c83a72499` before Task 2. All three commits passed the normal hooks.

| Command | Result |
| --- | --- |
| `npm run test:tui` | PASS, dark and light, 2 tests, 0 skipped |
| `npm run test:coverage:direct -- test/shared/notification-dispatch.test.ts test/edge/handlers/plugin/browse.test.ts` | PASS, both owner pairs at 100% lines, branches and functions |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | PASS, 24 scenarios and 399 steps |
| `npm run test:cucumber:profile -- --profile adapter features/plugin/usage-errors.feature:101:113:118:150 features/plugin/state-generation-refusal.feature:57` | PASS, four usage examples and the browse generation refusal, 35 steps |
| `npm run test:cucumber:profile -- --profile builtin --config .gsd/tdd-evidence/01-01/profiles.json features/plugin/browse.feature features/plugin/usage-errors.feature:101:113:118:150 features/plugin/state-generation-refusal.feature:57` | PASS, 29 scenarios and 434 steps |
| `npm run check:features` | PASS, all step definitions resolve |
| `node .gsd/tdd-evidence/01-01/twin.mjs` | PASS, two disposable Pi homes agreed and both offered lint:lint-skill after reload |

The builtin profile normally selects only tagged cases. The temporary verification config copied its import, format, order and world parameters and omitted the tag expression. The checked-in profiles are unchanged. The temporary comparison ran `/claude:plugin install lint@inspection-tools --scope project` and a browser burst in separate homes. It substituted the two sandbox roots, validated the ISO install and update times separately and compared all remaining plugin record fields, Base bytes, Local absence and SKILL.md bytes. These temporary checks live only in the ignored worktree evidence directory.

The replay produced `tmp/tui-verification/dark-installed-80x24` and `tmp/tui-verification/light-installed-80x24` with PNG, ANSI, screen JSON and event JSONL files. Each showed lint 2.0.0 installed once, the reload instruction and Info focus. The expected `pi-claude-marketplace/resources/skills/lint-skill/SKILL.md` keeps the lexical marketplace path for pluginRoot and the canonical project path for pluginData. No TMPDIR override was needed.

### Red proofs

The first run of `node --test --test-reporter=tap scripts/tui-verify.mjs` exited 1 on both themes. The install had completed, but Pi showed its editor and the current picker assertion failed. The named dark journey passed the RED evidence classifier. Both themes passed after `c83a72499`.

For the public cases, each row used `npm run test:cucumber:profile -- --profile adapter --format junit:.gsd/tdd-evidence/01-01/NAME.xml features/plugin/browse.feature:LINES` with the values below at the time of the run. Each injected fault was removed before the next one. The JUnit classifier returned `RED_EVIDENCE_OK` for the targeted assertion in each run. All exited 1. The complete green runs above used the final scenario names on `a5d88dcea`.

| NAME | LINES | Cases and observed failure |
| --- | --- | --- |
| twice | 73 | R1 dispatched a second install while retaining only the first result. The file and UI checks passed but the trace counted 2 lock attempts instead of 1. |
| closed | 73 | R1 dismissed the component immediately after the install. The current result assertion found the picker closed. |
| early | 7 | I1 dismissed on install and the Project choice failed the open-screen assertion. |
| usage | 158:177:196:215:263:306:307 | A1 explicit RPC, A2 bare RPC, A3 RPC extra, A4 JSON, A6 terminal extra, --scope user and extra --bogus, and JSON extra and --bogus all rejected list usage in place of browse usage. Nine failed assertions. |
| sameid | 217 | A4 reused a valid UUID for both JSON processes. The second invocation failed the distinct ID assertion. |
| prints | 245:308:309 | A5 and A6 print extra and --bogus threw at registration. Pi exited 0 but all three cases caught the unexpected error on stderr. |

## Deviations from Plan

1. **[Rule 2 - Project conventions] Commit subjects and test evidence.** Both tasks used behavior scopes as AGENTS.md and the committing skill require. Task 1 has separate red and green commits. Task 2 tests behavior already present, so it used the isolated faults allowed by 01-CASES.md and committed the passing scenarios once. The subject-only plan lookup cannot match these titles. The task hashes above and the worktree ledger identify all three commits.
2. **[Rule 3 - Verification] Builtin selection.** The builtin tag filter excluded every browse case. The temporary profile described above exercised the same examples with the builtin implementation without modifying shared files. This verified the cases in `a5d88dcea`.

**Total deviations:** 2 adjustments, one for repository conventions and one for verification. Neither changed the product contract.

## Issues Encountered

The first implementation checks caught an unrecognized component factory and a change to the ordinary text delivery path. Direct component construction and the original delivery call resolved both. Fallow also detected a duplicate JSON runner in the scenario steps. The final scenarios use the existing runner and store only the prior invocation ID on the scenario world. The resize driver now waits for the complete frame before selecting a row.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-03 to replace the interim controls. The merged-tree checks, shared requirements and progress files belong to the orchestrator. Plan 01-05 owns the final reference comparison.

## Self-Check: PASSED

The phase evaluation resolved all three task commits on this branch and all eight changed files. No file was missing. The coverage classifier accepted all six deliverables. The shared planning files are unchanged.
