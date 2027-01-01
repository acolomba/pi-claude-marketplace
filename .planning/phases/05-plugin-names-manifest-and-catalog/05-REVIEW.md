---
phase: 05-plugin-names-manifest-and-catalog
reviewed: 2026-12-29T12:42:58Z
depth: standard
files_reviewed: 384
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/target-check.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/commands/stage.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
  - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
  - extensions/pi-claude-marketplace/bridges/mcp/types.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
  - extensions/pi-claude-marketplace/domain/catalog-renames.ts
  - extensions/pi-claude-marketplace/domain/claude-code-version.ts
  - extensions/pi-claude-marketplace/domain/component-paths.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/name-holder.ts
  - extensions/pi-claude-marketplace/domain/components/mcp.ts
  - extensions/pi-claude-marketplace/domain/components/plugin.ts
  - extensions/pi-claude-marketplace/domain/dependencies.ts
  - extensions/pi-claude-marketplace/domain/dependency-orphans.ts
  - extensions/pi-claude-marketplace/domain/dependency-range.ts
  - extensions/pi-claude-marketplace/domain/engine-range.ts
  - extensions/pi-claude-marketplace/domain/manifest-fields.ts
  - extensions/pi-claude-marketplace/domain/manifest-path.ts
  - extensions/pi-claude-marketplace/domain/manifest.ts
  - extensions/pi-claude-marketplace/domain/mcp-resolution.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/domain/plugin-display.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/plugin-settings.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/skill-tokens.ts
  - extensions/pi-claude-marketplace/domain/submodule-selection.ts
  - extensions/pi-claude-marketplace/domain/unsupported-components.ts
  - extensions/pi-claude-marketplace/domain/workflow-script.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/edge/handlers/tools.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/import/marketplaces.ts
  - extensions/pi-claude-marketplace/orchestrators/import/refs.ts
  - extensions/pi-claude-marketplace/orchestrators/import/types.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/info.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/constraint-fold.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-plan.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/engine-check.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/engine-release-search.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/hook-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info-mcp-status.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-clone-probe.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-declared-enabled.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-disable-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/plugin-details.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-record.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-constraint-gate.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
  - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/shared/completion-cache.ts
  - extensions/pi-claude-marketplace/shared/display-text.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-present.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-run.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-context.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
  - features/lib/git-plugin.ts
  - features/lib/marketplace-info-fields.ts
  - features/lib/path-marketplace.ts
  - features/lib/plugin-picker.ts
  - features/lib/run-tokens.ts
  - features/lib/subagent-hook-session.ts
  - features/step_definitions/plugin/git-source.steps.ts
  - features/step_definitions/plugin/picker.steps.ts
  - features/step_definitions/plugin/update.steps.ts
  - scripts/check-claude-code-release.mjs
  - scripts/check-parity-ledger.mjs
  - scripts/parity-evidence.mjs
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/marketplace-info.ts
  - test/architecture/catalog-uat/fixtures/plugin-enable.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/architecture/catalog-uat/fixtures/plugin-install.ts
  - test/architecture/catalog-uat/fixtures/plugin-list.ts
  - test/architecture/catalog-uat/fixtures/plugin-pending.ts
  - test/architecture/catalog-uat/fixtures/plugin-reinstall.ts
  - test/architecture/catalog-uat/fixtures/plugin-reset.ts
  - test/architecture/catalog-uat/fixtures/plugin-search.ts
  - test/architecture/catalog-uat/fixtures/plugin-uninstall.ts
  - test/architecture/catalog-uat/fixtures/plugin-update.ts
  - test/architecture/catalog-uat/fixtures/reconcile-applied.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/config-state-consistency.test.ts
  - test/architecture/cross-surface-reason-parity.test.ts
  - test/architecture/declared-component-path-overlap.test.ts
  - test/architecture/hooks-if-field.test.ts
  - test/architecture/integration-materialization-gate.test.ts
  - test/architecture/manifest-read-agreement.test.ts
  - test/architecture/marketplace-info-fields.test.ts
  - test/architecture/no-lifecycle-default-enabled-read.test.ts
  - test/architecture/notify-closed-set-locks.test.ts
  - test/architecture/notify-stamp-coverage.test.ts
  - test/architecture/partial-vocabulary-guard.test.ts
  - test/architecture/run-tokens.test.ts
  - test/architecture/soft-dep-marker-policy.test.ts
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/bridges/agents/skill-preload.test.ts
  - test/bridges/agents/stage.test.ts
  - test/bridges/agents/target-check.test.ts
  - test/bridges/agents/types.test.ts
  - test/bridges/commands/discover.test.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/mcp-server-table.test.ts
  - test/bridges/hooks/routing-state.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/mcp/adapter-doc.test.ts
  - test/bridges/mcp/builtin-description.test.ts
  - test/bridges/mcp/stage.test.ts
  - test/bridges/mcp/types.test.ts
  - test/bridges/skills/stage.test.ts
  - test/bridges/workflows/stage.test.ts
  - test/domain/catalog-renames.test.ts
  - test/domain/claude-code-version.test.ts
  - test/domain/components/hooks/name-holder.test.ts
  - test/domain/components/mcp.test.ts
  - test/domain/components/plugin.test.ts
  - test/domain/dependencies.test.ts
  - test/domain/dependency-orphans.test.ts
  - test/domain/dependency-range.test.ts
  - test/domain/engine-range.test.ts
  - test/domain/manifest-fields.test.ts
  - test/domain/manifest.test.ts
  - test/domain/mcp-resolution.test.ts
  - test/domain/name.test.ts
  - test/domain/plugin-display.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/plugin-settings.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-tokens.test.ts
  - test/domain/submodule-selection.test.ts
  - test/domain/unsupported-components.test.ts
  - test/domain/workflow-script.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/marketplace/autoupdate.test.ts
  - test/edge/handlers/marketplace/info.test.ts
  - test/edge/handlers/marketplace/list.test.ts
  - test/edge/handlers/marketplace/remove.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/enable-disable.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/handlers/plugin/uninstall.test.ts
  - test/edge/handlers/tools.test.ts
  - test/edge/marketplace-counts.test.ts
  - test/edge/register.test.ts
  - test/edge/skill-read.test.ts
  - test/index.test.ts
  - test/integration/agents-adapter-grant-conformance.test.ts
  - test/integration/agents-builtin-grant-conformance.test.ts
  - test/integration/concurrent-install.test.ts
  - test/integration/hooks-dispatch-end-to-end.test.ts
  - test/integration/load-reconcile-race.test.ts
  - test/integration/marketplace-add-seed-mirrors.test.ts
  - test/integration/marketplace-layer-remove.test.ts
  - test/integration/mcp-plugin-seed.ts
  - test/integration/mcp-server-records.test.ts
  - test/integration/mcp-verdict-update.test.ts
  - test/integration/path-source-tag-install.test.ts
  - test/integration/pi-subagents-child-launch-conformance.test.ts
  - test/integration/plugin-layer-verbs.test.ts
  - test/integration/plugin-status-freshness.test.ts
  - test/integration/standalone-prune.test.ts
  - test/integration/subagent-hook-ownership.test.ts
  - test/integration/workflow-engine-agent-registry.test.ts
  - test/integration/workflow-kind-inversion.test.ts
  - test/integration/workflow-shared-folder-race.test.ts
  - test/live-uat/search-timing.mjs
  - test/orchestrators/agent-models/installed-agent.test.ts
  - test/orchestrators/edge-deps.test.ts
  - test/orchestrators/import/execute.messaging.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/import/marketplaces.test.ts
  - test/orchestrators/import/refs.test.ts
  - test/orchestrators/marketplace/add.messaging.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/autoupdate.test.ts
  - test/orchestrators/marketplace/background-pass.test.ts
  - test/orchestrators/marketplace/info.test.ts
  - test/orchestrators/marketplace/list.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/shared.test.ts
  - test/orchestrators/marketplace/submodule-step.test.ts
  - test/orchestrators/marketplace/update.messaging.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/mcp/builtin-registration-step.test.ts
  - test/orchestrators/mcp/recorded-servers.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
  - test/orchestrators/plugin/candidate-facts.test.ts
  - test/orchestrators/plugin/carried-marketplace-adds.test.ts
  - test/orchestrators/plugin/clone-cache.test.ts
  - test/orchestrators/plugin/clone-gc.test.ts
  - test/orchestrators/plugin/constraint-fold.test.ts
  - test/orchestrators/plugin/dependency-bindings.test.ts
  - test/orchestrators/plugin/dependency-declaration-read.test.ts
  - test/orchestrators/plugin/dependency-index.test.ts
  - test/orchestrators/plugin/dependency-move.test.ts
  - test/orchestrators/plugin/dependency-plan.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
  - test/orchestrators/plugin/enable-disable.messaging.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/engine-check.test.ts
  - test/orchestrators/plugin/engine-release-search.test.ts
  - test/orchestrators/plugin/fetch.test.ts
  - test/orchestrators/plugin/hook-names.test.ts
  - test/orchestrators/plugin/info-mcp-status.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.messaging.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-clone-probe.test.ts
  - test/orchestrators/plugin/install-declared-enabled.test.ts
  - test/orchestrators/plugin/install-disable-cascade.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
  - test/orchestrators/plugin/install-flow-fixture.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-planning.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-flow.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/install.messaging.test.ts
  - test/orchestrators/plugin/list-candidate-row.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/list-orphan-fold.test.ts
  - test/orchestrators/plugin/marketplace-seed.ts
  - test/orchestrators/plugin/materialize-latest.test.ts
  - test/orchestrators/plugin/mcp-verdict-read.test.ts
  - test/orchestrators/plugin/operations.test.ts
  - test/orchestrators/plugin/optional-dependencies.test.ts
  - test/orchestrators/plugin/own-manifest-read.test.ts
  - test/orchestrators/plugin/plugin-details.test.ts
  - test/orchestrators/plugin/prune-rollback.test.ts
  - test/orchestrators/plugin/prune.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/reinstall-record.test.ts
  - test/orchestrators/plugin/reinstall-targets.test.ts
  - test/orchestrators/plugin/reinstall.messaging.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/orchestrators/plugin/seed-unconstrained-target.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/uninstall.messaging.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-cascade.test.ts
  - test/orchestrators/plugin/update-constraint-gate.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/plugin/update-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/plugin/update.messaging.test.ts
  - test/orchestrators/reconcile/apply-outcomes.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/autoapply-setting.test.ts
  - test/orchestrators/reconcile/catalog-change-step.test.ts
  - test/orchestrators/reconcile/catalog-changes.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/orchestrators/reconcile/delisted-plugins.test.ts
  - test/orchestrators/reconcile/dependency-verdict.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/orchestrators/reconcile/option-withhold.test.ts
  - test/orchestrators/reconcile/pending.test.ts
  - test/orchestrators/reconcile/plan.test.ts
  - test/orchestrators/reconcile/read-pass.test.ts
  - test/orchestrators/reconcile/reconcile.messaging.test.ts
  - test/orchestrators/reconcile/types.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/start-limits.test.ts
  - test/orchestrators/run-settings/tool-call-doubles.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/orchestrators/scope-fanout.test.ts
  - test/orchestrators/scope-state-seeds.ts
  - test/orchestrators/skill-alias-state.test.ts
  - test/orchestrators/typed-expansion.test.ts
  - test/orchestrators/types.test.ts
  - test/persistence/agents-index-schema.test.ts
  - test/persistence/config-write-back.test.ts
  - test/persistence/state-io.test.ts
  - test/shared/completion-cache.test.ts
  - test/shared/display-text.test.ts
  - test/shared/errors.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-present.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
  - test/shared/notify-context.test.ts
  - test/shared/notify-reasons.test.ts
  - test/shared/probe-classifiers.test.ts
