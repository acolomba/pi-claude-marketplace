---
phase: 03-model-switch-hooks
plan: 05
subsystem: hooks
tags: [hooks, PostModelSwitch, resolver, install, info, notify]

requires:
  - phase: 03-model-switch-hooks
    provides: "PostModelSwitch admission and the canonical name table (03-01, 03-02); the `hook matcher mismatch` reason and its catalog states (03-04)"
provides:
  - "`matcherMatchesNoModelName` in `domain/components/hooks/claude-model-names.ts`"
  - "`MatcherMismatchedHook` and `HooksPartition.matcherMismatched`, carried as `matcherMismatched` on the parse result and the composed hooks, and as `hookMatcherMismatches` on the resolution and on the installable and partially-available resolver arms"
  - "`{hook matcher mismatch}` on the install row, after `{hook type mismatch}`, at severity info"
  - "`hookMatcherMismatchText` and `logHookMatcherMismatches` in `orchestrators/plugin/shared.ts`; the install hooks phase writes one debug line per hook"
  - "One `info` note for each distinct never-matching PostModelSwitch matcher, after the hook type mismatch notes"
affects: [03-06, 03-09]

actuals:
  tokens: 11200
  tasks: 2
  commits: 2
plan_head_before: ad359d3c179fe47d504a878c6d163f6656008024
plan_head_after: 19d2b05801822ade2c4f6426562d3d8e99b51ff7

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/hook/model-switch.feature
    - docs/output-catalog.md
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/hooks-foundation.test.ts

key-decisions:
  - "The partition records a matcher mismatch after `partitionHandlers`, one entry per handler of the kept group, so only handlers that run are recorded and a `prompt` handler under the same matcher stays a type mismatch only"
  - "`matcherMatchesNoModelName` is one test: the parsed matcher fires on none of the 28 names. `\"\"` and `*` parse to match-all, and an invalid pattern fires on nothing, so neither needs its own branch"
  - "The `info` catalog state of D-RG3-02 shows the hooks line as `PostModelSwitch`, the bare event, because `info` keeps a matcher on that line only for a tool event. This corrects 03-04"

patterns-established: []

requirements-completed: [HEVT-02]

coverage:
  - id: D1
    description: "A plugin whose PostModelSwitch matcher matches no Claude Code model name, or does not compile, installs without `--partial`, its hook is staged, and the row carries one `{hook matcher mismatch}` at severity info, after `{hook type mismatch}`"
    requirement: "HEVT-02"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A plugin whose PostModelSwitch matcher matches no Claude Code model name installs and reports a hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A plugin whose PostModelSwitch regular expression matches no Claude Code model name reports a hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A plugin whose PostModelSwitch matcher is not a valid regular expression installs and reports a hook matcher mismatch"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/partition.test.ts#HEVT-02"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#HEVT-02 / D-RG3-02"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#HEVT-02: the hooks phase logs each matcher mismatch after the type mismatches and stages the hook"
        status: pass
    human_judgment: false
  - id: D2
    description: "`info` shows one note for each distinct never-matching PostModelSwitch matcher, after the hook type mismatch notes, with the matcher escaped and an invalid pattern named as such"
    requirement: "HEVT-02"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#Info on a plugin with a PostModelSwitch matcher that matches no Claude Code model name shows one note for the matcher"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#Info on a plugin whose PostModelSwitch matcher is not a valid regular expression names the pattern in a note"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HEVT-02 / D-RG3-02"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 5: The never-match report of a PostModelSwitch matcher Summary

**A PostModelSwitch matcher that matches none of the 28 Claude Code model names, or does not compile, now gets one `{hook matcher mismatch}` on the install row and one `info` note per distinct matcher. The hook is still staged and still runs for a model that Claude Code has no name for.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-15T17:33Z
- **Completed:** 2026-12-15T18:03Z
- **Tasks:** 2
- **Files modified:** 27 (0 created, 27 modified)

## Accomplishments

