---
phase: 01-hook-runtime-foundation
plan: 04
subsystem: hooks
status: complete
tags: [hooks, handler-types, resolver, install, debug-log, cucumber]
requires:
  - "01-01: CLAUDE_CODE_CHILD_SESSION and CLAUDE_PID columns in whole-runs tables"
  - "01-02: parseHooksConfig(...).mismatched and MismatchedHook"
  - "01-03: the hook type mismatch reason and the success-with-hook-type-mismatch catalog state"
provides:
  - "hookTypeMismatches on HooksResolution and on the resolver's materializable arms, with a schema type and drift checks"
  - "the MismatchedHook re-export of domain/components/hooks.ts"
  - "{hook type mismatch} on the standalone install row, after {orphan rewake}, severity info"
  - "LedgerDegradationSignals.hookTypeMismatch, copied by degradationFromEnable"
  - "logHookTypeMismatches (exported) and the private hookTypeMismatchText in orchestrators/plugin/shared.ts"
  - "the type column (command, prompt) of the cucumber recording-hooks table"
affects: [01-06, 01-07, 01-08]
tech-stack:
  added: []
  patterns:
    - "A resolver field mirrors orphanRewake: optional, copied only when defined, read by the row composer"
    - "A schema type for a resolver array gets a drift check and a key-set check against its domain type"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/resolver-types.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - features/lib/hook-files.ts
    - features/hook/handler-types.feature
key-decisions:
  - "A type mismatch never adds hooks to the unsupported kinds, so a mismatch-only plugin installs without --partial; the install row carries one {hook type mismatch} reason at severity info (HTYP-01, D-RG1-02)"
  - "The hooks phase writes one debug line per mismatched hook before its early return, so install and enable both log it; the line names plugin, event, matcher, and type only (HTYP-01)"
  - "The COMPAT-01 install-outcome key-set pin counts hookTypeMismatch now; installPlugin fills it once 01-06 adds it to ledgerDegradationSignals"
requirements-completed: [HTYP-01]
duration: 21 min
completed: 2026-12-14
estimate:
  tokens: 100000
  tasks: 3
actuals:
  tokens: 5700
  tasks: 3
  commits: 3
plan_head_before: 6977836df3d668b8742684450a675d45fd30a472
plan_head_after: 2ff99f29788dbe97284670622d28d4804842f580
coverage:
  - deliverable: "hookTypeMismatches on the hooks resolution and the resolver, with no effect on the unsupported kinds"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/domain/hooks-resolution.test.ts#HTYP-01: records a type mismatch without marking hooks unsupported or materializable"
        status: pass
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts#HTYP-01 / D-RG1-02: a plugin whose only hook is a type mismatch resolves installable with its mismatches"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/domain/hooks-resolution.test.ts"
        status: pass
      - kind: command
        ref: "npm run typecheck"
        status: pass
  - deliverable: "The install row names {hook type mismatch} without --partial"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#HTYP-01 / D-RG1-02: installPlugin names one hook type mismatch on the installed row of a plugin with two"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/install-flow-ledger.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/hook/handler-types.feature#Installing a plugin with a prompt hook on SessionStart names the hook type mismatch without --partial"
        status: pass
  - deliverable: "LedgerDegradationSignals.hookTypeMismatch and the debug line at the install and enable parse"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#logHookTypeMismatches"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#HTYP-01: the hooks phase logs each type mismatch and stages no hooks file for a mismatch-only plugin"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/shared.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
  - deliverable: "A prompt row in the recording-hooks table and the runs scenario"
    human_judgment: false
    verification:
      - kind: command
        ref: "npm run check:features"
        status: pass
      - kind: cucumber
        ref: "features/hook/handler-types.feature#A plugin's command hook runs while its prompt hook on SessionStart is left out"
        status: pass
---

# Phase 1 Plan 04: Hook type mismatch from parse to install row Summary

A hook whose type Claude Code does not run on its event now reaches the install row as one `{hook type mismatch}` reason, the plugin installs without `--partial`, the install and enable parse write one debug line per such hook, and a cucumber table can declare a `prompt` hook.

