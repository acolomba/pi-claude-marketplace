---
phase: 02-shared-workflow-directories
plan: 02
subsystem: notifications
tags: [notification-vocabulary, wire-schema, output-catalog, json-output, workflows]

requires:
  - phase: 02-shared-workflow-directories
    provides: "D-SI-02 decision row (02-01)"
provides:
  - "raw kind workflow-folder-shared (warning, no fixed origin, never an outcome) with fields relation (shared | uncertain) and plugins (plugin ids)"
  - "type WorkflowFolderSharedSurface in RawSurface"
  - "module-private WORKFLOW_FOLDER_WAY_OUT and workflowFolderSharedText in shared/notification-grammar.ts"
  - "helper notifyWorkflowFolderShared(ctx, run, relation, plugins) in shared/notification-dispatch.ts"
  - "catalog section ## workflow-folder-shared with WORKFLOW_FOLDER_FIXTURES"
  - ".fallowrc.json ignoreExports bridge for notifyWorkflowFolderShared (removed by 02-15)"
affects: [02-15, 02-16]

actuals:
  tokens: 11524
  tasks: 1
  commits: 1
plan_head_before: fd5f868220c5328fcfbe3afb2533d602aa1d4026
plan_head_after: 9769c073f63609f80676d5c29fafc5b99b65de43

tech-stack:
  added: []
  patterns:
    - "A raw kind that carries a relation routes through the existing `\"relation\" in surface` guard of formatRawSurface, whose private helper picks the text by kind"

key-files:
  created:
    - test/architecture/catalog-uat/fixtures/workflow-folder.ts
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - .fallowrc.json
    - test/shared/notification-types.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts
    - test/shared/notification-dispatch.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/catalog-parser.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/fixture-maps.ts
    - test/architecture/json-output-docs.test.ts
    - test/architecture/wire-schema.test.ts

key-decisions:
  - "workflow-folder-shared is not added to the two jq outcome lists of docs/json-output.md: those lists name command outcomes only, and the kind is never an outcome"
  - "The notifyWorkflowFolderShared bridge is an ignoreExports entry only, as in Phase 1; notification-dispatch.ts is not made an entry, because index.ts already reaches it and an entry would exempt all its exports"
  - "The catalog origin of the workflow-folder-shared section and of its raw sample is the load"

patterns-established: []

requirements-completed: [WISO-05]

coverage:
  - id: D1
    description: "workflow-folder-shared renders the exact shared and uncertain texts at warning severity, with no path and no PI_CODING_AGENT_DIR"
    requirement: WISO-05
    verification:
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#formatRawSurface renders workflow-folder-shared with its explicit severity"
        status: pass
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#formatRawSurface says it could not tell whether the folders are one in an uncertain workflow folder warning (WISO-05)"
        status: pass
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#WISO-05 / D-SI-02: the shared workflow folder warning names no path and not PI_CODING_AGENT_DIR"
        status: pass
    human_judgment: false
  - id: D2
    description: "notifyWorkflowFolderShared sends one non-outcome warning; the JSON wire carries kind, relation, and plugins and rejects a path or a third relation"
    requirement: WISO-05
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#WISO-05: notifyWorkflowFolderShared appends one load-origin entry in json"
        status: pass
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#WISO-05: accepts a load-origin workflow-folder-shared payload"
        status: pass
      - kind: other
        ref: "test/architecture/json-output-docs.test.ts#command-exit-status rejects workflow-folder-shared only without a command outcome"
        status: pass
    human_judgment: false
  - id: D3
    description: "Catalog section, wire schema, and json-output doc document the kind; contract tests pass with the new counts"
    requirement: WISO-05
    verification:
      - kind: other
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
      - kind: other
        ref: "test/architecture/wire-schema.test.ts#the committed schema has exactly 29 payload members"
        status: pass
    human_judgment: false
  - id: D4
    description: "The catalog and json-output prose do not imply the extension moved, copied, or deleted earlier workflows, and the number word reads twenty-nine"
    verification: []
    human_judgment: true
    rationale: "No test reads the prose paragraphs or the number words; a reader must judge them"

duration: 33min
completed: 2026-12-18
status: complete
---

# Phase 2 Plan 02: workflow-folder-shared warning kind Summary

**One path-free load warning, `workflow-folder-shared`, names the project plugins whose workflows sit in a shared workflow folder and tells the user to uninstall them at project scope and install them at user scope. It runs through types, severity, grammar, JSON, wire, schema, dispatch, the output catalog, and the JSON doc.**

## Performance

- **Duration:** 33 min (about 20 min of it the final `npm run check`)
- **Started:** 2026-12-19T02:44:41Z
- **Completed:** 2026-12-19T03:18Z
- **Tasks:** 1
- **Files modified:** 24 (1 created)

## Accomplishments

