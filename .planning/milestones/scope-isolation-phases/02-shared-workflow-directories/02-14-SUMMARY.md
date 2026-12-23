---
phase: 02-shared-workflow-directories
plan: 14
subsystem: testing
tags: [workflows, scopes, integration, multi-process, race]

requires:
  - phase: 02-shared-workflow-directories
    provides: "publishWithoutReplace (02-08), the {workflow name taken} row (02-07), the keep set and the disabled-record rule of cascadeUnstagePlugin (02-11)"
provides:
  - "Three multi-process races over one saved workflow folder, 40 rounds each"
  - "workflow-shared-folder-race-child.ts: a process that runs real installs, uninstalls, and disables on request"
  - "directoryIdentity resolves a folder that another process makes during the check"
  - "directoryRelation reads one path that was missing for the first check and exists for the second as shared"
affects: [02-15, 02-16]

actuals:
  tokens: 6131
  tasks: 2
  commits: 3
plan_head_before: b403e1472368dbdde2498b1a1bc7114329a55fdf
plan_head_after: cd609a8f268966a2fa196e2ca33d7b8b648c2175

tech-stack:
  added: []
  patterns:
    - "A race between two long-lived processes starts the scope that came first a little later in the next round, so both orders come up on a fast and on a slow machine"

key-files:
  created:
    - test/integration/workflow-shared-folder-race.test.ts
    - test/integration/workflow-shared-folder-race-child.ts
  modified:
    - extensions/pi-claude-marketplace/platform/directory-identity.ts
    - test/platform/directory-identity.test.ts

key-decisions:
  - "A folder that another process makes during the folder check is resolved again, and one path that is missing for one check and there for the other counts as shared (D-SI-02)"

patterns-established:
  - "Race tests keep their processes for the whole case and empty the temporary home between rounds"

requirements-completed: [WISO-02, WISO-04]

coverage:
  - id: D1
    description: "Two processes that place one workflow name leave one record, that scope's bytes, and a {workflow name taken} failure for the other"
    requirement: WISO-02
    verification:
      - kind: integration
        ref: "test/integration/workflow-shared-folder-race.test.ts#D-SI-02 WISO-02 two placers of one workflow name leave exactly one owner"
        status: pass
    human_judgment: false
  - id: D2
    description: "After a user install races a project uninstall, a user record always has a file with the user's bytes"
    requirement: WISO-04
    verification:
      - kind: integration
        ref: "test/integration/workflow-shared-folder-race.test.ts#D-SI-02 WISO-04 a user install racing a project uninstall keeps user bytes under a user claim"
        status: pass
    human_judgment: false
  - id: D3
    description: "The uninstall of a disabled project record never removes the user's file"
    requirement: WISO-04
    verification:
      - kind: integration
        ref: "test/integration/workflow-shared-folder-race.test.ts#D-SI-02 WISO-04 an uninstall of a disabled project record never removes the user's racing placement"
        status: pass
    human_judgment: false
  - id: D4
    description: "The folder check gives the right answer while another process makes the folder"
    requirement: WISO-02
    verification:
      - kind: unit
        ref: "test/platform/directory-identity.test.ts"
        status: pass
    human_judgment: false

duration: 62min
completed: 2026-12-19
status: complete
---

# Phase 2 Plan 14: Race two processes over one workflow folder Summary

**Two real processes now compete for one saved workflow folder in three integration tests. The races found one bug in the folder check, which is fixed.**

## Performance

- **Duration:** 62min, including one full run of `npm run check` (21 min)
- **Started:** 2026-12-19T11:56:37Z
- **Completed:** 2026-12-19T12:58:26Z
- **Tasks:** 2
- **Files:** 2 created, 2 modified
- **Wall time of the race file:** about 19 s together with `publish.test.ts`, at 40 rounds per race. The three races took 4.6 s, 6.4 s, and 7.3 s. The three tests of the file run one after the other.

## Accomplishments

- Two processes install the same workflow name at the same moment. The project process has `PI_CODING_AGENT_DIR` set and sees two folders. The user process has it unset and sees one shared folder. In each round exactly one scope has the record, the file holds that scope's bytes, the other fails with `{workflow name taken}`, and no staging file stays.
- A user install races the uninstall of an enabled project plugin. If the user scope has a record, the file holds the user's bytes. Otherwise the install failed with `{workflow name taken}` and no file stays.
- A user install races the uninstall of a disabled project plugin. The install always succeeds and its file stays.
- The folder check no longer fails or gives a wrong answer while another process makes the folder.

## Task Commits

1. **Bug fix found by Task 1** - `0b8245cd` (fix)
2. **Task 1: two placers (tracer)** - `562a47a7` (test)
3. **Task 2: placement against removal** - `cd609a8f` (test)

Task 1's whole verify command ran again after its commit and passed, before Task 2's tests went in.

## Rounds and orders

Counts from one run of the tests at 40 rounds, on the fixed code, with the same round logic as the committed file:

| Race | Outcomes |
|---|---|
| Two placers | 20 project wins, 20 user wins |
| User install against enabled uninstall | 22 installed, 18 refused |
| User install against disabled uninstall | 40 installed. Both orders leave the same files, so the order cannot be counted |

A longer run asked for 250 rounds per race. The first two races passed all 250 (125 to 125, and 128 installed to 122 refused). My 100 s limit stopped the third after 225 good rounds, so that run as a whole did not finish.

An earlier version of the test only alternated which process got its message first. There the user install won all 200 rounds of the enabled race, so one order was never tested. The start delay was added for that reason.

