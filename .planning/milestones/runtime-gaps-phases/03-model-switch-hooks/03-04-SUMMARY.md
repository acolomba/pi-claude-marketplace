---
phase: 03-model-switch-hooks
plan: 04
subsystem: notifications
tags: [notify, closed-reason-set, wire-schema, output-catalog, PostModelSwitch]

requires:
  - phase: 03-model-switch-hooks
    provides: "PostModelSwitch admission, delivery, and notices (03-01 to 03-03)"
provides:
  - "The reason `hook matcher mismatch` in `Reason`, the command-private reasons, the wire record, the closed-set locks (84), compat-01, the regenerated wire schema, and the json-output reason list (D-RG3-02)"
  - "Catalog state `success-with-hook-matcher-mismatch` (install row, severity info) and its fixture"
  - "Catalog state `available-with-hook-matcher-mismatch-note` (one `info` note per distinct matcher) and its fixture"
affects: [03-05, 03-06, 03-09]

actuals:
  tokens: 6033
  tasks: 2
  commits: 2
plan_head_before: 30a9554d8b957142a7b614eff61db887b5f73af3
plan_head_after: 638de13c020bac2b37871084ff971d308a1f19a0

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - test/shared/notification-types.test.ts
    - test/shared/notification-wire.test.ts
    - test/shared/notify-reasons.test.ts
    - test/architecture/notify-closed-set-locks.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-install.ts
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts

key-decisions:
  - "The `info` catalog state of D-RG3-02 shows the staged hook on the `hooks:` line with its matcher (`PostModelSwitch(opus)`), because the hook is staged; the `hook type mismatch` state shows a lenient event line instead, because that hook is never staged"

patterns-established: []

requirements-completed: [HEVT-02]

coverage:
  - id: D1
    description: "`hook matcher mismatch` is a member of the closed reason set on every surface that pins it, and the wire schema accepts it"
    requirement: "HEVT-02"
    verification:
      - kind: unit
        ref: "test/architecture/notify-closed-set-locks.test.ts#OUT-08: Reason is the closed 84-entry reason set"
        status: pass
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#D-RG3-02: accepts the hook matcher mismatch reason on an installed row"
        status: pass
      - kind: unit
        ref: "test/architecture/wire-schema.test.ts"
        status: pass
      - kind: unit
        ref: "test/architecture/compat-01-no-expansion.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The output catalog documents the install row and the `info` note of the never-match report, and each renders from its fixture"
    requirement: "HEVT-02"
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-wire.test.ts"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 4: The hook matcher mismatch reason Summary

**`hook matcher mismatch` joins the closed reason set right after `hook type mismatch`, reaches the wire schema and the JSON docs, and the output catalog documents its install row and its `info` note. No command emits it yet.**

## Performance

- **Duration:** about 30 min
- **Started:** about 2026-12-15T16:42Z
- **Completed:** 2026-12-15T17:14Z
- **Tasks:** 2
- **Files modified:** 16 (0 created, 16 modified)

## Accomplishments

- `Reason` (`notification-types.ts`), the wire record (`notification-wire.ts`), and `CommandPrivateReason` (`notify-reasons.ts`) hold `"hook matcher mismatch"` after `"hook type mismatch"`, each with a D-RG3-02 comment.
- `EXPECTED_REASONS` lists the token, so the exact-type check of `Reason` holds. `notify-reasons.test.ts` has the `satisfies Reason` case and the `@ts-expect-error ... FailureReason` case. `notification-wire.test.ts` has a case that a row with the reason validates.
- The closed-set locks enroll the token and count 84 reasons. compat-01 lists it after `hook type mismatch`.
- `npm run schema:generate` wrote the token into the four reason enums of `schema/claude-plugin.schema.json`. `docs/json-output.md` lists it last in the `Reason` list.
- Catalog state `success-with-hook-matcher-mismatch`: `● helper v1.0.0 (installed) {hook matcher mismatch}` at severity info, after the hook type mismatch state, with its fixture in `fixtures/plugin-install.ts`.
- Catalog state `available-with-hook-matcher-mismatch-note`: an available plugin `model-watch` whose hooks line reads `PostModelSwitch(opus)` and whose one note reads `hook on PostModelSwitch (matcher "opus") matches no Claude Code model name: it runs only for a model that Claude Code has no name for`, with its fixture in `fixtures/plugin-info.ts`.
- Catalog counters: 352 to 354 states, 65,539 to 65,929 UTF-8 bytes (65,642 after Task 1), 366 to 368 presented sources, and 352 to 354 distinct emitted keys.

