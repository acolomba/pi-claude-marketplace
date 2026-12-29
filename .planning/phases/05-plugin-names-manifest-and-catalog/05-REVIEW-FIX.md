---
phase: 05-plugin-names-manifest-and-catalog
fixed_at: 2026-12-29T13:56:52Z
review_path: .planning/phases/05-plugin-names-manifest-and-catalog/05-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 11
skipped: 0
status: all_fixed
---

# Phase 5 code review fix report

The first pass fixed all 10 blockers and the warning in [the review](05-REVIEW.md). Each finding has its own commit. No finding was skipped.

## Verification

Each regression failed before its fix and passed afterward. The isolated worktree used the main checkout’s installed dependencies and a private temporary directory. Every commit passed the repository hooks, including static checks, unpaired tests and 100% direct coverage for the staged source and test pairs. The complete diff passed `git diff --check`.

The focused Cucumber run used defined order and one worker. It covered `features/agent/lifecycle.feature` for startup, the three plugin files `catalog-renames.feature`, `rename-preflight.feature` and `optional-dependencies.feature`, and `features/mcp-server/sources.feature`.

| Profile | Scenarios passed | Steps passed |
| --- | ---: | ---: |
| Adapter | 93 of 93 | 1,497 of 1,497 |
| Built-in | 12 of 12 | 185 of 185 |

The combined-tree checks and remaining behavioral files belong to the parent review workflow. Each status below flags a logic change for human verification.

## Fixed Issues

### CR-01: An interrupted rename through a marketplace alias can delete plugin data

- Commit `66e42c1ec`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts`, `features/plugin/catalog-renames.feature`, `test/orchestrators/plugin/install-flow-ledger.test.ts`, `test/orchestrators/reconcile/catalog-change-step.test.ts`, `test/orchestrators/reconcile/catalog-changes.test.ts`, `test/orchestrators/reconcile/read-pass.test.ts`, `test/orchestrators/reconcile/types.test.ts`.

Resolve retry destinations through the marketplace source claims. Keep the declared alias for config reads and use the recorded name for removal and installation. Both enabled and disabled retries preserve the old data.

### CR-02: A failed disabled replacement cannot be recovered with apply

- Commit `53f8a4079`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts`, `extensions/pi-claude-marketplace/persistence/state-io.ts`, `features/plugin/rename-preflight.feature`, `test/orchestrators/plugin/install-outcome.test.ts`, `test/orchestrators/plugin/uninstall.test.ts`, `test/orchestrators/reconcile/plan.test.ts`.

Record a pending disabled destination in the same state write that removes the old plugin. Clear it when the replacement commits. The planner retries a failed move and leaves never-installed disabled declarations alone.

### CR-03: A many-to-one rename can reverse a local disable choice

- Commit `987fc6316`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/persistence/config-write-back.ts`, `features/plugin/catalog-renames.feature`, `test/persistence/config-write-back.test.ts`.

Apply the changes in each file’s original order. An existing destination wins, then the first old key in that file. A local disable survives opposite base and local ordering.

### CR-04: Replacement previews miss conflicts between incoming components

- Commit `98ac9c65f`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts`, `features/plugin/rename-preflight.feature`, `test/orchestrators/plugin/install-outcome.test.ts`.

Reserve generated skills, commands, agents and workflows across incoming members and accepted moves. A conflict refuses the move and restarts planning with fresh reservations. The tests cover a root and its dependency as well as two renamed roots.

### CR-05: MCP ownership conflicts surface only after the old plugin is removed

- Commit `49e8d72df`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/bridges/mcp/stage.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts`, `features/plugin/rename-preflight.feature`, `test/bridges/mcp/stage.test.ts`, `test/orchestrators/plugin/install-outcome.test.ts`.

Use MCP staging preparation to check ownership before a rename. Exempt only the outgoing plugin’s entries in the target file. Reserve the folded generated server keys for incoming plugins. The foreign adapter definition and old plugin survive refusal.

### CR-06: A failed post-add read or config write does not stop the scope

- Commit `6126e146f`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts`, `features/plugin/catalog-renames.feature`, `features/step_definitions/plugin/reset.steps.ts`, `test/orchestrators/reconcile/apply.test.ts`, `test/orchestrators/reconcile/catalog-change-step.test.ts`.

Propagate a failed post-add read, missing plan or config write to the scope runner. Stop before installing disabled plugins, toggling records or running convergence. A reset test blocks the local write after the base write succeeds.

### CR-07: A cold optional Git plugin can install without its required dependencies

- Commit `55a09e371`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts`, `features/plugin/optional-dependencies.feature`.

After authorization, materialize a cold optional Git root before resolving its required graph. Share the clone probe with staging. Cold and fetched copies install the same dependency set and skip a helper that needs a missing library.

### CR-08: An optional branch can reinstall a declined required member

- Commit `a42b77f01`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts`, `features/plugin/optional-dependencies.feature`, `test/orchestrators/plugin/install-cascade.test.ts`, `test/orchestrators/plugin/optional-dependencies.test.ts`.

Check the optional graph against config and imported refusals before staging. Report a turned-off dependency even when its record is absent. Explicitly requested installs keep their existing policy.

### CR-09: Optional dependency checks miss disabled choices under marketplace aliases

- Commit `51b56efca`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/import/execute.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts`, `features/plugin/optional-dependencies.feature`, `test/orchestrators/plugin/optional-dependencies.test.ts`.

Map disabled declarations to recorded names by marketplace source. Translate declined import keys back to the declared name before repairing the config. A later parent update continues to respect the alias.

### CR-10: Import forgets declined optional plugins beyond the first round

- Commit `dadfb7178`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/import/execute.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts`, `extensions/pi-claude-marketplace/orchestrators/types.ts`, `features/plugin/optional-dependencies.feature`, `test/orchestrators/plugin/install-flow-results.test.ts`, `test/orchestrators/plugin/optional-dependencies.test.ts`.

Collect distinct declined keys across all rounds separately from each parent’s display notes. Import saves a nested refusal even when the root has no note, and a later helper update honors it.

### WR-01: Optional staging diagnostics can be attributed to the wrong marketplace

- Commit `44111b30a`
- Status `fixed: requires human verification`
- Files modified include `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `features/plugin/optional-dependencies.feature`, `test/orchestrators/plugin/optional-dependencies.test.ts`, `test/orchestrators/reconcile/apply.test.ts`.

Carry the full plugin key with optional staging warnings and look up the matching row by that key. Two identically named plugins in different marketplaces now produce the right per-entry warnings and CLI diagnostic order.
