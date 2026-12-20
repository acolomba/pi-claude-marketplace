---
phase: 02-shared-workflow-directories
plan: 11
subsystem: plugin-lifecycle
tags: [workflows, scopes, uninstall, prune, disable, rollback, ownership, cucumber]

requires:
  - phase: 02-shared-workflow-directories
    provides: "otherScopeWorkflowClaims (02-07), workflowKeepFor and the restart of pi in the home folder with the default agent folder (02-09)"
provides:
  - "UnstageWorkflowsInput.keep and UnstageWorkflowsResult.keptNames: the workflows bridge leaves the files of the kept names"
  - "cascadeUnstagePlugin(plugin, marketplace, locations, record, cwd, keepFor?): every removal and rollback asks which workflow files must stay"
  - "UnstageOutcome.keptWorkflows, set only on a successful outcome when it is not empty"
affects: [02-12, 02-14, 02-15, 02-16]

actuals:
  tokens: 19050
  tasks: 2
  commits: 2
plan_head_before: 1c4dafe7701d1e2a838319dc603fc628dc6a4c20
plan_head_after: 8a8d5b923ef6e11503742bccef8deb829891c65b

tech-stack:
  added: []
  patterns:
    - "The removal primitive asks for the keep set itself, so a caller hands it only the command's working folder"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/workflows/types.ts
    - extensions/pi-claude-marketplace/bridges/workflows/unstage.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - test/bridges/workflows/types.test.ts
    - test/bridges/workflows/unstage.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - features/workflow/shared-folder-ownership.feature

key-decisions:
  - "A removal or a rollback keeps every workflow file the other scope claims, and every file when those claims cannot be read (D-SI-02, WISO-04)"
  - "The removal of a disabled record unlinks no workflow and reads no claims, because a disabled record holds no file (D-SI-02, ENBL-18)"

patterns-established:
  - "A test of a shared workflow folder deletes PI_CODING_AGENT_DIR inside its hermetic home and passes that home as the working folder"

requirements-completed: [WISO-04]

coverage:
  - id: D1
    description: "At home with PI_CODING_AGENT_DIR unset, an uninstall in either scope leaves the workflow file and the record of the other scope as they were"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A project uninstall keeps a workflow the user also claims"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A user uninstall keeps a workflow the project also claims"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/shared.test.ts (the WISO-04 case)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A project uninstall at home still removes a workflow only the project claims"
    requirement: WISO-04
    verification:
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#A project uninstall at home removes a workflow only the project claims"
        status: pass
    human_judgment: false
  - id: D3
    description: "Removing a disabled plugin unlinks no workflow and reads no claims"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/shared.test.ts (the D-SI-02 case for a disabled record)"
        status: pass
      - kind: automated_ui
        ref: "features/workflow/shared-folder-ownership.feature#Uninstalling a disabled project plugin leaves the user's workflow alone"
        status: pass
    human_judgment: false
  - id: D4
    description: "A disable, the undo of a failed enable, and the undo of a dependency install keep the name the other scope claims and remove the rest"
    requirement: WISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts (the WISO-04 cases)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.test.ts (the WISO-04 case)"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 11: Keep a workflow file the other scope claims on every removal Summary

**An uninstall, a prune, a disable, a marketplace remove, or a rollback no longer deletes a workflow file that the other scope also claims. A disabled plugin's removal deletes no workflow file at all.**

## Performance

- **Duration:** 50min, including one full run of `npm run check`
- **Started:** 2026-12-19T09:31:38Z
- **Completed:** 2026-12-19T10:21:34Z
- **Tasks:** 2
- **Files modified:** 18

## Accomplishments

- The workflows bridge takes a set of names to keep. It does not resolve or touch their files, and it reports them in `keptNames`, apart from the removed and the failed names.
- `cascadeUnstagePlugin`, the one function behind every removal and rollback of a plugin, asks `workflowKeepFor` which names the other scope claims. Every caller now hands it the command's working folder.
- `dropped.workflows` still holds only names whose files were deleted. So `{stale workflow command}` does not appear when the file stays.
- A disabled record removes no workflow file and reads no claims.

## Task Commits

1. **Task 1: keep a file the other scope claims (tracer)** - `f0d24921` (fix; RED and GREEN in one commit)
2. **Task 2: a disabled record removes nothing, and the undo cases** - `8a8d5b92` (fix; RED and GREEN in one commit)

After Task 1 was committed, its verify command ran again and exited 0 before Task 2 started.

## Failing without the change

The four scenarios ran under the adapter profile before any extension file changed.

