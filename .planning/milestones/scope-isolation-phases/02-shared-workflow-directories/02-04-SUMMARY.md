---
phase: 02-shared-workflow-directories
plan: 04
subsystem: plugin-install
tags: [workflows, scopes, directory-identity, refusal, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "the D-SI-02 row and the `workflow folder shared` reason (02-01); the Given that starts Pi at home with PI_CODING_AGENT_DIR unset (02-03)"
provides:
  - "directoryRelation(dirs, labels, identify?) and DirectoryRelation in platform/directory-identity.ts; dirs is a function"
  - "workflowDirsRelation(cwd, identify?) in persistence/workflow-dirs.ts"
  - "WorkflowPlacementRefusedError (abstract, reason) and WorkflowFolderSharedError { plugin, relation } in shared/errors.ts"
  - "assertWorkflowFolderFree(input, relate?) in orchestrators/workflow-claims.ts"
  - "InstallLedgerOptions.relateWorkflowDirs?"
affects: [02-05, 02-06, 02-07, 02-08, 02-09, 02-10, 02-11, 02-15, 02-16]

actuals:
  tokens: 10167
  tasks: 1
  commits: 1
plan_head_before: 7a30101c8e4d97e1008fec62d441e88844e43f32
plan_head_after: 07e75ee4824127d37952e0ef2291c998e6fbeee9

tech-stack:
  added: []
  patterns:
    - "A typed refusal carries its own row reason, and the messaging classifier reads `err.reason` from the abstract base"

key-files:
  created:
    - extensions/pi-claude-marketplace/persistence/workflow-dirs.ts
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - test/persistence/workflow-dirs.test.ts
    - test/orchestrators/workflow-claims.test.ts
  modified:
    - extensions/pi-claude-marketplace/platform/directory-identity.ts
    - extensions/pi-claude-marketplace/persistence/scope-roots.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - features/workflow/shared-folder.feature

key-decisions:
  - "directoryRelation takes its two folders as a function, so scopeRootsRelation still never throws when a folder path cannot be worked out"
  - "sameDirectory is private to platform/directory-identity.ts and answers a boolean, because no other production module uses it"

patterns-established:
  - "Folder relation: a persistence module names the two folders and their labels, and directoryRelation compares them"

requirements-completed: [WISO-01]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, a project install of a plugin with a workflow fails with {workflow folder shared}, names the way out, and changes no file of the project scope"
    requirement: WISO-01
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder.feature#A project install of a plugin with a workflow is refused at home"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#WISO-01: a project install of a plugin with a workflow is refused while the workflow folders are shared, and writes nothing"
        status: pass
    human_judgment: false
  - id: D2
    description: "Folder identity decides: shared at home with the variable unset before either folder exists, distinct with the variable set to the default agent folder, and refused when it cannot be told"
    requirement: WISO-01
    verification:
      - kind: unit
        ref: "test/persistence/workflow-dirs.test.ts"
        status: pass
      - kind: unit
        ref: "test/platform/directory-identity.test.ts#directoryRelation"
        status: pass
      - kind: unit
        ref: "test/orchestrators/workflow-claims.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "scopeRootsRelation answers as before, over the shared comparison"
    requirement: WISO-01
    verification:
      - kind: unit
        ref: "test/persistence/scope-roots.test.ts"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/scope-roots.feature"
        status: pass
    human_judgment: false
  - id: D4
    description: "The refusal text names the plugin and the way out, with no path from the root and no PI_CODING_AGENT_DIR"
    requirement: WISO-01
    verification:
      - kind: unit
        ref: "test/shared/errors.test.ts#WorkflowFolderSharedError"
        status: pass
    human_judgment: false

duration: 28min
completed: 2026-12-18
status: complete
---

# Phase 2 Plan 04: Refuse a project workflow in the user's workflow folder Summary

**With Pi at home and `PI_CODING_AGENT_DIR` unset, `install <plugin> --scope project` of a plugin with workflows now fails with `{workflow folder shared}` before the first write. Folder identity decides, through one comparison that the scope-roots check also uses.**

## Performance

- **Duration:** 28min, including the full `npm run check`
- **Started:** 2026-12-19T03:49:03Z
- **Completed:** 2026-12-19T04:17:19Z
- **Tasks:** 1
- **Files modified:** 15 (4 created)

## Accomplishments

- `runInstallLedgerBody` calls `assertWorkflowFolderFree` right after the cross-plugin name check. The caller holds the scope's state lock there, and no bridge has written yet, so a refusal leaves no file, staged copy, or record.
- `workflowDirsRelation` compares the two saved workflow folders by identity. `scopeRootsRelation` and it both call `directoryRelation`, so the comparison exists once.
- The gate asks nothing for the user scope or for a plugin with no workflows. Both still install at home.
- The refusal reads: `demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder.`

## Task Commits

1. **Task 1: refuse the project install at home** - `07e75ee4` (feat; RED and GREEN in one commit)

## Failing without the change

Scenario: `A project install of a plugin with a workflow is refused at home` (`features/workflow/shared-folder.feature`), adapter profile. It ran in its final form with the five changed source files put back to `7a30101c`.

- Exit code 1; 2 scenarios, 1 passed and 1 failed; 27 steps, 22 passed, 1 failed, 4 skipped.
- Failing step: `Then the command reports these results:`. The install succeeded: the result was `cascade | warning | true | A plugin operation needs attention.`, and the table expected `cascade | error | false | A plugin operation has failed.`
- After the change, 2 scenarios and 27 steps pass.
- Control that passes before and after: `A user install at home saves its workflow in the saved workflows directory of the home project`.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| `export async function directoryRelation` (== 1) | PASS (1) |
| `function relationOf` in `scope-roots.ts` (== 0) | PASS (0) |
| `class WorkflowFolderSharedError` (== 1) | PASS (1) |
| `assertWorkflowFolderFree` in `install-outcome.ts` (>= 1) | PASS (2) |
| `WorkflowPlacementRefusedError` in `install.messaging.ts` (>= 1) | PASS (2) |
| `PI_CODING_AGENT_DIR` in `errors.test.ts` (>= 1) | PASS (2) |
| `workflow-dirs.ts` and `workflow-claims.ts` exist (== 2) | PASS (2) |
| the scenario title (== 1) | PASS (1) |

The plan's verify command exited 0: 447 unit tests, all seven pairs at 100% direct coverage, and the feature file.

## Full gate

`npm run check` exit code **0** on HEAD `07e75ee4824127d37952e0ef2291c998e6fbeee9`, with a clean tree, on Node v26.15.1. Cucumber: adapter 2713 scenarios passed, builtin 249 passed. The commit that adds this SUMMARY changes only planning files.

## Fallow markers

None.

## Decisions Made

- `directoryRelation` takes `dirs` as a function and not as an object. See deviation 1.
- `sameDirectory` is private and answers a boolean. See deviation 2.
- The commit type is `feat(install)`, as `.agents/skills/committing/SKILL.md` allows no phase or plan number in a message.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned `dirs` object would let `scopeRootsRelation` throw**
- **Found during:** Task 1
- **Issue:** `scopeRootsRelation` promises never to throw. Its `try` also covered `locationsFor` and `path.resolve`, which fail when the home folder cannot be read, or when `PI_CODING_AGENT_DIR` is relative and the working folder was deleted. With an object argument, the caller runs both before `directoryRelation`'s `try`, so they would throw.
- **Fix:** `dirs` is `() => ({ user, project })`, called inside the `try`. A new case in each of the three test files pins the `uncertain` answer. The existing scope-roots cases are unchanged.
- **Files modified:** platform/directory-identity.ts, persistence/scope-roots.ts, persistence/workflow-dirs.ts, and their tests
- **Commit:** 07e75ee4

**2. [Rule 3 - Blocking] `sameDirectory` became an unused export**
- **Found during:** Task 1, when `npm run fallow` failed
- **Issue:** `scope-roots.ts` was its only production importer, and the comparison moved into the module that declares it.
- **Fix:** The function lost its `export` keyword, as the plan's rule on exports asks. `directoryRelation` handles an uncertain side first, so `sameDirectory` takes only told identities and answers a boolean. Every row of its test table moved to the `directoryRelation` cases: `same` reads as shared, `different` as distinct, and `unknown` as uncertain with its label. One row is new, a missing folder beside an existing one.
- **Follow-up:** `.planning/codebase/ARCHITECTURE.md` still describes `sameDirectory` with its three answers. 02-16 updates the codebase maps.
- **Files modified:** platform/directory-identity.ts, test/platform/directory-identity.test.ts
- **Commit:** 07e75ee4

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking). **Impact:** later plans call `workflowDirsRelation` and `scopeRootsRelation`, whose signatures are as planned.

## Issues Encountered

None.

## Known Stubs

None. `WorkflowPlacementRefusedError.reason` also admits `workflow name taken` and `unreadable`, as planned; 02-07 and 02-08 add the errors that use them.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-06, T-02-07, and T-02-08 are mitigated as planned, with the tests listed above. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-05. Until 02-05 and 02-06 land, a project update, reinstall, or enable at home goes through other gates: enable already meets this one in the ledger, but `previewInstall` and the update path do not check the folder yet, and the enable and apply rows do not read the new reason. WISO-01 stays open in REQUIREMENTS.md until the other plans that declare it finish.

## Self-Check: PASSED

- FOUND: the four created files
- FOUND: 07e75ee4 (ancestor of HEAD)
- All eight acceptance criteria hold.