## Task Commits

1. **Task 1: The reason joins the closed set, and the install catalog state renders it** - `9868cef9` (feat)
2. **Task 2: The info catalog state documents one note per never-matching matcher** - `638de13c` (docs)

## Verification

- Task 1 `<verify>` chain, as written in the plan: exit 0 on `9868cef9`. It ran the 12 test modules (440 pass), direct coverage of `notification-wire` and `notify-reasons`, and every grep check. The tracer gate ran the chain again after the commit: exit 0. On HEAD the chain fails only because Task 2 moved the catalog counters from 353 to 354 and 367 to 368. With those two values moved, the chain passes on HEAD.
- Task 2 `<verify>` chain, as written: exit 0 (86 pass).
- Plan `<verification>`: the locks, wire-schema, and catalog-contract tests pass, and `npm run check:static` passes on HEAD (fallow included).
- Also run: `closed-set-enrollment`, `notify-grammar-invariant`, and `notify-stamp-coverage` (41 pass), `npm run typecheck`, and `npx fallow dupes` (exit 0) before each commit.
- Both commits ran the pre-commit hook, and `npm run check:commit` passed. No gate failed because nothing emits the reason yet.
- Scenarios: this plan changes nothing a user can see, so it has no scenario and no red run. The catalog contract tests are its proof, as the plan says.

## Places that name `hook type mismatch` and are outside this plan

A grep of `hook type mismatch` and `hook-type-mismatch` over `extensions/`, `test/`, `features/`, `schema/`, and `docs/` finds these places, which this plan does not change:

- `docs/hooks-compatibility.md` (lines 381, 385, 663): the handler-type rows and the list of rows that carry the reason. Belongs to 03-09, which lists the file. 03-09 should also list the rows that carry `{hook matcher mismatch}`.
- `docs/output-catalog.md` line 4428 (the apply dependency-install paragraph names `{orphan rewake}` and `{hook type mismatch}` on each member row). Belongs to 03-06, which adds the signal to apply and the cascade. 03-06 does not list `docs/output-catalog.md`, so it may miss this paragraph.
- Production code: `orchestrators/plugin/{install-flow-ledger,shared}.ts` belong to 03-05. `orchestrators/plugin/{enable-disable,install-cascade.messaging,update-row}.ts` and `orchestrators/reconcile/{apply,apply-outcomes,notify}.ts` belong to 03-06.
- Unit tests under `test/orchestrators/`: `install-flow-ledger`, `install-flow-dependency-ledger`, `shared`, and `info` belong to 03-05. `import/execute`, `enable-disable`, `install-cascade.messaging`, `update-row`, `reconcile/apply`, and `reconcile/notify` belong to 03-06. `install-flow-dependency-ledger.test.ts` is in neither plan's file list.
- Scenarios: `features/hook/handler-types.feature` is the type-mismatch feature. The matcher-mismatch scenarios go in `features/hook/model-switch.feature` (03-05). `features/plugin/{apply,enable,import,install-dependencies,update}.feature` belong to 03-06.

## Deviations from Plan

None - plan executed exactly as written.

**Total deviations:** 0. **Impact:** none.

## Questionable decisions

1. **The `hooks:` line of the info state.** The plan copies the type-mismatch state, whose hooks line is a lenient event line (`SessionStart`), because a type-mismatched hook is never staged. A matcher-mismatched hook is staged, so I wrote the line that `info` builds for a staged group: `PostModelSwitch(opus)`. 03-05's `info` scenario must match this. The other option was to copy the lenient event line, which would not match what `info` shows for a staged hook.
2. **The info state's plugin has no skill.** I left out the `skills:` line so that the state shows only the hook. The other option was to copy `skills: greet` from the state above.
3. **The wire test case is a second copy of the type-mismatch case,** not a loop over both reasons. `fallow dupes` reports no clone for it. The other option was to fold both reasons into one table-driven case.

## Known Stubs

None. The reason has no producer yet. 03-05 adds it with its scenarios, as the plan's threat model (T-03-15) accepts.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 16 modified files exist, and `git diff --stat 30a9554d..638de13c` lists them.
- Commits `9868cef9` and `638de13c` are ancestors of HEAD.
