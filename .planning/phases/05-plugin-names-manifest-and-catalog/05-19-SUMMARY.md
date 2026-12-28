---
phase: 05-plugin-names-manifest-and-catalog
plan: "19"
subsystem: plugin-resolution
tags: [engines, update, reinstall, reconciliation, parity]
requires:
  - phase: 05-18
    provides: Engine checks and the Claude Code release constant
provides:
  - Engine checks for updates and reinstalls
  - Compatible offers for dependency moves and reconciliation
  - Version-specific memory of rejected pins
affects: [05-20, 05-21, 05-22, 05-26]
actuals:
  tokens: 38900
  tasks: 3
  commits: 3
  plan_head_before: da32f3fb83ee05b953efa98f1879c2650bb55b61
  plan_head_after: 0a9d4642cc4f3d2a852d45444dcde73a032df296
tech-stack:
  added: []
  patterns: [judgeEngines, skippedCause, heldFor]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - features/plugin/engine-range.feature
    - features/marketplace/background-update.feature
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-06 keeps installed releases working and allows repair of the recorded release."
  - "Use the entry range for uncached Git offers until the manifest is available."
patterns-established:
  - "A rejected SHA with heldFor applies only to that Claude Code release."
requirements-completed: []
coverage:
  - id: D1
    description: Update checks with local folder notes
    verification:
      - kind: integration
        ref: features/plugin/update.feature and features/plugin/engine-range.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Reinstall, dependency moves and background offers
    verification:
      - kind: integration
        ref: features/plugin/reinstall.feature, features/plugin/engine-range.feature and features/marketplace/background-update.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Pinned commit handling, catalog and parity ledger
    verification:
      - kind: integration
        ref: features/plugin/engine-range.feature and features/plugin/git-source-update.feature
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
    human_judgment: false
duration: 41 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 19: Engine checks for updates and reinstalls Summary

**Updates keep an incompatible offer from replacing an installed plugin. Reinstall can still repair the recorded release, and apply remembers rejected pins for the current Claude Code version.**

## Performance

- Started 2026-12-28T22:55:58Z
- Completed 2026-12-28T23:37:26Z
- Duration 41 min
- 3 tasks and 42 files modified
- Token estimate covers the diff alone (155,600 characters divided by four).

## Accomplishments

- Updates check the offered release before moving an enabled or disabled plugin. Local folder updates disclose a mismatch.
- Reinstall, dependency planning, pending, load and background update use the same engine decision.
- The store remembers incompatible Git pins. Four catalog states and two parity rows document the behavior.

## Task Commits

1. `d2f9c8d6f` feat: skip plugin updates that require another Claude Code release
2. `4d35683f8` feat: check plugin engines on reinstall and reconciliation
3. `0a9d4642c` feat: remember a pinned commit whose engines do not fit

## Files Created/Modified

- Plugin update preflight, swap, rows, reinstall, dependency and install outcomes carry engine decisions through existing causes.
- Reconciliation, apply and state I/O handle offers, deferred enables and held pins. The optional field leaves the schema version unchanged.
- Paired tests, architecture fixtures, feature scenarios and the Git step cover the new paths.
- PROJECT.md, CHANGELOG.md, dependency and JSON docs, output catalog and parity files describe the results. The catalog has 27 modules, 29 sections, 408 states, 79,434 UTF-8 bytes and 426 presentations.

## Decisions Made

`preparePluginUpdate` has two direct callers.

- `materializeLatestVersion` carries skipped outcomes to plugin and marketplace updates, which warn at the installed version. Reinstall warns without a new version and can rewrite the recorded release. Background refresh omits a rejected offer. Apply reports a skip when it first discovers an incompatible pin. A deferred enable can still run and report its own result. A dependent waiting for a required move retries on a later apply.
- `judgeDependencyMove` uses judge-only preflight. The dependency row explains the mismatch and suppresses the suggestion to run an update that would fail. It neither writes the hold nor sweeps the clone.

