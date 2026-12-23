---
phase: 02-shared-workflow-directories
plan: 16
subsystem: docs
tags: [workflows, scopes, cucumber, readme, docs]

requires:
  - phase: 02-shared-workflow-directories
    provides: "The refusals, ownership rules, kept files, load warning, and info note of 02-01 to 02-15"
provides:
  - "Scenarios that read the workflow engine's own command list in a second project and in the home folder"
  - "A README passage in both languages about a shared workflow folder"
  - "The D-SI-02 row, the workflow, output, and JSON docs, and the codebase maps, checked against the shipped code"
affects: [phase-2-verification]

actuals:
  tokens: 48811
  tasks: 3
  commits: 4
plan_head_before: ac4f3110ae92b7f1828637d30d576907c8f4087b
plan_head_after: 8e667a6147273f05a818b1a4bace21c3b6ad73ec

tech-stack:
  added: []
  patterns:
    - "A scenario that expects no workflow command also installs a user-scope plugin with one, so the listing proves that the engine loaded"

key-files:
  created: []
  modified:
    - features/workflow/shared-folder.feature
    - features/workflow/storage.feature
    - features/step_definitions/scope-state.steps.ts
    - features/step_definitions/workflow/storage.steps.ts
    - features/support/world.ts
    - README.md
    - README.es.md
    - .planning/PROJECT.md
    - docs/workflows-compatibility.md
    - docs/output-catalog.md
    - docs/json-output.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md

key-decisions:
  - "The docs state that an update whose new workflow name is taken is refused after its other components were replaced, and promise no change to that (D-SI-02)"
  - "The docs name only a user-scope install or a start from the project's own folder as the way out of a shared workflow folder (D-SI-02)"

patterns-established:
  - "A profile Pi can start in the home folder, the project folder, or a second project folder with its companions"

requirements-completed: [WISO-01, WISO-02, WISO-03, WISO-04, WISO-05, WISO-06]

coverage:
  - id: D1
    description: "A workflow that a project placed from home shows in another project, and a refused install shows nothing there"
    requirement: WISO-01
    verification:
      - kind: e2e
        ref: "features/workflow/shared-folder.feature#A refused project install at home shows nothing in another project"
        status: pass
      - kind: e2e
        ref: "features/workflow/shared-folder.feature#A project workflow placed from home shows in another project"
        status: pass
    human_judgment: false
  - id: D2
    description: "With distinct workflow folders, each scope keeps its own copy and the engine offers the project's first"
    requirement: WISO-06
    verification:
      - kind: e2e
        ref: "features/workflow/storage.feature#Each scope keeps its own copy when the workflow folders are distinct"
        status: pass
    human_judgment: false
  - id: D3
    description: "Both READMEs and the workflow doc say how to recognize and fix a shared workflow folder"
    requirement: WISO-05
    verification:
      - kind: other
        ref: "grep of both READMEs, and the pre-commit Markdown checks"
        status: pass
    human_judgment: true
    rationale: "Whether the passage is clear, and whether the Spanish copy is faithful, needs a reader"
  - id: D4
    description: "The output and JSON docs match the shipped rows"
    verification:
      - kind: unit
        ref: "test/architecture/json-output-docs.test.ts, test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
    human_judgment: false

duration: 42min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 16: Engine view from another project, and the docs of a shared workflow folder Summary

**Scenarios now read the workflow engine's own command list in a second project: a refused install at home shows nothing there. The READMEs, the docs, the D-SI-02 row, and the codebase maps describe what shipped.**

## Performance

- **Duration:** about 42min, including one full run of `npm run check` (20 min)
- **Started:** 2026-12-19T13:51:04Z
- **Tasks:** 3
- **Files:** 14 modified

## Task Commits

1. **Task 1: discovery from a second project (tracer)** - `1287837d` (test)
2. **Task 2: the README passage in both languages** - `654ebd31` (docs)
3. **Task 2: the D-SI-02 row** - `fd45d177` (docs)
4. **Task 3: the docs and codebase maps** - `8e667a61` (docs)

After Task 1's commit, its cucumber command ran again and passed before Task 2 started. The type check and `check:features` of the same verify command ran before the commit and again in its hook, on the same files. I did not run them a third time.

## Failing without the change

Task 1 changes no production code. To see the new scenarios fail, I skipped both `assertWorkflowFolderFree` calls in `install-outcome.ts` in a local edit, and then undid it.

| Scenario | Result with the folder check skipped |
|---|---|
| "A refused project install at home shows nothing in another project" | **Fails** at the setup step `Given the user has run "/claude:plugin install demo@fixtures --scope project", which failed`, because the install succeeded with a warning |
| The same scenario, with that step changed to accept the warning | **Fails** at `Then pi offers these workflow commands:`. The second project also lists `/demo:hello` |
| "A project workflow placed from home shows in another project" | **Passes** before and after, as planned. It shows the problem that the load warning reports |
| "Each scope keeps its own copy when the workflow folders are distinct" | **Passes** before and after, as planned. It is the control, and it was not run with the check skipped |