- `WorkflowFolderSharedSurface` (`kind`, `relation: ScopeRootsOverlap`, `plugins: readonly string[]`) joins `RawSurface` directly, with severity `warning` and a pass-through resolve arm.
- The module-private `workflowFolderSharedText` gives the two texts the plan requires, word for word. `scopeRootsSurfaceText` now picks the text by kind with a three-arm switch, so `formatRawSurface` gained no branch. `npm run fallow` (health included) and ESLint stay green.
- `notifyWorkflowFolderShared` sends a non-outcome entry. `isRawOutcome` lists the kind with the non-outcomes. The JSON arm carries `relation` and `plugins`.
- Wire member appended after `scope-roots-shared`, before `internal-error` (anyOf 27); schema regenerated; `docs/json-output.md` has the `#### workflow-folder-shared` section and reads "twenty-nine kind sections".
- `docs/output-catalog.md` has `## workflow-folder-shared` with `shared` and `uncertain` states, driven byte for byte by `WORKFLOW_FOLDER_FIXTURES`.

## Task Commits

1. **Task 1: the workflow-folder-shared warning kind, end to end** - `9769c073` (feat; RED and GREEN in one commit)

## TDD Gate Compliance

- RED: with the six notification sources and the schema reverted to HEAD and the new tests in place, the plan's eleven test files ran 816 tests, 14 failed. Among the failures were the grammar rows for both relations, the two no-path / no-variable tests, the JSON row, the resolve pass-through, the wire acceptance, `wire-schema` (member list and count 29), `json-output-docs` (schema kind coverage), and the catalog contract and catalog-wire modules, which failed to load the new fixture's helper.
- GREEN: 1207/1207 passed. `npm run typecheck` exit 0, `npm run fallow` exit 0, and direct coverage of all six notification sources exit 0.
- Without the `.fallowrc.json` entry, `fallow dead-code` reports `notifyWorkflowFolderShared` as an unused export (exit 1). This confirms that the bridge is needed.

## Catalog counts

| Value | Before | After |
|-------|--------|-------|
| `EXPECTED_MODULE_COUNT` | 26 | 27 |
| `EXPECTED_SECTION_COUNT` | 28 | 29 |
| `EXPECTED_STATE_COUNT` (and catalog-parser example count, JOUT-01 emitted keys) | 366 | 368 |
| `EXPECTED_UTF8_BYTES` | 69_634 | 70_176 |
| `PRESENTED.length` | 382 | 385 |
| catalog-parser section count | 28 | 29 |
| wire-schema members | 28 | 29 |

## Fallow markers

- `.fallowrc.json` `ignoreExports`: `extensions/pi-claude-marketplace/shared/notification-dispatch.ts` -> `notifyWorkflowFolderShared`. Plan **02-15** (the load warning) consumes the helper and removes this entry.
- No `fallow-ignore` source marker was added.

## Full gate

`npm run check` exit code **0** on HEAD `9769c073f63609f80676d5c29fafc5b99b65de43`, the final code tree. Cucumber: adapter 2711 scenarios passed, builtin 249 scenarios passed. The SUMMARY commit changes only planning files.

## Decisions Made

- The plan said to add the kind to "the raw kind lists (lines 39 and 89)" of `docs/json-output.md`. Those two lines are the jq **outcome** lists, and they name only command outcomes. `scope-roots-shared` is absent from them too. The kind is never an outcome, so it is not there. It went into the non-outcome list of `json-output-docs.test.ts`, which checks that a kind without an outcome is rejected.
- The bridge is an `ignoreExports` entry only. I did not make `notification-dispatch.ts` an `entry`, though the plan said to: `index.ts` already reaches the module, and an entry would exempt every export of it from the dead-code gate. Phase 1 bridged the same file the same way. The acceptance grep (`notifyWorkflowFolderShared` once in `.fallowrc.json`) holds.
- The wire `plugins` items are `Type.String({ minLength: 1 })`, and the array has no minimum. The load sends the warning only when there are plugins.
- The catalog fixtures use the ids `review@tools` and `triage@tools`. The section's origin is the load.
- No cucumber scenario: this plan adds no command behavior that a user can see. The kind's only sender, the load warning, lands in 02-15 with its scenario.

## Deviations from Plan

The two documented decisions above are the only departures from the plan text (outcome lists, entry). No code was auto-fixed.

**Total deviations:** 0 auto-fixed. **Impact:** none.

## Issues Encountered

- mdformat realigned the new `docs/json-output.md` field table on the first pre-commit run. The second run was clean.

## Known Stubs

None. `notifyWorkflowFolderShared` has no production caller yet by design (02-15).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-03 and T-02-04 are mitigated: the surface carries only a relation and plugin ids. The wire rejects a `path` field. Grammar tests assert that neither text holds `PI_CODING_AGENT_DIR` or a `/`-rooted path. T-02-05 is mitigated: the schema was regenerated in the same commit, and `wire-schema`, `json-output-docs`, and the catalog contract pass.

## Next Phase Readiness

Ready for 02-03. 02-15 consumes `notifyWorkflowFolderShared` and removes its `ignoreExports` entry.

## Self-Check: PASSED

- FOUND: test/architecture/catalog-uat/fixtures/workflow-folder.ts
- FOUND: 9769c073 (ancestor of HEAD)
- All seven acceptance criteria hold (each grep returns 1).
