---
phase: 05-plugin-names-manifest-and-catalog
plan: "01"
subsystem: testing
tags: [fixtures, marketplace-json, plugin-json, owner, name]

requires: []
provides:
  - Every catalog that a test or a scenario writes for the catalog reader names an owner
  - Every plugin.json that a test writes for the resolver has a name
  - stagePlugin(root, name, version?, dependencies?) in convergence.test.ts
affects: [05-02, 05-05, 05-07]

actuals:
  tokens: 48650
  tasks: 2
  commits: 2
  plan_head_before: 564919be09e79e83902e8379e545747220cdeb8e
  plan_head_after: d415e614f4c1f3389e8346811a3a6b405d02882f

tech-stack:
  added: []
  patterns:
    - "A test catalog has owner { name: \"fixtures\" }, and a test plugin with a component has the name of its catalog entry"

key-files:
  created: []
  modified:
    - test/orchestrators/scope-state-seeds.ts
    - test/orchestrators/plugin/marketplace-seed.ts
    - test/orchestrators/plugin/install-flow-fixture.ts
    - test/orchestrators/plugin/seed-unconstrained-target.ts
    - test/orchestrators/reconcile/convergence.test.ts
    - test/orchestrators/plugin/fetch.test.ts

key-decisions:
  - "Two fixtures of fetch.test.ts took the name of their catalog entry, beyond the places that the plan names"
  - "Six pairs of entry and manifest name still differ, because two entries share one repository; 05-07 changes those tests"

requirements-completed: []

coverage:
  - id: D1
    description: "Every test catalog names an owner and every plugin.json for the resolver has a name"
    requirement: PMNF-04
    verification:
      - kind: other
        ref: "the plan's proof: a stricter reader in a scratch clone, 195 test files, only the three expected top-level failures"
        status: pass
    human_judgment: false
  - id: D2
    description: "The program and the results of the tests stay the same"
    requirement: PMNF-02
    verification:
      - kind: unit
        ref: "195 test files on the base and on the last commit: 13495 passed on both, with the same names"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/marketplace/update.feature features/plugin/apply.feature features/plugin/import.feature"
        status: pass
    human_judgment: false

duration: 48min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 01: Owners and Names in the Test Fixtures Summary

**Test catalogs name an owner and hand-written test plugins have a name, so a reader that asks for both fields breaks only the three tests of that check.**

## Performance

- **Duration:** 48 min
- **Started:** 2026-12-28T00:43:31Z
- **Completed:** 2026-12-28T01:31:12Z
- **Tasks:** 2
- **Files modified:** 111, exactly the list `files_modified` of the plan

## Accomplishments

- The script printed `109 files, 328 owners, 16 names`, as the plan says. A second run prints `0 files, 0 owners, 0 names`.
- Eight files got the names and owners that the script does not see, 18 calls of `stagePlugin` among them.
- The stricter reader fails only the three top-level tests that the plan names.

## Task Commits

1. **Task 1: The script names the owner of every test catalog** - `d0bc895` (test)
2. **Task 2: The plugins that the script does not see get a name** - `d415e61` (test)

## Results of the checks

The verify commands ran again on `d415e61`, as the plan writes them. All four exit 0. The cucumber run names 200 scenarios, and all of them passed.

| Criterion | Result |
| --- | --- |
| `owner: { name: "fixtures" }` in `scope-state-seeds.ts` | 1, as expected |
| The owner in front of `...manifest` in `info.test.ts` | 1, as expected |
| Calls of `stagePlugin` with a name | 18, as expected |
| Texts that start with `'{"dependencies":` in `info.test.ts` | 0, as expected |
| Texts that start with `dependencies` or `defaultEnabled` in `plugin-resolver.test.ts` | 0, as expected |
| Files outside `test/` and `features/` that differ from the base | none |
| Added or removed lines that start a test, a suite, a scenario, or an `Examples` table | none |
| The script in a commit | no |
| `npm run check:static` | exit 0 |
| `npm run lint` with an empty ESLint cache | exit 0 |