| Scenario | Result with the old code |
|---|---|
| A project uninstall keeps a workflow the user also claims | Fails at `Then the saved workflow files of the project are unchanged`. The folder was empty, and `demo:hello.json` was expected |
| A user uninstall keeps a workflow the project also claims | Fails at the same step for the same reason |
| Uninstalling a disabled project plugin leaves the user's workflow alone | Fails at `Then the saved workflows directory of the project holds these files:`. `demo:hello.json` was gone |
| A project uninstall at home removes a workflow only the project claims | Passes. It is the control, and it passes after the change too |

**The disabled-record scenario already passed after Task 1.** There the user's record claims the name, so the keep set protects the file. The rule of Task 2 is for the moment when the other scope has placed its file but has not yet saved its record. 02-14 proves that race. In this plan, only the unit case "removes no workflow of a disabled record and does not ask which to keep" fails without the rule, because the old code asks for the claims.

The unit cases for the keep set were also run with an empty set in its place. Four cases failed: the cascade case, the disable, the enable undo, and the member undo. The set was then restored.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Task 1: `keptNames` in `unstage.ts` (>= 1) | PASS (2) |
| Task 1: `keepFor` in `marketplace/shared.ts` (>= 1) | PASS (3) |
| Task 1: `cwd` in `marketplace/remove.ts` (>= 5) | PASS (7) |
| Task 1: the user uninstall scenario title (== 1) | PASS (1) |
| Task 2: the disabled plugin scenario title (== 1) | PASS (1) |

Both verify commands exited 0: 993 unit tests and 15 scenarios for Task 1, and 429 unit tests and 29 scenarios for Task 2. Direct coverage is 100% for the eight source files that the commands name.

## Full gate

`npm run check` ran once on HEAD `8a8d5b923ef6e11503742bccef8deb829891c65b` with a clean tree, on Node v26.15.1. Exit code **0**. Cucumber: adapter 2740 scenarios passed, builtin 249 passed. No failure and no rerun. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None.

## Decisions Made

- **The member undo reads the working folder itself.** The plan adds a parameter to `unstageMaterializedMember`. The function already receives the options that build the folder, so it calls `options.ledgerOptionsFor(member).cwd` and both callers stay as they were.
- **`unstageBackToDisabled` lost its `key` parameter.** The new `cwd` made eight parameters, and ESLint allows seven. The key is always `<plugin>@<marketplace>`, so the function builds it. The error text does not change.
- **The two undo cases record the other scope's claim during the run.** An enable or an install of a name that the other scope already claims is refused before it starts, so a claim that exists earlier cannot reach an undo.
- **Each undo case also has a name that nobody else claims.** That file must go, which proves that the undo passes the enabled record and not a disabled one.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A test file outside the plan's list changed**
- **Found during:** Task 1
- **Issue:** No case in the plan's list showed that `marketplace remove` hands over its working folder.
- **Fix:** One case in `test/orchestrators/marketplace/remove.test.ts`. The plan allows this file when coverage needs it. Coverage was already 100%.
- **Commit:** f0d24921

**2. [Rule 1 - Bug] Two commits were refused by the hook and fixed**
- **Found during:** Tasks 1 and 2
- **Issue:** ESLint refused the eighth parameter of `unstageBackToDisabled`. An architecture test refused an inline test of the `enabled` field in `marketplace/shared.ts`.
- **Fix:** The parameter change under "Decisions Made", and a call to `isRecordedButDisabled`. The verify command of Task 2 ran again after its fix.
- **Commits:** f0d24921, 8a8d5b92

**Total deviations:** 2 auto-fixed. **Impact:** none beyond the planned behavior.

## Issues Encountered

None.

## Known limits

- No row says yet that a file stayed. The uninstall row reads `uninstalled` with no reason. 02-12 reads `keptWorkflows` and adds it.
- When the claims of the other scope cannot be read, every file stays and the record still goes. If no other record claims such a file, no command removes it later.
- The claims are read without the other scope's lock, as the plan accepts. 02-14 covers a placement that is not yet recorded.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-26 is mitigated: a kept name is skipped before its path is resolved, and an unreadable scope keeps every name. T-02-27 is mitigated: the removal of a disabled record hands the bridge no names. T-02-28 is mitigated: `dropped.workflows` holds removed names only. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-12, which reads `keptWorkflows`. WISO-04 stays open in REQUIREMENTS.md until the sibling plans that also declare it finish.

## Self-Check: PASSED

- FOUND: the 18 modified files in `1c4dafe7..8a8d5b92`
- FOUND: f0d24921 and 8a8d5b92 (ancestors of HEAD)
- All five acceptance criteria hold.
