---
phase: 02-shared-workflow-directories
plan: 15
subsystem: orchestrators
tags: [workflows, scopes, load, info, notifications]

requires:
  - phase: 02-shared-workflow-directories
    provides: "workflowDirsRelation (02-01, corrected in 02-14), notifyWorkflowFolderShared (02-02), otherScopeWorkflowClaims"
provides:
  - "One load warning that names the project plugins whose workflows are, or may be, in the user's workflow folder"
  - "An info note on each such project plugin, with the fix"
  - "otherScopePlacingPlugins: the enabled plugins of the other scope that have workflows"
  - "A cucumber step that restarts Pi at home in a project the user marked \"do not trust\""
affects: [02-16]

actuals:
  tokens: 20753
  tasks: 2
  commits: 2
plan_head_before: bfe3b7d4725b0b754c3bfe0542dacadb466c2587
plan_head_after: 191f78c2e170141b84878d88249fd4274aeae525

tech-stack:
  added: []
  patterns:
    - "The load takes the relation of the workflow folders as a required option, as it takes the relation of the scope roots"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/orchestrators/workflow-claims.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - .fallowrc.json
    - features/workflow/shared-folder.feature
    - features/workflow/shared-folder-ownership.feature
    - features/step_definitions/scope-state.steps.ts
    - features/support/world.ts
    - features/lib/result-rows.ts
    - test/index.test.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/orchestrators/workflow-claims.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/integration/workflow-kind-inversion.test.ts

key-decisions:
  - "The load sends the workflow folder warning after the generation warnings and before autoapply, so it names the plugins that were there when the load started (WISO-05)"
  - "An autoapply load that itself places the first project workflow warns at the next load (WISO-05)"

patterns-established:
  - "A payload field that shares the name of a row array but holds plain ids is an envelope field in the cucumber results table"

requirements-completed: [WISO-05]

coverage:
  - id: D1
    description: "A load at home warns once, names the project plugins with workflows in the shared folder, and changes no file"
    requirement: WISO-05
    verification:
      - kind: e2e
        ref: "features/workflow/shared-folder.feature#A load at home warns about project workflows in the user folder"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/load.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "No warning in a project Pi does not trust, although the load runs"
    requirement: WISO-05
    verification:
      - kind: e2e
        ref: "features/workflow/shared-folder.feature#No warning when pi does not trust the project"
        status: pass
    human_judgment: false
  - id: D3
    description: "A folder check that throws counts as uncertain, and the load still completes"
    requirement: WISO-05
    verification:
      - kind: unit
        ref: "test/index.test.ts#WISO-05 / NFR-2: a working-folder read that the workflow folder check cannot make reads as uncertain, so the load warns and still answers"
        status: pass
    human_judgment: false
  - id: D4
    description: "Info of an enabled project plugin with workflows names the shared folder and the fix"
    requirement: WISO-05
    verification:
      - kind: e2e
        ref: "features/workflow/shared-folder.feature#Info of a project plugin at home names the shared workflow folder"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts"
        status: pass
    human_judgment: false

duration: 52min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 15: Show a shared workflow folder that already has project workflows Summary

**A load now warns once when project plugins keep workflows in a folder that is, or may be, the user's workflow folder. `info` shows the same problem and its fix on each such plugin.**

## Performance

- **Duration:** about 52min, including one full run of `npm run check` (17 min)
- **Started:** 2026-12-19T13:00:46Z
- **Tasks:** 2
- **Files:** 15 modified

## Accomplishments

- When Pi starts in the home folder with `PI_CODING_AGENT_DIR` unset, the load sends one `workflow-folder-shared` warning. It names every enabled project plugin that has workflows.
- The load sends nothing when Pi does not trust the project, in a pi-subagents child, while the two scopes share one store, when it skips the project scope for its generation, and when it cannot read the project's records.
- `/claude:plugin info` adds a note to an enabled project plugin with workflows. It compares the folders for no other record.
- Both only read. Neither moves or deletes a workflow that is already there.

## Task Commits

1. **Task 1: the load warning (tracer)** - `e7ce0e20` (feat)
2. **Task 2: the info note** - `191f78c2` (feat)

Task 1's whole verify command ran again after its commit and passed before Task 2 started.

## Failing without the change

Each test ran on the old code before the code it proves was written.

| Test | Result on the old code |
|---|---|
| Scenario "A load at home warns about project workflows in the user folder" | **Fails** at `Then the session reports these results:`. The session reported no result |
| Scenario "No warning when pi does not trust the project" | **Passes** before and after, as planned. It is the control |
| Scenario "Info of a project plugin at home names the shared workflow folder" | **Fails** at `Then the result has these fields:`. Only the `plugin notes` field was missing |
| `workflow-claims.test.ts` | **Fails** to load: no export named `otherScopePlacingPlugins` |
| `load.test.ts` | 7 of 56 fail. The 5 cases that expect silence because a condition is not met pass before and after |
| `index.test.ts` | 12 of 61 fail. One is the new case. The other 11 count reads of the working folder, and the new check adds one read |
| `info.test.ts` | 4 of 306 fail. The 4 cases that expect no note pass before and after |

