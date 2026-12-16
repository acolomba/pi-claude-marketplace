---
phase: 04-subagent-hooks
plan: 09
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, companion-marker, install, list, info, cucumber]
requires:
  - phase: 04-02
    provides: Agent and Task as exact-list members of a tool matcher
  - phase: 04-03
    provides: SubagentStart and SubagentStop as admitted, staged events
  - phase: 04-08
    provides: the subagent hook runtime that the marker warns about
provides:
  - domain/components/hooks/pi-subagents-need.ts with needsPiSubagents
  - exactListMembers exported from matcher.ts
  - hookEntries on InstallLedgerSummary
  - the predicate at the install row, the installed outcome, each cascade member, the summary-based promotion result, the list row, and info
affects: [04-10, 04-11]
tech-stack:
  added: []
  patterns:
    - "Every site passes its agent count to needsPiSubagents, never a comparison"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
    - test/domain/components/hooks/pi-subagents-need.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - test/domain/components/hooks/matcher.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/list-installed-row.test.ts
    - test/orchestrators/plugin/info.test.ts
    - features/hook/configuration.feature
key-decisions:
  - "A plugin needs pi-subagents when it has an agent, or a staged hook on SubagentStart or SubagentStop, or a tool hook whose matcher is an exact list of only Agent and Task; a regular expression never counts (HMAT-01, HMAT-02)"
  - "The marker is derived from the hook entries the record and the install summary already hold; no field is persisted (GEN-01)"
requirements-completed: [HMAT-01, HMAT-02]
duration: 32min
completed: 2026-12-16
actuals:
  tokens: 8700
  tasks: 2
  commits: 2
plan_head_before: 34d0343b09615483ef24c3b68f626c0347646c87
plan_head_after: f28b1283cbb24882897689d6734b2f351d7052fc
coverage:
  - id: D1
    description: "An install row says requires pi-subagents for a plugin whose only hook guards the Agent tool, when pi-subagents is missing"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/hook/configuration.feature#Installing a plugin whose only hook guards the Agent tool without pi-subagents names the missing companion"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#HMAT-01 / HMAT-02: a staged hook whose matcher names ${label} {requires pi-subagents} marker"
        status: pass
    human_judgment: false
  - id: D2
    description: "The predicate counts SubagentStart, SubagentStop, and exact lists of only Agent and Task; it does not count Agent|Bash, Agent|Unknown, the match-all matcher, a regular expression, or an unsupported entry"
    requirement: HMAT-02
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/pi-subagents-need.test.ts#HMAT-02: ${label} does not need pi-subagents"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/pi-subagents-need.test.ts#HMAT-01: ${label} needs pi-subagents"
        status: pass
    human_judgment: false
  - id: D3
    description: "The installed outcome, each cascade member, and the summary-based promotion result read the staged hook entries"
    requirement: HMAT-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.test.ts#HMAT-01: a member whose staged hook guards only the Agent tool needs pi-subagents"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-results.test.ts#HMAT-01: a re-materialized dependency whose only hook listens to SubagentStop needs pi-subagents"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#projects a completed ledger"
        status: pass
    human_judgment: false
  - id: D4
    description: "The list row and info name pi-subagents for a plugin whose hooks need it"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/hook/configuration.feature#The list row of a plugin whose only hook listens to SubagentStop names the missing companion"
        status: pass
      - kind: other
        ref: "features/hook/configuration.feature#Info on a plugin with SubagentStart and SubagentStop hooks names the plugin available"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/list-installed-row.test.ts#HMAT-01 / HMAT-02: a record with no agent whose ${label} companion"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HMAT-01 / HMAT-02: info on a plugin with no agent whose ${label} companion"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 09: The pi-subagents marker for hooks that need it Summary

A plugin whose staged hooks can run only with pi-subagents now gets the same `{requires pi-subagents}` marker as a plugin with agents. The install row, the list row, and info show it. One predicate, `needsPiSubagents`, decides it at every site this plan touched.

## Performance

