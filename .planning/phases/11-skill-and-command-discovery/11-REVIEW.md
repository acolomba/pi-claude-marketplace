---
phase: 11-skill-and-command-discovery
reviewed: 2026-12-30T22:31:57Z
depth: standard
files_reviewed: 78
files_reviewed_list:
  - CHANGELOG.md
  - docs/hooks-compatibility.md
  - docs/parity/README.md
  - docs/parity/agents.md
  - docs/parity/hook-running.md
  - docs/parity/skill-and-command-fields.md
  - docs/parity/skills.md
  - docs/research/claude-user-invocable.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/discover.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/commands/discover.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/hooks/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/types.ts
  - extensions/pi-claude-marketplace/domain/component-paths.ts
  - extensions/pi-claude-marketplace/domain/component-target.ts
  - extensions/pi-claude-marketplace/domain/fork-plan.ts
  - extensions/pi-claude-marketplace/domain/hooks-composition.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-discovery.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/user-invocable.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/shared/frontmatter-size.ts
  - extensions/pi-claude-marketplace/shared/fs-utils.ts
  - features/agent/listing.feature
  - features/hook/sources.feature
  - features/plugin/info.feature
  - features/skill/aliases.feature
  - features/skill/fork.feature
  - features/skill/frontmatter.feature
  - features/skill/listing.feature
  - features/skill/run-effort.feature
  - features/slash-command/aliases.feature
  - features/slash-command/listing.feature
  - features/slash-command/manifest-forms.feature
  - features/slash-command/model-runs.feature
  - features/step_definitions/skill/listing.steps.ts
  - parity/agents.json
  - parity/hook-running.json
  - parity/skill-and-command-fields.json
  - parity/skills.json
  - test/bridges/agents/discover.test.ts
  - test/bridges/agents/skill-preload.test.ts
  - test/bridges/commands/discover.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/hooks/stage.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/component-paths.test.ts
  - test/domain/component-target.test.ts
  - test/domain/fork-plan.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/skill-discovery.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-source-frontmatter.test.ts
  - test/edge/skill-aliases.test.ts
  - test/orchestrators/command-invocation.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/skill-alias-state.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/shared/frontmatter-size.test.ts
  - test/shared/fs-utils.test.ts
findings:
  critical: 2
  warning: 0
  info: 0
  total: 2
  necessity: 0
status: issues_found
---

# Phase 11 Code Review Report

**Reviewed:** 2026-12-30T22:31:57Z
**Depth:** standard
**Files Reviewed:** 78
**Status:** issues_found

## Summary

I reviewed the working tree against `84f02bac5` for PSKL-01, PSKL-06, PSKL-09 and PHRN-05. I traced discovery through staging, invocation, info and Pi autocomplete. I used Node 26.15.1 for in-memory probes. The phase owner runs Cucumber and the full suite separately. This report covers the snapshot above, including untracked source files. It excludes issues already corrected during review.

The revised code protects exact hidden names on Enter, checks the root skill and conventional links, preserves linked agent names in workflow previews, and creates the staged skill file exclusively. It also excludes oversized commands from skill-name reservations, ignores unreadable candidates in that probe and omits oversized forks from info. The repeated probes confirmed the fixes for explicit YAML keys, anchored boolean words, descriptions and argument hints. Two cases remain.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A second oversized command header aborts the plugin

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/commands/staged-command.ts:161-168`
**Related:** `extensions/pi-claude-marketplace/bridges/commands/discover.ts:573-585`, `extensions/pi-claude-marketplace/bridges/commands/stage.ts:215-239`, `test/bridges/commands/staged-command.test.ts:1205-1217`
**Issue:** With a malformed first block containing `bad: 'one' two` and a second block containing `context: fork` and a 65,537-byte description, the inline probe found one command and no warnings. The revised recovery code prevents the oversized fork from taking effect but throws `BridgeStagingError` with a message saying the command was skipped. The caller aborts staging and cleans up every command, including valid siblings. The new unit test requires that exception. D-CPL11-03 specifies a per-file skip.
**Fix:** Apply the cap to each header that recovery would promote before admission and name reservation. Return the normal skip warning, retain valid siblings and test both file and inline sources. A valid first header must still allow a long body.

### CR-02: Rewriting a skill name can leave other aliases unresolved

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts:229-243,278-310`
**Related:** `extensions/pi-claude-marketplace/bridges/skills/stage.ts:346-376`
**Issue:** The probe parsed `name: &x high`, `metadata: *x` and `effort: *x` successfully. The run-field loop expanded the effort alone. Replacing the name removed the anchor, and the verification parse in `rewriteFrontmatterName` threw an unresolved-alias error. A nested `hooks` command referencing the same anchor failed identically. Adding description and argument hint to the field list fixed those specific keys, leaving this failure for other aliases.
**Fix:** Resolve all references to an anchor that the rewrite removes. Use the existing parsed-field fallback when another dependent remains. Test the staged name and effort together with nested hooks and arbitrary metadata.

---

_Reviewed: 2026-12-30T22:31:57Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_

## Resolution

- CR-01. Discovery and name reservation check each promoted command header. Direct tests cover recovery and valid siblings. Staging rechecks changed sources.
- CR-02. When a replaced field defines an anchor used elsewhere, the rewrite uses the parsed map. Direct tests cover metadata and nested hooks.
