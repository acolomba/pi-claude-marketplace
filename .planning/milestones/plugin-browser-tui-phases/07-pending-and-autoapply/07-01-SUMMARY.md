---
phase: 07-pending-and-autoapply
plan: "01"
subsystem: autoapply
tags: [autoapply, configuration, scope-lock, cucumber]
requires:
  - phase: 06.1
    provides: Shared locked configuration writer for Configure
provides:
  - Typed Inherit with scope and generation refusals
  - Atomic removal of a single Autoapply setting
  - Effective status for both clear and no-op
affects: [07-02, 07-05, autoapply-matrix]
actuals:
  tokens: 98837
  tasks: 3
  commits: 5
  plan_head_before: 24b9a23a9ec6906ffe58575e82cecd8752963a34
  plan_head_after: aab9bfdb87dcf4df66adaf1419e4a4397b2dfd24
tech-stack:
  added: []
  patterns: [locked configuration snapshot, atomic saveConfig, autoapply-status]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - features/plugin/autoapply.feature
    - features/plugin/shared-scope-roots.feature
    - features/plugin/state-generation-refusal.feature
key-decisions:
  - Reuse the validated target from the four files loaded under the scope lock.
  - Omit set and the selected file's value for Inherit. Report the trusted effective source.
requirements-completed: [PBS-04]
coverage:
  - id: D1
    description: Inherit refuses unsafe scope roots and incompatible generations before dispatch.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/shared-scope-roots.feature and features/plugin/state-generation-refusal.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Clear preserves adjacent keys and skips absent files and keys.
    requirement: PBS-04
    verification:
      - kind: unit
        ref: test/orchestrators/reconcile/config-setting.test.ts and test/persistence/config-write-back.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Inherit returns the selected unset file and the effective Autoapply status.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/autoapply.feature
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 1: Clear an Autoapply setting

`/claude:plugin autoapply inherit` removes the selected key and shows the effective setting. A missing file or key stays untouched.

## Accomplishments

- The scope gate treats Inherit as a write, including when both flags precede the operand.
- The locked writer validates all four files and checks that the selected path belongs to the locked scope. The atomic patch preserves unknown fields and any existing schema version. It adds no schema version on clear.
- The handler reports one unset file without a boolean `set`. It recomputes the effective value and source using project trust. It requests no reload and runs no Apply.

## Task commits

| Task | Tests | Implementation |
| --- | --- | --- |
| 1. Scope gates | `336b56ab7` | `31d2d5b4b` |
| 2. Locked clear | `993c9a69f` | `f096a04fc` |
| 3. Typed command | `993c9a69f` | `aab9bfdb8` |

The shared test commit covers the public file and command outcomes. The TypeScript pairs landed with their implementations because the hooks require each staged pair to pass. All five commits passed the repository hooks.

## Verification

The run used Node v26.15.1, `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. Local reports are under `.gsd/tdd-evidence/07-01/` in the isolated worktree. The cases below record the evidence that survives worktree removal. Spike 029 at `a0b0e3cbf` has no typed parser, Pi transport, persistent configuration or file locks. Only Pi can prove these effects.

### Red and green

Each named test ran with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern "<title>" <path>`. Each failed on its intended assertion with exit 1 and received `RED_EVIDENCE_OK`.

- `task1.json`, `test/edge/scope-roots-gate.test.ts`, "ISO-03: plugin autoapply inherit refuses once and does not run while the scope roots are shared". The gate warned and dispatched. In `t1-cucumber-red`, five shared-store cases failed at the command results table. The handler rejected the operand or the generation check ran first.
- `task2.json`, `test/orchestrators/reconcile/config-setting.test.ts`, "allows a clear when the missing base file protects a recorded marketplace". The writer returned `base-config-missing` for a clear that needed no file. The persistence tests also caught the attempt to save a string as a boolean.
- `task3.json`, `test/edge/handlers/plugin/autoapply.test.ts`, "inherit clears the project local file when both flags come first". The handler reported an unknown argument. In `t3-cucumber-red`, all nine Inherit cases failed at the result fields, while four reads passed.

`npm run test:coverage:direct -- <path>` passed with 100% lines, functions and branches for the five changed pairs and the Configure caller in `test/orchestrators/plugin/option-save.test.ts`. Reports `t1-green`, `t1-tracer`, `t2-green` and `t3-green` record exit 0. The guard selection passed twice, including 10 cases on committed `31d2d5b4b`. The typed selection passed 13 cases.

### Registered command cases

The paths below are relative to `features/plugin/`. The results table checks all fields. The file assertions compare the selected file, its sibling, the other scope and both installation records where present.

| Feature and title | Examples | Expected effect and proof |
| --- | --- | --- |
| `shared-scope-roots.feature` and `state-generation-refusal.feature`, The command "<command>" refuses | `autoapply inherit`, `autoapply inherit --scope project --local`, `autoapply --local --scope project inherit` | Scope refusal on shared roots, generation refusal on distinct roots. Files unchanged and no absolute path. |
| `shared-scope-roots.feature`, The command "<command>" refuses a shared store of another generation | Reset, plain Inherit and flags first | Only the scope refusal appears. The shared files stay unchanged. |
| `autoapply.feature`, Inherit leaves the chosen file without an Autoapply key | Default and explicit User Base, User Local, Project Base and Project Local | Clear true or false, keep the unknown member, leave the sibling on and report it as the source. Swapping Base and Local failed all five result tables in `fault-wronglayer`. |
| `autoapply.feature`, Inherit does not create or replace an absent setting | Missing User Base, unrelated User Local key and missing Project Local | Default Off, no source and unchanged bytes or absence. Creating an empty file failed both missing-file comparisons in `fault-emptyfile`. The persistence pair also compared inode identity. |
| `autoapply.feature`, Inherit keeps a plugin installed when its base config is missing | Project Base after deleting both configuration files | Default Off, no file creation and unchanged project files including the install record. |

Both temporary faults were removed. The following focused runs passed on the inputs committed as `aab9bfdb8`. Run `npm run test:cucumber:profile -- --profile <profile> <paths>` with the listed files under `features/plugin/`.

| Profile | Files | Passed | Exit | Report |
| --- | --- | --- | --- | --- |
| adapter | autoapply.feature, missing-config.feature, configuration.feature, shared-scope-roots.feature, state-generation-refusal.feature | 165 | 0 | focused-adapter |
| adapter | reconcile.feature, pending.feature, apply.feature | 90 | 0 | reconcile |
| builtin | apply.feature | 5 | 0 | reconcile |

## Deviations from plan

The isolated checkout had no CodeGraph index. A caller search identified both locked writers and the registered command paths. The commit subjects follow the repository's required scopes. The wider scope-root component and workflow suites remain with phase verification. No unresolved divergence was found in this plan. Plan 07-02 owns usage and completion. The matrix and the remaining transport checks share PBS-04.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 13 changed files and the summary exist. All five task commits are ancestors of the code revision. The coverage classifier accepted all three deliverables without errors.