- **Duration:** about 32 min (2026-12-16T13:30Z to 2026-12-16T14:02Z)
- **Tasks:** 2 of 2
- **Files:** 2 created, 15 modified

## What was built

- **The predicate (`domain/components/hooks/pi-subagents-need.ts`).** `needsPiSubagents(agentCount, entries)` is true when the agent count is above zero, or when an entry is on `SubagentStart` or `SubagentStop`, or is on a tool event with a matcher that is an exact list of only `Agent` and `Task`. The matcher check splits the list with `exactListMembers`, the split `parseMatcher` uses, now exported from `matcher.ts`. It then checks that `parseMatcher` reads the matcher as a `tool-set`, so a regular expression never counts. The split runs first, so `parseMatcher` runs only on a list with no unknown member and writes no debug line. An entry with `supported: false` (info's dropped and unsupported hooks) does not count.
- **The install summary.** `InstallLedgerSummary` has `hookEntries`, the entries the hooks phase staged. It is empty when the plugin stages no hooks.
- **Install sites.** `composeInstalledRow`, `installedPluginOutcome`, the cascade member record, and the summary-based promotion result now call `needsPiSubagents` with the staged agent count and `hookEntries`. The `stagedAny` sum keeps the staged agent count.
- **List and info.** `dependenciesFromRecord` calls the predicate with the record's agent count and its stored `hookEntries`. `withCompanionRequirements` calls it with the plugin's agent count and its hooks line.
- **Scenarios (`features/hook/configuration.feature`).**
  - New: "Installing a plugin whose only hook guards the Agent tool without pi-subagents names the missing companion".
  - New: "The list row of a plugin whose only hook listens to SubagentStop names the missing companion".
  - Extended: "Info on a plugin with SubagentStart and SubagentStop hooks names the plugin available" now has the row `plugin requires | [{"companion":"pi-subagents","missing":false}]`. Every other row is unchanged.

A plugin installed before this phase has stored hook entries without the newly admitted groups. Its row gains the marker only after an update or a reinstall stages them (T-04-39, accepted). HSRC-06 heals dropped hooks in a later phase.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 94e187da | feat(hooks): name pi-subagents for hooks that need it at install |
| 2 | f28b1283 | feat(hooks): show the pi-subagents need of hooks in list and info |

## Red evidence

- **Task 1.** `/tmp/claude-1000/s/146450685420/scratchpad/04-09-red-task1.txt`: the new install scenario before the wiring. It failed at `Then the result has these fields:`. The severity was `info` where `warning` was expected, and the `summary` row `A plugin operation needs attention.` was missing. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-09-green-task1.txt`. The tracer gate ran the anchored scenario on the committed tree and passed: `/tmp/claude-1000/s/146450685420/scratchpad/04-09-tracer-gate.txt`.
- **Task 2, list.** `/tmp/claude-1000/s/146450685420/scratchpad/04-09-red-task2-list.txt`: the list scenario failed at `Then the result lists these plugins:`. The reasons cell `requires pi-subagents` was missing. The setup install with `, which warned` passed, because Task 1 was in place.
- **Task 2, info.** `/tmp/claude-1000/s/146450685420/scratchpad/04-09-red-task2-info.txt`: the extended info scenario failed at `Then the result has these fields:`. The `plugin requires` row was missing.
- Green for both: `/tmp/claude-1000/s/146450685420/scratchpad/04-09-green-task2.txt`.

## Rewritten scenarios

None. After Task 1, `npm run test:cucumber:profile -- --profile adapter features/hook features/agent/companion-missing.feature features/plugin/subagent-child.feature` passed: 449 scenarios (`/tmp/claude-1000/s/146450685420/scratchpad/04-09-after-hook.txt`). The scenarios that install an Agent-only hook without pi-subagents, such as "A foreign subagent tool keeps its own name, input, and result in the tool hooks", install in a `Given the user has run ...` step. That step fails only on an error row, so the new warning does not change them.

## Verification

- Task 1 `<verify>`: the six unit files (721 tests, `/tmp/claude-1000/s/146450685420/scratchpad/04-09-unit-task1.txt`), direct coverage of the six pairs, the five greps, `npm run check:features`, the title grep, the anchored run (`1 scenario (1 passed)`), the peer install, and the adapter run of `features/hook` with `companion-missing.feature` (also `subagent-child.feature`): 449 passed. All passed.
- Task 2 `<verify>`: the two unit files (376 tests, `/tmp/claude-1000/s/146450685420/scratchpad/04-09-unit-task2.txt`), direct coverage of both pairs, the three greps, `npm run check:features`, the title grep, both anchored runs, the peer install, and the adapter run of `features/hook`, `features/plugin/list.feature`, `features/agent`, and `features/plugin/subagent-child.feature`: 542 scenarios passed in 4 min 56 s (load 8.91 at the end; `/tmp/claude-1000/s/146450685420/scratchpad/04-09-after-task2-features.txt`). All passed.
- Plan `<verification>`: the predicate unit file passed; `configuration.feature`, `agent-tool.feature`, and `list.feature` passed inside the runs above.
- Rule 13: the tests of the modules that import the changed install modules (enable-disable, install-flow, install-flow-planning, install-flow-dependency-ledger, install-flow-cascade-context, dependency-plan, dependency-settle, carried-marketplace-adds, install-cascade.messaging, partition): 515 passed. The importers of list and info (list-flow, list-orphan-fold, edge-deps): 158 passed. No `pi.on` registration changed.
- ESLint on the changed files and `npm run fallow` exited 0 before each commit.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The first Task 2 commit failed its hook on a test type**
- **Found during:** Task 2
- **Issue:** the new list cases pass `hookEntries` to the test's `pluginRecord`, whose override type did not name it. The hook's type check failed, and nothing was committed.
- **Fix:** `PluginRecordOverrides` names `hookEntries`. The commit then passed its hook.
- **Files modified:** test/orchestrators/plugin/list-installed-row.test.ts
- **Commit:** f28b1283

**2. [Rule 3 - Blocking] The pre-change baseline of `features/hook` was not clean**
- **Found during:** Task 1
- **Issue:** the plan asks for a run of `features/hook` before the change. I started it in the background and edited the install sources while it ran. 21 scenarios failed with `needsPiSubagents is not defined`, from the half-wired tree (`/tmp/claude-1000/s/146450685420/scratchpad/04-09-baseline-hook.txt`).
- **Fix:** none needed for the result. The base commit had passed `npm run check`, and the run after the change passed every scenario, so no scenario needed a rewrite.
- **Files modified:** none

**Total deviations:** 2 (both blocking, both resolved). **Impact:** one test type, and a baseline log that is not usable.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **`hookEntriesNeedPiSubagents` is not exported.** The plan names it as an export. Only `needsPiSubagents` has a production consumer, and fallow fails on an export with none. So the hook-only check is a private function, and the tests reach it through `needsPiSubagents(0, entries)`. 04-10 can export it if a site needs it alone.
- **The entry type is written inline in the signature.** A private type alias in an exported signature trips fallow's `private-type-leak`, and an exported one would have no other user.
- **Info counts a supported lenient entry.** An unavailable plugin's declared events reach info as lenient entries with `supported: true` or `false`. A `SubagentStop` entry with `supported: true` counts, as an agent of the same plugin does. Info states what a plugin needs, not what runs.
- **A matcher with a tab is a regular expression.** `Agent\t|Task` splits into `Agent` and `Task`, but `parseMatcher` reads it as a regular expression, because a tab is not a safe matcher character. So it does not count.
- **The record-based promotion branch is unchanged.** `promoteDependencyRecord` still reads `record.resources.agents` for an enabled record that it does not re-materialize. 04-10 moves the record-based sites (ruling R20).
- **The list and info scenarios state only what the plan asked.** The list scenario checks the plugin table, not the result fields. The extended info scenario runs with pi-subagents, so its marker reads `missing: false`.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: 94e187da, f28b1283.
- `commits: 2` is `git rev-list --count 34d0343b..f28b1283`.
