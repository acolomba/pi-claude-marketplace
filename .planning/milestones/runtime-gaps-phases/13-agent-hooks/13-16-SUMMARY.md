---
phase: 13-agent-hooks
plan: "16"
subsystem: hooks
tags: [installation, pi-subagents, lifecycle, recovery, cucumber]
requires:
  - phase: 13-12
    provides: Installed agent checks on the seven eligible events
provides:
  - Public command scenarios for a missing pi-subagents and its recovery on a reload
  - Lifecycle scenarios for the plugin and skill sources of an agent check
  - Recovery of an omitted agent check by reinstall and update
affects: [HTYP-06]
tech-stack:
  added: []
  patterns: [Companion added to Pi's settings and loaded by a reload]
key-files:
  created:
    - features/hook/agent-install.feature
    - features/step_definitions/hook/agent-install.steps.ts
  modified: []
key-decisions:
  - "The scenarios load pi-subagents through Pi's settings and a reload, so recovery needs no process restart."
  - "The info resolver override is unnecessary but stays, because its files are outside this plan."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: A missing pi-subagents is named without partial consent, and the staged check runs after the companion loads.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-install.feature
        status: pass
    human_judgment: false
  - id: D2
    description: The requirement follows each source of a check through update, disable, enable and apply.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-install.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Reads and a reload keep a record that omits the check, and reinstall or update stages it.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-install.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 16486
  tasks: 3
  commits: 3
plan_head_before: 4b64a64af2ba12576c8c281bbd9575cdecf9baf0
plan_head_after: ce91c83149565ab3ecdf46f71187517cbd0eccc6
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 16: Agent hook installation and recovery

An agent hook installs without `--partial` when pi-subagents is missing, and install, list and info name the missing extension. Once Pi loads pi-subagents on a reload, the same staged hook asks one child and can deny Bash. No production file changed.

## Task commits

1. Task 1 in `c2bda1ed` covers the missing companion, its recovery on a reload, and list and info over both scopes.
2. Task 2 in `51fff8f4` covers which declarations count, the `once` rule, both removal orders, a fork, disable and enable, and the rows of dependencies.
3. Task 3 in `ce91c831` covers recovery by reinstall and by a version change.

## Verification

Node v26.15.1 used isolated homes, local directory marketplaces, the cached pi-subagents 0.89.2 and scripted models. No external requests, package downloads or paid model calls ran.

- Task 1: the COMPAT-01 and installed-row tests passed 52 of 52. `npm run test:cucumber:profile -- --profile adapter features/hook/agent-install.feature` passed 4 scenarios and 75 steps.
- Task 2: the enable-disable and update-swap tests passed 614 of 614. The same feature passed 25 scenarios and 617 steps.
- Task 3: the COMPAT-01 and three catalog tests passed 93 of 93. `handler-types.feature` with `agent-install.feature` passed 42 scenarios and 919 steps.
- `npm run typecheck` and `npm run check:features` passed for each task. The three commit hooks passed, `npm run check:commit` included. A Fallow audit against `features/runtime-gaps` found no issue in the Task 1 files.
- `npm run check` was not run here. The coordinator owns the combined gate and the shared planning state.

## TDD evidence

These scenarios test behavior that already shipped, so each red comes from a temporary control in production code. The diffs, logs and JUnit reports are in the ignored directory `.gsd/tdd-evidence/13-16/`. Every control was restored before the passing runs.

| Scenario | Temporary control | Failing assertion |
| --- | --- | --- |
| An agent-only plugin needs pi-subagents without partial consent | `agent` left out of the runnable types | Info showed `unsupported hooks` and no companion. |
| A missing companion leaves the action unchecked | No owner treated as a refused registration | A hook notice appeared where none was expected. |
| Loading the companion activates the staged check | A first miss disables later checks | Bash returned `(no output)` where a denial was expected. |
| Local list and info agree on the missing companion | List, then info, ignored the record's marks | `requires pi-subagents` and `plugin requires` were missing. |
| Only runnable declarations require the companion | Skill mark not recorded | The skill-only row had no companion. |
| Only runnable declarations require the companion | Any plugin hook counts | All five rows without a runnable check named the companion. |
| A check in a skipped skill leaves only the warning about its skill | The skill with a command's name was admitted | The warning about that skill was missing. |
| A skill's check runs once on success | Every result spends the hook, then none does | One child ran where three were expected, then a fourth child ran. |
| A check that the plugin and its skill both declare asks one child | `once` joined the dedupe key | An extra child ran. |
| Replacing one source preserves the other check | Update dropped the skill mark | Severity was info where a warning was expected. |
| Removing the last check removes the requirement | Update kept both marks | All three rows warned. |
| A fork keeps the requirement after the last check is removed | Update ignored the fork count | Severity was info where a warning was expected. |
| Disable stops the check and enable restores it | A disabled plugin kept its hooks, then an enabled one got none | Bash was denied while disabled, then was allowed after enable. |
| Apply reports the requirement on the dependency it installs | Closure member ignored its marks | The row held only `dependency installed`. |
| Enable reports the requirement on the dependency it enables | Enabled member ignored its marks | The row held only `dependency enabled`. |
| Reinstall restores an omitted agent check | Staging removed the agent hook | Bash returned `(no output)` where a denial was expected. |
| Update admits an agent check beside an existing command | Staging removed the agent hook | Bash returned `(no output)` where a denial was expected. |
| Both recovery scenarios | List appended a byte to `state.json` | `the files of the project scope are unchanged` failed. |

## Info resolver override

`PluginInfoReader.resolvePlugin` in `orchestrators/plugin/info.ts` has one user, `infoWithResolvedChecks` in `test/orchestrators/plugin/info.test.ts`. In a throwaway trial, info called `resolveStrict` directly and the four cases that use the override read real `hooks.json` and `SKILL.md` files. All four passed. The override is therefore unnecessary. Both files are outside this plan, so the trial was reverted and the removal is left for a follow-up.

## Deviations from Plan

- Three scenarios go beyond the named ones: a skipped skill's warning, removal of the last check, and a fork that keeps the requirement. A fork in the replacement outline would hide a lost mark.
- The identical-declaration case and the enable-dependency case have their own scenarios.
- The recovery scenarios do not use a state file from an earlier release. As in `handler-types.feature`, a partial install drops an `mcp_tool` hook, then the marketplace publishes the agent hook in its place. A step checks that the record holds neither mark and that the staged file holds no agent hook.
- The task commits include passing tests, as the repository requires.

## Observations for the maintainer

- A same-version catalog change that only adds a runnable hook beside an existing one gives no `will update` row at a reload. The planner compares component kinds, and `hooks` is already supported. List and info still show the plugin as partially installed with `unsupported hooks`. Reinstall recovers it.
- A dependency row that names pi-subagents has info severity in apply and enable, while the same reason on the named plugin is a warning. `features/marketplace/add.feature` already expects this for a dependency with an agent.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both created files and this summary exist. The three task commits are ancestors of HEAD and `git diff --check` passed.
