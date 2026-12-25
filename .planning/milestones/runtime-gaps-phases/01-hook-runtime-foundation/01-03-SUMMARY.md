---
phase: 01-hook-runtime-foundation
plan: 03
subsystem: notify
status: complete
tags: [notify, closed-set, catalog, wire, hooks]
requires: []
provides:
  - "Reason `hook type mismatch`, the 83rd and last member of the closed set, with its wire entry and its command-private enrollment (HTYP-01, D-RG1-02)"
  - "Catalog state `success-with-hook-type-mismatch` (install row, severity info, /reload hint) with its fixture"
  - "Catalog state `available-with-hook-type-mismatch-note` (info block with two note lines) with its fixture"
affects: [01-04, 01-06, 01-07, 01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "A new Reason appends at the tail of the union, every enrollment list, the json-output list, and the generated wire schema, in one change (COMPAT-01)"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - schema/claude-plugin.schema.json
    - test/shared/notification-types.test.ts
    - test/shared/notification-wire.test.ts
    - test/shared/notify-reasons.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - test/architecture/notify-closed-set-locks.test.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-install.ts
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - docs/json-output.md
    - docs/output-catalog.md
key-decisions:
  - "`hook type mismatch` is a ContentReason and a command-private reason, not a FailureReason (D-RG1-02)"
  - "The info catalog state shows an available plugin whose every hook is mismatched, so it has no `hooks:` line"
requirements-completed: [HTYP-01]
duration: 16 min
completed: 2026-12-14
estimate:
  tokens: 60000
  tasks: 2
actuals:
  tokens: 5700
  tasks: 2
  commits: 2
plan_head_before: 40b66eb6923055152bbe2f9cda9a261a502b9eff
plan_head_after: f8a45181e04fdc4666bc8d645418873387dceeda
coverage:
  - deliverable: "The reason enrolled in every closed list, the wire schema, and json-output"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/architecture/compat-01-no-expansion.test.ts#COMPAT-01: the reason vocabulary holds exactly its inherited members, in order"
        status: pass
      - kind: unit
        ref: "test/architecture/notify-closed-set-locks.test.ts#OUT-08: Reason is the closed 83-entry reason set"
        status: pass
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#D-RG1-02: accepts the hook type mismatch reason on an installed row"
        status: pass
      - kind: command
        ref: "npm run typecheck"
        status: pass
  - deliverable: "Catalog install state and info state, rendered byte for byte from their fixtures"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts#catalog contract matches every fixture module to its exact documented states"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-wire.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:unpaired"
        status: pass
---

# Phase 01 Plan 03: Hook type mismatch reason and catalog states Summary

The closed reason `{hook type mismatch}` is now the 83rd Reason, with its wire entry, its generated schema entry, and two pinned catalog states: the install row and the `info` note lines.

## Performance

- Duration: 16 min
- Started: 2026-12-14
- Tasks: 2
- Files modified: 16

## Accomplishments

- `hook type mismatch` is the last member of `Reason`, inside `ContentReason`, and a member of `CommandPrivateReason` (D-RG1-02). The wire map, `EXPECTED_REASONS` (compat-01 and `test/shared/notification-types.test.ts`), and `REASON_ENROLLMENT` hold it at the tail. The closed-set lock says 83.
- `docs/json-output.md` lists it last. `schema/claude-plugin.schema.json` was regenerated with `npm run schema:generate`.
- `docs/output-catalog.md` has `success-with-hook-type-mismatch`: `● helper v1.0.0 (installed) {hook type mismatch}`, severity info, with the `/reload` hint.
- `docs/output-catalog.md` has `available-with-hook-type-mismatch-note`: an available plugin with two `note:` lines, one with no matcher and one with the matcher `startup`, in the plan's fixed wording.
- Catalog counters: 348 states, 64,204 UTF-8 bytes; wire inventory 362; parser count 348.

## Task Commits

1. Task 1: the reason enrolled end to end, with the install catalog state - `28428f0b` (feat)
2. Task 2: the catalog state of the info note - `f8a45181` (docs)

## Verification

- Task 1 `<verify>`: the seven test modules, `npm run typecheck`, and the six grep counts. All pass.
- Task 2 `<verify>`: the catalog contract and wire tests and the three grep counts. All pass.
- Plan `<verification>`: compat-01, the closed-set lock, the catalog contract and wire tests, and `npm run typecheck`. All pass.
- `npm run test:unpaired` passes before the last commit. The pre-commit hook (`check:commit`) passed on both commits.
- The full `npm run check` was not run. The orchestrator runs it after the wave.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two more catalog counters**
- Found during: Task 1
- Issue: `test/architecture/catalog-uat/catalog-wire.test.ts` pins the presented count (360) and the emitted key count (346), and `test/architecture/catalog-uat/catalog-parser.test.ts` pins the parsed example count (346). The plan did not name these files.
- Fix: raised them with each new state, to 362, 348, and 348.
- Files modified: `test/architecture/catalog-uat/catalog-wire.test.ts`, `test/architecture/catalog-uat/catalog-parser.test.ts`
- Commits: `28428f0b`, `f8a45181`

**2. [Rule 3 - Blocking] The committed wire schema**
- Found during: Task 1 (`npm run test:unpaired`)
- Issue: `test/architecture/wire-schema.test.ts` compares `schema/claude-plugin.schema.json` with a fresh build, and the new Reason changes it.
- Fix: ran `npm run schema:generate` and committed the result.
- Files modified: `schema/claude-plugin.schema.json`
- Commit: `28428f0b`

**3. [Rule 2 - Missing test] Owner tests for the new member**
- Found during: Task 1
- Issue: the plan lists the three `test/shared/` owner tests but names no case.
- Fix: `test/shared/notification-wire.test.ts` checks that the wire schema accepts the reason on an installed row. `test/shared/notify-reasons.test.ts` checks that it is a `Reason` and not a `FailureReason`. `test/shared/notification-types.test.ts` gets the new member in its `EXPECTED_REASONS` copy, which the compiler forced.
- Commit: `28428f0b`

**Total deviations:** 3 auto-fixed (2 blocking, 1 missing test). **Impact:** no change of scope. Each file holds a count or a copy of the closed set that has to move with it.

## Known Stubs

None. No verb emits the reason or the note yet. 01-06, 01-07, and 01-08 add the carriers, as the plan's artifact table says.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The info state shows a plugin whose two hooks are both mismatched, so the block has a `skills:` line and no `hooks:` line. The other option was to add a runnable hook and a `hooks:` line. I chose this because 01-02 keeps a mismatched hook out of the staged hooks value, so a plugin with only mismatched hooks should list none. 01-08 must render this block byte for byte; if its `hooks:` line works out differently, 01-08 changes this state.
- The install fixture uses the `success-with-orphan-rewake` shape: both companions loaded, `dependencies: []`, so the brace holds only the new reason. The other option was to also show the reason beside a soft-dependency marker. The plan asked for one state, so I added one.
- The note paragraph in the catalog says the hook "is never staged". That matches 01-02's partition, which leaves the hook out of the staged value. The wording of the reason and of the note is the maintainer's to change (01-CONTEXT.md).

## Self-Check: PASSED

- FOUND: `docs/output-catalog.md` holds both catalog states
- FOUND: `28428f0b` and `f8a45181` are ancestors of HEAD
