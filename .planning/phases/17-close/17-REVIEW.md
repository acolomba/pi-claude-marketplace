---
phase: 17-close
reviewed: 2026-12-24T04:11:07Z
depth: standard
files_reviewed: 69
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
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/shared/frontmatter-repair.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/hook/agent-install.feature
  - features/hook/agent-isolation.feature
  - features/lib/real-subagent-child.ts
  - features/mcp-server/agent-grants.feature
  - features/plugin/reinstall-earlier-installation.feature
  - features/plugin/subagent-child.feature
  - features/skill/hooks.feature
  - features/skill/run-tool-limits.feature
  - features/slash-command/listing.feature
  - features/slash-command/run-tool-limits.feature
  - features/step_definitions/plugin/publishing.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/workflow/agent-restrictions.feature
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/frontmatter.test.ts
  - test/bridges/agents/skill-preload.test.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/hooks/dispatch-prompt.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/skill-discovery.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-source-frontmatter.test.ts
  - test/domain/tool-list.test.ts
  - test/fork-child.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/mcp-limits.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/shared/frontmatter-repair.test.ts
findings:
  critical: 3
  warning: 2
  info: 2
  total: 7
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

## Second pass

**Reviewed:** 2026-12-24T04:11:07Z
**Range:** `04df7e24..dce65569`, the fix of CR-01 and IN-01 (D-RG17-09)

CR-01 and IN-01 are fixed for the inputs that they name. The counts at the top hold both passes, so CR-02, CR-03, WR-01, WR-02 and IN-02 are open.

Two ways to lose a limit remain. An option value with a line break can now replace the limit of a command that parses, where the install was refused before. And two forms that Claude Code 2.1.357 repairs still make the block unreadable here.

No defect was found in these points:

- A source that parses at first keeps its bytes in the skill stage.
- `toolListEntries` gives the same `*` result as Claude Code for `*`, `*, Bash`, `[ * ]`, `[*]`, `[Read, *, Bash]` and `'["*"]'`. `[ * ]` and `'["*"]'` were measured for this pass, and the others are in the research page.
- Discovery, staging, `info` and the preload read a source through one function.

The 366 tests of seven test files of the fix passed. The full check and lint were not run.

### CR-02: An option value with a line break replaces or removes a tool limit

**Classification:** BLOCKER

**Files:**

- `extensions/pi-claude-marketplace/bridges/commands/staged-command.ts:287`
- `extensions/pi-claude-marketplace/bridges/skills/stage.ts:195-200`

**Issue:** The variables are now filled before the repair, and the repair keeps the last copy of a repeated key. So a line that a value brings in counts as a line of the author. This command parses, and its limit is valid:

```yaml
description: Guards the notes.
disallowed-tools: "*"
argument-hint: ${user_config.mode}
```

With the option value `a\ndisallowed-tools: Foo`, the author's `*` is blanked as the earlier copy and `Foo` stays. A scenario installed this command, and `read`, `bash` and `pi_claude_marketplace_list` all ran. The row does not say `malformed command`, because the source itself parses.

Results of the two stage functions with the base commit and with the fix:

| Source and option value | Before the fix | With the fix |
| --- | --- | --- |
| command that parses, limit `Read`, value `a\ndisallowed-tools: Foo` | install refused (`Map keys must be unique`) | limit `Foo` |
| skill with the same source | install refused | install refused |
| skill with `argument-hint: Use: ${user_config.x}` after the limit, same value | install refused | limit `Foo` |
| skill, the same hint before the limit, value `a\n---\nb` | install refused | no limit, and no `malformed skill` |
| skill, the same hint, value `a\ncontext: fork` | install refused | the skill gets `context: fork` |

In the last three rows, a command gave the same result as the skill with the fix. Before the fix it was `malformed command`.

An option value comes from the user's settings, a project's config file, or the plugin's default, so it does not need to be an attack. Any value with a line break that looks like a key does this.

**Fix:** Do not let a filled value change the structure of the block. Read the source first, repaired when needed, and fill the variables in the parsed strings. A command is rebuilt from its parsed fields already, so this is direct there. For a skill, repair the source text first, then fill each value and write its line with `emitSafeDoubleQuotedScalar`. As a smaller step, compare the keys of the filled block with the keys of the source, and refuse the install when they differ or when a key repeats only after the filling. Add a scenario with the command above.

### CR-03: Two forms that Claude Code repairs still lose every limit

**Classification:** BLOCKER

**Files:**