findings:
  critical: 10
  warning: 1
  info: 0
  total: 11
  necessity: 0
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-12-29T12:42:58Z
**Depth:** standard
**Files Reviewed:** 384
**Status:** issues_found

## Summary

The highest-risk defect can delete a plugin’s data when apply retries a rename under a marketplace alias. Other failures can leave a working plugin removed, lose a local setting, or install dependencies that the user explicitly turned off. Resolve the ten blockers before shipping.

The review covered the supplied TypeScript and MJS diff from `564919be0` through `1639500be`. I scanned full files with the TypeScript syntax tree, traced changed call paths through their callers, persistence and tests, and checked the first three findings with in-memory planner or config calls. The remaining findings come from source tracing. I did not rerun the full behavioral suite.

## Structural Findings (fallow)

- **Verdict** — WARNING from Fallow 3.58.0. The supplied audit used the broader 563-file comparison from the merge base with origin/main (`a5e2ca234`) to `8fb85adc6`.
- **Complexity** — 161 findings, including 38 introduced and 123 inherited. Of the inherited findings, 20 worsened. The maximum cyclomatic complexity was 20. The audit includes `installPluginWithTransaction` at `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts:735`.
- **Dead code and duplication** — Zero dead code issues and zero duplicate groups. The structural totals are separate from the narrative counts.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: An interrupted rename through a marketplace alias can delete plugin data

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:49-72`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:128-141`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:487-496`, `extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts:1456-1465`, `extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts:1725`

**Issue:** Suppose the config calls a marketplace `alias` and its source matches the record `mp`. After the key write succeeds and before uninstall completes, the only declaration is `next@alias` and the old installed record is `old@mp`. The retry builds `next@mp` from an uninstall candidate with no key. The failed lookup drops the rename. In an in-memory planner check, this produced an ordinary uninstall without `keepData` and no install for a disabled destination. Using `next@mp` in the same test produced `keepData: true` and a disabled replacement. Uninstall defaults to deleting the data directory. An enabled replacement also loses its preview protection.

**Fix:** Resolve the destination through the same source claims used for declared candidates. Retain the physical key for the config lookup and the recorded marketplace for state. Exercise retries after the key write with both enabled and disabled alias declarations and assert that the old data survives.

### CR-02: A failed disabled replacement cannot be recovered with apply

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:311-338`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:364-395`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:1522-1527`, `extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts:512-536`

