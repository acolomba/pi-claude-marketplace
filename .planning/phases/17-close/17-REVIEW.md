---
phase: 17-close
reviewed: 2026-12-24T03:22:38Z
depth: standard
files_reviewed: 40
files_reviewed_list:
  - docs/research/claude-agent-tool-lists.md
  - docs/research/claude-hook-config-syntax.md
  - docs/research/claude-hook-handler-types.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-mcp-tool-hooks.md
  - docs/research/claude-skill-fields-without-effect.md
  - docs/research/claude-skill-hooks.md
  - docs/research/claude-skill-run-settings.md
  - docs/research/parity-gaps/skills-commands.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - features/agent/invocation.feature
  - features/hook/agent-isolation.feature
  - features/lib/real-subagent-child.ts
  - features/mcp-server/agent-grants.feature
  - features/plugin/reinstall-earlier-installation.feature
  - features/plugin/subagent-child.feature
  - features/skill/hooks.feature
  - features/skill/run-tool-limits.feature
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/workflow/agent-restrictions.feature
  - test/bridges/agents/convert.test.ts
  - test/bridges/hooks/dispatch-prompt.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/tool-list.test.ts
  - test/fork-child.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/mcp-limits.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
findings:
  critical: 1
  warning: 0
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 17: Code Review Report

**Reviewed:** 2026-12-24T03:22:38Z
**Depth:** standard
**Files Reviewed:** 40
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

The review covers `503da0b9..b9caee72` under `extensions`, `features` and `test`, and the new claims in `docs/research/`. The guides under `docs/` are left out.

There is one critical finding. A skill or command that writes `disallowed-tools: *` without quote marks runs with no limit at all. Claude Code 2.1.357 refuses its tools. The judges themselves are sound: once a rule reaches them, no call was found that passes although a limit names it.

These paths were traced in the code, and no defect was found:

- the gateway `mcp` with `tool`, `action` and `server`, the namespace proxies, and adapter tools with no `mcp__` prefix
- `workflow` and `workflow_control` calls under `*`
- an inherited `*` and `mcp__*` in a background child, and the launch of a fork
- the agent hook's child, which keeps only `structured_output` under `*`
- the `once` mark for an approval and for an impossible stop condition
- `*` and `mcp__*` in an agent's `disallowedTools`, with and without a `tools` list

The 764 tests of the nine test files run for this review passed. The full check was not run, because it was already running in this checkout.

## Critical Issues

### CR-01: An unquoted `*` in `disallowed-tools` limits nothing

**Classification:** BLOCKER

**Files:**

- `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts:35` (the skills repair uses `colonRepairTrigger` only)
- `extensions/pi-claude-marketplace/bridges/skills/stage.ts:204` (the placeholder that replaces the frontmatter)
- `extensions/pi-claude-marketplace/bridges/commands/staged-command.ts:176-184` (commands have no repair, and the whole block is removed)

**Issue:** YAML reads a leading `*` as an alias, so `disallowed-tools: *` makes the whole frontmatter block fail to parse. A skill then gets a placeholder frontmatter, and a command loses its block. In both cases the limit is gone and the body still runs when the user types it. So the plainest way to write the rule of D-RG17-06 fails open, against D-RG5-04 ("a limit must not fail open").

The user gets one hint. The install row reads `installed` with the reason `malformed skill` or `malformed command`. It does not say that a tool limit was lost.

Claude Code repairs such a value and refuses the tools. Both programs were run with the same frontmatter:

| Frontmatter | Claude Code 2.1.357 | This extension |
| --- | --- | --- |
| skill, `disallowed-tools: *` | `Read`, `Write`, `Agent`, `Skill` and the MCP tool refused | `read`, `bash` and `pi_claude_marketplace_list` ran (scenario) |
| command, `disallowed-tools: *` | the same calls refused | the same three calls ran (scenario) |
| skill, `disallowed-tools: *, Bash` | the same calls refused | the block does not parse (parser call) |
| skill, `argument-hint: [a] [b]` and `disallowed-tools: "*"` | the same calls refused | the block does not parse (parser call) |
| skill, `disallowed-tools: [*]`, or a block list with the item `- *` | not refused | the block does not parse, so nothing is limited: the same result |

The scenario runs used "A skill that limits every tool has each call of its run refused, and the next prompt calls them again" with the quote marks removed, and the same scenario with a command file. The parser calls went through `parseSkillSourceFrontmatter` and `runSettingsOf`.

The fourth row shows that the cause is wider than `*`. Any value that breaks the block removes every limit in it, a plain `Bash` too. That part is older than this phase.

The agents bridge already handles the leading `*` through `AGENT_REPAIR_OPENER` (`bridges/agents/frontmatter.ts:148`). The backlog entry AGTREPAIRSET-01 is about agents only, so it does not record this gap. The plan 17-02 wrote the test value with quote marks, so no test covers the unquoted form.

**Fix:**

1. Let the skills repair accept a value that starts with `*`, and give commands the same repair before they fall back to `neutralizeCommandFrontmatter`. For example, move the agents trigger to `shared/frontmatter-repair.ts` and use it in all three places:

   ```ts
   // shared/frontmatter-repair.ts
   const YAML_REFUSED_OPENER = /^[*&!%@`]/;

   export function plainValueRepairTrigger(value: string): boolean {
     return colonRepairTrigger(value) || YAML_REFUSED_OPENER.test(value);
   }
   ```

2. For the fourth row, also repair a value such as `[a] [b]`. Quote only a value that does not parse on its own. If every value that starts with `[` were quoted, a valid `disallowed-tools: [Read, Bash]` in the same block would turn into one string and lose its limits.
3. When a block still does not parse and holds a `disallowed-tools` line, do not run the body as if it had no limit. Either refuse the start or limit every tool. This needs a decision, because it goes further than Claude Code does for `- *`.
4. Add two scenarios to `features/skill/run-tool-limits.feature`, one for a skill and one for a command, with the value unquoted. Add the first four rows above to `docs/research/claude-skill-run-settings.md`.

## Info

### IN-01: `mcp__*__*` is listed as not verified, and it now is

**File:** `docs/research/claude-skill-run-settings.md:358`

**Issue:** The page lists `mcp__*__*` under "Not verified". The code reads it as `mcp__*`, because `mcpLimit` in `limit-rules.ts` removes the ending `__*`. A run of Claude Code 2.1.357 with `disallowed-tools: mcp__*__*` gave the same result as `mcp__*`: `mcp__srv__echo` got `No such tool available`, and `Read` ran. So the code is right and only the page is behind.

**Fix:** Move `mcp__*__*` from "Not verified" to the table of measured rules. `*(x)` stays unverified.

---

_Reviewed: 2026-12-24T03:22:38Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