- `extensions/pi-claude-marketplace/shared/frontmatter-repair.ts:197` (a line is quoted only when `keyValueEnd` finds no indented line after it)
- `extensions/pi-claude-marketplace/shared/frontmatter-repair.ts:101,126` (a value that starts with a quote mark is never quoted)

**Issue:** An indented comment under the value counts as a continuation of it, so the value is not quoted. A value that starts with a quoted word and goes on is not quoted either. In both cases the block stays unreadable, and the body runs with no limit. Claude Code 2.1.357 ran each input below as a skill:

| Frontmatter | Claude Code 2.1.357 | This extension, skill and command |
| --- | --- | --- |
| `disallowed-tools: *`, then the line `  # every tool` | every call refused | malformed, no limit |
| `argument-hint: [a] [b]`, then `  # a hint`, then `disallowed-tools: Read` | `Read` refused | malformed, no limit |
| `argument-hint: Use this: x`, then `  # note`, then `disallowed-tools: Read` | `Read` refused | malformed, no limit |
| `argument-hint: "file" [options]`, then `disallowed-tools: Read` | `Read` refused | malformed, no limit |
| `argument-hint: 'name' <x>: y`, then `disallowed-tools: Read` | `Read` refused | malformed, no limit |

The first row was also run here as a scenario with a command, and all three calls ran. The agents bridge shares the repair, so it has the same limits.

AGTREPAIRSET-01 does not record these forms. It names values that start with `]`, `}`, `|` or `>`. That part of the entry is right: Claude Code refused `Read` beside `argument-hint: > file`.

**Fix:** Let the repair skip indented comment lines after a one-line value when it decides whether the value spans more lines. A block scalar keeps its lines, because its header is never quoted. Treat a value that starts with a quote mark as a value that starts with `[`: quote it when `refusedAlone` says that YAML refuses it alone. `"a" b` then parses here while Claude Code leaves it unreadable. That is the stricter side, or it can be left out by asking for one of Claude Code's characters in the value. Add a unit row for each form and one scenario for the first row.

### WR-01: A path or an option value makes a repaired skill lose its limit

**Classification:** WARNING

**File:** `extensions/pi-claude-marketplace/bridges/skills/stage.ts:195-222`

**Issue:** `repairedSkillText` parses again after it fills the variables. When that parse fails, the catch of `parseSkillSource` treats it as a defect of the author and stages the placeholder with no limit. The source was readable. This skill in a plugin folder named `o'b` shows it:

```yaml
argument-hint: [a] [b]
when_to_use: 'in ${CLAUDE_PLUGIN_ROOT}'
disallowed-tools: Read
```

The skill is staged with no limit. The same text as a command refuses the install, and so does the skill when its hint is valid. A value with a double quote inside `"..."`, and a value of two lines, give the same result. The limit was lost before the fix too, so this is not new, but the fix claims that the limit holds.

**Fix:** Call `repairedSkillText` outside the `try`, so that a failure after the filling refuses the install as PARSE-02 does. The fix of CR-02 through the parsed values removes the cause.

### WR-02: A repaired skill fills its frontmatter variables twice

**Classification:** WARNING

**File:** `extensions/pi-claude-marketplace/bridges/skills/stage.ts:198` and `:390`

**Issue:** `repairedSkillText` fills the frontmatter, and `stageSkill` later fills the whole text again. A value that holds a reference is expanded a second time, against the rule T-03-01 in `shared/vars.ts`. The second value is not escaped, although it lands inside quote marks. With `argument-hint: Use: ${user_config.x}`, `x` set to the text `${user_config.y}` and `y` set to `q"q\n`, the install fails with `Unexpected scalar at node end`. At the base commit this skill was staged with its limit and kept `${user_config.y}` as text. A command still does.

**Fix:** Fill only the body in the second step when the frontmatter is already filled, or fill the parsed values as in CR-02.

### IN-02: A skill and a command with the same source give different results

**File:** `extensions/pi-claude-marketplace/bridges/commands/staged-command.ts:287`, `extensions/pi-claude-marketplace/bridges/skills/stage.ts:216-222`

**Issue:** When the source parses and a filled value breaks it, a command is now repaired and a skill refuses the install. Examples are `argument-hint: ${user_config.x}` with the value `a: b`, and `disallowed-tools: ${user_config.x}` with the value `*`. No limit is lost, because the skill fails closed. The comment in `staged-command.ts` states the order, but nothing says that skills differ.

**Fix:** Give both kinds the same rule. The fix of CR-02 does this.

---

_Second pass: 2026-12-24T04:11:07Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
