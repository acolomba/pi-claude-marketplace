---
id: SEED-261212-hfz
status: closed
outcome_kind: implemented
outcome: "implemented: PR 390 raised the floor to 0.91.0 and ported the scenarios (D-CPR-03), and PR 391 moved the Agent limits, hooks and usage to the split tools"
planted: 2026-12-12
planted_during: between milestones (after new-backwards-compatibility)
trigger_when: a pi-subagents release after 0.90.0 whose changelog contains the tool split (subagent with action refused, subagent_agents, advertise field removed)
scope: small
---

# SEED-261212-hfz: Adopt the pi-subagents tool split

## Why This Matters

The pi-subagents `[Unreleased]` changelog at origin/HEAD 5781b594 (2026-12-11) splits the `subagent` tool. A call to `subagent` with `action` is refused with a message that names the replacement, and agents are listed through `subagent_agents`. The agent `advertise` field and its prompt catalog are removed.

- Visible break on the next suite pin or floor bump: the `subagent {"action":"list"}` tool calls in `features/agent/lifecycle.feature` (lines 28-87) and every whole-list comparison under D-CF4-13 get a refusal in place of the agent list.
- Silent break: `advertise: true` (`extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts:463`, D-CF4-14) becomes an inert extra field. Bridged agents leave the parent's system-prompt catalog, and the model finds them through `subagent_agents` instead.
- Users are not broken at once: `subagent` stays registered, so the soft-dependency probe (`platform/pi-api.ts:240`) still detects pi-subagents.

Found by the 2026-12-12 dependency release review (analyze-dependency-releases), from the notes only for the refusal, verified on origin/HEAD for `advertise` (`src/agents/agents.ts:2366-2368` keeps unknown keys as `extraFields`).

## When to Surface

**Trigger:** a pi-subagents release after 0.90.0 whose changelog contains this tool split.

## Scope Estimate

**Small**: port the scenario tool calls and list comparisons, drop or record `advertise: true` and revisit D-CF4-14, update `docs/mcp-compatibility.md:407` (`bg_wait` and `subagent_supervisor` removed, `subagent_wait` added) and `:470` (`subagent get` and `list` become `subagent_agents`).

## Breadcrumbs

- `features/agent/lifecycle.feature:28,35,44,51,59,66,80,87`
- `extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts:377,463`
- `docs/mcp-compatibility.md:407,470`
- `test/integration/optional-peer-suite-versions.json`
- Decisions D-CF4-13, D-CF4-14, D-CPR-01 in `.planning/PROJECT.md`
