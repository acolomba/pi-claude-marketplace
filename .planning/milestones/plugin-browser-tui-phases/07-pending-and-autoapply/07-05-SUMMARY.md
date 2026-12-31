---
phase: 07-pending-and-autoapply
plan: "05"
subsystem: autoapply
tags: [autoapply, cucumber, rpc, json, recovery]
requires:
  - phase: 07-02
    provides: Typed Autoapply Inherit with both scopes and layers
provides:
  - Terminal, print, JSON and RPC checks for Inherit
  - Failure and retry checks for configuration writes
  - Text and JSON examples of inherited settings
affects: [autoapply-matrix, configuration, output-docs]
actuals:
  tokens: 64345
  tasks: 3
  commits: 3
  plan_head_before: 4bf10d299400be42090e9812e0554134241ce498
  plan_head_after: 3a8bfa2e2cccf565b77fd477b89ad8e5bf306d53
tech-stack:
  added: []
  patterns: [real Pi commands, isolated filesystem faults, exact file comparisons]
key-files:
  created: []
  modified:
    - features/plugin/autoapply.feature
    - features/plugin/missing-config.feature
    - features/step_definitions/plugin/autoapply.steps.ts
    - test/orchestrators/reconcile/autoapply-setting.test.ts
    - test/orchestrators/reconcile/config-setting.test.ts
    - docs/json-output.md
    - docs/output-catalog.md
key-decisions:
  - Use Pi's actual print behavior and compare the files after each silent command.
requirements-completed: [PBS-04]
coverage:
  - id: D1
    description: Clearing explicit booleans restores inheritance in all four Pi modes.
    requirement: PBS-04
    verification:
      - kind: e2e
        ref: features/plugin/autoapply.feature, Inherit reports and An absent Autoapply key
        status: pass
    human_judgment: false
  - id: D2
    description: Failed clears protect configuration, secrets and installed plugins.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/autoapply.feature and features/plugin/missing-config.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/autoapply-setting.test.ts and config-setting.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Text and JSON examples show the next setting and the default after a clear.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/autoapply.feature and test/architecture/json-output-docs.test.ts
        status: pass
    human_judgment: false
duration: 15min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 5: Autoapply command results and recovery Summary

Inherit reports the selected file without a value and the setting that takes effect. A failed clear preserves the original files.

## Accomplishments

- `5faa6d6fa` checks both clears in the terminal, print, JSON and RPC. The machine results include the command origin, one payload and no reload request.
- `0424a1725` tests invalid files, retry after a lock, a failed save, lock loss, edits during lock acquisition and an installed plugin with no base file.
- `3a8bfa2e2` documents the command signature, a clear that reveals the user setting, a clear that restores the default and what a repeated clear returns.

## Verification

Node v26.15.1 ran with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. Local reports and exact working diffs are in `/var/tmp/pbt/07-05-56xEzv`. All three task commits passed the hooks, including `npm run check:commit`. The first recovery commit attempt caught two missing blank lines. The corrected commit passed. The full wave and phase checks belong to the orchestrator.

Spike 029 at `a0b0e3cbf` has no typed command parser, Pi output transports, locks or persistent stores. Only Pi can prove these effects. All scenario paths below are relative to `features/plugin/`. The command was `npm run test:cucumber:profile -- --profile adapter <selection>`. Neither file has a scenario selected by the builtin profile.

| Revision or matching inputs | Selection | Passed | Exit | Report |
| --- | --- | --- | --- | --- |
| `5faa6d6fa` | Inherit reports and An absent Autoapply key in autoapply.feature | 5 twice | 0 | t1-fixed, t1-tracer |
| `5faa6d6fa` plus t2-green.patch | Inherit leaves every, can be retried and leaves missing in both files | 5 | 0 | t2-green |
| `0424a1725` plus t3-green.patch | Inherit reports in autoapply.feature | 4 | 0 | t3-green |
| `3a8bfa2e2` | autoapply.feature and missing-config.feature | 64 scenarios, 777 steps | 0 | final-adapter |

`npm run test:coverage:direct -- <pair>` passed at 100% lines, functions and branches for both changed pairs, `test/orchestrators/plugin/option-save.test.ts` and `test/shared/notification-json.test.ts` on the inputs of `0424a1725` (allpairs). Configure still refuses unsafe creation of a missing base file. The same command passed for `test/shared/notification-wire.test.ts` and `test/shared/notification-grammar.test.ts` (t3-green). Two checks in `test/architecture/json-output-docs.test.ts` passed for field coverage and JSONL schema validity. The final comparison checked both signatures, both terminal notices against the feature text and both payload examples with fixed invocation IDs (final-adapter).

### Public cases

| Feature and title | Example | Expected result and proof |
| --- | --- | --- |
| autoapply.feature, Inherit reports the resulting setting | Project Local off, User Base on, then clear both in order | Compare both full terminal notices. JSON and RPC each give one command result, first with the user source, then default off with no source. Neither contains `set` or a file value. |
| autoapply.feature, Inherit reports no output in print mode | The same two clears | Exit 0, empty stdout and stderr, preserved unknown member and exact remaining file contents. |
| autoapply.feature, An absent Autoapply key | Missing Project Base and existing User Local without the key | Both still report Project Local off. Compare all four files for unchanged bytes or absence. |
| autoapply.feature, Inherit leaves every file alone | Invalid Project Local as target, sibling and untrusted file | Compare the full invalid manifest diagnostic and all four files. |
| autoapply.feature, Inherit can be retried | Hold the user lock, release it and retry User Local | Compare the failed row, then User Base on. Check the unknown member, secrets and mode, project files and record. The pending plugin stays uninstalled. |
| missing-config.feature, Inherit leaves missing Base and its installations intact | Install demo, delete the project files, set Project Local on, clear Project Base and try On | Check the effective local source, the refusal and remedy for On, unchanged files and the installed demo version and enabled state. |

The existing explicit Off, unfiltered show, scoped show and local show cases ran with both files. Direct tests forced a rename error and a lost lock after parsing the target. Each compared the exact error and original file. The shared writer also received a new setting and adjacent edit made during lock acquisition.

### Negative controls

- In t1-red the RPC result table failed at `enabled` when the expectation deliberately said false for User Base on. The first full run then found a test setup error on the second terminal command. Reusing the open session fixed it.
- In t2-red the result table for missing Base failed at `enabled` when the expectation deliberately ignored Project Local on.
- In t3-red the signature check failed because the catalog omitted `inherit`. Each negative control exited 1. All corrected checks passed.

## Deviations from Plan

Pi suppresses successful notifications in print mode. The tests check its silent success and exact writes. The terminal checks the full text. There is no unresolved divergence. This plan changes tests and documentation only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All seven modified files and this summary exist. All three task commits are ancestors of the tested revision. The coverage classifier accepted all three deliverables with no errors.
