---
phase: 10-skill-frontmatter-hooks
reviewed: 2026-12-21T14:50:28Z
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
  critical: 0
  warning: 1
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 10: Code Review Report

**Reviewed:** 2026-12-21T14:50:28Z
**Depth:** standard
**Files Reviewed:** 91
**Status:** issues_found

## Summary

The initial review covered the 91 listed paths from `7de59442` through `551c21c4`. This second pass reviewed all five implementation and test files changed since then through `9e1af396`. Both critical findings are resolved. The original performance warning remains for maintainer review. The full check runs separately.

## Structural Findings (fallow)

The supplied audit at `551c21c4` compares against `261a45c0`, which predates the phase. Filtering by the 91 paths gives 32 complexity warnings based on estimated coverage and complexity (CRAP score). Fallow labels 7 introduced, 9 worsened and 16 inherited. The introduced sites are `bridges/hooks/event-router.ts` lines 437 and 1942 and `index.ts` line 138 under `extensions/pi-claude-marketplace/`, plus `features/lib/hook-files.ts:573`, `test/domain/plugin-resolver.test.ts:249`, `test/bridges/hooks/dispatch-exec.test.ts:510` and `test/bridges/hooks/event-adapters.test.ts:275`. These estimates do not establish Phase 10 regressions. No dead code, clone groups or diff-risk findings fall within scope. The counts above cover narrative findings.

## Narrative Findings (AI reviewer)

## Resolved findings

**CR-01** — `b49e3b2d` uses the same append-ordered session history for both boundary detection and replay (`extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts:389-407`). Pi's `getEntries()` includes entries on branches left behind after navigation. The regression tests change the branch in a real in-memory session and append a new message. They cover a spend, a refused restart, a boundary, a live start and a resume. The replay still checks trust, ownership and the hook digest.

**CR-02** — `9e1af396` applies the runtime's `forkFrontmatterOf` rule to each skill before extracting hooks (`extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts:23-28`). A forked skill installs without partial consent and retains its separate companion warning. The mixed-plugin test checks that an inline skill still contributes one dropped event.

## Warnings

### WR-01: Listing 2,000 skills took 3.55 times as long

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts:45-51`
**Related:** `extensions/pi-claude-marketplace/domain/skill-discovery.ts:368-370,409-411`, `.planning/phases/10-skill-frontmatter-hooks/10-13-SUMMARY.md:105-121`

**Issue:** The recorded median for `loadPluginListPayload` rose from 691.78 ms at `86285927` to 2,456.10 ms at `a256bae1`, above the 2× review threshold. Each revision ran three times on 200 plugins with ten skills each. Every plugin had dropped hooks. Discovery reads each skill for its name and resolution reads it again for hooks. The follow-up experiment at `9e1af396` measured 1,990 ms versus 597 ms with dropped hooks and 1,935 ms versus 553 ms with supported hooks. Discovery alone took 1,536 ms and 1,496 ms respectively. Temporary code that reused the parsed frontmatter took 1,621 ms and 1,573 ms. Those runs overlapped the full check.

**Fix:** Review the remaining discovery cost before changing production code. The experiment bypassed the injected reader. Any production change should preserve reader behavior, naming and shadowing and repeat both measurements under isolated load. The original plan requests maintainer review above 2×. Scratchpad entry 10.115 records the follow-up.


---

_Reviewed: 2026-12-21T14:50:28Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