## Failing without the change

Old source files were put in the working tree for these runs and then restored. `git status` showed none of them before the commits.

| Race | Old code | Result |
|---|---|---|
| Two placers | `bridges/workflows/stage.ts` of `e058318f`, before the publish that cannot replace | **Fails.** 10 of 10 runs failed, between round 2 and round 38. Both scopes had a record, and the file held one scope's bytes |
| Disabled uninstall | `orchestrators/marketplace/shared.ts` of `1c4dafe7`, before the keep set | **Fails.** 4 of 4 runs failed, at round 7 or 8. The user record was there and the file was gone |
| Disabled uninstall | the same file of `f0d24921`, with the keep set and without the disabled-record rule | **Fails.** 3 of 3 runs failed, at round 7 or 8, in the same way |
| Enabled uninstall | the same file of `1c4dafe7` | **Passes.** 4 of 4 runs passed |
| Two placers | `platform/directory-identity.ts` before this plan's fix | **Fails sometimes.** 2 of 5 complete runs failed |

The enabled race does not guard the keep set. The project process sees two separate folders, so its keep set is empty with the old and the new code. What protects the user there is the publish that cannot replace: the user's file can land only after the project's file is gone. The race proves the invariant, but I did not find a change of this phase that turns it red. It was not run against the old `stage.ts`.

For Task 2 only `shared.ts` was old. The other files of 02-11 stayed current, because later plans build on them.

With the old `stage.ts`, an earlier version of the test with less control over the order passed 6 of 8 runs at 40 rounds. The start delay also made the test much better at finding the fault.

## Acceptance criteria

| Criterion | Result |
|-----------|--------|
| Two files `workflow-shared-folder-race*.ts` (== 2) | PASS (2) |
| The two-placers title (== 1) | PASS (1) |
| The enabled uninstall title (== 1) | PASS (1) |
| The disabled uninstall title (== 1) | PASS (1) |
| At least 20 rounds per race | PASS (40) |

## Full gate

`npm run check` ran once on HEAD `cd609a8f268966a2fa196e2ca33d7b8b648c2175` with a clean tree, on Node v26.15.1, from 12:35:07Z to 12:55:54Z. Exit code **0**. Cucumber: adapter 2745 scenarios passed, builtin 249 passed. No failure and no rerun. Other work was running on the machine at the same time. The commits that add this SUMMARY and the state change only planning files.

## Fallow markers

None. The child needs no marker, because `fallow dupes` finds no clone in it.

## Decisions Made

- **The two processes stay for a whole race.** A process start costs about 4 s of CPU time, and a round takes a fraction of a second. Between rounds the test empties the temporary home and seeds it again.
- **The bytes name the owner.** Each scope has its own marketplace folder, and its script says "From the project scope" or "From the user scope".
- **The scope that came first starts 2 ms later in the next round.** The test never depends on who wins. In the disabled race the order is not visible, so there the uninstall starts later each round.
- **The child checks its own home.** It stops at once unless HOME and the Pi agent folder are inside the temporary folder. I tried it with the real HOME, and it refused.
- **The limit for each answer is 60 s.** The error names the process, the command, and the round. I checked this with an uninstall that never answers: `no answer from the project uninstall of round 1`.
- **The child's stderr is shown,** so a child that crashes shows why.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A folder made during the check was taken for a dangling link**
- **Found during:** Task 1. The race failed at round 13 of the first version, then after 10 and after 76 good rounds in later runs. One run of 200 rounds passed.
- **Issue:** `realpath` did not find the shared folder. Then the other process made it, and `lstat` found it. The check reported a dangling link, so the project install failed with `{workflow folder shared}`, although the project process sees two separate folders. No file or record was wrong, but the plan says that neither process fails at the folder check.
- **Fix:** Only a symbolic link is now a dangling link. Any other entry is resolved again.
- **Files modified:** `platform/directory-identity.ts` and its test. Neither is in the plan's file list.
- **Commit:** 0b8245cd

**2. [Rule 1 - Bug] One path could count as two folders**
- **Found during:** Task 1, by reading the same code. No race showed it.
- **Issue:** If the shared folder was missing when the user's path was checked and there when the project's path was checked, the two counted as different folders. The protections for a shared folder were then skipped.
- **Fix:** While one of the two is missing, the paths are compared.
- **Commit:** 0b8245cd

Four unit cases cover the two fixes. All four failed before the code changed. Direct coverage of the file is 100%. There is no cucumber scenario, because a scenario cannot time two processes.

**Total deviations:** 2 auto-fixed. **Impact:** the same module also decides whether the two scope roots are one folder (D-SI-01), so that check gets the same corrections.

## Issues Encountered

None open.

## Known limits

- The races use one plugin with one workflow. They do not cover a process that dies during its command.
- The races ran on Linux only, on a local disk.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-33 is mitigated: the first race proves one owner for each name over 40 rounds of the real operations. T-02-34 is mitigated: the other two races prove that a user record always has the user's bytes. T-02-35 is mitigated: each child gets an allowlisted environment and a temporary HOME, refuses any other home, and the test removes the folder. T-02-SC: no package was installed or upgraded by this plan.

## Next Phase Readiness

Ready for 02-15. WISO-02 and WISO-04 stay open in REQUIREMENTS.md until the sibling plans that also declare them finish.

## Self-Check: PASSED

- FOUND: the 2 created and 2 modified files
- FOUND: 0b8245cd, 562a47a7, and cd609a8f (ancestors of HEAD)
- All five acceptance criteria hold.
