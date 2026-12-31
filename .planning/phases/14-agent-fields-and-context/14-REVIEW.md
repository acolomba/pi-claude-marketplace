---
phase: 14-agent-fields-and-context
reviewed: 2026-12-30T16:13:58Z
depth: standard
files_reviewed: 73
files_reviewed_list:
  - CHANGELOG.md
  - docs/agents-compatibility.md
  - docs/mcp-compatibility.md
  - docs/parity/README.md
  - docs/parity/agents.md
  - docs/parity/skills.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/discover.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/fork-agent.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/edge/agent-model.ts
  - extensions/pi-claude-marketplace/edge/agent-request.ts
  - extensions/pi-claude-marketplace/edge/agent-runtime.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-context.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/platform/git-process.ts
  - extensions/pi-claude-marketplace/platform/git.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/agent/limits.feature
  - features/agent/options.feature
  - features/agent/source-fields.feature
  - features/lib/real-subagent-child.ts
  - features/lib/upstream/subagents.ts
  - features/mcp-server/agent-grants.feature
  - features/skill/fork.feature
  - features/step_definitions/agent/context.steps.ts
  - features/step_definitions/agent/limits.steps.ts
  - features/step_definitions/agent/runs.steps.ts
  - features/step_definitions/agent/source-fields.steps.ts
  - features/step_definitions/mcp-server/agent-grants.steps.ts
  - features/support/world.ts
  - parity/agents.json
  - parity/skills.json
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/discover.test.ts
  - test/bridges/agents/frontmatter.test.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/bridges/agents/stage.test.ts
  - test/bridges/skills/skill-names.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/fork-agent.test.ts
  - test/domain/name.test.ts
  - test/edge/agent-model.test.ts
  - test/edge/agent-request.test.ts
  - test/edge/agent-runtime.test.ts
  - test/index.test.ts
  - test/orchestrators/agent-context.test.ts
  - test/orchestrators/agent-models/agent-start.test.ts
  - test/orchestrators/agent-models/qualified-skills.test.ts
  - test/orchestrators/agent-models/scope-settings.test.ts
  - test/orchestrators/fork/fork-launch.test.ts
  - test/orchestrators/fork/plugin-agent.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/materialize-latest.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/platform/git-process.test.ts
  - test/platform/git.test.ts
findings:
  critical: 4
  warning: 2
  info: 0
  total: 6
  necessity: 0
status: issues_found
---

# Phase 14 Code Review Report

**Reviewed:** 2026-12-30T16:13:58Z
**Depth:** standard
**Files Reviewed:** 73
**Status:** issues_found

## Summary

Reviewed `0f29acf41..d2b379791` against the phase decisions and installed Pi and companion code. Four defects affect child turn limits and MCP restrictions. The review used the recorded focused checks. The coordinator owns combined checks. Deferred local memory and Git context when instructions are omitted follow D-CPL14-01 and D-CPL14-02.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Child settings can belong to a different agent

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/agent-runtime.ts:63-72,114-132`
**Issue:** The runtime repeats the lookup by name at the literal child cwd. A trusted project agent launched from a subdirectory can come from an ancestor's agents directory. The lookup reads the subdirectory's own index instead (`persistence/locations.ts:239-240`). It returns no settings or the same-named user row. Conversely, an explicit user selection can receive project settings. The launch resolver accounts for project roots, agent scope and file precedence in `orchestrators/agent-models/agent-start.ts:346-429`. Losing that selection can drop maxTurns and gateway restrictions or inject another agent's skills.
**Fix:** Bind the selected scope and generated file identity to each launch, including detached starts. Reuse the selection logic for child lookups and resolve project preloads against the selected project. Test a subdirectory launch, a user-only launch with colliding names and a shadowing file.

### CR-02: A retry can disable the turn limit

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/agent-runtime.ts:143-150`
**Issue:** A retryable provider error emits turn_end with no tool results. If that increments the counter to maxTurns, the handler does nothing. Pi retries via agent.continue() in the same run, without a new before_agent_start (`@earendil-works/pi-coding-agent/dist/core/agent-session.js:589-615,1591-1603,1681-1686`). Every subsequent tool turn exceeds the equality check and the loop can continue indefinitely.
**Fix:** Count completed turns, exclude failed attempts, and check the limit with >= on continuing tool turns. Test a retry at the boundary followed by another tool request, including a waiting fork.

### CR-03: The adapter gateway accepts a denied server from another plugin

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/agents/convert.ts:597-602`, `extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts:609-615`
**Issue:** For an agent in one plugin, a whole-server deny naming another plugin's server falls through to externalServer. It records the Claude server name. The adapter registers that server with an extra trailing underscore (`domain/name.ts:768-770`). The gateway compares the actual adapter key to the recorded name literally and allows it.
**Fix:** Resolve the external plugin server to its registered adapter key for the gateway and proxy exclusions while retaining support for user-defined keys. Exercise a real gateway call across two installed plugins with an allowed server as a control.

### CR-04: Adding a wildcard can restore an explicitly denied direct tool

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/agents/convert.ts:576-602`
**Issue:** With no allowlist, denying mcp__srv alone excludes srv_* on the adapter. Adding mcp__* skips the server branch entirely. The wildcard excludes only mcp and mcp__* (line 114), so srv_echo becomes available again. The adapter's default direct names are documented in `docs/agents-compatibility.md:230`.
**Fix:** Retain the explicit server's unprefixed direct exclusion even when all prefixed names are already excluded. Test both token orders and verify that adding the wildcard never restores an explicitly denied tool.

## Warnings

### WR-01: Mixed skill lists lose their declared order

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/agents/convert.ts:745-764,819-820`, `extensions/pi-claude-marketplace/edge/agent-runtime.ts:132-136`
**Issue:** Local skills are inlined into the agent body, then all qualified foreign skills are appended at launch. A list with a foreign prerequisite followed by a local instruction presents the two in reverse order. The current tests check each group separately.
**Fix:** Store ordered positions for remote preloads relative to the local sections and merge at launch. Assert the prompt order for an interleaved list with duplicates and a missing entry.

### WR-02: Runtime parity evidence stops at the generated file

**Severity:** WARNING
**File:** `features/agent/limits.feature:14-59`
**Issue:** The scenario linked by the parity ledger checks only installed text. It would still pass if the child ignored the window or if no Anthropic request received the cache lifetime. The owner tests simulate the event and model change, leaving the actual child integration unobserved by this scenario.
**Fix:** Keep the generated-file assertion and exercise a child with the local scripted provider. Check the emitted cache markers and compaction under a smaller window against an unchanged control.

---

_Reviewed: 2026-12-30T16:13:58Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