**The count of tests is the same.** The 195 unit and integration files with a catalog or a manifest ran on the base and on `d415e61`: 13,495 tests passed on both, none failed or was skipped, and the names are the same.

**The diff of task 1** was also compared by a small script that takes the added owners and names out again, without regard to spaces and trailing commas. In 107 of the 109 files, the rest equals the base. The other two are the helpers in `info.test.ts` and `list-flow.test.ts`, whose hunks are the ones that the plan gives.

### Output of the proof

In a scratch clone, the schema of a catalog asked for `owner: { name }` and the schema of `plugin.json` for `name`. `diff` printed nothing, and the command exited 0. These top-level tests failed:

```text
not ok 1113 - marketplace manifest schema
not ok 1114 - loadMarketplaceManifest
not ok 3470 - an invalid schema keeps durable update state until a repaired retry succeeds
# tests 13495
# pass 13465
# fail 30
```

The number 30 counts the cases inside the two `describe` blocks of `test/domain/manifest.test.ts` too. The third test is in `test/orchestrators/marketplace/update.test.ts`, and its text is invalid on purpose.

## Files Created/Modified

- `test/orchestrators/scope-state-seeds.ts`, `test/orchestrators/plugin/{marketplace-seed,install-flow-fixture,seed-unconstrained-target}.ts` and `test/integration/mcp-plugin-seed.ts` - shared seeds with an owner
- `test/orchestrators/reconcile/convergence.test.ts` - `stagePlugin` names the plugin that it writes
- Three feature files, six JSON fixtures, and the other test files of the plan's list - an owner, a name, or both

## Decisions Made

- `fetch.test.ts` got two more edits than the plan asks for (see the deviation below).
- The six pairs of names that still differ stay, because no single name fits both entries of a shared repository.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two plugins of `fetch.test.ts` had a skill and another name than their entry**

- **Found during:** Task 2
- **Issue:** The proof finds a missing name, but not a name that differs from the entry. The plan says that a test plugin with a component has the name of its entry. A probe in the scratch clone logged each plugin that the resolver took and whose two names differ. It found eight pairs, each with a skill.
- **Fix:** The `plugin.json` of the entries `partial` and `official` said `fixture`. Each now has the name of its entry. No expected value changed.
- **Files modified:** `test/orchestrators/plugin/fetch.test.ts`
- **Verification:** The file passes, on the program and under the stricter reader.
- **Committed in:** `d415e61`

**Total deviations:** 1 auto-fixed.
**Impact on plan:** None. The file is in the plan's list already.

## Issues Encountered

None. The commit of task 1 ran in the gVisor wrapper, as the plan says, and `check:commit` passed for both commits.

## For later plans

These pairs still differ, because two entries share one repository. The probe saw the resolver only, in the 195 test files, and no feature file.

| Test file | Entry | Name in `plugin.json` |
| --- | --- | --- |
| `install-flow-ledger.test.ts` (PURL-04) | `gp2` | `gp1` |
| `install-flow-ledger.test.ts` (D-77-06) | `u` | `gh` |
| `update-flow.test.ts` (`seedConstrainedGitSiblings`), which `update-swap.test.ts` imports | `gitfoo`, `gitbar` | `placeholder` |

05-07 names all of these tests and removes the `plugin.json` there. 05-02 and 05-05 change the three tests that fail under the stricter reader.

`stagePlugin` in `convergence.test.ts` takes the name as its second parameter. A call that leaves it out can still compile, because the version then counts as the name.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

The fixtures are ready for a required owner and a required name. `requirements.ready-ids` returned no ID: PMNF-02 and PMNF-04 wait for the other plans that name them.

## Self-Check: PASSED

The commits `d0bc895` and `d415e61` are ancestors of the branch head, and the changed files are the 111 of the plan.
