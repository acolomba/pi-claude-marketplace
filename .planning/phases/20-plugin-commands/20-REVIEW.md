---
phase: 20-plugin-commands
reviewed: 2027-01-01T03:23:02Z
depth: standard
files_reviewed: 92
files_reviewed_list:
  - README.commands.es.md
  - README.commands.md
  - README.es.md
  - README.md
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/edge/browser/command-help.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts
  - extensions/pi-claude-marketplace/edge/json-command.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts
  - extensions/pi-claude-marketplace/orchestrators/content-options.ts
  - extensions/pi-claude-marketplace/orchestrators/discover.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/list.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-path.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-catalog.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-json.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/persistence/project-disables.ts
  - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-run.ts
  - features/plugin/autoapply.feature
  - features/plugin/browse.feature
  - features/plugin/disable.feature
  - features/plugin/enable.feature
  - features/plugin/errors.feature
  - features/plugin/help.feature
  - features/plugin/install-options.feature
  - features/plugin/install-source.feature
  - features/plugin/install.feature
  - features/plugin/json.feature
  - features/plugin/list-filters.feature
  - features/plugin/state-generation-refusal.feature
  - features/plugin/tui/help.feature
  - features/plugin/usage-errors.feature
  - features/step_definitions/plugin/json.steps.ts
  - features/support/world.ts
  - parity/commands.json
  - parity/settings-and-variables.json
  - test/architecture/flag-catalog-drift.test.ts
  - test/architecture/presentation-sink.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/edge/browser/command-help.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/configure.test.ts
  - test/edge/handlers/plugin/enable-disable.test.ts
  - test/edge/handlers/plugin/install.test.ts
  - test/edge/handlers/plugin/list.test.ts
  - test/edge/handlers/plugin/option-pairs.test.ts
  - test/edge/json-command.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/scope-roots-gate.test.ts
  - test/edge/state-generation-gate.test.ts
  - test/orchestrators/discover.test.ts
  - test/orchestrators/marketplace/list.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/install-catalog.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/list-json.test.ts
  - test/orchestrators/plugin/removal-preview.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/plan.test.ts
  - test/persistence/project-disables.test.ts
  - test/platform/hosted-manifest-fetch.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
findings:
  critical: 7
  warning: 1
  info: 0
  total: 8
  necessity: 0
status: issues_found
---

# Phase 20 Code Review Report

**Reviewed:** 2027-01-01T03:23:02Z
**Depth:** standard
**Files Reviewed:** 92
**Status:** issues_found

## Summary

Compared the staged and unstaged changes on features/gaps13 with cfaa75ab3. The review covers source, test, command documentation and parity records. It excludes generated parity pages and planning artifacts. In-memory checks reproduced the incorrect JSON identity, dropped marketplace error, configuration layer conflict and change in option parsing. The phase owner runs the full gates and Cucumber separately. During review the owner added a dependency check when restoring a user plugin and suppressed the options form for JSON enable. Those changes are outside the outstanding counts below.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: An install can use a replacement marketplace

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-catalog.ts:61-79`, `extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts:190-196,248-258`
**Issue:** The explicit source is checked before the installation lock, then the selection retains only plugin and marketplace names. A concurrent command can replace that marketplace or introduce a project marketplace before the install reads its state. The transaction in `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts:863-919` has no expected source to check. The requested plugin and its options can go to a different source.
**Fix:** Pass the expected source through the installation operation. Compare it with the actual record under lock before any promotion, materialization or option save, including the project fallback path. Test replacing the selected record between selection and transaction.

### CR-02: Marketplace extraction changes a missing configuration pair into a save

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts:81-115`
**Issue:** In `install demo --config --marketplace ./tools key=value`, stripping the source first makes the later pair the argument of the empty configuration flag. The original line is refused by takeConfigPairs. The shortened one is accepted, permitting a marketplace addition and an unintended option save.
**Fix:** Reject a marketplace token immediately following a pending configuration flag before removing tokens. Test both source spellings and assert no addition or save.

### CR-03: Project overrides can invalidate apply and reset

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts:2266-2312`
**Issue:** With a user installation and its marketplace declared only in project base, a project disable with --local writes a false entry without a local marketplace. The resulting config fails findLayerMarketplaceGaps at `extensions/pi-claude-marketplace/persistence/config-merge.ts:139-153`. This halts reconciliation and reset for the whole project. The converse layer ordering also creates a gap.
**Fix:** Handle visibility-only declarations consistently during pending, apply and reset, or refuse a conflicting write before changing config. Exercise both layer orders.

### CR-04: Restoring a local override can leave the plugin hidden

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts:2266-2296`
**Issue:** If both project layers declare enabled false, enable --scope project --local deletes only the local entry and reports success. The base declaration still suppresses the user plugin at reload. A local declaration with an omitted enabled field also inherits a base false but is treated as already enabled.
**Fix:** Check effective visibility after the proposed layer change and return an actionable refusal if the remaining declaration still masks the plugin.

### CR-05: Bulk disable misses dependencies installed through a local marketplace

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts:139-148`
**Issue:** A locally declared app can install a required library that has no declaration of its own. The traversal chooses base for this library even when only local declares its marketplace. After disabling the app, localOnlyMarketplaceRefusal at `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:915-927` rejects the library, so repeating disable --all leaves it enabled.
**Fix:** When neither layer declares a plugin, select local if only local declares the marketplace. Test a local app with a required library and verify both records.

### CR-06: A JSON install can identify a dependency as its target

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/json-command.ts:25-47`
**Issue:** A bare name or address has no full ID token to match. The fallback selects the final sorted row. The cascade already qualifies dependency names at `extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts:264,364`. With app followed by zlib@tools, the captured result returned pluginId `zlib@tools@tools`. Bulk updates can likewise inherit the final row as a fictitious single target.
**Fix:** Preserve the resolved root ID and scope from the command operation. Omit single-target fields for bulk commands. Test a bare root that sorts before its dependency.

### CR-07: JSON lists silently lose failed marketplaces

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/list-json.ts:69-73`, `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:773-784,1059-1061`
**Issue:** An unreadable catalog becomes a failed marketplace with an empty plugin array. The inventory ignores the header. A single failed marketplace produced an empty array in an in-memory check, indistinguishable from no installations. A named data-size request can report that a recorded plugin is missing.
**Fix:** Return one explicit failed result when a consulted marketplace fails or build the installed inventory directly from records and surface catalog failures where required. Cover a corrupt manifest with an installed plugin.

## Warnings

### WR-01: Bulk disable exposes preparation errors as host exceptions

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/enable-disable.ts:53-79`
**Issue:** An unreadable graph or invalid configuration causes disableTargets to throw at `extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts:111-118`. The bulk branch bypasses the single-plugin catch. Text hosts rethrow through `extensions/pi-claude-marketplace/shared/notification-dispatch.ts:228-232`, and explicit JSON loses the reason.
**Fix:** Catch preparation failures before mutating either scope and emit one redacted diagnostic naming the affected scope and configuration or plugin.

---

_Reviewed: 2027-01-01T03:23:02Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