**Issue:** When an installed disabled plugin moves, the first run rewrites its key, removes the old record and schedules the new disabled install. If staging then fails, only `next@mp: { enabled: false }` remains. The next plan has no old record from which to build the replacements map. The ordinary planner deliberately skips disabled declarations that have no record. An in-memory check produced no pending install for that state. Removing the obstruction and running apply again therefore leaves the plugin missing, contrary to D-CPL5-09.

**Fix:** Preserve the pending replacement and its declared setting across removal until installation commits, or restore a retryable old installation on failure. Extend the blocked-skill retry scenario to a disabled installation. Keep the separate rule for never-installed disabled declarations.

### CR-03: A many-to-one rename can reverse a local disable choice

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/persistence/config-write-back.ts:251-269`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:56-65`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts:254-266`, `extensions/pi-claude-marketplace/persistence/config-merge.ts:118-130`

**Issue:** The merged map keeps base insertion order when local entries override existing keys. Both physical files then apply moves in that single order. With `a` and `b` both renamed to `next`, a base ordered `a,b` and a local file ordered `b: false,a: true`, the local output from the config helpers was `next: true`. The first old key in that layer was disabled. Its declaration is discarded even though D-CPL5-09 makes it the winner.

**Fix:** Index changes by source key and iterate each original file in its own order. Reserve pre-existing destinations first, then keep the first source encountered per destination at its original position. Test opposite layer orders with differing settings and verify the plan matches the written files.

### CR-04: Replacement previews miss conflicts between incoming components

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts:58-76`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts:124-132`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts:614-616`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts:669-695`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1148-1168`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1446-1467`

**Issue:** Each incoming plugin is checked against an installation snapshot. Successful previews reserve no names for the next member. For example, the replacement and a new required dependency can both use manifest name `shared` and provide skill `check`. Both checks pass when the name is initially free. After the key write and uninstall, the dependency stages first and the real install rejects the root against the updated state. Rolling back this cascade cannot restore the previous installation. Two simultaneous replacements can also pass independent previews with the same generated name.

**Fix:** Accumulate projected ownership for distinct incoming plugins across the required graph and accepted moves in the scope. Exclude the allowed outgoing owners. Replan on a conflict before writing keys. Cover a root colliding with a dependency and two renamed roots colliding with one another.

### CR-05: MCP ownership conflicts surface only after the old plugin is removed

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1148-1168`, `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:1692-1695`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:1771-1790`, `extensions/pi-claude-marketplace/bridges/mcp/stage.ts:563-582`, `extensions/pi-claude-marketplace/bridges/mcp/stage.ts:181-202`

**Issue:** The replacement preview checks generated skills, commands, agents and workflows. The common conflict guard explicitly excludes MCP. A foreign server definition already occupying the replacement’s generated key in the adapter therefore passes preview. Staging later calls the bridge collision check and rejects that same known owner after apply has changed the declaration and removed the working plugin. D-CPL5-09 requires checking component ownership before that point.

**Fix:** Share the read-only MCP ownership check with preview. Use the same generated keys, overlays and source precedence as staging and account for the outgoing plugin’s own entries. Test a pre-existing foreign server and assert the old record, declaration and adapter remain intact.

### CR-06: A failed post-add read or config write does not stop the scope

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts:165-169`, `extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts:197-237`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:1522-1533`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:875-915`