For 05-21, insert the search before the private function in `update-preflight.ts` that checks the recorded revision and the engines. The final signatures are

```ts
async function judgeOfferedRelease(
  options: PreparePluginUpdateOptions,
  { entry, record }: { readonly entry: PluginEntry; readonly record: PluginStateRecord },
  candidate: MaterializablePlugin,
  revision: Parameters<typeof isRecordedCandidate>[1],
  marketplace: ExtensionState["marketplaces"][string],
  pin: UpdateTagPin | undefined,
  constraint: UpdateConstraintDisclosure | undefined,
): Promise<PluginUpdateSkippedOutcome | PluginUpdateUnchangedOutcome | { readonly engineNote?: string }>;

async function settleHeldCommit(
  options: PreparePluginUpdateOptions,
  compared: PluginStateRecord,
  entry: PluginEntry,
  heldSha: string,
  heldFor?: string,
): Promise<void>;
```

The writer checks the compared record under lock. A same-version hold has no `heldFor`. An engine hold expires when the followed Claude Code version changes. For an uncached Git offer, the entry range can hide a compatible manifest override from pending. Explicit update reads the candidate. This is the D-CPL5-06 assumption to review.

## Verification

| Scenario | Failure before the change or under mutation |
| --- | --- |
| Remote update | Returned info and requested reload instead of warning and keeping the installed version. |
| Local update | Updated without the engine note in the cause. |
| Reinstall of another release | Omitted the engine cause. |
| Reinstall of the recorded release | Already passed. Forcing the engine check on that revision produced a warning instead of info. |
| Dependency move | Suggested updating lib@tools after explaining the mismatch. |
| Load and pending | Load advertised the rejected move and pending counted two moves instead of one. |
| Background update | Already passed. Bypassing engine checks on updates timed out waiting for the kit-only notice. |
| Pinned apply | After task 2 the next pending command still returned a cascade instead of reconcile-pending-empty. |

The temporary policy mutation was reverted. The task 1 tracer passed twice. Scenario counts at the three task commits were 13, 17 and 18 in engine-range.feature. The final task verification runs passed with 62, 71 and 43 scenarios respectively, with overlapping feature files. The four unchanged regression features passed 262 scenarios. Typecheck, direct coverage, architecture tests, parity, features, formatting and the normal commit hooks including static checks passed. No new command, option, reason or JSON output field was added.

## Deviations from Plan

1. **[Rule 3 - Blocker]** Task 1 verified the unchanged record. The load notice prevented the reload assertion until task 2 fixed offer filtering. The final load and pending scenario passed (`d2f9c8d6f`, `4d35683f8`).
2. **[Rule 2 - Project convention]** Task 3 used `the git-source plugin {string} of the git repository {string} declares the claude code range {string}` in the Git step and feature. The feature gate rejected uppercase unquoted text. The original case-sensitive grep returns zero, the lowercase grep returns one and check:features passes. Plans 05-20 and 05-21 should reuse this spelling (`0a9d4642c`).
3. **[Rule 1 - Bug]** Task 3 aligned the catalog and fixtures with the actual update header, which omits the proposed autoupdate label, and regenerated the parity index. Architecture and parity checks passed (`0a9d4642c`).

Three adjustments preserved the existing output contract and project conventions.

## Issues Encountered

GSD's subject lookup found no plan IDs under the required conventional subjects. The worktree ledger and Git ancestry establish all three commits.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced.

## User Setup Required

None.

## Next Phase Readiness

A release is possible again. Both engines rows are shipped-with-limit under PLDG-09. Installed plugins continue running when their engines no longer fit. The maintainer still needs to review that limit. The separate plugin.behavior.release-whose-engines-do-not-fit row remains open. The full relative plan path returned no ready requirements and blocked PMNF-03. The orchestrator owns shared progress and the post-merge gate.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. The coverage classifier accepted all three deliverables without errors.