- `matcherMatchesNoModelName(rawMatcher)` parses the matcher with `parseNameMatcher` and answers true when `matcherFiresOnCommandName` fires on none of `CLAUDE_MODEL_NAMES`. The table stays module-private.
- `partition.ts`: `MatcherMismatchedHook` (`event` typed as the events whose `MATCHER_RULES` value is `"model-name"`, and `matcher`) and `HooksPartition.matcherMismatched`. `partitionGroups` calls `recordMatcherMismatches` for each kept group, once per group, and pushes one entry per running handler. The groups are kept as before.
- The list goes through `parseHooksConfig` (`matcherMismatched`), `composeHooks` (`matcherMismatched`, the whole plugin), `HooksResolution.hookMatcherMismatches` (only when non-empty), the resolver schema with both drift checks, and the installable and partially-available arms in `plugin-resolver.ts`.
- `composeInstalledRow` pushes `"hook matcher mismatch"` once per plugin, right after `"hook type mismatch"`. The row stays severity info.
- `shared.ts`: `matcherClause` holds the matcher formatting that `hookTypeMismatchText` and `hookMatcherMismatchText` share, through `forMessage`. `hookMatcherMismatchText` parses the matcher to choose the invalid-pattern sentence, so the record holds no extra field. `logHookMatcherMismatches` writes one debug line per record. The install hooks phase calls it right after `logHookTypeMismatches`.
- `info.ts`: both record shapes carry `hookMatcherMismatches`; `distinctMatchers` keeps the first record of each matcher, and the notes follow the type mismatch notes.
- Five scenarios in `features/hook/model-switch.feature`.

## Task Commits

1. **Task 1: Installing a plugin with a never-matching PostModelSwitch matcher reports a hook matcher mismatch** - `94c752d6` (feat)
2. **Task 2: Info shows one note for each never-matching PostModelSwitch matcher** - `19d2b058` (feat)

## Verification

- Task 1 `<verify>` chain, as written in the plan: exit 0 before the commit, and exit 0 again after it (the tracer gate). It ran 11 test modules (1,476 pass), direct coverage of the 9 pairs, every grep check, `check:features`, the 3 anchored scenarios (1 passed each), and 86 scenarios of `model-switch`, `configuration`, `handler-types`, `matchers`, and `install` under the adapter profile.
- Task 2 `<verify>` chain, as written: exit 0. It ran the 3 test modules, direct coverage of `info` and `shared`, the grep checks, `check:features`, the 2 anchored scenarios, and 66 scenarios of `model-switch`, `configuration`, `handler-types`, and `info` under the adapter profile.
- Plan `<verification>`: the partition, info, and shared tests pass; `npm run check:static` passed inside `check:commit` on both commits (the second commit staged a test fixture, so its hook ran direct coverage for every pair); `model-switch.feature` passed whole in both chains.
- Also run, because the change reaches them: the tests of `bridges/hooks/{model-switch,event-router,dispatch,index}`, `if-field/index`, `hooks-translators`, `handler-types`, `matcher`, and `test/index.test.ts` (827 pass); `test/architecture/hooks-foundation.test.ts`; the four catalog-uat modules (80 pass); `npm run fallow`, `npm run typecheck`, and ESLint on the changed files.
- Red runs, kept in the scratch directory:
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-05-red-task1.txt`: 3 scenarios, 3 failed, each at `Then the result lists these plugins:`, where the `reasons` cell was `''` and the scenario expects `hook matcher mismatch`.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-05-red-task2.txt`: 2 scenarios, 2 failed, each at `Then the result has these fields:`, where the `plugin notes` row was missing. The `plugin components hooks` row already read `[{"event":"PostModelSwitch"}]`, which confirmed the catalog correction below.
- Earlier scenarios: none needed a change. The scenarios that install a never-matching matcher (`A switch to a model with no Claude Code name runs every PostModelSwitch hook`, `A PostModelSwitch matcher compares the canonical model name and not the model id`) install through `the user has run`, which checks only that every result is info. The row is still info.

## Places that read the hook type mismatch signal and are outside this plan (for 03-06)

The ledger signal `LedgerDegradationSignals.hookTypeMismatch` and its readers. This plan did not change the ledger signals, so `test/orchestrators/plugin/install-flow-dependency-ledger.test.ts` is not reached and is unchanged.