## Performance

- Start: 2026-12-14T18:30:46Z
- End: 2026-12-14T18:51:30Z
- Duration: 21 min
- Tasks: 3
- Files: 16 modified, 0 created

## Accomplishments

- `HooksResolution.hookTypeMismatches` holds a copy of the parse's `mismatched` list when it is not empty. A mismatch pushes nothing to `unsupported`. `hooksConfigPath` keeps its rule: it is set only when the supported value has an event.
- `MaterializableFields.hookTypeMismatches` is an optional array of `MismatchedHookSchema` (`event`, `matcher`, `handlerType`, all strings), with a drift check and a key-set check against `MismatchedHook`. `resolveStrict` copies it onto the installable and partially-available arms only when it is defined.
- `composeInstalledRow` pushes `"hook type mismatch"` after `"orphan rewake"` and before the malformed-row reasons. The partially-installed row reads the same list, so it carries the reason before the dropped kind.
- `LedgerDegradationSignals.hookTypeMismatch` exists, and `degradationFromEnable` copies it when it is `true`.
- `logHookTypeMismatches(pluginName, hooks)` writes `<plugin>: hook on <event>[ (matcher "<m>")] of type "<t>" will not run: Claude Code does not run <t> hooks on <event>` through `hookDebugLog`, one line per hook, in order. The hooks phase calls it first, before the early return.
- `features/lib/hook-files.ts` reads an optional `type` column (`command` default, `prompt`). A prompt row writes `{ "type": "prompt", "prompt": "Check the session." }` plus its timeout, and a prompt row that sets any other optional column fails with `the prompt hook <name> sets <column>, which needs a command hook`.
- `features/hook/handler-types.feature` has two new scenarios: the install row, and the runs table that shows only the command hook's run.

## Task Commits

1. Task 1 (tracer): `0abac52c` feat(hooks): name a hook type mismatch on the install row
2. Task 2 (tdd): `12e22e9a` feat(hooks): log hook type mismatches and add their ledger signal
3. Task 3: `2ff99f29` test(hooks): run a command hook beside a left-out prompt hook

## Verification

Every `<verify>` command of the plan was run and passed:

- Task 1: the four owner test files (593 cases pass), `npm run test:coverage:direct` for `hooks-resolution.test.ts` and for `install-flow-ledger.test.ts`, `npm run typecheck`, the four grep counts, and the adapter scenario "Installing a plugin with a prompt hook on SessionStart names the hook type mismatch without --partial". The scenario was also run with the reason push replaced by a no-op: it failed on the `reasons` cell. The tracer gate re-ran the verify before Task 2: `Tracer verified end-to-end -- expanding`.
- Task 2: `shared.test.ts` and `install-outcome.test.ts` (297 cases pass), `npm run test:coverage:direct` for each, and the two grep counts.
- Task 3: `npm run check:features`, the title grep, `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature` (4 scenarios pass), and the `"prompt"` grep. A probe script confirmed that a prompt row with `exit code` or `form` fails, and that `type` `agent` fails with the `oneOf` error.
- Plan level: the five owner test files together (889 cases pass), `npm run check:features`, and the feature file under the adapter profile.
- The pre-commit hook (`npm run check:commit`) passed on all three commits. The full `npm run check` was not run; the orchestrator runs it after the wave.

## TDD Gate Compliance

Task 2 carried `tdd="true"`.

