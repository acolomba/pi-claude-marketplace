---
phase: 16-output-styles-and-the-main-agent
reviewed: 2026-12-31T06:24:28Z
depth: standard
files_reviewed: 104
files_reviewed_list:
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/parity/README.md
  - docs/parity/agents.md
  - docs/parity/commands.md
  - docs/parity/hook-input.md
  - docs/parity/manifest.md
  - docs/parity/plugin-components.md
  - docs/parity/settings-and-variables.md
  - docs/parity/skills.md
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/manifest-fields.ts
  - extensions/pi-claude-marketplace/domain/output-styles.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/unsupported-components.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/style.ts
  - extensions/pi-claude-marketplace/edge/main-agent.ts
  - extensions/pi-claude-marketplace/edge/output-styles.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/installed-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/main-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/output-styles.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/style-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-listing.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - features/agent/main-session.feature
  - features/lib/pi-rpc.ts
  - features/lib/published-marketplace.ts
  - features/lib/upstream/subagents.ts
  - features/plugin/apply.feature
  - features/plugin/help.feature
  - features/plugin/import.feature
  - features/plugin/info.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/list-filters.feature
  - features/plugin/list.feature
  - features/plugin/model-tools.feature
  - features/plugin/output-styles.feature
  - features/plugin/partial-install.feature
  - features/plugin/pending.feature
  - features/plugin/search.feature
  - features/plugin/state-generation-refusal.feature
  - features/plugin/update-dependencies.feature
  - features/plugin/update.feature
  - features/skill/listing-budget.feature
  - features/step_definitions/agent/main-session.steps.ts
  - features/step_definitions/plugin/publishing.steps.ts
  - features/support/world.ts
  - parity/agents.json
  - parity/commands.json
  - parity/hook-input.json
  - parity/manifest.json
  - parity/plugin-components.json
  - parity/settings-and-variables.json
  - parity/skills.json
  - scripts/check-parity-ledger.mjs
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/flag-catalog-drift.test.ts
  - test/bridges/agents/stage.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/output-styles.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/unsupported-components.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/style.test.ts
  - test/edge/main-agent.test.ts
  - test/edge/output-styles.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/scope-roots-gate.test.ts
  - test/edge/state-generation-gate.test.ts
  - test/index.test.ts
  - test/live-uat/manifest-absence-canary.mjs
  - test/live-uat/search-timing.mjs
  - test/live-uat/workflow-storage-canary.mjs
  - test/orchestrators/installed-plugins.test.ts
  - test/orchestrators/main-agent.test.ts
  - test/orchestrators/output-styles.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/orchestrators/reconcile/pending.test.ts
  - test/orchestrators/reconcile/style-setting.test.ts
  - test/orchestrators/skill-listing.test.ts
  - test/persistence/config-io.test.ts
  - test/persistence/config-merge.test.ts
  - test/platform/mock-pi.ts
  - test/platform/pi-api.test.ts
findings:
  critical: 3
  warning: 0
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 16: Code Review Report

**Reviewed:** 2026-12-31T06:24:28Z
**Depth:** standard
**Files Reviewed:** 104
**Status:** issues_found

## Summary

Static review of `8aed34603..4f36690a3` found two gaps in main-agent permissions and a skill budget calculated for the wrong model. The parent workflow owns test execution.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Main-agent MCP grants can include another server and exclude the intended one

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/main-agent.ts:30-49`
**Issue:** A whole-server grant uses a string prefix for both tool selection and call authorization. The selector `mcp:plugin_demo_db` accepts `mcp__plugin_demo_db__private__query` from the distinct server `db__private`. Conversely, `mcp:plugin_demo_my-db` rejects the intended `mcp__plugin_demo_my_db__query`. The built-in implementation folds hyphens, and it shortens long tool names with a hash that the per-tool branch also omits. See `extensions/pi-claude-marketplace/domain/mcp-implementation.ts:154-202` and `extensions/pi-claude-marketplace/domain/name.ts:772-795`.
**Fix:** Match the registered server identity exactly for whole-server grants. Share the existing MCP naming logic for individual tools. Refuse ambiguous matches and cover overlapping names, hyphens and long names in both selection and call checks.

### CR-02: The main agent keeps skills excluded by its tool list

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/main-agent.ts:57-67`
**Issue:** `tools: Read` and an omitted tool list with `disallowedTools: Skill` both generate `inheritSkills: false` under `extensions/pi-claude-marketplace/bridges/agents/convert.ts:471-480,642-650`. The main-agent reader only takes tool names and exclusions. Pi still lists skills whenever read or bash remains, so this agent gets the skill names, instructions for invoking them and file locations. With an omitted list it also keeps the command tool. This violates the skill permission described in `parity/agents.json:516-524`.
**Fix:** Carry the generated skill permission into the main session. Suppress the inherited skill list when denied and apply the existing Skill limit to model-initiated skill reads and commands. Test both denied forms and a positive Read plus Skill case.

### CR-03: Typed model overrides use the previous model's skill budget

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/skill-listing.ts:44-52,116`
**Issue:** The listing reads the session model at `before_agent_start` in `extensions/pi-claude-marketplace/index.ts:498`. A matching typed command or skill waits for `message_start` before applying its own model in `extensions/pi-claude-marketplace/edge/run-settings.ts:160-168` and `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:568-573,585-601`. A switch from a 200,000-token session to a 30,000-token run therefore permits 8,000 characters instead of 1,200. A 2,000-character list with descriptions that could be removed stays intact.
**Fix:** Use the pending typed start's target model when computing the prompt budget, preserving the fixed environment override. Cover a typed start with a smaller window and the next ordinary turn on the restored model.

---

_Reviewed: 2026-12-31T06:24:28Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
