---
phase: 05-plugin-names-manifest-and-catalog
plan: "27"
subsystem: reconcile
tags: [catalog, renames, reset, autoapply, parity]
requires:
  - phase: 05-26
    provides: Replacement previews, locked key writes and data retention
provides:
  - Disabled replacements and warnings that name enabled dependents
  - Catalog changes after marketplace adds and during reset
  - Rename parity evidence and two output examples
affects: [apply, pending, load, reset, parity]
actuals:
  tokens: 910334
  tasks: 3
  commits: 3
  plan_head_before: 47caa1d86fea2e5b0957cae535efe81d94a88195
  plan_head_after: 6de842865248832447efa6996860c4550154cf49
tech-stack:
  added: []
  patterns: [locked config edits, scoped catalog replan]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - features/plugin/catalog-renames.feature
    - features/plugin/autoapply.feature
    - parity/marketplaces.json
    - docs/output-catalog.md
key-decisions:
  - "D-CPL5-09 preserves the user's disabled setting across renames and names the enabled holder that prevents a move."
  - "Reset authorizes forced removal only for a matching swept record. It updates the keys before installing."
patterns-established:
  - Preserve checked replacements when new marketplaces require another read.
requirements-completed: [PMNF-04]
coverage:
  - id: D1
    description: Disabled replacements stay off and a warning names the enabled holder.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: features/plugin/catalog-renames.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/catalog-changes.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Fresh apply, automatic apply and reset follow catalog changes.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: features/plugin/autoapply.feature
        status: pass
      - kind: integration
        ref: features/plugin/catalog-renames.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/reset/reset.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: The ledger and output examples cover the warning and reset.
    requirement: PMNF-04
    verification:
      - kind: other
        ref: npm run check:parity
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
duration: 1h 3m
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 27: Catalog changes across apply and reset Summary

**A renamed plugin stays disabled when the user turned it off. Apply protects enabled dependents, and reset writes the new keys before it installs plugins.**

## Performance

- Started 2026-12-29T10:36:02Z
- Completed 2026-12-29T11:39:42Z
- Duration 1h 3m
- Three tasks changed 39 distinct files. The token estimate uses the task diffs, prior file contents with selected project rows, and retained verification logs.

## Accomplishments

- Pending lists both names for an installed disabled plugin. Apply previews the replacement and leaves it off without blaming the manifest default. A warning names the enabled plugin that still needs the old name.
- Apply reads newly added catalogs in the same run. Reset uses swept records to distinguish a forced removal from a typo and reports the old version once. Autoapply uses the same path.
- The parity ledger links three scenarios. Two new catalog examples show the dependent warning and reset. Both READMEs explain the shared config change and the old data folder.

## Task Commits

1. **Task 1: Keep a renamed plugin disabled under its new name** - `c390aa443` (feat)
2. **Task 2: Follow plugin renames and removals during reset** - `873db1e11` (feat)
3. **Task 3: Describe renamed plugins in apply and reset** - `6de842865` (docs)

## Files Created/Modified

The reconcile planner, pending and read passes, apply, install ledger comment, delisting warning and reset changed with their paired tests and load tests. The two feature files cover seven new scenarios. The ledger, generated pages, catalog fixtures and totals, enablement, dependency and MCP guides, two READMEs, changelog, reconcile README, architecture map, project decisions and AGENTS.md record the behavior.

## Decisions Made

D-CPL5-09 amends D-NBC-04, RST-07 and NFR-10. Both config layers can change under the existing scope lock. A reset keeps shared data. Only `--keep-data` keeps the old plugin's marker and it never moves to the new name. A missing catalog or an unexplained name cannot authorize removal. An explicit null mapping can remove an uninstalled key. A forced drop needs the recorded marketplace and plugin.

Review the accepted effects of automatic changes to shared project files and the reset limit. Reset sweeps the old plugin before it checks the new catalog. A dependent that still needs the old name can fail to install. An ordinary apply keeps the old name while the enabled holder needs it.

## Red evidence

- Disabled rename returned `reconcile-pending-empty` instead of the two pending rows.
- The held rename reported only the marketplace rename. The second sentence naming `app@tools` was missing.
- Fresh apply failed on the old key with `not in manifest`.
- Plain reset failed on the old key with `not in manifest`.
- Disabled reset with retained data failed with `not in manifest, data kept`.
- Reset of the null mapping and forced drop failed twice with `not in manifest`.
- Automatic apply passed on the previous implementation. Temporarily returning `config.merged` unchanged from `applyCatalogChanges` produced one success instead of two. The mutation was removed and the original file verified before implementation.

## Verification

Node 26.15.1. All three commits passed their normal hooks. The shared-fixture commit ran the full direct-coverage hook.

- The tracer passed before and after the commit, each with 86 adapter scenarios and 1,292 steps. The final combined run on `6de842865` passed 170 scenarios and 2,382 steps with lifecycle first, a private TMPDIR and one worker. The unchanged regression selection including configuration passed 211 scenarios and 3,065 steps with three workers.
- The final static check, direct coverage for all requested pairs, load tests, catalog contract, parser, wire, JSON documentation and producer checks passed. The feature gate counted 4,105 scenarios and 853 definitions. The parity and format checks passed.
- All acceptance counts passed. There are 24 rename scenarios, one autoapply rename and one post-add call. The two containment lines match. Each README has 42 headings. No ledger row or limit references PMNF-01 through PMNF-07 or PHRN-06.
- The output catalog has 27 fixture modules, 29 sections, 432 states, 84,656 UTF-8 example bytes and 450 presentations. The marketplace page has 94 rows. In index order the counts are 24 open, 14 limited, 0 impossible, 0 deferred, 1 declined, 13 inapplicable and 42 working. Across 19 areas the 1,384 rows split into 535, 237, 0, 96, 31, 120 and 365 respectively.
- No additional current guide outside the listed files claimed reset never changes config. The full relative plan path in `requirements.ready-ids` returned only PMNF-04.

## Deviations from Plan

- **[Rule 1 - Mixed apply]** Task 2, `873db1e11`. After uninstall, a fresh plan alone can omit a disabled replacement and lose the previewed install's policy. The catalog step preserves previously checked replacements and excludes installed changes before replanning. The paired test covers an earlier disabled replacement alongside the new changes.
- **[Rule 2 - Project conventions]** The installed interfaces supplied the changed config through `view.merged` in pending and `merged` in the read pass. The reset reporting step already applies data retention to every plugin row. The warning omits a zero success tally and fresh apply counts all three rows. The seven scenarios use existing steps. No trial patch for this plan was present in the archive. Native IPv6 worked without a wrapper. Commit subjects omit plan IDs per project rules.

## Issues Encountered

The first hook flagged spacing in two tests. A later static run flagged import order. Both were corrected. The write-failure test restores permissions before temporary directory cleanup. JSON mode timed out on a cold compile. The complete retry with lifecycle first passed 107 scenarios and 1,458 steps without changing deadlines. The catalog contract supplied the new byte count.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for the orchestrator's post-merge and phase gates. STATE.md, ROADMAP.md and REQUIREMENTS.md remain unchanged.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. The coverage classifier accepted all three deliverables without errors. The plan subject lookup found no matches because project conventions exclude plan IDs from commit subjects. The ledger and task rows identify the commits.
