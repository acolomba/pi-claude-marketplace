---
phase: 10-skill-frontmatter-hooks
reviewed: 2026-12-21T14:28:29Z
depth: standard
files_reviewed: 91
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts
  - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
  - extensions/pi-claude-marketplace/bridges/skills/index.ts
  - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/bridges/skills/types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/skill-discovery.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks.ts
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-hooks.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - features/hook/idle-notification.feature
  - features/hook/lifecycle.feature
  - features/lib/hook-files.ts
  - features/skill/frontmatter.feature
  - features/skill/hooks.feature
  - features/skill/run-effort.feature
  - features/step_definitions/skill/frontmatter-hooks.steps.ts
  - test/architecture/config-state-consistency.test.ts
  - test/architecture/cross-op-convergence.test.ts
  - test/architecture/declared-component-path-overlap.test.ts
  - test/architecture/hooks-async-rewake.test.ts
  - test/architecture/hooks-if-field.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-env.test.ts
  - test/bridges/hooks/idle-notification.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/routing-state.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/skill-hook-overlay.test.ts
  - test/bridges/hooks/spawn-helpers.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/subagent-start.test.ts
  - test/bridges/skills/index.test.ts
  - test/bridges/skills/skill-names.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/components/hooks/claude-hook-events.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/skill-discovery.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-hooks.test.ts
  - test/domain/skill-source-frontmatter.test.ts
  - test/edge/handlers/marketplace/remove.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-hooks.test.ts
  - test/edge/skill-read.test.ts
  - test/index.test.ts
  - test/integration/marketplace-layer-remove.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/skill-hooks-entry.test.ts
  - test/orchestrators/skill-hooks.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/shared/errors-bridges.test.ts
findings:
  critical: 2
  warning: 1
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 10: Code Review Report

**Reviewed:** 2026-12-21T14:28:29Z
**Depth:** standard
**Files Reviewed:** 91
**Status:** issues_found

## Summary

Reviewed the explicit Phase 10 scope from `7de59442` through `551c21c4`. Two defects block release. Session tree navigation can restore expired hooks, and forked skills can prevent installation. The recorded list slowdown needs maintainer review.

The refused-restart fix at `e55f7c15` retires prior identities for the same scope and skill when the state read fails or the plugin is disabled. The focused session and entry tests passed with the filesystem symlink case excluded. Only planning records changed after that commit. I used an in-memory Pi session to check branch navigation and an injected skill reader to check resolution. I did not rerun the full suite or benchmark.

## Structural Findings (fallow)

The supplied audit at `551c21c4` compares against `261a45c0`, which predates the phase. Filtering by the 91 paths gives 32 complexity warnings based on estimated coverage and complexity (CRAP score). Fallow labels 7 introduced, 9 worsened and 16 inherited. The introduced sites are `bridges/hooks/event-router.ts` lines 437 and 1942 and `index.ts` line 138 under `extensions/pi-claude-marketplace/`, plus `features/lib/hook-files.ts:573`, `test/domain/plugin-resolver.test.ts:249`, `test/bridges/hooks/dispatch-exec.test.ts:510` and `test/bridges/hooks/event-adapters.test.ts:275`. These estimates do not establish Phase 10 regressions. No dead code, clone groups or diff-risk findings fall within scope. The counts above cover narrative findings.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Navigating the session tree can revive a spent or expired hook

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts:389-406`
**Related:** `extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts:60-79`, `extensions/pi-claude-marketplace/edge/skill-hooks.ts:12-18`

**Issue:** Replay reads only the current leaf's ancestors. Pi changes that leaf on `/tree` and emits `session_tree` without starting a session (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:3522-3558`). The live overlay remains unchanged until reload. A new prompt on the earlier branch makes subsequent reloads lose any later spend, removal or resume boundary on the abandoned branch. A command that should have expired can run again without another skill invocation, contrary to D-RG10-02 and R3.

I appended a start, an assistant message, a spend and a boundary to Pi's in-memory SessionManager. The production replay helpers returned one spent slot before the boundary and no starts after it. Branching back to the assistant message returned one live start with zero spent slots. The same loss of history can hide the removal written by `e55f7c15`. The owner and digest checks still pass for an unchanged, enabled plugin.

**Fix:** Use the session's append-ordered `getEntries()` for both boundary detection and replay. Keep the existing trust, ownership and digest checks. Add tests that branch before a spend, a refused restart and a resume boundary, append a message and reload. Assert that the first hook stays spent and the other two stay absent. Also verify that navigating before a start preserves a session-wide live hook.

### CR-02: A forked skill can incorrectly require partial installation

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts:16-23,50-67`
**Related:** `extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts:106-114`, `extensions/pi-claude-marketplace/domain/fork-plan.ts:33-39`

**Issue:** The resolver extracts hooks from every discovered skill before checking whether the skill forks. R10 excludes all hooks on a forked skill, and R4 requires consent only for hooks Claude Code would run. With `context: fork` and one `PreSkillShellCommand` command, the resolver returned `unsupported: ["hooks"]` and a dropped event. This can block install or update without `--partial` and misreport the skill in `info`. Runtime already excludes this skill.

**Fix:** In `skillHooksValue`, return `undefined` when `forkFrontmatterOf(frontmatter) !== undefined` before extracting hooks. Test the same unsupported event with and without `context: fork`. Only the inline skill should require consent. Include a mixed plugin to ensure a fork cannot suppress another skill's drops.

## Warnings

### WR-01: Listing 2,000 skills took 3.55 times as long

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts:40-46`
**Related:** `extensions/pi-claude-marketplace/domain/skill-discovery.ts:368-370,409-411`, `.planning/phases/10-skill-frontmatter-hooks/10-13-SUMMARY.md:105-121`

**Issue:** The recorded median for `loadPluginListPayload` rose from 691.78 ms at `86285927` to 2,456.10 ms at `a256bae1`, above the 2× review threshold. Each revision ran three times on 200 plugins with ten skills each. Every plugin had dropped hooks. Discovery reads each skill for its name and resolution reads it again for hooks. The measurement does not isolate the contribution of either read or establish the cost for supported-only catalogs.

**Fix:** Profile discovery, parsing and hook classification separately. Measure a version that reuses the parsed frontmatter within a single resolution while retaining first-wins naming and shadowing. Repeat the recorded benchmark and a supported-only control before deciding whether to accept the remaining cost.

---

_Reviewed: 2026-12-21T14:28:29Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