The documentation tasks have no failing test.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| The refused-install scenario title (== 1) | PASS (1) |
| The distinct-folder scenario title (== 1) | PASS (1) |
| `a second project folder` in `world.ts` (>= 1) | PASS (3) |
| `.pi/workflows` in `README.md` (>= 1) | PASS (1) |
| `.pi/workflows` in `README.es.md` (>= 1) | PASS (1) |
| `D-SI-02` in `docs/workflows-compatibility.md` (>= 1) | PASS (1) |
| `workflow-dirs` in `ARCHITECTURE.md` (>= 1) | PASS (2) |
| `workflow-claims` in `STRUCTURE.md` (>= 1) | PASS (1) |
| `shared-folder` in `TESTING.md` (>= 1) | PASS (1) |

The verify commands of Tasks 2 and 3 exited with 0. No commit of this phase touches `CHANGELOG.md`.

## Full gate

`npm run check` ran once on HEAD `8e667a6147273f05a818b1a4bace21c3b6ad73ec` with a clean tree, on Node v26.15.1, from 14:11:15Z to 14:31:24Z. Exit code **0**. Cucumber: adapter 2751 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Doc statements corrected

**The D-SI-02 row in `.planning/PROJECT.md`**

- It said that the folders are compared once per command and again just before the first workflow write. Each check compares them again: an install or enable under the lock, before any component is written, and an update or reinstall before it prepares files and again under the lock.
- It said that every placement on a taken name is refused whole. An update finds a taken new name only after it replaced the plugin's other components.
- It said that a rollback removes a file only while it is the same file. That holds for a failed workflow commit that used hard links. After a rename, or when a later install phase fails, files go by name.
- It did not say which operations `{unreadable}` refuses, that a removal then shows `{workflow kept}`, or that no later command may remove such a file.
- It said that no check applies with distinct folders. A taken name in the same folder is still refused.
- It now also says that `apply` handles the other plugins, that the warning names enabled plugins once for each load, and that a pi-subagents child sends none.

The two constraint lines already match, so `AGENTS.md` did not change.

**`docs/output-catalog.md`**

- `{workflow kept}` also shows when the other scope's records cannot be read (three passages). `apply` and reset rows carry it too.
- `{workflow folder shared}` and `{workflow name taken}` also show on import, marketplace update, and reset rows. The `(failed)` row now names `{unreadable}` as well.
- Two sentences were wrong: that `apply`'s `(uninstalled)` rows hide their reasons, and that a `disable` row is bare.
- It now describes the `info` note and the conditions of the load warning.

**`docs/json-output.md`**: the conditions of the load warning, and that `plugins` holds enabled plugins.

**`docs/workflows-compatibility.md`**: the new section on a shared workflow folder, and a taken name, whose row names the workflow and its holder and no path. The bridge links or renames a file into place; the doc named only the rename.

**Codebase maps**: `ARCHITECTURE.md` described `sameDirectory` with three answers. It now describes `directoryRelation`, and how the check treats a folder that another process makes meanwhile. The maps also gained the new modules, gates, features, harness flag, and race test.

## Decisions Made

- **The scenarios read the engine's list through a Pi with companions.** The steps that start Pi at home or in a second project take the companion's name.
- **The refused-install scenario also installs a user-scope plugin, `greet`.** Its command is the only one listed, which proves that the engine loaded. An empty list alone would not.
- **The engine lists one row for each name.** So "project copy first" shows as the project's description, and the user's copy shows after the project uninstall.
- **The Background of `storage.feature` starts no Pi now.** A scenario can start only one Pi with companions, so each of the two older scenarios starts its own.
- **The README does not say that an earlier version placed the workflows,** because the readme skill allows no account of earlier releases. It says "if that folder already holds project workflows". The workflow doc has the history.
- **The `PI_CODING_AGENT_DIR` variable appears in the new workflow doc section only as a condition,** never as a fix. The README passage does not name it.
- **The analysis dates of the maps stay,** because this was not a new analysis of the code.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A sentence in TESTING.md broke an architecture test**
- **Found during:** Task 3, at the commit hook
- **Issue:** I added the race test to the rules for integration tests. Those rules must read the same in `TESTING.md` and in two skills.
- **Fix:** The sentence moved to the bullet about the shared folder scenarios.
- **Commit:** 8e667a61

**Total deviations:** 1 auto-fixed. **Impact:** none.

## Known limits

- An update whose new workflow name is taken is refused after the plugin's skills, commands, agents, hooks, and MCP servers were replaced. The docs say so.
- A file that a removal kept because the other scope's records could not be read may have no owner left. The user must delete it.
- Nobody but me has read the Spanish passage.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-39 is mitigated: the docs name only the two ways out above and never advise a change of `PI_CODING_AGENT_DIR` for a shared workflow folder. T-02-40 is mitigated: the new text has no absolute path and no personal detail. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

All 16 plans are done. The phase is ready for verification, and this plan does not mark it complete.

## Self-Check: PASSED

- FOUND: the 14 modified files
- FOUND: 1287837d, 654ebd31, fd45d177, and 8e667a61 (ancestors of HEAD)
- All nine acceptance criteria hold.