- RED: the tests ran against the source with the `degradationFromEnable` copy removed, the `logHookTypeMismatches` body emptied (export kept, so the module loads), and the hooks-phase call removed. Five target cases failed on their `deepStrictEqual` assertions; 292 other cases passed. The record `.gsd/tdd-evidence/01-04/red.json` (TAP report, git-ignored) returned `RED_EVIDENCE_OK` for "HTYP-01: writes the fixed sentence with no matcher part for a hook without a matcher". Semantic assessment: the failures are the planned assertions (missing `hookTypeMismatch` key, missing debug lines), with no load, syntax, or fixture fault. The two "writes nothing" cases passed in RED, as expected for an empty body.
- GREEN: `12e22e9a` makes all 297 cases pass.
- REFACTOR: none needed.
- The failing cases were committed with the implementation, as in 01-02, because the commit hook runs the tests of a staged source-test pair and `--no-verify` is not allowed. The commit scopes name no plan id, per the project's commit rules.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The COMPAT-01 install-outcome key-set pin**
- Found during: Task 2 (`npm run typecheck`)
- Issue: `test/architecture/compat-01-no-expansion.test.ts` pins the keys that the `installed` arm of `InstallPluginOutcome` inherits from `LedgerDegradationSignals` as `Record<InstallSignalKey, true>`. The new optional member made that literal miss a property, so the type check failed.
- Fix: the literal names `hookTypeMismatch`, and the count and message say four signals. The test's own comment offers two choices: populate the signal at `installPlugin`'s return, or exclude it in the `Omit`. 01-06 adds it to `ledgerDegradationSignals`, which `installPlugin` already spreads, so the pin states the end state of this wave.
- Files modified: `test/architecture/compat-01-no-expansion.test.ts` (not named by the plan)
- Commit: `12e22e9a`

**2. [Rule 2 - Missing test] Ordering and partial-row cases on the install row**
- Found during: Task 1
- Issue: the plan asked for the reason after `orphan rewake` and for a test if the partially-installed row takes its reasons another way. It takes them from the same list.
- Fix: three data rows in `install-flow-ledger.test.ts` pin the whole notification for a mismatch-only plugin, for orphan rewake plus mismatch (`{orphan rewake, hook type mismatch}`), and for a `--partial` install (`{hook type mismatch, unsupported hooks}`).
- Commit: `0abac52c`

**Total deviations:** 2 auto-fixed (1 blocking type pin, 1 missing test). **Impact:** no change of scope. One extra file: `test/architecture/compat-01-no-expansion.test.ts`.

## Questionable decisions

1. **COMPAT-01 pin ahead of its writer.** Between this plan and 01-06, the `installed` arm of `InstallPluginOutcome` declares `hookTypeMismatch`, but `installPlugin` does not write it yet. I updated the pin to four signals, because 01-06 makes `ledgerDegradationSignals` carry the signal and `installPlugin` already spreads it. The other option was to add `hookTypeMismatch` to the `Omit` in `orchestrators/types.ts` and have 01-06 remove it again. 01-06 does not name that file, and a spread would then lose the field from the type without a compile error, so I did not take that option. If 01-06 does not land, this pin is wrong.
2. **One re-export line.** The plan says to add `export type { MismatchedHook } from "./hooks/partition.ts";` beside the `DroppedHook` re-export. I put both names in one statement (`export type { DroppedHook, MismatchedHook } from ...`). The effect is the same.
3. **The `type` column accepts `command` and `prompt` only.** The plan names those two. `agent`, `http`, and `mcp_tool` rows fail with the `oneOf` error until a later phase needs them.
4. **A prompt row refuses every optional column except `type` and `timeout`.** That includes `form`, `arguments`, `if`, `once`, and the async columns, as the plan lists. The other option was to allow `if` and `once` on a prompt row, because Claude Code accepts them on any handler type. No scenario needs them yet.

## Known Stubs

None. `LedgerDegradationSignals.hookTypeMismatch` has no writer yet besides `degradationFromEnable`'s copy. 01-06 and 01-07 add the carriers, as the plan's artifact table says.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-05 and 01-10 in this wave, and for 01-06, 01-07, and 01-08 in the next. 01-06 reads `summary.resolved.hookTypeMismatches` in `ledgerDegradationSignals`. 01-08 exports `hookTypeMismatchText` from `shared.ts` for `info`.

## Self-Check: PASSED

- FOUND: all 16 modified files exist on disk.
- FOUND: `0abac52c`, `12e22e9a`, and `2ff99f29` are ancestors of HEAD.