The control proves that the load ran. The catalog offers a newer version, so the untrusted load must report `Reconcile pending` with one update. The session must also offer no skills, which shows that Pi did not trust the project.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| `notifyWorkflowFolderShared` in `load.ts` (>= 1) | PASS (2) |
| `loadWorkflowDirs` in `index.ts` (>= 2) | PASS (2) |
| `workflowDirs` in `workflow-kind-inversion.test.ts` (>= 1) | PASS (1) |
| `export async function otherScopePlacingPlugins` (== 1) | PASS (1) |
| The load warning scenario title (== 1) | PASS (1) |
| `workflowDirsRelation` in `info.ts` (>= 1) | PASS (7) |
| `workflows show in every project` in `info.ts` (>= 1) | PASS (1) |
| The info scenario title (== 1) | PASS (1) |

## Full gate

`npm run check` ran once on HEAD `191f78c2e170141b84878d88249fd4274aeae525` with a clean tree, on Node v26.15.1, from 13:32:04Z to 13:48:44Z. Exit code **0**. Cucumber: adapter 2748 scenarios passed, builtin 249 passed. No failure and no rerun. Other work was running on the machine at the same time. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

The exemption for `notifyWorkflowFolderShared` in `.fallowrc.json` is gone, because the load now calls it. It was the only `ignoreExports` entry, so the whole key is gone. No new marker.

## Decisions Made

- **The warning comes before autoapply.** It names the plugins that were there when the load started. An autoapply load that places the first project workflow itself therefore warns at the next load. At home that placement is refused anyway (WISO-01).
- **The untrusted restart saves `false` in Pi's trust store.** That is what Pi's "Do not trust" option saves. The other way needs a settings file in the home folder and starts every extension twice.
- **The info note follows the note about unset options,** because both come from the installation record.
- **The info note also shows for a plugin that the marketplace no longer lists.** Its workflows are still in the folder.
- **The warning's `plugins` field is one table cell in the cucumber results.** It holds plain ids, not plugin rows.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The cucumber results table took the warning's plugin ids for rows**
- **Found during:** Task 1
- **Issue:** `features/lib/result-rows.ts` treats every `plugins` field as a list of rows, so no scenario could state this one.
- **Fix:** For this one kind, the field is part of the results table.
- **Files modified:** `features/lib/result-rows.ts`, which is not in the plan's file list
- **Commit:** e7ce0e20

**2. [Rule 3 - Blocking] Sixteen existing scenarios now see the warning**
- **Found during:** Task 1
- **Issue:** They restart Pi at home with an enabled project record that has workflows, so the new warning is right there. They expected no result, or only the pending block.
- **Fix:** Each one now states the warning row. What they prove after the restart is unchanged.
- **Files modified:** `shared-folder.feature` (2 scenarios) and `shared-folder-ownership.feature` (14 scenarios). The second file is not in the plan's file list
- **Commit:** e7ce0e20

**Total deviations:** 2 auto-fixed. **Impact:** tests only.

## Issues Encountered

- **The root check ran late.** The project root guard must run before the first edit. I made the first test and harness edits before I ran it. It then passed, with the right root, branch, and base, and it ran before every commit.
- **Three commit attempts failed in the hooks** and left no commit. Task 1 had two lint errors. Task 2 read `enabled` directly where the project has `isRecordedButDisabled`, and then had a title two characters too long. Each was fixed and committed again as a new commit.

## Known limits

- The session results in cucumber hold the warning's fields, not its text. Unit tests prove the full text for both the shared and the uncertain relation.
- The uncertain relation has unit cases only, for the load and for `info`.
- `docs/output-catalog.md` does not describe the new info note yet. The plan leaves the docs to 02-16.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-36 is mitigated: the warning goes out only in a trusted project with two separate scope roots, and it names plugin ids and no path. T-02-37 is mitigated: a folder check that throws counts as uncertain, and a refused warning is written to the debug log while the load goes on. T-02-38 is mitigated: the load and `info` only read, and both scenarios check that the project's files stay the same. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-16, which also has to add the info note to the docs. WISO-05 stays open in REQUIREMENTS.md until 02-16, which also declares it, finishes.

## Self-Check: PASSED

- FOUND: the 15 modified files
- FOUND: e7ce0e20 and 191f78c2 (ancestors of HEAD)
- All eight acceptance criteria hold.