- `orchestrators/plugin/shared.ts`: `LedgerDegradationSignals.hookTypeMismatch`, `degradationFromEnable`, `ledgerHookReasons`.
- `orchestrators/plugin/install-outcome.ts`: the signal projection near line 1842 (`hookTypeMismatch` from `summary.resolved.hookTypeMismatches`).
- `orchestrators/plugin/install-cascade.ts` (line 431) and `install-cascade.messaging.ts` (lines 136, 254).
- `orchestrators/plugin/enable-disable.ts` (lines 525, 2984, 3248).
- `orchestrators/plugin/update-swap.ts`: line 1155 calls `logHookTypeMismatches` (update writes no matcher mismatch debug line yet) and line 1738 sets the signal; `update-row.ts` (lines 113-196).
- `orchestrators/import/execute.ts` (line 1322).
- `orchestrators/reconcile/apply.ts` (lines 981-992), `apply-outcomes.ts` (lines 147-218), `notify.ts` (lines 980-1128).
- `orchestrators/types.ts` (line 392, the comment that lists the live signals).
- `docs/output-catalog.md` near line 4428 (the apply dependency-install paragraph), as 03-04 noted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `test/architecture/hooks-foundation.test.ts` compares a whole parse result**
- **Found during:** Task 1
- **Issue:** The new `matcherMismatched` field on the parse result breaks its `deepStrictEqual`. The file is in no plan's list.
- **Fix:** Added `matcherMismatched: []` to the expected value.
- **Commit:** `94c752d6`

**2. [Orchestrator note] Corrected the 03-04 catalog state of the `info` note**
- **Found during:** Task 2
- **Issue:** `docs/output-catalog.md` ("Info -- a PostModelSwitch matcher that matches no Claude Code model name") and its fixture showed `PostModelSwitch(opus)` and said the hooks line lists the hook "with its matcher". The red run of the Task 2 info scenario showed that `info` renders `[{"event":"PostModelSwitch"}]`.
- **Fix:** The hooks line reads `PostModelSwitch`, the prose says the line "lists its event", the fixture holds `{ event: "PostModelSwitch" }`, and `EXPECTED_UTF8_BYTES` moved from 65,929 to 65,923. The hook summary for non-tool events is unchanged.
- **Files modified:** `docs/output-catalog.md`, `test/architecture/catalog-uat/fixtures/plugin-info.ts`, `test/architecture/catalog-uat/catalog-contract.test.ts`
- **Commit:** `19d2b058`

**3. [Rule 1 - Bug] fallow `private-type-leak` on the first commit attempt**
- **Found during:** Task 1 commit
- **Issue:** The exported `MatcherMismatchedHook` named a module-private alias `ModelNameEvent`.
- **Fix:** Inlined the mapped type into the `event` field; the type guard names `MatcherMismatchedHook["event"]`. The hook then passed.
- **Commit:** `94c752d6`

**Total deviations:** 3 (1 blocking test update, 1 correction the orchestrator asked for, 1 gate fix). **Impact:** none on behavior beyond the plan.

## Questionable decisions

1. **The `hooks:` line repeats the event per group.** With two PostModelSwitch groups, `info` lists `PostModelSwitch` twice. That is how `info` shows every non-tool event today, and the unit cases pin it. I did not change it. The other option was to fold repeated events, which would change every hook surface.
2. **Distinct by matcher text only.** `distinctMatchers` keys on the matcher, not on event and matcher, because only PostModelSwitch produces a record. The other option was a compound key, which would only matter if a second event gets a model-name rule.
3. **Unit cases of `hookMatcherMismatchText`.** Task 1 tested the invalid-pattern sentence and the escape through `logHookMatcherMismatches`. Task 2 moved those two cases to the exported function and kept the sentence, order, and empty cases on the log function.
4. **The install-outcome test helpers.** To keep `fallow dupes` clean, I extracted `captureDebugLines` and `runEmptyPluginLedger` in `install-outcome.test.ts` and used them in the existing HTYP-01 case and the new HEVT-02 case. The other option was to copy the 14-line setup.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 27 modified files exist, and `git diff --stat ad359d3c..19d2b058` lists them.
- Commits `94c752d6` and `19d2b058` are ancestors of HEAD.