**Issue:** After adding marketplaces, the fresh read may return invalid outcomes and no plan, for example if a config became invalid during the add. The early return leaves the original install list in place. A failed key write instead returns an empty install list. The caller treats that as success with no work and proceeds to toggles and, during reset, a fresh pass over disabled entries. A failure writing the local file after a successful base write can therefore still cause installs from the partially changed config.

**Fix:** Return a distinct scope failure from the post-add step if the read fails, the plan is unavailable or the write fails. Propagate it through apply and convergence so no later mutations run for that scope. Test a fresh invalid config and a failed second-layer write during reset, with a disabled plugin waiting to install.

### CR-07: A cold optional Git plugin can install without its required dependencies

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:254-263`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts:399-429`, `extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts:125-140`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts:1741-1758`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts:1911-1949`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts:898-907`

**Issue:** For an uncached Git plugin whose catalog omits dependencies, the filesystem-only graph walk falls back to the empty catalog declaration. The named install path materializes that root before walking. The optional path enters the cascade directly. Its later release preview can fetch the copy, but a compatible engine returns the original walk without rereading the newly available manifest. An optional `helper` requiring `lib` only in its own plugin.json can thus land enabled with no `lib`. A warm cache changes the result.

**Fix:** After marketplace authorization, materialize the selected cold root before resolving the optional graph and share the clone probe with staging, or repeat the walk when the declaration first becomes available. Test cold and warm installs with a required library both present and missing. A missing library must leave the helper out and the parent installed.

### CR-08: An optional branch can reinstall a declined required member

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:294-320`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts:414-420`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts:1237-1268`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts:1305-1332`

**Issue:** An optional uninstall can leave `lib@mp` disabled in config with no record. If a later parent lists optional `helper` and helper requires `lib`, the config check covers only helper. The cascade’s disabled check considers installed records. It schedules the missing library as a fresh install, undoing the user’s refusal through an optional branch. The same gap applies to imported off choices that have no installed record.

**Fix:** Carry effective config and import refusals into the optional graph check, including fresh required members. Skip the optional branch with the dependency-off reason before staging when such a refusal applies. Retain the separate rules for explicitly requested installs. Test a removed library that is required by a new optional child.

### CR-09: Optional dependency checks miss disabled choices under marketplace aliases

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:145-155`, `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:294-305`, `extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts:498-505`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:2283-2290`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:2311-2320`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:2369-2376`

**Issue:** Reconciliation can match a declared marketplace alias to a differently named record by source. Optional resolution instead looks up the recorded key directly in the physical merged config. A same-marketplace listing of `helper@mp` therefore ignores a valid `helper@alias` with `enabled: false`. Import repairs also use the raw key for turned-off optional plugins while other repairs translate the marketplace name. The declaration check drops that repair when only the alias exists.

**Fix:** Normalize config choices with the same marketplace source claims as reconciliation. Translate refused import keys back through the target layer’s declared marketplace name before checking and writing the patch. Exercise a same-source alias on import and on a later parent update.

### CR-10: Import forgets declined optional plugins beyond the first round

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:375-395`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts:1233-1242`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1309-1322`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:2311-2320`

**Issue:** Consider importing enabled `app` and disabled `extra` into a fresh scope where app optionally installs helper and helper optionally lists extra. The second round correctly skips extra and annotates helper’s row. The return value filters declines to the original parents, and only that filtered set supplies the keys persisted by import. No disabled key for extra survives. A later update of helper can install it.

**Fix:** Separate the root row’s display notes from a deduplicated set of all declined keys encountered in every round. Pass the latter to the import repair filter, even when the root has no note. Check the saved file and a subsequent helper update in the nested import scenario.

## Warnings

### WR-01: Optional staging diagnostics can be attributed to the wrong marketplace

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts:224-237`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:641-658`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:986-995`

**Issue:** The collector records only the bare plugin name and emits diagnostics only for members with warnings. The consumer matches the first diagnostic to the first row with that bare name. If `helper@one` installs cleanly and `helper@two` warns, the first row consumes the second row’s warning. This produces misleading per-plugin diagnostics in apply’s missing-dependency path.

**Fix:** Carry the full plugin key alongside the warnings and match by that key, or attach warnings directly to the corresponding optional row. Test two same-named plugins from different allowed marketplaces with a warning only on the second.

---

_Reviewed: 2026-12-29T12:42:58Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
