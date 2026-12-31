---
phase: 05-plugin-names-manifest-and-catalog
plan: "10"
subsystem: plugin-lifecycle
tags: [plugin.json, update, reinstall, enable, notifications]
requires:
  - phase: 05-07
    provides: Recorded manifest names and successful swap persistence
  - phase: 05-08
    provides: Agent naming by component prefix
  - phase: 05-09
    provides: MCP server naming and choice migration
provides:
  - Same-revision prefix changes with collision checks
  - Local name checks for plugins at their listed directory commit
  - Component prefix changes in text and JSON on update, reinstall and enable
affects: [05-11, 05-12, 05-21]
actuals:
  tokens: 336676
  tasks: 3
  commits: 3
  plan_head_before: 5bdb0ea29d99893db4b0dcf00c62c7281a7153b3
  plan_head_after: 1735c7b47edb88e9efd645f4bcbe0196baab9b50
tech-stack:
  added: []
  patterns: [Compare the stored component prefix independently of the revision]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/orchestrators/types.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-record.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - features/lib/git-plugin.ts
    - features/lib/path-marketplace.ts
    - features/plugin/update.feature
    - features/plugin/git-source-update.feature
    - features/plugin/reinstall.feature
    - features/plugin/enable.feature
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - .planning/PROJECT.md
    - CHANGELOG.md
key-decisions:
  - D-CPL5-03 keeps the entry as the install key and changes the prefix only on materialization
  - A disabled refresh preserves the prefix until enable replaces the files
patterns-established:
  - Use carriesPrefix to judge a candidate and componentNamesMove to report a change
requirements-completed: []
coverage:
  - id: D1
    description: Update moves prefixes at the same version and refuses occupied names
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: features/plugin/update.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/update-swap.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/json-output-docs.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: The official directory checks its installed copy at the listed commit
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: features/plugin/git-source-update.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/dependency-declaration-read.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/manifest-read-agreement.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Reinstall, enable and dependency rows report both prefixes
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: features/plugin/reinstall.feature
        status: pass
      - kind: e2e
        ref: features/plugin/enable.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/install-flow-results.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
    human_judgment: false
duration: 37 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 10: Installed plugin component names Summary

**Update now replaces an installed plugin's component names at the same revision. Update, reinstall and enable report both prefixes in text and JSON.**

## Performance

- Duration 37 min, from 2026-12-28T10:11:54Z to 2026-12-28T10:49:08Z
- 3 tasks, 57 files changed before this summary
- Token estimate uses the diff, captured reading and verification output divided by four. It excludes some targeted reads.

## Accomplishments

- Update compares prefixes exactly, moves legacy records, skips the next identical update and refuses an occupied name before the swap.
- An enabled plugin at the official directory's listed commit checks the local manifest within its installed copy's boundary. A missing copy or unusable name keeps the shortcut.
- Reinstall, enable, dependency activation and promotion carry the change to their rows. The output catalog has three new examples and the changelog explains how to replace obsolete names.

## Task Commits

1. `06667f151` - feat: move a plugin to its plugin.json names on update
2. `6ac6ecae5` - feat: rename plugins of the official directory on update
3. `1735c7b47` - feat: report renamed components on reinstall and enable

## Files Created/Modified

The 19 source modules, tests, fixtures, four features, two harness modules, schema, output guides, changelog and decision record match the plan's file list. The lockfile and shared progress files are unchanged.

## Decisions Made

- `materializeLatestVersion` calls `preflightMove` for the candidate callback. `swapPluginUpdate` calls it for both the phase failure and the completed swap. Only successful rows show a move. The existing success path sets or removes the stored name. Revision equality and package installation rules are unchanged.
- `preparePluginUpdate` alone calls `unchangedDirectoryPin`. Disabled plugins keep the shortcut. Both installed-copy readers use the same admission check and manifest walk.
- `runInstallLedger` serves `materializeEnableRoot`, `buildEnableCascadeMemberPhase`, `buildMemberPhase`, `buildReEnableMemberPhase` and `materializePromotedRecord`. The state phase compares the kept record before replacing it. A fresh install omits the field.
- The JSON schema remains at version 1. Both prefixes pass through name redaction. Text also escapes hidden characters. A growth move still shows its version arrow.
- The full relative plan path in `requirements.ready-ids` returned an empty ready list and blocked PMNF-02. The orchestrator owns shared updates.

## Failures before implementation

1. Changing tools to kit at 1.0.0 returned `needs reload: false` instead of true.
2. Changing a legacy demo record to tools also returned `needs reload: false`.
3. Moving demo onto tools-deploy returned info instead of error. The corrected row is `(failed) {unreadable manifest}` with the following cause.

```text
Cross-plugin name conflict:
  - skill "tools-deploy" already owned by plugin "tools"
```

The scope files stayed byte-identical and reload retained the old skills. Unit tests also refused a disabled owner's agent and another owner's server before the intent mark.

4. The directory pin shortcut returned `needs reload: false` for dirp without its manifest name.
5. The reinstalled row lacked both component name columns and their demo and tools values.
6. The installed row on enable lacked the same two columns and values.

## Verification

All task verification commands passed on Node v26.15.1. Each selected source reached 100% direct line, branch and function coverage.

- Task 1 passed 11 pairs, four wire and notification architecture suites and 43 adapter scenarios. The post-commit tracer rerun passed again.
- Task 2 passed two pairs, manifest agreement and seam tests, the feature gate and 67 adapter scenarios. The three existing directory examples remain unchanged. The escaping link and foreign root opened no files.
- Task 3 passed nine pairs, the three catalog suites, the shared signal contract, parity and 96 adapter scenarios. The catalog has 389 states, 407 presentations and 74,865 bytes of example text.
- Additional focused checks passed 228 adapter and seven built-in scenarios. The final tree passed both task 2 and task 3 commands again. The feature gate checked 3,968 scenarios and 850 step definitions. The remaining behavioral areas belong to the phase gate.
- All commits ran normal hooks. The three catalog fixtures selected all pairs through the staged coverage script. Relevant output from the task 3 commit follows.

```text
prettier.................................................................Passed
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
gitlint..................................................................Passed
[agent-p10-1798452663 1735c7b47] feat: report renamed components on reinstall and enable
 29 files changed, 326 insertions(+), 15 deletions(-)
```

The post-commit `npm run --silent check:static` passed typecheck, lint, workflow lint, Fallow, formatting, pairing, features and parity. The orchestrator runs the combined gate after merge.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The archive had no trial patch for 05-10. The implementation follows the plan and current tree. Pi needed loopback access. Test fixes restored the temporary working directory, matched the disabled owner diagnostic and updated the expected JSON shape. Hook feedback corrected the fixture interface, redundant guard, spacing and an output assertion. The catalog byte total now includes the three new examples.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

No external setup. Old prefixes have no alias. Users must update references in their settings.

## Next Phase Readiness

Ready for 05-11. Reuse the prefix helpers for offers and planned moves. Pending, load, apply and import reporting remain in that plan. D-CPL5-03 retains the MCP choice limits recorded by 05-09.

## Self-Check: PASSED

The ledger counts three task commits. All are ancestors of HEAD, and the 57 modified paths match the plan. GSD classified all three deliverables as covered with no errors. Its subject-only lookup found no plan IDs because the repository requires conventional subjects without those IDs.
